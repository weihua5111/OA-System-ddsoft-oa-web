// 20261229-chenweihua：费控演示数据源（本地确定性数据 + 同一套指标/规则口径，阶段 1 默认使用）。
// 说明：所有写操作在内存态校验并落库（reactive store），重置页面可恢复种子；
//      预算行占用/已用由使用明细派生，保证「总额度 − 占用 − 已用 = 可用」与报表口径一致。
import type {
  BlockedRequest,
  BudgetAdjust,
  BudgetAdjustQuery,
  BudgetAdjustSaveParams,
  BudgetLog,
  BudgetPeriod,
  BudgetPeriodSaveParams,
  BudgetQuery,
  BudgetRow,
  BudgetSaveParams,
  BudgetSummaryRow,
  ControlRule,
  ControlRuleSaveParams,
  DashboardOverview,
  DashboardQuery,
  DeptOption,
  ExecutionOverviewQuery,
  ExecutionOverviewResult,
  ExecutionOverviewRow,
  ExecutionOverviewTotals,
  ExpenseAlert,
  ExpenseAlertQuery,
  ExpenseSubject,
  ExpenseSubjectSaveParams,
  ExpenseUsage,
  ExpenseUsageQuery,
  OverBudgetRow,
  PrecheckInput,
  PrecheckResult,
  ReportQuery,
  UsageFlow
} from '@/types/api/expense-control';
import { ecState, nowStamp, todayStr } from '../../demo/store';
import {
  type BudgetMetricInput,
  computeExpenseMetrics,
  decideControl,
  matchControlRule,
  round2
} from '../../ai-native/semantic';
import { ExpenseDataError } from '../errors';
import {
  collectDeptIds,
  collectSubjectIds,
  findDept,
  findSubject,
  normalizeText,
  pickDefaultPeriodId,
  rootSubjectOf
} from '../helpers';
import type { BudgetSummaryResult, ExpenseDataSource } from '../types';

