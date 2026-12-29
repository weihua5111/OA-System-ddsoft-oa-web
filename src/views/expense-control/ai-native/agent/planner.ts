// 20261229-chenweihua：费控确定性 Planner（expense-deterministic-rule-v1，纯 TS）。
// 只做「用户输入 → 已登记能力 + 参数」的确定性映射：不调模型、不编造数据；
// 未匹配或参数不足时返回空计划/可读错误，由运行时输出提示并给出传统页兜底入口。
import { listExpenseCapabilities } from '../capabilities/registry';
import type { ExpenseCapability } from '../capabilities/types';
import { EXPENSE_ROUTES, parseExpensePageContext, parseExpensePageTask } from '../semantic/links';
import type { ExpensePageContext } from '../semantic/links';
import type { AgentPlanStep, AgentPlanner, PlannerInput, PlannerResult } from './types';

const R = EXPENSE_ROUTES;
export const EXPENSE_PLANNER_ID = 'expense-deterministic-rule-v1';
export const EXPENSE_DEFAULT_MAX_STEPS = 8;

const ADJUST_TYPE_LABEL: Record<string, string> = { ADD: '追加', CUT: '调减', TRANSFER: '调剂' };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 计划校验：仅允许已注册能力 ID、参数为对象、stepId 唯一、步数不超上限。 */
export function validateExpensePlan(
  plan: unknown,
  options: { maxSteps: number; availableIds: string[] }
): PlannerResult {
  if (!Array.isArray(plan)) return { ok: false, errors: ['计划必须为数组'], code: 'PLAN_INVALID' };
  if (plan.length > options.maxSteps) {
    return { ok: false, errors: [`计划步骤数 ${plan.length} 超过上限 ${options.maxSteps}`], code: 'PLAN_TOO_LONG' };
  }
  const errors: string[] = [];
  const seen = new Set<string>();
  const normalized: AgentPlanStep[] = [];
  plan.forEach((raw, index) => {
    if (!isPlainObject(raw)) {
      errors.push(`计划第 ${index + 1} 步格式非法`);
      return;
    }
    const stepId = typeof raw.stepId === 'string' ? raw.stepId.trim() : '';
    const capabilityId = typeof raw.capabilityId === 'string' ? raw.capabilityId.trim() : '';
    const args = raw.args;
    const reason = typeof raw.reason === 'string' ? raw.reason.trim() : '';
    if (!stepId) errors.push(`计划第 ${index + 1} 步缺少 stepId`);
    else if (seen.has(stepId)) errors.push(`计划步骤 ID 重复：${stepId}`);
    if (!capabilityId) errors.push(`计划第 ${index + 1} 步缺少 capabilityId`);
    else if (!options.availableIds.includes(capabilityId)) errors.push(`计划引用未注册能力：${capabilityId}`);
    if (!isPlainObject(args)) errors.push(`计划第 ${index + 1} 步 args 必须为对象`);
    if (!reason) errors.push(`计划第 ${index + 1} 步缺少 reason`);
    if (stepId) seen.add(stepId);
    if (stepId && capabilityId && isPlainObject(args) && reason) {
      normalized.push({ stepId, capabilityId, args, reason });
    }
  });
  if (errors.length) return { ok: false, errors, code: 'PLAN_INVALID' };
  return { ok: true, plan: normalized, errors: [] };
}

function step(capabilityId: string, args: Record<string, unknown>, reason: string): AgentPlanStep {
  return { stepId: '', capabilityId, args, reason };
}

function assignStepIds(steps: AgentPlanStep[]): AgentPlanStep[] {
  return steps.map((item, index) => ({ ...item, stepId: `s${index + 1}` }));
}

function matchGroup(prompt: string, pattern: RegExp): string | undefined {
  const matched = pattern.exec(prompt);
  return matched?.[1]?.trim() || undefined;
}

function extractAmount(prompt: string): number | undefined {
  const wan = matchGroup(prompt, /(\d+(?:\.\d+)?)\s*(?:万元|万)/);
  if (wan) return Math.round(Number(wan) * 10000 * 100) / 100;
  const yuan = matchGroup(prompt, /(\d+(?:\.\d+)?)\s*(?:元|块)/);
  if (yuan) return Number(yuan);
  return undefined;
}

