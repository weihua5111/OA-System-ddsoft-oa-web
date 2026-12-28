<script setup lang="ts">
// 20261225-chenweihua：FE-W37-04 季度跟踪监测与内控驾驶舱。
// 上区：季度选择、灯态分布、催报/逾期提示、跟踪表（灯态切换须填原因、提交、超期红标、导出报告）；
// 下区：9 个驾驶舱数据块（职责/周期日历/重大风险/缺陷分布/灯态/覆盖得分/监督闭环/考核排名/指数趋势），点击下钻。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NModal, NPopconfirm, NSelect, NSpin } from 'naive-ui';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { gapBToast } from '../components/gap/gapB-kit';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { icsCoreApi } from '../api/ics-core-ext-api';
import { controlDashboardApi } from '../api/control-dashboard-api';
import { errText, toastError, toastOk } from '../feedback';
import { exportRowsAuto } from '../demo/ext/depth-C11';
import type {
  Appraise,
  CycleNode,
  EvalRow,
  IcsDefect,
  Lamp,
  Nominee,
  QuarterTrack,
  SupervisionItem
} from '../demo/ext/ics-core';
import type { TrendPoint } from '../types/control-dashboard';
import { LAMP_MAP } from '../demo/ext/ics-core';

defineOptions({ name: 'IcsMonitor' });

const router = useRouter();
const loading = ref(false);
const err = ref('');
const tracks = ref<QuarterTrack[]>([]);
const defects = ref<IcsDefect[]>([]);
const nominees = ref<Nominee[]>([]);
const nodes = ref<CycleNode[]>([]);
const supervision = ref<SupervisionItem[]>([]);
const appraises = ref<Appraise[]>([]);
const evals = ref<EvalRow[]>([]);
const trendPoints = ref<TrendPoint[]>([]);

function currentPeriod(): string {
  const d = new Date();
  return `${d.getFullYear()}Q${Math.floor(d.getMonth() / 3) + 1}`;
}

function periodRank(p: string): number {
  const m = /^(\d{4})Q([1-4])$/.exec(p);
  return m ? Number(m[1]) * 10 + Number(m[2]) : 0;
}

/** 最近 6 个季度（含当前季度），作为无数据期间时的可选范围 */
function recentPeriods(count = 6): string[] {
  const list: string[] = [];
  const now = new Date();
  let y = now.getFullYear();
  let q = Math.floor(now.getMonth() / 3) + 1;
  for (let i = 0; i < count; i += 1) {
    list.push(`${y}Q${q}`);
    q -= 1;
    if (q === 0) {
      q = 4;
      y -= 1;
    }
  }
  return list;
}

const period = ref(currentPeriod());

/** 季度选项 = 最近 6 季度 ∪ 跟踪/评价数据中实际存在的期间，去重后按年季倒序 */
const periods = computed(() => {
  const set = new Set<string>(recentPeriods(6));
  tracks.value.forEach(t => {
    if (t.period) set.add(t.period);
  });
  return [...set].filter(p => /^\d{4}Q[1-4]$/.test(p)).sort((a, b) => periodRank(b) - periodRank(a));
});

/**
 * 默认期间数据驱动：当前季度在跟踪数据中存在则用当前季度；
 * 否则取跟踪数据中最新期间（演示种子为 2027Q1），避免首屏因当前季度无数据而 0 行。
 */
function ensurePeriod(): void {
  const dataPeriods = [...new Set(tracks.value.map(t => t.period).filter(Boolean))].sort(
    (a, b) => periodRank(b) - periodRank(a)
  );
  const cur = currentPeriod();
  if (dataPeriods.includes(cur)) {
    period.value = cur;
  } else if (dataPeriods.length) {
    period.value = dataPeriods[0];
  } else if (!periods.value.includes(period.value) && periods.value.length) {
    period.value = periods.value[0];
  }
}

const filtered = computed(() => tracks.value.filter(t => t.period === period.value));

const lampDist = computed(() => {
  const dist: Record<Lamp, number> = { RED: 0, YELLOW: 0, GREEN: 0 };
  filtered.value.forEach(t => {
    dist[t.lamp] += 1;
  });
  return dist;
});
const total = computed(() => filtered.value.length || 1);
const overdueCount = computed(() => filtered.value.filter(t => t.overdue).length);
const urgeCount = computed(() => filtered.value.filter(t => t.urgeFlag).length);

