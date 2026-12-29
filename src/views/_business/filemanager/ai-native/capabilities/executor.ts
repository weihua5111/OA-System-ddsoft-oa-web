/**
 * 文件域能力执行器（20261228-chenweihua）。
 * 全部真实动作统一经 @/service/api/ai-action 调用 /action/invoke 与 /action/hitl/{hitlId}/confirm；
 * handoffOnly 的 L4 动作绝不调用网关，只输出审批卡与经典深链。
 */
import {
  type ActionInvokeResult,
  confirmActionHitl,
  createActionRequestKey,
  invokeAction
} from '@/service/api/ai-action';
import type { FileCapability } from './types';
import { validateFileCapabilityInput } from './registry';
import { buildHandoffResult, projectReadResult } from './projection';

const ACTION_ERROR_PREFIX = /^\[([A-Z0-9_]+)\]\s*([\s\S]*)$/;

export class FileActionError extends Error {
  code: string;
  retryable: boolean;

  constructor(code: string, message: string, retryable = true) {
    super(message);
    this.name = 'FileActionError';
    this.code = code;
    this.retryable = retryable;
  }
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

export function parseFileActionError(error: unknown): { code?: string; message: string } {
  if (error instanceof FileActionError) return { code: error.code, message: error.message };
  const raw = extractErrorText(error).trim();
  if (!raw) return { message: '未知错误' };
  const matched = ACTION_ERROR_PREFIX.exec(raw);
  if (matched) return { code: matched[1], message: matched[2].trim() || raw };
  return { message: raw };
}

export function normalizeFileActionError(error: unknown, fallbackCode: string): FileActionError {
  if (error instanceof FileActionError) return error;
  const parsed = parseFileActionError(error);
  const timeout = Boolean(parsed.code && (parsed.code.includes('EXPIRED') || parsed.code.includes('TIMEOUT')));
  const code = parsed.code || (timeout ? 'ACTION_TIMEOUT' : fallbackCode);
  const prefix = parsed.code ? `[${parsed.code}] ` : '';
  const suffix = timeout ? '（系统不会自动重试写操作，可前往传统视图手动处理）' : '';
  return new FileActionError(code, `${prefix}${parsed.message}${suffix}`, true);
}

export function createFileRequestKey(capabilityId: string): string {
  return createActionRequestKey(capabilityId);
}

/** 只读能力执行：输入校验 → 真实 /action/invoke → 投影为受控 Blocks。 */
export async function executeReadFileCapability(
  capability: FileCapability,
  rawArgs: Record<string, unknown> = {}
): Promise<ReturnType<typeof projectReadResult> & { traceId?: string }> {
  const validation = validateFileCapabilityInput(capability, rawArgs);
  if (!validation.ok) {
    throw new FileActionError('INVALID_INPUT', `能力 ${capability.id} 输入校验失败：${validation.errors.join('；')}`, false);
  }
  const args = validation.args;
  const requestKey = createFileRequestKey(capability.id);
  let res: ActionInvokeResult;
  try {
    res = await invokeAction({ action: capability.id, args, requestKey });
  } catch (error) {
    throw normalizeFileActionError(error, 'ACTION_ERROR');
  }
  if (res.status === 'SUCCESS') {
    const projected = projectReadResult(capability.id, res.result, args);
    const traceSource = res.traceId !== undefined ? res.traceId : res.invocationId;
    const traceId = traceSource !== undefined ? String(traceSource) : undefined;
    return { ...projected, traceId };
  }
  const prefix = res.code ? `[${res.code}] ` : '';
  throw new FileActionError(
    res.code || res.status || 'ACTION_FAILED',
    `${prefix}${res.message || `动作返回状态 ${res.status}`}`,
    true
  );
}

/** 写能力统一执行入口：handoffOnly 直接生成审批卡；WRITE 必须经运行时确认流。 */
export function executeFileCapability(
  capability: FileCapability,
  rawArgs: Record<string, unknown> = {}
): Promise<ReturnType<typeof projectReadResult>> {
  if (capability.handoffOnly) return Promise.resolve(buildHandoffResult(capability, rawArgs));
  if (capability.kind === 'READ') return executeReadFileCapability(capability, rawArgs);
  return Promise.reject(
    new FileActionError('WRITE_REQUIRES_APPROVAL', `写能力 ${capability.id} 必须经确认与审批流程执行`, false)
  );
}

/** 写能力首次提交：由网关决定直接成功或返回 PENDING_CONFIRMATION 确认单。 */
export async function invokeFileWriteForConfirmation(
  capability: FileCapability,
  args: Record<string, unknown>,
  requestKey: string
): Promise<ActionInvokeResult> {
  try {
    return await invokeAction({ action: capability.id, args, requestKey });
  } catch (error) {
    throw normalizeFileActionError(error, 'ACTION_INVOKE_ERROR');
  }
}

/** 确认单批准后携带 confirmCode 重放同一 requestKey，驱动原调用单执行一次。 */
export async function invokeFileWriteWithConfirmCode(
  capability: FileCapability,
  args: Record<string, unknown>,
  options: { requestKey: string; confirmCode: string }
): Promise<ActionInvokeResult> {
  try {
    return await invokeAction({
      action: capability.id,
      args,
      requestKey: options.requestKey,
      confirmCode: options.confirmCode
    });
  } catch (error) {
    throw normalizeFileActionError(error, 'ACTION_CONFIRM_ERROR');
  }
}

/** 人工确认单决策：APPROVE / REJECT（非 APPROVE 不产生业务写入）。 */
export async function confirmFileHitl(
  hitlId: number | string,
  decision: 'APPROVE' | 'REJECT',
  dualReview = false
): Promise<{ hitlId?: number | string; action?: string; state?: string; risk?: string }> {
  try {
    return await confirmActionHitl(hitlId, decision, dualReview);
  } catch (error) {
    throw normalizeFileActionError(error, 'ACTION_HITL_ERROR');
  }
}
