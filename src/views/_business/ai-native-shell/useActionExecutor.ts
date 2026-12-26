/**
 * 动态界面动作执行器：串起 /action/invoke 与 /action/hitl/{hitlId}/confirm 的完整闭环。
 * 仅维护前端交互态（执行中/待确认/回执）；授权、风险、幂等与写入由后端 Action Gateway 决策。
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
}

export interface ActionReceipt {
  status: string;
  message: string;
  invocationId?: number | string;
  hitlId?: number | string;
  result?: Record<string, unknown>;
  /** 20261227-chenweihua：本次调用的幂等键即网关调用单 trace_id，失败转人工时随上下文携带。 */
  requestKey?: string;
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

function resultToReceipt(action: string, res: ActionInvokeResult, requestKey?: string): ActionReceipt {
  if (res.status === 'SUCCESS') {
    return {
      status: 'SUCCESS',
      message: successMessage(action, res),
      invocationId: res.invocationId,
      result: res.result,
      requestKey
    };
  }
  if (res.status === 'FAILED') {
    return { status: 'FAILED', message: failedMessage(action, res.code, res.message), requestKey };
  }
  return { status: res.status, message: `动作 ${action} 返回状态 ${res.status}`, requestKey };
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
          risk: res.risk,
          state: res.state,
          dualReviewRequired: Boolean(res.dualReviewRequired),
          confirmCard: res.confirmCard
        };
        receipt.value = {
          status: 'PENDING_CONFIRMATION',
          message: `动作 ${action} 需要人工确认（确认单 ${res.hitlId}${res.risk ? `，风险 ${res.risk}` : ''}）`,
          hitlId: res.hitlId,
          requestKey
        };
      } else {
        receipt.value = resultToReceipt(action, res, requestKey);
      }
      return receipt.value;
    } catch (error) {
      receipt.value = {
        status: 'FAILED',
        message: `动作 ${action} 执行失败：${error instanceof Error ? error.message : '未知错误'}`,
        requestKey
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
          hitlId: item.hitlId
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
      receipt.value = resultToReceipt(item.action, res, item.requestKey);
      return receipt.value;
    } catch (error) {
      receipt.value = {
        status: 'FAILED',
        message: `确认失败：${error instanceof Error ? error.message : '未知错误'}`,
        requestKey: item.requestKey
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
      receipt.value = { status: 'REJECTED', message: `已拒绝动作 ${item.action}，未产生业务写入`, hitlId: item.hitlId };
      return receipt.value;
    } catch (error) {
      receipt.value = {
        status: 'FAILED',
        message: `拒绝确认失败：${error instanceof Error ? error.message : '未知错误'}`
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
