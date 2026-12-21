<script setup lang="ts">
/* eslint-disable prettier/prettier */
// 制造效能分析页：效能总览 / OEE 分析 / 可靠性与维修 / 点检定修 / 预算管理 五域视图（TPM + 设备可靠性 + 预算实践）。
// 依赖：AsPage/AsKpi/AsPanel/AsTable/AsChart、OeeGauge/PmTimeline/MfgEquipmentDrawer、各录入弹框、mfg-charts、mfg-demo。
// 约束：演示态扩展设备档案与点检执行记录；后台态不读演示种子，缺省字段展示「—」或空态不编造；删除与执行二次确认。
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { type DataTableColumns, useDialog, useMessage } from 'naive-ui';
import { executePm, getBudgetItems, getBudgetPage, getMetricPage, getOeePage, getPmPage, getReliability, removeOeeRecord } from '@/service/api/asset';
import { useAuth } from '@/hooks/business/auth';
import type { ReliabilityVO } from '@/types/api/asset';
import AsChart from './components/AsChart.vue';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import BudgetItemModal from './components/BudgetItemModal.vue';
import BudgetModal from './components/BudgetModal.vue';
import MetricModal from './components/MetricModal.vue';
import MfgEquipmentDrawer from './components/MfgEquipmentDrawer.vue';
import OeeGauge from './components/OeeGauge.vue';
import OeeModal from './components/OeeModal.vue';
import PmModal from './components/PmModal.vue';
import PmTimeline from './components/PmTimeline.vue';
import { type TagTone, moneyCell, numCell, tagCell, twoLineCell } from './components/cell';
import { db, fmtMoney } from './demo';
import { mapBudgetItemVO, mapBudgetVO, mapMetricVO, mapOeeRecordVO, mapPmPlanVO } from './demo/f1-map';
import { isBackendMode } from './demo/source';
import type { Budget, BudgetItem, Metric, OeeRecord, PmPlan } from './demo/f1-types';
import { ASSET_F1_PERMS } from './perms';
import {
  type Criticality, type EquipmentAlert, type EquipmentReliability, GRADE_TONE, MFG_TARGETS, type OeeGrade, type PmExecution,
  budgetMeta, inspectCatalog, inspectNames, mfgDemo, mfgEquipment, oeeGrade, pmDueState, summarizeLoss
} from './demo/mfg-demo';
import { type BudgetSlice, type LossSummary, type ParetoPoint, type RelTrendPoint, type ReliabilityPoint, useMfgCharts } from './mfg-charts';
defineOptions({ name: 'AssetMfg' });

const message = useMessage();
const dialog = useDialog();
// 20261220-chenweihua：写操作按钮按 perms.ts 权限码门控，读操作不门控。
const { hasAuth } = useAuth();
const activeTab = ref('overview');