const DEPT_GUARD = /哪些|哪个|这个|那个|每个|所有|全部|部门|本月|今年|的|了|？|\?/;

function cleanDept(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/^[给为对向从把将由]+/, '').trim();
  if (cleaned.length < 2 || DEPT_GUARD.test(cleaned)) return undefined;
  return cleaned;
}

function extractDeptName(prompt: string): string | undefined {
  const explicit = matchGroup(prompt, /部门\s*[:：=]\s*([^\s，,。;；]+)/);
  if (explicit) return cleanDept(explicit);
  const matched = matchGroup(prompt, /([\u4E00-\u9FA5A-Za-z0-9]{2,12}?(?:部|中心|办公室|公司|组|科|处))/);
  return cleanDept(matched);
}

const SUBJECT_GUARD = /预算|费用|哪些|多少|本月|这个|剩余|额度|明细|清单|部门|占比|分析|报告|草稿|使用/;

function extractSubjectName(prompt: string, deptName?: string): string | undefined {
  const explicit = matchGroup(prompt, /(?:费用科目|科目)\s*[:：=]\s*([^\s，,。;；]+)/);
  if (explicit) return explicit;
  const remaining = deptName ? prompt.replace(deptName, ' ') : prompt;
  const matched = matchGroup(remaining, /([\u4E00-\u9FA5]{2,10}?(?:费|差旅|招待|办公|交通|培训|会议|采购))/);
  if (!matched || SUBJECT_GUARD.test(matched)) return undefined;
  return matched;
}

function extractReason(prompt: string): string | undefined {
  return matchGroup(prompt, /原因\s*[:：=]\s*([^\n。;；]+)/);
}

function extractId(prompt: string): string | undefined {
  return (
    matchGroup(prompt, /\bid\s*[:：=]\s*([A-Za-z0-9_-]+)/i) ||
    matchGroup(prompt, /(?:单号|编号)\s*[:：=]?\s*([A-Za-z0-9_-]+)/) ||
    matchGroup(prompt, /(?:使用单|调整单)\s*([A-Za-z]+-\d+)/)
  );
}

function extractAdjustType(prompt: string): 'ADD' | 'CUT' | 'TRANSFER' | undefined {
  if (/调剂/.test(prompt)) return 'TRANSFER';
  if (/调减/.test(prompt)) return 'CUT';
  if (/追加/.test(prompt)) return 'ADD';
  return undefined;
}

function applyTransferParts(args: Record<string, unknown>, prompt: string): void {
  const matched = /从(.+?)(?:调剂给|调剂到|调给|调到)(.+?)(?:\s*\d|\s*$)/.exec(prompt);
  if (!matched) return;
  const fromPart = matched[1].trim();
  const toPart = matched[2].trim();
  const fromDept = extractDeptName(fromPart);
  if (fromDept) args.fromDeptName = fromDept;
  const fromSubject = extractSubjectName(fromPart, fromDept);
  if (fromSubject) args.fromSubjectName = fromSubject;
  const dept = extractDeptName(toPart) || extractDeptName(prompt);
  if (dept) args.deptName = dept;
  const subject = extractSubjectName(toPart, dept) || extractSubjectName(prompt, dept);
  if (subject) args.subjectName = subject;
}

function buildAdjustArgs(prompt: string, type: 'ADD' | 'CUT' | 'TRANSFER'): Record<string, unknown> {
  const args: Record<string, unknown> = { type };
  const amount = extractAmount(prompt);
  if (amount !== undefined) args.amount = amount;
  const deptName = extractDeptName(prompt);
  if (deptName) args.deptName = deptName;
  const subjectName = extractSubjectName(prompt, deptName);
  if (subjectName) args.subjectName = subjectName;
  const reason = extractReason(prompt);
  const suffix = amount === undefined ? '' : ` ${amount} 元`;
  args.reason = reason || `自然语言发起${ADJUST_TYPE_LABEL[type]}${suffix}`;
  if (type === 'TRANSFER') applyTransferParts(args, prompt);
  return args;
}

