// 20261229-chenweihua：费控适配层统一出口（Demo ↔ Model 切换只发生在这里，业务页面与 AI 能力不感知）。
// 约束：legacy 页面、AI capabilities、导出统一走 getExpenseDataSource()；
//      Demo 默认开启（阶段 1），关闭演示开关后走真实接口并原样暴露错误。
import { demoMode } from '../demo/mode';
import { demoExpenseDataSource } from './demo/source';
import { modelExpenseDataSource } from './model/source';
import type { ExpenseDataSource } from './types';

export function getExpenseDataSource(): ExpenseDataSource {
  return demoMode.value ? demoExpenseDataSource : modelExpenseDataSource;
}

export const expenseDataSource: ExpenseDataSource = {
  listDepts: () => getExpenseDataSource().listDepts(),
  listSubjects: () => getExpenseDataSource().listSubjects(),
  saveSubject: input => getExpenseDataSource().saveSubject(input),
  listPeriods: () => getExpenseDataSource().listPeriods(),
  savePeriod: input => getExpenseDataSource().savePeriod(input),
  activatePeriod: id => getExpenseDataSource().activatePeriod(id),
  closePeriod: id => getExpenseDataSource().closePeriod(id),

  listBudgets: query => getExpenseDataSource().listBudgets(query),
  saveBudget: input => getExpenseDataSource().saveBudget(input),
  submitBudgets: ids => getExpenseDataSource().submitBudgets(ids),
  approveBudgets: (ids, action) => getExpenseDataSource().approveBudgets(ids, action),
  listBudgetLogs: budgetId => getExpenseDataSource().listBudgetLogs(budgetId),

  listAdjusts: query => getExpenseDataSource().listAdjusts(query),
  saveAdjust: input => getExpenseDataSource().saveAdjust(input),
  submitAdjust: id => getExpenseDataSource().submitAdjust(id),
  approveAdjust: id => getExpenseDataSource().approveAdjust(id),
  rejectAdjust: (id, remark) => getExpenseDataSource().rejectAdjust(id, remark),
  cancelAdjust: id => getExpenseDataSource().cancelAdjust(id),

  listUsages: query => getExpenseDataSource().listUsages(query),
  getUsageDetail: id => getExpenseDataSource().getUsageDetail(id),
  listOverAndOutBudget: query => getExpenseDataSource().listOverAndOutBudget(query),
  listBlockedRequests: periodId => getExpenseDataSource().listBlockedRequests(periodId),

  listRules: () => getExpenseDataSource().listRules(),
  saveRule: input => getExpenseDataSource().saveRule(input),
  listAlerts: query => getExpenseDataSource().listAlerts(query),
  ackAlert: id => getExpenseDataSource().ackAlert(id),
  precheck: input => getExpenseDataSource().precheck(input),

  getExecutionOverview: query => getExpenseDataSource().getExecutionOverview(query),
  getBudgetSummary: query => getExpenseDataSource().getBudgetSummary(query),
  getDashboardOverview: query => getExpenseDataSource().getDashboardOverview(query)
};

export * from './errors';
export * from './helpers';
export type { BudgetSummaryResult, ExpenseDataSource } from './types';
export { demoExpenseDataSource } from './demo/source';
export { modelExpenseDataSource } from './model/source';
