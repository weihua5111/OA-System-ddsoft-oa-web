<script setup lang="ts">
// 20261225-chenweihua：FE-W29-06 流程挖掘。事件日志概览（CSV 本地解析导入 + 演示日志）+ 流程发现图（SVG 节点+有向边）+ 一致性检测
// fitness/precision + 偏差清单（筛选+转疑点）+ 瓶颈节点排名。数据出口：quantAnalyticsApi.mining。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapBCrudHost from '../components/gap/gapB-CrudHost.vue';
import { type GapBField } from '../components/gap/gapB-kit';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import { quantAnalyticsApi } from '../api/quant-analytics-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c08DownloadCsv, c08FilterDeleted, c08Now, useC08Delete } from '../demo/ext/depth-C08';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import type {
  MiningBottleneck,
  MiningConsistency,
  MiningDeviation,
  MiningEdge,
  MiningLog,
  MiningNode
} from '../demo/ext/quant-analytics';

defineOptions({ name: 'QuantMining' });

const loading = ref(false);
const err = ref('');
const logs = ref<MiningLog[]>([]);
const nodes = ref<MiningNode[]>([]);
const edges = ref<MiningEdge[]>([]);
const consistency = ref<MiningConsistency | null>(null);
const deviations = ref<MiningDeviation[]>([]);
// B 批：偏差记录内存态编辑宿主（列 render 先于下方定义，ref 提前声明）
const gapBHost = ref<InstanceType<typeof GapBCrudHost> | null>(null);
const total = ref(0);
const bottlenecks = ref<MiningBottleneck[]>([]);
/** r3：流程发现图数据来源——内置示例日志或 CSV 本地重算 */
const graphSource = ref<'demo' | 'csv'>('demo');
const csvMeta = ref<{ cases: number; events: number; variants: number; at: string } | null>(null);
const demoEdgeKeys = ref<Set<string>>(new Set());