function planAdjustIntent(prompt: string): AgentPlanStep[] | null {
  const type = extractAdjustType(prompt);
  if (!type) return null;
  if (!/(预算|调整|给|从)/.test(prompt)) return null;
  const args = buildAdjustArgs(prompt, type);
  if (args.amount === undefined) {
    return [step('expense.adjust.draft', args, '调整单草稿：缺少金额时给出可读提示')];
  }
  return [
    step('expense.adjust.draft', args, '调整单草稿与额度确定性测算'),
    step('expense.adjust.save', args, '生成写提案（确认 → 审批 → 执行一次 → 留痕）')
  ];
}

function overScopeOf(prompt: string): 'IN_BUDGET' | 'OUT_OF_BUDGET' | undefined {
  const hasOver = /超预算|超支/.test(prompt);
  const hasOut = /预算外/.test(prompt);
  if (hasOut && !hasOver) return 'OUT_OF_BUDGET';
  if (hasOver && !hasOut) return 'IN_BUDGET';
  return undefined;
}

function planPrecheckIntent(prompt: string): AgentPlanStep[] | null {
  if (!/(试算|预检|预占)/.test(prompt)) return null;
  const args: Record<string, unknown> = {};
  const amount = extractAmount(prompt);
  if (amount !== undefined) args.amount = amount;
  const deptName = extractDeptName(prompt);
  if (deptName) args.deptName = deptName;
  const subjectName = extractSubjectName(prompt, deptName);
  if (subjectName) args.subjectName = subjectName;
  return [step('expense.usage.precheck', args, '预算试算（不落账）')];
}

function planOverOutIntent(prompt: string): AgentPlanStep[] | null {
  if (!/(超预算|预算外|快超|超支|整改建议)/.test(prompt)) return null;
  const wantsList = /(清单|列表|明细)/.test(prompt);
  const wantsAnalysis = /(分析|占比|多少|归因|整改|快超|超支)/.test(prompt);
  if (wantsList && !wantsAnalysis) {
    const budgetScope = overScopeOf(prompt);
    const args: Record<string, unknown> = budgetScope ? { budgetScope } : {};
    return [step('expense.usage.overList', args, '超预算与预算外费用清单')];
  }
  if (wantsAnalysis) {
    const focus = /预算外/.test(prompt) && !/超预算|超支/.test(prompt) ? 'OUT' : 'OVER';
    return [step('expense.report.analyze', { focus }, '超预算/预算外分析与整改建议')];
  }
  if (/(预警|快超|风险|超支)/.test(prompt)) {
    return [step('expense.report.analyze', { focus: 'OVER' }, '超支预警分析与整改建议')];
  }
  return null;
}

function planQuotaIntent(prompt: string): AgentPlanStep[] | null {
  if (!/(还剩|剩余|可用|额度|余额|多少预算)/.test(prompt)) return null;
  const args: Record<string, unknown> = {};
  const deptName = extractDeptName(prompt);
  if (deptName) args.deptName = deptName;
  const subjectName = extractSubjectName(prompt, deptName);
  if (subjectName) args.subjectName = subjectName;
  return [step('expense.budget.read', args, '额度问答：预算行额度 + KPI 块')];
}

function planReportIntent(prompt: string): AgentPlanStep[] | null {
  if (/(报告草稿|生成报告|执行报告|草稿)/.test(prompt)) {
    return [step('expense.report.draft', {}, '预算执行报告草稿（≥3 节，可导出）')];
  }
  if (/(分析|归因)/.test(prompt)) {
    return [step('expense.report.analyze', {}, '预算执行分析与异常归因')];
  }
  return null;
}

function planDetailIntent(prompt: string): AgentPlanStep[] | null {
  if (!/(使用单详情|使用详情|费用详情|详情)/.test(prompt)) return null;
  const id = extractId(prompt);
  return [
    step('expense.usage.detail', id ? { id } : {}, id ? '费用使用单详情' : '费用使用单详情缺少单号时给出可读提示')
  ];
}

