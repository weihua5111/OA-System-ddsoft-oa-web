/**
 * 流程域能力执行器（纯 TS，不依赖 Vue/DOM）。
 * 所有真实动作统一经 @/service/api/ai-action 调用 /action/invoke 与 /action/hitl/{hitlId}/confirm；
 * agent_allowed=false 的 L3 动作 handoffOnly，绝不调用 /action/invoke。
 */
import {
  type ActionInvokeResult,
  confirmActionHitl,
  createActionRequestKey,
  invokeAction
} from '@/service/api/ai-action';
import type { CapabilityResult, WorkflowCapability } from './types';
import { validateCapabilityInput } from './registry';
import { buildHandoffResult, projectReadResult } from './projection';

const ACTION_ERROR_PREFIX = /^\[([A-Z0-9_]+)\]\s*([\s\S]*)$/;

export class WorkflowActionError extends Error {
  code: string;
  retryable: boolean;

  constructor(code: string, message: string, retryable = true) {
    super(message);
    this.name = 'WorkflowActionError';
    this.code = code;
    this.retryable = retryable;
  }
}

export interface ParsedWorkflowActionError {
  code?: string;
  message: string;
}

export type WorkflowInvokeResult = ActionInvokeResult;

export interface WorkflowHitlResult {
  hitlId?: number | string;
  action?: string;
  state?: string;
  risk?: string;
}

function extractErrorText(error: unknown): string {
  if (typeof error === 'string') return error;
  if (!error || typeof error !== 'object') return '';
  const e = error as {
    message?: unknown;
    response?: { data?: { msg?: unknown; message?: unknown } };
    data?: { msg?: unknown; message?: unknown };
  };
  for (const candidate of [e.response?.data?.msg, e.response?.data?.message, e.data?.msg, e.message]) {
    if (typeof candidate === 'string' && candidate.trim()) return candidate;
  }
  return '';
}

/** 从异常文案解析网关错误码（形如 [ACTION_CONFIRM_EXPIRED] 说明）；响应体 msg 优先于占位 message。 */
export function parseWorkflowActionError(error: unknown): ParsedWorkflowActionError {
  if (error instanceof WorkflowActionError) return { code: error.code, message: error.message };
  const raw = extractErrorText(error).trim();
  if (!raw) return { message: '未知错误' };
  const matched = ACTION_ERROR_PREFIX.exec(raw);
  if (matched) return { code: matched[1], message: matched[2].trim() || raw };
  return { message: raw };
}

export function isTimeoutWorkflowError(code?: string): boolean {
  if (!code) return false;
  return code.includes('EXPIRED') || code.includes('TIMEOUT');
}

function normalizeError(error: unknown, fallbackCode: string): WorkflowActionError {
  if (error instanceof WorkflowActionError) return error;
  const parsed = parseWorkflowActionError(error);
  const timeout = isTimeoutWorkflowError(parsed.code);
  const code = parsed.code || (timeout ? 'ACTION_TIMEOUT' : fallbackCode);
  const prefix = parsed.code ? `[${parsed.code}] ` : '';
  const suffix = timeout ? '（系统不会自动重试写操作，可前往经典页面手动处理）' : '';
  return new WorkflowActionError(code, `${prefix}${parsed.message}${suffix}`, true);
}

export function createWorkflowRequestKey(capabilityId: string): string {
  return createActionRequestKey(capabilityId);
}

/** 非 SUCCESS 响应统一抛错（FAILED 与未知状态分别给码与中文前缀）。 */
function assertInvokeSuccess(res: ActionInvokeResult): void {
  if (res.status === 'SUCCESS') return;
  const prefix = res.code ? `[${res.code}] ` : '';
  if (res.status === 'FAILED') {
    throw new WorkflowActionError(res.code || 'ACTION_FAILED', `${prefix}${res.message || '动作执行被拒绝'}`, true);
  }
  throw new WorkflowActionError(
    res.code || res.status || 'ACTION_UNKNOWN',
    `${prefix}${res.message || `动作返回状态 ${res.status}`}`,
    true
  );
}

