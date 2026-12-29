// 20261229-chenweihua：费控 ANALYZE / DRAFT 能力处理器（3 个：report.analyze / report.draft / adjust.draft）。
// 全部只读数据源并投影为受控块；不自动执行写操作，写提案统一由 WRITE 能力在确认后生成。
import type { BudgetAdjust, BudgetRow, ExpenseAlert } from '@/types/api/expense-control';
import { expenseDataSource, findDept, findSubject } from '../../adapter';
import type { AlertListItem, DraftSection, ExpenseChartData, KpiGridItem, NextActionItem } from '../blocks/types';
import type { ExpenseObjectRef } from '../semantic/objects';
import { EXPENSE_ROUTES, controlModeLabel, formatAmount, formatMoney, formatPercent, round2 } from '../semantic';
import type { HandlerOutput } from './handlers-read';
import {
  makeAlertBlock,
  makeChartBlock,
  makeDraftBlock,
  makeKpiBlock,
  makeNextActionsBlock,
  makeNoticeBlock,
  makeTableBlock,
  sourceRefOf
} from './projection';
import { resolveScope } from './scope';

const R = EXPENSE_ROUTES;

const ADJUST_TYPE_LABEL: Record<string, string> = { ADD: '追加', CUT: '调减', TRANSFER: '调剂' };
const ADJUST_STATUS_LABEL: Record<string, string> = {
  DRAFT: '草稿',
  PENDING: '审批中',
  APPROVED: '已生效',
  REJECTED: '已驳回',
  CANCELLED: '已撤回'
};

function str(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  return typeof value === 'string' ? value.trim() : '';
}

function degraded(id: string, message: string, fallbackRoute: string): HandlerOutput {
  return {
    blocks: [
      makeNoticeBlock({ id: `blk-${id}-notice`, text: message, level: 'warn', dataReady: false, fallbackRoute })
    ],
    sourceRefs: [],
    dataReady: false,
    notice: message
  };
}

function alertItemsOf(alerts: ExpenseAlert[]): AlertListItem[] {
  return alerts.map(alert => ({
    id: alert.id,
    level: alert.level === 'OVER' ? 'OVER' : 'WARN',
    title: `${alert.deptName} · ${alert.subjectName}`,
    detail: `执行率 ${formatPercent(alert.executionRate)}（阈值 ${alert.threshold}%），${alert.status === 'ACKED' ? '已确认处理' : '待处理'}`,
    status: alert.status,
    route: R.report,
    sourceRef: sourceRefOf('ExpenseAlert', alert.id, `${alert.deptName}·${alert.subjectName} 预警`)
  }));
}

interface AnalysisContext {
  periodId: string;
  periodName: string;
  deptId?: string;
  subjectId?: string;
}

async function loadAnalysisData(ctx: AnalysisContext): Promise<{
  overview: Awaited<ReturnType<typeof expenseDataSource.getDashboardOverview>>;
  overOut: Awaited<ReturnType<typeof expenseDataSource.listOverAndOutBudget>>;
  alerts: ExpenseAlert[];
  adjusts: BudgetAdjust[];
}> {
  const [overview, overOut, alerts, adjusts] = await Promise.all([
    expenseDataSource.getDashboardOverview({ periodId: ctx.periodId, deptId: ctx.deptId, subjectId: ctx.subjectId }),
    expenseDataSource.listOverAndOutBudget({ periodId: ctx.periodId, deptId: ctx.deptId, subjectId: ctx.subjectId }),
    expenseDataSource.listAlerts({ periodId: ctx.periodId, deptId: ctx.deptId }),
    expenseDataSource.listAdjusts({ periodId: ctx.periodId, deptId: ctx.deptId, subjectId: ctx.subjectId })
  ]);
  return { overview, overOut, alerts, adjusts };
}

function executionRateToneOf(rate: number | null): 'success' | 'warn' | 'danger' {
  if (rate === null) return 'success';
  if (rate >= 100) return 'danger';
  if (rate >= 80) return 'warn';
  return 'success';
}

