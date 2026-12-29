// 20261229-chenweihua：费控域权威指标口径（纯 TS，唯一实现；页面、AI 能力与导出共用）。
// 公式与《20261229-费控模块-功能需求说明书》§3.4 指标表逐字对应，禁止在页面另算一遍。
import { EXPENSE_ROUTES } from './links';

export type ExpenseMetricKey =
  | 'expense.budget.total'
  | 'expense.budget.committed'
  | 'expense.budget.used'
  | 'expense.budget.available'
  | 'expense.budget.execution_rate'
  | 'expense.budget.over_amount'
  | 'expense.usage.out_of_budget_amount'
  | 'expense.usage.out_of_budget_ratio'
  | 'expense.alert.count'
  | 'expense.adjust.pending';

export interface ExpenseMetricDefinition {
  key: ExpenseMetricKey;
  label: string;
  unit: 'money' | 'percent' | 'count';
  formula: string;
  description: string;
}

export const EXPENSE_METRICS: Record<ExpenseMetricKey, ExpenseMetricDefinition> = {
  'expense.budget.total': {
    key: 'expense.budget.total',
    label: '总额度',
    unit: 'money',
    formula: 'Σ(预算额 + 调整额)',
    description: '筛选范围内生效预算行的预算额与调整额之和。'
  },
  'expense.budget.committed': {
    key: 'expense.budget.committed',
    label: '占用中',
    unit: 'money',
    formula: 'Σ 未核销未释放的占用金额',
    description: '已提交流程预占但尚未办结核销的金额。'
  },
  'expense.budget.used': {
    key: 'expense.budget.used',
    label: '已用',
    unit: 'money',
    formula: 'Σ 已核销金额',
    description: '流程办结或已确认的费用金额。'
  },
  'expense.budget.available': {
    key: 'expense.budget.available',
    label: '可用额度',
    unit: 'money',
    formula: '总额度 − 占用 − 已用',
    description: '当前仍可预占的预算余额。'
  },
  'expense.budget.execution_rate': {
    key: 'expense.budget.execution_rate',
    label: '执行率',
    unit: 'percent',
    formula: '(已用 + 占用) / 总额度 × 100%',
    description: '总额度为 0 时返回 null 并给出提示。'
  },
  'expense.budget.over_amount': {
    key: 'expense.budget.over_amount',
    label: '超预算金额',
    unit: 'money',
    formula: 'Σ max(0, 已用 + 占用 − 总额度)',
    description: '按预算行逐行计算超额并求和。'
  },
  'expense.usage.out_of_budget_amount': {
    key: 'expense.usage.out_of_budget_amount',
    label: '预算外费用',
    unit: 'money',
    formula: 'Σ 预算外明细金额',
    description: '预算属性为「预算外」的使用明细金额（不含已释放）。'
  },
  'expense.usage.out_of_budget_ratio': {
    key: 'expense.usage.out_of_budget_ratio',
    label: '预算外占比',
    unit: 'percent',
    formula: '预算外费用 / (预算内已用 + 预算外费用) × 100%',
    description: '预算内与预算外费用均为 0 时返回 null 并给出提示。'
  },
  'expense.alert.count': {
    key: 'expense.alert.count',
    label: '预警数',
    unit: 'count',
    formula: '执行率 ≥ 阈值且未处理的预算行数',
    description: '预警阈值默认 80%，超限阈值默认 100%，以命中规则为准。'
  },
  'expense.adjust.pending': {
    key: 'expense.adjust.pending',
    label: '待审批调整单',
    unit: 'count',
    formula: '状态 = 审批中的调整单数',
    description: '已提交待审批的预算调整单数量。'
  }
};

export const EXPENSE_METRIC_KEYS: ExpenseMetricKey[] = Object.keys(EXPENSE_METRICS) as ExpenseMetricKey[];

export interface BudgetMetricInput {
  budgetAmount: number;
  adjustAmount: number;
  committedAmount: number;
  usedAmount: number;
  outOfBudgetAmount?: number;
}

