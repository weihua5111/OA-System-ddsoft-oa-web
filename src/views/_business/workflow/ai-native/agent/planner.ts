/**
 * 流程域确定性 Planner（workflow-deterministic-rule-v1，纯 TS）。
 * 只做「用户输入 → 已登记能力」的确定性匹配与实体抽取，不调用模型、不猜测业务数据；
 * 未匹配到能力时返回空计划，由运行时输出无数据/无匹配提示与传统视图入口。
 */
import { listCapabilities } from '../capabilities/registry';
import type { WorkflowCapability } from '../capabilities/types';
import type { WorkflowObjectRef } from '../semantic/objects';
import { validateChainPlan } from './chain';
import type { AgentPlanStep, AgentPlanner, PlannerInput } from './types';

export const DETERMINISTIC_PLANNER_ID = 'workflow-deterministic-rule-v1';
export const DEFAULT_MAX_STEPS = 8;

export interface PlanValidationResult {
  ok: boolean;
  plan?: AgentPlanStep[];
  errors: string[];
  code?: 'PLAN_INVALID' | 'PLAN_TOO_LONG';
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 计划校验：仅允许已注册能力 ID、参数为 JSON 对象、stepId 唯一、不超过最大步数。 */
export function validatePlan(
  plan: unknown,
  options: { maxSteps: number; availableIds: string[] }
): PlanValidationResult {
  if (!Array.isArray(plan)) return { ok: false, errors: ['计划必须为数组'], code: 'PLAN_INVALID' };
  if (plan.length > options.maxSteps) {
    return {
      ok: false,
      errors: [`计划步骤数 ${plan.length} 超过上限 ${options.maxSteps}，请缩小范围`],
      code: 'PLAN_TOO_LONG'
    };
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
    // dependsOn 可选：非数组按缺省处理；数组元素只接受非空字符串（链校验会进一步核对引用）。
    const dependsOn = Array.isArray(raw.dependsOn)
      ? raw.dependsOn.map(item => (typeof item === 'string' ? item.trim() : '')).filter(Boolean)
      : undefined;
    if (!stepId) errors.push(`计划第 ${index + 1} 步缺少 stepId`);
    else if (seen.has(stepId)) errors.push(`计划步骤 ID 重复：${stepId}`);
    if (!capabilityId) errors.push(`计划第 ${index + 1} 步缺少 capabilityId`);
    else if (!options.availableIds.includes(capabilityId)) {
      errors.push(`计划引用了未注册能力：${capabilityId}`);
    }
    if (!isPlainObject(args)) errors.push(`计划第 ${index + 1} 步 args 必须为对象`);
    if (!reason) errors.push(`计划第 ${index + 1} 步缺少 reason`);
    if (stepId) seen.add(stepId);
    if (stepId && capabilityId && isPlainObject(args) && reason) {
      normalized.push({ stepId, capabilityId, args, reason, ...(dependsOn ? { dependsOn } : {}) });
    }
  });
  if (errors.length > 0) return { ok: false, errors, code: 'PLAN_INVALID' };

  // 链式计划校验（dependsOn 顺序/环 + 占位符前向引用），执行前拒绝。
  const chainValidation = validateChainPlan(normalized);
  if (!chainValidation.ok) {
    return { ok: false, errors: chainValidation.errors, code: 'PLAN_INVALID' };
  }
  const planWithDeps = normalized.map(step => ({
    ...step,
    dependsOn: chainValidation.dependsOn[step.stepId] ?? []
  }));
  return { ok: true, plan: planWithDeps, errors: [] };
}