const defectDist = computed(() => {
  const d: Record<string, number> = { MAJOR: 0, IMPORTANT: 0, GENERAL: 0 };
  defects.value.forEach(x => {
    d[x.level] += 1;
  });
  return d;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [tr, df, nm, ns, sup, ap, ev, trend] = await Promise.all([
      icsCoreApi.quarterTrack.page({}),
      icsCoreApi.defect.page({ pageNum: 1, pageSize: 50 }),
      icsCoreApi.nominee.list(),
      icsCoreApi.cycleNodes(),
      icsCoreApi.supervision.page({}),
      icsCoreApi.appraise.list(),
      icsCoreApi.eval.list(),
      controlDashboardApi.trend(12)
    ]);
    tracks.value = tr;
    defects.value = df.rows;
    nominees.value = nm;
    nodes.value = ns;
    supervision.value = sup;
    appraises.value = ap;
    evals.value = ev;
    trendPoints.value = trend.points || [];
    ensurePeriod();
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 灯态切换 / 提交 ----------------

const lampDrawer = reactive({ show: false, item: null as QuarterTrack | null, lamp: 'GREEN' as Lamp, reason: '' });

function openLamp(t: QuarterTrack): void {
  lampDrawer.item = t;
  lampDrawer.lamp = t.lamp;
  lampDrawer.reason = t.lampReason;
  lampDrawer.show = true;
}

async function submitLamp(): Promise<void> {
  if (!lampDrawer.item) return;
  if (!lampDrawer.reason.trim()) {
    toastError('切换灯态必须填写原因，便于跟踪留痕');
    return;
  }
  try {
    await icsCoreApi.quarterTrack.setLamp(lampDrawer.item.id, { lamp: lampDrawer.lamp, reason: lampDrawer.reason });
    toastOk('灯态与原因已保存');
    lampDrawer.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function submitTrack(t: QuarterTrack): Promise<void> {
  try {
    await icsCoreApi.quarterTrack.submit(t.id);
    toastOk('季度跟踪已提交');
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function urge(t: QuarterTrack): Promise<void> {
  try {
    await icsCoreApi.quarterTrack.urge(t.id);
    toastOk('已催报并推送督办');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// 催报确认（页面级单一弹窗，替代逐行 NPopconfirm）
const urgeItem = ref<QuarterTrack | null>(null);

// B 批：删除季度跟踪事项仅作用于当前页面内存态（刷新复位，不调后端）
function gapBDeleteTrack(r: QuarterTrack): void {
  const idx = tracks.value.findIndex(t => t.id === r.id);
  if (idx >= 0) tracks.value.splice(idx, 1);
  gapBToast(`跟踪事项「${r.objTitle}」已删除`);
}

function askUrge(t: QuarterTrack): void {
  urgeItem.value = t;
}

async function confirmUrge(): Promise<void> {
  const item = urgeItem.value;
  if (!item) return;
  urgeItem.value = null;
  await urge(item);
}

// ---------------- 驾驶舱数据块 ----------------

const topRisks = computed(() => [...nominees.value].sort((a, b) => b.score - a.score).slice(0, 10));

/** 近 12 个月控制测试执行量（来自内控看板 trend 接口，演示态为本地内存数据） */
const trendValues = computed(() => trendPoints.value.map(p => Number(p.controlTest) || 0));
const trendLabels = computed(() => trendPoints.value.map(p => p.period));
const SVG_W = 320;
const SVG_H = 120;
const PAD = 16;
const trendMin = computed(() => Math.min(0, ...trendValues.value));
const trendMax = computed(() => Math.max(1, ...trendValues.value));
function trendPoint(i: number): { x: number; y: number } {
  const n = trendValues.value.length;
  const x = PAD + (n <= 1 ? 0 : ((SVG_W - PAD * 2) * i) / (n - 1));
  const span = trendMax.value - trendMin.value || 1;
  const y = SVG_H - PAD - ((SVG_H - PAD * 2) * (trendValues.value[i] - trendMin.value)) / span;
  return { x, y };
}
const trendPath = computed(() =>
  trendValues.value.map((_, i) => `${trendPoint(i).x.toFixed(1)},${trendPoint(i).y.toFixed(1)}`).join(' ')
);

const drillLinks: Record<string, string> = {
  duty: '/audit/ics/workbench',
  cycle: '/audit/ics/workbench',
  risk: '/audit/risk/list',
  defect: '/audit/deficiency/list',
  lamp: '/audit/ics/monitor',
  coverage: '/audit/ics/evaluate',
  supervision: '/audit/ics/workbench',
  appraise: '/audit/ics/evaluate',
  trend: '/audit/control/dashboard'
};

function drill(key: string): void {
  router.push(drillLinks[key]);
}

const defectConfirmed = computed(() => defects.value.filter(d => d.status === 'CONFIRMED').length);
const nodeDist = computed(() => ({
  DONE: nodes.value.filter(n => n.status === 'DONE').length,
  DOING: nodes.value.filter(n => n.status === 'DOING').length,
  DUE: nodes.value.filter(n => n.status === 'DUE').length,
  OVERDUE: nodes.value.filter(n => n.status === 'OVERDUE').length
}));
const supervisionClosed = computed(() => supervision.value.filter(s => s.status === 'CLOSED').length);
const evalAvgScore = computed(() => {
  const scored = evals.value.filter(e => Number(e.score) > 0);
  if (!scored.length) return 0;
  return Math.round((scored.reduce((s, e) => s + Number(e.score), 0) / scored.length) * 10) / 10;
});
const appraiseDist = computed(() => ({
  A: appraises.value.filter(a => a.grade === 'A').length,
  B: appraises.value.filter(a => a.grade === 'B').length,
  C: appraises.value.filter(a => a.grade === 'C').length,
  D: appraises.value.filter(a => a.grade === 'D').length
}));
const trendTotal = computed(() => trendValues.value.reduce((s, v) => s + v, 0));

const cockpitBlocks = computed(() => [
  {
    key: 'duty',
    title: '职责矩阵概要',
    main: `${defects.value.length} 项缺陷在案`,
    sub: `已确认 ${defectConfirmed.value} 项 · 待确认 ${defects.value.length - defectConfirmed.value} 项`
  },
  {
    key: 'cycle',
    title: '周期日历',
    main: `${nodes.value.length} 个节点`,
    sub: `完成 ${nodeDist.value.DONE} · 进行中 ${nodeDist.value.DOING} · 临期 ${nodeDist.value.DUE} · 逾期 ${nodeDist.value.OVERDUE}`
  },
  {
    key: 'risk',
    title: '重大风险 TOP10',
    main: `${topRisks.value.length} 项提名`,
    sub: `最高风险值 ${topRisks.value.length ? topRisks.value[0].score : 0} 分`
  },
  {
    key: 'defect',
    title: '缺陷分布 / 确认率',
    main: `重大 ${defectDist.value.MAJOR} · 重要 ${defectDist.value.IMPORTANT} · 一般 ${defectDist.value.GENERAL}`,
    sub: `等级确认率 ${defects.value.length ? Math.round((defectConfirmed.value / defects.value.length) * 100) : 0}%`
  },
  {
    key: 'lamp',
    title: '本季灯态',
    main: `红 ${lampDist.value.RED} · 黄 ${lampDist.value.YELLOW} · 绿 ${lampDist.value.GREEN}`,
    sub: `超期 ${overdueCount.value} 项，催报 ${urgeCount.value} 项`
  },
  {
    key: 'coverage',
    title: '评价覆盖与得分',
    main: `${evals.value.length} 个评价对象`,
    sub: `平均评价得分 ${evalAvgScore.value} 分（已登记评价）`
  },
  {
    key: 'supervision',
    title: '监督闭环',
    main: `${supervision.value.length} 条线索`,
    sub: `已闭环 ${supervisionClosed.value} 条，其余分发 / 反馈中`
  },
  {
    key: 'appraise',
    title: '考核排名',
    main: `${appraises.value.length} 个对象`,
    sub: `A ${appraiseDist.value.A} · B ${appraiseDist.value.B} · C ${appraiseDist.value.C} · D ${appraiseDist.value.D}`
  },
  {
    key: 'trend',
    title: '控制测试趋势',
    main: `${trendPoints.value.length} 个月`,
    sub: `累计测试 ${trendTotal.value} 项，期末 ${trendValues.value.at(-1) ?? 0} 项`
  }
]);

const objTypeLabelMap: Record<string, string> = { 缺陷整改: '缺陷', 重大风险: '风险' };
const objTypeLabel = (t: QuarterTrack['objType']) => objTypeLabelMap[t] ?? '事件';

// 20261226：行内徽章改为轻量 span（逐行 NTag/LightTag 组件实例是千行渲染主要开销）
function toneClass(tone: 'red' | 'yellow' | 'green' | 'info' | 'neutral'): string {
  return `sm-tag sm-${tone}`;
}

function trackStatusTag(r: QuarterTrack) {
  if (r.status === 'CONFIRMED') return h('span', { class: toneClass('green') }, '已确认');
  if (r.status === 'SUBMITTED') return h('span', { class: toneClass('info') }, '已提交');
  return h('span', { class: toneClass('neutral') }, '草稿');
}

function lampTone(lamp: QuarterTrack['lamp']): 'red' | 'yellow' | 'green' {
  if (lamp === 'RED') return 'red';
  if (lamp === 'YELLOW') return 'yellow';
  return 'green';
}

const trackColumns = [
  {
    title: '对象类型',
    key: 'objType',
    width: 100,
    render: (r: QuarterTrack) => h('span', { class: 'sm-tag sm-plain' }, objTypeLabel(r.objType))
  },
  { title: '跟踪事项', key: 'objTitle', minWidth: 180 },
  { title: '单位', key: 'org', width: 140 },
  {
    title: '进度',
    key: 'progress',
    width: 90,
    render: (r: QuarterTrack) => h('span', { class: 'num' }, `${r.progress}%`)
  },
  { title: '下季计划摘要', key: 'nextPlan', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '灯态',
    key: 'lamp',
    width: 100,
    render: (r: QuarterTrack) => h('span', { class: toneClass(lampTone(r.lamp)) }, LAMP_MAP[r.lamp])
  },
  {
    title: '提交状态',
    key: 'status',
    minWidth: 150,
    render: (r: QuarterTrack) =>
      h('div', { class: 'status-stack' }, [
        trackStatusTag(r),
        r.overdue ? h('span', { class: 'sm-tag sm-red' }, `逾期 ${r.hoursOverdue} 小时`) : null
      ])
  },
  {
    title: '操作',
    key: 'ops',
    width: 226,
    // 20261226：行内操作改为轻量 button（千行时 NButton 组件实例开销大），交互语义不变
    render: (r: QuarterTrack) =>
      h('div', { class: 'ops' }, [
        h('button', { type: 'button', class: 'op-btn', onClick: () => openLamp(r) }, '切灯态'),
        r.status === 'CONFIRMED'
          ? h('button', { type: 'button', class: 'op-btn', disabled: true }, '已提交')
          : h(
              NPopconfirm,
              { onPositiveClick: () => submitTrack(r) },
              {
                trigger: () => h('button', { type: 'button', class: 'op-btn' }, '提交'),
                default: () => `确认提交「${r.objTitle}」的季度跟踪？提交后进入确认环节。`
              }
            ),
        h('button', { type: 'button', class: 'op-btn op-warn', onClick: () => askUrge(r) }, '催报'),
        h(
          NPopconfirm,
          { onPositiveClick: () => gapBDeleteTrack(r) },
          {
            trigger: () => h('button', { type: 'button', class: 'op-btn op-danger' }, '删除'),
            default: () => `确认删除跟踪事项「${r.objTitle}」？仅删除当前页面内存态记录，刷新后复位。`
          }
        )
      ])
  }
];

// ---------------- 季度报告真实导出（Markdown，置于全部派生状态之后） ----------------

function trackStatusText(s: QuarterTrack['status']): string {
  if (s === 'CONFIRMED') return '已确认';
  if (s === 'SUBMITTED') return '已提交';
  return '草稿';
}

function exportReport(): void {
  if (!filtered.value.length) {
    toastError('当前季度暂无跟踪数据，无法导出报告');
    return;
  }
  const now = new Date();
  const pad = (n: number): string => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  const lines: string[] = [
    `# 内控季度跟踪报告（${period.value}）`,
    '',
    `- 导出时间：${now.toLocaleString('zh-CN')}`,
    `- 跟踪对象：${filtered.value.length} 项`,
    `- 灯态分布：红 ${lampDist.value.RED} / 黄 ${lampDist.value.YELLOW} / 绿 ${lampDist.value.GREEN}`,
    `- 超期：${overdueCount.value} 项；待催报：${urgeCount.value} 项`,
    `- 缺陷在案：${defects.value.length} 项（已确认 ${defectConfirmed.value}）`,
    `- 监督线索：${supervision.value.length} 条（已闭环 ${supervisionClosed.value}）`,
    '',
    '## 一、季度跟踪明细',
    '',
    '| 对象类型 | 跟踪事项 | 单位 | 进度 | 灯态 | 状态 | 超期小时 | 下季计划 |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |'
  ];
  filtered.value.forEach(t => {
    lines.push(
      `| ${objTypeLabel(t.objType)} | ${t.objTitle.replace(/\|/g, '/')} | ${t.org} | ${t.progress}% | ${LAMP_MAP[t.lamp]} | ${trackStatusText(
        t.status
      )} | ${t.overdue ? t.hoursOverdue : 0} | ${(t.nextPlan || '-').replace(/\|/g, '/')} |`
    );
  });
  lines.push('', '## 二、驾驶舱汇总', '');
  cockpitBlocks.value.forEach(b => {
    lines.push(`- **${b.title}**：${b.main}（${b.sub}）`);
  });
  lines.push('', '## 三、灯态原因记录', '');
  filtered.value
    .filter(t => t.lampReason)
    .forEach(t => lines.push(`- ${t.objTitle}（${LAMP_MAP[t.lamp]}）：${t.lampReason}`));
  lines.push('', '---', '', '由 DDSOFT-OA 内控审计子系统导出（前端演示态数据）。');
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `内控季度跟踪报告-${period.value}-${stamp}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toastOk('季度跟踪报告已导出为 Markdown 文件');
}

const C11_TRACK_TITLE_MAP = {
  id: '编号',
  period: '季度',
  objType: '对象类型',
  objTitle: '跟踪事项',
  org: '单位',
  progress: '进度(%)',
  lamp: '灯态',
  lampReason: '灯态原因',
  status: '状态',
  overdue: '是否超期',
  hoursOverdue: '超期小时',
  urgeFlag: '是否催报',
  nextPlan: '下季计划',
  ownerName: '责任人',
  updatedAt: '更新时间'
};

function exportTrackCsv(): void {
  if (!filtered.value.length) {
    toastError('当前季度暂无跟踪数据，无法导出');
    return;
  }
  exportRowsAuto({
    fileBase: `ICS季度跟踪台账-${period.value}`,
    title: `内控季度跟踪台账（${period.value}）`,
    rows: filtered.value as unknown as Record<string, unknown>[],
    titleMap: C11_TRACK_TITLE_MAP
  });
  toastOk(`已导出 ${filtered.value.length} 条跟踪记录（CSV）`);
}
</script>

<template>
  <AuditPage title="季度跟踪监测与内控驾驶舱" desc="红黄绿灯跟踪、催报逾期提示与九大内控运营数据块下钻">
    <PageAiAdvice page-key="ics/monitor" />
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportTrackCsv">导出跟踪 CSV</NButton>
      <NButton size="small" type="primary" @click="exportReport">导出季度报告（Markdown）</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading">
      <!-- 上区：季度跟踪 -->
      <PanelCard title="季度跟踪监测" :extra="`${period} · 共 ${filtered.length} 项跟踪对象`">
        <div class="top-row">
          <NSelect
            v-model:value="period"
            size="small"
            :options="periods.map(p => ({ label: p, value: p }))"
            style="width: 130px"
          />
          <div class="lamp-cards">
            <div class="lamp-card">
              <span class="lamp-num red">{{ lampDist.RED }}</span>
              <span class="lamp-label">红灯</span>
              <span class="lamp-track"><i class="red" :style="{ width: `${(lampDist.RED / total) * 100}%` }" /></span>
            </div>
            <div class="lamp-card">
              <span class="lamp-num yellow">{{ lampDist.YELLOW }}</span>
              <span class="lamp-label">黄灯</span>
              <span class="lamp-track">
                <i class="yellow" :style="{ width: `${(lampDist.YELLOW / total) * 100}%` }" />
              </span>
            </div>
            <div class="lamp-card">
              <span class="lamp-num green">{{ lampDist.GREEN }}</span>
              <span class="lamp-label">绿灯</span>
              <span class="lamp-track">
                <i class="green" :style="{ width: `${(lampDist.GREEN / total) * 100}%` }" />
              </span>
            </div>
          </div>
        </div>

        <div v-if="overdueCount || urgeCount" class="warn-strip">
          本季 {{ overdueCount }} 项跟踪超期、{{ urgeCount }} 项待催报，请责任单位限期反馈进展。
        </div>

        <NDataTable
          class="dt"
          :columns="trackColumns"
          :data="filtered"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: QuarterTrack) => r.id"
          :row-class-name="(r: QuarterTrack) => (r.overdue ? 'overdue-row' : '')"
        >
          <template #empty>
            <NEmpty description="本季度暂无跟踪对象" size="small" />
          </template>
        </NDataTable>
      </PanelCard>

      <!-- 下区：驾驶舱 -->
      <PanelCard title="内控运营驾驶舱" extra="点击数据块下钻对应模块">
        <div class="cockpit-grid">
          <button v-for="b in cockpitBlocks" :key="b.key" type="button" class="ck-block" @click="drill(b.key)">
            <span class="ck-title">{{ b.title }}</span>
            <span class="ck-main">{{ b.main }}</span>
            <span class="ck-sub">{{ b.sub }}</span>
            <svg v-if="b.key === 'trend'" :viewBox="`0 0 ${SVG_W} ${SVG_H}`" class="ck-svg">
              <line :x1="PAD" :x2="SVG_W - PAD" :y1="SVG_H - PAD" :y2="SVG_H - PAD" class="grid-line" />
              <polyline :points="trendPath" class="trend-line" />
              <circle
                v-for="(v, i) in trendValues"
                :key="i"
                :cx="trendPoint(i).x"
                :cy="trendPoint(i).y"
                r="2.5"
                class="trend-dot"
              />
              <text v-if="trendLabels.length" :x="PAD" :y="SVG_H - 2" class="trend-label">{{ trendLabels[0] }}</text>
              <text v-if="trendLabels.length > 1" :x="SVG_W - PAD" :y="SVG_H - 2" text-anchor="end" class="trend-label">
                {{ trendLabels[trendLabels.length - 1] }}
              </text>
            </svg>
          </button>
        </div>
      </PanelCard>
    </NSpin>

    <!-- 催报确认（页面级单一弹窗，替代逐行 NPopconfirm） -->
    <NModal
      :show="!!urgeItem"
      preset="card"
      title="发送催报提醒"
      :style="{ width: '420px' }"
      @update:show="(v: boolean) => !v && (urgeItem = null)"
    >
      <div class="c-body">确认向责任单位发送催报提醒？</div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="urgeItem = null">取消</NButton>
          <NButton size="small" type="primary" @click="confirmUrge">确认催报</NButton>
        </div>
      </template>
    </NModal>

    <!-- 灯态抽屉 -->
    <NDrawer v-model:show="lampDrawer.show" :width="460" placement="right">
      <NDrawerContent v-if="lampDrawer.item" :title="`灯态调整 · ${lampDrawer.item.objTitle}`" closable>
        <div class="form-block">
          <label>灯态</label>
          <NSelect
            v-model:value="lampDrawer.lamp"
            size="small"
            :options="[
              { label: '红灯', value: 'RED' },
              { label: '黄灯', value: 'YELLOW' },
              { label: '绿灯', value: 'GREEN' }
            ]"
          />
        </div>
        <div class="form-block">
          <label>
            灯态原因
            <i>*</i>
          </label>
          <NInput
            v-model:value="lampDrawer.reason"
            type="textarea"
            :rows="3"
            size="small"
            placeholder="切换灯态必须填写原因（逾期/措施落实率/轻微滞后/按期等）"
          />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="lampDrawer.show = false">取消</NButton>
            <NButton size="small" type="primary" @click="submitLamp">保存灯态</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.top-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: center;
  margin-bottom: 12px;
}
.lamp-cards {
  display: flex;
  flex: 1 1 auto;
  gap: 16px;
  flex-wrap: wrap;
}
.lamp-card {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1 1 160px;
  min-width: 140px;
}
.lamp-num {
  font-size: 24px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.lamp-num.red {
  color: rgb(var(--error-color));
}
.lamp-num.yellow {
  color: rgb(var(--warning-color));
}
.lamp-num.green {
  color: rgb(var(--success-color));
}
.lamp-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.lamp-track {
  flex: 1 1 auto;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.lamp-track i {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
}
.lamp-track i.red {
  background: rgb(var(--error-color));
}
.lamp-track i.yellow {
  background: rgb(var(--warning-color));
}
.lamp-track i.green {
  background: rgb(var(--success-color));
}
.warn-strip {
  margin-bottom: 12px;
  padding: 10px 16px;
  border: 1px solid rgb(var(--warning-color) / 0.3);
  border-radius: var(--pv-radius);
  background: rgb(var(--warning-color) / 0.08);
  font-size: 12px;
  color: var(--pv-text-2);
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.overdue-row .n-data-table-td) {
  background: rgb(var(--error-color) / 0.04);
}
.dt :deep(.num) {
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.op-btn) {
  padding: 0;
  border: 0;
  background: transparent;
  color: rgb(var(--primary-color));
  font-size: 12px;
  line-height: 1.6;
  cursor: pointer;
}
.dt :deep(.op-btn:hover) {
  text-decoration: underline;
}
.dt :deep(.op-btn:disabled) {
  color: var(--pv-muted);
  cursor: not-allowed;
  text-decoration: none;
}
.dt :deep(.op-warn) {
  color: rgb(var(--warning-color));
}
.dt :deep(.op-danger) {
  color: var(--pv-error);
}
.dt :deep(.sm-tag) {
  display: inline-flex;
  align-items: center;
  padding: 0 8px;
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
  white-space: nowrap;
}
.dt :deep(.sm-plain) {
  color: var(--pv-text-2);
  border: 1px solid var(--pv-border-soft);
}
.dt :deep(.sm-red) {
  color: rgb(var(--error-color));
  background: rgb(var(--error-color) / 0.12);
}
.dt :deep(.sm-yellow) {
  color: rgb(var(--warning-color));
  background: rgb(var(--warning-color) / 0.12);
}
.dt :deep(.sm-green) {
  color: rgb(var(--success-color));
  background: rgb(var(--success-color) / 0.12);
}
.dt :deep(.sm-info) {
  color: rgb(var(--info-color));
  background: rgb(var(--info-color) / 0.12);
}
.dt :deep(.sm-neutral) {
  color: var(--pv-muted);
  background: var(--pv-fill);
}
.c-body {
  font-size: 13px;
  color: var(--pv-text);
  line-height: 1.6;
}
.dt :deep(.status-stack) {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}
.dt :deep(.ops) {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.cockpit-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.ck-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px 20px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
  cursor: pointer;
  text-align: left;
  transition: border-color 0.15s ease;
}
.ck-block:hover {
  border-color: var(--pv-primary);
}
.ck-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.ck-main {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.ck-sub {
  font-size: 12px;
  color: var(--pv-muted);
}
.ck-svg {
  width: 100%;
  height: 90px;
  margin-top: 6px;
}
.grid-line {
  stroke: rgb(var(--base-text-color) / 0.12);
  stroke-width: 1;
}
.trend-line {
  fill: none;
  stroke: rgb(var(--info-color));
  stroke-width: 2;
}
.trend-dot {
  fill: rgb(var(--info-color));
}
.trend-label {
  font-size: 12px;
  fill: var(--pv-muted);
}
.form-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 12px;
}
.form-block label {
  font-size: 12px;
  color: var(--pv-text-2);
}
.form-block i {
  color: rgb(var(--error-color));
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
@media (max-width: 1280px) {
  .cockpit-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
