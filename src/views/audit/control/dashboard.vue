<script setup lang="ts">
// 20261225-chenweihua：内控看板（FE-W01-10）。聚合只读视图：9 张总览卡片 + 风险 5×5 热力图 + 近 12 个月趋势 + 控制覆盖率 + 缺陷分布。
// 数据源：/audit/v1/control/dashboard/**（overview / heatmap / coverage / deficiency / trend / refresh）；演示态走本地内存库。
// 口径：控制排除 INVALID（已失效），风险排除 CANCELLED（已取消）；比率分母为 0 记 0.0%，纳入范围风险为 0 时覆盖率记 100.0%。
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapAReadonlyBadge from '../components/gap/GapAReadonlyBadge.vue';
import '../demo/ext/depth-advice-C03';
import HeatmapMatrix from '../components/HeatmapMatrix.vue';
import { controlDashboardApi } from '../api/control-dashboard-api';
import { errText, toastError, toastOk } from '../feedback';
import { DIMENSION_MAP, RISK_LEVEL_MAP, levelTagType } from '../constants';
import type { ControlDashboardView, HeatmapType, NameValue, UncoveredRisk } from '../types/control-dashboard';
import { c03HtmlReport, c03Table } from '../demo/ext/depth-C03';

const router = useRouter();

const loading = ref(true);
const err = ref('');
const view = ref<ControlDashboardView | null>(null);
const heatType = ref<HeatmapType>('inherent');
const activeCell = ref<{ likelihood: number; impact: number } | null>(null);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [overview, heatmap, coverage, deficiency, trend] = await Promise.all([
      controlDashboardApi.overview(),
      controlDashboardApi.heatmap(heatType.value),
      controlDashboardApi.coverage(),
      controlDashboardApi.deficiency(),
      controlDashboardApi.trend(12)
    ]);
    view.value = { overview, heatmap, coverage, deficiency, trend };
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

async function onRefresh(): Promise<void> {
  try {
    await controlDashboardApi.refresh();
    toastOk('看板已刷新');
    await load();
  } catch (e) {
    toastError(e, '刷新失败');
  }
}

async function switchHeatmap(type: HeatmapType): Promise<void> {
  if (heatType.value === type) return;
  heatType.value = type;
  activeCell.value = null;
  try {
    const heatmap = await controlDashboardApi.heatmap(type);
    if (view.value) view.value.heatmap = heatmap;
  } catch (e) {
    toastError(e, '热力图加载失败');
  }
}

onMounted(load);

// ---------------- 下钻 ----------------

function go(path: string, query?: Record<string, string>): void {
  router.push({ path, query });
}