function analysisKpiItems(overview: Awaited<ReturnType<typeof expenseDataSource.getDashboardOverview>>): KpiGridItem[] {
  const m = overview.metrics;
  return [
    { key: 'expense.budget.total', label: '总预算', value: formatMoney(m.total), tone: 'default' },
    { key: 'expense.budget.used', label: '已用', value: formatMoney(m.used), tone: 'default' },
    { key: 'expense.budget.committed', label: '占用中', value: formatMoney(m.committed), tone: 'default' },
    {
      key: 'expense.budget.available',
      label: '可用额度',
      value: formatMoney(m.available),
      tone: m.available < 0 ? 'danger' : 'success'
    },
    {
      key: 'expense.budget.execution_rate',
      label: '执行率',
      value: formatPercent(m.executionRate),
      tone: executionRateToneOf(m.executionRate),
      notice: m.executionNotice
    },
    {
      key: 'expense.budget.over_amount',
      label: '超预算金额',
      value: formatMoney(m.overAmount),
      tone: m.overAmount > 0 ? 'danger' : 'default'
    },
    {
      key: 'expense.usage.out_of_budget_amount',
      label: '预算外费用',
      value: `${formatMoney(m.outOfBudgetAmount)} · ${formatPercent(m.outOfBudgetRatio)}`,
      tone: m.outOfBudgetAmount > 0 ? 'warn' : 'default'
    },
    {
      key: 'expense.alert.count',
      label: '预警数',
      value: `${m.alertCount} 条`,
      tone: m.alertCount > 0 ? 'warn' : 'success'
    },
    {
      key: 'expense.adjust.pending',
      label: '待审批调整单',
      value: `${m.pendingAdjustCount} 单`,
      tone: m.pendingAdjustCount > 0 ? 'warn' : 'default'
    }
  ];
}

function analysisChartOf(
  overview: Awaited<ReturnType<typeof expenseDataSource.getDashboardOverview>>,
  focus: string
): ExpenseChartData {
  if (focus === 'OUT') {
    return {
      chartType: 'donut',
      unit: 'money',
      items: overview.budgetScopeShare.map(item => ({ label: item.label, value: item.value, key: item.key })),
      clickHint: '预算内 / 预算外费用占比，点击前往费用使用台账筛选。'
    };
  }
  return {
    chartType: 'combo',
    unit: 'money',
    categories: overview.monthly.map(point => point.label),
    series: [
      { name: '已用', data: overview.monthly.map(point => point.used), kind: 'bar' },
      { name: '占用', data: overview.monthly.map(point => point.committed), kind: 'bar' },
      { name: '预算', data: overview.monthly.map(point => point.budget), kind: 'line' }
    ],
    clickHint: '月度预算 vs 已用 vs 占用，点击月份前往预算执行一览表。'
  };
}

function overOutRowsOf(
  overOut: Awaited<ReturnType<typeof expenseDataSource.listOverAndOutBudget>>
): Array<Record<string, string>> {
  return overOut.slice(0, 20).map(row => ({
    kind: row.kind === 'OVER' ? '超预算' : '预算外',
    dept: row.deptName,
    subject: row.subjectName,
    usageCode: row.usageCode,
    amount: formatAmount(row.amount),
    overAmount: formatAmount(row.overAmount),
    reason: row.reason || '—',
    controlMode: controlModeLabel(row.controlMode),
    handling: row.handling
  }));
}

function suggestionPointsOf(
  overview: Awaited<ReturnType<typeof expenseDataSource.getDashboardOverview>>,
  overOut: Awaited<ReturnType<typeof expenseDataSource.listOverAndOutBudget>>
): string[] {
  const points: string[] = [];
  const overRows = overOut.filter(row => row.kind === 'OVER');
  for (const row of overRows.slice(0, 3)) {
    points.push(
      `对 ${row.deptName} · ${row.subjectName}（${row.usageCode}）发起追加/调剂调整，或核减非紧急费用，超预算 ${formatAmount(row.overAmount)} 元。`
    );
  }
  const outRows = overOut.filter(row => row.kind === 'OUT');
  if (outRows.length) {
    points.push(
      `存在 ${outRows.length} 条预算外费用，合计 ${formatAmount(outRows.reduce((sum, row) => sum + row.amount, 0))} 元，建议评估是否追加预算转预算内。`
    );
  }
  if (overview.metrics.executionRate !== null && overview.metrics.executionRate >= 80 && overRows.length === 0) {
    points.push(
      `整体执行率 ${formatPercent(overview.metrics.executionRate)} 已接近或达到预警线，建议关注 top 部门执行进度。`
    );
  }
  if (!points.length) {
    points.push('当前执行率处于安全区间，保持现有控制规则并按月复核预算执行情况。');
  }
  return points;
}

function riskTableRowsOf(
  overview: Awaited<ReturnType<typeof expenseDataSource.getDashboardOverview>>
): Array<Record<string, string | number>> {
  return overview.riskTop.map(item => ({
    label: item.label,
    executionRate: formatPercent(item.executionRate),
    overAmount: formatAmount(item.overAmount),
    level: item.level === 'OVER' ? '超限' : '预警'
  }));
}

