/**
 * 流程域确定性 Planner（workflow-deterministic-rule-v1，纯 TS）。
 * 只做「用户输入 → 已登记能力」的确定性匹配与实体抽取，不调用模型、不猜测业务数据；
 * 未匹配到能力时返回空计划，由运行时输出无数据/无匹配提示与传统视图入口。
 */
import { listCapabilities } from '../capabilities/registry';
import type { WorkflowCapability } from '../capabilities/types';
import type { WorkflowObjectRef } from '../semantic/objects';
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
      normalized.push({ stepId, capabilityId, args, reason });
    }
  });
  if (errors.length > 0) return { ok: false, errors, code: 'PLAN_INVALID' };
  return { ok: true, plan: normalized, errors: [] };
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

function extractLimit(prompt: string): number | undefined {
  const matched = matchGroup(prompt, /(\d+)\s*条/) || matchGroup(prompt, /(?:最多|限制|limit)\s*[:：=]?\s*(\d+)/i);
  if (!matched) return undefined;
  const num = Number(matched);
  if (!Number.isInteger(num) || num < 1 || num > 30) return undefined;
  return num;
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
const INST_ID_KEYED = /instId\s*[:：=]?\s*([A-Za-z0-9_.:-]+)/i;
const INST_ID_LABEL = /(?:实例|流程)\s*(?:ID|id|编号)\s*[:：=]?\s*([A-Za-z0-9_.:-]+)/;

function extractTaskId(prompt: string, contextRef?: WorkflowObjectRef): string | undefined {
  return (
    matchGroup(prompt, TASK_ID_KEYED) ||
    matchGroup(prompt, TASK_ID_LABEL) ||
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
  'd30103.act': extractActArgs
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
