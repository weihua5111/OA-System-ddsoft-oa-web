// 20261229-chenweihua：费控模块 DTO 契约（前端与后端 Action / HTTP 共用字段口径）。
// 约束：字段命名与《20261229-费控模块-功能需求说明书》§4 与跨模块联动接入规范一致；
//      金额统一 number（单位：元，保留两位小数）；期间、部门、科目主键为字符串 ID。

export type ExpenseControlMode = 'NONE' | 'SOFT' | 'RIGID';
export type BudgetScope = 'IN_BUDGET' | 'OUT_OF_BUDGET';
export type BudgetStatus = 'DRAFT' | 'SUBMITTED' | 'ACTIVE';
export type PeriodStatus = 'DRAFT' | 'ACTIVE' | 'CLOSED';
export type AdjustType = 'ADD' | 'CUT' | 'TRANSFER';
export type AdjustStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type RuleScopeType = 'GLOBAL' | 'DEPT' | 'SUBJECT';
export type OutOfBudgetRequirement = 'NONE' | 'REASON' | 'APPROVAL';
export type ExpenseUsageStatus = 'OCCUPIED' | 'CONSUMED' | 'RELEASED';
export type ExpenseBizType = 'EXPENSE_APPLY' | 'REIMBURSE' | 'PAYMENT' | 'OTHER';
export type UsageSourceType = 'WORKFLOW' | 'MODULE';
export type BudgetLogType = 'COMPILE' | 'ADJUST' | 'COMMIT' | 'CONFIRM' | 'RELEASE';

export interface DeptOption {
  id: string;
  code: string;
  name: string;
  parentId: string | null;
}

export interface ExpenseSubject {
  id: string;
  code: string;
  name: string;
  parentId: string | null;
  enabled: boolean;
  controlBudget: boolean;
  defaultControlMode: ExpenseControlMode;
  sort: number;
  remark?: string;
  updatedAt?: string;
}

export interface ExpenseSubjectSaveParams {
  id?: string;
  code: string;
  name: string;
  parentId: string | null;
  enabled?: boolean;
  controlBudget: boolean;
  defaultControlMode: ExpenseControlMode;
  sort: number;
  remark?: string;
}

export interface BudgetPeriod {
  id: string;
  year: number;
  name: string;
  startDate: string;
  endDate: string;
  status: PeriodStatus;
  remark?: string;
  updatedAt?: string;
}

export interface BudgetPeriodSaveParams {
  id?: string;
  year: number;
  name: string;
  startDate: string;
  endDate: string;
  remark?: string;
}

export interface BudgetRow {
  id: string;
  periodId: string;
  periodName: string;
  deptId: string;
  deptName: string;
  subjectId: string;
  subjectName: string;
  subjectCode?: string;
  budgetAmount: number;
  adjustAmount: number;
  monthly: number[];
  committedAmount: number;
  usedAmount: number;
  totalAmount: number;
  availableAmount: number;
  executionRate: number | null;
  overAmount: number;
  status: BudgetStatus;
  version: number;
  updatedAt?: string;
}

export interface BudgetQuery {
  periodId?: string;
  deptId?: string;
  subjectId?: string;
  keyword?: string;
  includeChildren?: boolean;
  activeOnly?: boolean;
}

export interface BudgetSaveParams {
  id?: string;
  periodId: string;
  deptId: string;
  subjectId: string;
  budgetAmount: number;
  monthly: number[];
  remark?: string;
}

export interface BudgetLog {
  id: string;
  budgetId: string;
  type: BudgetLogType;
  amount: number;
  beforeAvailable: number;
  afterAvailable: number;
  refNo: string;
  remark: string;
  operator: string;
  createdAt: string;
}

export interface BudgetAdjust {
  id: string;
  code: string;
  type: AdjustType;
  periodId: string;
  periodName: string;
  deptId: string;
  deptName: string;
  subjectId: string;
  subjectName: string;
  fromDeptId?: string | null;
  fromDeptName?: string;
  fromSubjectId?: string | null;
  fromSubjectName?: string;
  amount: number;
  reason: string;
  sourceBizNo?: string;
  sourceId?: string;
  applicant: string;
  applyDate: string;
  status: AdjustStatus;
  approver?: string;
  approvedAt?: string;
  remark?: string;
  createdAt?: string;
}