export async function analyzeReport(args: Record<string, unknown>): Promise<HandlerOutput> {
  const cap = 'expense.report.analyze';
  const scope = await resolveScope(args);
  if (scope.error) return degraded(cap, scope.error, R.report);
  const focus = str(args, 'focus') || 'OVERVIEW';
  const data = await loadAnalysisData({
    periodId: scope.periodId,
    periodName: scope.periodName,
    deptId: scope.deptId,
    subjectId: scope.subjectId
  });
  const { overview, overOut, alerts } = data;
  const hasData = overview.metrics.total > 0 || overview.metrics.outOfBudgetAmount > 0 || overOut.length > 0;
  if (!hasData) return degraded(cap, `${scope.periodName} 当前没有可分析的预算或费用数据。`, R.report);
  const sourceRefs: ExpenseObjectRef[] = [
    ...overview.riskTop.slice(0, 4).map(item => sourceRefOf('Budget', item.id, item.label)),
    ...overOut.slice(0, 4).map(row => sourceRefOf('ExpenseUsage', row.usageId, `${row.usageCode} ${row.usageTitle}`))
  ];
  const kpi = makeKpiBlock({
    id: `blk-${cap}-kpi`,
    title: `${scope.periodName} 预算执行分析`,
    items: analysisKpiItems(overview),
    sourceRefs,
    fallbackRoute: R.report,
    notice: overview.metrics.executionNotice
  });
  const chart = makeChartBlock({
    id: `blk-${cap}-chart`,
    title: focus === 'OUT' ? '预算内 / 预算外占比' : '月度预算执行趋势',
    chart: analysisChartOf(overview, focus),
    sourceRefs,
    fallbackRoute: R.report
  });
  const riskTable = makeTableBlock({
    id: `blk-${cap}-risk`,
    title: `超预算与预警 Top（${overview.riskTop.length} 行）`,
    columns: [
      { key: 'label', label: '部门 · 科目' },
      { key: 'executionRate', label: '执行率', align: 'right' },
      { key: 'overAmount', label: '超预算金额', align: 'right' },
      { key: 'level', label: '级别' }
    ],
    rows: riskTableRowsOf(overview),
    sourceRefs,
    fallbackRoute: R.report,
    emptyText: '当前没有命中预警阈值的预算行。'
  });
  const outTable = makeTableBlock({
    id: `blk-${cap}-overout`,
    title: `超预算与预算外清单（${overOut.length} 条）`,
    columns: [
      { key: 'kind', label: '标记' },
      { key: 'dept', label: '承担部门' },
      { key: 'subject', label: '费用科目' },
      { key: 'usageCode', label: '使用单号' },
      { key: 'amount', label: '金额', align: 'right' },
      { key: 'overAmount', label: '超额金额', align: 'right' },
      { key: 'reason', label: '原因' },
      { key: 'controlMode', label: '控制模式' },
      { key: 'handling', label: '处理方式' }
    ],
    rows: overOutRowsOf(overOut),
    sourceRefs,
    fallbackRoute: R.report,
    emptyText: '当前期间没有超预算或预算外费用。'
  });
  const alertBlock = makeAlertBlock({
    id: `blk-${cap}-alerts`,
    title: `预算预警（${alerts.length} 条）`,
    items: alertItemsOf(alerts),
    sourceRefs,
    fallbackRoute: R.report
  });
  const sections: DraftSection[] = [
    {
      heading: '分析结论',
      points: [
        `整体执行率 ${formatPercent(overview.metrics.executionRate)}，超预算金额 ${formatMoney(overview.metrics.overAmount)}，预算外费用 ${formatMoney(overview.metrics.outOfBudgetAmount)}（占比 ${formatPercent(overview.metrics.outOfBudgetRatio)}）。`,
        `预警 ${overview.metrics.alertCount} 条，待审批调整单 ${overview.metrics.pendingAdjustCount} 单。`,
        overview.riskTop.length
          ? `高风险预算行 Top：${overview.riskTop
              .slice(0, 3)
              .map(item => `${item.label}（超预算 ${formatAmount(item.overAmount)} 元）`)
              .join('；')}。`
          : '当前没有命中预警或超限阈值的预算行。'
      ]
    },
    { heading: '整改建议', points: suggestionPointsOf(overview, overOut) }
  ];
  const draft = makeDraftBlock({
    id: `blk-${cap}-draft`,
    title: '异常归因与整改建议',
    sections,
    sourceRefs,
    fallbackRoute: R.report,
    exportable: false
  });
  const nextItems: NextActionItem[] = [
    { label: '生成预算执行报告草稿', kind: 'ASK', prompt: '预算执行报告草稿' },
    { label: '查看预算执行一览表', kind: 'ASK', prompt: '预算执行一览表' },
    { label: '查看超预算与预算外清单', kind: 'ASK', prompt: '超预算与预算外费用清单' },
    { label: '打开报表中心（传统页）', kind: 'ROUTE', route: R.report }
  ];
  const next = makeNextActionsBlock({ id: `blk-${cap}-next`, items: nextItems, sourceRefs, fallbackRoute: R.report });
  const summary = `分析完成：执行率 ${formatPercent(overview.metrics.executionRate)}，预警 ${overview.metrics.alertCount} 条，超预算行 ${overview.riskTop.length} 行。`;
  return {
    blocks: [kpi, chart, riskTable, outTable, alertBlock, draft, next],
    sourceRefs,
    dataReady: true,
    notice: summary
  };
}