function planLedgerIntent(prompt: string): AgentPlanStep[] | null {
  if (/(调整台账|调整流水)/.test(prompt)) return [step('expense.adjust.ledger', {}, '预算调整台账')];
  if (/(调整单|预算调整)/.test(prompt)) return [step('expense.adjust.list', {}, '预算调整单列表')];
  if (/(编制汇总|汇总表)/.test(prompt)) return [step('expense.budget.report.summary', {}, '预算编制汇总表')];
  if (/(执行一览|执行情况|执行概览|预算执行)/.test(prompt))
    return [step('expense.budget.ledger', {}, '预算执行一览表 + KPI')];
  if (/(使用台账|费用使用|使用明细|使用单)/.test(prompt)) return [step('expense.usage.list', {}, '费用使用台账')];
  return null;
}

function planMasterDataIntent(prompt: string): AgentPlanStep[] | null {
  if (/(预警清单|预警)/.test(prompt)) return [step('expense.alert.list', {}, '预算预警清单')];
  if (/规则/.test(prompt)) return [step('expense.rule.read', {}, '控制规则一览')];
  if (/科目/.test(prompt)) return [step('expense.subject.read', {}, '费用科目清单')];
  if (/期间/.test(prompt)) return [step('expense.period.read', {}, '预算期间列表')];
  if (/(预算行|预算编制|预算查询|查看预算|查询预算)/.test(prompt))
    return [step('expense.budget.read', {}, '预算行查询')];
  return null;
}

function pageBriefSteps(path: string): AgentPlanStep[] {
  if (path === R.usage) {
    return [
      step('expense.usage.list', {}, '本页解读：费用使用台账'),
      step('expense.alert.list', {}, '本页解读：预算预警')
    ];
  }
  if (path === R.rule) return [step('expense.rule.read', {}, '本页解读：控制规则')];
  if (path === R.subject) return [step('expense.subject.read', {}, '本页解读：费用科目')];
  if (path === R.period) return [step('expense.period.read', {}, '本页解读：预算期间')];
  if (path === R.budget) return [step('expense.budget.read', {}, '本页解读：预算编制')];
  if (path === R.adjust) return [step('expense.adjust.list', {}, '本页解读：预算调整')];
  return [
    step('expense.budget.ledger', {}, '本页解读：预算执行一览表 + KPI'),
    step('expense.alert.list', {}, '本页解读：预算预警清单')
  ];
}

/** 报表中心各页签对应的读取能力（页签是 RPT 口径的一部分，必须落到对应能力而不是通用一览表）。 */
const REPORT_TAB_CAPABILITY: Record<string, { capabilityId: string; label: string }> = {
  summary: { capabilityId: 'expense.budget.report.summary', label: '预算编制汇总表' },
  adjust: { capabilityId: 'expense.adjust.ledger', label: '预算调整台账' },
  over: { capabilityId: 'expense.usage.overList', label: '超预算与预算外清单' },
  alert: { capabilityId: 'expense.alert.list', label: '预警清单' },
  rule: { capabilityId: 'expense.rule.read', label: '科目与控制规则一览' }
};

function reportBriefSteps(tab?: string): AgentPlanStep[] {
  const mapped = tab ? REPORT_TAB_CAPABILITY[tab] : undefined;
  if (mapped) return [step(mapped.capabilityId, {}, `本页解读：报表中心 · ${mapped.label}`)];
  return [
    step('expense.budget.report.summary', {}, '本页解读：报表中心 · 预算编制汇总表'),
    step('expense.alert.list', {}, '本页解读：报表中心 · 预警清单')
  ];
}

function briefStepsOf(context: ExpensePageContext): AgentPlanStep[] {
  if (context.path === R.report) return reportBriefSteps(context.tab);
  if (context.path === R.dashboard) {
    return [
      step('expense.budget.ledger', {}, '本页解读：费控驾驶舱 KPI + 执行明细'),
      step('expense.alert.list', {}, '本页解读：预算预警清单')
    ];
  }
  return pageBriefSteps(context.path);
}

function analysisFocusOf(path: string, tab?: string): 'OVERVIEW' | 'OVER' | 'OUT' {
  if (path === R.usage) return 'OUT';
  if (path === R.dashboard) return 'OVERVIEW';
  if (path === R.report && tab === 'over') return 'OUT';
  return 'OVER';
}

