// 20261229-chenweihua：能力参数 → 费控范围（期间/部门/科目）解析（只依赖 adapter 与 semantic）。
import type { BudgetPeriod, DeptOption, ExpenseSubject } from '@/types/api/expense-control';
import { expenseDataSource, findDept, findSubject, pickDefaultPeriodId } from '../../adapter';

export interface ResolvedScope {
  periodId: string;
  periodName: string;
  deptId?: string;
  deptName?: string;
  subjectId?: string;
  subjectName?: string;
  error?: string;
}

function strArg(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  return typeof value === 'string' ? value.trim() : '';
}

export async function resolvePeriod(
  args: Record<string, unknown>
): Promise<{ period: BudgetPeriod | null; periods: BudgetPeriod[] }> {
  const periods = await expenseDataSource.listPeriods();
  const wanted = strArg(args, 'periodId');
  const periodId = wanted || pickDefaultPeriodId(periods);
  const period = periods.find(item => item.id === periodId) ?? null;
  return { period, periods };
}

export async function resolveDeptKey(
  args: Record<string, unknown>,
  depts: DeptOption[]
): Promise<{ id?: string; name?: string; error?: string }> {
  const deptId = strArg(args, 'deptId');
  const deptName = strArg(args, 'deptName');
  if (deptId) {
    const found = depts.find(item => item.id === deptId);
    return { id: deptId, name: found?.name, error: found ? undefined : `未找到部门：${deptId}` };
  }
  if (!deptName) return {};
  const found = findDept(depts, deptName);
  if (!found) return { name: deptName, error: `未找到部门：${deptName}` };
  return { id: found.id, name: found.name };
}

export async function resolveSubjectKey(
  args: Record<string, unknown>,
  subjects: ExpenseSubject[]
): Promise<{ id?: string; name?: string; error?: string }> {
  const subjectId = strArg(args, 'subjectId');
  const subjectName = strArg(args, 'subjectName');
  if (subjectId) {
    const found = subjects.find(item => item.id === subjectId);
    return { id: subjectId, name: found?.name, error: found ? undefined : `未找到费用科目：${subjectId}` };
  }
  if (!subjectName) return {};
  const found = findSubject(subjects, subjectName);
  if (!found) return { name: subjectName, error: `未找到费用科目：${subjectName}` };
  return { id: found.id, name: found.name };
}

/** 解析期间/部门/科目范围；部门或科目名称找不到时返回可读 error，由能力转为 notice 降级。 */
export async function resolveScope(args: Record<string, unknown>): Promise<ResolvedScope> {
  const { period } = await resolvePeriod(args);
  if (!period) {
    return { periodId: '', periodName: '', error: '未找到可用的预算期间。' };
  }
  const [depts, subjects] = await Promise.all([expenseDataSource.listDepts(), expenseDataSource.listSubjects()]);
  const dept = await resolveDeptKey(args, depts);
  const subject = await resolveSubjectKey(args, subjects);
  const error = dept.error || subject.error;
  return {
    periodId: period.id,
    periodName: period.name,
    deptId: dept.id,
    deptName: dept.name,
    subjectId: subject.id,
    subjectName: subject.name,
    error
  };
}

/** 查询类能力的标准筛选范围；带 error 时不发数据请求。 */
export interface QueryScope {
  periodId?: string;
  deptId?: string;
  subjectId?: string;
  error?: string;
}

export async function resolveQueryScope(args: Record<string, unknown>, needPeriod = true): Promise<QueryScope> {
  const { period, periods } = await resolvePeriod(args);
  if (needPeriod && !period) return { error: '未找到可用的预算期间。' };
  const [depts, subjects] = await Promise.all([expenseDataSource.listDepts(), expenseDataSource.listSubjects()]);
  const dept = await resolveDeptKey(args, depts);
  const subject = await resolveSubjectKey(args, subjects);
  const wantedPeriod = strArg(args, 'periodId');
  if (wantedPeriod && !periods.some(item => item.id === wantedPeriod)) {
    return { error: `未找到预算期间：${wantedPeriod}` };
  }
  return {
    periodId: needPeriod ? period?.id : wantedPeriod || undefined,
    deptId: dept.id,
    subjectId: subject.id,
    error: dept.error || subject.error
  };
}
