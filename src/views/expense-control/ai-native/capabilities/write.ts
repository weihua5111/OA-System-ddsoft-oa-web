// 20261229-chenweihua：费控 WRITE 能力（11 个）：提案参数准备 + 确认后单次执行。
// 约束：提案阶段只做输入校验与确定性参数预览，零业务写入；真正执行只发生在运行时审批通过之后。
import type {
  BudgetAdjust,
  BudgetAdjustSaveParams,
  BudgetPeriod,
  BudgetPeriodSaveParams,
  BudgetRow,
  BudgetSaveParams,
  ControlRule,
  ControlRuleSaveParams,
  ExpenseAlert,
  ExpenseSubject,
  ExpenseSubjectSaveParams
} from '@/types/api/expense-control';
import { expenseDataSource, findDept, findSubject, pickDefaultPeriodId } from '../../adapter';
import type { ExpenseBlock, NextActionItem } from '../blocks/types';
import type { ExpenseObjectRef } from '../semantic/objects';
import { EXPENSE_ROUTES, controlModeLabel, formatAmount, round2 } from '../semantic';
import { getExpenseCapability, validateCapabilityInput } from './registry';
import { makeNextActionsBlock, makeNoticeBlock, sourceRefOf } from './projection';
import type { ActionProposal, ExpenseCapability } from './types';

const R = EXPENSE_ROUTES;

const ADJUST_TYPE_LABEL: Record<string, string> = { ADD: '追加', CUT: '调减', TRANSFER: '调剂' };

function str(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  return typeof value === 'string' ? value.trim() : '';
}

function num(args: Record<string, unknown>, key: string): number {
  const value = args[key];
  return typeof value === 'number' ? value : Number(value);
}

/** 12 个月均摊（末月吸收四舍五入差额，保证月度合计等于预算额）。 */
export function evenMonthlyOf(total: number): number[] {
  const amount = round2(Number.isFinite(total) ? total : 0);
  const base = Math.floor((amount / 12) * 100) / 100;
  const months = Array.from({ length: 12 }, () => base);
  const diff = round2(amount - round2(base * 12));
  months[11] = round2(months[11] + diff);
  return months;
}

function previewValue(value: unknown): string {
  if (Array.isArray(value))
    return value.length > 6 ? `${value.slice(0, 6).join('、')} 等 ${value.length} 项` : value.join('、');
  if (typeof value === 'boolean') return value ? '是' : '否';
  if (value === null || value === undefined) return '—';
  return String(value);
}

async function prepareSubjectSave(args: Record<string, unknown>): Promise<Record<string, unknown>> {
  return {
    ...(str(args, 'id') ? { id: str(args, 'id') } : {}),
    code: str(args, 'code'),
    name: str(args, 'name'),
    parentId: str(args, 'parentId') || null,
    enabled: args.enabled === undefined ? true : Boolean(args.enabled),
    controlBudget: args.controlBudget === undefined ? true : Boolean(args.controlBudget),
    defaultControlMode: str(args, 'defaultControlMode') || 'SOFT',
    sort: args.sort === undefined ? 0 : Number(args.sort),
    ...(str(args, 'remark') ? { remark: str(args, 'remark') } : {})
  };
}

async function prepareBudgetSave(args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const budgetAmount = round2(num(args, 'budgetAmount'));
  const monthly = Array.isArray(args.monthly) ? (args.monthly as number[]) : evenMonthlyOf(budgetAmount);
  return {
    ...(str(args, 'id') ? { id: str(args, 'id') } : {}),
    periodId: str(args, 'periodId'),
    deptId: str(args, 'deptId'),
    subjectId: str(args, 'subjectId'),
    budgetAmount,
    monthly,
    ...(str(args, 'remark') ? { remark: str(args, 'remark') } : {})
  };
}

