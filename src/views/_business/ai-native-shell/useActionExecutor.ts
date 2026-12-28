/**
 * 动态界面动作执行器：串起 /action/invoke 与 /action/hitl/{hitlId}/confirm 的完整闭环。
 * 仅维护前端交互态（执行中/待确认/回执）；授权、风险、幂等与写入由后端 Action Gateway 决策。
 * 20261228-chenweihua STUDIO-FE-06：回执补齐 invocationId / eventsPublished / idempotentReplay / confirmCode / errorCode；
 * 确认超时与失败如实回显并给出转人工提示，不自动重试写操作。
 */
import { ref } from 'vue';
import {
  type ActionConfirmCard,
  type ActionInvokeResult,
  confirmActionHitl,
  createActionRequestKey,
  invokeAction
} from '@/service/api/ai-action';

export interface PendingActionConfirmation {
  action: string;
  args: Record<string, unknown>;
  requestKey: string;
  hitlId: number | string;
  confirmCode: string;
  risk?: string;
  state?: string;
  dualReviewRequired: boolean;
  confirmCard?: ActionConfirmCard;
  /** 20261228-chenweihua STUDIO-FE-06：确认单过期时间（网关原样透传，用于超时提示） */
  expireTime?: string;
  /** 20261228-chenweihua STUDIO-FE-06：待确认调用单号（网关 pendingResult 返回） */
  invocationId?: number | string;
}

export interface ActionReceipt {
  status: string;
  message: string;
  invocationId?: number | string;
  hitlId?: number | string;
  result?: Record<string, unknown>;
  /** 20261227-chenweihua：本次调用的幂等键即网关调用单 trace_id，失败转人工时随上下文携带。 */
  requestKey?: string;
  /** 20261228-chenweihua STUDIO-FE-06：网关声明事件发布回执（SUCCESS 时由 Event Backbone Outbox 返回） */
  eventsPublished?: string[];
  /** 20261228-chenweihua STUDIO-FE-06：同 requestKey 幂等重放标记 */
  idempotentReplay?: boolean;
  /** 20261228-chenweihua STUDIO-FE-06：确认状态（CONFIRMED / NOT_REQUIRED） */
  confirmation?: string;
  /** 20261228-chenweihua STUDIO-FE-06：确认码（待确认或确认执行后由网关透传） */
  confirmCode?: string;
  risk?: string;
  state?: string;
  /** 20261228-chenweihua STUDIO-FE-06：错误码（网关 code 或异常 message 前缀 [CODE]） */
  errorCode?: string;
}

const ACTION_ERROR_PREFIX = /^\[([A-Z0-9_]+)\]\s*([\s\S]*)$/;

export interface ParsedActionError {
  code?: string;
  message: string;
}

/** 20261228-chenweihua STUDIO-FE-06：从异常文案解析网关错误码（形如 [ACTION_CONFIRM_EXPIRED] 说明） */
/**
 * 20261228-chenweihua：后端业务失败（HTTP 200 + code 非成功）经请求层抛出 AxiosError，
 * 其 message 固定为英文占位「the backend request error」，真实失败原因/错误码在 response.data.msg；
 * 优先取 response.data.msg，再退回 Error.message / 字符串，避免抽屉把占位文案当失败原因展示。
 */