/** 导出当前看板快照为独立 HTML（可直接用 Word 打开另存 .doc），真实 Blob 下载 */
function exportSnapshot(): void {
  const v = view.value;
  if (!v) {
    toastError('看板数据尚未加载完成，请稍后重试');
    return;
  }
  const o = v.overview;
  const kpiRows: Array<Array<string | number>> = [
    [
      '风险总数 / 已评估 / 重大 / 较大',
      `${o.risk.totalRisks} / ${o.risk.assessedRisks} / ${o.risk.criticalRisks} / ${o.risk.highRisks}`
    ],
    [
      '控制总数 / 关键控制 / 已测试 / 有效',
      `${o.control.totalControls} / ${o.control.keyControls} / ${o.control.testedControls} / ${o.control.effectiveControls}`
    ],
    ['控制测试覆盖率 / 通过率', `${pct(o.control.testCoverageRate)} / ${pct(o.control.testPassRate)}`],
    ['RCM 总数 / 已发布 / 最新版本', `${o.rcm.totalRcm} / ${o.rcm.publishedRcm} / ${o.rcm.latestVersion ?? '-'}`],
    [
      '缺陷总数 / 重大 / 重要 / 一般',
      `${o.deficiency.totalDeficiencies} / ${o.deficiency.majorDeficiencies} / ${o.deficiency.importantDeficiencies} / ${o.deficiency.generalDeficiencies}`
    ],
    [
      '整改中 / 已关闭 / 整改率 / 逾期',
      `${o.deficiency.rectifyingDeficiencies} / ${o.deficiency.closedDeficiencies} / ${pct(o.deficiency.rectifyRate)} / ${o.deficiency.overdueDeficiencies}`
    ],
    [
      'CSA 方案 / 任务总数 / 已完成 / 完成率',
      `${o.csa.schemeCount} / ${o.csa.taskTotal} / ${o.csa.taskDone} / ${pct(o.csa.doneRate)}`
    ],
    [
      'SoD 冲突 / 未处理 / 已豁免 / 已解决',
      `${o.sod.totalConflicts} / ${o.sod.openConflicts} / ${o.sod.waivedConflicts} / ${o.sod.resolvedConflicts}`
    ],
    ['外审发现 / 未关闭', `${o.external.totalFindings} / ${o.external.openFindings}`]
  ];
  let body = `<h2>一、总览指标</h2>${c03Table(['指标', '数值'], kpiRows)}`;
  body += `<h2>二、控制覆盖率（按风险维度）</h2>${c03Table(
    ['风险维度', '风险总数', '已覆盖', '未覆盖', '覆盖率'],
    v.coverage.groups.map(g => [g.dimension, g.totalRisks, g.coveredRisks, g.uncoveredRisks, pct(g.coverageRate)])
  )}`;
  body += `<h2>三、未覆盖风险清单（接口封顶 50 条）</h2>${c03Table(
    ['风险编码', '风险名称', '风险等级', '风险维度'],
    v.coverage.uncoveredRiskList.map(r => [
      r.code,
      r.name,
      RISK_LEVEL_MAP[r.riskLevel] || r.riskLevel,
      DIMENSION_MAP[r.dimension] || r.dimension
    ])
  )}`;
  const nv = (list: NameValue[]) => list.map(x => [x.label || x.code, x.value]);
  body += '<h2>四、缺陷分布</h2>';
  body += c03Table(['按等级', '数量'], nv(v.deficiency.byLevel));
  body += c03Table(['按来源', '数量'], nv(v.deficiency.bySource));
  body += c03Table(['按状态', '数量'], nv(v.deficiency.byStatus));
  body += `<h2>五、近 12 个月趋势</h2>${c03Table(
    ['月份', '风险评估', '控制测试', '新增缺陷', '关闭缺陷', 'CSA 完成'],
    v.trend.points.map(p => [p.period, p.riskAssess, p.controlTest, p.deficiencyNew, p.deficiencyClosed, p.csaDone])
  )}`;
  c03HtmlReport('内控看板快照', '内控看板快照（前端演示数据）', body);
  toastOk('看板快照已导出（HTML，可用 Word 打开）');
}

// ---------------- 格式化 ----------------

/** 20261225-chenweihua：比率格式化，分母 0 / 空值统一兜底 0.0%，避免 NaN 上屏 */
function pct(v: number | null | undefined): string {
  const n = Number(v);
  return `${Number.isFinite(n) ? n.toFixed(1) : '0.0'}%`;
}

function num(v: number | null | undefined): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

// ---------------- 热力图 ----------------

function cellCnt(l: number, i: number): number {
  const c = view.value?.heatmap.cells.find(x => x.likelihood === l && x.impact === i);
  return num(c?.cnt);
}

function onCell(l: number, i: number): void {
  activeCell.value =
    activeCell.value && activeCell.value.likelihood === l && activeCell.value.impact === i
      ? null
      : { likelihood: l, impact: i };
}

function drillCell(): void {
  if (!activeCell.value) return;
  go('/audit/risk/heatmap', { l: String(activeCell.value.likelihood), i: String(activeCell.value.impact) });
}

// ---------------- 覆盖率 ----------------

const coverage = computed(() => view.value?.coverage ?? null);

const coverageGroups = computed<
  Array<{ dimension: string; total: number; covered: number; uncovered: number; rate: number; pct: number }>