interface ReportSectionsInput {
  overview: Awaited<ReturnType<typeof expenseDataSource.getDashboardOverview>>;
  overOut: Awaited<ReturnType<typeof expenseDataSource.listOverAndOutBudget>>;
  alerts: ExpenseAlert[];
  adjusts: BudgetAdjust[];
}

function reportSectionsOf(input: ReportSectionsInput): DraftSection[] {
  const { overview, overOut, alerts, adjusts } = input;
  const m = overview.metrics;
  const approved = adjusts.filter(item => item.status === 'APPROVED');
  const pending = adjusts.filter(item => item.status === 'PENDING');
  const outRows = overOut.filter(row => row.kind === 'OUT');
  return [
    {
      heading: '一、预算执行概览',
      points: [
        `期间：${overview.periodName}。总预算 ${formatMoney(m.total)}，已用 ${formatMoney(m.used)}，占用中 ${formatMoney(m.committed)}，可用额度 ${formatMoney(m.available)}。`,
        `执行率 ${formatPercent(m.executionRate)}${m.executionNotice ? `（${m.executionNotice}）` : ''}，超预算金额 ${formatMoney(m.overAmount)}。`
      ]
    },
    {
      heading: '二、超预算与预警',
      points: overview.riskTop.length
        ? overview.riskTop
            .slice(0, 5)
            .map(
              item =>
                `${item.label}：执行率 ${formatPercent(item.executionRate)}，超预算 ${formatAmount(item.overAmount)} 元（${item.level === 'OVER' ? '超限' : '预警'}）。`
            )
        : ['本期间未出现命中预警或超限阈值的预算行。']
    },
    {
      heading: '三、预算外费用',
      points: [
        `预算外费用 ${formatMoney(m.outOfBudgetAmount)}，占预算内外费用比重 ${formatPercent(m.outOfBudgetRatio)}${m.outOfBudgetNotice ? `（${m.outOfBudgetNotice}）` : ''}，共 ${outRows.length} 笔使用明细。`,
        ...outRows
          .slice(0, 3)
          .map(
            row =>
              `${row.deptName} · ${row.subjectName}：${row.usageTitle} ${formatAmount(row.amount)} 元，原因：${row.reason || '未填写'}。`
          )
      ]
    },
    {
      heading: '四、预算调整与预警处理',
      points: [
        `已生效调整单 ${approved.length} 单，待审批调整单 ${pending.length} 单，预警 ${alerts.length} 条（待处理 ${alerts.filter(item => item.status === 'PENDING').length} 条）。`,
        ...approved
          .slice(0, 3)
          .map(
            item =>
              `${item.code} ${ADJUST_TYPE_LABEL[item.type] ?? item.type} ${item.deptName} · ${item.subjectName} ${formatAmount(item.amount)} 元（${ADJUST_STATUS_LABEL[item.status]}）。`
          )
      ]
    },
    { heading: '五、整改建议', points: suggestionPointsOf(overview, overOut) }
  ];
}

