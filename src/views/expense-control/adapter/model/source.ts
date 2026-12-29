// 20261229-chenweihua：费控真实接口数据源（Model 模式 / 后端就绪后切换）。
// 约束：只做参数透传与错误原样抛出，不在前端重算指标、不补造 blocks、不静默回退演示数据。
import { expenseControlApi } from '@/service/api/expense-control';
import type { ExpenseDataSource } from '../types';

function passThroughError(error: unknown): never {
  if (error instanceof Error) throw error;
  throw new Error(typeof error === 'string' ? error : '费控后端接口调用失败');
}

async function wrap<T>(task: () => Promise<T>): Promise<T> {
  try {
    return await task();
  } catch (error) {
    return passThroughError(error);
  }
}

export const modelExpenseDataSource: ExpenseDataSource = {
  listDepts: () => wrap(() => expenseControlApi.listDepts()),
  listSubjects: () => wrap(() => expenseControlApi.listSubjects()),
  saveSubject: input => wrap(() => expenseControlApi.saveSubject(input)),
  listPeriods: () => wrap(() => expenseControlApi.listPeriods()),
  savePeriod: input => wrap(() => expenseControlApi.savePeriod(input)),
  activatePeriod: id => wrap(() => expenseControlApi.activatePeriod(id)),
  closePeriod: id => wrap(() => expenseControlApi.closePeriod(id)),

  listBudgets: query => wrap(() => expenseControlApi.listBudgets(query ?? {})),
  saveBudget: input => wrap(() => expenseControlApi.saveBudget(input)),
  submitBudgets: ids => wrap(() => expenseControlApi.submitBudgets(ids)),
  approveBudgets: (ids, action) => wrap(() => expenseControlApi.approveBudgets(ids, action)),
  listBudgetLogs: budgetId => wrap(() => expenseControlApi.listBudgetLogs(budgetId)),

  listAdjusts: query => wrap(() => expenseControlApi.listAdjusts(query ?? {})),
  saveAdjust: input => wrap(() => expenseControlApi.saveAdjust(input)),
  submitAdjust: id => wrap(() => expenseControlApi.submitAdjust(id)),
  approveAdjust: id => wrap(() => expenseControlApi.approveAdjust(id)),
  rejectAdjust: (id, remark) => wrap(() => expenseControlApi.rejectAdjust(id, remark)),
  cancelAdjust: id => wrap(() => expenseControlApi.cancelAdjust(id)),

  listUsages: query => wrap(() => expenseControlApi.listUsages(query ?? {})),
  getUsageDetail: id => wrap(() => expenseControlApi.getUsageDetail(id)),
  listOverAndOutBudget: query => wrap(() => expenseControlApi.listOverAndOutBudget(query ?? {})),
  listBlockedRequests: periodId => wrap(() => expenseControlApi.listBlockedRequests(periodId)),

  listRules: () => wrap(() => expenseControlApi.listRules()),
  saveRule: input => wrap(() => expenseControlApi.saveRule(input)),
  listAlerts: query => wrap(() => expenseControlApi.listAlerts(query ?? {})),
  ackAlert: id => wrap(() => expenseControlApi.ackAlert(id)),
  precheck: input => wrap(() => expenseControlApi.precheck(input)),

  getExecutionOverview: query => wrap(() => expenseControlApi.getExecutionOverview(query ?? {})),
  getBudgetSummary: query => wrap(() => expenseControlApi.getBudgetSummary(query ?? {})),
  getDashboardOverview: query => wrap(() => expenseControlApi.getDashboardOverview(query ?? {}))
};
