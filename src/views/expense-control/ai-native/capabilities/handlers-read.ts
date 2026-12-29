// 20261229-chenweihua：费控 READ 能力处理器（13 个，只读不落账）。
// 数据统一经 adapter 获取，数值口径统一走 semantic/metrics；空结果返回 dataReady=false + notice。
import type {
  BudgetAdjust,
  BudgetRow,
  ControlRule,
  ExpenseAlert,
  ExpenseUsage,
  PrecheckInput,
  PrecheckResult
} from '@/types/api/expense-control';
import { expenseDataSource, normalizeText } from '../../adapter';
import {
  type AlertListItem,
  type ExpenseBlock,
  type KpiGridItem,
  type NextActionItem,
  type TableColumn,
  type TableRow
} from '../blocks/types';
import {
  EXPENSE_ROUTES,
  controlModeLabel,
  decisionLabel,
  outOfBudgetRequirementLabel,
  ruleScopeLabel
} from '../semantic';
import {
  type ExpenseMetricSnapshot,
  computeExpenseMetrics,
  formatAmount,
  formatMoney,
  formatPercent,
  metricCardsOf,
  round2
} from '../semantic/metrics';
import type { ExpenseObjectRef } from '../semantic/objects';
import { getExpenseCapability } from './registry';
import {
  makeAlertBlock,
  makeKpiBlock,
  makeNextActionsBlock,
  makeNoticeBlock,
  makeTableBlock,
  safeText,
  sourceRefOf
} from './projection';
import { resolveQueryScope } from './scope';

const R = EXPENSE_ROUTES;

export interface HandlerOutput {
  blocks: ExpenseBlock[];
  sourceRefs: ExpenseObjectRef[];
  dataReady: boolean;
  notice?: string;
}

export type CapabilityHandler = (args: Record<string, unknown>) => Promise<HandlerOutput>;

const PERIOD_STATUS: Record<string, string> = { DRAFT: '编制中', ACTIVE: '生效', CLOSED: '已关闭' };
const ADJUST_TYPE: Record<string, string> = { ADD: '追加', CUT: '调减', TRANSFER: '调剂' };
const ADJUST_STATUS: Record<string, string> = {
  DRAFT: '草稿',
  PENDING: '审批中',
  APPROVED: '已生效',
  REJECTED: '已驳回',
  CANCELLED: '已撤回'
};
const BUDGET_STATUS: Record<string, string> = {
  DRAFT: '草稿',
  SUBMITTED: '已提交',
  ACTIVE: '生效',
  NO_BUDGET: '无预算行'
};
const USAGE_STATUS: Record<string, string> = { OCCUPIED: '占用中', CONSUMED: '已核销', RELEASED: '已释放' };
const BIZ_TYPE: Record<string, string> = {
  EXPENSE_APPLY: '费用申请',
  REIMBURSE: '报销',
  PAYMENT: '费用付款',
  OTHER: '其他'
};
const SOURCE_TYPE: Record<string, string> = { WORKFLOW: '流程实例', MODULE: '业务模块' };
const SCOPE_LABEL: Record<string, string> = { IN_BUDGET: '预算内', OUT_OF_BUDGET: '预算外' };

function str(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  return typeof value === 'string' ? value.trim() : '';
}

function labelOf(map: Record<string, string>, key: string | undefined | null): string {
  return key ? (map[key] ?? key) : '—';
}

function degraded(capabilityId: string, message: string, fallbackRoute: string): HandlerOutput {
  return {
    blocks: [
      makeNoticeBlock({
        id: `blk-${capabilityId}-notice`,
        text: message,
        level: 'warn',
        dataReady: false,
        fallbackRoute
      })
    ],
    sourceRefs: [],
    dataReady: false,
    notice: message
  };
}

function kpiToneOf(tone: string): KpiGridItem['tone'] {
  if (tone === 'warning') return 'warn';
  if (tone === 'danger') return 'danger';
  if (tone === 'success') return 'success';
  return 'default';
}

function kpiItemsOf(snapshot: ExpenseMetricSnapshot): KpiGridItem[] {
  return metricCardsOf(snapshot).map(card => ({
    key: card.key,
    label: card.label,
    value: card.display,
    tone: kpiToneOf(card.tone),
    notice: card.notice,
    route: card.route
  }));
}

function nextBlock(capabilityId: string, items: NextActionItem[], fallbackRoute: string): ExpenseBlock {
  return makeNextActionsBlock({
    id: `blk-${capabilityId}-next`,
    items,
    sourceRefs: [],
    fallbackRoute
  });
}

function ledgerNextActions(): NextActionItem[] {
  return [
    { label: '分析超预算与预警', kind: 'ASK', prompt: '哪些部门预算快超了？给整改建议' },
    { label: '生成预算执行报告草稿', kind: 'ASK', prompt: '预算执行报告草稿' },
    { label: '查看预算调整台账', kind: 'ASK', prompt: '调整台账' },
    { label: '打开预算执行一览表（传统页）', kind: 'ROUTE', route: R.ledger }
  ];
}