/** 装配只读成功结果：投影块 + traceId + 链式原始载荷 + LLM advisory 防御式透传。 */
function buildReadSuccessResult(projected: CapabilityResult, res: ActionInvokeResult): CapabilityResult {
  const invocationId =
    res.invocationId !== undefined && res.invocationId !== null ? String(res.invocationId) : undefined;
  const rawResult =
    res.result && typeof res.result === 'object' && !Array.isArray(res.result)
      ? (res.result as Record<string, unknown>)
      : undefined;
  const advisory = rawResult ?? {};
  return {
    ...projected,
    traceId: res.traceId !== undefined ? String(res.traceId) : invocationId,
    ...(rawResult ? { rawResult } : {}),
    ...(advisory.llm !== undefined ? { llm: advisory.llm as CapabilityResult['llm'] } : {}),
    ...(advisory.llmReview !== undefined ? { llmReview: advisory.llmReview as CapabilityResult['llmReview'] } : {}),
    ...(Array.isArray(advisory.modelSuggestions)
      ? { modelSuggestions: advisory.modelSuggestions as CapabilityResult['modelSuggestions'] }
      : {})
  };
}

/** 只读能力执行：输入校验 → 真实 /action/invoke → 投影为受控 Blocks。 */
export async function executeReadCapability(
  capability: WorkflowCapability,
  rawArgs: Record<string, unknown> = {}
): Promise<CapabilityResult> {
  const validation = validateCapabilityInput(capability, rawArgs);
  if (!validation.ok) {
    throw new WorkflowActionError(
      'INVALID_INPUT',
      `能力 ${capability.id} 输入校验失败：${validation.errors.join('；')}`,
      false
    );
  }
  const args = validation.args;
  const requestKey = createWorkflowRequestKey(capability.id);
  let res: ActionInvokeResult;
  try {
    res = await invokeAction({ action: capability.id, args, requestKey });
  } catch (error) {
    throw normalizeError(error, 'ACTION_ERROR');
  }

  assertInvokeSuccess(res);
  const projected = projectReadResult(capability.id, res.result, args);
  return buildReadSuccessResult(projected, res);
}

/** 能力统一执行入口：handoffOnly 直接生成审批卡与经典页深链（不触网），WRITE 必须走运行时审批流。 */
export function executeCapability(
  capability: WorkflowCapability,
  rawArgs: Record<string, unknown> = {}
): Promise<CapabilityResult> {
  if (capability.handoffOnly) {
    return Promise.resolve(buildHandoffResult(capability, rawArgs));
  }
  if (capability.kind === 'READ') {
    return executeReadCapability(capability, rawArgs);
  }
  return Promise.reject(
    new WorkflowActionError('WRITE_REQUIRES_APPROVAL', `写能力 ${capability.id} 必须经确认与审批流程执行`, false)
  );
}

/** 写能力首次提交：由网关决定直接成功或返回 PENDING_CONFIRMATION 确认单。 */
export async function invokeWriteForConfirmation(
  capability: WorkflowCapability,
  args: Record<string, unknown>,
  requestKey: string
): Promise<ActionInvokeResult> {
  try {
    return await invokeAction({ action: capability.id, args, requestKey });
  } catch (error) {
    throw normalizeError(error, 'ACTION_INVOKE_ERROR');
  }
}

/** 确认单审批通过后携带 confirmCode 重放同一 requestKey，驱动原调用单执行（仅一次）。 */
export async function invokeWriteWithConfirmCode(
  capability: WorkflowCapability,
  args: Record<string, unknown>,
  options: { requestKey: string; confirmCode: string }
): Promise<ActionInvokeResult> {
  try {
    const { requestKey, confirmCode } = options;
    return await invokeAction({ action: capability.id, args, requestKey, confirmCode });
  } catch (error) {
    throw normalizeError(error, 'ACTION_CONFIRM_ERROR');
  }
}

/** 人工确认单决策：APPROVE / REJECT（非 APPROVE 不产生业务写入）。 */
export async function confirmWorkflowHitl(
  hitlId: number | string,
  decision: 'APPROVE' | 'REJECT',
  dualReview = false
): Promise<WorkflowHitlResult> {
  try {
    return await confirmActionHitl(hitlId, decision, dualReview);
  } catch (error) {
    throw normalizeError(error, 'ACTION_HITL_ERROR');
  }
}