export interface BudgetAdjustSaveParams {
  id?: string;
  type: AdjustType;
  periodId: string;
  deptId: string;
  subjectId: string;
  fromDeptId?: string | null;
  fromSubjectId?: string | null;
  amount: number;
  reason: string;
  sourceBizNo?: string;
  sourceId?: string;
  remark?: string;
}

export interface BudgetAdjustQuery {
  periodId?: string;
  deptId?: string;
  subjectId?: string;
  type?: AdjustType;
  status?: AdjustStatus;
  keyword?: string;
}

export interface ExpenseUsageItem {
  id: string;
  usageId: string;
  lineNo: number;
  subjectId: string;
  subjectName: string;
  deptId: string;
  deptName: string;
  amount: number;
  budgetScope: BudgetScope;
  status: ExpenseUsageStatus;
  overBudget: boolean;
  overAmount: number;
  controlMode: ExpenseControlMode;
  reason?: string;
}

export interface UsageFlow {
  type: 'OCCUPIED' | 'CONSUMED' | 'RELEASED';
  amount: number;
  at: string;
  operator: string;
  remark: string;
}

export interface ExpenseUsage {
  id: string;
  code: string;
  periodId: string;
  bizType: ExpenseBizType;
  sourceType: UsageSourceType;
  flowInstanceId?: string;
  bizNo?: string;
  title: string;
  applicant: string;
  deptId: string;
  deptName: string;
  subjectId: string;
  subjectName: string;
  amount: number;
  budgetScope: BudgetScope;
  status: ExpenseUsageStatus;
  overBudget: boolean;
  overAmount: number;
  controlMode: ExpenseControlMode;
  reason?: string;
  occurDate: string;
  createdAt: string;
  items: ExpenseUsageItem[];
  flows?: UsageFlow[];
}

export interface ExpenseUsageQuery {
  periodId?: string;
  deptId?: string;
  subjectId?: string;
  budgetScope?: BudgetScope;
  status?: ExpenseUsageStatus;
  sourceType?: UsageSourceType;
  bizType?: ExpenseBizType;
  keyword?: string;
  includeChildren?: boolean;
}

export interface ControlRule {
  id: string;
  scopeType: RuleScopeType;
  deptId?: string | null;
  deptName?: string;
  subjectId?: string | null;
  subjectName?: string;
  mode: ExpenseControlMode;
  warnThreshold: number;
  overThreshold: number;
  allowOutOfBudget: boolean;
  outOfBudgetRequirement: OutOfBudgetRequirement;
  enabled: boolean;
  updatedAt: string;
  updatedBy?: string;
}

export interface ControlRuleSaveParams {
  id?: string;
  scopeType: RuleScopeType;
  deptId?: string | null;
  subjectId?: string | null;
  mode: ExpenseControlMode;
  warnThreshold: number;
  overThreshold: number;
  allowOutOfBudget: boolean;
  outOfBudgetRequirement: OutOfBudgetRequirement;
  enabled: boolean;
}

export interface ExpenseAlert {
  id: string;
  budgetId: string;
  periodId: string;
  periodName: string;
  deptId: string;
  deptName: string;
  subjectId: string;
  subjectName: string;
  executionRate: number;
  threshold: number;
  level: 'WARN' | 'OVER';
  status: 'PENDING' | 'ACKED';
  createdAt: string;
  ackedBy?: string;
  ackedAt?: string;
  controlMode?: ExpenseControlMode;
}

export interface ExpenseAlertQuery {
  periodId?: string;
  deptId?: string;
  level?: 'WARN' | 'OVER';
  status?: 'PENDING' | 'ACKED';
}

export interface ExecutionOverviewRow {
  deptId: string;
  deptName: string;
  subjectId: string;
  subjectName: string;
  periodId: string;
  periodName: string;
  budgetAmount: number;
  adjustAmount: number;
  totalAmount: number;
  committedAmount: number;
  usedAmount: number;
  availableAmount: number;
  executionRate: number | null;
  overAmount: number;
  outOfBudgetAmount: number;
  status: BudgetStatus | 'NO_BUDGET';
}