async function readSubjects(args: Record<string, unknown>): Promise<HandlerOutput> {
  const cap = 'expense.subject.read';
  const keyword = normalizeText(str(args, 'keyword'));
  const includeDisabled = args.includeDisabled === true;
  const all = await expenseDataSource.listSubjects();
  const parentName = new Map(all.map(item => [item.id, item.name]));
  const rows = all.filter(
    item =>
      (includeDisabled || item.enabled) &&
      (!keyword || normalizeText(item.name).includes(keyword) || normalizeText(item.code).includes(keyword))
  );
  const tableRows: TableRow[] = rows.map(item => ({
    code: item.code,
    name: item.name,
    parent: item.parentId ? (parentName.get(item.parentId) ?? item.parentId) : '—',
    controlBudget: item.controlBudget ? '是' : '否',
    mode: controlModeLabel(item.defaultControlMode),
    enabled: item.enabled ? '启用' : '停用',
    sort: item.sort
  }));
  const sourceRefs = rows.slice(0, 8).map(item => sourceRefOf('ExpenseSubject', item.id, `${item.code} ${item.name}`));
  const columns: TableColumn[] = [
    { key: 'code', label: '科目编码' },
    { key: 'name', label: '科目名称' },
    { key: 'parent', label: '上级科目' },
    { key: 'controlBudget', label: '控预算' },
    { key: 'mode', label: '默认控制方式' },
    { key: 'enabled', label: '状态' },
    { key: 'sort', label: '排序', align: 'right' }
  ];
  const table = makeTableBlock({
    id: `blk-${cap}-table`,
    title: `费用科目（${rows.length} 条）`,
    columns,
    rows: tableRows,
    sourceRefs,
    fallbackRoute: R.subject,
    emptyText: '未找到匹配的费用科目。'
  });
  const next = nextBlock(
    cap,
    [
      { label: '查看控制规则', kind: 'ASK', prompt: '控制规则' },
      { label: '打开费用科目维护（传统页）', kind: 'ROUTE', route: R.subject }
    ],
    R.subject
  );
  return { blocks: [table, next], sourceRefs, dataReady: rows.length > 0, notice: table.notice };
}

async function readPeriods(args: Record<string, unknown>): Promise<HandlerOutput> {
  const cap = 'expense.period.read';
  const year = typeof args.year === 'number' ? args.year : undefined;
  const all = await expenseDataSource.listPeriods();
  const rows = all.filter(item => year === undefined || item.year === year);
  const tableRows: TableRow[] = rows.map(item => ({
    year: item.year,
    name: item.name,
    startDate: item.startDate,
    endDate: item.endDate,
    status: labelOf(PERIOD_STATUS, item.status),
    remark: item.remark ?? '—'
  }));
  const sourceRefs = rows.slice(0, 8).map(item => sourceRefOf('BudgetPeriod', item.id, item.name));
  const table = makeTableBlock({
    id: `blk-${cap}-table`,
    title: `预算期间（${rows.length} 个）`,
    columns: [
      { key: 'year', label: '年度', align: 'right' },
      { key: 'name', label: '期间名称' },
      { key: 'startDate', label: '开始日期' },
      { key: 'endDate', label: '结束日期' },
      { key: 'status', label: '状态' },
      { key: 'remark', label: '备注' }
    ],
    rows: tableRows,
    sourceRefs,
    fallbackRoute: R.period,
    emptyText: '未找到预算期间。'
  });
  const next = nextBlock(
    cap,
    [
      { label: '查看预算行', kind: 'ASK', prompt: '预算行' },
      { label: '打开预算期间维护（传统页）', kind: 'ROUTE', route: R.period }
    ],
    R.period
  );
  return { blocks: [table, next], sourceRefs, dataReady: rows.length > 0, notice: table.notice };
}

function budgetRowToTable(row: BudgetRow): TableRow {
  return {
    period: row.periodName,
    dept: row.deptName,
    subject: row.subjectName,
    budgetAmount: formatAmount(row.budgetAmount),
    adjustAmount: formatAmount(row.adjustAmount),
    totalAmount: formatAmount(row.totalAmount),
    committedAmount: formatAmount(row.committedAmount),
    usedAmount: formatAmount(row.usedAmount),
    availableAmount: formatAmount(row.availableAmount),
    executionRate: formatPercent(row.executionRate),
    overAmount: formatAmount(row.overAmount),
    status: labelOf(BUDGET_STATUS, row.status)
  };
}

const BUDGET_COLUMNS: TableColumn[] = [
  { key: 'period', label: '期间' },
  { key: 'dept', label: '承担部门' },
  { key: 'subject', label: '费用科目' },
  { key: 'budgetAmount', label: '预算额', align: 'right' },
  { key: 'adjustAmount', label: '调整额', align: 'right' },
  { key: 'totalAmount', label: '总额度', align: 'right' },
  { key: 'committedAmount', label: '占用', align: 'right' },
  { key: 'usedAmount', label: '已用', align: 'right' },
  { key: 'availableAmount', label: '可用', align: 'right' },
  { key: 'executionRate', label: '执行率', align: 'right' },
  { key: 'overAmount', label: '超预算', align: 'right' },
  { key: 'status', label: '状态' }
];