>(() =>
  (coverage.value?.groups || []).map(g => ({
    dimension: g.dimension,
    total: num(g.totalRisks),
    covered: num(g.coveredRisks),
    uncovered: num(g.uncoveredRisks),
    rate: num(g.coverageRate),
    pct: Math.round(num(g.coverageRate))
  }))
);

const uncoveredList = computed<UncoveredRisk[]>(() => coverage.value?.uncoveredRiskList || []);

function riskLevelLabel(level: string): string {
  return RISK_LEVEL_MAP[level] || level;
}

function dimensionLabel(dim: string): string {
  return DIMENSION_MAP[dim] || dim;
}

// ---------------- 缺陷分布 ----------------

const deficiency = computed(() => view.value?.deficiency ?? null);

function distMax(list: NameValue[]): number {
  return Math.max(1, ...list.map(x => num(x.value)));
}

function barRows(list: NameValue[]): Array<{ code: string; label: string; value: number; pct: number }> {
  const max = distMax(list);
  return list.map(x => ({
    code: x.code,
    label: x.label,
    value: num(x.value),
    pct: Math.round((num(x.value) / max) * 100)
  }));
}

const levelBars = computed(() => barRows(deficiency.value?.byLevel || []));
const sourceBars = computed(() => barRows(deficiency.value?.bySource || []));
const orgBars = computed(() => barRows(deficiency.value?.byOrg || []));
const statusBars = computed(() => barRows(deficiency.value?.byStatus || []));

// ---------------- 趋势 ----------------

const TREND_SERIES = [
  { key: 'riskAssess', label: '风险评估', color: '#5b7bb5' },
  { key: 'controlTest', label: '控制测试', color: '#2f9e6e' },
  { key: 'deficiencyNew', label: '缺陷新增', color: '#c0392b' },
  { key: 'deficiencyClosed', label: '缺陷关闭', color: '#d99a1c' },
  { key: 'csaDone', label: 'CSA 完成', color: '#8a6d3b' }
] as const;

const points = computed(() => view.value?.trend.points || []);
const trendMax = computed(() =>
  Math.max(
    1,
    ...points.value.flatMap(p => [p.riskAssess, p.controlTest, p.deficiencyNew, p.deficiencyClosed, p.csaDone])
  )
);

const SVG_W = 720;
const SVG_H = 240;
const PAD_L = 36;
const PAD_R = 12;
const PAD_T = 14;
const PAD_B = 28;

function xAt(idx: number, count: number): number {
  if (count <= 1) return PAD_L + (SVG_W - PAD_L - PAD_R) / 2;
  return PAD_L + ((SVG_W - PAD_L - PAD_R) * idx) / (count - 1);
}

function yAt(value: number): number {
  const chartH = SVG_H - PAD_T - PAD_B;
  return PAD_T + chartH * (1 - num(value) / trendMax.value);
}

function seriesLine(key: (typeof TREND_SERIES)[number]['key']): string {
  const count = points.value.length;
  return points.value.map((p, idx) => `${xAt(idx, count).toFixed(1)},${yAt(p[key]).toFixed(1)}`).join(' ');
}

const yTicks = computed(() => [0, Math.round(trendMax.value / 2), trendMax.value]);

const uncoveredColumns = [
  { title: '编号', key: 'code', width: 130, render: (r: UncoveredRisk) => h('span', { class: 'num' }, r.code) },
  {
    title: '风险名称',
    key: 'name',
    minWidth: 200,
    render: (r: UncoveredRisk) => h('div', { class: 'cell-main' }, r.name)
  },
  {
    title: '等级',
    key: 'riskLevel',
    width: 80,
    render: (r: UncoveredRisk) =>
      h(NTag, { size: 'small', bordered: false, type: levelTagType(r.riskLevel) }, () => riskLevelLabel(r.riskLevel))
  },
  { title: '维度', key: 'dimension', width: 110, render: (r: UncoveredRisk) => dimensionLabel(r.dimension) }
];
</script>