function normalizePrompt(prompt: string): string {
  return prompt.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** 确定性能力匹配：精确 > 输入包含关键词；并列时取更长的关键词，再按能力注册顺序稳定排序。 */
export function matchWorkflowCapability(prompt: string, allowedIds?: string[]): WorkflowCapability | null {
  const text = normalizePrompt(prompt);
  if (!text) return null;
  let best: { cap: WorkflowCapability; score: number; keywordLength: number } | null = null;
  for (const cap of listCapabilities()) {
    const allowed = !allowedIds || allowedIds.includes(cap.id);
    const candidates = allowed ? [cap.id, cap.title, ...cap.keywords] : [];
    for (const candidate of candidates) {
      const value = normalizePrompt(candidate);
      let score = 0;
      if (value === text) score = 3;
      else if (value && text.includes(value)) score = 2;
      const better =
        score > 0 && (!best || score > best.score || (score === best.score && value.length > best.keywordLength));
      if (better) best = { cap, score, keywordLength: value.length };
    }
  }
  return best ? best.cap : null;
}

function matchGroup(prompt: string, pattern: RegExp): string | undefined {
  const matched = pattern.exec(prompt);
  if (!matched) return undefined;
  const value = (matched[1] || '').trim();
  return value || undefined;
}

function extractLimit(prompt: string, max = 30): number | undefined {
  const matched = matchGroup(prompt, /(\d+)\s*条/) || matchGroup(prompt, /(?:最多|限制|limit)\s*[:：=]?\s*(\d+)/i);
  if (!matched) return undefined;
  const num = Number(matched);
  if (!Number.isInteger(num) || num < 1 || num > max) return undefined;
  return num;
}

/** 金额上限（元）：超过 1e12 视为误抽，不产出。 */
const MAX_AMOUNT = 1e12;

/** 中文/英文金额单位：w/k 后不得紧跟 ASCII 字母，避免把 “80000 words/kuai” 的首字母误当单位放大。 */
const AMOUNT_UNIT = '(?:万|千|[wk](?![A-Za-z]))';

/** 金额归一化：拒绝负数、非有限值与超上限，按万/千单位折算并保留两位小数。 */
function normalizeAmount(num: number, unit?: string): number | undefined {
  if (!Number.isFinite(num) || num < 0 || num > MAX_AMOUNT) return undefined;
  let value = num;
  if (unit === '万' || unit === 'w') value = num * 10000;
  else if (unit === '千' || unit === 'k') value = num * 1000;
  if (!Number.isFinite(value) || value > MAX_AMOUNT) return undefined;
  return Math.round(value * 100) / 100;
}

/**
 * 金额抽取：支持 amount=80000、金额 8万、预算 8 万、¥1,200、¥8万、裸 8万/8w/8k 等确定性写法。
 * 数字前若为负号（-8000元）不抽成正数；无法识别、负数或超上限返回 undefined。
 */
function extractAmount(prompt: string): number | undefined {
  // 负号前瞻：防止正则从 “-8000” 的数字位重新起匹配而丢掉负号。
  const keyed = new RegExp(
    `(?:amount|金额|预算|费用)\\s*[:：=]?\\s*(?<![-－])(-?[0-9][0-9,]*(?:\\.\\d+)?)\\s*(${AMOUNT_UNIT})?`,
    'i'
  ).exec(prompt);
  if (keyed) {
    const value = normalizeAmount(Number(keyed[1].replace(/,/g, '')), keyed[2]?.toLowerCase());
    if (value !== undefined) return value;
  }
  const currency = new RegExp(`[¥￥]\\s*(?<![-－])(-?[0-9][0-9,]*(?:\\.\\d+)?)\\s*(${AMOUNT_UNIT})?`).exec(prompt);
  if (currency) {
    const value = normalizeAmount(Number(currency[1].replace(/,/g, '')), currency[2]?.toLowerCase());
    if (value !== undefined) return value;
  }
  const bareUnit = new RegExp(`(?<![-－])(-?[0-9]+(?:\\.[0-9]+)?)\\s*(${AMOUNT_UNIT})`, 'i').exec(prompt);
  if (bareUnit) {
    const value = normalizeAmount(Number(bareUnit[1]), bareUnit[2]?.toLowerCase());
    if (value !== undefined) return value;
  }
  return undefined;
}

function extractFormKey(prompt: string): string | undefined {
  return matchGroup(prompt, /formKey\s*[:：=]?\s*([A-Za-z0-9_.:-]+)/i);
}

function extractRiskScore(prompt: string): number | undefined {
  // 数字边界防止从 1234 中截出 123；允许整值小数（如 85.5），不再截断成 85。
  const matched =
    matchGroup(prompt, /riskScore\s*[:：=]?\s*(?<!\d)(\d{1,3}(?:\.\d+)?)(?!\d)/i) ||
    matchGroup(prompt, /风险(?:分|评分)\s*[:：=]?\s*(?<!\d)(\d{1,3}(?:\.\d+)?)(?!\d)/);
  if (!matched) return undefined;
  const num = Number(matched);
  return Number.isFinite(num) && num >= 0 && num <= 100 ? num : undefined;
}

function extractInstanceId(prompt: string, contextRef?: WorkflowObjectRef): string | undefined {
  return (
    matchGroup(prompt, /instanceId\s*[:：=]?\s*([A-Za-z0-9_.:-]+)/i) ||
    matchGroup(prompt, /(?:实例|流程)\s*(?:ID|id|编号)\s*[:：=]?\s*([A-Za-z0-9_.:-]+)/) ||
    matchGroup(prompt, /实例\s+([A-Za-z0-9][A-Za-z0-9_.:-]*)/) ||
    (contextRef?.type === 'workflowInstance' ? contextRef.id : undefined)
  );
}

function extractPositiveInt(prompt: string): number | undefined {
  const matched =
    matchGroup(prompt, /\bid\s*[:：=]?\s*(\d+)\b/i) ||
    matchGroup(prompt, /(?:实例|任务|记录|模型)\s*(?:ID|id|编号)\s*[:：=]?\s*(\d+)/) ||
    matchGroup(prompt, /#\s*(\d+)/) ||
    matchGroup(prompt, /(?:^|[^\w])(\d+)(?:[^\w]|$)/);
  if (!matched) return undefined;
  const num = Number(matched);
  return Number.isInteger(num) && num >= 1 ? num : undefined;
}

function extractJsonObject(prompt: string): Record<string, unknown> | undefined {
  const start = prompt.indexOf('{');
  const end = prompt.lastIndexOf('}');
  if (start < 0 || end <= start) return undefined;
  try {
    const parsed: unknown = JSON.parse(prompt.slice(start, end + 1));
    return isPlainObject(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function extractJsonString(prompt: string): string | undefined {
  const start = prompt.indexOf('{');
  const end = prompt.lastIndexOf('}');
  if (start < 0 || end <= start) return undefined;
  const candidate = prompt.slice(start, end + 1);
  try {
    const parsed: unknown = JSON.parse(candidate);
    if (isPlainObject(parsed) || Array.isArray(parsed)) return candidate;
    return undefined;
  } catch {
    return undefined;
  }
}

function extractAfterKeyword(prompt: string, keywords: string[], stopPattern: RegExp): string | undefined {
  const lower = prompt.toLowerCase();
  let found: string | undefined;
  for (const keyword of keywords) {
    const index = lower.indexOf(keyword.toLowerCase());
    if (index >= 0 && !found) {
      let rest = prompt.slice(index + keyword.length).replace(/^[\s:：,，]+/, '');
      const stopMatch = stopPattern.exec(rest);
      if (stopMatch && stopMatch.index > 0) rest = rest.slice(0, stopMatch.index).trim();
      if (rest && rest.length <= 200 && !/^[a-z]+\s*[:：=]/i.test(rest)) found = rest;
    }
  }
  return found;
}

function extractStartTitle(prompt: string): string | undefined {
  const stop = /\s+(?:procId|procKey|title|businessType|variables|标题)\s*[:：=]/i;
  const keyed = /标题\s*[:：]\s*([\s\S]+)/.exec(prompt);
  if (keyed) {
    let rest = keyed[1].trim();
    const matched = stop.exec(rest);
    if (matched && matched.index > 0) rest = rest.slice(0, matched.index).trim();
    if (rest) return rest.slice(0, 200);
  }
  return extractAfterKeyword(prompt, ['发起流程', '新建流程', '提交申请', '发起申请'], stop);
}

type ArgsExtractor = (prompt: string, args: Record<string, unknown>, contextRef?: WorkflowObjectRef) => void;

function setArg(args: Record<string, unknown>, key: string, value: unknown): void {
  if (value !== undefined && value !== null && value !== '') args[key] = value;
}

const TASK_ID_KEYED = /taskId\s*[:：=]?\s*([A-Za-z0-9_.:-]+)/i;
const TASK_ID_LABEL = /(?:任务|待办)\s*(?:ID|id|编号)\s*[:：=]?\s*([A-Za-z0-9_.:-]+)/;
const TASK_ID_INLINE = /(?:任务|待办)\s+([A-Za-z0-9][A-Za-z0-9_.:-]*)/;
const TASK_ID_TOKEN = /\b(TASK[-_][A-Za-z0-9_.:-]+)/i;
const INST_ID_KEYED = /instId\s*[:：=]?\s*([A-Za-z0-9_.:-]+)/i;
const INST_ID_LABEL = /(?:实例|流程)\s*(?:ID|id|编号)\s*[:：=]?\s*([A-Za-z0-9_.:-]+)/;

function extractTaskId(prompt: string, contextRef?: WorkflowObjectRef): string | undefined {
  return (
    matchGroup(prompt, TASK_ID_KEYED) ||
    matchGroup(prompt, TASK_ID_LABEL) ||
    matchGroup(prompt, TASK_ID_INLINE) ||
    matchGroup(prompt, TASK_ID_TOKEN) ||
    (contextRef?.type === 'workflowTask' ? contextRef.id : undefined)
  );
}

function extractWithdrawInstId(prompt: string, contextRef?: WorkflowObjectRef): string | undefined {
  return (
    matchGroup(prompt, INST_ID_KEYED) ||
    matchGroup(prompt, INST_ID_LABEL) ||
    (contextRef?.type === 'workflowInstance' ? contextRef.id : undefined)
  );
}

function extractDetailInstId(prompt: string, contextRef?: WorkflowObjectRef): string | undefined {
  return (
    matchGroup(prompt, INST_ID_KEYED) ||
    matchGroup(prompt, INST_ID_LABEL) ||
    matchGroup(prompt, /查看流程详情\s+([A-Za-z0-9_.:-]+)/) ||
    matchGroup(prompt, /查看流程详情\s*[:：]\s*([A-Za-z0-9_.:-]+)/) ||
    (contextRef?.type === 'workflowInstance' ? contextRef.id : undefined)
  );
}

function collectJsonObjects(prompt: string): Record<string, unknown>[] {
  const objects: Record<string, unknown>[] = [];
  const re = /\{[\s\S]*?\}/g;
  let matched = re.exec(prompt);
  while (matched) {
    try {
      const parsed: unknown = JSON.parse(matched[0]);
      if (isPlainObject(parsed)) objects.push(parsed);
    } catch {
      /* 忽略非法片段 */
    }
    matched = re.exec(prompt);
  }
  return objects;
}

function extractListArgs(prompt: string, args: Record<string, unknown>): void {
  const limit = extractLimit(prompt);
  if (limit !== undefined) args.limit = limit;
}

function extractDetailArgs(prompt: string, args: Record<string, unknown>, contextRef?: WorkflowObjectRef): void {
  setArg(args, 'instId', extractDetailInstId(prompt, contextRef));
}

function extractStartArgs(prompt: string, args: Record<string, unknown>): void {
  setArg(args, 'title', extractStartTitle(prompt));
  setArg(args, 'procId', matchGroup(prompt, /procId\s*[:：=]?\s*([A-Za-z0-9_.:-]+)/i));
  setArg(args, 'procKey', matchGroup(prompt, /procKey\s*[:：=]?\s*([A-Za-z0-9_.:-]+)/i));
  setArg(args, 'businessType', matchGroup(prompt, /businessType\s*[:：=]?\s*([A-Za-z0-9_.:-]+)/i));
  const variables = extractJsonObject(prompt);
  if (variables) args.variables = variables;
}

function extractAiStepArgs(prompt: string, args: Record<string, unknown>): void {
  const goal =
    matchGroup(prompt, /goal\s*[:：=]?\s*([^\n]+)/i) ||
    matchGroup(prompt, /目标\s*[:：]\s*([^\n]+)/) ||
    extractAfterKeyword(
      prompt,
      ['ai 步骤委派', '流程 ai 步骤', '委派 agent 任务', '工作流 ai 步骤'],
      /\s+(?:goal|taskType|inputs|budgets)\s*[:：=]/i
    );
  setArg(args, 'goal', goal);
  setArg(args, 'taskType', matchGroup(prompt, /taskType\s*[:：=]?\s*([A-Za-z0-9_.:-]+)/i));
  const jsonObjects = collectJsonObjects(prompt);
  if (/inputs\s*[:：=]/i.test(prompt) && jsonObjects.length > 0) args.inputs = jsonObjects[0];
  if (/budgets\s*[:：=]/i.test(prompt) && jsonObjects.length > 1) args.budgets = jsonObjects[1];
}

function extractModelSaveArgs(prompt: string, args: Record<string, unknown>): void {
  setArg(args, 'modelJson', extractJsonString(prompt));
  if (/aiOriginated/i.test(prompt)) args.aiOriginated = true;
}

function extractModelStartArgs(prompt: string, args: Record<string, unknown>): void {
  setArg(args, 'instanceKey', matchGroup(prompt, /instanceKey\s*[:：=]?\s*([A-Za-z0-9_.:-]+)/i));
  setArg(args, 'modelKey', matchGroup(prompt, /modelKey\s*[:：=]?\s*([A-Za-z0-9_.:-]+)/i));
  const assignee = matchGroup(prompt, /(?:assignee|办理人|指派)\s*[:：=]?\s*(\d+)/i);
  setArg(args, 'assignee', assignee ? Number(assignee) : undefined);
  setArg(args, 'title', matchGroup(prompt, /标题\s*[:：]\s*([^\n]+)/));
}

function extractBizSaveArgs(prompt: string, args: Record<string, unknown>): void {
  const bizKey =
    matchGroup(prompt, /bizKey\s*[:：=]?\s*([A-Za-z0-9_.:-]+)/i) ||
    matchGroup(prompt, /业务\s*(?:Key|key|键)\s*[:：=]?\s*([A-Za-z0-9_.:-]+)/);
  setArg(args, 'bizKey', bizKey);
  setArg(args, 'payloadJson', extractJsonString(prompt));
  if (/aiOriginated/i.test(prompt)) args.aiOriginated = true;
}

function extractTaskApproveArgs(prompt: string, args: Record<string, unknown>, contextRef?: WorkflowObjectRef): void {
  setArg(args, 'taskId', extractTaskId(prompt, contextRef));
  setArg(args, 'opinion', matchGroup(prompt, /(?:opinion|意见)\s*[:：=]?\s*([^\n]+)/i));
}

function extractTaskRejectArgs(prompt: string, args: Record<string, unknown>, contextRef?: WorkflowObjectRef): void {
  setArg(args, 'taskId', extractTaskId(prompt, contextRef));
  setArg(args, 'opinion', matchGroup(prompt, /(?:opinion|意见|原因)\s*[:：=]?\s*([^\n]+)/i));
}

function extractTaskTransferArgs(prompt: string, args: Record<string, unknown>, contextRef?: WorkflowObjectRef): void {
  setArg(args, 'taskId', extractTaskId(prompt, contextRef));
  const targetUserId =
    matchGroup(prompt, /targetUserId\s*[:：=]?\s*([A-Za-z0-9_.:-]+)/i) ||
    matchGroup(prompt, /(?:转给|转办给|转交)\s*(\d+)/);
  setArg(args, 'targetUserId', targetUserId);
}

function extractWithdrawArgs(prompt: string, args: Record<string, unknown>, contextRef?: WorkflowObjectRef): void {
  setArg(args, 'instId', extractWithdrawInstId(prompt, contextRef));
  setArg(args, 'opinion', matchGroup(prompt, /(?:opinion|原因|意见)\s*[:：=]?\s*([^\n]+)/i));
}

function extractIdOnlyArgs(prompt: string, args: Record<string, unknown>): void {
  const id = extractPositiveInt(prompt);
  if (id !== undefined) args.id = id;
}

function extractDecideArgs(prompt: string, args: Record<string, unknown>): void {
  extractIdOnlyArgs(prompt, args);
  setArg(args, 'comment', matchGroup(prompt, /(?:comment|意见)\s*[:：=]?\s*([^\n]+)/i));
  setArg(args, 'decision', matchGroup(prompt, /decision\s*[:：=]?\s*([A-Za-z]+)/i));
}

function extractDecideTransferArgs(prompt: string, args: Record<string, unknown>): void {
  extractIdOnlyArgs(prompt, args);
  const target = matchGroup(prompt, /(?:toUserId|转给|转办给)\s*[:：=]?\s*(\d+)/i);
  setArg(args, 'toUserId', target ? Number(target) : undefined);
}

function extractActArgs(prompt: string, args: Record<string, unknown>): void {
  extractIdOnlyArgs(prompt, args);
  setArg(args, 'payloadJson', extractJsonString(prompt));
}

/* ---------------- W5 流程超级智能化：5 个 READ 能力抽取 ---------------- */

function extractFormPrefillArgs(prompt: string, args: Record<string, unknown>): void {
  // text 必填且来自用户原始输入全文，不做截断或二次编造
  setArg(args, 'text', prompt);
  setArg(args, 'formKey', extractFormKey(prompt));
  const limit = extractLimit(prompt, 20);
  if (limit !== undefined) args.limit = limit;
}

function extractPrecheckArgs(prompt: string, args: Record<string, unknown>): void {
  setArg(args, 'formKey', extractFormKey(prompt));
  const amount = extractAmount(prompt);
  if (amount !== undefined) args.amount = amount;
  setArg(
    args,
    'title',
    matchGroup(prompt, /title\s*[:：=]?\s*([^\s,，;；]+)/i) || matchGroup(prompt, /标题\s*[:：=]?\s*([^\n,，;；]+)/)
  );
  if (/formData\s*[:：=]/i.test(prompt)) {
    const formData = collectJsonObjects(prompt)[0];
    if (formData) args.formData = formData;
  }
}

function extractTaskBriefArgs(prompt: string, args: Record<string, unknown>, contextRef?: WorkflowObjectRef): void {
  setArg(args, 'taskId', extractTaskId(prompt, contextRef));
}

function extractHistoryRejectRate(prompt: string): number | undefined {
  // 带 % 一律除以 100（0.2% -> 0.002，20% -> 0.2）；不带 % 时仅接受 0~1 的比率，
  // 大于 1（如 “历史驳回率 1.5”）视为误抽，不产出，避免被当成 1.5%。
  const matched =
    /historyRejectRate\s*[:：=]?\s*(?<!\d)([0-9]+(?:\.[0-9]+)?)(?!\d)\s*(%)?/i.exec(prompt) ||
    /历史驳回率\s*[:：=]?\s*(?<!\d)([0-9]+(?:\.[0-9]+)?)(?!\d)\s*(%)?/.exec(prompt);
  if (!matched) return undefined;
  const num = Number(matched[1]);
  if (!Number.isFinite(num) || num < 0) return undefined;
  const hasPercent = matched[2] === '%';
  let rate: number | undefined;
  if (hasPercent) {
    rate = num / 100;
  } else if (num <= 1) {
    rate = num;
  }
  if (rate === undefined || rate > 1) return undefined;
  return Math.round(rate * 1000) / 1000;
}

const NEGATION_TWO_CHAR_PREFIXES = ['无需', '不需', '不要', '不用'];
const NEGATION_ONE_CHAR = ['不', '非', '未', '无', '勿', '别'];

/** 关键词前 1~2 字是否构成否定窗口；“非常”是肯定强调（非常紧急），不算否定。 */
function hasNegationWindow(prompt: string, keywordIndex: number): boolean {
  const before1 = prompt.slice(Math.max(0, keywordIndex - 1), keywordIndex);
  const before2 = prompt.slice(Math.max(0, keywordIndex - 2), keywordIndex);
  if (before2.endsWith('非常')) return false;
  if (NEGATION_TWO_CHAR_PREFIXES.some(word => before2.endsWith(word))) return true;
  return NEGATION_ONE_CHAR.includes(before1) || NEGATION_ONE_CHAR.some(ch => before2.includes(ch));
}

/** 显式 key=true|false 解析（必须带 :/：/= 分隔符）；未出现返回 undefined。 */
function extractExplicitBoolean(prompt: string, key: string): boolean | undefined {
  const matched = new RegExp(`${key}\\s*[:：=]\\s*(true|false)`, 'i').exec(prompt);
  if (!matched) return undefined;
  return matched[1].toLowerCase() === 'true';
}

/**
 * 中文布尔关键词抽取：命中且关键词前无否定窗口时为 true；
 * 被否定（不要跨组织 / 不紧急 / 非跨组织）或命中后置否定短语时为 false；未出现返回 undefined。
 */
function extractChineseFlag(
  prompt: string,
  keyword: RegExp,
  options?: { negativeAfter?: RegExp }
): boolean | undefined {
  const matched = keyword.exec(prompt);
  if (!matched) return undefined;
  if (hasNegationWindow(prompt, matched.index)) return false;
  if (options?.negativeAfter) {
    const after = prompt.slice(matched.index + matched[0].length, matched.index + matched[0].length + 12);
    if (options.negativeAfter.test(after)) return false;
  }
  return true;
}

function extractRouteEvaluateArgs(prompt: string, args: Record<string, unknown>): void {
  setArg(args, 'formKey', extractFormKey(prompt));
  const amount = extractAmount(prompt);
  if (amount !== undefined) args.amount = amount;
  const riskScore = extractRiskScore(prompt);
  if (riskScore !== undefined) args.riskScore = riskScore;
  const rejectRate = extractHistoryRejectRate(prompt);
  if (rejectRate !== undefined) args.historyRejectRate = rejectRate;

  // 显式 key=value 优先；显式 false 时即使句中出现“跨组织”也不得被中文匹配覆盖。
  const explicitCrossOrg = extractExplicitBoolean(prompt, 'crossOrg');
  if (explicitCrossOrg !== undefined) {
    args.crossOrg = explicitCrossOrg;
  } else {
    const crossOrg = extractChineseFlag(prompt, /跨组织/);
    if (crossOrg !== undefined) args.crossOrg = crossOrg;
  }

  const explicitUrgent = extractExplicitBoolean(prompt, 'urgent');
  if (explicitUrgent !== undefined) {
    args.urgent = explicitUrgent;
  } else {
    // “紧急程度一般/普通/较低”是程度弱化，不得置 true。
    const urgent = extractChineseFlag(prompt, /紧急/, {
      negativeAfter: /^\s*(?:程度)?\s*(?:一般|普通|较低|偏低|不高|很低|低)/
    });
    if (urgent !== undefined) args.urgent = urgent;
  }
}

function extractPostStatusArgs(prompt: string, args: Record<string, unknown>, contextRef?: WorkflowObjectRef): void {
  setArg(args, 'instanceId', extractInstanceId(prompt, contextRef));
  const limit = extractLimit(prompt, 50);
  if (limit !== undefined) args.limit = limit;
}

/* ---------------- W5 新增 3 个 handoffOnly 动作抽取（只导航不直调） ---------------- */

/** 原因/理由短语：支持 reason=…、原因：…、理由:…，截断到换行或常见分隔符。 */
function extractReason(prompt: string): string | undefined {
  return matchGroup(prompt, /(?:reason|原因|理由)\s*[:：=]\s*([^\n，,；;]+)/i);
}

function extractAutoApproveApplyArgs(
  prompt: string,
  args: Record<string, unknown>,
  contextRef?: WorkflowObjectRef
): void {
  setArg(args, 'taskId', extractTaskId(prompt, contextRef));
  const explicitDryRun = extractExplicitBoolean(prompt, 'dryRun');
  if (explicitDryRun !== undefined) {
    args.dryRun = explicitDryRun;
  } else if (/(?:dryRun|预演|只算不写)/i.test(prompt)) {
    args.dryRun = true;
  }
  setArg(args, 'reason', extractReason(prompt));
  // 句中出现金额数字时复用统一金额抽取（金额/预算/¥/万单位），taskId 等编号不会被误抽。
  const amount = extractAmount(prompt);
  if (amount !== undefined) args.amount = amount;
}

function extractAutoApproveRollbackArgs(prompt: string, args: Record<string, unknown>): void {
  const recordId =
    matchGroup(prompt, /recordId\s*[:：=]?\s*([A-Za-z0-9_-]+)/i) || matchGroup(prompt, /记录[号 ]*([A-Za-z0-9_-]+)/);
  setArg(args, 'recordId', recordId);
  setArg(args, 'reason', extractReason(prompt));
}

function extractPostDispatchArgs(prompt: string, args: Record<string, unknown>, contextRef?: WorkflowObjectRef): void {
  const instanceId =
    matchGroup(prompt, /instanceId\s*[:：=]?\s*([\w-]+)/i) ||
    matchGroup(prompt, /实例[号 ]*([\w-]+)/) ||
    (contextRef?.type === 'workflowInstance' ? contextRef.id : undefined);
  setArg(args, 'instanceId', instanceId);
  setArg(args, 'taskId', extractTaskId(prompt, contextRef));
  const limitMatched = /(?:limit|条数|前)\s*[:：=]?\s*(\d+)/i.exec(prompt) || /(\d+)\s*条/.exec(prompt);
  if (limitMatched) {
    const limit = Number(limitMatched[1]);
    if (Number.isInteger(limit) && limit >= 1 && limit <= 50) args.limit = limit;
  }
}

const ARG_EXTRACTORS: Record<string, ArgsExtractor> = {
  'workflow.todo.list': extractListArgs,
  'workflow.done.list': extractListArgs,
  'workflow.initiated.list': extractListArgs,
  'workflow.inst.detail': extractDetailArgs,
  'workflow.instance.start': extractStartArgs,
  'workflow.ai.step': extractAiStepArgs,
  'd30101.save': extractModelSaveArgs,
  'd30102.start': extractModelStartArgs,
  'd30103.save': extractBizSaveArgs,
  'workflow.task.approve': extractTaskApproveArgs,
  'workflow.task.reject': extractTaskRejectArgs,
  'workflow.task.transfer': extractTaskTransferArgs,
  'workflow.instance.withdraw': extractWithdrawArgs,
  'd30101.publish': extractIdOnlyArgs,
  'd30102.decide': extractDecideArgs,
  'd30102.transfer': extractDecideTransferArgs,
  'd30103.act': extractActArgs,
  'workflow.form.prefill': extractFormPrefillArgs,
  'workflow.precheck': extractPrecheckArgs,
  'workflow.task.brief': extractTaskBriefArgs,
  'workflow.route.evaluate': extractRouteEvaluateArgs,
  'workflow.post.status': extractPostStatusArgs,
  'workflow.autoapprove.apply': extractAutoApproveApplyArgs,
  'workflow.autoapprove.rollback': extractAutoApproveRollbackArgs,
  'workflow.post.dispatch': extractPostDispatchArgs
};

/** 按能力抽取已登记入参；缺失的必填项不臆造，由运行时输入校验给出明确失败与经典页出口。 */
export function extractWorkflowArgs(
  capability: WorkflowCapability,
  rawPrompt: string,
  input: PlannerInput
): Record<string, unknown> {
  const args: Record<string, unknown> = {};
  const extractor = ARG_EXTRACTORS[capability.id];
  if (extractor) extractor(rawPrompt.trim(), args, input.context?.objectRef);
  return args;
}

export class DeterministicWorkflowPlanner implements AgentPlanner {
  readonly id = DETERMINISTIC_PLANNER_ID;

  // 确定性 Planner 无实例状态，纯函数式 plan 满足 AgentPlanner 接口
  // eslint-disable-next-line class-methods-use-this
  readonly plan = (input: PlannerInput): AgentPlanStep[] => {
    const prompt = String(input?.prompt ?? '').trim();
    if (!prompt) return [];
    const allowedIds = input.capabilities?.map(item => item.id);
    const capability = matchWorkflowCapability(prompt, allowedIds);
    if (!capability) return [];
    const args = extractWorkflowArgs(capability, prompt, input);
    return [
      {
        stepId: 's1',
        capabilityId: capability.id,
        args,
        reason: `确定性规则匹配：用户请求「${prompt.slice(0, 60)}」命中已登记能力 ${capability.id}（${capability.title}）`
      }
    ];
  };
}

export function createDeterministicWorkflowPlanner(): DeterministicWorkflowPlanner {
  return new DeterministicWorkflowPlanner();
}