async function readBudgets(args: Record<string, unknown>): Promise<HandlerOutput> {
  const cap = 'expense.budget.read';
  const scope = await resolveQueryScope(args);
  if (scope.error) return degraded(cap, scope.error, R.budget);
  const rows = await expenseDataSource.listBudgets({
    periodId: scope.periodId,
    deptId: scope.deptId,
    subjectId: scope.subjectId,
    keyword: str(args, 'keyword') || undefined,
    activeOnly: args.activeOnly === true ? true : undefined
  });
  const snapshot = computeExpenseMetrics({
    budgets: rows.map(row => ({
      budgetAmount: row.budgetAmount,
      adjustAmount: row.adjustAmount,
      committedAmount: row.committedAmount,
      usedAmount: row.usedAmount
    }))
  });
  const sourceRefs = rows.slice(0, 8).map(row => sourceRefOf('Budget', row.id, `${row.deptName} · ${row.subjectName}`));
  const kpi = makeKpiBlock({
    id: `blk-${cap}-kpi`,
    title: '额度概览',
    items: kpiItemsOf(snapshot),
    sourceRefs,
    fallbackRoute: R.budget,
    notice: snapshot.executionNotice
  });
  const table = makeTableBlock({
    id: `blk-${cap}-table`,
    title: `预算行（${rows.length} 条）`,
    columns: BUDGET_COLUMNS,
    rows: rows.map(budgetRowToTable),
    sourceRefs,
    fallbackRoute: R.budget,
    emptyText: '当前筛选条件下没有预算行。'
  });
  const next = nextBlock(
    cap,
    [
      { label: '查看预算执行一览表', kind: 'ASK', prompt: '预算执行一览表' },
      { label: '发起预算调整', kind: 'ASK', prompt: '给销售部差旅费追加 5000 元预算' },
      { label: '打开预算编制（传统页）', kind: 'ROUTE', route: R.budget }
    ],
    R.budget
  );
  return {
    blocks: [kpi, table, next],
    sourceRefs,
    dataReady: rows.length > 0,
    notice: rows.length ? table.notice : '当前筛选条件下没有预算行。'
  };
}

async function readBudgetLedger(args: Record<string, unknown>): Promise<HandlerOutput> {
  const cap = 'expense.budget.ledger';
  const scope = await resolveQueryScope(args);
  if (scope.error) return degraded(cap, scope.error, R.ledger);
  const budgetScope = str(args, 'budgetScope');
  const result = await expenseDataSource.getExecutionOverview({
    periodId: scope.periodId,
    deptId: scope.deptId,
    subjectId: scope.subjectId,
    includeChildren: true,
    budgetScope: budgetScope === 'IN_BUDGET' || budgetScope === 'OUT_OF_BUDGET' ? budgetScope : 'ALL'
  });
  const rows = result.rows;
  const snapshot = computeExpenseMetrics({
    budgets: rows.map(row => ({
      budgetAmount: row.budgetAmount,
      adjustAmount: row.adjustAmount,
      committedAmount: row.committedAmount,
      usedAmount: row.usedAmount,
      outOfBudgetAmount: row.outOfBudgetAmount
    }))
  });
  const sourceRefs = rows
    .slice(0, 8)
    .map(row => sourceRefOf('Budget', `${row.deptId}-${row.subjectId}`, `${row.deptName} · ${row.subjectName}`));
  const kpi = makeKpiBlock({
    id: `blk-${cap}-kpi`,
    title: `${result.periodName} 预算执行 KPI`,
    items: kpiItemsOf(snapshot),
    sourceRefs,
    fallbackRoute: R.ledger,
    notice: snapshot.executionNotice
  });
  const table = makeTableBlock({
    id: `blk-${cap}-table`,
    title: `预算执行一览表（${rows.length} 行）`,
    columns: BUDGET_COLUMNS,
    rows: rows.map(row => ({
      period: row.periodName,
      dept: row.deptName,
      subject: row.subjectName,
      budgetAmount: formatAmount(row.budgetAmount),
      adjustAmount: formatAmount(row.adjustAmount),
      totalAmount: formatAmount(row.totalAmount),
      committedAmount: formatAmount(row.committedAmount),
      usedAmount: formatAmount(row.usedAmount),
      availableAmount: formatAmount(row.availableAmount),
      executionRate: formatPercent(row.executionRate),
      overAmount: formatAmount(row.overAmount),
      status: labelOf(BUDGET_STATUS, row.status)
    })),
    sourceRefs,
    fallbackRoute: R.ledger,
    emptyText: '当前筛选条件下没有执行数据。'
  });
  const next = nextBlock(cap, ledgerNextActions(), R.ledger);
  return {
    blocks: [kpi, table, next],
    sourceRefs,
    dataReady: rows.length > 0,
    notice: rows.length ? undefined : '当前筛选条件下没有执行数据，可前往预算执行一览表切换筛选条件。'
  };
}