export async function draftReport(args: Record<string, unknown>): Promise<HandlerOutput> {
  const cap = 'expense.report.draft';
  const scope = await resolveScope(args);
  if (scope.error) return degraded(cap, scope.error, R.report);
  const data = await loadAnalysisData({
    periodId: scope.periodId,
    periodName: scope.periodName,
    deptId: scope.deptId,
    subjectId: scope.subjectId
  });
  const { overview, overOut, alerts, adjusts } = data;
  const hasData = overview.metrics.total > 0 || overview.metrics.outOfBudgetAmount > 0 || overOut.length > 0;
  if (!hasData) return degraded(cap, `${scope.periodName} 当前没有可生成报告的预算或费用数据。`, R.report);
  const sourceRefs: ExpenseObjectRef[] = [
    ...overview.riskTop.slice(0, 4).map(item => sourceRefOf('Budget', item.id, item.label)),
    ...overOut.slice(0, 4).map(row => sourceRefOf('ExpenseUsage', row.usageId, `${row.usageCode} ${row.usageTitle}`))
  ];
  const kpi = makeKpiBlock({
    id: `blk-${cap}-kpi`,
    title: `${scope.periodName} 报告概览`,
    items: analysisKpiItems(overview),
    sourceRefs,
    fallbackRoute: R.report,
    notice: overview.metrics.executionNotice
  });
  const chart = makeChartBlock({
    id: `blk-${cap}-chart`,
    title: '预算内 / 预算外占比',
    chart: analysisChartOf(overview, 'OUT'),
    sourceRefs,
    fallbackRoute: R.report
  });
  const draft = makeDraftBlock({
    id: `blk-${cap}-draft`,
    title: `${scope.periodName} 预算执行报告（草稿）`,
    sections: reportSectionsOf({ overview, overOut, alerts, adjusts }),
    sourceRefs,
    fallbackRoute: R.report,
    exportable: true
  });
  const next = makeNextActionsBlock({
    id: `blk-${cap}-next`,
    items: [
      { label: '查看预算调整台账', kind: 'ASK', prompt: '调整台账' },
      { label: '查看预算执行一览表', kind: 'ASK', prompt: '预算执行一览表' },
      { label: '打开报表中心（传统页）', kind: 'ROUTE', route: R.report }
    ],
    sourceRefs,
    fallbackRoute: R.report
  });
  return {
    blocks: [kpi, chart, draft, next],
    sourceRefs,
    dataReady: true,
    notice: '已生成预算执行报告草稿，可在草稿块内导出文本。'
  };
}

function budgetLineText(row: BudgetRow): string {
  return `总额度 ${formatMoney(row.totalAmount)}，占用 ${formatMoney(row.committedAmount)}，已用 ${formatMoney(row.usedAmount)}，可用 ${formatMoney(row.availableAmount)}，执行率 ${formatPercent(row.executionRate)}。`;
}

function projectedText(row: BudgetRow, type: string, amount: number): string {
  const delta = type === 'CUT' ? -amount : amount;
  const nextTotal = round2(row.totalAmount + delta);
  const nextAvailable = round2(row.availableAmount + delta);
  return `调整后总额度 ${formatMoney(nextTotal)}，调整后可用 ${formatMoney(nextAvailable)}。`;
}

type AdjustType = 'ADD' | 'CUT' | 'TRANSFER';

function adjustDraftInputOf(
  args: Record<string, unknown>
): { ok: true; type: AdjustType; amount: number } | { ok: false; message: string } {
  const type = str(args, 'type') || 'ADD';
  const amount = typeof args.amount === 'number' ? args.amount : Number(args.amount);
  if (type !== 'ADD' && type !== 'CUT' && type !== 'TRANSFER') {
    return { ok: false, message: '调整类型只能是 ADD / CUT / TRANSFER。' };
  }
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, message: '请提供大于 0 的调整金额。' };
  return { ok: true, type, amount };
}

async function resolveTransferSource(
  scope: { periodId: string },
  args: Record<string, unknown>
): Promise<{ source?: BudgetRow; error?: string }> {
  const fromDeptKey = str(args, 'fromDeptId') || str(args, 'fromDeptName');
  const fromSubjectKey = str(args, 'fromSubjectId') || str(args, 'fromSubjectName');
  const [depts, subjects] = await Promise.all([expenseDataSource.listDepts(), expenseDataSource.listSubjects()]);
  const fromDept = findDept(depts, fromDeptKey);
  const fromSubject = findSubject(subjects, fromSubjectKey);
  if (!fromDept || !fromSubject) return { error: '调剂需要明确的调出部门与调出科目。' };
  const sourceBudgets = await expenseDataSource.listBudgets({
    periodId: scope.periodId,
    deptId: fromDept.id,
    subjectId: fromSubject.id,
    includeChildren: false
  });
  const source = sourceBudgets.find(item => item.deptId === fromDept.id && item.subjectId === fromSubject.id);
  if (!source) return { error: `调出方预算行不存在：${fromDept.name} · ${fromSubject.name}。` };
  return { source };
}