<template>
  <AuditPage title="内控看板" desc="风险、控制、RCM 覆盖、缺陷、CSA、SoD、认证与外审发现一屏总览">
    <PageAiAdvice page-key="control/dashboard" />
    <!-- 20261227 L2-A：内控看板只读标注，不做假表单 -->
    <GapAReadonlyBadge
      block
      label="只读看板"
      reason="本页为内控运行看板，展示控制有效性热力图、未覆盖风险与缺陷聚合指标，仅支持热力切换、格子下钻与筛选查询；控制与风险的新增、编辑、删除及测试、评价、整改流转均在对应业务页面办理，本看板不提供维护表单与状态变更操作，故无二次确认场景。"
    />
    <template #actions>
      <NButton size="small" :loading="loading" @click="onRefresh">刷新</NButton>
      <NButton size="small" :disabled="!view" @click="exportSnapshot">导出快照</NButton>
    </template>

    <div class="basis-tip">
      统计口径：控制排除 INVALID（已失效），风险排除 CANCELLED（已取消）；比率分母为 0 记 0.0%，纳入范围风险为 0
      时覆盖率记 100.0%。
    </div>

    <div v-if="err" class="panel err-panel">加载失败：{{ err }}</div>

    <NSpin :show="loading && !view">
      <div v-if="view" class="dash">
        <!-- 9 张总览卡片 -->
        <section class="kpi-row">
          <div class="kpi" @click="go('/audit/risk/list')">
            <div class="kpi-label">风险概览</div>
            <div class="kpi-value">{{ view.overview.risk.totalRisks }}</div>
            <div class="kpi-sub">
              已评估 {{ view.overview.risk.assessedRisks }} · 重大
              <b class="c-critical">{{ view.overview.risk.criticalRisks }}</b>
              · 较大
              <b class="c-high">{{ view.overview.risk.highRisks }}</b>
            </div>
            <div class="kpi-sub">评估记录 {{ view.overview.risk.assessRecords }} 次</div>
          </div>

          <div class="kpi" @click="go('/audit/control/list')">
            <div class="kpi-label">控制概览</div>
            <div class="kpi-value">{{ view.overview.control.totalControls }}</div>
            <div class="kpi-sub">
              关键控制 {{ view.overview.control.keyControls }} · 已测试 {{ view.overview.control.testedControls }} ·
              有效 {{ view.overview.control.effectiveControls }}
            </div>
          </div>

          <div class="kpi" @click="go('/audit/control/list')">
            <div class="kpi-label">控制测试比率</div>
            <div class="kpi-value">
              {{ pct(view.overview.control.testCoverageRate) }}
            </div>
            <div class="kpi-sub">
              测试通过率 {{ pct(view.overview.control.testPassRate) }} · 有效
              {{ view.overview.control.effectiveControls }} / 已测试 {{ view.overview.control.testedControls }}
            </div>
          </div>

          <div class="kpi" @click="go('/audit/rcm/list')">
            <div class="kpi-label">RCM 矩阵</div>
            <div class="kpi-value">
              {{ view.overview.rcm.totalRcm }}
              <small>套</small>
            </div>
            <div class="kpi-sub">
              已发布 {{ view.overview.rcm.publishedRcm }} · 最新版本 {{ view.overview.rcm.latestVersion ?? '—' }}
            </div>
          </div>

          <div class="kpi" @click="go('/audit/deficiency/list')">
            <div class="kpi-label">缺陷概览</div>
            <div class="kpi-value">{{ view.overview.deficiency.totalDeficiencies }}</div>
            <div class="kpi-sub">
              重大 {{ view.overview.deficiency.majorDeficiencies }} · 重要
              {{ view.overview.deficiency.importantDeficiencies }} · 整改中
              {{ view.overview.deficiency.rectifyingDeficiencies }}
            </div>
            <div class="kpi-sub">
              超期 {{ view.overview.deficiency.overdueDeficiencies }} · 关闭率
              {{ pct(view.overview.deficiency.rectifyRate) }}
            </div>
          </div>

          <div class="kpi" @click="go('/audit/csa/task')">
            <div class="kpi-label">CSA 完成率</div>
            <div class="kpi-value">{{ pct(view.overview.csa.doneRate) }}</div>
            <div class="kpi-sub">
              任务 {{ view.overview.csa.taskDone }} / {{ view.overview.csa.taskTotal }} · 方案
              {{ view.overview.csa.schemeCount }}
            </div>
          </div>

          <div class="kpi" @click="go('/audit/sod/conflict', { status: 'OPEN' })">
            <div class="kpi-label">SoD 冲突</div>
            <div class="kpi-value">{{ view.overview.sod.totalConflicts }}</div>
            <div class="kpi-sub">
              待处理 {{ view.overview.sod.openConflicts }} · 已豁免 {{ view.overview.sod.waivedConflicts }} · 已整改
              {{ view.overview.sod.resolvedConflicts }}
            </div>
          </div>

          <div class="kpi kpi-static">
            <div class="kpi-label">认证符合性</div>
            <div class="kpi-value">{{ pct(view.overview.cert.certRate) }}</div>
            <div class="kpi-sub">
              符合 {{ view.overview.cert.compliantControls }} / 关键控制 {{ view.overview.cert.certBaseControls }} ·
              认证条目 {{ view.overview.cert.certEntries }}
            </div>
          </div>

          <div class="kpi" @click="go('/audit/external/finding')">
            <div class="kpi-label">外审发现</div>
            <div class="kpi-value">{{ view.overview.external.totalFindings }}</div>
            <div class="kpi-sub">待处理 / 整改中 {{ view.overview.external.openFindings }}</div>
          </div>
        </section>

        <!-- 热力图 + 覆盖率 -->
        <section class="grid-2">
          <div class="panel">
            <div class="panel-head">
              <span class="panel-title">风险热力图（可能性 × 影响）</span>
              <span class="heat-type">
                <NButton
                  size="tiny"
                  :type="heatType === 'inherent' ? 'primary' : 'default'"
                  @click="switchHeatmap('inherent')"
                >
                  固有风险
                </NButton>
                <NButton
                  size="tiny"
                  :type="heatType === 'residual' ? 'primary' : 'default'"
                  @click="switchHeatmap('residual')"
                >
                  剩余风险
                </NButton>
              </span>
            </div>
            <HeatmapMatrix :cells="view.heatmap.cells" :active="activeCell" @cell="onCell" />
            <div class="hm-tip">
              <template v-if="activeCell">
                已选：可能性 {{ activeCell.likelihood }} × 影响 {{ activeCell.impact }}，风险
                <b>{{ cellCnt(activeCell.likelihood, activeCell.impact) }}</b>
                项
                <NButton text type="primary" size="tiny" @click="drillCell">查看落格明细 →</NButton>
              </template>
              <template v-else>共 {{ view.overview.risk.totalRisks }} 项有效风险参与落格（不含已取消）</template>
            </div>

            <div class="panel-head mt">
              <span class="panel-title">缺陷分布</span>
              <span class="panel-hint">
                共 {{ deficiency?.total ?? 0 }} 项 · 关闭率 {{ pct(deficiency?.rectifyRate) }} · 超期
                {{ deficiency?.overdue ?? 0 }}
              </span>
            </div>
            <div class="dist-grid">
              <div class="dist-col">
                <div class="dist-col-title">按等级</div>
                <div v-if="levelBars.length" class="hbar-list">
                  <div v-for="b in levelBars" :key="b.code" class="hbar-row">
                    <span class="hbar-label">{{ b.label }}</span>
                    <div class="hbar-track"><div class="hbar-fill" :style="{ width: b.pct + '%' }" /></div>
                    <span class="hbar-val">{{ b.value }}</span>
                  </div>
                </div>
                <div v-else><NEmpty description="暂无数据" size="small" /></div>
              </div>
              <div class="dist-col">
                <div class="dist-col-title">按来源</div>
                <div v-if="sourceBars.length" class="hbar-list">
                  <div v-for="b in sourceBars" :key="b.code" class="hbar-row">
                    <span class="hbar-label">{{ b.label }}</span>
                    <div class="hbar-track"><div class="hbar-fill" :style="{ width: b.pct + '%' }" /></div>
                    <span class="hbar-val">{{ b.value }}</span>
                  </div>
                </div>
                <div v-else><NEmpty description="暂无数据" size="small" /></div>
              </div>
              <div class="dist-col">
                <div class="dist-col-title">按单位</div>
                <div v-if="orgBars.length" class="hbar-list">
                  <div v-for="b in orgBars" :key="b.code" class="hbar-row">
                    <span class="hbar-label">{{ b.label }}</span>
                    <div class="hbar-track"><div class="hbar-fill" :style="{ width: b.pct + '%' }" /></div>
                    <span class="hbar-val">{{ b.value }}</span>
                  </div>
                </div>
                <div v-else><NEmpty description="暂无数据" size="small" /></div>
              </div>
              <div class="dist-col">
                <div class="dist-col-title">按状态</div>
                <div v-if="statusBars.length" class="hbar-list">
                  <div v-for="b in statusBars" :key="b.code" class="hbar-row">
                    <span class="hbar-label">{{ b.label }}</span>
                    <div class="hbar-track"><div class="hbar-fill" :style="{ width: b.pct + '%' }" /></div>
                    <span class="hbar-val">{{ b.value }}</span>
                  </div>
                </div>
                <div v-else><NEmpty description="暂无数据" size="small" /></div>
              </div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-head">
              <span class="panel-title">控制覆盖率</span>
              <span class="panel-hint">
                已覆盖 {{ coverage?.coveredRisks ?? 0 }} / {{ coverage?.totalRisks ?? 0 }} · 未覆盖
                {{ coverage?.uncoveredRiskCount ?? 0 }}
              </span>
            </div>
            <div class="cov-summary">
              <div class="cov-rate">{{ pct(coverage?.coverageRate) }}</div>
              <div class="cov-rate-sub">纳入范围风险的 RCM 覆盖比例（无纳入风险时记 100.0%）</div>
            </div>

            <div class="hbar-list mt">
              <div v-for="g in coverageGroups" :key="g.dimension" class="hbar-row cov-row">
                <span class="hbar-label">{{ dimensionLabel(g.dimension) }}</span>
                <div class="hbar-track">
                  <div class="hbar-fill" :style="{ width: g.pct + '%' }" />
                </div>
                <span class="hbar-val">
                  <b>{{ g.rate.toFixed(1) }}%</b>
                  <span v-if="g.uncovered > 0" class="c-red">· 未覆盖 {{ g.uncovered }}</span>
                </span>
              </div>
              <div v-if="!coverageGroups.length"><NEmpty description="暂无维度分组" size="small" /></div>
            </div>

            <div class="panel-head mt">
              <span class="panel-title">未覆盖风险清单</span>
              <NButton text type="primary" size="tiny" @click="go('/audit/risk/list')">进入风险库 →</NButton>
            </div>
            <NDataTable
              class="dt"
              :columns="uncoveredColumns"
              :data="uncoveredList"
              :bordered="false"
              size="small"
              :pagination="false"
              :row-key="(r: UncoveredRisk) => r.id"
            >
              <template #empty>
                <NEmpty description="暂无未覆盖风险" size="small" />
              </template>
            </NDataTable>
          </div>
        </section>

        <!-- 趋势 -->
        <section class="panel">
          <div class="panel-head">
            <span class="panel-title">近 12 个月趋势</span>
            <div class="legend">
              <span v-for="s in TREND_SERIES" :key="s.key" class="legend-item">
                <i class="dot" :style="{ background: s.color }" />
                <span>{{ s.label }}</span>
              </span>
            </div>
          </div>
          <div v-if="points.length" class="trend-chart">
            <svg :viewBox="`0 0 ${SVG_W} ${SVG_H}`" class="trend-svg">
              <g v-for="t in yTicks" :key="`t${t}`">
                <line :x1="PAD_L" :x2="SVG_W - PAD_R" :y1="yAt(t)" :y2="yAt(t)" class="grid-line" />
                <text :x="PAD_L - 6" :y="yAt(t) + 4" class="axis-text" text-anchor="end">{{ t }}</text>
              </g>
              <text
                v-for="(p, idx) in points"
                :key="p.period"
                :x="xAt(idx, points.length)"
                :y="SVG_H - 8"
                class="axis-text"
                text-anchor="middle"
              >
                {{ p.period.slice(5) }}
              </text>
              <polyline
                v-for="s in TREND_SERIES"
                :key="s.key"
                :points="seriesLine(s.key)"
                fill="none"
                :stroke="s.color"
                stroke-width="1.6"
                stroke-linejoin="round"
              />
              <g v-for="s in TREND_SERIES" :key="`c-${s.key}`">
                <circle
                  v-for="(p, idx) in points"
                  :key="`${s.key}-${p.period}`"
                  :cx="xAt(idx, points.length)"
                  :cy="yAt(p[s.key])"
                  r="2.4"
                  :fill="s.color"
                />
              </g>
            </svg>
          </div>
          <NEmpty v-else description="近 12 个月暂无趋势数据" size="small" />
        </section>
      </div>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.dash {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.basis-tip {
  font-size: 12px;
  color: var(--pv-muted);
}
.kpi-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.kpi {
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  cursor: pointer;
  transition: border-color 0.15s;
  min-width: 0;
}
.kpi:hover {
  border-color: var(--pv-primary);
}
.kpi-static {
  cursor: default;
}
.kpi-static:hover {
  border-color: var(--pv-border-soft);
}
.kpi-label {
  font-size: 13px;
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
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.c-critical {
  color: var(--pv-text-2);
}
.c-high {
  color: var(--pv-text-2);
}
.c-red {
  color: var(--pv-error);
}
.grid-2 {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 16px;
}
.panel {
  min-width: 0;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.err-panel {
  color: var(--pv-error);
  border-color: var(--pv-error);
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-head.mt {
  margin-top: 16px;
}
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
  white-space: nowrap;
}
.panel-hint {
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.heat-type {
  display: inline-flex;
  gap: 8px;
}
.hm-tip {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.dist-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.dist-col {
  min-width: 0;
}
.dist-col-title {
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.hbar-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.hbar-list.mt {
  margin-top: 12px;
}
.hbar-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  min-width: 0;
}
.cov-row .hbar-val {
  text-align: right;
}
.hbar-label {
  min-width: 0;
  color: var(--pv-text-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.hbar-track {
  height: 8px;
  border-radius: 2px;
  background: var(--pv-fill);
  overflow: hidden;
}
.hbar-fill {
  height: 100%;
  background: var(--pv-primary);
  border-radius: 2px;
  transition: width 0.3s ease;
}
.hbar-val {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  text-align: right;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  min-width: 0;
}
.cov-summary {
  display: flex;
  align-items: baseline;
  gap: 12px;
}
.cov-rate {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.cov-rate-sub {
  font-size: 12px;
  color: var(--pv-muted);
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
.num,
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.cell-main,
.dt :deep(.cell-main) {
  color: var(--pv-text);
  line-height: 1.4;
}
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
}
.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  flex: 0 0 auto;
}
.trend-chart {
  width: 100%;
}
.trend-svg {
  display: block;
  width: 100%;
  height: 240px;
}
.grid-line {
  stroke: var(--pv-border-soft);
  stroke-width: 1;
}
.axis-text {
  font-size: 11px;
  fill: var(--pv-muted);
}
@media (max-width: 1440px) {
  .kpi-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