async function prepareAdjustSave(args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const [depts, subjects, periods] = await Promise.all([
    expenseDataSource.listDepts(),
    expenseDataSource.listSubjects(),
    expenseDataSource.listPeriods()
  ]);
  const dept = findDept(depts, str(args, 'deptId') || str(args, 'deptName'));
  const subject = findSubject(subjects, str(args, 'subjectId') || str(args, 'subjectName'));
  if (!dept) throw new Error(`未找到部门：${str(args, 'deptName') || str(args, 'deptId') || '（未提供）'}`);
  if (!subject)
    throw new Error(`未找到费用科目：${str(args, 'subjectName') || str(args, 'subjectId') || '（未提供）'}`);
  const periodId = str(args, 'periodId') || pickDefaultPeriodId(periods);
  const type = str(args, 'type') || 'ADD';
  const params: Record<string, unknown> = {
    ...(str(args, 'id') ? { id: str(args, 'id') } : {}),
    type,
    periodId,
    deptId: dept.id,
    subjectId: subject.id,
    amount: round2(num(args, 'amount')),
    reason: str(args, 'reason')
  };
  if (type === 'TRANSFER') {
    const fromDept = findDept(depts, str(args, 'fromDeptId') || str(args, 'fromDeptName'));
    const fromSubject = findSubject(subjects, str(args, 'fromSubjectId') || str(args, 'fromSubjectName'));
    if (!fromDept || !fromSubject) throw new Error('调剂必须提供有效的调出部门与调出科目。');
    params.fromDeptId = fromDept.id;
    params.fromSubjectId = fromSubject.id;
  }
  if (str(args, 'sourceBizNo')) params.sourceBizNo = str(args, 'sourceBizNo');
  if (str(args, 'sourceId')) params.sourceId = str(args, 'sourceId');
  if (str(args, 'remark')) params.remark = str(args, 'remark');
  return params;
}

async function prepareRuleSave(args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const scopeType = str(args, 'scopeType') || 'GLOBAL';
  return {
    ...(str(args, 'id') ? { id: str(args, 'id') } : {}),
    scopeType,
    deptId:
      scopeType === 'DEPT' || scopeType === 'SUBJECT' ? str(args, 'deptId') || str(args, 'deptName') || null : null,
    subjectId: scopeType === 'SUBJECT' ? str(args, 'subjectId') || str(args, 'subjectName') || null : null,
    mode: str(args, 'mode') || 'SOFT',
    warnThreshold: num(args, 'warnThreshold'),
    overThreshold: num(args, 'overThreshold'),
    allowOutOfBudget: Boolean(args.allowOutOfBudget),
    outOfBudgetRequirement: str(args, 'outOfBudgetRequirement') || 'REASON',
    enabled: Boolean(args.enabled)
  };
}

/** 把能力输入整理成 adapter 入参（含名称→ID 解析与默认值），并保留能力声明的字段。 */
export async function prepareWriteParams(
  capabilityId: string,
  validatedArgs: Record<string, unknown>
): Promise<Record<string, unknown>> {
  if (capabilityId === 'expense.subject.save') return prepareSubjectSave(validatedArgs);
  if (capabilityId === 'expense.budget.save') return prepareBudgetSave(validatedArgs);
  if (capabilityId === 'expense.adjust.save') return prepareAdjustSave(validatedArgs);
  if (capabilityId === 'expense.rule.save') return prepareRuleSave(validatedArgs);
  if (capabilityId === 'expense.period.save') {
    return {
      ...(str(validatedArgs, 'id') ? { id: str(validatedArgs, 'id') } : {}),
      year: num(validatedArgs, 'year'),
      name: str(validatedArgs, 'name'),
      startDate: str(validatedArgs, 'startDate'),
      endDate: str(validatedArgs, 'endDate'),
      ...(str(validatedArgs, 'remark') ? { remark: str(validatedArgs, 'remark') } : {})
    };
  }
  return { ...validatedArgs };
}