export interface ExpenseMetricSnapshot {
  total: number;
  committed: number;
  used: number;
  available: number;
  executionRate: number | null;
  executionNotice?: string;
  overAmount: number;
  outOfBudgetAmount: number;
  outOfBudgetRatio: number | null;
  outOfBudgetNotice?: string;
  alertCount: number;
  pendingAdjustCount: number;
}

export interface MetricCardItem {
  key: ExpenseMetricKey;
  label: string;
  value: number | null;
  display: string;
  unit: 'money' | 'percent' | 'count';
  tone: 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info';
  notice?: string;
  route?: string;
}

function safeNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function round2(value: number): number {
  return Math.round((safeNumber(value) + Number.EPSILON) * 100) / 100;
}

export function totalAmountOf(row: BudgetMetricInput): number {
  return round2(safeNumber(row.budgetAmount) + safeNumber(row.adjustAmount));
}

export function availableOf(row: BudgetMetricInput): number {
  return round2(totalAmountOf(row) - safeNumber(row.committedAmount) - safeNumber(row.usedAmount));
}

export function executionRateOf(row: BudgetMetricInput): number | null {
  const total = totalAmountOf(row);
  if (total <= 0) return null;
  return round2(((safeNumber(row.usedAmount) + safeNumber(row.committedAmount)) / total) * 100);
}

export function overAmountOf(row: BudgetMetricInput): number {
  return Math.max(0, round2(safeNumber(row.usedAmount) + safeNumber(row.committedAmount) - totalAmountOf(row)));
}

const moneyFmt = new Intl.NumberFormat('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const intFmt = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 });

export function formatMoney(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  return `¥${moneyFmt.format(round2(Number(value)))}`;
}

export function formatAmount(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  return moneyFmt.format(round2(Number(value)));
}

export function formatCount(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  return intFmt.format(Number(value));
}

export function formatPercent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  return `${Number(value).toFixed(digits)}%`;
}

export function formatWan(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  const n = Number(value);
  const abs = Math.abs(n);
  if (abs >= 100000000) return `${round2(n / 100000000)} 亿`;
  if (abs >= 10000) return `${round2(n / 10000)} 万`;
  return formatAmount(n);
}

export function computeExpenseMetrics(input: {
  budgets: BudgetMetricInput[];
  outOfBudgetAmount?: number;
  alertCount?: number;
  pendingAdjustCount?: number;
}): ExpenseMetricSnapshot {
  const rows = Array.isArray(input.budgets) ? input.budgets : [];
  const total = round2(rows.reduce((sum, row) => sum + totalAmountOf(row), 0));
  const committed = round2(rows.reduce((sum, row) => sum + safeNumber(row.committedAmount), 0));
  const used = round2(rows.reduce((sum, row) => sum + safeNumber(row.usedAmount), 0));
  const available = round2(total - committed - used);
  const overAmount = round2(rows.reduce((sum, row) => sum + overAmountOf(row), 0));

  let executionRate: number | null = null;
  let executionNotice: string | undefined;
  if (total <= 0) {
    executionNotice = '总额度为 0，无法计算执行率。';
  } else {
    executionRate = round2(((used + committed) / total) * 100);
  }

  const outOfBudgetAmount =
    input.outOfBudgetAmount !== undefined
      ? round2(input.outOfBudgetAmount)
      : round2(rows.reduce((sum, row) => sum + safeNumber(row.outOfBudgetAmount), 0));

  let outOfBudgetRatio: number | null = null;
  let outOfBudgetNotice: string | undefined;
  const base = used + outOfBudgetAmount;
  if (base <= 0) {
    outOfBudgetNotice = '预算内与预算外费用均为 0，无法计算预算外占比。';
  } else {
    outOfBudgetRatio = round2((outOfBudgetAmount / base) * 100);
  }

  return {
    total,
    committed,
    used,
    available,
    executionRate,
    executionNotice,
    overAmount,
    outOfBudgetAmount,
    outOfBudgetRatio,
    outOfBudgetNotice,
    alertCount: Math.max(0, safeNumber(input.alertCount)),
    pendingAdjustCount: Math.max(0, safeNumber(input.pendingAdjustCount))
  };
}

