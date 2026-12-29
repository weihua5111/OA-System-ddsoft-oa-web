// 20261229-chenweihua：费控数据源统一接口（Demo 与 Model 两实现共享，页面/AI 能力只依赖本接口）。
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
  ExpenseAlert,
  ExpenseAlertQuery,
  ExpenseSubject,
  ExpenseSubjectSaveParams,
  ExpenseUsage,
  ExpenseUsageQuery,
  OverBudgetRow,
  PrecheckInput,
  PrecheckResult,
  ReportQuery
} from '@/types/api/expense-control';

export interface BudgetSummaryResult {
  periodId: string;
  periodName: string;
  rows: BudgetSummaryRow[];
}

export interface ExpenseDataSource {
  listDepts(): Promise<DeptOption[]>;
  listSubjects(): Promise<ExpenseSubject[]>;
  saveSubject(input: ExpenseSubjectSaveParams): Promise<ExpenseSubject>;
  listPeriods(): Promise<BudgetPeriod[]>;
  savePeriod(input: BudgetPeriodSaveParams): Promise<BudgetPeriod>;
  activatePeriod(id: string): Promise<BudgetPeriod>;
  closePeriod(id: string): Promise<BudgetPeriod>;

  listBudgets(query?: BudgetQuery): Promise<BudgetRow[]>;
  saveBudget(input: BudgetSaveParams): Promise<BudgetRow>;
  submitBudgets(ids: string[]): Promise<BudgetRow[]>;
  approveBudgets(ids: string[], action: 'APPROVE' | 'REJECT'): Promise<BudgetRow[]>;
  listBudgetLogs(budgetId: string): Promise<BudgetLog[]>;

  listAdjusts(query?: BudgetAdjustQuery): Promise<BudgetAdjust[]>;
  saveAdjust(input: BudgetAdjustSaveParams): Promise<BudgetAdjust>;
  submitAdjust(id: string): Promise<BudgetAdjust>;
  approveAdjust(id: string): Promise<BudgetAdjust>;
  rejectAdjust(id: string, remark?: string): Promise<BudgetAdjust>;
  cancelAdjust(id: string): Promise<BudgetAdjust>;

  listUsages(query?: ExpenseUsageQuery): Promise<ExpenseUsage[]>;
  getUsageDetail(id: string): Promise<ExpenseUsage | null>;
  listOverAndOutBudget(query?: ExecutionOverviewQuery): Promise<OverBudgetRow[]>;
  listBlockedRequests(periodId?: string): Promise<BlockedRequest[]>;

  listRules(): Promise<ControlRule[]>;
  saveRule(input: ControlRuleSaveParams): Promise<ControlRule>;
  listAlerts(query?: ExpenseAlertQuery): Promise<ExpenseAlert[]>;
  ackAlert(id: string): Promise<ExpenseAlert>;
  precheck(input: PrecheckInput): Promise<PrecheckResult>;

  getExecutionOverview(query?: ExecutionOverviewQuery): Promise<ExecutionOverviewResult>;
  getBudgetSummary(query?: ReportQuery): Promise<BudgetSummaryResult>;
  getDashboardOverview(query?: DashboardQuery): Promise<DashboardOverview>;
}