async function buildPreview(
  capability: ExpenseCapability,
  params: Record<string, unknown>
): Promise<Record<string, string>> {
  const preview: Record<string, string> = {};
  const [depts, subjects, periods] = await Promise.all([
    expenseDataSource.listDepts(),
    expenseDataSource.listSubjects(),
    expenseDataSource.listPeriods()
  ]);
  const deptName = (id: unknown) => depts.find(item => item.id === id)?.name ?? String(id ?? '');
  const subjectName = (id: unknown) => subjects.find(item => item.id === id)?.name ?? String(id ?? '');
  const periodName = (id: unknown) => periods.find(item => item.id === id)?.name ?? String(id ?? '');
  for (const input of capability.inputs.filter(item => item.name in params)) {
    const value = params[input.name];
    if (input.name === 'deptId' || input.name === 'fromDeptId') preview[input.label] = deptName(value);
    else if (input.name === 'subjectId' || input.name === 'fromSubjectId') preview[input.label] = subjectName(value);
    else if (input.name === 'periodId') preview[input.label] = periodName(value);
    else if (input.name === 'amount' || input.name === 'budgetAmount')
      preview[input.label] = formatAmount(Number(value));
    else preview[input.label] = previewValue(value);
  }
  if (capability.id === 'expense.adjust.save') {
    preview['调整类型'] = ADJUST_TYPE_LABEL[String(params.type)] ?? String(params.type);
  }
  if (capability.id === 'expense.rule.save') {
    preview['控制模式'] = controlModeLabel(params.mode as never);
  }
  return preview;
}

export interface ProposalOptions {
  idempotencyKey?: string;
  nowFn?: () => string;
}