async function readBudgetSummary(args: Record<string, unknown>): Promise<HandlerOutput> {
  const cap = 'expense.budget.report.summary';
  const scope = await resolveQueryScope(args);
  if (scope.error) return degraded(cap, scope.error, R.report);
  const { periodId, deptId, subjectId } = scope;
  const result = await expenseDataSource.getBudgetSummary({ periodId, deptId, subjectId });
  const monthCols: TableColumn[] = Array.from({ length: 12 }, (_, index) => ({
    key: `m${index + 1}`,
    label: `${index + 1}月`,
    align: 'right' as const
  }));
  const columns: TableColumn[] = [
    { key: 'dept', label: '承担部门' },
    { key: 'subject', label: '费用科目' },
    ...monthCols,
    { key: 'annualTotal', label: '年度合计', align: 'right' },
    { key: 'adjustAmount', label: '调整额', align: 'right' },
    { key: 'totalAmount', label: '总额度', align: 'right' },
    { key: 'status', label: '状态' }
  ];
  const rows: TableRow[] = result.rows.map(row => {
    const record: TableRow = {
      dept: row.deptName,
      subject: row.subjectName,
      annualTotal: formatAmount(row.annualTotal),
      adjustAmount: formatAmount(row.adjustAmount),
      totalAmount: formatAmount(row.totalAmount),
      status: labelOf(BUDGET_STATUS, row.status)
    };
    row.months.forEach((value, index) => {
      record[`m${index + 1}`] = formatAmount(value);
    });
    return record;
  });
  const sourceRefs = result.rows
    .slice(0, 8)
    .map(row => sourceRefOf('Budget', `${row.deptId}-${row.subjectId}`, `${row.deptName} · ${row.subjectName}`));
  const table = makeTableBlock({
    id: `blk-${cap}-table`,
    title: `${result.periodName} 预算编制汇总表（${rows.length} 行）`,
    columns,
    rows,
    sourceRefs,
    fallbackRoute: R.report,
    emptyText: '当前期间尚未编制预算。'
  });
  const next = nextBlock(
    cap,
    [
      { label: '导出与打印报表（传统页）', kind: 'ROUTE', route: R.report },
      { label: '查看预算执行一览表', kind: 'ASK', prompt: '预算执行一览表' }
    ],
    R.report
  );
  return { blocks: [table, next], sourceRefs, dataReady: rows.length > 0, notice: table.notice };
}

function adjustToTable(row: BudgetAdjust): TableRow {
  const from = row.fromDeptId
    ? `${row.fromDeptName ?? row.fromDeptId} · ${row.fromSubjectName ?? row.fromSubjectId ?? ''}`
    : '—';
  return {
    code: row.code,
    type: labelOf(ADJUST_TYPE, row.type),
    period: row.periodName,
    dept: row.deptName,
    subject: row.subjectName,
    from,
    amount: formatAmount(row.amount),
    reason: row.reason,
    applicant: row.applicant,
    applyDate: row.applyDate,
    status: labelOf(ADJUST_STATUS, row.status),
    sourceBizNo: row.sourceBizNo ?? '—'
  };
}

const ADJUST_COLUMNS: TableColumn[] = [
  { key: 'code', label: '调整单号' },
  { key: 'type', label: '类型' },
  { key: 'period', label: '期间' },
  { key: 'dept', label: '目标部门' },
  { key: 'subject', label: '目标科目' },
  { key: 'from', label: '转出方' },
  { key: 'amount', label: '金额', align: 'right' },
  { key: 'reason', label: '原因' },
  { key: 'applicant', label: '申请人' },
  { key: 'applyDate', label: '申请日期' },
  { key: 'status', label: '状态' }
];

async function readAdjustList(args: Record<string, unknown>): Promise<HandlerOutput> {
  const cap = 'expense.adjust.list';
  const scope = await resolveQueryScope(args);
  if (scope.error) return degraded(cap, scope.error, R.adjust);
  const type = str(args, 'type');
  const status = str(args, 'status');
  const rows = await expenseDataSource.listAdjusts({
    periodId: scope.periodId,
    deptId: scope.deptId,
    subjectId: scope.subjectId,
    type: type === 'ADD' || type === 'CUT' || type === 'TRANSFER' ? type : undefined,
    status:
      status && ['DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'].includes(status)
        ? (status as BudgetAdjust['status'])
        : undefined,
    keyword: str(args, 'keyword') || undefined
  });
  const sourceRefs = rows
    .slice(0, 8)
    .map(row => sourceRefOf('BudgetAdjust', row.id, `${row.code} ${row.deptName}·${row.subjectName}`));
  const table = makeTableBlock({
    id: `blk-${cap}-table`,
    title: `预算调整单（${rows.length} 单）`,
    columns: ADJUST_COLUMNS,
    rows: rows.map(adjustToTable),
    sourceRefs,
    fallbackRoute: R.adjust,
    emptyText: '当前筛选条件下没有预算调整单。'
  });
  const next = nextBlock(
    cap,
    [
      { label: '查看预算执行一览表', kind: 'ASK', prompt: '预算执行一览表' },
      { label: '打开预算调整（传统页）', kind: 'ROUTE', route: R.adjust }
    ],
    R.adjust
  );
  return { blocks: [table, next], sourceRefs, dataReady: rows.length > 0, notice: table.notice };
}

