<script setup lang="ts">
// 20261225-chenweihua：FE-W29-06 流程挖掘。事件日志概览（模拟导入）+ 流程发现图（SVG 节点+有向边）+ 一致性检测
// fitness/precision + 偏差清单（筛选+转疑点）+ 瓶颈节点排名。数据出口：quantAnalyticsApi.mining。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import LightTag from '../components/LightTag.vue';
import { quantAnalyticsApi } from '../api/quant-analytics-ext-api';
import { errText, toastError, toastOk } from '../feedback';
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
const total = ref(0);
const bottlenecks = ref<MiningBottleneck[]>([]);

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
  deviations.value = page.rows;
  total.value = page.total;
}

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
    toastOk(`事件日志「${res.name}」导入完成，已纳入流程发现`);
  } catch (e) {
    toastError(e);
  } finally {
    importing.value = false;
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
    width: 100,
    render: (d: MiningDeviation) =>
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
        : h('span', { class: 'ops-done' }, '已转疑点')
  }
];
</script>

<template>
  <AuditPage title="流程挖掘" desc="基于事件日志发现标准流程模型，检测流程一致性与偏差环节，定位耗时瓶颈并支持转疑点">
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
      <NButton size="small" :loading="importing" @click="importLog">导入事件日志</NButton>
      <NButton size="small" :loading="loading" @click="loadAll">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <section class="kpi-row">
        <div class="kpi">
          <div class="kpi-label">日志案例总数</div>
          <div class="kpi-value">{{ logs.reduce((s, l) => s + l.caseCount, 0) }}</div>
          <div class="kpi-sub">覆盖 {{ logs.length }} 份事件日志</div>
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
          <div class="kpi-sub">日志轨迹被模型解释比例</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">精确率 Precision</div>
          <div class="kpi-value">
            {{ consistency ? (consistency.precision * 100).toFixed(1) : '-' }}
            <small>%</small>
          </div>
          <div class="kpi-sub">模型未引入多余活动与路径</div>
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
            <NEmpty description="暂无事件日志" size="small" />
          </template>
        </NDataTable>
      </PanelCard>

      <section class="grid-2">
        <PanelCard title="流程发现图" extra="节点：活动名 / 频次 / 平均耗时；边：流程流转路径">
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
              <NEmpty description="暂无瓶颈数据" size="small" />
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
            <NEmpty description="暂无符合条件的偏差记录" size="small" />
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
        <p class="ir-note">演示态内存导入：日志已纳入流程发现与一致性检测范围，可在上方概览中查看。</p>
      </div>
    </NModal>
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
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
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