function dateStr(d: Date): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function fmtDateTime(d: Date): string {
  return `${dateStr(d)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
const pct = (v: number): string => `${(v * 100).toFixed(1)}%`;
const today = computed(() => dateStr(new Date()));

// ===== 弹框 / 抽屉状态 =====
const editor = reactive({
  oee: { show: false, mode: 'add' as 'add' | 'edit', row: null as OeeRecord | null },
  metric: { show: false },
  pm: { show: false, mode: 'add' as 'add' | 'edit', row: null as PmPlan | null },
  budget: { show: false, mode: 'add' as 'add' | 'edit', row: null as Budget | null },
  item: { show: false, budgetId: '' }
});
const budgetDrawer = ref(false);
const activeBudgetId = ref('');
const showEquip = ref(false);
const equipId = ref('');

// ===== 后台态数据承接 =====
const backend = reactive({
  oee: [] as OeeRecord[], metrics: [] as Metric[], pm: [] as PmPlan[],
  budgets: [] as Budget[], items: [] as BudgetItem[], reliability: [] as ReliabilityVO[]
});
const oeeRows = computed(() => (isBackendMode() ? backend.oee : db.oeeRecords));
const metricRows = computed(() => (isBackendMode() ? backend.metrics : db.metrics));
const pmRows = computed(() => (isBackendMode() ? backend.pm : db.pmPlans));
const budgetRows = computed(() => (isBackendMode() ? backend.budgets : db.budgets));
const allItems = computed(() => (isBackendMode() ? backend.items : db.budgetItems));
// 点检执行历史为演示态扩展能力；后台接口未提供时置空，不拿种子冒充。
const executionRows = computed<PmExecution[]>(() => (isBackendMode() ? [] : mfgDemo.pmExecutions));

async function loadAll(): Promise<void> {
  if (!isBackendMode()) return;
  const [oee, metrics, rel, pm, budgets] = await Promise.allSettled([
    getOeePage({ pageNum: 1, pageSize: 200 }), getMetricPage({ pageNum: 1, pageSize: 200 }),
    getReliability(), getPmPage({ pageNum: 1, pageSize: 200 }), getBudgetPage({ pageNum: 1, pageSize: 200 })
  ]);
  if (oee.status === 'fulfilled') backend.oee = oee.value.rows.map(mapOeeRecordVO);
  if (metrics.status === 'fulfilled') backend.metrics = metrics.value.rows.map(mapMetricVO);
  if (rel.status === 'fulfilled') backend.reliability = rel.value;
  if (pm.status === 'fulfilled') backend.pm = pm.value.rows.map(mapPmPlanVO);
  if (budgets.status === 'fulfilled') backend.budgets = budgets.value.rows.map(mapBudgetVO);
  // 分布图与抽屉需要全量明细，逐预算取数；失败只置空，不回退种子。
  const items = await Promise.allSettled(backend.budgets.map(b => getBudgetItems(b.id)));
  backend.items = items.flatMap(r => (r.status === 'fulfilled' ? r.value.map(mapBudgetItemVO) : []));
}
onMounted(loadAll);
watch(isBackendMode, loadAll);

// ===== 基础聚合 =====
const sortedOee = computed<OeeRecord[]>(() => [...oeeRows.value].sort((a, b) => (b.statDate || '').localeCompare(a.statDate || '') || a.assetName.localeCompare(b.assetName)));

function avgOee(key: keyof Pick<OeeRecord, 'availability' | 'performance' | 'quality' | 'oee'>): number {
  const rows = oeeRows.value;
  return rows.length ? rows.reduce((s, r) => s + r[key], 0) / rows.length : 0;
}
function assetNameOf(assetId: string): string {
  return mfgEquipment[assetId]?.assetName ?? metricRows.value.find(m => m.assetId === assetId)?.assetName ?? pmRows.value.find(p => p.assetId === assetId)?.assetId ?? assetId;
}
function pmScoreOf(assetId: string): number {
  const plans = pmRows.value.filter(p => p.assetId === assetId && p.status === '启用');
  if (!plans.length) return 0;
  const states = plans.map(p => pmDueState(p, today.value));
  if (states.includes('逾期')) return 0;
  if (states.includes('临期')) return 0.8;
  return 1;
}

type Agg = ReliabilityPoint & { count: number; downtime: number; repair: number; parts: number; plan: number };
const reliabilityDetail = computed<Agg[]>(() => {
  if (isBackendMode()) {
    return backend.reliability.map(r => ({
      assetId: r.assetId ?? '', assetName: r.assetName ?? r.assetId ?? '',
      mtbf: Number(r.mtbf ?? 0), mttr: Number(r.mttr ?? 0), availability: Number(r.availability ?? 0),
      count: 0, downtime: 0, repair: 0, parts: 0, plan: 0
    }));
  }
  const planByAsset = new Map<string, number>();
  oeeRows.value.forEach(o => planByAsset.set(o.assetId, (planByAsset.get(o.assetId) ?? 0) + o.planMinutes));
  const map = new Map<string, Agg>();
  metricRows.value.forEach(m => {
    const cur = map.get(m.assetId) ?? { assetId: m.assetId, assetName: m.assetName, mtbf: 0, mttr: 0, availability: 0, count: 0, downtime: 0, repair: 0, parts: 0, plan: 0 };
    cur.downtime += m.downtimeMin; cur.repair += m.repairMin; cur.parts += m.partsChanged; cur.count += 1;
    map.set(m.assetId, cur);
  });
  return [...map.values()].map(v => {
    const plan = planByAsset.get(v.assetId) ?? 0;
    return {
      ...v, plan,
      mtbf: v.count ? Math.max(0, (plan - v.downtime) / 60 / v.count) : 0,
      mttr: v.count ? v.repair / v.count / 60 : 0,
      availability: plan ? Math.max(0, 1 - v.downtime / plan) : 0
    };
  });
});
const reliabilityRows = computed<ReliabilityPoint[]>(() => reliabilityDetail.value.map(r => ({ assetId: r.assetId, assetName: r.assetName, mtbf: r.mtbf, mttr: r.mttr, availability: r.availability })));
function avgRel(key: keyof Pick<ReliabilityPoint, 'mtbf' | 'mttr' | 'availability'>): number {
  const rows = reliabilityRows.value;
  return rows.length ? rows.reduce((s, r) => s + r[key], 0) / rows.length : 0;
}

const responseOkCount = computed(() => metricRows.value.filter(m => m.responseMin <= MFG_TARGETS.responseMin).length);
const repairOkCount = computed(() => metricRows.value.filter(m => m.repairMin <= MFG_TARGETS.repairMin).length);
const responseRate = computed(() => (metricRows.value.length ? Number(((responseOkCount.value / metricRows.value.length) * 100).toFixed(1)) : 0));
const repairRate = computed(() => (metricRows.value.length ? Number(((repairOkCount.value / metricRows.value.length) * 100).toFixed(1)) : 0));

// ===== 点检定修聚合 =====
const activePmCount = computed(() => pmRows.value.filter(p => p.status === '启用').length);
const overduePmCount = computed(() => pmRows.value.filter(p => pmDueState(p, today.value) === '逾期').length);
const dueSoonCount = computed(() => pmRows.value.filter(p => pmDueState(p, today.value) === '临期').length);
interface ExecStats { total: number; onTime: number; late: number; rate: number }
const execStats = computed<ExecStats>(() => {
  const rows = executionRows.value;
  const total = rows.length;
  const onTime = rows.filter(r => r.executedAt.slice(0, 10) <= r.plannedDate).length;
  return { total, onTime, late: total - onTime, rate: total ? Number(((onTime / total) * 100).toFixed(1)) : 0 };
});
type PmTableRow = PmPlan & { dueState: string; inspectText: string };
const pmTableRows = computed<PmTableRow[]>(() => pmRows.value.map(p => ({ ...p, dueState: pmDueState(p, today.value), inspectText: inspectNames(p.inspectItemIds) })));
interface PmDueRow { plan: PmTableRow; state: string; days: number; text: string }
function dueCountdown(days: number): string {
  if (days < 0) return `逾期 ${-days} 天`;
  if (days === 0) return '今日到期';
  return `${days} 天后到期`;
}
const pmDueRows = computed<PmDueRow[]>(() => pmTableRows.value
  .filter(p => p.dueState === '逾期' || p.dueState === '临期')
  .map(p => {
    const days = Math.round((Date.parse(p.nextDueDate) - Date.parse(today.value)) / 86400000);
    return { plan: p, state: p.dueState, days, text: dueCountdown(days) };
  })
  .sort((a, b) => a.plan.nextDueDate.localeCompare(b.plan.nextDueDate)));
const pmCompleted = computed(() => [...executionRows.value]
  .sort((a, b) => b.executedAt.localeCompare(a.executedAt))
  .map(e => ({ id: e.id, planName: e.planName, assetName: e.assetName, executedAt: e.executedAt, executor: e.executor })));

// ===== 预算聚合 =====
const budgetRate = (b: Budget): number => (b.totalAmount > 0 ? b.usedAmount / b.totalAmount : 0);
const budgetPct = (b: Budget): number => Math.min(100, budgetRate(b) * 100);
const budgetRemain = (b: Budget): number => Math.max(0, b.totalAmount - b.usedAmount);
const executingBudgets = computed(() => budgetRows.value.filter(b => b.status === '执行中'));
const budgetWarnRows = computed<Budget[]>(() => executingBudgets.value
  .filter(b => budgetRate(b) >= MFG_TARGETS.budgetWarn)
  .slice()
  .sort((a, b) => budgetRate(b) - budgetRate(a)));
const isBudgetWarn = (b: Budget): boolean => b.status === '执行中' && budgetRate(b) >= MFG_TARGETS.budgetWarn;
const budgetFillClass = (b: Budget): string => {
  if (budgetRate(b) >= 1) return 'is-over';
  return budgetRate(b) >= MFG_TARGETS.budgetWarn ? 'is-warn' : '';
};
const budgetMetaOf = (b: Budget) => budgetMeta[b.id] ?? null;
const budgetExecTotal = computed(() => executingBudgets.value.reduce((s, b) => s + b.totalAmount, 0));
const budgetExecUsed = computed(() => executingBudgets.value.reduce((s, b) => s + b.usedAmount, 0));
const budgetExecRemain = computed(() => Math.max(0, budgetExecTotal.value - budgetExecUsed.value));
const budgetExecRate = computed(() => (budgetExecTotal.value ? (budgetExecUsed.value / budgetExecTotal.value) * 100 : 0));

// ===== 设备健康与损失结构 =====
interface HealthRow {
  assetId: string; assetName: string; criticality: Criticality | '—';
  latest: OeeRecord | null; availability: number; performance: number; quality: number;
  dayDelta: number | null; health: number; grade: OeeGrade;
}
function dayDeltaOf(assetId: string): number | null {
  const hist = sortedOee.value.filter(r => r.assetId === assetId);
  if (hist.length < 2) return null;
  return Number((hist[0].oee - hist[1].oee).toFixed(4));
}
function healthRowOf(assetId: string): HealthRow {
  const latest = sortedOee.value.find(r => r.assetId === assetId) ?? null;
  const rel = reliabilityDetail.value.find(x => x.assetId === assetId);
  const oeeVal = latest ? latest.oee : 0;
  const avail = rel ? rel.availability : 0;
  const health = Number(((oeeVal * 0.6) + (avail * 0.25) + (pmScoreOf(assetId) * 0.15)).toFixed(4));
  return {
    assetId,
    assetName: latest ? latest.assetName : assetNameOf(assetId),
    criticality: mfgEquipment[assetId]?.criticality ?? '—',
    latest,
    availability: latest ? latest.availability : 0,
    performance: latest ? latest.performance : 0,
    quality: latest ? latest.quality : 0,
    dayDelta: dayDeltaOf(assetId),
    health,
    grade: oeeGrade(health)
  };
}
const healthRows = computed<HealthRow[]>(() => {
  const ids = new Set<string>();
  sortedOee.value.forEach(r => ids.add(r.assetId));
  metricRows.value.forEach(m => ids.add(m.assetId));
  pmRows.value.forEach(p => ids.add(p.assetId));
  const rows: HealthRow[] = [];
  ids.forEach(assetId => rows.push(healthRowOf(assetId)));
  return rows.sort((a, b) => b.health - a.health);
});
interface AssetLossRow extends LossSummary { assetId: string; assetName: string; oee: number }
const assetLossRows = computed<AssetLossRow[]>(() => {
  const map = new Map<string, OeeRecord[]>();
  oeeRows.value.forEach(r => map.set(r.assetId, [...(map.get(r.assetId) ?? []), r]));
  return [...map.values()].map(rows => {
    const s = summarizeLoss(rows);
    return { assetId: rows[0].assetId, assetName: rows[0].assetName, plan: s.plan, downtime: s.downtime, speed: s.speed, quality: s.quality, good: s.good, oee: s.oee };
  }).sort((a, b) => a.oee - b.oee);
});

// ===== 派生告警（真实规则：OEE 未达标 / MTTR 超目标 / 维修时效超目标 / 定检逾期 / 按期率低 / 预算预警）=====
interface MfgAlert { id: string; level: 'error' | 'warning'; title: string; detail: string; tab: string; assetId?: string; budgetId?: string; openDrawer: boolean; actionLabel: string }
function oeeAlerts(): MfgAlert[] {
  const out: MfgAlert[] = [];
  healthRows.value.forEach(row => {
    if (!row.latest || row.latest.oee >= MFG_TARGETS.oee) return;
    out.push({
      id: `oee-${row.assetId}`, level: row.latest.oee < 0.7 ? 'error' : 'warning',
      title: `${row.assetName} OEE 低于目标`,
      detail: `最新 ${(row.latest.oee * 100).toFixed(1)}%（${row.latest.statDate}），目标 85%`,
      tab: 'oee', assetId: row.assetId, openDrawer: true, actionLabel: '查看设备'
    });
  });
  return out;
}
function relAlerts(): MfgAlert[] {
  const out: MfgAlert[] = [];
  reliabilityDetail.value.forEach(r => {
    if (!r.count || r.mttr <= MFG_TARGETS.mttrH) return;
    out.push({
      id: `mttr-${r.assetId}`, level: 'warning', title: `${r.assetName} MTTR 超目标`,
      detail: `平均修复 ${r.mttr.toFixed(2)} h > 目标 1.50 h（故障 ${r.count} 单）`,
      tab: 'reliability', assetId: r.assetId, openDrawer: true, actionLabel: '查看设备'
    });
  });
  return out;
}
function metricAlerts(): MfgAlert[] {
  const out: MfgAlert[] = [];
  metricRows.value.forEach(m => {
    const respOver = m.responseMin > MFG_TARGETS.responseMin;
    const repOver = m.repairMin > MFG_TARGETS.repairMin;
    if (!respOver && !repOver) return;
    const parts: string[] = [];
    if (respOver) parts.push(`响应 ${m.responseMin} 分钟 > 15`);
    if (repOver) parts.push(`修复 ${m.repairMin} 分钟 > 120`);
    out.push({
      id: `wo-${m.id}`, level: repOver ? 'error' : 'warning', title: `${m.assetName} 维修时效超目标`,
      detail: `工单 ${m.woId}：${parts.join('，')}`,
      tab: 'reliability', assetId: m.assetId, openDrawer: true, actionLabel: '查看设备'
    });
  });
  return out;
}
function pmAlerts(): MfgAlert[] {
  const out: MfgAlert[] = [];
  pmRows.value.forEach(p => {
    if (pmDueState(p, today.value) !== '逾期') return;
    out.push({
      id: `pm-${p.id}`, level: 'error', title: `定检计划逾期 · ${p.planName}`,
      detail: `${p.assetName} 应于 ${p.nextDueDate} 执行，已超期未执行`,
      tab: 'pm', assetId: p.assetId, openDrawer: false, actionLabel: '去执行'
    });
  });
  const s = execStats.value;
  if (s.total && s.rate < MFG_TARGETS.pmCompliance * 100) {
    out.push({
      id: 'pm-rate', level: 'warning', title: '点检按期率低于目标',
      detail: `当前 ${s.rate}% < 目标 95%（按期 ${s.onTime}/${s.total} 项）`,
      tab: 'pm', openDrawer: false, actionLabel: '查看记录'
    });
  }
  return out;
}
function budgetAlerts(): MfgAlert[] {
  return budgetWarnRows.value.map(b => {
    const rate = budgetRate(b) * 100;
    return {
      id: `bg-${b.id}`, level: rate >= 100 ? 'error' : 'warning', title: `预算预警 · ${b.budgetName}`,
      detail: `执行率 ${rate.toFixed(1)}% ≥ 85%，已占用 ${fmtMoney(b.usedAmount)} / ${fmtMoney(b.totalAmount)}`,
      tab: 'budget', budgetId: b.id, openDrawer: false, actionLabel: '查看预算'
    };
  });
}
const LEVEL_RANK: Record<string, number> = { error: 0, warning: 1 };
const alerts = computed<MfgAlert[]>(() => [...oeeAlerts(), ...relAlerts(), ...metricAlerts(), ...pmAlerts(), ...budgetAlerts()]
  .sort((a, b) => (LEVEL_RANK[a.level] ?? 2) - (LEVEL_RANK[b.level] ?? 2)));

// ===== 顶部全局 KPI =====
function oeeKpiTone(value: number): 'success' | 'warning' | 'danger' {
  if (value >= MFG_TARGETS.oee) return 'success';
  return value >= 0.75 ? 'warning' : 'danger';
}
function pmKpiTone(rate: number | null): 'default' | 'success' | 'warning' {
  if (rate === null) return 'default';
  return rate >= MFG_TARGETS.pmCompliance * 100 ? 'success' : 'warning';
}
type KpiTone = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'default';
interface KpiItem { label: string; value: string | number; unit: string; sub: string; icon: string; tone: KpiTone; hint: string }
const kpis = computed<KpiItem[]>(() => {
  const oee = avgOee('oee');
  const avail = avgRel('availability');
  const pmRate = execStats.value.total ? execStats.value.rate : null;
  return [
    {
      label: '综合 OEE', value: (oee * 100).toFixed(1), unit: '%',
      sub: `目标 85% · 记录 ${oeeRows.value.length} 条`,
      icon: 'mdi:chart-line', tone: oeeKpiTone(oee),
      hint: '口径：统计范围内 OEE 记录的算术平均；OEE = 时间利用率 × 性能效率 × 质量合格率，世界级基准 85%。'
    },
    {
      label: '设备可用率', value: (avail * 100).toFixed(1), unit: '%',
      sub: `MTBF ${avgRel('mtbf').toFixed(1)} h · MTTR ${avgRel('mttr').toFixed(2)} h`,
      icon: 'mdi:shield-check-outline', tone: avail >= MFG_TARGETS.availability ? 'success' : 'warning',
      hint: '口径：1 − 停机分钟 / 计划分钟，按设备工时聚合后取平均；目标 ≥ 95%。'
    },
    {
      label: '点检按期率', value: pmRate === null ? '—' : pmRate.toFixed(1), unit: pmRate === null ? '' : '%',
      sub: pmRate === null ? '后台暂无执行历史' : `执行 ${execStats.value.total} 项 · 按期 ${execStats.value.onTime} 项`,
      icon: 'mdi:calendar-check-outline', tone: pmKpiTone(pmRate),
      hint: '口径：定修执行记录中实际执行日 ≤ 计划到期日的比例；目标 ≥ 95%，演示态含最近 8 条执行历史，后台模式暂未接执行历史时展示「—」。'
    },
    {
      label: '预算执行率', value: budgetExecRate.value.toFixed(1), unit: '%',
      sub: `执行中 ${executingBudgets.value.length} 项 · 预警 ${budgetWarnRows.value.length} 项`,
      icon: 'mdi:cash-multiple', tone: budgetWarnRows.value.length ? 'warning' : 'success',
      hint: '口径：执行中预算已占用 / 总额（不含已关闭预算）；单项执行率 ≥ 85% 触发预警。'
    }
  ];
});

// ===== 业务域摘要条 =====
interface SummaryItem { label: string; value: string; sub: string; warn: boolean }
const relSummary = computed<SummaryItem[]>(() => [
  { label: '平均 MTBF', value: `${avgRel('mtbf').toFixed(1)} h`, sub: `目标 ≥ ${MFG_TARGETS.mtbfH} h · 故障 ${metricRows.value.length} 单`, warn: avgRel('mtbf') < MFG_TARGETS.mtbfH },
  { label: '平均 MTTR', value: `${avgRel('mttr').toFixed(2)} h`, sub: `目标 ≤ ${MFG_TARGETS.mttrH.toFixed(2)} h`, warn: avgRel('mttr') > MFG_TARGETS.mttrH },
  { label: '设备可用率', value: pct(avgRel('availability')), sub: `目标 ≥ ${pct(MFG_TARGETS.availability)}`, warn: avgRel('availability') < MFG_TARGETS.availability },
  { label: '维修时效达成', value: `${responseRate.value}% / ${repairRate.value}%`, sub: `响应 ≤15 分 ${responseOkCount.value}/${metricRows.value.length} · 修复 ≤120 分 ${repairOkCount.value}/${metricRows.value.length}`, warn: responseOkCount.value < metricRows.value.length || repairOkCount.value < metricRows.value.length }
]);
const pmSummary = computed<SummaryItem[]>(() => [
  { label: '启用计划', value: `${activePmCount.value} 项`, sub: `共 ${pmRows.value.length} 项计划（${pmRows.value.length - activePmCount.value} 项停用）`, warn: false },
  { label: '7 日内到期', value: `${dueSoonCount.value} 项`, sub: `今天 ${today.value} 起 7 天内到期`, warn: false },
  { label: '逾期未执行', value: `${overduePmCount.value} 项`, sub: '到期日早于今天且计划启用', warn: overduePmCount.value > 0 },
  { label: '点检按期率', value: execStats.value.total ? `${execStats.value.rate}%` : '—', sub: execStats.value.total ? `按期 ${execStats.value.onTime}/${execStats.value.total} 项 · 目标 ≥ 95%` : '暂无执行记录', warn: execStats.value.total > 0 && execStats.value.rate < MFG_TARGETS.pmCompliance * 100 }
]);
const budgetSummary = computed<SummaryItem[]>(() => [
  { label: '执行中预算总额', value: fmtMoney(budgetExecTotal.value), sub: `${executingBudgets.value.length} 项执行中预算`, warn: false },
  { label: '已占用', value: fmtMoney(budgetExecUsed.value), sub: `整体执行率 ${budgetExecRate.value.toFixed(1)}%`, warn: false },
  { label: '可用余额', value: fmtMoney(budgetExecRemain.value), sub: '执行中预算总额 − 已占用', warn: false },
  { label: '预警项', value: `${budgetWarnRows.value.length} 项`, sub: '执行中且执行率 ≥ 85%', warn: budgetWarnRows.value.length > 0 }
]);

// ===== 图表 =====
const relTrend = computed<RelTrendPoint[]>(() => {
  const rows = [...metricRows.value].sort((a, b) => a.startTime.localeCompare(b.startTime));
  return rows.map((m, i) => {
    const prev = rows[i - 1];
    const gap = prev ? (new Date(m.startTime).getTime() - new Date(prev.startTime).getTime()) / 3600000 : 0;
    return { label: m.startTime.slice(5, 16) || `第${i + 1}单`, mtbf: prev && Number.isFinite(gap) ? Number(Math.max(0, gap).toFixed(1)) : null, mttr: Number((m.repairMin / 60).toFixed(2)) };
  });
});
// 演示态按故障类型聚合停机分钟；后台 VO 无故障分类字段时回退按设备聚合，不编造分类。
const paretoRows = computed<ParetoPoint[]>(() => {
  const map = new Map<string, number>();
  metricRows.value.forEach(m => {
    const key = m.faultType || m.assetName || '未分类';
    map.set(key, (map.get(key) ?? 0) + m.downtimeMin);
  });
  const rows = [...map.entries()].sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((s, r) => s + r[1], 0) || 1;
  let acc = 0;
  return rows.map(([name, value]) => ({ name, value, cum: ((acc += value) / total) * 100 }));
});
const budgetDist = computed<BudgetSlice[]>(() => {
  const map = new Map<string, number>();
  allItems.value.forEach(i => map.set(i.bizType, (map.get(i.bizType) ?? 0) + i.amount));
  return [...map.entries()].map(([name, value]) => ({ name, value }));
});
const lossSummary = computed<LossSummary>(() => summarizeLoss(oeeRows.value));
const { relOption, paretoOption, availOption, budgetDistOption, lossOption } = useMfgCharts({ relTrend, paretoRows, reliabilityRows, budgetDist, pmRows, lossSummary });

// ===== 表格行模型 =====
type OeeRow = OeeRecord & { grade: OeeGrade };
const oeeTableRows = computed<OeeRow[]>(() => sortedOee.value.map(r => ({ ...r, grade: oeeGrade(r.oee) })));
type MetricRow = Metric & { faultTypeText: string; maintenanceTypeText: string; slaState: string };
const metricTableRows = computed<MetricRow[]>(() => [...metricRows.value]
  .sort((a, b) => b.startTime.localeCompare(a.startTime))
  .map(m => {
    const faultTypeText = m.faultType || '未分类';
    const maintenanceTypeText = m.maintenanceType ?? '未分类';
    const respOver = m.responseMin > MFG_TARGETS.responseMin;
    const repOver = m.repairMin > MFG_TARGETS.repairMin;
    let slaState = '达标';
    if (respOver && repOver) slaState = '响应修复超时';
    else if (respOver) slaState = '响应超时';
    else if (repOver) slaState = '修复超时';
    return { ...m, faultTypeText, maintenanceTypeText, slaState };
  }));
type ExecRow = PmExecution & { onTime: string };
const execTableRows = computed<ExecRow[]>(() => [...executionRows.value]
  .sort((a, b) => b.executedAt.localeCompare(a.executedAt))
  .map(e => ({ ...e, onTime: e.executedAt.slice(0, 10) <= e.plannedDate ? '按期' : '逾期' })));

// ===== 筛选与列定义 =====
function uniqueNames(list: { assetName: string }[]): { label: string; value: string }[] {
  return [...new Set(list.map(v => v.assetName))].map(name => ({ label: name, value: name }));
}
const oeeFilters = computed(() => [
  { key: 'assetName', label: '设备', options: uniqueNames(oeeRows.value) },
  { key: 'grade', label: 'OEE 评级', options: ['A', 'B', 'C', 'D'].map(v => ({ label: `${v} 级`, value: v })) }
]);
const metricFilters = computed(() => [
  { key: 'assetName', label: '设备', options: uniqueNames(metricRows.value) },
  { key: 'maintenanceTypeText', label: '维修类型', options: ['故障维修', '预防维修', '改善维修', '未分类'].map(v => ({ label: v, value: v })) },
  { key: 'slaState', label: '时效判定', options: ['达标', '响应超时', '修复超时', '响应修复超时'].map(v => ({ label: v, value: v })) }
]);
const pmFilters = computed(() => [
  { key: 'status', label: '计划状态', options: ['启用', '停用'].map(v => ({ label: v, value: v })) },
  { key: 'dueState', label: '到期状态', options: ['逾期', '临期', '正常', '停用'].map(v => ({ label: v, value: v })) }
]);
const execFilters = [
  { key: 'result', label: '执行结果', options: ['正常', '发现异常', '待复检'].map(v => ({ label: v, value: v })) },
  { key: 'onTime', label: '按期判定', options: ['按期', '逾期'].map(v => ({ label: v, value: v })) }
];

function deltaClass(v: number | null): string {
  if (v === null) return 'delta-flat';
  if (v > 0) return 'delta-up';
  if (v < 0) return 'delta-down';
  return 'delta-flat';
}
function deltaText(v: number | null): string {
  if (v === null) return '—';
  const n = v * 100;
  return `${n > 0 ? '+' : ''}${n.toFixed(1)}%`;
}
function criticalityTone(c: string): TagTone {
  if (c === '关键') return 'error';
  return c === '重要' ? 'warning' : 'info';
}
function availTone(v: number): TagTone {
  if (v >= MFG_TARGETS.availability) return 'success';
  return v >= 0.9 ? 'warning' : 'error';
}
function dueTone(state: string): TagTone {
  if (state === '逾期') return 'error';
  return state === '临期' ? 'warning' : 'success';
}
function budgetRateTone(b: Budget): TagTone {
  const r = budgetRate(b);
  if (r >= 1) return 'error';
  return r >= MFG_TARGETS.budgetWarn ? 'warning' : 'success';
}
const pmActionVisible = (row: PmPlan, action: 'view' | 'edit'): boolean => action === 'view' || row.status === '启用';
function gradeToneOf(grade: OeeGrade): TagTone {
  return GRADE_TONE[grade];
}
function latestOeeText(h: HealthRow): string {
  return h.latest ? pct(h.latest.oee) : '—';
}
function latestOeeTone(h: HealthRow): TagTone {
  return h.latest ? GRADE_TONE[oeeGrade(h.latest.oee)] : 'default';
}
const rowKeyAsset = (r: { assetId: string }): string => r.assetId;
const rowKeyId = (r: { id: string }): string => r.id;
const oeeColumns: DataTableColumns<OeeRow> = [
  { title: '设备', key: 'assetName', width: 160, render: r => twoLineCell(r.assetName, r.assetId) },
  { title: '统计日期', key: 'statDate', width: 100 },
  { title: '计划/运行(分)', key: 'planMinutes', width: 118, render: r => numCell(`${r.planMinutes}/${r.runMinutes}`) },
  { title: '产出/不良', key: 'outputQty', width: 98, render: r => numCell(`${r.outputQty}/${r.defectQty}`) },
  { title: '时间利用率', key: 'availability', width: 88, render: r => pct(r.availability) },
  { title: '性能效率', key: 'performance', width: 82, render: r => pct(r.performance) },
  { title: '合格率', key: 'quality', width: 76, render: r => pct(r.quality) },
  { title: 'OEE', key: 'oee', width: 118, render: r => tagCell(`${pct(r.oee)} · ${r.grade}`, GRADE_TONE[r.grade]) }
];
const assetLossColumns: DataTableColumns<AssetLossRow> = [
  { title: '设备', key: 'assetName', width: 126, render: r => twoLineCell(r.assetName, r.assetId) },
  { title: '停机损失', key: 'downtime', width: 76, render: r => tagCell(r.downtime.toFixed(1), r.downtime > r.plan * 0.1 ? 'error' : 'warning') },
  { title: '速度损失', key: 'speed', width: 76, render: r => numCell(r.speed.toFixed(1)) },
  { title: '质量损失', key: 'quality', width: 76, render: r => numCell(r.quality.toFixed(1)) },
  { title: '有效产出', key: 'good', width: 76, render: r => numCell(r.good.toFixed(1)) },
  { title: 'OEE', key: 'oee', width: 98, render: r => tagCell(`${(r.oee * 100).toFixed(1)}% · ${oeeGrade(r.oee)}`, GRADE_TONE[oeeGrade(r.oee)]) }
];
const relColumns: DataTableColumns<Agg> = [
  { title: '设备', key: 'assetName', width: 164, render: r => twoLineCell(r.assetName, r.assetId) },
  { title: '关键等级', key: 'criticality', width: 74, render: r => tagCell(mfgEquipment[r.assetId]?.criticality ?? '—', criticalityTone(mfgEquipment[r.assetId]?.criticality ?? '—')) },
  { title: '故障单数', key: 'count', width: 74, render: r => (r.count ? numCell(r.count) : '—') },
  { title: '总停机(分)', key: 'downtime', width: 88, render: r => numCell(r.downtime) },
  { title: 'MTBF(h)', key: 'mtbf', width: 94, render: r => numCell(r.mtbf.toFixed(1)) },
  { title: 'MTTR(h)', key: 'mttr', width: 90, render: r => tagCell(r.mttr.toFixed(2), r.mttr <= MFG_TARGETS.mttrH ? 'success' : 'error') },
  { title: '可用率', key: 'availability', width: 92, render: r => tagCell(pct(r.availability), availTone(r.availability)) },
  { title: '换件数', key: 'parts', width: 68, render: r => numCell(r.parts) }
];
function maintenanceTone(text: string): TagTone {
  if (text === '预防维修') return 'info';
  return text === '未分类' ? 'default' : 'warning';
}
function bizTone(type: string): TagTone {
  if (type === '项目') return 'primary';
  return type === '合同' ? 'info' : 'warning';
}
const metricColumns: DataTableColumns<MetricRow> = [
  { title: '工单 / 开始时间', key: 'woId', width: 150, render: r => twoLineCell(r.woId, r.startTime) },
  { title: '设备', key: 'assetName', width: 126, render: r => twoLineCell(r.assetName, r.assetId) },
  { title: '故障类型 / 根因', key: 'faultTypeText', width: 160, render: r => twoLineCell(r.faultTypeText, r.cause || '—') },
  { title: '维修类型', key: 'maintenanceTypeText', width: 84, render: r => tagCell(r.maintenanceTypeText, maintenanceTone(r.maintenanceTypeText)) },
  { title: '响应/修复(分)', key: 'responseMin', width: 100, render: r => (r.responseMin > MFG_TARGETS.responseMin || r.repairMin > MFG_TARGETS.repairMin ? tagCell(`${r.responseMin}/${r.repairMin}`, 'error') : numCell(`${r.responseMin}/${r.repairMin}`)) },
  { title: '停机(分)', key: 'downtimeMin', width: 74, render: r => numCell(r.downtimeMin) },
  { title: '挂起(分)', key: 'hangMin', width: 68, render: r => numCell(r.hangMin) },
  { title: '换件', key: 'partsChanged', width: 50, render: r => numCell(r.partsChanged) },
  { title: '维修工', key: 'technician', width: 70, render: r => r.technician || '—' },
  { title: '时效判定', key: 'slaState', width: 100, render: r => tagCell(r.slaState, r.slaState === '达标' ? 'success' : 'error') }
];
const pmColumns: DataTableColumns<PmTableRow> = [
  { title: '点检计划', key: 'planName', width: 184, render: r => twoLineCell(r.planName, r.planNo) },
  { title: '设备', key: 'assetName', width: 152, render: r => twoLineCell(r.assetName, r.assetId) },
  { title: '周期(天)', key: 'cycleDays', width: 78, render: r => numCell(r.cycleDays) },
  { title: '下次到期', key: 'nextDueDate', width: 100 },
  { title: '到期状态', key: 'dueState', width: 88, render: r => tagCell(r.dueState, dueTone(r.dueState)) },
  { title: '计划状态', key: 'status', width: 82, render: r => tagCell(r.status, r.status === '启用' ? 'success' : 'default') },
  { title: '点检项', key: 'inspectText', width: 240, ellipsis: { tooltip: true }, render: r => r.inspectText || '—' }
];
const execColumns: DataTableColumns<ExecRow> = [
  { title: '点检计划', key: 'planName', width: 184, render: r => twoLineCell(r.planName, r.planNo) },
  { title: '设备', key: 'assetName', width: 144 },
  { title: '计划日期', key: 'plannedDate', width: 96 },
  { title: '实际执行', key: 'executedAt', width: 132 },
  { title: '执行人', key: 'executor', width: 74 },
  { title: '结果', key: 'result', width: 94, render: r => tagCell(r.result, r.result === '正常' ? 'success' : 'warning') },
  { title: '工时(分)', key: 'durationMin', width: 78, render: r => numCell(r.durationMin) },
  { title: '工单号', key: 'woNo', width: 142 },
  { title: '按期', key: 'onTime', width: 72, render: r => tagCell(r.onTime, r.onTime === '按期' ? 'success' : 'error') },
  { title: '备注', key: 'remark', width: 220, ellipsis: { tooltip: true } }
];
const budgetColumns: DataTableColumns<Budget> = [
  { title: '预算', key: 'budgetName', width: 162, render: r => twoLineCell(r.budgetName, r.budgetCode) },
  { title: '总额(元)', key: 'totalAmount', width: 102, render: r => moneyCell(fmtMoney(r.totalAmount)) },
  { title: '已占用(元)', key: 'usedAmount', width: 102, render: r => moneyCell(fmtMoney(r.usedAmount)) },
  { title: '执行率', key: 'rate', width: 70, render: r => tagCell(`${(budgetRate(r) * 100).toFixed(1)}%`, budgetRateTone(r)) }
];
const itemColumns: DataTableColumns<BudgetItem> = [
  { title: '业务类型', key: 'bizType', width: 86, render: r => tagCell(r.bizType, bizTone(r.bizType)) },
  { title: '业务编号', key: 'bizId', width: 124 },
  { title: '业务名称', key: 'bizName', width: 190, ellipsis: { tooltip: true } },
  { title: '金额(元)', key: 'amount', width: 118, render: r => fmtMoney(r.amount) },
  { title: '备注', key: 'remark', width: 140, ellipsis: { tooltip: true } }
];

// ===== 设备档案抽屉 =====
const activeBudget = computed(() => budgetRows.value.find(b => b.id === activeBudgetId.value) ?? null);
const itemRows = computed(() => allItems.value.filter(i => i.budgetId === activeBudgetId.value));
const equipProfile = computed(() => mfgEquipment[equipId.value] ?? null);
const equipHistory = computed(() => sortedOee.value.filter(r => r.assetId === equipId.value));
const equipRel = computed<EquipmentReliability | null>(() => {
  const r = reliabilityDetail.value.find(x => x.assetId === equipId.value);
  return r ? { mtbf: r.mtbf, mttr: r.mttr, availability: r.availability, count: r.count, downtime: r.downtime, parts: r.parts } : null;
});
const equipMetrics = computed(() => metricTableRows.value.filter(m => m.assetId === equipId.value));
const equipPlans = computed(() => pmTableRows.value.filter(p => p.assetId === equipId.value));
const equipAlerts = computed<EquipmentAlert[]>(() => alerts.value
  .filter(a => a.assetId === equipId.value)
  .map(a => ({ level: a.level, text: `${a.title}：${a.detail}` })));

// ===== 页头主按钮随页签切换 =====
type ActionKey = 'oee' | 'metric' | 'pm' | 'budget';
const headerAction = computed<{ key: ActionKey; label: string; perm: string } | null>(() => {
  const map: Record<string, { key: ActionKey; label: string; perm: string }> = {
    oee: { key: 'oee', label: '＋ 录入 OEE', perm: ASSET_F1_PERMS.mfgOeeAdd.code },
    reliability: { key: 'metric', label: '＋ 录入工时指标', perm: ASSET_F1_PERMS.mfgMetricAdd.code },
    pm: { key: 'pm', label: '＋ 新建定修计划', perm: ASSET_F1_PERMS.mfgPmAdd.code },
    budget: { key: 'budget', label: '＋ 新建预算', perm: ASSET_F1_PERMS.mfgBudgetAdd.code }
  };
  return map[activeTab.value] ?? null;
});
// 20261220-chenweihua：行内写操作按权限过滤，保留只读动作。
const oeeActions = computed<('view' | 'edit')[]>(() => {
  const actions: ('view' | 'edit')[] = [];
  if (hasAuth(ASSET_F1_PERMS.mfgOeeEdit.code)) actions.push('view');
  if (hasAuth(ASSET_F1_PERMS.mfgOeeRemove.code)) actions.push('edit');
  return actions;
});
const pmActions = computed<('view' | 'edit')[]>(() => {
  const actions: ('view' | 'edit')[] = [];
  if (hasAuth(ASSET_F1_PERMS.mfgPmEdit.code)) actions.push('view');
  if (hasAuth(ASSET_F1_PERMS.mfgPmExecute.code)) actions.push('edit');
  return actions;
});
function addCurrent(): void {
  const action = headerAction.value;
  if (!action) return;
  if (action.key === 'oee') openOee('add');
  else if (action.key === 'metric') editor.metric.show = true;
  else if (action.key === 'pm') openPm('add');
  else openBudget('add');
}

// ===== 操作 =====
function confirm(title: string, content: string, action: () => Promise<void>): void {
  dialog.warning({ title, content, positiveText: '确认', negativeText: '取消', onPositiveClick: action });
}
async function deleteOee(row: OeeRecord): Promise<void> {
  if (isBackendMode()) {
    try { await removeOeeRecord(row.id); } catch { message.error('删除失败，请重试'); return; }
  } else {
    const index = db.oeeRecords.findIndex(o => o.id === row.id);
    if (index >= 0) db.oeeRecords.splice(index, 1);
  }
  message.success('OEE 记录已删除');
  await loadAll();
}
function askDeleteOee(row: OeeRecord): void {
  confirm('删除确认', `确认删除 ${row.assetName} 在 ${row.statDate} 的 OEE 记录？不可恢复。`, () => deleteOee(row));
}
async function execute(row: PmPlan): Promise<void> {
  if (isBackendMode()) {
    try { await executePm(row.id); } catch { message.error('执行失败，请重试'); return; }
  } else {
    const plan = db.pmPlans.find(p => p.id === row.id);
    if (!plan) return;
    const now = new Date();
    const plannedDate = plan.nextDueDate || today.value;
    const seq = mfgDemo.pmExecutions.length + 1;
    const itemCount = plan.inspectItemIds.split(',').filter(v => v.trim()).length;
    mfgDemo.pmExecutions.unshift({
      id: `PE-${Date.now()}`, planId: plan.id, planNo: plan.planNo, planName: plan.planName, assetId: plan.assetId, assetName: plan.assetName,
      plannedDate, executedAt: fmtDateTime(now), executor: mfgEquipment[plan.assetId]?.owner ?? '管理员', result: '正常',
      durationMin: Math.max(20, Math.min(180, itemCount * 25 + 15)), woNo: `WO-${today.value.replace(/-/g, '')}-${String(seq).padStart(3, '0')}`,
      remark: '执行定修计划自动生成记录'
    });
    const dueMs = plannedDate ? Date.parse(`${plannedDate}T00:00:00`) : Number.NaN;
    const todayMs = Date.parse(`${today.value}T00:00:00`);
    const base = Number.isFinite(dueMs) && dueMs >= todayMs ? new Date(dueMs) : new Date();
    base.setDate(base.getDate() + plan.cycleDays);
    plan.nextDueDate = dateStr(base);
    plan.status = '启用';
  }
  message.success('定修工单已生成');
  await loadAll();
}
function askExecute(row: PmPlan): void {
  // 20261220-chenweihua：PmTimeline 内已按权限隐藏「执行」按钮，此处入口守卫兜底。
  if (!hasAuth(ASSET_F1_PERMS.mfgPmExecute.code)) {
    message.warning('暂无执行定修计划权限');
    return;
  }
  confirm('执行定修计划', `确认执行「${row.planName}」？将生成工单、写入执行记录并推进下次到期日，不可撤销。`, () => execute(row));
}
function openOee(mode: 'add' | 'edit', row?: OeeRecord): void {
  editor.oee.mode = mode; editor.oee.row = row ?? null; editor.oee.show = true;
}
function openPm(mode: 'add' | 'edit', row?: PmPlan): void {
  editor.pm.mode = mode; editor.pm.row = row ?? null; editor.pm.show = true;
}
function openBudget(mode: 'add' | 'edit', row?: Budget): void {
  editor.budget.mode = mode; editor.budget.row = row ?? null; editor.budget.show = true;
}
function openBudgetDrawer(row: Budget): void {
  activeBudgetId.value = row.id;
  budgetDrawer.value = true;
}
function editActiveBudget(): void {
  if (activeBudget.value) openBudget('edit', activeBudget.value);
}
function appendItem(): void {
  if (!activeBudget.value || activeBudget.value.status === '已关闭') {
    message.warning('已关闭预算不可追加占用');
    return;
  }
  editor.item.budgetId = activeBudget.value.id;
  editor.item.show = true;
}
function openEquipment(assetId: string): void {
  equipId.value = assetId;
  showEquip.value = true;
}
function goTabFromDrawer(tab: string): void {
  activeTab.value = tab;
  showEquip.value = false;
}
function handleAlert(a: MfgAlert): void {
  if (a.budgetId) {
    const b = budgetRows.value.find(x => x.id === a.budgetId);
    if (b) openBudgetDrawer(b);
    return;
  }
  if (a.assetId && a.openDrawer) {
    openEquipment(a.assetId);
    return;
  }
  activeTab.value = a.tab;
}
</script>

<template>
  <!-- eslint-disable prettier/prettier -->
  <AsPage
    title="制造效能管理"
    desc="TPM 五域视图：效能总览 → OEE 分析 → 可靠性与维修 → 点检定修 → 预算管理。口径：OEE = 时间利用率 × 性能效率 × 质量合格率；MTBF / MTTR / 可用率按设备工时聚合；OEE 未达标、MTTR / 维修时效超目标、定检逾期、预算 ≥85% 自动派生告警。"
  >
    <template #actions>
      <NButton
        v-if="headerAction && hasAuth(headerAction.perm)"
        size="small"
        type="primary"
        @click="addCurrent"
      >
        {{ headerAction.label }}
      </NButton>
    </template>

    <div class="kpi-grid"><AsKpi v-for="k in kpis" :key="k.label" v-bind="k" /></div>

    <NTabs v-model:value="activeTab" type="line" size="small" class="mfg-tabs">
      <NTabPane name="overview">
        <template #tab>
          <span class="tab-label">效能总览 <em :class="{ 'is-alert': alerts.length > 0 }">{{ alerts.length }}</em></span>
        </template>
        <div class="two-col">
          <AsPanel title="OEE 损失瀑布" extra="全部设备汇总 · 计划工时 → 停机 / 速度 / 质量损失 → 有效产出工时">
            <AsChart v-if="oeeRows.length" :option="lossOption" :height="280" />
            <NEmpty v-else size="small" description="暂无 OEE 记录，无法计算损失结构" class="pad-empty" />
          </AsPanel>
          <AsPanel title="设备健康排行" extra="健康分 = OEE 60% + 可用率 25% + 点检状态 15%">
            <div v-if="healthRows.length" class="health-list">
              <button v-for="(h, idx) in healthRows" :key="h.assetId" type="button" class="health-row" @click="openEquipment(h.assetId)">
                <span class="health-rank" :class="{ 'is-top': idx === 0 }">{{ idx + 1 }}</span>
                <span class="health-name">
                  <strong>{{ h.assetName }}</strong>
                  <small>{{ h.assetId.slice(-6) }} · {{ h.criticality }}设备</small>
                </span>
                <span class="health-metric"><em>最新 OEE</em><NTag size="small" :bordered="false" :type="latestOeeTone(h)">{{ latestOeeText(h) }}</NTag></span>
                <span class="health-delta" :class="deltaClass(h.dayDelta)">{{ deltaText(h.dayDelta) }}</span>
                <span class="health-metric"><em>健康分</em><NTag size="small" :bordered="false" :type="gradeToneOf(h.grade)">{{ (h.health * 100).toFixed(1) }} · {{ h.grade }}</NTag></span>
                <span class="health-go">档案 →</span>
              </button>
            </div>
            <NEmpty v-else size="small" description="暂无设备健康数据" class="pad-empty" />
          </AsPanel>
        </div>
        <div class="three-col">
          <AsPanel title="异常与行动项" :extra="`${alerts.length} 项 · 由实时指标自动派生`">
            <div v-if="alerts.length" class="alert-list">
              <button v-for="a in alerts" :key="a.id" type="button" class="alert-row" :class="`is-${a.level}`" @click="handleAlert(a)">
                <span class="alert-dot" />
                <span class="alert-body">
                  <strong>{{ a.title }}</strong>
                  <small>{{ a.detail }}</small>
                </span>
                <span class="alert-go">{{ a.actionLabel }} →</span>
              </button>
            </div>
            <NEmpty v-else size="small" description="当前无异常，各项指标均在目标内" class="pad-empty" />
          </AsPanel>
          <AsPanel title="近 7 日点检到期" :extra="`${pmDueRows.length} 项临期 / 逾期`">
            <div v-if="pmDueRows.length" class="due-list">
              <button v-for="d in pmDueRows" :key="d.plan.id" type="button" class="due-row" @click="activeTab = 'pm'">
                <span class="due-main">
                  <strong>{{ d.plan.planName }}</strong>
                  <small>{{ d.plan.assetName }} · 到期 {{ d.plan.nextDueDate }} · {{ d.text }}</small>
                </span>
                <NTag size="small" :bordered="false" :type="dueTone(d.state)">{{ d.state }}</NTag>
              </button>
            </div>
            <NEmpty v-else size="small" description="近 7 日无到期定检计划" class="pad-empty" />
          </AsPanel>
          <AsPanel title="预算预警" :extra="`${budgetWarnRows.length} 项执行中预算 ≥ 85%`">
            <div v-if="budgetWarnRows.length" class="warn-list">
              <button v-for="b in budgetWarnRows" :key="b.id" type="button" class="warn-row" @click="openBudgetDrawer(b)">
                <div class="warn-head">
                  <strong>{{ b.budgetName }}</strong>
                  <span>{{ (budgetRate(b) * 100).toFixed(1) }}%</span>
                </div>
                <div class="budget-track"><div class="budget-fill" :class="budgetFillClass(b)" :style="{ width: `${budgetPct(b)}%` }" /></div>
                <small>{{ fmtMoney(b.usedAmount) }} / {{ fmtMoney(b.totalAmount) }} · 可用 {{ fmtMoney(budgetRemain(b)) }}</small>
              </button>
            </div>
            <NEmpty v-else size="small" description="执行中预算执行率均低于 85%" class="pad-empty" />
          </AsPanel>
        </div>
      </NTabPane>

      <NTabPane name="oee">
        <template #tab>
          <span class="tab-label">OEE 分析 <em>{{ oeeRows.length }}</em></span>
        </template>
        <AsPanel title="OEE 综合分析" extra="仪表盘对标 85% · 三因子分解 · 按日趋势 · 设备最新对比">
          <OeeGauge v-if="oeeRows.length" :records="oeeRows" :height="260" />
          <NEmpty v-else size="small" description="暂无 OEE 记录" class="pad-empty" />
        </AsPanel>
        <div class="two-col">
          <AsPanel title="OEE 损失瀑布" extra="按当前全部 OEE 记录汇总 · 单位分钟">
            <AsChart v-if="oeeRows.length" :option="lossOption" :height="270" />
            <NEmpty v-else size="small" description="暂无 OEE 记录" class="pad-empty" />
          </AsPanel>
          <AsPanel title="按设备损失结构" extra="损失合计 + 有效产出 = 计划工时（各设备计划工时见 OEE 记录明细）">
            <NDataTable v-if="assetLossRows.length" size="small" :bordered="false" :columns="assetLossColumns" :data="assetLossRows" :row-key="rowKeyAsset" />
            <NEmpty v-else size="small" description="暂无损失结构数据" class="pad-empty" />
          </AsPanel>
        </div>
        <AsPanel title="OEE 记录明细" extra="录入计划 / 运行时间、节拍与产出，三因子与 OEE 自动计算落库">
          <AsTable
            :rows="oeeTableRows"
            :columns="oeeColumns"
            row-key="id"
            :search-keys="['assetId', 'assetName', 'statDate']"
            search-placeholder="搜索设备 / 日期"
            :filters="oeeFilters"
            :actions="oeeActions"
            :action-labels="{ view: '编辑', edit: '删除' }"
            :page-size="8"
            empty-text="暂无 OEE 记录，点击右上角「录入 OEE」新增"
            @view="openOee('edit', $event)"
            @edit="askDeleteOee"
          />
        </AsPanel>
      </NTabPane>

      <NTabPane name="reliability">
        <template #tab>
          <span class="tab-label">可靠性与维修 <em>{{ metricRows.length }}</em></span>
        </template>
        <div class="summary-strip">
          <div v-for="s in relSummary" :key="s.label" class="summary-item" :class="{ 'is-warn': s.warn }">
            <span>{{ s.label }}</span><b>{{ s.value }}</b><small>{{ s.sub }}</small>
          </div>
        </div>
        <div class="two-col">
          <AsPanel title="MTBF / MTTR 趋势" extra="横轴按工单发生顺序；MTBF 为相邻工单间隔近似值">
            <AsChart v-if="metricRows.length" :option="relOption" :height="240" />
            <NEmpty v-else size="small" description="暂无维修工时记录" class="pad-empty" />
          </AsPanel>
          <AsPanel title="停机帕累托" extra="按故障类型聚合停机分钟；无故障分类时按设备聚合">
            <AsChart v-if="metricRows.length" :option="paretoOption" :height="240" />
            <NEmpty v-else size="small" description="暂无停机数据" class="pad-empty" />
          </AsPanel>
        </div>
        <AsPanel title="设备可靠性汇总" extra="设备完好率排名与明细 · 1 − 停机分钟 / 计划分钟 · 目标 95%">
          <AsChart v-if="reliabilityRows.length" :option="availOption" :height="200" />
          <div class="sub-section">按设备工时明细（{{ reliabilityDetail.length }} 台）</div>
          <AsTable
            :rows="reliabilityDetail"
            :columns="relColumns"
            row-key="assetId"
            :actions="['view']"
            :action-labels="{ view: '健康档案' }"
            :page-size="4"
            empty-text="暂无可靠性汇总"
            @view="openEquipment($event.assetId)"
          />
        </AsPanel>
        <AsPanel title="维修工单工时明细" :extra="`${metricRows.length} 条工时记录 · 响应 >15 分或修复 >120 分自动标红`">
          <AsTable
            :rows="metricTableRows"
            :columns="metricColumns"
            row-key="id"
            :search-keys="['woId', 'assetId', 'assetName', 'faultTypeText', 'cause', 'technician', 'maintenanceTypeText']"
            search-placeholder="搜索工单 / 设备 / 故障类型 / 根因 / 维修工…"
            :filters="metricFilters"
            :actions="['view']"
            :action-labels="{ view: '健康档案' }"
            :page-size="8"
            :empty-text="isBackendMode() ? '后台暂无维修工时记录，可点击右上角「录入工时指标」新增' : '暂无维修工时记录'"
            @view="openEquipment($event.assetId)"
          />
        </AsPanel>
      </NTabPane>

      <NTabPane name="pm">
        <template #tab>
          <span class="tab-label">点检定修 <em>{{ activePmCount }}</em></span>
        </template>
        <div class="summary-strip">
          <div v-for="s in pmSummary" :key="s.label" class="summary-item" :class="{ 'is-warn': s.warn }">
            <span>{{ s.label }}</span><b>{{ s.value }}</b><small>{{ s.sub }}</small>
          </div>
        </div>
        <AsPanel title="定修周期时间轴与闭环看板" extra="条带由下次到期回推一个周期；已完成列取最近点检执行记录（演示态）">
          <PmTimeline :plans="pmRows" :completed="pmCompleted" @execute="askExecute" />
        </AsPanel>
        <AsPanel title="定修计划明细" :extra="`${pmRows.length} 项计划 · 启用 ${activePmCount} 项`">
          <AsTable
            :rows="pmTableRows"
            :columns="pmColumns"
            row-key="id"
            :search-keys="['planNo', 'planName', 'assetId', 'assetName']"
            search-placeholder="搜索计划编号 / 名称 / 设备…"
            :filters="pmFilters"
            :actions="pmActions"
            :action-labels="{ view: '编辑', edit: '执行' }"
            :action-visible="pmActionVisible"
            :page-size="8"
            empty-text="暂无定修计划"
            @view="openPm('edit', $event)"
            @edit="askExecute"
          />
        </AsPanel>
        <AsPanel title="点检执行记录" :extra="`${executionRows.length} 条 · ${execStats.total ? `按期 ${execStats.onTime}/${execStats.total}（${execStats.rate}%）` : '暂无执行历史'}`">
          <AsTable
            :rows="execTableRows"
            :columns="execColumns"
            row-key="id"
            :search-keys="['planNo', 'planName', 'assetName', 'executor', 'woNo', 'remark']"
            search-placeholder="搜索计划 / 设备 / 执行人 / 工单号 / 备注…"
            :filters="execFilters"
            :actions="[]"
            :page-size="6"
            :empty-text="isBackendMode() ? '后台模式暂未接入点检执行历史，执行定修计划仍会同步后台生成工单' : '暂无点检执行记录，执行定修计划后自动生成'"
          />
        </AsPanel>
        <AsPanel title="点检项标准库" :extra="`${inspectCatalog.length} 项标准 · 计划与设备档案按 II01–II08 引用`">
          <div class="inspect-grid">
            <div v-for="it in inspectCatalog" :key="it.id" class="inspect-card">
              <div class="inspect-head"><span class="inspect-id">{{ it.id }}</span><strong>{{ it.name }}</strong></div>
              <div class="inspect-line"><span>方法</span>{{ it.method }}</div>
              <div class="inspect-line"><span>标准</span>{{ it.standard }}</div>
              <div class="inspect-foot"><span>{{ it.tool }}</span><em>{{ it.cycle }} · {{ it.assetScope }}</em></div>
            </div>
          </div>
        </AsPanel>
      </NTabPane>

      <NTabPane name="budget">
        <template #tab>
          <span class="tab-label">预算管理 <em>{{ budgetRows.length }}</em></span>
        </template>
        <div class="summary-strip">
          <div v-for="s in budgetSummary" :key="s.label" class="summary-item" :class="{ 'is-warn': s.warn }">
            <span>{{ s.label }}</span><b>{{ s.value }}</b><small>{{ s.sub }}</small>
          </div>
        </div>
        <AsPanel title="预算执行卡片" extra="执行率 = 已占用 / 总额；执行中预算 ≥ 85% 预警，已关闭预算不计入预警">
          <div v-if="budgetRows.length" class="budget-grid">
            <div v-for="b in budgetRows" :key="b.id" class="budget-card" :class="budgetFillClass(b)">
              <div class="budget-head">
                <strong :title="b.budgetName">{{ b.budgetName }}</strong>
                <div class="budget-tags">
                  <NTag v-if="isBudgetWarn(b)" size="small" :bordered="false" type="warning">预警</NTag>
                  <NTag size="small" :bordered="false" :type="b.status === '执行中' ? 'info' : 'default'">{{ b.status }}</NTag>
                </div>
              </div>
              <div class="budget-code">{{ b.budgetCode }} · {{ b.fiscalYear }} 年度 · {{ budgetMetaOf(b)?.dept ?? '—' }} / {{ budgetMetaOf(b)?.owner ?? '—' }}</div>
              <div class="budget-progress-row">
                <span>执行率 {{ (budgetRate(b) * 100).toFixed(1) }}%</span>
                <span>可用 {{ fmtMoney(budgetRemain(b)) }} 元</span>
              </div>
              <div class="budget-track"><div class="budget-fill" :class="budgetFillClass(b)" :style="{ width: `${budgetPct(b)}%` }" /></div>
              <div class="budget-amounts">
                <span>总额 <b>{{ fmtMoney(b.totalAmount) }}</b></span>
                <span>已占用 <b>{{ fmtMoney(b.usedAmount) }}</b></span>
              </div>
              <div class="budget-foot">
                <span class="budget-cat">{{ budgetMetaOf(b)?.category ?? '预算' }} · {{ budgetMetaOf(b)?.period ?? '—' }}</span>
                <div class="budget-ops">
                  <NButton size="tiny" type="primary" secondary @click="openBudgetDrawer(b)">明细</NButton>
                  <NButton
                    v-if="hasAuth(ASSET_F1_PERMS.mfgBudgetEdit.code)"
                    size="tiny"
                    :disabled="b.status === '已关闭'"
                    @click="openBudget('edit', b)"
                  >
                    编辑
                  </NButton>
                </div>
              </div>
            </div>
          </div>
          <NEmpty v-else size="small" description="暂无预算，点击右上角「新建预算」新增" class="pad-empty" />
        </AsPanel>
        <div class="two-col">
          <AsPanel title="预算分布" extra="按业务类型汇总占用金额">
            <AsChart v-if="budgetDist.length" :option="budgetDistOption" :height="260" />
            <NEmpty v-else size="small" description="暂无预算占用明细" class="pad-empty" />
          </AsPanel>
          <AsPanel title="预算清单" extra="可查看占用明细；编辑预算请在卡片或明细抽屉操作">
            <AsTable
              :rows="budgetRows"
              :columns="budgetColumns"
              row-key="id"
              :search-keys="['budgetCode', 'budgetName', 'fiscalYear']"
              search-placeholder="搜索预算编号 / 名称 / 年度"
              :actions="['view']"
              :action-labels="{ view: '明细' }"
              :page-size="8"
              :scroll-x="512"
              empty-text="暂无预算"
              @view="openBudgetDrawer"
            />
          </AsPanel>
        </div>
      </NTabPane>
    </NTabs>

    <OeeModal v-model:show="editor.oee.show" :mode="editor.oee.mode" :record="editor.oee.row" @saved="loadAll" />
    <MetricModal v-model:show="editor.metric.show" @saved="loadAll" />
    <PmModal v-model:show="editor.pm.show" :mode="editor.pm.mode" :record="editor.pm.row" @saved="loadAll" />
    <BudgetModal v-model:show="editor.budget.show" :mode="editor.budget.mode" :record="editor.budget.row" @saved="loadAll" />
    <BudgetItemModal v-model:show="editor.item.show" :budgets="budgetRows" :default-budget-id="editor.item.budgetId" @saved="loadAll" />

    <MfgEquipmentDrawer
      v-model:show="showEquip"
      :equipment="equipProfile"
      :oee-history="equipHistory"
      :reliability="equipRel"
      :metrics="equipMetrics"
      :plans="equipPlans"
      :alerts="equipAlerts"
      :today="today"
      @go-tab="goTabFromDrawer"
    />

    <NDrawer v-model:show="budgetDrawer" :width="780" placement="right">
      <NDrawerContent :title="`预算明细 · ${activeBudget?.budgetName ?? ''}`" closable>
        <template v-if="activeBudget">
          <div class="drawer-progress-head">
            <span>执行率 <b>{{ (budgetRate(activeBudget) * 100).toFixed(1) }}%</b></span>
            <span>可用余额 <b>{{ fmtMoney(budgetRemain(activeBudget)) }} 元</b></span>
          </div>
          <div class="budget-track"><div class="budget-fill" :class="budgetFillClass(activeBudget)" :style="{ width: `${budgetPct(activeBudget)}%` }" /></div>
          <div class="sub-section">预算信息</div>
          <NDescriptions :column="2" size="small" label-placement="left" bordered>
            <NDescriptionsItem label="预算编号">{{ activeBudget.budgetCode }}</NDescriptionsItem>
            <NDescriptionsItem label="年度">{{ activeBudget.fiscalYear }}</NDescriptionsItem>
            <NDescriptionsItem label="状态"><NTag size="small" :bordered="false" :type="activeBudget.status === '执行中' ? 'info' : 'default'">{{ activeBudget.status }}</NTag></NDescriptionsItem>
            <NDescriptionsItem label="预算类别">{{ budgetMetaOf(activeBudget)?.category ?? '—' }}</NDescriptionsItem>
            <NDescriptionsItem label="总额">{{ fmtMoney(activeBudget.totalAmount) }} 元</NDescriptionsItem>
            <NDescriptionsItem label="已占用">{{ fmtMoney(activeBudget.usedAmount) }} 元</NDescriptionsItem>
            <NDescriptionsItem label="可用余额">{{ fmtMoney(budgetRemain(activeBudget)) }} 元</NDescriptionsItem>
            <NDescriptionsItem label="执行周期">{{ budgetMetaOf(activeBudget)?.period ?? '—' }}</NDescriptionsItem>
            <NDescriptionsItem label="责任部门">{{ budgetMetaOf(activeBudget)?.dept ?? '—' }}</NDescriptionsItem>
            <NDescriptionsItem label="负责人">{{ budgetMetaOf(activeBudget)?.owner ?? '—' }}</NDescriptionsItem>
          </NDescriptions>
          <div class="sub-section">占用明细（{{ itemRows.length }} 条）</div>
          <NDataTable v-if="itemRows.length" size="small" :bordered="false" :columns="itemColumns" :data="itemRows" :row-key="rowKeyId" :max-height="320" />
          <NEmpty v-else size="small" description="暂无预算占用明细" class="pad-empty" />
        </template>
        <template #footer>
          <div class="drawer-foot">
            <span v-if="activeBudget?.status === '已关闭'" class="drawer-closed">已关闭预算不可追加占用</span>
            <NButton
              v-else-if="hasAuth(ASSET_F1_PERMS.mfgBudgetEdit.code)"
              size="small"
              type="primary"
              @click="appendItem"
            >
              追加占用
            </NButton>
            <NButton
              v-if="activeBudget && activeBudget.status !== '已关闭' && hasAuth(ASSET_F1_PERMS.mfgBudgetEdit.code)"
              size="small"
              @click="editActiveBudget"
            >
              编辑预算
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AsPage>
</template>

<style scoped>
/* eslint-disable prettier/prettier */
.kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 16px; }
.mfg-tabs { margin-top: 4px; }
.mfg-tabs :deep(.n-tab-pane) { display: flex; flex-direction: column; gap: 16px; }
.tab-label { display: inline-flex; gap: 5px; align-items: center; }
.tab-label em { padding: 0 5px; font-size: 11px; font-style: normal; font-weight: 500; line-height: 17px; color: var(--text-2); background: var(--hover-bg-color); border-radius: 9px; font-variant-numeric: tabular-nums; }
.tab-label em.is-alert { color: rgb(var(--error-color)); background: rgba(var(--error-color), 0.12); }
.two-col { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.three-col { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.pad-empty { padding: 24px 0; }
.summary-strip { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.summary-item { padding: 12px 14px; background: var(--surface-bg-color); border: 1px solid var(--line-color); border-radius: 8px; }
.summary-item span { display: block; font-size: 12px; color: var(--text-3); }
.summary-item b { display: block; margin-top: 5px; font-size: 20px; font-weight: 600; color: var(--text-1); font-variant-numeric: tabular-nums; }
.summary-item small { display: block; margin-top: 4px; overflow: hidden; font-size: 11.5px; color: var(--text-3); white-space: nowrap; text-overflow: ellipsis; }
.summary-item.is-warn { border-color: rgba(var(--warning-color), 0.45); }
.summary-item.is-warn b { color: rgb(var(--warning-color)); }
.health-list { display: flex; flex-direction: column; gap: 8px; }
.health-row { display: grid; grid-template-columns: 24px minmax(0, 1fr) 88px 50px 104px 42px; gap: 8px; align-items: center; width: 100%; padding: 10px 8px; font: inherit; text-align: left; cursor: pointer; background: var(--hover-bg-color); border: 1px solid transparent; border-radius: 6px; box-sizing: border-box; }
.health-row:hover { border-color: rgba(var(--primary-color), 0.35); }
.health-rank { display: grid; place-items: center; width: 22px; height: 22px; font-size: 12px; font-weight: 600; color: var(--text-2); background: var(--surface-bg-color); border-radius: 50%; font-variant-numeric: tabular-nums; }
.health-rank.is-top { color: rgb(var(--success-color)); background: rgba(var(--success-color), 0.12); }
.health-name { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.health-name strong { overflow: hidden; font-size: 13px; font-weight: 500; color: var(--text-1); white-space: nowrap; text-overflow: ellipsis; }
.health-name small { overflow: hidden; font-size: 11px; color: var(--text-3); white-space: nowrap; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
.health-metric { display: flex; flex-direction: column; gap: 2px; align-items: flex-start; min-width: 0; }
.health-metric em { font-size: 10.5px; font-style: normal; color: var(--text-3); }
.health-delta { font-size: 12px; text-align: right; }
.health-go { font-size: 11.5px; color: rgb(var(--primary-color)); text-align: right; white-space: nowrap; }
.alert-list, .due-list, .warn-list { display: flex; flex-direction: column; gap: 8px; max-height: 292px; overflow-y: auto; }
.alert-row, .due-row, .warn-row { display: flex; width: 100%; padding: 9px 10px; font: inherit; text-align: left; cursor: pointer; background: var(--hover-bg-color); border: 1px solid transparent; border-left: 3px solid rgb(var(--info-color)); border-radius: 5px; box-sizing: border-box; }
.alert-row:hover, .due-row:hover, .warn-row:hover { border-color: rgba(var(--primary-color), 0.35); border-left-color: rgb(var(--primary-color)); }
.alert-row.is-error { border-left-color: rgb(var(--error-color)); }
.alert-row.is-warning { border-left-color: rgb(var(--warning-color)); }
.alert-dot { flex: 0 0 auto; width: 6px; height: 6px; margin-top: 6px; background: rgb(var(--info-color)); border-radius: 50%; }
.alert-row.is-error .alert-dot { background: rgb(var(--error-color)); }
.alert-row.is-warning .alert-dot { background: rgb(var(--warning-color)); }
.alert-body { display: flex; flex: 1 1 auto; flex-direction: column; gap: 2px; min-width: 0; margin-left: 8px; }
.alert-body strong { overflow: hidden; font-size: 12.5px; font-weight: 500; color: var(--text-1); white-space: nowrap; text-overflow: ellipsis; }
.alert-body small { display: -webkit-box; overflow: hidden; font-size: 11.5px; line-height: 1.45; color: var(--text-3); -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.alert-go { flex: 0 0 auto; align-self: center; margin-left: 8px; font-size: 11.5px; color: rgb(var(--primary-color)); white-space: nowrap; }
.due-row { align-items: center; justify-content: space-between; gap: 10px; border-left-color: rgb(var(--warning-color)); }
.due-main { display: flex; flex: 1 1 auto; flex-direction: column; gap: 2px; min-width: 0; }
.due-main strong { overflow: hidden; font-size: 12.5px; font-weight: 500; color: var(--text-1); white-space: nowrap; text-overflow: ellipsis; }
.due-main small { overflow: hidden; font-size: 11.5px; color: var(--text-3); white-space: nowrap; text-overflow: ellipsis; }
.warn-row { flex-direction: column; gap: 6px; }
.warn-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.warn-head strong { overflow: hidden; font-size: 12.5px; font-weight: 500; color: var(--text-1); white-space: nowrap; text-overflow: ellipsis; }
.warn-head span { flex: 0 0 auto; font-size: 13px; font-weight: 600; color: rgb(var(--warning-color)); font-variant-numeric: tabular-nums; }
.warn-row small { font-size: 11.5px; color: var(--text-3); }
.budget-track { height: 8px; overflow: hidden; background: var(--hover-bg-color); border-radius: 4px; }
.budget-fill { height: 100%; background: rgb(var(--primary-color)); border-radius: 4px; transition: width 0.2s; }
.budget-fill.is-warn { background: rgb(var(--warning-color)); }
.budget-fill.is-over { background: rgb(var(--error-color)); }
.budget-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.budget-card { display: flex; flex-direction: column; gap: 9px; padding: 14px 16px; background: var(--hover-bg-color); border: 1px solid transparent; border-radius: 8px; }
.budget-card.is-warn { border-color: rgba(var(--warning-color), 0.45); }
.budget-card.is-over { border-color: rgba(var(--error-color), 0.45); }
.budget-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.budget-head strong { overflow: hidden; font-size: 14px; font-weight: 600; color: var(--text-1); white-space: nowrap; text-overflow: ellipsis; }
.budget-tags { display: inline-flex; flex: 0 0 auto; gap: 5px; }
.budget-code { overflow: hidden; font-size: 11.5px; color: var(--text-3); white-space: nowrap; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
.budget-progress-row { display: flex; justify-content: space-between; gap: 10px; font-size: 12px; color: var(--text-2); font-variant-numeric: tabular-nums; }
.budget-amounts { display: flex; gap: 18px; font-size: 12px; color: var(--text-3); }
.budget-amounts b { margin-left: 4px; font-weight: 600; color: var(--text-1); font-variant-numeric: tabular-nums; }
.budget-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding-top: 8px; border-top: 1px solid var(--line-color); }
.budget-cat { overflow: hidden; font-size: 11.5px; color: var(--text-3); white-space: nowrap; text-overflow: ellipsis; }
.budget-ops { display: inline-flex; flex: 0 0 auto; gap: 6px; }
.inspect-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.inspect-card { display: flex; flex-direction: column; gap: 6px; padding: 12px; background: var(--hover-bg-color); border-radius: 6px; }
.inspect-head { display: flex; gap: 8px; align-items: center; min-width: 0; }
.inspect-id { flex: 0 0 auto; padding: 0 5px; font-size: 11px; font-weight: 600; line-height: 18px; color: rgb(var(--primary-color)); background: rgba(var(--primary-color), 0.1); border-radius: 4px; font-variant-numeric: tabular-nums; }
.inspect-head strong { overflow: hidden; font-size: 12.5px; font-weight: 500; color: var(--text-1); white-space: nowrap; text-overflow: ellipsis; }
.inspect-line { display: grid; grid-template-columns: 34px minmax(0, 1fr); gap: 6px; font-size: 11.5px; line-height: 1.5; color: var(--text-2); }
.inspect-line span { color: var(--text-3); }
.inspect-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding-top: 6px; margin-top: auto; border-top: 1px dashed var(--line-color); font-size: 11px; color: var(--text-3); }
.inspect-foot em { font-style: normal; text-align: right; }
.drawer-progress-head { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 8px; font-size: 12.5px; color: var(--text-2); }
.drawer-progress-head b { color: var(--text-1); font-variant-numeric: tabular-nums; }
.sub-section { margin: 16px 0 8px; font-size: 13px; font-weight: 600; color: var(--text-2); }
.drawer-foot { display: flex; gap: 8px; align-items: center; }
.drawer-closed { font-size: 12px; color: var(--text-3); }
:deep(.cell-two) { display: flex; flex-direction: column; gap: 1px; min-width: 0; line-height: 1.4; }
:deep(.cell-main) { overflow: hidden; font-size: 13px; font-weight: 500; color: var(--text-1); text-overflow: ellipsis; white-space: nowrap; }
:deep(.cell-sub) { overflow: hidden; font-size: 11.5px; color: var(--text-3); text-overflow: ellipsis; white-space: nowrap; font-variant-numeric: tabular-nums; }
:deep(.delta-up) { font-weight: 600; color: rgb(var(--success-color)); font-variant-numeric: tabular-nums; }
:deep(.delta-down) { font-weight: 600; color: rgb(var(--error-color)); font-variant-numeric: tabular-nums; }
:deep(.delta-flat) { color: var(--text-3); font-variant-numeric: tabular-nums; }
:deep(.n-data-table) { background: var(--surface-bg-color); border: 1px solid var(--line-color); border-radius: 6px; }
:deep(.n-data-table .n-data-table-td) { white-space: nowrap; }
@media (max-width: 1280px) {
  .two-col, .three-col, .budget-grid, .inspect-grid { grid-template-columns: minmax(0, 1fr); }
  .summary-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>