async function readAdjustLedger(args: Record<string, unknown>): Promise<HandlerOutput> {
  const cap = 'expense.adjust.ledger';
  const scope = await resolveQueryScope(args);
  if (scope.error) return degraded(cap, scope.error, R.report);
  const type = str(args, 'type');
  const status = str(args, 'status');
  const rows = await expenseDataSource.listAdjusts({
    periodId: scope.periodId,
    deptId: scope.deptId,
    subjectId: scope.subjectId,
    type: type === 'ADD' || type === 'CUT' || type === 'TRANSFER' ? type : undefined,
    status:
      status && ['DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'].includes(status)
        ? (status as BudgetAdjust['status'])
        : undefined
  });
  const sourceRefs = rows
    .slice(0, 8)
    .map(row => sourceRefOf('BudgetAdjust', row.id, `${row.code} ${row.deptName}·${row.subjectName}`));
  const table = makeTableBlock({
    id: `blk-${cap}-table`,
    title: `预算调整台账（${rows.length} 单）`,
    columns: [...ADJUST_COLUMNS, { key: 'sourceBizNo', label: '来源单据' }],
    rows: rows.map(adjustToTable),
    sourceRefs,
    fallbackRoute: R.report,
    emptyText: '当前筛选条件下没有调整台账记录。'
  });
  const next = nextBlock(
    cap,
    [
      { label: '查看调整单列表', kind: 'ASK', prompt: '调整单列表' },
      { label: '打开报表中心（传统页）', kind: 'ROUTE', route: R.report }
    ],
    R.report
  );
  return { blocks: [table, next], sourceRefs, dataReady: rows.length > 0, notice: table.notice };
}

function usageToTable(row: ExpenseUsage): TableRow {
  return {
    code: row.code,
    source: labelOf(SOURCE_TYPE, row.sourceType),
    flowInstanceId: row.flowInstanceId ?? '—',
    bizNo: row.bizNo ?? '—',
    bizType: labelOf(BIZ_TYPE, row.bizType),
    applicant: row.applicant,
    dept: row.deptName,
    subject: row.subjectName,
    amount: formatAmount(row.amount),
    budgetScope: labelOf(SCOPE_LABEL, row.budgetScope),
    status: labelOf(USAGE_STATUS, row.status),
    occurDate: row.occurDate,
    overBudget: row.overBudget ? `超预算 ${formatAmount(row.overAmount)}` : '否'
  };
}

const USAGE_COLUMNS: TableColumn[] = [
  { key: 'code', label: '使用单号' },
  { key: 'source', label: '来源' },
  { key: 'flowInstanceId', label: '流程实例' },
  { key: 'bizNo', label: '业务单号' },
  { key: 'bizType', label: '使用类型' },
  { key: 'applicant', label: '申请人' },
  { key: 'dept', label: '承担部门' },
  { key: 'subject', label: '费用科目' },
  { key: 'amount', label: '金额', align: 'right' },
  { key: 'budgetScope', label: '预算属性' },
  { key: 'status', label: '状态' },
  { key: 'occurDate', label: '发生日期' },
  { key: 'overBudget', label: '超预算标记' }
];

function usageKpiItems(rows: ExpenseUsage[]): KpiGridItem[] {
  const active = rows.filter(row => row.status !== 'RELEASED');
  const total = round2(active.reduce((sum, row) => sum + row.amount, 0));
  const outAmount = round2(
    active.filter(row => row.budgetScope === 'OUT_OF_BUDGET').reduce((sum, row) => sum + row.amount, 0)
  );
  const overAmount = round2(active.reduce((sum, row) => sum + row.overAmount, 0));
  return [
    { key: 'usage.count', label: '使用单数', value: `${rows.length} 单`, tone: 'default' },
    { key: 'usage.total', label: '有效金额合计', value: formatMoney(total), tone: 'default' },
    {
      key: 'usage.out_of_budget',
      label: '预算外金额',
      value: formatMoney(outAmount),
      tone: outAmount > 0 ? 'warn' : 'default'
    },
    {
      key: 'usage.over_amount',
      label: '超预算金额',
      value: formatMoney(overAmount),
      tone: overAmount > 0 ? 'danger' : 'default'
    }
  ];
}

async function readUsages(args: Record<string, unknown>): Promise<HandlerOutput> {
  const cap = 'expense.usage.list';
  const scope = await resolveQueryScope(args);
  if (scope.error) return degraded(cap, scope.error, R.usage);
  const budgetScope = str(args, 'budgetScope');
  const status = str(args, 'status');
  const sourceType = str(args, 'sourceType');
  const rows = await expenseDataSource.listUsages({
    periodId: scope.periodId,
    deptId: scope.deptId,
    subjectId: scope.subjectId,
    keyword: str(args, 'keyword') || undefined,
    budgetScope: budgetScope === 'IN_BUDGET' || budgetScope === 'OUT_OF_BUDGET' ? budgetScope : undefined,
    status:
      status && ['OCCUPIED', 'CONSUMED', 'RELEASED'].includes(status) ? (status as ExpenseUsage['status']) : undefined,
    sourceType: sourceType === 'WORKFLOW' || sourceType === 'MODULE' ? sourceType : undefined
  });
  const sourceRefs = rows.slice(0, 8).map(row => sourceRefOf('ExpenseUsage', row.id, `${row.code} ${row.title}`));
  const kpi = makeKpiBlock({
    id: `blk-${cap}-kpi`,
    title: '使用台账概览',
    items: usageKpiItems(rows),
    sourceRefs,
    fallbackRoute: R.usage,
    dataReady: rows.length > 0,
    notice: rows.length ? undefined : '未匹配到费用使用记录。'
  });
  const table = makeTableBlock({
    id: `blk-${cap}-table`,
    title: `费用使用台账（${rows.length} 条）`,
    columns: USAGE_COLUMNS,
    rows: rows.map(usageToTable),
    sourceRefs,
    fallbackRoute: R.usage,
    emptyText: '未匹配到费用使用记录。'
  });
  const next = nextBlock(
    cap,
    [
      { label: '超预算与预算外清单', kind: 'ASK', prompt: '超预算与预算外费用清单' },
      { label: '打开费用使用台账（传统页）', kind: 'ROUTE', route: R.usage }
    ],
    R.usage
  );
  return { blocks: [kpi, table, next], sourceRefs, dataReady: rows.length > 0, notice: table.notice };
}