interface DerivedUsageMaps {
  used: Map<string, number>;
  committed: Map<string, number>;
  outBudget: Map<string, number>;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function keyOf(periodId: string, deptId: string, subjectId: string): string {
  return `${periodId}|${deptId}|${subjectId}`;
}

function deptById(id?: string | null): DeptOption | undefined {
  return ecState.depts.find(d => d.id === id);
}

function subjectById(id?: string | null): ExpenseSubject | undefined {
  return ecState.subjects.find(s => s.id === id);
}

function periodById(id?: string | null): BudgetPeriod | undefined {
  return ecState.periods.find(p => p.id === id);
}

function defaultPeriod(): BudgetPeriod {
  const id = pickDefaultPeriodId(ecState.periods);
  const period = periodById(id);
  if (!period) throw new ExpenseDataError('EXP_PERIOD_NOT_FOUND', '未找到可用的预算期间，请先创建期间。');
  return period;
}

function buildUsageMaps(): DerivedUsageMaps {
  const maps: DerivedUsageMaps = { used: new Map(), committed: new Map(), outBudget: new Map() };
  const activeUsages = ecState.usages.filter(usage => usage.status !== 'RELEASED');
  for (const usage of activeUsages) {
    for (const item of usage.items) {
      const key = keyOf(usage.periodId, item.deptId, item.subjectId);
      if (item.budgetScope === 'OUT_OF_BUDGET') {
        maps.outBudget.set(key, round2((maps.outBudget.get(key) ?? 0) + item.amount));
      } else if (usage.status === 'CONSUMED' || item.status === 'CONSUMED') {
        maps.used.set(key, round2((maps.used.get(key) ?? 0) + item.amount));
      } else if (usage.status === 'OCCUPIED' || item.status === 'OCCUPIED') {
        maps.committed.set(key, round2((maps.committed.get(key) ?? 0) + item.amount));
      }
    }
  }
  return maps;
}

function deriveBudgetRow(budget: BudgetRow, maps: DerivedUsageMaps): BudgetRow {
  const key = keyOf(budget.periodId, budget.deptId, budget.subjectId);
  const used = maps.used.get(key) ?? 0;
  const committed = maps.committed.get(key) ?? 0;
  const dept = deptById(budget.deptId);
  const subject = subjectById(budget.subjectId);
  const total = round2(budget.budgetAmount + budget.adjustAmount);
  const available = round2(total - used - committed);
  return {
    ...budget,
    deptName: dept?.name ?? budget.deptName,
    subjectName: subject?.name ?? budget.subjectName,
    subjectCode: subject?.code ?? budget.subjectCode,
    committedAmount: round2(committed),
    usedAmount: round2(used),
    totalAmount: total,
    availableAmount: available,
    executionRate: total > 0 ? round2(((used + committed) / total) * 100) : null,
    overAmount: Math.max(0, round2(used + committed - total))
  };
}

function deriveBudgets(periodId?: string): BudgetRow[] {
  const maps = buildUsageMaps();
  return ecState.budgets
    .filter(b => !periodId || b.periodId === periodId)
    .map(b => deriveBudgetRow(b as BudgetRow, maps));
}

function decorateAdjust(adjust: BudgetAdjust): BudgetAdjust {
  const base = clone(adjust);
  const period = periodById(base.periodId);
  const dept = deptById(base.deptId);
  const subject = subjectById(base.subjectId);
  const fromDept = deptById(base.fromDeptId);
  const fromSubject = subjectById(base.fromSubjectId);
  return {
    ...base,
    periodName: period?.name ?? base.periodName,
    deptName: dept?.name ?? base.deptName,
    subjectName: subject?.name ?? base.subjectName,
    fromDeptName: fromDept?.name ?? base.fromDeptName,
    fromSubjectName: fromSubject?.name ?? base.fromSubjectName
  };
}

function decorateRule(rule: ControlRule): ControlRule {
  const base = clone(rule);
  const dept = deptById(base.deptId);
  const subject = subjectById(base.subjectId);
  return { ...base, deptName: dept?.name, subjectName: subject?.name };
}

function alertOf(budget: BudgetRow, period: BudgetPeriod): ExpenseAlert | null {
  const rate = budget.executionRate;
  if (rate === null) return null;
  const matched = matchControlRule(ecState.rules, budget.deptId, budget.subjectId);
  const hitWarn = rate >= matched.rule.warnThreshold;
  const hitOver = rate >= matched.rule.overThreshold || budget.overAmount > 0;
  if (!hitWarn && !hitOver) return null;
  const level: ExpenseAlert['level'] = hitOver ? 'OVER' : 'WARN';
  const threshold = level === 'OVER' ? matched.rule.overThreshold : matched.rule.warnThreshold;
  const ack = ecState.alertAcks[budget.id];
  return {
    id: `ALT-${budget.id}`,
    budgetId: budget.id,
    periodId: period.id,
    periodName: period.name,
    deptId: budget.deptId,
    deptName: budget.deptName,
    subjectId: budget.subjectId,
    subjectName: budget.subjectName,
    executionRate: rate,
    threshold,
    level,
    status: ack ? 'ACKED' : 'PENDING',
    createdAt: `${period.startDate} 08:00`,
    ackedBy: ack?.ackedBy,
    ackedAt: ack?.ackedAt,
    controlMode: matched.rule.mode
  };
}

function computeAlerts(periodId?: string): ExpenseAlert[] {
  const period = periodId ? periodById(periodId) : defaultPeriod();
  if (!period) return [];
  const alerts = deriveBudgets(period.id)
    .filter(b => b.status === 'ACTIVE')
    .map(budget => alertOf(budget, period))
    .filter((alert): alert is ExpenseAlert => alert !== null);
  return alerts.sort((a, b) => {
    if (a.level !== b.level) return a.level === 'OVER' ? -1 : 1;
    return b.executionRate - a.executionRate;
  });
}

function filterAlertList(query: ExpenseAlertQuery = {}): ExpenseAlert[] {
  const periodId = query.periodId || defaultPeriod().id;
  let alerts = computeAlerts(periodId);
  if (query.deptId) {
    const deptIds = new Set(collectDeptIds(ecState.depts, query.deptId));
    alerts = alerts.filter(a => deptIds.has(a.deptId));
  }
  if (query.level) alerts = alerts.filter(a => a.level === query.level);
  if (query.status) alerts = alerts.filter(a => a.status === query.status);
  return alerts;
}

function allowedDeptIds(deptId?: string, includeChildren = true): Set<string> {
  if (!deptId) return new Set(ecState.depts.map(d => d.id));
  if (!includeChildren) return new Set([deptId]);
  return new Set(collectDeptIds(ecState.depts, deptId));
}

function allowedSubjectIds(subjectId?: string, includeChildren = true): Set<string> {
  if (!subjectId) return new Set(ecState.subjects.map(s => s.id));
  if (!includeChildren) return new Set([subjectId]);
  return new Set(collectSubjectIds(ecState.subjects, subjectId));
}

interface OverviewInternals {
  result: ExecutionOverviewResult;
  rowsRaw: ExecutionOverviewRow[];
  period: BudgetPeriod;
  deptIds: Set<string>;
  subjectIds: Set<string>;
}

function overviewRowOf(derived: BudgetRow, period: BudgetPeriod, outOfBudgetAmount: number): ExecutionOverviewRow {
  return {
    deptId: derived.deptId,
    deptName: derived.deptName,
    subjectId: derived.subjectId,
    subjectName: derived.subjectName,
    periodId: period.id,
    periodName: period.name,
    budgetAmount: derived.budgetAmount,
    adjustAmount: derived.adjustAmount,
    totalAmount: derived.totalAmount,
    committedAmount: derived.committedAmount,
    usedAmount: derived.usedAmount,
    availableAmount: derived.availableAmount,
    executionRate: derived.executionRate,
    overAmount: derived.overAmount,
    outOfBudgetAmount,
    status: derived.status
  };
}

interface OutOnlyRowInput {
  period: BudgetPeriod;
  deptId: string;
  subjectId: string;
  amount: number;
}

function outOnlyRowOf({ period, deptId, subjectId, amount }: OutOnlyRowInput): ExecutionOverviewRow {
  return {
    deptId,
    deptName: deptById(deptId)?.name ?? deptId,
    subjectId,
    subjectName: subjectById(subjectId)?.name ?? subjectId,
    periodId: period.id,
    periodName: period.name,
    budgetAmount: 0,
    adjustAmount: 0,
    totalAmount: 0,
    committedAmount: 0,
    usedAmount: 0,
    availableAmount: 0,
    executionRate: null,
    overAmount: 0,
    outOfBudgetAmount: amount,
    status: 'NO_BUDGET'
  };
}

function buildOverview(query: ExecutionOverviewQuery = {}): OverviewInternals {
  const period = query.periodId ? periodById(query.periodId) : defaultPeriod();
  if (!period) throw new ExpenseDataError('EXP_PERIOD_NOT_FOUND', '未找到指定预算期间。');
  const deptIds = allowedDeptIds(query.deptId, query.includeChildren !== false);
  const subjectIds = allowedSubjectIds(query.subjectId, query.includeChildren !== false);
  const maps = buildUsageMaps();

  const rowMap = new Map<string, ExecutionOverviewRow>();
  const activeBudgets = ecState.budgets.filter(
    b => b.periodId === period.id && b.status === 'ACTIVE' && deptIds.has(b.deptId) && subjectIds.has(b.subjectId)
  );
  for (const budget of activeBudgets) {
    const derived = deriveBudgetRow(budget, maps);
    const key = keyOf(period.id, budget.deptId, budget.subjectId);
    rowMap.set(key, overviewRowOf(derived, period, maps.outBudget.get(key) ?? 0));
  }
  // 预算外费用可能发生在未编制预算的部门/科目组合，单独补行参与合计与筛选
  for (const [key, amount] of maps.outBudget.entries()) {
    const [rowPeriodId, deptId, subjectId] = key.split('|');
    const eligible =
      amount > 0 && !rowMap.has(key) && rowPeriodId === period.id && deptIds.has(deptId) && subjectIds.has(subjectId);
    if (eligible) rowMap.set(key, outOnlyRowOf({ period, deptId, subjectId, amount }));
  }

  let rows = Array.from(rowMap.values());
  const scope = query.budgetScope ?? 'ALL';
  if (scope === 'IN_BUDGET') rows = rows.filter(r => r.totalAmount > 0);
  else if (scope === 'OUT_OF_BUDGET') rows = rows.filter(r => r.outOfBudgetAmount > 0);
  rows.sort((a, b) =>
    a.deptId === b.deptId ? a.subjectId.localeCompare(b.subjectId) : a.deptId.localeCompare(b.deptId)
  );

  const metricInputs: BudgetMetricInput[] = rows.map(r => ({
    budgetAmount: r.budgetAmount,
    adjustAmount: r.adjustAmount,
    committedAmount: r.committedAmount,
    usedAmount: r.usedAmount,
    outOfBudgetAmount: r.outOfBudgetAmount
  }));
  const snapshot = computeExpenseMetrics({ budgets: metricInputs });
  const totals: ExecutionOverviewTotals = {
    budgetAmount: round2(rows.reduce((s, r) => s + r.budgetAmount, 0)),
    adjustAmount: round2(rows.reduce((s, r) => s + r.adjustAmount, 0)),
    totalAmount: snapshot.total,
    committedAmount: snapshot.committed,
    usedAmount: snapshot.used,
    availableAmount: snapshot.available,
    executionRate: snapshot.executionRate,
    overAmount: snapshot.overAmount,
    outOfBudgetAmount: snapshot.outOfBudgetAmount
  };
  return {
    result: { periodId: period.id, periodName: period.name, rows, totals, generatedAt: nowStamp() },
    rowsRaw: rows,
    period,
    deptIds,
    subjectIds
  };
}

function buildBudgetSummaries(query: ReportQuery = {}): BudgetSummaryResult {
  const period = query.periodId ? periodById(query.periodId) : defaultPeriod();
  if (!period) throw new ExpenseDataError('EXP_PERIOD_NOT_FOUND', '未找到指定预算期间。');
  const deptIds = allowedDeptIds(query.deptId, query.includeChildren !== false);
  const subjectIds = allowedSubjectIds(query.subjectId, query.includeChildren !== false);
  const maps = buildUsageMaps();
  const rows: BudgetSummaryRow[] = ecState.budgets
    .filter(b => b.periodId === period.id && deptIds.has(b.deptId) && subjectIds.has(b.subjectId))
    .map(budget => {
      const derived = deriveBudgetRow(budget, maps);
      const months = (derived.monthly || []).map(v => round2(v));
      while (months.length < 12) months.push(0);
      const annualTotal = round2(months.slice(0, 12).reduce((s, v) => s + v, 0));
      return {
        deptId: derived.deptId,
        deptName: derived.deptName,
        subjectId: derived.subjectId,
        subjectName: derived.subjectName,
        months: months.slice(0, 12),
        annualTotal,
        adjustAmount: derived.adjustAmount,
        totalAmount: round2(annualTotal + derived.adjustAmount),
        status: derived.status
      };
    })
    .sort((a, b) =>
      a.deptId === b.deptId ? a.subjectId.localeCompare(b.subjectId) : a.deptId.localeCompare(b.deptId)
    );
  return { periodId: period.id, periodName: period.name, rows };
}

function handlingOf(isOut: boolean, reason?: string): string {
  if (!isOut) return '柔性放行并标记超预算';
  return reason ? '预算外审批通过' : '预算外列支';
}

function buildOverAndOutRows(query: ExecutionOverviewQuery = {}): OverBudgetRow[] {
  const period = query.periodId ? periodById(query.periodId) : defaultPeriod();
  if (!period) return [];
  const deptIds = allowedDeptIds(query.deptId, query.includeChildren !== false);
  const subjectIds = allowedSubjectIds(query.subjectId, query.includeChildren !== false);
  const rows: OverBudgetRow[] = [];
  const periodUsages = ecState.usages.filter(u => u.periodId === period.id && u.status !== 'RELEASED');
  for (const usage of periodUsages) {
    const scopedItems = usage.items.filter(item => deptIds.has(item.deptId) && subjectIds.has(item.subjectId));
    for (const item of scopedItems) {
      const isOut = item.budgetScope === 'OUT_OF_BUDGET';
      const isOver = item.overBudget || item.overAmount > 0;
      if (isOut || isOver) {
        rows.push({
          id: `${usage.id}-${item.id}`,
          kind: isOut ? 'OUT' : 'OVER',
          usageId: usage.id,
          usageCode: usage.code,
          usageTitle: usage.title,
          deptId: item.deptId,
          deptName: item.deptName,
          subjectId: item.subjectId,
          subjectName: item.subjectName,
          amount: round2(item.amount),
          overAmount: round2(item.overAmount),
          reason: item.reason || usage.reason || '',
          controlMode: item.controlMode,
          handling: handlingOf(isOut, usage.reason),
          occurDate: usage.occurDate,
          status: item.status,
          overBudget: item.overBudget,
          budgetScope: item.budgetScope
        });
      }
    }
  }
  return rows.sort((a, b) => (a.occurDate < b.occurDate ? 1 : -1));
}

function findBudgetRaw(periodId: string, deptId: string, subjectId: string): BudgetRow | undefined {
  return ecState.budgets.find(b => b.periodId === periodId && b.deptId === deptId && b.subjectId === subjectId) as
    BudgetRow | undefined;
}

function requireEditablePeriod(periodId: string): BudgetPeriod {
  const period = periodById(periodId);
  if (!period) throw new ExpenseDataError('EXP_PERIOD_NOT_FOUND', '预算期间不存在。');
  if (period.status === 'CLOSED')
    throw new ExpenseDataError('EXP_PERIOD_CLOSED', '预算期间已关闭，禁止预算与费用变动。');
  return period;
}

function assertAdjustPending(adjust?: BudgetAdjust): BudgetAdjust {
  if (!adjust) throw new ExpenseDataError('EXP_ADJUST_NOT_FOUND', '调整单不存在。');
  if (adjust.status !== 'PENDING')
    throw new ExpenseDataError('EXP_ADJUST_STATE_INVALID', '只有审批中的调整单可以审批通过。');
  requireEditablePeriod(adjust.periodId);
  return adjust;
}

function resolveAdjustSource(
  adjust: BudgetAdjust,
  targetBefore: BudgetRow,
  mapsBefore: DerivedUsageMaps
): { source?: BudgetRow; sourceBefore?: BudgetRow } {
  if (adjust.type === 'CUT' || adjust.type === 'TRANSFER') {
    if (targetBefore.availableAmount < adjust.amount) {
      throw new ExpenseDataError(
        'EXP_OVER_BUDGET',
        `目标预算可用额度 ${targetBefore.availableAmount.toFixed(2)} 小于调减/调出金额 ${adjust.amount.toFixed(2)}。`
      );
    }
  }
  if (adjust.type !== 'TRANSFER' || !adjust.fromDeptId || !adjust.fromSubjectId) return {};
  const source = findBudgetRaw(adjust.periodId, adjust.fromDeptId, adjust.fromSubjectId);
  if (!source) throw new ExpenseDataError('EXP_BUDGET_NOT_FOUND', '未找到调出方预算行。');
  if (source.status !== 'ACTIVE') throw new ExpenseDataError('EXP_BUDGET_STATE_INVALID', '调出方预算行尚未生效。');
  const sourceBefore = deriveBudgetRow(source, mapsBefore);
  if (sourceBefore.availableAmount < adjust.amount) {
    throw new ExpenseDataError(
      'EXP_OVER_BUDGET',
      `调出方可用额度 ${sourceBefore.availableAmount.toFixed(2)} 小于调出金额 ${adjust.amount.toFixed(2)}，不能调剂。`
    );
  }
  return { source, sourceBefore };
}

function applyAdjustAmounts(adjust: BudgetAdjust, target: BudgetRow, source?: BudgetRow): void {
  if (adjust.type === 'ADD') target.adjustAmount = round2(target.adjustAmount + adjust.amount);
  else if (adjust.type === 'CUT') target.adjustAmount = round2(target.adjustAmount - adjust.amount);
  else {
    if (!source) throw new ExpenseDataError('EXP_BUDGET_NOT_FOUND', '未找到调出方预算行。');
    source.adjustAmount = round2(source.adjustAmount - adjust.amount);
    target.adjustAmount = round2(target.adjustAmount + adjust.amount);
  }
  target.version += 1;
  target.updatedAt = nowStamp();
  if (source) {
    source.version += 1;
    source.updatedAt = nowStamp();
  }
}

interface AdjustLogInput {
  adjust: BudgetAdjust;
  target: BudgetRow;
  targetBefore: BudgetRow;
  source?: BudgetRow;
  sourceBefore?: BudgetRow;
}

function pushAdjustLogs({ adjust, target, targetBefore, source, sourceBefore }: AdjustLogInput): void {
  const mapsAfter = buildUsageMaps();
  const targetAfter = deriveBudgetRow(target, mapsAfter);
  ecState.budgetLogs.push({
    id: `LOG-${target.id}-${ecState.budgetLogs.length + 1}`,
    budgetId: target.id,
    type: 'ADJUST',
    amount: adjust.type === 'CUT' ? -adjust.amount : adjust.amount,
    beforeAvailable: targetBefore.availableAmount,
    afterAvailable: targetAfter.availableAmount,
    refNo: adjust.code,
    remark: adjust.reason,
    operator: '周敏（财务负责人）',
    createdAt: nowStamp()
  });
  if (!source || !sourceBefore) return;
  const sourceAfter = deriveBudgetRow(source, mapsAfter);
  ecState.budgetLogs.push({
    id: `LOG-${source.id}-${ecState.budgetLogs.length + 1}`,
    budgetId: source.id,
    type: 'ADJUST',
    amount: -adjust.amount,
    beforeAvailable: sourceBefore.availableAmount,
    afterAvailable: sourceAfter.availableAmount,
    refNo: adjust.code,
    remark: `调剂转出：${adjust.reason}`,
    operator: '周敏（财务负责人）',
    createdAt: nowStamp()
  });
}

function releaseBlockedByAdjust(adjust: BudgetAdjust): void {
  if (!adjust.sourceBizNo) return;
  const blocked = ecState.blockedRequests.find(
    req => req.bizNo === adjust.sourceBizNo && req.periodId === adjust.periodId
  );
  if (!blocked || blocked.status !== 'BLOCKED') return;
  if (adjust.amount >= blocked.gap) {
    blocked.status = 'ADJUSTED';
    blocked.adjustedBy = adjust.code;
    blocked.gap = 0;
  } else {
    blocked.gap = round2(blocked.gap - adjust.amount);
  }
}

function compareUsageDesc(a: ExpenseUsage, b: ExpenseUsage): number {
  if (a.occurDate !== b.occurDate) return a.occurDate < b.occurDate ? 1 : -1;
  return a.code.localeCompare(b.code);
}

function compareBlockedFirst(a: BlockedRequest, b: BlockedRequest): number {
  if (a.status === b.status) return 0;
  return a.status === 'BLOCKED' ? -1 : 1;
}

function resolvePrecheckInput(input: PrecheckInput): {
  period: BudgetPeriod;
  dept: DeptOption;
  subject: ExpenseSubject;
  amount: number;
} {
  const period = input.periodId ? periodById(input.periodId) : defaultPeriod();
  if (!period) throw new ExpenseDataError('EXP_PERIOD_NOT_FOUND', '预算期间不存在。');
  if (period.status === 'CLOSED') throw new ExpenseDataError('EXP_PERIOD_CLOSED', '预算期间已关闭，禁止费用预占。');
  const dept = findDept(ecState.depts, input.deptId || input.deptName);
  const subject = findSubject(ecState.subjects, input.subjectId || input.subjectName);
  if (!dept)
    throw new ExpenseDataError('EXP_INPUT_INVALID', `未找到部门：${input.deptName || input.deptId || '（未提供）'}`);
  if (!subject)
    throw new ExpenseDataError(
      'EXP_INPUT_INVALID',
      `未找到费用科目：${input.subjectName || input.subjectId || '（未提供）'}`
    );
  const amount = round2(Number(input.amount));
  if (!Number.isFinite(amount) || amount <= 0)
    throw new ExpenseDataError('EXP_INPUT_INVALID', '本次费用金额必须大于 0。');
  return { period, dept, subject, amount };
}

interface DashboardScopeFilter {
  periodId: string;
  deptIds: Set<string>;
  subjectIds: Set<string>;
}

function monthlySeriesOf(
  budgets: BudgetRow[],
  usages: ExpenseUsage[],
  scope: DashboardScopeFilter
): DashboardOverview['monthly'] {
  const monthly = Array.from({ length: 12 }, (_, index) => ({
    month: index + 1,
    label: `${index + 1}月`,
    budget: 0,
    used: 0,
    committed: 0
  }));
  for (const budget of budgets) {
    const monthlySum = budget.monthly.reduce((s, v) => s + v, 0);
    budget.monthly.forEach((value, index) => {
      const weight = monthlySum > 0 ? value / monthlySum : 1 / 12;
      monthly[index].budget = round2(monthly[index].budget + value + budget.adjustAmount * weight);
    });
  }
  const activeItems = usages
    .filter(u => u.periodId === scope.periodId && u.status !== 'RELEASED')
    .flatMap(u => u.items.map(item => ({ item, monthIndex: Number(u.occurDate.slice(5, 7)) - 1 })))
    .filter(
      ({ item, monthIndex }) =>
        monthIndex >= 0 &&
        monthIndex <= 11 &&
        item.budgetScope === 'IN_BUDGET' &&
        scope.deptIds.has(item.deptId) &&
        scope.subjectIds.has(item.subjectId)
    );
  for (const { item, monthIndex } of activeItems) {
    if (item.status === 'CONSUMED') monthly[monthIndex].used = round2(monthly[monthIndex].used + item.amount);
    else if (item.status === 'OCCUPIED')
      monthly[monthIndex].committed = round2(monthly[monthIndex].committed + item.amount);
  }
  return monthly;
}

interface UsageAggregate {
  deptTotals: Map<string, { label: string; amount: number }>;
  subjectShareMap: Map<string, number>;
  scopeTotals: { IN_BUDGET: number; OUT_OF_BUDGET: number };
}

function aggregateUsageOf(usages: ExpenseUsage[], scope: DashboardScopeFilter): UsageAggregate {
  const deptTotals = new Map<string, { label: string; amount: number }>();
  const subjectShareMap = new Map<string, number>();
  const scopeTotals = { IN_BUDGET: 0, OUT_OF_BUDGET: 0 };
  const activeItems = usages
    .filter(u => u.periodId === scope.periodId && u.status !== 'RELEASED')
    .flatMap(u => u.items)
    .filter(item => scope.deptIds.has(item.deptId) && scope.subjectIds.has(item.subjectId));
  for (const item of activeItems) {
    if (item.status === 'CONSUMED') {
      scopeTotals[item.budgetScope] = round2(scopeTotals[item.budgetScope] + item.amount);
      const root = rootSubjectOf(ecState.subjects, item.subjectId);
      const rootLabel = root?.name ?? item.subjectName;
      subjectShareMap.set(rootLabel, round2((subjectShareMap.get(rootLabel) ?? 0) + item.amount));
    }
    const countedInDept =
      item.budgetScope === 'IN_BUDGET' && (item.status === 'CONSUMED' || item.status === 'OCCUPIED');
    if (countedInDept) {
      const current = deptTotals.get(item.deptId) ?? { label: item.deptName, amount: 0 };
      current.amount = round2(current.amount + item.amount);
      deptTotals.set(item.deptId, current);
    }
  }
  return { deptTotals, subjectShareMap, scopeTotals };
}

function riskLevelOf(budget: BudgetRow, rule: { warnThreshold: number; overThreshold: number }): 'WARN' | 'OVER' | 'NORMAL' {
  const rate = budget.executionRate ?? 0;
  if (budget.overAmount > 0 || rate >= rule.overThreshold) return 'OVER';
  if (rate >= rule.warnThreshold) return 'WARN';
  return 'NORMAL';
}

export const demoExpenseDataSource: ExpenseDataSource = {
  async listDepts(): Promise<DeptOption[]> {
    return clone(ecState.depts);
  },

  async listSubjects(): Promise<ExpenseSubject[]> {
    return clone(ecState.subjects).sort((a, b) => a.sort - b.sort || a.id.localeCompare(b.id));
  },

  async saveSubject(input: ExpenseSubjectSaveParams): Promise<ExpenseSubject> {
    const code = input.code.trim();
    const name = input.name.trim();
    if (!code || !name) throw new ExpenseDataError('EXP_SUBJECT_INVALID', '科目编码与科目名称不能为空。');
    if (input.parentId) {
      const parent = subjectById(input.parentId);
      if (!parent) throw new ExpenseDataError('EXP_SUBJECT_INVALID', '上级科目不存在。');
      if (input.id && input.parentId === input.id)
        throw new ExpenseDataError('EXP_SUBJECT_INVALID', '上级科目不能选择自身。');
    }
    const duplicate = ecState.subjects.find(s => s.code === code && s.id !== input.id);
    if (duplicate)
      throw new ExpenseDataError('EXP_SUBJECT_CODE_DUPLICATE', `科目编码 ${code} 已存在（${duplicate.name}）。`);
    if (input.id) {
      const existing = subjectById(input.id);
      if (!existing) throw new ExpenseDataError('EXP_SUBJECT_INVALID', '要编辑的科目不存在。');
      Object.assign(existing, {
        code,
        name,
        parentId: input.parentId ?? null,
        enabled: input.enabled ?? existing.enabled,
        controlBudget: input.controlBudget,
        defaultControlMode: input.defaultControlMode,
        sort: input.sort,
        remark: input.remark,
        updatedAt: nowStamp()
      });
      return clone(existing);
    }
    ecState.seq.subject += 1;
    const created: ExpenseSubject = {
      id: `S${ecState.seq.subject}`,
      code,
      name,
      parentId: input.parentId ?? null,
      enabled: input.enabled ?? true,
      controlBudget: input.controlBudget,
      defaultControlMode: input.defaultControlMode,
      sort: input.sort,
      remark: input.remark,
      updatedAt: nowStamp()
    };
    ecState.subjects.push(created);
    return clone(created);
  },

  async listPeriods(): Promise<BudgetPeriod[]> {
    return clone(ecState.periods).sort((a, b) => b.year - a.year);
  },

  async savePeriod(input: BudgetPeriodSaveParams): Promise<BudgetPeriod> {
    const name = input.name.trim();
    const year = Number(input.year);
    if (!name || !Number.isInteger(year) || year < 2000 || year > 2100) {
      throw new ExpenseDataError('EXP_PERIOD_INVALID', '期间名称与年度必填，年度需在 2000–2100 之间。');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(input.endDate)) {
      throw new ExpenseDataError('EXP_PERIOD_INVALID', '开始日期与结束日期格式应为 YYYY-MM-DD。');
    }
    if (input.startDate > input.endDate) throw new ExpenseDataError('EXP_PERIOD_INVALID', '开始日期不能晚于结束日期。');
    if (input.id) {
      const existing = periodById(input.id);
      if (!existing) throw new ExpenseDataError('EXP_PERIOD_NOT_FOUND', '期间不存在。');
      if (existing.status !== 'DRAFT')
        throw new ExpenseDataError('EXP_PERIOD_STATE_INVALID', '只有编制中的期间可编辑。');
      const duplicateYear = ecState.periods.find(p => p.year === year && p.id !== input.id);
      if (duplicateYear) throw new ExpenseDataError('EXP_PERIOD_INVALID', `年度 ${year} 已存在期间。`);
      Object.assign(existing, {
        year,
        name,
        startDate: input.startDate,
        endDate: input.endDate,
        remark: input.remark,
        updatedAt: nowStamp()
      });
      return clone(existing);
    }
    if (ecState.periods.some(p => p.year === year)) {
      throw new ExpenseDataError('EXP_PERIOD_INVALID', `年度 ${year} 已存在期间，不能重复创建。`);
    }
    const created: BudgetPeriod = {
      id: `P${year}00`,
      year,
      name,
      startDate: input.startDate,
      endDate: input.endDate,
      status: 'DRAFT',
      remark: input.remark,
      updatedAt: nowStamp()
    };
    ecState.periods.push(created);
    return clone(created);
  },

  async activatePeriod(id: string): Promise<BudgetPeriod> {
    const period = periodById(id);
    if (!period) throw new ExpenseDataError('EXP_PERIOD_NOT_FOUND', '期间不存在。');
    if (period.status !== 'DRAFT') throw new ExpenseDataError('EXP_PERIOD_STATE_INVALID', '只有编制中的期间可以激活。');
    const active = ecState.periods.find(p => p.status === 'ACTIVE' && p.id !== id);
    if (active) {
      throw new ExpenseDataError(
        'EXP_PERIOD_STATE_INVALID',
        `当前存在生效中的期间（${active.name}），请先关闭后再激活新期间。`
      );
    }
    period.status = 'ACTIVE';
    period.updatedAt = nowStamp();
    return clone(period);
  },

  async closePeriod(id: string): Promise<BudgetPeriod> {
    const period = periodById(id);
    if (!period) throw new ExpenseDataError('EXP_PERIOD_NOT_FOUND', '期间不存在。');
    if (period.status !== 'ACTIVE')
      throw new ExpenseDataError('EXP_PERIOD_STATE_INVALID', '只有生效中的期间可以关闭。');
    period.status = 'CLOSED';
    period.updatedAt = nowStamp();
    return clone(period);
  },

  async listBudgets(query: BudgetQuery = {}): Promise<BudgetRow[]> {
    const periodId = query.periodId;
    const deptIds = allowedDeptIds(query.deptId, query.includeChildren !== false);
    const subjectIds = allowedSubjectIds(query.subjectId, query.includeChildren !== false);
    const keyword = normalizeText(query.keyword ?? '');
    return deriveBudgets(periodId)
      .filter(budget => deptIds.has(budget.deptId) && subjectIds.has(budget.subjectId))
      .filter(budget => !query.activeOnly || budget.status === 'ACTIVE')
      .filter(budget => {
        if (!keyword) return true;
        return (
          normalizeText(budget.deptName).includes(keyword) ||
          normalizeText(budget.subjectName).includes(keyword) ||
          normalizeText(budget.subjectCode ?? '').includes(keyword)
        );
      })
      .sort((a, b) =>
        a.deptId === b.deptId ? a.subjectId.localeCompare(b.subjectId) : a.deptId.localeCompare(b.deptId)
      );
  },

  async saveBudget(input: BudgetSaveParams): Promise<BudgetRow> {
    requireEditablePeriod(input.periodId);
    const dept = deptById(input.deptId);
    const subject = subjectById(input.subjectId);
    if (!dept || !subject) throw new ExpenseDataError('EXP_BUDGET_INVALID', '请选择有效的部门与费用科目。');
    const monthly = Array.isArray(input.monthly) ? input.monthly : [];
    if (monthly.length !== 12 || monthly.some(v => !Number.isFinite(Number(v)) || Number(v) < 0)) {
      throw new ExpenseDataError('EXP_BUDGET_INVALID', '月度分解必须为 12 个非负数字。');
    }
    const monthlySum = round2(monthly.reduce((s, v) => s + Number(v), 0));
    const budgetAmount = round2(Number(input.budgetAmount));
    if (budgetAmount < 0) throw new ExpenseDataError('EXP_BUDGET_INVALID', '年度预算不能为负数。');
    if (Math.abs(monthlySum - budgetAmount) > 0.009) {
      throw new ExpenseDataError(
        'EXP_MONTHLY_MISMATCH',
        `月度分解合计 ${monthlySum.toFixed(2)} 与年度预算 ${budgetAmount.toFixed(2)} 不一致，请调整月度分解。`
      );
    }
    const duplicate = ecState.budgets.find(
      b =>
        b.periodId === input.periodId &&
        b.deptId === input.deptId &&
        b.subjectId === input.subjectId &&
        b.id !== input.id
    );
    if (duplicate) {
      throw new ExpenseDataError('EXP_BUDGET_DUPLICATE', '该部门、科目与期间已存在预算行，请直接编辑原预算行。');
    }
    if (input.id) {
      const existing = ecState.budgets.find(b => b.id === input.id);
      if (!existing) throw new ExpenseDataError('EXP_BUDGET_NOT_FOUND', '预算行不存在。');
      if (existing.status === 'ACTIVE') {
        throw new ExpenseDataError('EXP_BUDGET_STATE_INVALID', '已生效预算请在预算调整页发起调整单，不能直接改数。');
      }
      Object.assign(existing, {
        budgetAmount,
        monthly: monthly.map(v => round2(Number(v))),
        status: 'DRAFT',
        version: existing.version + 1,
        updatedAt: nowStamp()
      });
      ecState.budgetLogs.push({
        id: `LOG-${existing.id}-${ecState.budgetLogs.length + 1}`,
        budgetId: existing.id,
        type: 'COMPILE',
        amount: budgetAmount,
        beforeAvailable: 0,
        afterAvailable: budgetAmount,
        refNo: `编制-${periodById(input.periodId)?.name ?? input.periodId}`,
        remark: '预算编制保存',
        operator: '当前用户',
        createdAt: nowStamp()
      });
      return deriveBudgetRow(existing, buildUsageMaps());
    }
    ecState.seq.budget += 1;
    const year = periodById(input.periodId)?.year ?? new Date().getFullYear();
    const created: BudgetRow = {
      id: `B-${year}-${input.deptId}-${input.subjectId}-${ecState.seq.budget}`,
      periodId: input.periodId,
      periodName: periodById(input.periodId)?.name ?? '',
      deptId: input.deptId,
      deptName: dept.name,
      subjectId: input.subjectId,
      subjectName: subject.name,
      subjectCode: subject.code,
      budgetAmount,
      adjustAmount: 0,
      monthly: monthly.map(v => round2(Number(v))),
      committedAmount: 0,
      usedAmount: 0,
      totalAmount: budgetAmount,
      availableAmount: budgetAmount,
      executionRate: budgetAmount > 0 ? 0 : null,
      overAmount: 0,
      status: 'DRAFT',
      version: 1,
      updatedAt: nowStamp()
    };
    ecState.budgets.push(created);
    ecState.budgetLogs.push({
      id: `LOG-${created.id}-1`,
      budgetId: created.id,
      type: 'COMPILE',
      amount: budgetAmount,
      beforeAvailable: 0,
      afterAvailable: budgetAmount,
      refNo: `编制-${created.periodName}`,
      remark: '新增预算行',
      operator: '当前用户',
      createdAt: nowStamp()
    });
    return deriveBudgetRow(created, buildUsageMaps());
  },

  async submitBudgets(ids: string[]): Promise<BudgetRow[]> {
    if (!ids.length) throw new ExpenseDataError('EXP_BUDGET_INVALID', '请选择要提交的预算行。');
    const maps = buildUsageMaps();
    const result: BudgetRow[] = [];
    for (const id of ids) {
      const budget = ecState.budgets.find(b => b.id === id);
      if (!budget) throw new ExpenseDataError('EXP_BUDGET_NOT_FOUND', `预算行不存在：${id}`);
      requireEditablePeriod(budget.periodId);
      if (budget.status !== 'DRAFT')
        throw new ExpenseDataError('EXP_BUDGET_STATE_INVALID', '只有草稿状态的预算行可以提交。');
      budget.status = 'SUBMITTED';
      budget.version += 1;
      budget.updatedAt = nowStamp();
      ecState.budgetLogs.push({
        id: `LOG-${budget.id}-${ecState.budgetLogs.length + 1}`,
        budgetId: budget.id,
        type: 'COMPILE',
        amount: budget.budgetAmount,
        beforeAvailable: round2(budget.budgetAmount + budget.adjustAmount),
        afterAvailable: round2(budget.budgetAmount + budget.adjustAmount),
        refNo: `提交-${budget.periodName}`,
        remark: '预算提交审批',
        operator: '当前用户',
        createdAt: nowStamp()
      });
      result.push(deriveBudgetRow(budget, maps));
    }
    return result;
  },

  async approveBudgets(ids: string[], action: 'APPROVE' | 'REJECT'): Promise<BudgetRow[]> {
    if (!ids.length) throw new ExpenseDataError('EXP_BUDGET_INVALID', '请选择要审批的预算行。');
    const maps = buildUsageMaps();
    const result: BudgetRow[] = [];
    for (const id of ids) {
      const budget = ecState.budgets.find(b => b.id === id);
      if (!budget) throw new ExpenseDataError('EXP_BUDGET_NOT_FOUND', `预算行不存在：${id}`);
      requireEditablePeriod(budget.periodId);
      if (budget.status !== 'SUBMITTED')
        throw new ExpenseDataError('EXP_BUDGET_STATE_INVALID', '只有已提交待审批的预算行可以审批。');
      budget.status = action === 'APPROVE' ? 'ACTIVE' : 'DRAFT';
      budget.version += 1;
      budget.updatedAt = nowStamp();
      ecState.budgetLogs.push({
        id: `LOG-${budget.id}-${ecState.budgetLogs.length + 1}`,
        budgetId: budget.id,
        type: 'COMPILE',
        amount: budget.budgetAmount,
        beforeAvailable: round2(budget.budgetAmount + budget.adjustAmount),
        afterAvailable: round2(budget.budgetAmount + budget.adjustAmount),
        refNo: `审批-${budget.periodName}`,
        remark: action === 'APPROVE' ? '预算审批通过并生效' : '预算审批驳回，退回编制',
        operator: '周敏（财务负责人）',
        createdAt: nowStamp()
      });
      result.push(deriveBudgetRow(budget, maps));
    }
    return result;
  },

  async listBudgetLogs(budgetId: string): Promise<BudgetLog[]> {
    return clone(ecState.budgetLogs.filter(log => log.budgetId === budgetId)).sort((a, b) =>
      a.createdAt < b.createdAt ? 1 : -1
    );
  },

  async listAdjusts(query: BudgetAdjustQuery = {}): Promise<BudgetAdjust[]> {
    const deptIds = allowedDeptIds(query.deptId, true);
    const subjectIds = allowedSubjectIds(query.subjectId, true);
    const keyword = normalizeText(query.keyword ?? '');
    return ecState.adjusts
      .map(decorateAdjust)
      .filter(a => !query.periodId || a.periodId === query.periodId)
      .filter(a => !query.deptId || deptIds.has(a.deptId) || (a.fromDeptId ? deptIds.has(a.fromDeptId) : false))
      .filter(
        a =>
          !query.subjectId || subjectIds.has(a.subjectId) || (a.fromSubjectId ? subjectIds.has(a.fromSubjectId) : false)
      )
      .filter(a => !query.type || a.type === query.type)
      .filter(a => !query.status || a.status === query.status)
      .filter(a => {
        if (!keyword) return true;
        return (
          normalizeText(a.code).includes(keyword) ||
          normalizeText(a.reason).includes(keyword) ||
          normalizeText(a.applicant).includes(keyword) ||
          normalizeText(a.sourceBizNo ?? '').includes(keyword)
        );
      })
      .sort((a, b) => (a.applyDate < b.applyDate ? 1 : -1));
  },

  async saveAdjust(input: BudgetAdjustSaveParams): Promise<BudgetAdjust> {
    const period = requireEditablePeriod(input.periodId);
    if (!['ADD', 'CUT', 'TRANSFER'].includes(input.type)) {
      throw new ExpenseDataError('EXP_ADJUST_INVALID', '调整类型仅支持追加、调减或调剂。');
    }
    const amount = round2(Number(input.amount));
    if (!Number.isFinite(amount) || amount <= 0)
      throw new ExpenseDataError('EXP_ADJUST_INVALID', '调整金额必须大于 0。');
    const reason = (input.reason || '').trim();
    if (!reason) throw new ExpenseDataError('EXP_ADJUST_INVALID', '请填写调整原因。');
    const dept = deptById(input.deptId);
    const subject = subjectById(input.subjectId);
    if (!dept || !subject) throw new ExpenseDataError('EXP_ADJUST_INVALID', '请选择有效的目标部门与费用科目。');
    const targetBudget = findBudgetRaw(period.id, dept.id, subject.id);
    if (!targetBudget)
      throw new ExpenseDataError('EXP_BUDGET_NOT_FOUND', '未找到目标预算行，请先在预算编制中创建预算。');
    let fromDeptId: string | null = null;
    let fromSubjectId: string | null = null;
    if (input.type === 'TRANSFER') {
      const fromDept = deptById(input.fromDeptId);
      const fromSubject = subjectById(input.fromSubjectId);
      if (!fromDept || !fromSubject)
        throw new ExpenseDataError('EXP_ADJUST_INVALID', '调剂必须选择调出部门与调出科目。');
      if (fromDept.id === dept.id && fromSubject.id === subject.id) {
        throw new ExpenseDataError('EXP_ADJUST_INVALID', '调出与调入的部门、科目不能完全相同。');
      }
      const sourceBudget = findBudgetRaw(period.id, fromDept.id, fromSubject.id);
      if (!sourceBudget) throw new ExpenseDataError('EXP_BUDGET_NOT_FOUND', '未找到调出方预算行。');
      fromDeptId = fromDept.id;
      fromSubjectId = fromSubject.id;
    }
    if (input.id) {
      const existing = ecState.adjusts.find(a => a.id === input.id);
      if (!existing) throw new ExpenseDataError('EXP_ADJUST_NOT_FOUND', '调整单不存在。');
      if (existing.status !== 'DRAFT')
        throw new ExpenseDataError('EXP_ADJUST_STATE_INVALID', '只有草稿状态的调整单可以编辑。');
      Object.assign(existing, {
        type: input.type,
        periodId: period.id,
        deptId: dept.id,
        subjectId: subject.id,
        fromDeptId,
        fromSubjectId,
        amount,
        reason,
        sourceBizNo: input.sourceBizNo,
        remark: input.remark,
        applyDate: todayStr()
      });
      return decorateAdjust(existing);
    }
    ecState.seq.adjust += 1;
    const year = period.year;
    const code = `ADJ-${year}-${String(ecState.seq.adjust).padStart(4, '0')}`;
    const created: BudgetAdjust = {
      id: code,
      code,
      type: input.type,
      periodId: period.id,
      periodName: period.name,
      deptId: dept.id,
      deptName: dept.name,
      subjectId: subject.id,
      subjectName: subject.name,
      fromDeptId,
      fromSubjectId,
      amount,
      reason,
      sourceBizNo: input.sourceBizNo,
      sourceId: input.sourceId,
      applicant: '当前用户',
      applyDate: todayStr(),
      status: 'DRAFT',
      remark: input.remark,
      createdAt: nowStamp()
    };
    ecState.adjusts.push(created);
    return decorateAdjust(created);
  },

  async submitAdjust(id: string): Promise<BudgetAdjust> {
    const adjust = ecState.adjusts.find(a => a.id === id);
    if (!adjust) throw new ExpenseDataError('EXP_ADJUST_NOT_FOUND', '调整单不存在。');
    if (adjust.status !== 'DRAFT')
      throw new ExpenseDataError('EXP_ADJUST_STATE_INVALID', '只有草稿状态的调整单可以提交。');
    requireEditablePeriod(adjust.periodId);
    const targetBudget = findBudgetRaw(adjust.periodId, adjust.deptId, adjust.subjectId);
    if (!targetBudget) throw new ExpenseDataError('EXP_BUDGET_NOT_FOUND', '未找到目标预算行。');
    if (adjust.type === 'CUT') {
      const derived = deriveBudgetRow(targetBudget, buildUsageMaps());
      if (derived.availableAmount < adjust.amount) {
        throw new ExpenseDataError(
          'EXP_OVER_BUDGET',
          `调减金额 ${adjust.amount.toFixed(2)} 超过当前可用额度 ${derived.availableAmount.toFixed(2)}，不能调减。`
        );
      }
    }
    if (adjust.type === 'TRANSFER' && adjust.fromDeptId && adjust.fromSubjectId) {
      const sourceBudget = findBudgetRaw(adjust.periodId, adjust.fromDeptId, adjust.fromSubjectId);
      if (!sourceBudget) throw new ExpenseDataError('EXP_BUDGET_NOT_FOUND', '未找到调出方预算行。');
      const derived = deriveBudgetRow(sourceBudget, buildUsageMaps());
      if (derived.availableAmount < adjust.amount) {
        throw new ExpenseDataError(
          'EXP_OVER_BUDGET',
          `调出方可用额度 ${derived.availableAmount.toFixed(2)} 小于调出金额 ${adjust.amount.toFixed(2)}，不能调剂。`
        );
      }
    }
    adjust.status = 'PENDING';
    adjust.applyDate = todayStr();
    return decorateAdjust(adjust);
  },

  async approveAdjust(id: string): Promise<BudgetAdjust> {
    const adjust = assertAdjustPending(ecState.adjusts.find(a => a.id === id));
    const mapsBefore = buildUsageMaps();
    const target = findBudgetRaw(adjust.periodId, adjust.deptId, adjust.subjectId);
    if (!target) throw new ExpenseDataError('EXP_BUDGET_NOT_FOUND', '未找到目标预算行。');
    if (target.status !== 'ACTIVE')
      throw new ExpenseDataError('EXP_BUDGET_STATE_INVALID', '目标预算行尚未生效，不能执行调整。');
    const targetBefore = deriveBudgetRow(target, mapsBefore);
    const { source, sourceBefore } = resolveAdjustSource(adjust, targetBefore, mapsBefore);
    applyAdjustAmounts(adjust, target, source);
    pushAdjustLogs({ adjust, target, targetBefore, source, sourceBefore });
    adjust.status = 'APPROVED';
    adjust.approver = '周敏（财务负责人）';
    adjust.approvedAt = nowStamp();
    releaseBlockedByAdjust(adjust);
    return decorateAdjust(adjust);
  },

  async rejectAdjust(id: string, remark?: string): Promise<BudgetAdjust> {
    const adjust = ecState.adjusts.find(a => a.id === id);
    if (!adjust) throw new ExpenseDataError('EXP_ADJUST_NOT_FOUND', '调整单不存在。');
    if (adjust.status !== 'PENDING')
      throw new ExpenseDataError('EXP_ADJUST_STATE_INVALID', '只有审批中的调整单可以驳回。');
    adjust.status = 'REJECTED';
    adjust.approver = '周敏（财务负责人）';
    adjust.approvedAt = nowStamp();
    adjust.remark = (remark || '').trim() || '审批驳回';
    return decorateAdjust(adjust);
  },

  async cancelAdjust(id: string): Promise<BudgetAdjust> {
    const adjust = ecState.adjusts.find(a => a.id === id);
    if (!adjust) throw new ExpenseDataError('EXP_ADJUST_NOT_FOUND', '调整单不存在。');
    if (!['DRAFT', 'PENDING'].includes(adjust.status)) {
      throw new ExpenseDataError('EXP_ADJUST_STATE_INVALID', '只有草稿或审批中的调整单可以撤回。');
    }
    adjust.status = 'CANCELLED';
    return decorateAdjust(adjust);
  },

  async listUsages(query: ExpenseUsageQuery = {}): Promise<ExpenseUsage[]> {
    const period = query.periodId ? periodById(query.periodId) : undefined;
    const deptIds = allowedDeptIds(query.deptId, query.includeChildren !== false);
    const subjectIds = allowedSubjectIds(query.subjectId, query.includeChildren !== false);
    const keyword = normalizeText(query.keyword ?? '');
    return clone(ecState.usages)
      .filter(u => !period || u.periodId === period.id)
      .filter(u => deptIds.has(u.deptId) && subjectIds.has(u.subjectId))
      .filter(u => !query.budgetScope || u.budgetScope === query.budgetScope)
      .filter(u => !query.status || u.status === query.status)
      .filter(u => !query.sourceType || u.sourceType === query.sourceType)
      .filter(u => !query.bizType || u.bizType === query.bizType)
      .filter(u => {
        if (!keyword) return true;
        return (
          normalizeText(u.code).includes(keyword) ||
          normalizeText(u.title).includes(keyword) ||
          normalizeText(u.applicant).includes(keyword) ||
          normalizeText(u.flowInstanceId ?? '').includes(keyword) ||
          normalizeText(u.bizNo ?? '').includes(keyword)
        );
      })
      .map(u => ({
        ...u,
        deptName: deptById(u.deptId)?.name ?? u.deptName,
        subjectName: subjectById(u.subjectId)?.name ?? u.subjectName,
        items: u.items.map(item => ({
          ...item,
          deptName: deptById(item.deptId)?.name ?? item.deptName,
          subjectName: subjectById(item.subjectId)?.name ?? item.subjectName
        }))
      }))
      .sort(compareUsageDesc);
  },

  async getUsageDetail(id: string): Promise<ExpenseUsage | null> {
    const usage = ecState.usages.find(u => u.id === id || u.code === id);
    if (!usage) return null;
    const cloned = clone(usage) as ExpenseUsage;
    const flows: UsageFlow[] = [
      {
        type: 'OCCUPIED' as const,
        amount: cloned.amount,
        at: cloned.createdAt,
        operator: cloned.applicant,
        remark: cloned.sourceType === 'WORKFLOW' ? '流程提交，预占预算额度' : '业务模块写入，预占预算额度'
      }
    ];
    if (cloned.status === 'CONSUMED') {
      flows.push({
        type: 'CONSUMED' as const,
        amount: cloned.amount,
        at: `${cloned.occurDate} 16:20`,
        operator: '财务复核岗',
        remark: cloned.overBudget ? `柔性放行并标记超预算 ${cloned.overAmount.toFixed(2)} 元` : '流程办结，占用转为已用'
      });
    } else if (cloned.status === 'RELEASED') {
      flows.push({
        type: 'RELEASED' as const,
        amount: cloned.amount,
        at: `${cloned.occurDate} 18:00`,
        operator: '系统回调',
        remark: '流程驳回/撤回，释放预占额度'
      });
    }
    return { ...cloned, flows };
  },

  async listOverAndOutBudget(query: ExecutionOverviewQuery = {}): Promise<OverBudgetRow[]> {
    const rows = buildOverAndOutRows(query);
    if (query.budgetScope === 'OUT_OF_BUDGET') return rows.filter(r => r.kind === 'OUT');
    if (query.budgetScope === 'IN_BUDGET') return rows.filter(r => r.kind === 'OVER');
    return rows;
  },

  async listBlockedRequests(periodId?: string): Promise<BlockedRequest[]> {
    const list = ecState.blockedRequests.filter(req => !periodId || req.periodId === periodId);
    return clone(list).sort(compareBlockedFirst);
  },

  async listRules(): Promise<ControlRule[]> {
    const scopeOrder: Record<ControlRule['scopeType'], number> = { DEPT: 0, SUBJECT: 1, GLOBAL: 2 };
    return ecState.rules
      .map(decorateRule)
      .sort((a, b) => scopeOrder[a.scopeType] - scopeOrder[b.scopeType] || a.id.localeCompare(b.id));
  },

  async saveRule(input: ControlRuleSaveParams): Promise<ControlRule> {
    const warnThreshold = Number(input.warnThreshold);
    const overThreshold = Number(input.overThreshold);
    if (
      !Number.isFinite(warnThreshold) ||
      !Number.isFinite(overThreshold) ||
      warnThreshold <= 0 ||
      overThreshold <= warnThreshold ||
      overThreshold > 200
    ) {
      throw new ExpenseDataError('EXP_RULE_INVALID', '预警阈值与超限阈值需满足 0 < 预警阈值 < 超限阈值 ≤ 200。');
    }
    let deptId: string | null = null;
    let subjectId: string | null = null;
    if (input.scopeType === 'DEPT' || input.scopeType === 'SUBJECT') {
      if (input.scopeType === 'DEPT') {
        if (!input.deptId || !deptById(input.deptId))
          throw new ExpenseDataError('EXP_RULE_INVALID', '请选择适用部门。');
        deptId = input.deptId;
        if (input.subjectId) {
          if (!subjectById(input.subjectId)) throw new ExpenseDataError('EXP_RULE_INVALID', '请选择有效的适用科目。');
          subjectId = input.subjectId;
        }
      } else {
        if (!input.subjectId || !subjectById(input.subjectId))
          throw new ExpenseDataError('EXP_RULE_INVALID', '请选择适用科目。');
        subjectId = input.subjectId;
      }
    }
    const duplicate = ecState.rules.find(
      rule =>
        rule.id !== input.id &&
        rule.scopeType === input.scopeType &&
        (rule.deptId ?? null) === (deptId ?? null) &&
        (rule.subjectId ?? null) === (subjectId ?? null)
    );
    if (duplicate) throw new ExpenseDataError('EXP_RULE_DUPLICATE', '相同范围的控制规则已存在，请直接编辑原规则。');
    if (input.id) {
      const existing = ecState.rules.find(rule => rule.id === input.id);
      if (!existing) throw new ExpenseDataError('EXP_RULE_NOT_FOUND', '控制规则不存在。');
      Object.assign(existing, {
        scopeType: input.scopeType,
        deptId,
        subjectId,
        mode: input.mode,
        warnThreshold,
        overThreshold,
        allowOutOfBudget: input.allowOutOfBudget,
        outOfBudgetRequirement: input.outOfBudgetRequirement,
        enabled: input.enabled,
        updatedAt: nowStamp(),
        updatedBy: '当前用户'
      });
      return decorateRule(existing);
    }
    ecState.seq.rule += 1;
    const created: ControlRule = {
      id: `RULE-${input.scopeType}-${ecState.seq.rule}`,
      scopeType: input.scopeType,
      deptId,
      subjectId,
      mode: input.mode,
      warnThreshold,
      overThreshold,
      allowOutOfBudget: input.allowOutOfBudget,
      outOfBudgetRequirement: input.outOfBudgetRequirement,
      enabled: input.enabled,
      updatedAt: nowStamp(),
      updatedBy: '当前用户'
    };
    ecState.rules.push(created);
    return decorateRule(created);
  },

  async listAlerts(query: ExpenseAlertQuery = {}): Promise<ExpenseAlert[]> {
    return filterAlertList(query);
  },

  async ackAlert(id: string): Promise<ExpenseAlert> {
    const budgetId = id.startsWith('ALT-') ? id.slice(4) : id;
    const period = defaultPeriod();
    const budget = deriveBudgets(period.id).find(b => b.id === budgetId && b.status === 'ACTIVE');
    if (!budget) throw new ExpenseDataError('EXP_ALERT_NOT_FOUND', '预警对应的预算行不存在。');
    if (!ecState.alertAcks[budget.id]) {
      ecState.alertAcks[budget.id] = { ackedBy: '当前用户', ackedAt: nowStamp() };
    }
    const alert = computeAlerts(period.id).find(a => a.budgetId === budgetId);
    if (!alert) throw new ExpenseDataError('EXP_ALERT_NOT_FOUND', '当前预算行未触发预警。');
    return alert;
  },

  async precheck(input: PrecheckInput): Promise<PrecheckResult> {
    const { period, dept, subject, amount } = resolvePrecheckInput(input);
    const budget = deriveBudgets(period.id).find(
      b => b.deptId === dept.id && b.subjectId === subject.id && b.status === 'ACTIVE'
    );
    const matched = matchControlRule(ecState.rules, dept.id, subject.id);
    const budgetScope = input.budgetScope ?? 'IN_BUDGET';
    const decision = decideControl({
      amount,
      budgetScope,
      rule: matched.rule,
      budgetExists: Boolean(budget),
      budgetTotal: budget?.totalAmount ?? 0,
      budgetCommitted: budget?.committedAmount ?? 0,
      budgetUsed: budget?.usedAmount ?? 0
    });
    return {
      decision: decision.decision,
      message: decision.message,
      code: decision.code,
      gap: decision.gap,
      overAmount: decision.overAmount,
      canAdjust: decision.canAdjust,
      requireReason: decision.requireReason,
      requireApproval: decision.requireApproval,
      rule: {
        id: matched.rule.id,
        matchedBy: matched.matchedBy,
        mode: matched.rule.mode,
        warnThreshold: matched.rule.warnThreshold,
        overThreshold: matched.rule.overThreshold,
        allowOutOfBudget: matched.rule.allowOutOfBudget,
        outOfBudgetRequirement: matched.rule.outOfBudgetRequirement
      },
      budget: budget
        ? {
            budgetId: budget.id,
            deptId: budget.deptId,
            deptName: budget.deptName,
            subjectId: budget.subjectId,
            subjectName: budget.subjectName,
            totalAmount: budget.totalAmount,
            committedAmount: budget.committedAmount,
            usedAmount: budget.usedAmount,
            availableAmount: budget.availableAmount,
            executionRate: budget.executionRate
          }
        : null
    };
  },

  async getExecutionOverview(query: ExecutionOverviewQuery = {}): Promise<ExecutionOverviewResult> {
    return buildOverview(query).result;
  },

  async getBudgetSummary(query: ReportQuery = {}): Promise<BudgetSummaryResult> {
    return buildBudgetSummaries(query);
  },

  async getDashboardOverview(query: DashboardQuery = {}): Promise<DashboardOverview> {
    const period = query.periodId ? periodById(query.periodId) : defaultPeriod();
    if (!period) throw new ExpenseDataError('EXP_PERIOD_NOT_FOUND', '预算期间不存在。');
    const internal = buildOverview({
      periodId: period.id,
      deptId: query.deptId,
      subjectId: query.subjectId,
      includeChildren: true,
      budgetScope: 'ALL'
    });
    const rows = internal.rowsRaw;
    const deptIds = internal.deptIds;
    const subjectIds = internal.subjectIds;
    const pendingAlerts = computeAlerts(period.id).filter(
      a => a.status === 'PENDING' && deptIds.has(a.deptId) && subjectIds.has(a.subjectId)
    );
    const pendingAdjustCount = ecState.adjusts.filter(
      a => a.periodId === period.id && a.status === 'PENDING' && deptIds.has(a.deptId) && subjectIds.has(a.subjectId)
    ).length;
    const sourceMetrics: BudgetMetricInput[] = rows.map(r => ({
      budgetAmount: r.budgetAmount,
      adjustAmount: r.adjustAmount,
      committedAmount: r.committedAmount,
      usedAmount: r.usedAmount,
      outOfBudgetAmount: r.outOfBudgetAmount
    }));
    const snapshot = computeExpenseMetrics({
      budgets: sourceMetrics,
      alertCount: pendingAlerts.length,
      pendingAdjustCount
    });

    const activeBudgets = deriveBudgets(period.id).filter(
      b => b.status === 'ACTIVE' && deptIds.has(b.deptId) && subjectIds.has(b.subjectId)
    );

    const scopeFilter: DashboardScopeFilter = { periodId: period.id, deptIds, subjectIds };
    // 月度趋势：预算按月度分解 + 调整额按月度权重摊销；已用/占用按发生日期归月
    const monthly = monthlySeriesOf(activeBudgets, ecState.usages, scopeFilter);
    const { deptTotals, subjectShareMap, scopeTotals } = aggregateUsageOf(ecState.usages, scopeFilter);
    const deptRank = Array.from(deptTotals.entries())
      .map(([id, item]) => ({ id, label: item.label, value: item.amount, amount: item.amount }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
    const subjectShare = Array.from(subjectShareMap.entries())
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);

    const riskTop = activeBudgets
      .map(budget => {
        const matched = matchControlRule(ecState.rules, budget.deptId, budget.subjectId);
        const rate = budget.executionRate ?? 0;
        const level: 'WARN' | 'OVER' | 'NORMAL' = riskLevelOf(budget, matched.rule);
        return {
          id: budget.id,
          label: `${budget.deptName} · ${budget.subjectName}`,
          executionRate: rate,
          overAmount: budget.overAmount,
          level,
          deptId: budget.deptId,
          subjectId: budget.subjectId
        };
      })
      .filter(item => item.level !== 'NORMAL')
      .sort((a, b) => b.overAmount - a.overAmount || b.executionRate - a.executionRate)
      .slice(0, 8);

    const alerts = computeAlerts(period.id)
      .filter(a => deptIds.has(a.deptId) && subjectIds.has(a.subjectId))
      .slice(0, 8);

    return {
      periodId: period.id,
      periodName: period.name,
      metrics: {
        total: snapshot.total,
        committed: snapshot.committed,
        used: snapshot.used,
        available: snapshot.available,
        executionRate: snapshot.executionRate,
        executionNotice: snapshot.executionNotice,
        overAmount: snapshot.overAmount,
        outOfBudgetAmount: snapshot.outOfBudgetAmount,
        outOfBudgetRatio: snapshot.outOfBudgetRatio,
        alertCount: snapshot.alertCount,
        pendingAdjustCount: snapshot.pendingAdjustCount
      },
      monthly,
      deptRank,
      subjectShare,
      budgetScopeShare: [
        { label: '预算内', value: scopeTotals.IN_BUDGET, key: 'IN_BUDGET' as const },
        { label: '预算外', value: scopeTotals.OUT_OF_BUDGET, key: 'OUT_OF_BUDGET' as const }
      ],
      riskTop,
      alerts
    };
  }
};