function extractActionErrorText(error: unknown): string {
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

export function parseActionError(error: unknown): ParsedActionError {
  const raw = extractActionErrorText(error);
  const textValue = raw.trim();
  if (!textValue) return { message: '未知错误' };
  const matched = ACTION_ERROR_PREFIX.exec(textValue);
  if (matched) {
    return { code: matched[1], message: matched[2].trim() || textValue };
  }
  return { message: textValue };
}

/** 20261228-chenweihua STUDIO-FE-06：超时类错误码（确认过期/调用超时）统一转人工 */
export function isTimeoutActionError(code?: string): boolean {
  if (!code) return false;
  return code.includes('EXPIRED') || code.includes('TIMEOUT');
}

function readEventsPublished(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function successMessage(action: string, res: ActionInvokeResult): string {
  const replay = res.idempotentReplay ? '（幂等重放）' : '';
  const id = res.invocationId !== undefined && res.invocationId !== null ? `，调用单 ${res.invocationId}` : '';
  return `动作 ${action} 执行成功${id}${replay}`;
}

function failedMessage(action: string, code?: string, message?: string): string {
  const prefix = code ? `[${code}] ` : '';
  return `动作 ${action} 执行被拒绝：${prefix}${message || '未返回原因'}`;
}

function optionalText(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  const text = String(value);
  if (!text) return undefined;
  return text;
}

function resultToReceipt(action: string, res: ActionInvokeResult, requestKey?: string): ActionReceipt {
  const events = readEventsPublished(res.eventsPublished);
  const confirmCode = optionalText(res.confirmCode);
  if (res.status === 'SUCCESS') {
    const resultRecord =
      res.result && typeof res.result === 'object' && !Array.isArray(res.result)
        ? (res.result as Record<string, unknown>)
        : undefined;
    const resultEvents = resultRecord ? readEventsPublished(resultRecord.eventsPublished) : [];
    return {
      status: 'SUCCESS',
      message: successMessage(action, res),
      invocationId: res.invocationId,
      result: res.result,
      requestKey,
      eventsPublished: events.length > 0 ? events : resultEvents,
      idempotentReplay: res.idempotentReplay === true,
      confirmation: optionalText(res.confirmation),
      confirmCode,
      risk: optionalText(res.risk)
    };
  }
  if (res.status === 'FAILED') {
    return {
      status: 'FAILED',
      message: failedMessage(action, res.code, res.message),
      requestKey,
      errorCode: optionalText(res.code) || 'ACTION_FAILED',
      risk: optionalText(res.risk)
    };
  }
  return {
    status: res.status,
    message: res.message || `动作 ${action} 返回状态 ${res.status}`,
    invocationId: res.invocationId,
    requestKey,
    eventsPublished: events,
    idempotentReplay: res.idempotentReplay === true,
    confirmation: optionalText(res.confirmation),
    confirmCode,
    risk: optionalText(res.risk),
    state: optionalText(res.state),
    errorCode: optionalText(res.code)
  };
}

export function useActionExecutor() {
  const executing = ref(false);
  const pending = ref<PendingActionConfirmation | null>(null);
  const receipt = ref<ActionReceipt | null>(null);

  async function execute(action: string, args: Record<string, unknown> = {}): Promise<ActionReceipt | null> {
    if (!action || action === 'none') {
      receipt.value = { status: 'SKIPPED', message: '该按钮未绑定可执行动作' };
      return receipt.value;
    }
    if (executing.value) return receipt.value;
    executing.value = true;
    pending.value = null;
    receipt.value = null;
    const requestKey = createActionRequestKey(action);
    try {
      const res = await invokeAction({ action, args, requestKey });
      if (res.status === 'PENDING_CONFIRMATION' && res.hitlId !== undefined && res.hitlId !== null) {
        pending.value = {
          action,
          args,
          requestKey,
          hitlId: res.hitlId,
          confirmCode: String(res.confirmCode || ''),
          risk: optionalText(res.risk),
          state: optionalText(res.state),
          dualReviewRequired: Boolean(res.dualReviewRequired),
          confirmCard: res.confirmCard,
          expireTime: optionalText(res.expireTime),
          invocationId: res.invocationId
        };
        receipt.value = {
          status: 'PENDING_CONFIRMATION',
          message: `动作 ${action} 需要人工确认（确认单 ${res.hitlId}${res.risk ? `，风险 ${res.risk}` : ''}）`,
          hitlId: res.hitlId,
          invocationId: res.invocationId,
          confirmCode: String(res.confirmCode || ''),
          risk: optionalText(res.risk),
          state: optionalText(res.state),
          requestKey
        };
      } else {
        receipt.value = resultToReceipt(action, res, requestKey);
      }
      return receipt.value;
    } catch (error) {
      const parsed = parseActionError(error);
      const timeout = isTimeoutActionError(parsed.code);
      const codePrefix = parsed.code ? `[${parsed.code}] ` : '';
      receipt.value = {
        status: timeout ? 'TIMEOUT' : 'FAILED',
        message: timeout
          ? `动作 ${action} 调用超时：${codePrefix}${parsed.message}（可前往传统编辑器手动处理或重试，系统不会自动重试写操作）`
          : `动作 ${action} 执行失败：${codePrefix}${parsed.message}`,
        requestKey,
        errorCode: parsed.code
      };
      return receipt.value;
    } finally {
      executing.value = false;
    }
  }

  async function approvePending(): Promise<ActionReceipt | null> {
    const item = pending.value;
    if (!item || executing.value) return receipt.value;
    executing.value = true;
    try {
      const confirmed = await confirmActionHitl(item.hitlId, 'APPROVE', item.dualReviewRequired);
      if (confirmed.state !== 'APPROVED') {
        pending.value = null;
        receipt.value = {
          status: 'PENDING_REVIEW',
          message: `已登记一级确认（${confirmed.state || 'WAIT_DUAL_REVIEW'}），等待其他审批人完成二级复核`,
          hitlId: item.hitlId,
          invocationId: item.invocationId,
          requestKey: item.requestKey
        };
        return receipt.value;
      }
      const res = await invokeAction({
        action: item.action,
        args: item.args,
        requestKey: item.requestKey,
        confirmCode: item.confirmCode
      });
      pending.value = null;
      const successReceipt = resultToReceipt(item.action, res, item.requestKey);
      receipt.value = {
        ...successReceipt,
        hitlId: successReceipt.hitlId ?? item.hitlId,
        confirmCode: successReceipt.confirmCode ?? (item.confirmCode || undefined)
      };
      return receipt.value;
    } catch (error) {
      const parsed = parseActionError(error);
      if (isTimeoutActionError(parsed.code)) {
        pending.value = null;
        receipt.value = {
          status: 'TIMEOUT',
          message: `确认超时已升级人工处理：${parsed.message}（可前往传统编辑器手动处理或重新发起，系统不会自动重试写操作）`,
          hitlId: item.hitlId,
          requestKey: item.requestKey,
          errorCode: parsed.code
        };
        return receipt.value;
      }
      const codePrefix = parsed.code ? `[${parsed.code}] ` : '';
      receipt.value = {
        status: 'FAILED',
        message: `确认失败：${codePrefix}${parsed.message}（可前往传统编辑器手动处理或重试，系统不会自动重试写操作）`,
        hitlId: item.hitlId,
        requestKey: item.requestKey,
        errorCode: parsed.code
      };
      return receipt.value;
    } finally {
      executing.value = false;
    }
  }

  async function rejectPending(): Promise<ActionReceipt | null> {
    const item = pending.value;
    if (!item || executing.value) return receipt.value;
    executing.value = true;
    try {
      await confirmActionHitl(item.hitlId, 'REJECT');
      pending.value = null;
      receipt.value = {
        status: 'REJECTED',
        message: `已拒绝动作 ${item.action}，未产生业务写入`,
        hitlId: item.hitlId,
        requestKey: item.requestKey
      };
      return receipt.value;
    } catch (error) {
      const parsed = parseActionError(error);
      const codePrefix = parsed.code ? `[${parsed.code}] ` : '';
      receipt.value = {
        status: 'FAILED',
        message: `拒绝确认失败：${codePrefix}${parsed.message}`,
        requestKey: item.requestKey,
        errorCode: parsed.code
      };
      return receipt.value;
    } finally {
      executing.value = false;
    }
  }

  function reset(): void {
    pending.value = null;
    receipt.value = null;
  }

  return { executing, pending, receipt, execute, approvePending, rejectPending, reset };
}