async function readUsageDetail(args: Record<string, unknown>): Promise<HandlerOutput> {
  const cap = 'expense.usage.detail';
  const id = str(args, 'id');
  if (!id) return degraded(cap, '请提供使用单 ID 或单号。', R.usage);
  const usage = await expenseDataSource.getUsageDetail(id);
  if (!usage) return degraded(cap, `未找到费用使用单：${id}`, R.usage);
  const sourceRefs = [sourceRefOf('ExpenseUsage', usage.id, `${usage.code} ${usage.title}`)];
  const kpi = makeKpiBlock({
    id: `blk-${cap}-kpi`,
    title: `使用单 ${usage.code}`,
    items: [
      { key: 'amount', label: '金额', value: formatMoney(usage.amount), tone: 'default' },
      { key: 'status', label: '状态', value: labelOf(USAGE_STATUS, usage.status), tone: 'default' },
      {
        key: 'scope',
        label: '预算属性',
        value: labelOf(SCOPE_LABEL, usage.budgetScope),
        tone: usage.budgetScope === 'OUT_OF_BUDGET' ? 'warn' : 'default'
      },
      {
        key: 'over',
        label: '超预算金额',
        value: formatAmount(usage.overAmount),
        tone: usage.overBudget ? 'danger' : 'default'
      },
      { key: 'dept', label: '承担部门', value: usage.deptName, tone: 'default' },
      { key: 'subject', label: '费用科目', value: usage.subjectName, tone: 'default' }
    ],
    sourceRefs,
    fallbackRoute: R.usage
  });
  const itemRows: TableRow[] = usage.items.map(item => ({
    lineNo: item.lineNo,
    subject: item.subjectName,
    dept: item.deptName,
    amount: formatAmount(item.amount),
    budgetScope: labelOf(SCOPE_LABEL, item.budgetScope),
    status: labelOf(USAGE_STATUS, item.status),
    over: item.overBudget ? formatAmount(item.overAmount) : '—',
    reason: item.reason ?? '—'
  }));
  const table = makeTableBlock({
    id: `blk-${cap}-items`,
    title: `明细行（${usage.items.length} 行）`,
    columns: [
      { key: 'lineNo', label: '行号', align: 'right' },
      { key: 'subject', label: '费用科目' },
      { key: 'dept', label: '承担部门' },
      { key: 'amount', label: '金额', align: 'right' },
      { key: 'budgetScope', label: '预算属性' },
      { key: 'status', label: '状态' },
      { key: 'over', label: '超预算', align: 'right' },
      { key: 'reason', label: '原因说明' }
    ],
    rows: itemRows,
    sourceRefs,
    fallbackRoute: R.usage,
    emptyText: '该使用单暂无明细行。'
  });
  const next = nextBlock(
    cap,
    [
      { label: '查看费用使用台账', kind: 'ASK', prompt: '费用使用台账' },
      { label: '打开费用使用台账（传统页）', kind: 'ROUTE', route: R.usage }
    ],
    R.usage
  );
  return {
    blocks: [kpi, table, next],
    sourceRefs,
    dataReady: true,
    notice: usage.overBudget ? `该使用单标记超预算 ${formatAmount(usage.overAmount)}。` : undefined
  };
}

async function readOverList(args: Record<string, unknown>): Promise<HandlerOutput> {
  const cap = 'expense.usage.overList';
  const scope = await resolveQueryScope(args);
  if (scope.error) return degraded(cap, scope.error, R.report);
  const budgetScope = str(args, 'budgetScope');
  const rows = await expenseDataSource.listOverAndOutBudget({
    periodId: scope.periodId,
    deptId: scope.deptId,
    subjectId: scope.subjectId,
    budgetScope: budgetScope === 'IN_BUDGET' || budgetScope === 'OUT_OF_BUDGET' ? budgetScope : undefined
  });
  const sourceRefs = rows
    .slice(0, 8)
    .map(row => sourceRefOf('ExpenseUsage', row.usageId, `${row.usageCode} ${row.usageTitle}`));
  const table = makeTableBlock({
    id: `blk-${cap}-table`,
    title: `超预算与预算外费用清单（${rows.length} 条）`,
    columns: [
      { key: 'kind', label: '标记' },
      { key: 'usageCode', label: '使用单号' },
      { key: 'title', label: '事由' },
      { key: 'dept', label: '承担部门' },
      { key: 'subject', label: '费用科目' },
      { key: 'amount', label: '金额', align: 'right' },
      { key: 'overAmount', label: '超额金额', align: 'right' },
      { key: 'reason', label: '原因' },
      { key: 'controlMode', label: '控制模式' },
      { key: 'handling', label: '处理方式' },
      { key: 'occurDate', label: '发生日期' },
      { key: 'status', label: '状态' }
    ],
    rows: rows.map(row => ({
      kind: row.kind === 'OVER' ? '超预算' : '预算外',
      usageCode: row.usageCode,
      title: row.usageTitle,
      dept: row.deptName,
      subject: row.subjectName,
      amount: formatAmount(row.amount),
      overAmount: formatAmount(row.overAmount),
      reason: row.reason || '—',
      controlMode: controlModeLabel(row.controlMode),
      handling: row.handling,
      occurDate: row.occurDate,
      status: labelOf(USAGE_STATUS, row.status)
    })),
    sourceRefs,
    fallbackRoute: R.report,
    emptyText: '当前期间没有超预算或预算外费用。'
  });
  const next = nextBlock(
    cap,
    [
      { label: '查看费用使用台账', kind: 'ASK', prompt: '费用使用台账' },
      { label: '打开报表中心（传统页）', kind: 'ROUTE', route: R.report }
    ],
    R.report
  );
  return { blocks: [table, next], sourceRefs, dataReady: rows.length > 0, notice: table.notice };
}

