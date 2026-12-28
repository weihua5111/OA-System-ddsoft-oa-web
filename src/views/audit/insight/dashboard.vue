<script setup lang="ts">
// 20261225-chenweihua：FE-W09-01 领导审计驾驶舱。
// KPI 总览 + 近 12 个月趋势 + 问题按单位 / 类型分布 + 整改率仪表；卡片与分布行可下钻到既有问题 / 整改 / 风险列表。
// 数据出口：insightCoreApi.dashboard（演示态走内存库）。
import { computed, defineOptions, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NEmpty, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { insightCoreApi } from '../api/insight-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { downloadCsv, fileStamp } from '../demo/ext/depth-C07';
import type { InsightKpi, NameValue, TrendPoint } from '../demo/ext/insight-core';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import GapAReadonlyBadge from '../components/gap/GapAReadonlyBadge.vue';

defineOptions({ name: 'AuditInsightDashboard' });

const router = useRouter();
const loading = ref(false);
const err = ref('');
const kpi = ref<InsightKpi | null>(null);
const trend = ref<TrendPoint[]>([]);
const orgDist = ref<NameValue[]>([]);
const typeDist = ref<NameValue[]>([]);
const unitCode = ref<string | null>(null);

const orgOptions = computed(() => orgDist.value.map(o => ({ label: o.label, value: o.code })));

const filteredOrg = computed(() => {
  if (!unitCode.value) return orgDist.value;
  return orgDist.value.filter(o => o.code === unitCode.value);
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [overview, trendData, org, type] = await Promise.all([
      insightCoreApi.dashboard.overview(),
      insightCoreApi.dashboard.trend(),
      insightCoreApi.dashboard.orgDist(),
      insightCoreApi.dashboard.typeDist()
    ]);
    kpi.value = overview;
    trend.value = trendData;
    orgDist.value = org;
    typeDist.value = type;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function go(path: string, query?: Record<string, string>): void {
  router.push({ path, query });
}

// ---------------- 趋势折线 ----------------

// 20261226-chenweihua：趋势图 viewBox 宽度跟随容器实际宽度，1:1 映射像素，
// 避免固定 viewBox 等比居中导致左右出现大片空白。
const SVG_H = 230;
const PAD_L = 36;
const PAD_R = 12;
const PAD_T = 16;
const PAD_B = 28;

const chartEl = ref<HTMLElement | null>(null);
const chartW = ref(720);
let ro: ResizeObserver | null = null;

watch(chartEl, el => {
  ro?.disconnect();
  ro = null;
  if (!el) return;
  // 容器宽度下限 360，过窄时图例会整体缩小而不是挤压标签
  chartW.value = Math.max(360, el.clientWidth);
  ro = new ResizeObserver(([entry]) => {
    chartW.value = Math.max(360, entry.contentRect.width);
  });
  ro.observe(el);
});

onBeforeUnmount(() => ro?.disconnect());

const trendMax = computed(() => Math.max(1, ...trend.value.flatMap(p => [p.findings, p.rectified])));

function xAt(idx: number, count: number): number {
  if (count <= 1) return PAD_L + (chartW.value - PAD_L - PAD_R) / 2;
  return PAD_L + ((chartW.value - PAD_L - PAD_R) * idx) / (count - 1);
}

function yAt(value: number): number {
  const h = SVG_H - PAD_T - PAD_B;
  return PAD_T + h * (1 - value / trendMax.value);
}

function linePoints(key: 'findings' | 'rectified'): string {
  return trend.value.map((p, idx) => `${xAt(idx, trend.value.length).toFixed(1)},${yAt(p[key]).toFixed(1)}`).join(' ');
}

const yTicks = computed(() => [0, Math.round(trendMax.value / 2), trendMax.value]);

// ---------------- 分布条 ----------------

function barRows(list: NameValue[]): Array<{ code: string; label: string; value: number; pct: number }> {
  const max = Math.max(1, ...list.map(x => x.value));
  return list.map(x => ({ code: x.code, label: x.label, value: x.value, pct: Math.round((x.value / max) * 100) }));
}

const orgBars = computed(() => barRows(filteredOrg.value));
const typeBars = computed(() => barRows(typeDist.value));

// ---------------- 整改率仪表 ----------------

const rectifyRate = computed(() => kpi.value?.rectifyRate ?? 0);
const GAUGE_R = 56;
const GAUGE_CX = 72;
const GAUGE_CY = 72;

function gaugeArc(rate: number): string {
  const ratio = Math.min(1, Math.max(0, rate / 100));
  const angle = Math.PI * (1 - ratio);
  const x = GAUGE_CX + GAUGE_R * Math.cos(angle);
  const y = GAUGE_CY - GAUGE_R * Math.sin(angle);
  return `M ${GAUGE_CX - GAUGE_R} ${GAUGE_CY} A ${GAUGE_R} ${GAUGE_R} 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`;
}

function pct(v: number | null | undefined): string {
  return `${Number.isFinite(Number(v)) ? Number(v).toFixed(1) : '0.0'}%`;
}

// C07：按当前驾驶舱数据真实导出 CSV（KPI + 趋势 + 单位/类型分布，长表结构）
function exportDashboard(): void {
  if (!kpi.value) {
    toastError('驾驶舱数据尚未加载完成，暂无可导出内容');
    return;
  }
  const k = kpi.value;
  const rows: Array<[string, string, string | number, string | number]> = [
    ['KPI', '年度计划完成率', pct(k.yearPlanCompleteRate), `已开展 ${k.auditCount} 个 / 超期 ${k.overdueCount}`],
    ['KPI', '发现问题数', k.findingCount, `重大 ${k.majorRiskCount} 项`],
    ['KPI', '整改闭环率', pct(k.rectifyRate), '已闭环/全部在跟踪'],
    ['KPI', '追回及挽回金额(万元)', k.recoveredAmount, ''],
    ['KPI', '重大风险数', k.majorRiskCount, '']
  ];
  trend.value.forEach(t => rows.push(['近12月趋势', t.period, t.findings, t.rectified]));
  orgDist.value.forEach(o => rows.push(['单位分布', o.label, o.value, o.code]));
  typeDist.value.forEach(t => rows.push(['类型分布', t.label, t.value, t.code]));
  downloadCsv(`领导审计驾驶舱_${fileStamp()}.csv`, ['板块', '维度/期间', '数值A', '数值B/编码'], rows);
  toastOk(`已导出驾驶舱数据 ${rows.length} 行（CSV，含 KPI/趋势/分布）`);
}
</script>

<template>
  <AuditPage title="领导审计驾驶舱" desc="年度审计计划完成、发现问题、整改闭环、追回金额与重大风险一屏总览">
    <PageAiAdvice page-key="insight/dashboard" />
    <!-- 20261227 L2-A：洞察驾驶舱只读标注，不做假表单 -->
    <GapAReadonlyBadge
      block
      label="只读驾驶舱"
      reason="本页为审计洞察分析驾驶舱，仅提供指标趋势、组织/类型分布图表与单位筛选查询，数据由各业务台账聚合而来；本页不提供新增、编辑、删除等维护入口，也没有提交、关闭、作废等状态变更操作，故不存在二次确认场景。"
    />
    <template #actions>
      <NSelect
        v-model:value="unitCode"
        size="small"
        clearable
        placeholder="被审计单位（联动单位分布）"
        :options="orgOptions"
        style="width: 240px"
      />
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportDashboard">导出 CSV</NButton>
    </template>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <NSpin :show="loading && !kpi">
      <div v-if="kpi" class="dash">
        <section class="kpi-row">
          <div class="kpi" @click="go('/audit/plan/list')">
            <div class="kpi-label">年度计划完成率</div>
            <div class="kpi-value">{{ pct(kpi.yearPlanCompleteRate) }}</div>
            <div class="kpi-sub">已开展项目 {{ kpi.auditCount }} 个 · 超期 {{ kpi.overdueCount }}</div>
          </div>
          <div class="kpi" @click="go('/audit/finding/list')">
            <div class="kpi-label">发现问题数</div>
            <div class="kpi-value">{{ kpi.findingCount }}</div>
            <div class="kpi-sub">含重大 {{ kpi.majorRiskCount }} 项 · 点击下钻问题清单</div>
          </div>
          <div class="kpi" @click="go('/audit/remediation/dashboard')">
            <div class="kpi-label">整改闭环率</div>
            <div class="kpi-value">{{ pct(kpi.rectifyRate) }}</div>
            <div class="kpi-sub">未闭环事项纳入跟踪审计</div>
          </div>
          <div class="kpi" @click="go('/audit/finding/list')">
            <div class="kpi-label">追回及挽回金额</div>
            <div class="kpi-value">
              {{ kpi.recoveredAmount }}
              <small>万元</small>
            </div>
            <div class="kpi-sub">含追回款项与损失挽回头寸</div>
          </div>
          <div class="kpi" @click="go('/audit/risk/list')">
            <div class="kpi-label">重大风险数</div>
            <div class="kpi-value">{{ kpi.majorRiskCount }}</div>
            <div class="kpi-sub">已纳入风险地图重点跟踪</div>
          </div>
        </section>

        <section class="panel">
          <div class="panel-head">
            <span class="panel-title">近 12 个月趋势</span>
            <div class="legend">
              <span class="legend-item">
                <i class="dot" style="background: #5b7bb5" />
                发现问题
              </span>
              <span class="legend-item">
                <i class="dot" style="background: #2f9e6e" />
                整改完成
              </span>
            </div>
          </div>
          <div v-if="trend.length" ref="chartEl" class="trend-chart">
            <svg :viewBox="`0 0 ${chartW} ${SVG_H}`" class="trend-svg">
              <g v-for="t in yTicks" :key="`t${t}`">
                <line :x1="PAD_L" :x2="chartW - PAD_R" :y1="yAt(t)" :y2="yAt(t)" class="grid-line" />
                <text :x="PAD_L - 6" :y="yAt(t) + 4" class="axis-text" text-anchor="end">{{ t }}</text>
              </g>
              <text
                v-for="(p, idx) in trend"
                :key="p.period"
                :x="xAt(idx, trend.length)"
                :y="SVG_H - 8"
                class="axis-text"
                text-anchor="middle"
              >
                {{ p.period.slice(5) }}
              </text>
              <polyline
                :points="linePoints('findings')"
                fill="none"
                stroke="#5b7bb5"
                stroke-width="1.6"
                stroke-linejoin="round"
              />
              <polyline
                :points="linePoints('rectified')"
                fill="none"
                stroke="#2f9e6e"
                stroke-width="1.6"
                stroke-linejoin="round"
              />
              <g>
                <circle
                  v-for="(p, idx) in trend"
                  :key="`f-${p.period}`"
                  :cx="xAt(idx, trend.length)"
                  :cy="yAt(p.findings)"
                  r="2.4"
                  fill="#5b7bb5"
                />
                <circle
                  v-for="(p, idx) in trend"
                  :key="`r-${p.period}`"
                  :cx="xAt(idx, trend.length)"
                  :cy="yAt(p.rectified)"
                  r="2.4"
                  fill="#2f9e6e"
                />
              </g>
            </svg>
          </div>
          <div v-else class="empty">近 12 个月暂无趋势数据</div>
        </section>

        <section class="grid-2">
          <div class="panel">
            <div class="panel-head">
              <span class="panel-title">问题分布 · 按单位</span>
              <span class="panel-hint">点击行进入问题清单</span>
            </div>
            <div v-if="orgBars.length" class="hbar-list">
              <div
                v-for="b in orgBars"
                :key="b.code"
                class="hbar-row"
                @click="go('/audit/finding/list', { org: b.code })"
              >
                <span class="hbar-label">{{ b.label }}</span>
                <div class="hbar-track"><div class="hbar-fill" :style="{ width: b.pct + '%' }" /></div>
                <span class="hbar-val">{{ b.value }}</span>
              </div>
            </div>
            <div v-else><NEmpty description="暂无单位分布数据" size="small" /></div>
          </div>

          <div class="panel">
            <div class="panel-head">
              <span class="panel-title">问题分布 · 按类型</span>
              <span class="panel-hint">点击行进入问题清单</span>
            </div>
            <div v-if="typeBars.length" class="hbar-list">
              <div
                v-for="b in typeBars"
                :key="b.code"
                class="hbar-row"
                @click="go('/audit/finding/list', { type: b.code })"
              >
                <span class="hbar-label">{{ b.label }}</span>
                <div class="hbar-track"><div class="hbar-fill fill-warn" :style="{ width: b.pct + '%' }" /></div>
                <span class="hbar-val">{{ b.value }}</span>
              </div>
            </div>
            <div v-else><NEmpty description="暂无类型分布数据" size="small" /></div>
          </div>
        </section>

        <section class="panel">
          <div class="panel-head">
            <span class="panel-title">整改闭环情况</span>
            <span class="panel-hint">口径：已闭环问题 / 全部在跟踪问题</span>
          </div>
          <div class="rectify-grid">
            <svg viewBox="0 0 144 96" class="gauge">
              <path :d="gaugeArc(100)" fill="none" stroke="var(--pv-fill)" stroke-width="10" stroke-linecap="round" />
              <path
                :d="gaugeArc(rectifyRate)"
                fill="none"
                stroke="var(--pv-primary)"
                stroke-width="10"
                stroke-linecap="round"
              />
              <text x="72" y="66" class="gauge-num" text-anchor="middle">{{ pct(rectifyRate) }}</text>
            </svg>
            <div class="rectify-side">
              <div class="rectify-row">
                <span class="hbar-label">待整改</span>
                <div class="hbar-track">
                  <div class="hbar-fill fill-error" :style="{ width: `${100 - rectifyRate}%` }" />
                </div>
                <span class="hbar-val">{{ Math.round((kpi.findingCount * (100 - rectifyRate)) / 100) }}</span>
              </div>
              <div class="rectify-row">
                <span class="hbar-label">已闭环</span>
                <div class="hbar-track"><div class="hbar-fill" :style="{ width: `${rectifyRate}%` }" /></div>
                <span class="hbar-val">{{ Math.round((kpi.findingCount * rectifyRate) / 100) }}</span>
              </div>
              <div class="rectify-tip">
                <NTag size="tiny" :bordered="false" type="warning">重大风险 {{ kpi.majorRiskCount }} 项</NTag>
                <span>未闭环事项已推送责任部门限期整改。</span>
              </div>
            </div>
          </div>
        </section>
      </div>
      <NEmpty v-if="!loading && !kpi && !err" description="暂无驾驶舱数据" />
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
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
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
.kpi-label {
  font-size: 13px;
  color: var(--pv-muted);
}
.kpi-value {
  margin-top: 4px;
  font-size: 28px;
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
.grid-2 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
}
.panel {
  min-width: 0;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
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
.panel-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
  white-space: nowrap;
}
.panel-hint {
  font-size: 12px;
  color: var(--pv-muted);
}
.trend-chart {
  width: 100%;
}
.trend-svg {
  display: block;
  width: 100%;
  height: 230px;
}
.grid-line {
  stroke: var(--pv-border-soft);
  stroke-width: 1;
}
.axis-text {
  font-size: 11px;
  fill: var(--pv-muted);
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
.hbar-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.hbar-row {
  display: grid;
  grid-template-columns: 120px minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  min-width: 0;
  cursor: pointer;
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
.fill-warn {
  background: #d99a1c;
}
.fill-error {
  background: var(--pv-error);
}
.hbar-val {
  display: inline-flex;
  align-items: baseline;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.rectify-grid {
  display: flex;
  align-items: center;
  gap: 24px;
}
.gauge {
  width: 144px;
  flex: 0 0 auto;
}
.gauge-num {
  font-size: 16px;
  font-weight: 600;
  fill: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.rectify-side {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.rectify-row {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.rectify-tip {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
}
.empty-sm {
  padding: 10px 0;
  font-size: 12px;
  color: var(--pv-muted);
}
.err {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
@media (max-width: 1280px) {
  .grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