function rateToneOf(rate: number | null): MetricCardItem['tone'] {
  if (rate === null) return 'default';
  if (rate >= 100) return 'danger';
  if (rate >= 80) return 'warning';
  return 'success';
}

/** KPI 卡片组（CHT-01）唯一投影：传统看板与 AI 块共用同一份数值与跳转。 */
export function metricCardsOf(snapshot: ExpenseMetricSnapshot): MetricCardItem[] {
  return [
    {
      key: 'expense.budget.total',
      label: '总预算',
      value: snapshot.total,
      display: formatMoney(snapshot.total),
      unit: 'money',
      tone: 'primary',
      route: EXPENSE_ROUTES.ledger
    },
    {
      key: 'expense.budget.used',
      label: '已用',
      value: snapshot.used,
      display: formatMoney(snapshot.used),
      unit: 'money',
      tone: 'info',
      route: EXPENSE_ROUTES.usage
    },
    {
      key: 'expense.budget.committed',
      label: '占用中',
      value: snapshot.committed,
      display: formatMoney(snapshot.committed),
      unit: 'money',
      tone: 'default',
      route: EXPENSE_ROUTES.ledger
    },
    {
      key: 'expense.budget.available',
      label: '可用额度',
      value: snapshot.available,
      display: formatMoney(snapshot.available),
      unit: 'money',
      tone: snapshot.available < 0 ? 'danger' : 'success',
      route: EXPENSE_ROUTES.ledger
    },
    {
      key: 'expense.budget.execution_rate',
      label: '执行率',
      value: snapshot.executionRate,
      display: formatPercent(snapshot.executionRate),
      unit: 'percent',
      tone: rateToneOf(snapshot.executionRate),
      notice: snapshot.executionNotice,
      route: EXPENSE_ROUTES.ledger
    },
    {
      key: 'expense.budget.over_amount',
      label: '超预算金额',
      value: snapshot.overAmount,
      display: formatMoney(snapshot.overAmount),
      unit: 'money',
      tone: snapshot.overAmount > 0 ? 'danger' : 'default',
      route: EXPENSE_ROUTES.report
    },
    {
      key: 'expense.usage.out_of_budget_amount',
      label: '预算外费用',
      value: snapshot.outOfBudgetAmount,
      display: `${formatMoney(snapshot.outOfBudgetAmount)} · ${formatPercent(snapshot.outOfBudgetRatio)}`,
      unit: 'money',
      tone: snapshot.outOfBudgetAmount > 0 ? 'warning' : 'default',
      notice: snapshot.outOfBudgetNotice,
      route: EXPENSE_ROUTES.usage
    },
    {
      key: 'expense.alert.count',
      label: '预警数',
      value: snapshot.alertCount,
      display: `${formatCount(snapshot.alertCount)} 条`,
      unit: 'count',
      tone: snapshot.alertCount > 0 ? 'warning' : 'success',
      route: EXPENSE_ROUTES.report
    }
  ];
}

export function metricsSummaryText(snapshot: ExpenseMetricSnapshot): string {
  const rate = snapshot.executionRate === null ? '—' : formatPercent(snapshot.executionRate);
  return `总预算 ${formatMoney(snapshot.total)}，已用 ${formatMoney(snapshot.used)}，占用 ${formatMoney(snapshot.committed)}，可用 ${formatMoney(snapshot.available)}，执行率 ${rate}，超预算 ${formatMoney(snapshot.overAmount)}，预算外 ${formatMoney(snapshot.outOfBudgetAmount)}（占比 ${formatPercent(snapshot.outOfBudgetRatio)}），预警 ${snapshot.alertCount} 条，待审批调整 ${snapshot.pendingAdjustCount} 单。`;
}