/** 快捷任务前缀：【本页解读/分析/草稿】<path>[?tab=xx]（传统页按钮与工作台快捷任务共用同一格式）。 */
export function planPagePrefix(prompt: string): AgentPlanStep[] | null {
  const task = parseExpensePageTask(prompt);
  if (!task) return null;
  if (task.kind === '草稿') return [step('expense.report.draft', {}, `本页草稿：${task.path} 预算执行报告草稿`)];
  if (task.kind === '分析') {
    const focus = analysisFocusOf(task.path, task.tab);
    return [step('expense.report.analyze', { focus }, `本页分析：${task.path} 异常归因与整改建议`)];
  }
  return briefStepsOf(task);
}

function normalizePrompt(prompt: string): string {
  return prompt.trim().toLowerCase().replace(/\s+/g, ' ');
}

function matchFallbackCapability(prompt: string): ExpenseCapability | null {
  const text = normalizePrompt(prompt);
  if (!text) return null;
  let best: { cap: ExpenseCapability; score: number; length: number } | null = null;
  for (const cap of listExpenseCapabilities()) {
    for (const candidate of [cap.id, cap.title, ...cap.keywords]) {
      const value = normalizePrompt(candidate);
      let score = 0;
      if (value === text) score = 3;
      else if (value && text.includes(value)) score = 2;
      if (score > 0 && (!best || score > best.score || (score === best.score && value.length > best.length))) {
        best = { cap, score, length: value.length };
      }
    }
  }
  return best ? best.cap : null;
}

function fillGenericArgs(capability: ExpenseCapability, prompt: string): Record<string, unknown> {
  const args: Record<string, unknown> = {};
  const names = new Set(capability.inputs.map(input => input.name));
  if (names.has('type')) {
    const type = extractAdjustType(prompt);
    if (type) args.type = type;
  }
  if (names.has('amount')) {
    const amount = extractAmount(prompt);
    if (amount !== undefined) args.amount = amount;
  }
  if (names.has('deptName')) {
    const deptName = extractDeptName(prompt);
    if (deptName) args.deptName = deptName;
  }
  if (names.has('subjectName')) {
    const subjectName = extractSubjectName(prompt, typeof args.deptName === 'string' ? args.deptName : undefined);
    if (subjectName) args.subjectName = subjectName;
  }
  if (names.has('reason')) {
    const reason = extractReason(prompt);
    if (reason) args.reason = reason;
  }
  if (names.has('id')) {
    const id = extractId(prompt);
    if (id) args.id = id;
  }
  if (names.has('keyword')) args.keyword = prompt;
  return args;
}

function planFallback(prompt: string): AgentPlanStep[] {
  const cap = matchFallbackCapability(prompt);
  if (!cap) return [];
  const reason = cap.kind === 'WRITE' ? '写能力（需人工确认与审批）' : `${cap.title}（确定性规划器）`;
  return [step(cap.id, fillGenericArgs(cap, prompt), reason)];
}

function buildSteps(prompt: string, routePath?: string): AgentPlanStep[] {
  const page = planPagePrefix(prompt);
  if (page) return page;
  const matched =
    planAdjustIntent(prompt) ||
    planPrecheckIntent(prompt) ||
    planOverOutIntent(prompt) ||
    planDetailIntent(prompt) ||
    planReportIntent(prompt) ||
    planQuotaIntent(prompt) ||
    planLedgerIntent(prompt) ||
    planMasterDataIntent(prompt) ||
    planFallback(prompt);
  if (matched.length) return matched;
  // 兜底：用户从某个传统页进入工作台但没有明确意图时，按当前页上下文解读，不反问、不编造。
  const context = routePath ? parseExpensePageContext(routePath) : null;
  if (context && context.path !== R.workspace) return briefStepsOf(context);
  return [];
}

export const expensePlanner: AgentPlanner = {
  id: EXPENSE_PLANNER_ID,
  plan(input: PlannerInput): AgentPlanStep[] {
    const prompt = (input.prompt || '').trim();
    if (!prompt) return [];
    const steps = assignStepIds(buildSteps(prompt, input.routePath));
    if (!steps.length) return [];
    const validation = validateExpensePlan(steps, {
      maxSteps: EXPENSE_DEFAULT_MAX_STEPS,
      availableIds: listExpenseCapabilities().map(item => item.id)
    });
    return validation.ok && validation.plan ? validation.plan : [];
  }
};