interface AdjustDraftSectionInput {
  type: AdjustType;
  amount: number;
  reason: string;
  periodName: string;
  target: BudgetRow;
  source?: BudgetRow;
}

function adjustDraftSectionsOf(input: AdjustDraftSectionInput): DraftSection[] {
  const { type, amount, reason, periodName, target, source } = input;
  const sourceLines = source
    ? [
        `调出方当前：${budgetLineText(source)}`,
        `调出方调整后可用 ${formatMoney(source.availableAmount - amount)}，调出金额不得超过调出方可用额度。`
      ]
    : [];
  return [
    {
      heading: '一、调整建议',
      points: [
        `调整类型：${ADJUST_TYPE_LABEL[type] ?? type}；调整金额：${formatMoney(amount)}；期间：${periodName}。`,
        `目标：${target.deptName} · ${target.subjectName}${source ? `；调出方：${source.deptName} · ${source.subjectName}` : ''}。`,
        `调整原因：${reason}。`
      ]
    },
    {
      heading: '二、额度测算（确定性预览）',
      points: [
        `目标预算行当前：${budgetLineText(target)}`,
        `目标预算行${projectedText(target, type, amount)}`,
        ...sourceLines
      ]
    },
    {
      heading: '三、执行与留痕说明',
      points: [
        '发起后将生成写操作审批卡：需人工确认 → 审批 → 幂等执行一次 → 留痕（申请人/审批人/时间/对象 ID/动作/结果）。',
        '确认与审批前不会修改任何预算额度；拒绝或取消不产生业务写入。',
        '调整单生效后写入额度流水并重算可用，来源单据拦截自动解除。'
      ]
    }
  ];
}

export async function draftAdjust(args: Record<string, unknown>): Promise<HandlerOutput> {
  const cap = 'expense.adjust.draft';
  const parsed = adjustDraftInputOf(args);
  if (!parsed.ok) return degraded(cap, parsed.message, R.adjust);
  const { type, amount } = parsed;
  const scope = await resolveScope(args);
  if (scope.error) return degraded(cap, scope.error, R.adjust);
  if (!scope.deptId || !scope.subjectId) return degraded(cap, '调整单需要明确的承担部门与费用科目。', R.adjust);
  const budgets = await expenseDataSource.listBudgets({
    periodId: scope.periodId,
    deptId: scope.deptId,
    subjectId: scope.subjectId,
    includeChildren: false
  });
  const target = budgets.find(item => item.deptId === scope.deptId && item.subjectId === scope.subjectId);
  if (!target) {
    return degraded(
      cap,
      `目标预算行不存在：${scope.deptName ?? ''} · ${scope.subjectName ?? ''}，请先编制预算后再发起调整。`,
      R.adjust
    );
  }
  let source: BudgetRow | undefined;
  if (type === 'TRANSFER') {
    const transfer = await resolveTransferSource(scope, args);
    if (transfer.error) return degraded(cap, transfer.error, R.adjust);
    source = transfer.source;
  }
  const reason = str(args, 'reason') || `自然语言发起${ADJUST_TYPE_LABEL[type]} ${amount} 元`;
  const sections = adjustDraftSectionsOf({ type, amount, reason, periodName: scope.periodName, target, source });
  const sourceRefs: ExpenseObjectRef[] = [
    sourceRefOf('Budget', target.id, `${target.deptName} · ${target.subjectName}`)
  ];
  if (source) sourceRefs.push(sourceRefOf('Budget', source.id, `${source.deptName} · ${source.subjectName}`));
  const draft = makeDraftBlock({
    id: `blk-${cap}-draft`,
    title: `调整单草稿（${ADJUST_TYPE_LABEL[type] ?? type} ${formatMoney(amount)}）`,
    sections,
    sourceRefs,
    fallbackRoute: R.adjust,
    exportable: false
  });
  const next = makeNextActionsBlock({
    id: `blk-${cap}-next`,
    items: [
      { label: '打开预算调整（传统页）', kind: 'ROUTE', route: R.adjust },
      { label: '查看预算调整台账', kind: 'ASK', prompt: '调整台账' }
    ],
    sourceRefs,
    fallbackRoute: R.adjust
  });
  return { blocks: [draft, next], sourceRefs, dataReady: true, notice: '已生成调整单草稿与确定性参数预览。' };
}