async function readRules(): Promise<HandlerOutput> {
  const cap = 'expense.rule.read';
  const rules: ControlRule[] = await expenseDataSource.listRules();
  const sourceRefs = rules
    .slice(0, 8)
    .map(rule => sourceRefOf('ControlRule', rule.id, `${ruleScopeLabel(rule)} ${controlModeLabel(rule.mode)}`));
  const table = makeTableBlock({
    id: `blk-${cap}-table`,
    title: `控制规则（${rules.length} 条）`,
    columns: [
      { key: 'scope', label: '适用范围' },
      { key: 'mode', label: '控制模式' },
      { key: 'warn', label: '预警阈值', align: 'right' },
      { key: 'over', label: '超限阈值', align: 'right' },
      { key: 'allowOut', label: '允许预算外' },
      { key: 'outReq', label: '预算外要求' },
      { key: 'enabled', label: '状态' },
      { key: 'updatedAt', label: '更新时间' }
    ],
    rows: rules.map(rule => ({
      scope: ruleScopeLabel(rule),
      mode: controlModeLabel(rule.mode),
      warn: `${rule.warnThreshold}%`,
      over: `${rule.overThreshold}%`,
      allowOut: rule.allowOutOfBudget ? '是' : '否',
      outReq: outOfBudgetRequirementLabel(rule.outOfBudgetRequirement),
      enabled: rule.enabled ? '启用' : '停用',
      updatedAt: rule.updatedAt
    })),
    sourceRefs,
    fallbackRoute: R.rule,
    emptyText: '尚未配置控制规则。'
  });
  const next = nextBlock(
    cap,
    [
      { label: '查看预警清单', kind: 'ASK', prompt: '预警清单' },
      { label: '打开控制规则（传统页）', kind: 'ROUTE', route: R.rule }
    ],
    R.rule
  );
  return { blocks: [table, next], sourceRefs, dataReady: rules.length > 0, notice: table.notice };
}

function alertToItem(alert: ExpenseAlert): AlertListItem {
  return {
    id: alert.id,
    level: alert.level === 'OVER' ? 'OVER' : 'WARN',
    title: `${alert.deptName} · ${alert.subjectName}`,
    detail: `执行率 ${formatPercent(alert.executionRate)}（阈值 ${alert.threshold}%），控制模式 ${controlModeLabel(alert.controlMode)}，${alert.status === 'ACKED' ? '已确认处理' : '待处理'}`,
    status: alert.status,
    route: R.report,
    sourceRef: sourceRefOf('ExpenseAlert', alert.id, `${alert.deptName}·${alert.subjectName} 预警`)
  };
}

async function readAlerts(args: Record<string, unknown>): Promise<HandlerOutput> {
  const cap = 'expense.alert.list';
  const scope = await resolveQueryScope(args);
  if (scope.error) return degraded(cap, scope.error, R.report);
  const level = str(args, 'level');
  const status = str(args, 'status');
  const alerts = await expenseDataSource.listAlerts({
    periodId: scope.periodId,
    deptId: scope.deptId,
    level: level === 'WARN' || level === 'OVER' ? level : undefined,
    status: status === 'PENDING' || status === 'ACKED' ? status : undefined
  });
  const items = alerts.map(alertToItem);
  const sourceRefs = items.map(item => item.sourceRef as ExpenseObjectRef).slice(0, 8);
  const alertBlock = makeAlertBlock({
    id: `blk-${cap}-alerts`,
    title: `预算预警（${items.length} 条）`,
    items,
    sourceRefs,
    fallbackRoute: R.report
  });
  const next = nextBlock(
    cap,
    [
      { label: '分析超预算与整改建议', kind: 'ASK', prompt: '哪些部门预算快超了？给整改建议' },
      { label: '打开报表中心（传统页）', kind: 'ROUTE', route: R.report }
    ],
    R.report
  );
  return { blocks: [alertBlock, next], sourceRefs, dataReady: items.length > 0, notice: alertBlock.notice };
}