/** 生成写操作提案：参数已通过能力输入校验并整理为 adapter 入参；不触达任何写接口。 */
export async function buildWriteProposal(
  capability: ExpenseCapability,
  rawArgs: Record<string, unknown>,
  options: ProposalOptions = {}
): Promise<ActionProposal> {
  const validation = validateCapabilityInput(capability, rawArgs);
  if (!validation.ok) {
    throw new Error(`能力 ${capability.id} 输入校验失败：${validation.errors.join('；')}`);
  }
  const params = await prepareWriteParams(capability.id, validation.args);
  const preview = await buildPreview(capability, params);
  const now = options.nowFn ? options.nowFn() : new Date().toISOString();
  const key = options.idempotencyKey ?? `exp-${capability.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    id: `prop-${key}`,
    capabilityId: capability.id,
    actionLabel: capability.title,
    params,
    paramsPreview: preview,
    riskLevel: 'HIGH',
    approvalRoute: capability.fallbackRoute,
    idempotencyKey: key,
    state: 'pending_confirmation',
    sourceRefs: [],
    reason: `写操作：${capability.title}。确认前不会写入；需人工确认 → 审批 → 幂等执行一次 → 留痕。${capability.riskLevel >= 3 ? '（L3 高风险）' : ''}`,
    confirmCard: { backendAction: capability.backendAction, generatedAt: now }
  };
}

export interface WriteExecutionResult {
  summary: string;
  resultId: string;
  objectType: ExpenseObjectRef['type'];
  objectTitle: string;
  targetRoute: string;
  blocks: ExpenseBlock[];
  sourceRefs: ExpenseObjectRef[];
}

function writeResult(
  capabilityId: string,
  input: {
    summary: string;
    resultId: string;
    objectType: ExpenseObjectRef['type'];
    objectTitle: string;
    targetRoute: string;
  }
): WriteExecutionResult {
  const sourceRef = sourceRefOf(input.objectType, input.resultId, input.objectTitle);
  sourceRef.route = input.targetRoute;
  const sourceRefs = [sourceRef];
  const notice = makeNoticeBlock({
    id: `blk-${capabilityId}-result`,
    text: input.summary,
    level: 'success',
    sourceRefs,
    fallbackRoute: input.targetRoute
  });
  const nextItems: NextActionItem[] = [{ label: '打开对应传统页面核对', kind: 'ROUTE', route: input.targetRoute }];
  if (capabilityId === 'expense.adjust.save') {
    nextItems.unshift({ label: '查看调整单列表', kind: 'ASK', prompt: '调整单列表' });
  }
  const next = makeNextActionsBlock({
    id: `blk-${capabilityId}-next`,
    items: nextItems,
    sourceRefs,
    fallbackRoute: input.targetRoute
  });
  return { ...input, blocks: [notice, next], sourceRefs };
}

async function execSubjectSave(params: Record<string, unknown>): Promise<WriteExecutionResult> {
  const saved: ExpenseSubject = await expenseDataSource.saveSubject(params as unknown as ExpenseSubjectSaveParams);
  return writeResult('expense.subject.save', {
    summary: `费用科目「${saved.code} ${saved.name}」已保存（${saved.enabled ? '启用' : '停用'}）。`,
    resultId: saved.id,
    objectType: 'ExpenseSubject',
    objectTitle: `${saved.code} ${saved.name}`,
    targetRoute: R.subject
  });
}

async function execPeriodSave(params: Record<string, unknown>): Promise<WriteExecutionResult> {
  const saved: BudgetPeriod = await expenseDataSource.savePeriod(params as unknown as BudgetPeriodSaveParams);
  return writeResult('expense.period.save', {
    summary: `预算期间「${saved.name}」已保存（状态：${saved.status}）。`,
    resultId: saved.id,
    objectType: 'BudgetPeriod',
    objectTitle: saved.name,
    targetRoute: R.period
  });
}

async function execBudgetSave(params: Record<string, unknown>): Promise<WriteExecutionResult> {
  const saved: BudgetRow = await expenseDataSource.saveBudget(params as unknown as BudgetSaveParams);
  return writeResult('expense.budget.save', {
    summary: `预算行「${saved.deptName} · ${saved.subjectName}」已保存，预算额 ${formatAmount(saved.budgetAmount)}（状态：${saved.status}）。`,
    resultId: saved.id,
    objectType: 'Budget',
    objectTitle: `${saved.deptName} · ${saved.subjectName}`,
    targetRoute: R.budget
  });
}

async function execAdjustSave(params: Record<string, unknown>): Promise<WriteExecutionResult> {
  const saved: BudgetAdjust = await expenseDataSource.saveAdjust(params as unknown as BudgetAdjustSaveParams);
  return writeResult('expense.adjust.save', {
    summary: `预算调整单「${saved.code}」已保存为草稿（${ADJUST_TYPE_LABEL[saved.type] ?? saved.type} ${formatAmount(saved.amount)} 元，目标 ${saved.deptName} · ${saved.subjectName}）。`,
    resultId: saved.id,
    objectType: 'BudgetAdjust',
    objectTitle: `${saved.code} ${saved.deptName}·${saved.subjectName}`,
    targetRoute: R.adjust
  });
}

function adjustStatusTextOf(status: BudgetAdjust['status']): string {
  if (status === 'APPROVED') return '已生效';
  if (status === 'REJECTED') return '已驳回';
  return status;
}

async function execAdjustApprove(params: Record<string, unknown>): Promise<WriteExecutionResult> {
  const id = String(params.id ?? '');
  const decision = String(params.decision ?? 'APPROVE');
  const saved: BudgetAdjust =
    decision === 'REJECT'
      ? await expenseDataSource.rejectAdjust(id, typeof params.remark === 'string' ? params.remark : undefined)
      : await expenseDataSource.approveAdjust(id);
  const text = adjustStatusTextOf(saved.status);
  return writeResult('expense.adjust.approve', {
    summary: `预算调整单「${saved.code}」${text}。`,
    resultId: saved.id,
    objectType: 'BudgetAdjust',
    objectTitle: `${saved.code} ${saved.deptName}·${saved.subjectName}`,
    targetRoute: R.adjust
  });
}

async function execRuleSave(params: Record<string, unknown>): Promise<WriteExecutionResult> {
  const saved: ControlRule = await expenseDataSource.saveRule(params as unknown as ControlRuleSaveParams);
  return writeResult('expense.rule.save', {
    summary: `控制规则已保存（${saved.scopeType} · ${controlModeLabel(saved.mode)}，预警 ${saved.warnThreshold}% / 超限 ${saved.overThreshold}%）。`,
    resultId: saved.id,
    objectType: 'ControlRule',
    objectTitle: `${saved.scopeType} ${controlModeLabel(saved.mode)}`,
    targetRoute: R.rule
  });
}

async function execAlertAck(params: Record<string, unknown>): Promise<WriteExecutionResult> {
  const saved: ExpenseAlert = await expenseDataSource.ackAlert(String(params.id ?? ''));
  return writeResult('expense.alert.ack', {
    summary: `预警「${saved.deptName} · ${saved.subjectName}」已确认处理。`,
    resultId: saved.id,
    objectType: 'ExpenseAlert',
    objectTitle: `${saved.deptName}·${saved.subjectName} 预警`,
    targetRoute: R.report
  });
}

async function execPeriodClose(params: Record<string, unknown>): Promise<WriteExecutionResult> {
  const saved = await expenseDataSource.closePeriod(String(params.id ?? ''));
  return writeResult('expense.period.close', {
    summary: `预算期间「${saved.name}」已关闭。`,
    resultId: saved.id,
    objectType: 'BudgetPeriod',
    objectTitle: saved.name,
    targetRoute: R.period
  });
}

async function execBudgetSubmit(params: Record<string, unknown>): Promise<WriteExecutionResult> {
  const rows = await expenseDataSource.submitBudgets((params.ids as string[]) ?? []);
  return writeResult('expense.budget.submit', {
    summary: `已提交 ${rows.length} 条预算行生效。`,
    resultId: rows[0]?.id ?? 'batch',
    objectType: 'Budget',
    objectTitle: `预算行 ${rows.length} 条`,
    targetRoute: R.budget
  });
}

async function execBudgetApprove(params: Record<string, unknown>): Promise<WriteExecutionResult> {
  const action = String(params.action ?? 'APPROVE') === 'REJECT' ? 'REJECT' : 'APPROVE';
  const rows = await expenseDataSource.approveBudgets((params.ids as string[]) ?? [], action);
  return writeResult('expense.budget.approve', {
    summary: `预算审批${action === 'APPROVE' ? '通过' : '驳回'}完成，共 ${rows.length} 条。`,
    resultId: rows[0]?.id ?? 'batch',
    objectType: 'Budget',
    objectTitle: `预算行 ${rows.length} 条`,
    targetRoute: R.budget
  });
}

async function execAdjustSubmit(params: Record<string, unknown>): Promise<WriteExecutionResult> {
  const saved = await expenseDataSource.submitAdjust(String(params.id ?? ''));
  return writeResult('expense.adjust.submit', {
    summary: `预算调整单「${saved.code}」已提交审批。`,
    resultId: saved.id,
    objectType: 'BudgetAdjust',
    objectTitle: `${saved.code} ${saved.deptName}·${saved.subjectName}`,
    targetRoute: R.adjust
  });
}

type WriteExecutor = (params: Record<string, unknown>) => Promise<WriteExecutionResult>;

const WRITE_EXECUTORS: Record<string, WriteExecutor> = {
  'expense.subject.save': execSubjectSave,
  'expense.period.save': execPeriodSave,
  'expense.period.close': execPeriodClose,
  'expense.budget.save': execBudgetSave,
  'expense.budget.submit': execBudgetSubmit,
  'expense.budget.approve': execBudgetApprove,
  'expense.adjust.save': execAdjustSave,
  'expense.adjust.submit': execAdjustSubmit,
  'expense.adjust.approve': execAdjustApprove,
  'expense.rule.save': execRuleSave,
  'expense.alert.ack': execAlertAck
};

/** 审批通过后执行写操作（只调用一次；幂等由运行时按 idempotencyKey 保证）。 */
export async function executeWriteCapability(
  capabilityId: string,
  params: Record<string, unknown>
): Promise<WriteExecutionResult> {
  if (!getExpenseCapability(capabilityId)) throw new Error(`能力未注册：${capabilityId}`);
  const executor = WRITE_EXECUTORS[capabilityId];
  if (!executor) throw new Error(`写能力未实现执行分支：${capabilityId}`);
  return executor(params);
}