export interface ExecutionOverviewTotals {
  budgetAmount: number;
  adjustAmount: number;
  totalAmount: number;
  committedAmount: number;
  usedAmount: number;
  availableAmount: number;
  executionRate: number | null;
  overAmount: number;
  outOfBudgetAmount: number;
}

export interface ExecutionOverviewResult {
  periodId: string;
  periodName: string;
  rows: ExecutionOverviewRow[];
  totals: ExecutionOverviewTotals;
  generatedAt: string;
}

export interface ExecutionOverviewQuery {
  periodId?: string;
  deptId?: string;
  subjectId?: string;
  includeChildren?: boolean;
  budgetScope?: BudgetScope | 'ALL';
}

export interface BudgetSummaryRow {
  deptId: string;
  deptName: string;
  subjectId: string;
  subjectName: string;
  months: number[];
  annualTotal: number;
  adjustAmount: number;
  totalAmount: number;
  status: BudgetStatus;
}

export interface ReportQuery {
  periodId?: string;
  deptId?: string;
  subjectId?: string;
  includeChildren?: boolean;
}

export interface OverBudgetRow {
  id: string;
  kind: 'OVER' | 'OUT';
  usageId: string;
  usageCode: string;
  usageTitle: string;
  deptId: string;
  deptName: string;
  subjectId: string;
  subjectName: string;
  amount: number;
  overAmount: number;
  reason: string;
  controlMode: ExpenseControlMode;
  handling: string;
  occurDate: string;
  status: ExpenseUsageStatus;
  overBudget: boolean;
  budgetScope: BudgetScope;
}

export interface DashboardQuery {
  periodId?: string;
  deptId?: string;
  subjectId?: string;
}

export interface DashboardSeriesPoint {
  month: number;
  label: string;
  budget: number;
  used: number;
  committed: number;
}

export interface DashboardRankItem {
  id: string;
  label: string;
  value: number;
  amount: number;
}

export interface DashboardRiskItem {
  id: string;
  label: string;
  executionRate: number;
  overAmount: number;
  level: 'WARN' | 'OVER' | 'NORMAL';
  deptId: string;
  subjectId: string;
}

export interface DashboardOverview {
  periodId: string;
  periodName: string;
  metrics: {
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
  };
  monthly: DashboardSeriesPoint[];
  deptRank: DashboardRankItem[];
  subjectShare: Array<{ label: string; value: number }>;
  budgetScopeShare: Array<{ label: string; value: number; key: BudgetScope }>;
  riskTop: DashboardRiskItem[];
  alerts: ExpenseAlert[];
}

export interface BlockedRequest {
  id: string;
  bizNo: string;
  title: string;
  deptId: string;
  deptName: string;
  subjectId: string;
  subjectName: string;
  periodId: string;
  amount: number;
  available: number;
  gap: number;
  occurDate: string;
  controlMode: ExpenseControlMode;
  status: 'BLOCKED' | 'ADJUSTED';
  adjustedBy?: string;
}

export interface PrecheckInput {
  periodId?: string;
  deptId?: string;
  deptName?: string;
  subjectId?: string;
  subjectName?: string;
  amount: number;
  budgetScope?: BudgetScope;
}

export interface PrecheckResult {
  decision: 'PASS' | 'BLOCK' | 'SOFT_PASS' | 'OUT_OF_BUDGET' | 'NO_CONTROL';
  message: string;
  code?: string;
  gap: number;
  overAmount: number;
  canAdjust: boolean;
  requireReason: boolean;
  requireApproval: boolean;
  rule: {
    id: string;
    matchedBy: 'DEPT_SUBJECT' | 'SUBJECT' | 'DEPT' | 'GLOBAL' | 'DEFAULT';
    mode: ExpenseControlMode;
    warnThreshold: number;
    overThreshold: number;
    allowOutOfBudget: boolean;
    outOfBudgetRequirement: OutOfBudgetRequirement;
  };
  budget: {
    budgetId: string;
    deptId: string;
    deptName: string;
    subjectId: string;
    subjectName: string;
    totalAmount: number;
    committedAmount: number;
    usedAmount: number;
    availableAmount: number;
    executionRate: number | null;
  } | null;
}

export interface PageResult<T> {
  rows: T[];
  total: number;
}