function precheckInputOf(args: Record<string, unknown>): { input?: PrecheckInput; amount?: number; error?: string } {
  const deptKey = str(args, 'deptId') || str(args, 'deptName');
  const subjectKey = str(args, 'subjectId') || str(args, 'subjectName');
  const amount = typeof args.amount === 'number' ? args.amount : Number(args.amount);
  if (!deptKey || !subjectKey || !Number.isFinite(amount) || amount <= 0) {
    return { error: '预算试算需要提供部门、费用科目与大于 0 的金额。' };
  }
  const budgetScope = str(args, 'budgetScope') === 'OUT_OF_BUDGET' ? 'OUT_OF_BUDGET' : 'IN_BUDGET';
  return {
    amount,
    input: {
      periodId: str(args, 'periodId') || undefined,
      deptId: str(args, 'deptId') || undefined,
      deptName: str(args, 'deptName') || undefined,
      subjectId: str(args, 'subjectId') || undefined,
      subjectName: str(args, 'subjectName') || undefined,
      amount,
      budgetScope
    }
  };
}

function precheckDecisionTone(decision: PrecheckResult['decision']): KpiGridItem['tone'] {
  if (decision === 'BLOCK') return 'danger';
  if (decision === 'SOFT_PASS') return 'warn';
  return 'success';
}

function precheckNoticeLevel(decision: PrecheckResult['decision']): 'info' | 'warn' | 'error' {
  if (decision === 'BLOCK') return 'error';
  if (decision === 'SOFT_PASS') return 'warn';
  return 'info';
}

function precheckKpiItems(result: PrecheckResult, amount: number): KpiGridItem[] {
  const budget = result.budget;
  return [
    {
      key: 'decision',
      label: '控制判定',
      value: decisionLabel(result.decision),
      tone: precheckDecisionTone(result.decision)
    },
    { key: 'amount', label: '本次金额', value: formatMoney(amount), tone: 'default' },
    {
      key: 'available',
      label: '可用额度',
      value: budget ? formatMoney(budget.availableAmount) : '—',
      tone: budget && budget.availableAmount < 0 ? 'danger' : 'default'
    },
    { key: 'gap', label: '差额', value: formatMoney(result.gap), tone: result.gap > 0 ? 'danger' : 'default' },
    {
      key: 'over',
      label: '超预算金额',
      value: formatMoney(result.overAmount),
      tone: result.overAmount > 0 ? 'warn' : 'default'
    },
    {
      key: 'rule',
      label: '命中规则',
      value: `${result.rule.matchedBy} · ${controlModeLabel(result.rule.mode)}`,
      tone: 'default'
    }
  ];
}

function precheckNextItemsOf(result: PrecheckResult): NextActionItem[] {
  const items: NextActionItem[] = [];
  if (result.canAdjust && result.gap > 0) {
    const budget = result.budget;
    items.push({
      label: `发起调整补足差额 ${formatMoney(result.gap)}`,
      kind: 'ASK',
      prompt: budget ? `给${budget.deptName}${budget.subjectName}追加 ${Math.ceil(result.gap)} 元预算` : '追加预算'
    });
  }
  items.push({ label: '打开费用使用台账（传统页）', kind: 'ROUTE', route: R.usage });
  return items;
}

async function runPrecheck(args: Record<string, unknown>): Promise<HandlerOutput> {
  const cap = 'expense.usage.precheck';
  const parsed = precheckInputOf(args);
  if (!parsed.input || parsed.amount === undefined) return degraded(cap, parsed.error || '试算参数无效。', R.usage);
  const amount = parsed.amount;
  const result = await expenseDataSource.precheck(parsed.input);
  const budget = result.budget;
  const sourceRefs = budget
    ? [sourceRefOf('Budget', budget.budgetId, `${budget.deptName} · ${budget.subjectName}`)]
    : [];
  const kpi = makeKpiBlock({
    id: `blk-${cap}-kpi`,
    title: `预算试算 · ${decisionLabel(result.decision)}`,
    items: precheckKpiItems(result, amount),
    sourceRefs,
    fallbackRoute: R.usage
  });
  const notice = makeNoticeBlock({
    id: `blk-${cap}-notice`,
    text: `${result.message}${result.requireReason ? ' 需填写超预算原因。' : ''}${result.requireApproval ? ' 需审批。' : ''}`,
    level: precheckNoticeLevel(result.decision),
    sourceRefs,
    fallbackRoute: R.usage
  });
  const next = nextBlock(cap, precheckNextItemsOf(result), R.usage);
  return { blocks: [notice, kpi, next], sourceRefs, dataReady: true, notice: result.message };
}

export const READ_HANDLERS: Record<string, CapabilityHandler> = {
  'expense.subject.read': readSubjects,
  'expense.period.read': readPeriods,
  'expense.budget.read': readBudgets,
  'expense.budget.ledger': readBudgetLedger,
  'expense.budget.report.summary': readBudgetSummary,
  'expense.adjust.list': readAdjustList,
  'expense.adjust.ledger': readAdjustLedger,
  'expense.usage.list': readUsages,
  'expense.usage.detail': readUsageDetail,
  'expense.usage.overList': readOverList,
  'expense.rule.read': readRules,
  'expense.alert.list': readAlerts,
  'expense.usage.precheck': runPrecheck
};

/** 供 DRAFT / 分析类能力复用的展示辅助。 */
export function capabilityTitleOf(id: string): string {
  return getExpenseCapability(id)?.title ?? id;
}

export function safeLabel(raw: unknown): string {
  return safeText(raw, 60);
}