const query = reactive({
  keyword: '',
  severity: null as MiningDeviation['severity'] | null,
  status: null as MiningDeviation['status'] | null,
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const SEV_META: Record<string, { label: string; tone: 'red' | 'yellow' | 'green' }> = {
  HIGH: { label: '高', tone: 'red' },
  MEDIUM: { label: '中', tone: 'yellow' },
  LOW: { label: '低', tone: 'green' }
};
const SEV_OPTIONS = [
  { label: '高', value: 'HIGH' },
  { label: '中', value: 'MEDIUM' },
  { label: '低', value: 'LOW' }
];
const STATUS_OPTIONS = [
  { label: '待处理', value: 'OPEN' },
  { label: '已转疑点', value: 'FLAGGED' }
];

const nodeMap = computed(() => new Map(nodes.value.map(n => [n.id, n])));

const importModal = reactive({
  show: false,
  result: null as { id: string; name: string; caseCount: number; eventCount: number; importedAt: string } | null
});
const importing = ref(false);
const flaggingId = ref('');

async function loadLogs(): Promise<void> {
  logs.value = await quantAnalyticsApi.mining.logs();
}

async function loadGraph(): Promise<void> {
  const g = await quantAnalyticsApi.mining.discover();
  nodes.value = g.nodes;
  edges.value = g.edges;
  if (graphSource.value === 'demo') {
    // 种子边端点是节点 id（N1…），CSV 重算边端点是活动名，基线需统一到活动名
    const activityOf = new Map(g.nodes.map(n => [n.id, n.activity]));
    demoEdgeKeys.value = new Set(
      g.edges.map(e => `${activityOf.get(e.source) ?? e.source}->${activityOf.get(e.target) ?? e.target}`)
    );
  }
}

async function loadConsistency(): Promise<void> {
  consistency.value = await quantAnalyticsApi.mining.consistency();
}

async function loadDeviations(): Promise<void> {
  const page = await quantAnalyticsApi.mining.deviations({
    keyword: query.keyword.trim() || undefined,
    severity: query.severity,
    status: query.status,
    pageNum: query.pageNum,
    pageSize: query.pageSize
  });
  deviations.value = c08FilterDeleted('quant.miningDeviation', page.rows);
  total.value = page.total;
}

const { removingId, removeOne } = useC08Delete('quant.miningDeviation', loadDeviations, {
  entityLabel: '偏差记录'
});

async function loadBottlenecks(): Promise<void> {
  bottlenecks.value = await quantAnalyticsApi.mining.bottlenecks();
}

async function loadAll(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    await Promise.all([loadLogs(), loadGraph(), loadConsistency(), loadDeviations(), loadBottlenecks()]);
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(loadAll);

function search(): void {
  query.pageNum = 1;
  loadDeviations();
}

function resetQuery(): void {
  query.keyword = '';
  query.severity = null;
  query.status = null;
  search();
}

async function importLog(): Promise<void> {
  importing.value = true;
  try {
    const res = await quantAnalyticsApi.mining.importLog();
    importModal.result = res;
    importModal.show = true;
    await loadLogs();
    graphSource.value = 'demo';
    csvMeta.value = null;
    await Promise.all([loadGraph(), loadConsistency(), loadBottlenecks()]);
    toastOk(`事件日志「${res.name}」导入完成，已纳入流程发现`);
  } catch (e) {
    toastError(e);
  } finally {
    importing.value = false;
  }
}

/** 真实 CSV 事件日志导入：模板下载 + 本地解析校验（演示内存态，刷新复位） */
const fileInput = ref<HTMLInputElement | null>(null);

function triggerFilePick(): void {
  fileInput.value?.click();
}

function downloadTemplate(): void {
  c08DownloadCsv(
    '流程事件日志导入模板.csv',
    ['caseId', 'activity', 'timestamp', 'resource'],
    [
      ['C-2026-0001', '提交申请', '2026-12-01 09:00:00', '张三'],
      ['C-2026-0001', '部门审批', '2026-12-01 10:30:00', '李四'],
      ['C-2026-0002', '提交申请', '2026-12-02 14:00:00', '王五']
    ]
  );
  toastOk('导入模板已下载，请按列填写后上传');
}

function parseCsv(text: string): string[][] {
  const bom = String.fromCharCode(0xfeff);
  const src = text.startsWith(bom) ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter(r => r.some(c => c.trim() !== ''));
}

/** r3：CSV 事件日志本地流程重算（确定性近似，浏览器内完成，不上传服务器） */
interface CsvEvent {
  caseId: string;
  activity: string;
  ts: number;
  order: number;
}

interface CsvRecompute {
  nodes: MiningNode[];
  edges: MiningEdge[];
  bottlenecks: MiningBottleneck[];
  consistency: MiningConsistency;
  variants: number;
  caseCount: number;
  eventCount: number;
}

function parseEventTime(s: string): number {
  const t = Date.parse(s.replace(' ', 'T'));
  return Number.isNaN(t) ? 0 : t;
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function recomputeFromCsv(dataRows: string[][], idx: (c: string) => number): CsvRecompute {
  const events: CsvEvent[] = dataRows.map((r, order) => ({
    caseId: (r[idx('caseId')] || '').trim(),
    activity: (r[idx('activity')] || '').trim(),
    ts: parseEventTime((r[idx('timestamp')] || '').trim()),
    order
  }));
  const byCase = new Map<string, CsvEvent[]>();
  events.forEach(ev => {
    const list = byCase.get(ev.caseId) || [];
    list.push(ev);
    byCase.set(ev.caseId, list);
  });
  const nodeAgg = new Map<string, { freq: number; gaps: number[] }>();
  const edgeAgg = new Map<string, { source: string; target: string; freq: number; gaps: number[] }>();
  const variants = new Set<string>();
  byCase.forEach(list => {
    list.sort((a, b) => (a.ts !== b.ts ? a.ts - b.ts : a.order - b.order));
    variants.add(list.map(e => e.activity).join('→'));
    list.forEach((ev, i) => {
      const na = nodeAgg.get(ev.activity) || { freq: 0, gaps: [] };
      na.freq += 1;
      const next = list[i + 1];
      if (next && ev.ts && next.ts) na.gaps.push((next.ts - ev.ts) / 60000);
      nodeAgg.set(ev.activity, na);
      if (next) {
        const key = `${ev.activity}->${next.activity}`;
        const ea = edgeAgg.get(key) || { source: ev.activity, target: next.activity, freq: 0, gaps: [] };
        ea.freq += 1;
        if (ev.ts && next.ts) ea.gaps.push((next.ts - ev.ts) / 60000);
        edgeAgg.set(key, ea);
      }
    });
  });
  // 节点按频次取 Top10，椭圆布局避免超出 1160×220 画布
  const topActivities = [...nodeAgg.entries()].sort((a, b) => b[1].freq - a[1].freq).slice(0, 10);
  const topSet = new Set(topActivities.map(([name]) => name));
  const nodeCount = topActivities.length;
  const computedNodes: MiningNode[] = topActivities.map(([name, agg], i) => {
    const angle = -Math.PI / 2 + (nodeCount <= 1 ? 0 : (i * 2 * Math.PI) / nodeCount);
    const avg = agg.gaps.length ? agg.gaps.reduce((s, v) => s + v, 0) / agg.gaps.length : 0;
    return {
      id: name,
      activity: name,
      freq: agg.freq,
      avgDurationMin: round1(avg),
      x: Math.round(580 + Math.cos(angle) * 470),
      y: Math.round(112 + Math.sin(angle) * 62)
    };
  });
  const computedEdges: MiningEdge[] = [...edgeAgg.values()]
    .filter(e => topSet.has(e.source) && topSet.has(e.target))
    .sort((a, b) => b.freq - a.freq)
    .slice(0, 14)
    .map(e => ({ source: e.source, target: e.target, freq: e.freq }));
  // 瓶颈：按活动到下一活动的平均停留时长降序 Top5（CSV 无处理时长字段，以停留间隔近似）
  const computedBottlenecks: MiningBottleneck[] = [...nodeAgg.entries()]
    .map(([activity, agg]) => ({
      activity,
      freq: agg.freq,
      avg: agg.gaps.length ? agg.gaps.reduce((s, v) => s + v, 0) / agg.gaps.length : 0
    }))
    .filter(x => x.avg > 0)
    .sort((a, b) => b.avg - a.avg)
    .slice(0, 5)
    .map((x, i) => ({
      id: `BN-CSV-${i + 1}`,
      rank: i + 1,
      activity: x.activity,
      freq: x.freq,
      avgDurationMin: round1(x.avg),
      waitDurationMin: round1(x.avg)
    }));
  // 一致性近似（迁移边对齐口径）：
  // fitness=CSV 迁移频次中被内置示例模型边覆盖的比例；precision=CSV 发现边类型中模型已存在的比例。
  // 无内置基线（如二次上传）时按日志自洽计 100%。
  const baseline = demoEdgeKeys.value;
  const totalTransitions = [...edgeAgg.values()].reduce((s, e) => s + e.freq, 0);
  let fitness = 1;
  let precision = 1;
  if (baseline.size && totalTransitions) {
    let matched = 0;
    let supportedTypes = 0;
    edgeAgg.forEach(e => {
      if (baseline.has(`${e.source}->${e.target}`)) {
        matched += e.freq;
        supportedTypes += 1;
      }
    });
    fitness = matched / totalTransitions;
    precision = supportedTypes / edgeAgg.size;
  }
  return {
    nodes: computedNodes,
    edges: computedEdges,
    bottlenecks: computedBottlenecks,
    consistency: {
      fitness: round1(fitness * 100) / 100,
      precision: round1(precision * 100) / 100,
      sampleCount: events.length,
      analyzedAt: c08Now()
    },
    variants: variants.size,
    caseCount: byCase.size,
    eventCount: events.length
  };
}

function applyCsvRecompute(result: CsvRecompute): void {
  nodes.value = result.nodes;
  edges.value = result.edges;
  bottlenecks.value = result.bottlenecks;
  consistency.value = result.consistency;
  graphSource.value = 'csv';
  csvMeta.value = {
    cases: result.caseCount,
    events: result.eventCount,
    variants: result.variants,
    at: result.consistency.analyzedAt
  };
}

async function resetGraphDemo(): Promise<void> {
  graphSource.value = 'demo';
  csvMeta.value = null;
  await Promise.all([loadGraph(), loadConsistency(), loadBottlenecks()]);
  toastOk('已恢复内置示例日志流程模型');
}

async function onCsvFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  try {
    if (!/\.csv$/i.test(file.name)) throw new Error('仅支持 CSV 文件，请先下载导入模板');
    const text = await file.text();
    const rows = parseCsv(text);
    if (rows.length < 2) throw new Error('文件没有数据行，请按模板填写后再上传');
    const header = rows[0].map(cell => cell.trim());
    const required = ['caseId', 'activity', 'timestamp'];
    const missing = required.filter(col => !header.includes(col));
    if (missing.length) throw new Error(`缺少必需列：${missing.join('、')}（请使用标准模板）`);
    const idx = (col: string): number => header.indexOf(col);
    const dataRows = rows.slice(1);
    const caseIds = new Set<string>();
    dataRows.forEach((r, i) => {
      const caseId = (r[idx('caseId')] || '').trim();
      const activity = (r[idx('activity')] || '').trim();
      const timestamp = (r[idx('timestamp')] || '').trim();
      if (!caseId || !activity || !timestamp) {
        throw new Error(`第 ${i + 2} 行存在空的 caseId / activity / timestamp，请补全后重试`);
      }
      caseIds.add(caseId);
    });
    const recomputed = recomputeFromCsv(dataRows, idx);
    applyCsvRecompute(recomputed);
    const log: MiningLog = {
      id: `LOG-NEW-${Date.now()}`,
      name: file.name.replace(/\.csv$/i, ''),
      source: 'CSV 上传（本地解析+流程重算）',
      caseCount: caseIds.size,
      eventCount: dataRows.length,
      owner: '审计管理员（演示）',
      importedAt: c08Now()
    };
    logs.value.unshift(log);
    importModal.result = {
      id: log.id,
      name: log.name,
      caseCount: log.caseCount,
      eventCount: log.eventCount,
      importedAt: log.importedAt
    };
    importModal.show = true;
    toastOk(
      `CSV 解析并重算完成：${log.caseCount} 个案例、${log.eventCount} 条事件、${recomputed.variants} 条变体，流程图与瓶颈已更新`
    );
  } catch (e) {
    toastError(errText(e));
  } finally {
    input.value = '';
  }
}

async function flagToIssue(d: MiningDeviation): Promise<void> {
  flaggingId.value = d.id;
  try {
    await quantAnalyticsApi.mining.flagToIssue(d.id);
    toastOk(`偏差 ${d.caseId} 已转为疑点，进入疑点台账复核`);
    await loadDeviations();
  } catch (e) {
    toastError(e);
  } finally {
    flaggingId.value = '';
  }
}

// 发现图：节点按种子坐标布局，边以有向线 + 箭头标记
const nodeRect = (n: MiningNode): { x: number; y: number; w: number; h: number } => ({
  x: n.x,
  y: n.y - 27,
  w: 118,
  h: 54
});
const edgePath = (e: MiningEdge): { x1: number; y1: number; x2: number; y2: number } | null => {
  const a = nodeMap.value.get(e.source);
  const b = nodeMap.value.get(e.target);
  if (!a || !b) return null;
  return { x1: a.x + 59, y1: a.y, x2: b.x + 59, y2: b.y };
};

const logColumns = [
  {
    title: '日志名称',
    key: 'name',
    minWidth: 180,
    render: (l: MiningLog) =>
      h('div', { class: 'cell-stack' }, [
        h('div', { class: 'cell-main' }, l.name),
        h('div', { class: 'cell-sub' }, l.id)
      ])
  },
  { title: '数据来源', key: 'source', minWidth: 140 },
  {
    title: '案例数',
    key: 'caseCount',
    width: 90,
    render: (l: MiningLog) => h('span', { class: 'num' }, String(l.caseCount))
  },
  {
    title: '事件数',
    key: 'eventCount',
    width: 90,
    render: (l: MiningLog) => h('span', { class: 'num' }, String(l.eventCount))
  },
  { title: '责任人', key: 'owner', width: 110 },
  {
    title: '导入时间',
    key: 'importedAt',
    width: 150,
    render: (l: MiningLog) => h('span', { class: 'num' }, l.importedAt)
  }
];

const bottleneckColumns = [
  {
    title: '排名',
    key: 'rank',
    width: 60,
    render: (b: MiningBottleneck) => h('span', { class: 'num' }, String(b.rank))
  },
  { title: '节点活动', key: 'activity', minWidth: 160 },
  {
    title: '频次',
    key: 'freq',
    width: 80,
    render: (b: MiningBottleneck) => h('span', { class: 'num' }, String(b.freq))
  },
  {
    title: '平均耗时',
    key: 'avgDurationMin',
    width: 100,
    render: (b: MiningBottleneck) => h('span', { class: 'num' }, `${b.avgDurationMin} 分钟`)
  },
  {
    title: '等待耗时',
    key: 'waitDurationMin',
    width: 100,
    render: (b: MiningBottleneck) => h('span', { class: 'num' }, `${b.waitDurationMin} 分钟`)
  }
];

const deviationColumns = [
  {
    title: '案例编号',
    key: 'caseId',
    width: 130,
    render: (d: MiningDeviation) => h('span', { class: 'mono' }, d.caseId)
  },
  { title: '偏差类型', key: 'deviationType', width: 120 },
  { title: '环节活动', key: 'activity', minWidth: 130 },
  {
    title: '严重程度',
    key: 'severity',
    width: 90,
    render: (d: MiningDeviation) => h(LightTag, { tone: SEV_META[d.severity].tone, text: SEV_META[d.severity].label })
  },
  {
    title: '描述',
    key: 'description',
    minWidth: 180,
    render: (d: MiningDeviation) => h('div', { class: 'ellipsis', title: d.description }, d.description)
  },
  {
    title: '耗时(分)',
    key: 'durationMin',
    width: 90,
    render: (d: MiningDeviation) => h('span', { class: 'num' }, String(d.durationMin))
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (d: MiningDeviation) =>
      h(NTag, { size: 'small', bordered: false, type: d.status === 'FLAGGED' ? 'success' : 'default' }, () =>
        d.status === 'FLAGGED' ? '已转疑点' : '待处理'
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 208,
    fixed: 'right' as const,
    render: (d: MiningDeviation) =>
      h('div', { class: 'ops' }, [
        h(
          NButton,
          { text: true, type: 'primary', size: 'tiny', onClick: () => gapBHost.value?.openEdit(d) },
          () => '编辑'
        ),
        d.status === 'OPEN'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => flagToIssue(d) },
              {
                trigger: () =>
                  h(
                    NButton,
                    { text: true, type: 'primary', size: 'tiny', loading: flaggingId.value === d.id },
                    () => '转疑点'
                  ),
                default: () => '确认将该偏差转为疑点并进入复核台账？'
              }
            )
          : h('span', { class: 'ops-done' }, '已转疑点'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeOne(d.id, d.caseId) },
          {
            trigger: () =>
              h(NButton, { text: true, type: 'error', size: 'tiny', loading: removingId.value === d.id }, () => '删除'),
            default: () => `确认删除偏差记录「${d.caseId}」？演示内存态，刷新复位。`
          }
        )
      ])
  }
];

// B 批：偏差记录内存态编辑字段（删除沿用既有二次确认与 c08 清理）
const gapBFields: GapBField[] = [
  { key: 'caseId', label: '案例编号', required: true },
  { key: 'deviationType', label: '偏差类型', required: true },
  { key: 'activity', label: '环节活动' },
  { key: 'severity', label: '严重程度', type: 'select', options: SEV_OPTIONS },
  { key: 'durationMin', label: '耗时(分)', type: 'number', min: 0 },
  {
    key: 'status',
    label: '状态',
    type: 'select',
    options: [
      { label: '待处理', value: 'OPEN' },
      { label: '已转疑点', value: 'FLAGGED' }
    ]
  },
  { key: 'description', label: '偏差描述', type: 'textarea', span: 2 }
];
</script>

<template>
  <AuditPage title="流程挖掘" desc="基于事件日志发现标准流程模型，检测流程一致性与偏差环节，定位耗时瓶颈并支持转疑点">
    <PageAiAdvice page-key="quant/mining" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="案例编号 / 活动 / 偏差类型"
          clearable
          class="f-keyword"
          @keyup.enter="search"
        />
        <NSelect
          v-model:value="query.severity"
          size="small"
          placeholder="严重程度"
          clearable
          class="f-select"
          :options="SEV_OPTIONS"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="处理状态"
          clearable
          class="f-select"
          :options="STATUS_OPTIONS"
          @update:value="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="resetQuery">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" @click="downloadTemplate">下载导入模板</NButton>
      <NButton size="small" type="primary" ghost @click="triggerFilePick">上传 CSV 导入</NButton>
      <NButton size="small" :loading="importing" @click="importLog">导入演示日志</NButton>
      <NButton size="small" :loading="loading" @click="loadAll">刷新</NButton>
      <input ref="fileInput" type="file" accept=".csv,text/csv" class="hidden-file" @change="onCsvFileChange" />
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <section class="kpi-row">
        <div class="kpi">
          <div class="kpi-label">日志案例总数</div>
          <div class="kpi-value">{{ logs.reduce((s, l) => s + l.caseCount, 0) }}</div>
          <div class="kpi-sub">
            {{
              graphSource === 'csv' && csvMeta
                ? `当前 CSV ${csvMeta.cases} 案例 / ${csvMeta.variants} 条变体`
                : `覆盖 ${logs.length} 份事件日志（内置示例 LOG-001~008）`
            }}
          </div>
        </div>
        <div class="kpi">
          <div class="kpi-label">事件总数</div>
          <div class="kpi-value">{{ logs.reduce((s, l) => s + l.eventCount, 0) }}</div>
          <div class="kpi-sub">流程节点执行记录条数</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">拟合度 Fitness</div>
          <div class="kpi-value">
            {{ consistency ? (consistency.fitness * 100).toFixed(1) : '-' }}
            <small>%</small>
          </div>
          <div class="kpi-sub">
            {{ graphSource === 'csv' ? 'CSV 迁移频次被内置模型边覆盖比例（边对齐近似）' : '日志轨迹被模型解释比例' }}
          </div>
        </div>
        <div class="kpi">
          <div class="kpi-label">精确率 Precision</div>
          <div class="kpi-value">
            {{ consistency ? (consistency.precision * 100).toFixed(1) : '-' }}
            <small>%</small>
          </div>
          <div class="kpi-sub">
            {{ graphSource === 'csv' ? 'CSV 发现边类型被内置模型支持比例（边对齐近似）' : '模型未引入多余活动与路径' }}
          </div>
        </div>
      </section>

      <PanelCard title="事件日志概览" extra="事件日志来源于业务系统流水，导入后进入流程发现与一致性检测">
        <NDataTable
          class="dt"
          :columns="logColumns"
          :data="logs"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: MiningLog) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无事件日志，可上传 CSV 或导入演示日志" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="triggerFilePick">上传 CSV 导入</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>
      </PanelCard>

      <section class="grid-2">
        <PanelCard title="流程发现图">
          <template #extra>
            <span class="graph-extra">
              <NTag size="tiny" :type="graphSource === 'csv' ? 'success' : 'default'" :bordered="false">
                {{
                  graphSource === 'csv' && csvMeta
                    ? `CSV 本地重算 · ${csvMeta.events} 事件 / ${csvMeta.variants} 变体`
                    : '内置示例日志（LOG-001~008）'
                }}
              </NTag>
              <NButton v-if="graphSource === 'csv'" size="tiny" text type="primary" @click="resetGraphDemo">
                恢复示例模型
              </NButton>
            </span>
          </template>
          <svg viewBox="0 0 1160 220" class="flow">
            <defs>
              <marker
                id="flow-arrow"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M 0 0 L 10 5 L 0 10 z" class="flow-arrow" />
              </marker>
            </defs>
            <g v-for="e in edges" :key="`${e.source}-${e.target}`">
              <line
                v-if="edgePath(e)"
                :x1="edgePath(e)!.x1"
                :y1="edgePath(e)!.y1"
                :x2="edgePath(e)!.x2"
                :y2="edgePath(e)!.y2"
                class="flow-edge"
                marker-end="url(#flow-arrow)"
              />
            </g>
            <g v-for="n in nodes" :key="n.id">
              <rect
                :x="nodeRect(n).x"
                :y="nodeRect(n).y"
                :width="nodeRect(n).w"
                :height="nodeRect(n).h"
                class="flow-node"
                rx="6"
              />
              <text :x="n.x + 59" :y="n.y - 6" class="flow-activity" text-anchor="middle">{{ n.activity }}</text>
              <text :x="n.x + 59" :y="n.y + 12" class="flow-meta" text-anchor="middle">
                频次 {{ n.freq }} · 均耗 {{ n.avgDurationMin }} 分钟
              </text>
            </g>
          </svg>
        </PanelCard>

        <PanelCard title="瓶颈节点排名" extra="按平均耗时降序，定位流程等待与流转堵点">
          <NDataTable
            class="dt"
            :columns="bottleneckColumns"
            :data="bottlenecks"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: MiningBottleneck) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无瓶颈数据，可刷新流程挖掘结果" size="small">
                <template #extra>
                  <NButton size="small" @click="loadAll">重新加载</NButton>
                </template>
              </NEmpty>
            </template>
          </NDataTable>
        </PanelCard>
      </section>

      <PanelCard title="一致性偏差清单" extra="与标准流程模型不一致的流程实例，可转为疑点进入复核台账">
        <NDataTable
          class="dt"
          :columns="deviationColumns"
          :data="deviations"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: MiningDeviation) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无符合条件的偏差记录" size="small">
              <template #extra>
                <NButton size="small" @click="resetQuery">清空筛选条件</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>

        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), loadDeviations())">
            上一页
          </NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), loadDeviations())">
            下一页
          </NButton>
        </div>
      </PanelCard>
    </NSpin>

    <NModal v-model:show="importModal.show" preset="card" title="事件日志导入结果" class="import-modal">
      <div v-if="importModal.result" class="import-result">
        <div class="ir-row">
          <span>日志编号</span>
          <b>{{ importModal.result.id }}</b>
        </div>
        <div class="ir-row">
          <span>日志名称</span>
          <b>{{ importModal.result.name }}</b>
        </div>
        <div class="ir-row">
          <span>案例数</span>
          <b>{{ importModal.result.caseCount }}</b>
        </div>
        <div class="ir-row">
          <span>事件数</span>
          <b>{{ importModal.result.eventCount }}</b>
        </div>
        <div class="ir-row">
          <span>导入时间</span>
          <b>{{ importModal.result.importedAt }}</b>
        </div>
        <p class="ir-note">
          CSV 在浏览器本地解析并实时重算流程发现图（活动节点、directly-follows 边、变体数、瓶颈 Top5 与
          fitness/precision 边对齐近似），不上传服务器；
          导入台账与重算结果仅当前会话保留（刷新复位），可点「恢复示例模型」回到内置 LOG-001~008。
        </p>
      </div>
    </NModal>

    <!-- B 批：编辑偏差记录（内存态，刷新复位） -->
    <GapBCrudHost
      ref="gapBHost"
      v-model:rows="deviations"
      :fields="gapBFields"
      id-prefix="DEV"
      title="偏差记录"
      edit-title="编辑偏差记录（演示）"
    />
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.kpi {
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.kpi-value {
  margin-top: 4px;
  font-size: 24px;
  font-weight: 600;
  line-height: 1.15;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-value small {
  margin-left: 2px;
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-muted);
}
.kpi-sub {
  margin-top: 6px;
  font-size: 12px;
  color: var(--pv-muted);
}
.grid-2 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
}
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  vertical-align: middle;
  color: var(--pv-text-2);
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.cell-main) {
  color: var(--pv-text);
  line-height: 1.4;
}
.dt :deep(.cell-sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.num) {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.mono) {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.ellipsis) {
  max-width: 260px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.f-keyword {
  width: 230px;
}
.f-select {
  width: 140px;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-cur {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.ops) {
  white-space: nowrap;
}
.dt :deep(.ops-done) {
  font-size: 12px;
  color: var(--pv-muted);
}
.graph-extra {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.flow {
  width: 100%;
  display: block;
}
.flow-edge {
  stroke: var(--pv-border);
  stroke-width: 1;
}
.flow-arrow {
  fill: var(--pv-border);
}
.flow-node {
  fill: var(--pv-fill);
  stroke: var(--pv-border-soft);
}
.flow-activity {
  font-size: 12px;
  font-weight: 600;
  fill: var(--pv-text);
}
.flow-meta {
  font-size: 11px;
  fill: var(--pv-muted);
}
.import-modal {
  width: 480px;
  max-width: calc(100vw - 32px);
}
.import-result {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ir-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 13px;
}
.ir-row span {
  color: var(--pv-muted);
}
.ir-row b {
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.ir-note {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
@media (max-width: 1280px) {
  .grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
