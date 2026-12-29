// 20261229-chenweihua：费控模块真实接口出口（Model 模式使用，统一经 @/service/request，不新建 axios 实例）。
// 约束：路径与后端费控模块契约对齐（/expense-control/*）；后端未就绪时错误原样抛出，
//       由 adapter/model 抛给页面显示错误态，不静默回退演示数据。
import { request } from '@/service/request';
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

type Method = 'get' | 'post' | 'put' | 'delete';

function unwrap<T>(resp: unknown): T {
  const boxed = resp as { data?: unknown } | null | undefined;
  return (boxed && typeof boxed === 'object' && 'data' in boxed ? boxed.data : resp) as T;
}

async function call<T>(method: Method, url: string, payload?: Record<string, unknown>): Promise<T> {
  const resp = await request({
    url,
    method,
    params: method === 'get' ? payload : undefined,
    data: method === 'get' ? undefined : payload
  });
  return unwrap<T>(resp);
}

export const expenseControlApi = {
  // 基础数据
  listDepts: () => call<DeptOption[]>('get', '/expense-control/dept/list'),
  listSubjects: () => call<ExpenseSubject[]>('get', '/expense-control/subject/list'),
  saveSubject: (data: ExpenseSubjectSaveParams) => call<ExpenseSubject>('post', '/expense-control/subject/save', data as unknown as Record<string, unknown>),
  listPeriods: () => call<BudgetPeriod[]>('get', '/expense-control/period/list'),
  savePeriod: (data: BudgetPeriodSaveParams) => call<BudgetPeriod>('post', '/expense-control/period/save', data as unknown as Record<string, unknown>),
  activatePeriod: (id: string) => call<BudgetPeriod>('post', '/expense-control/period/activate', { id }),
  closePeriod: (id: string) => call<BudgetPeriod>('post', '/expense-control/period/close', { id }),

  // 预算
  listBudgets: (query: BudgetQuery) => call<BudgetRow[]>('get', '/expense-control/budget/list', query as unknown as Record<string, unknown>),
  saveBudget: (data: BudgetSaveParams) => call<BudgetRow>('post', '/expense-control/budget/save', data as unknown as Record<string, unknown>),
  submitBudgets: (ids: string[]) => call<BudgetRow[]>('post', '/expense-control/budget/submit', { ids }),
  approveBudgets: (ids: string[], action: 'APPROVE' | 'REJECT') =>
    call<BudgetRow[]>('post', '/expense-control/budget/approve', { ids, action }),
  listBudgetLogs: (budgetId: string) => call<BudgetLog[]>('get', '/expense-control/budget/logs', { budgetId }),

  // 调整单
  listAdjusts: (query: BudgetAdjustQuery) => call<BudgetAdjust[]>('get', '/expense-control/adjust/list', query as unknown as Record<string, unknown>),
  saveAdjust: (data: BudgetAdjustSaveParams) => call<BudgetAdjust>('post', '/expense-control/adjust/save', data as unknown as Record<string, unknown>),
  submitAdjust: (id: string) => call<BudgetAdjust>('post', '/expense-control/adjust/submit', { id }),
  approveAdjust: (id: string) => call<BudgetAdjust>('post', '/expense-control/adjust/approve', { id }),
  rejectAdjust: (id: string, remark?: string) => call<BudgetAdjust>('post', '/expense-control/adjust/reject', { id, remark: remark ?? '' }),
  cancelAdjust: (id: string) => call<BudgetAdjust>('post', '/expense-control/adjust/cancel', { id }),

  // 使用台账
  listUsages: (query: ExpenseUsageQuery) => call<ExpenseUsage[]>('get', '/expense-control/usage/list', query as unknown as Record<string, unknown>),
  getUsageDetail: (id: string) => call<ExpenseUsage | null>('get', '/expense-control/usage/detail', { id }),
  listOverAndOutBudget: (query: ExecutionOverviewQuery) =>
    call<OverBudgetRow[]>('get', '/expense-control/report/overAndOutBudget', query as unknown as Record<string, unknown>),
  precheck: (input: PrecheckInput) => call<PrecheckResult>('post', '/expense-control/usage/precheck', input as unknown as Record<string, unknown>),
  listBlockedRequests: (periodId?: string) => call<BlockedRequest[]>('get', '/expense-control/report/blockedRequests', { periodId }),

  // 控制规则与预警
  listRules: () => call<ControlRule[]>('get', '/expense-control/rule/list'),
  saveRule: (data: ControlRuleSaveParams) => call<ControlRule>('post', '/expense-control/rule/save', data as unknown as Record<string, unknown>),
  listAlerts: (query: ExpenseAlertQuery) => call<ExpenseAlert[]>('get', '/expense-control/alert/list', query as unknown as Record<string, unknown>),
  ackAlert: (id: string) => call<ExpenseAlert>('post', '/expense-control/alert/ack', { id }),

  // 报表
  getExecutionOverview: (query: ExecutionOverviewQuery) =>
    call<ExecutionOverviewResult>('get', '/expense-control/report/executionOverview', query as unknown as Record<string, unknown>),
  getBudgetSummary: (query: ReportQuery) =>
    call<{ periodId: string; periodName: string; rows: BudgetSummaryRow[] }>('get', '/expense-control/report/budgetSummary', query as unknown as Record<string, unknown>),
  getDashboardOverview: (query: DashboardQuery) =>
    call<DashboardOverview>('get', '/expense-control/report/dashboard', query as unknown as Record<string, unknown>)
};
