/**
 * 对话内写操作审批动作。20261224：后端审批权限语义（AiApprovalAppService）：
 *   - 管理端 POST /workai/admin/approvals/{id}/approve|reject 需要 ai:approval:approve / ai:approval:reject；
 *   - 个人端 POST /workai/my/approvals/{id}/approve|reject：管理员可用，非管理员仅 workflow.confirm（且需为指定审批人）。
 * 聊天 SSE 的 approval 事件只有 id/toolCode/toolName/summary/status，无完整参数；
 * 因此确认卡片展示 summary，通过/驳回后把后端返回的最新状态与 resultText/errorMessage 回写卡片作为回执。
 */
import { ref } from 'vue';
import { approveApproval, myApprove, myReject, rejectApproval } from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type { AiApproval, AiApprovalCard } from '@/types/api/ai';
import { AI_PERMS } from '../perms';
import type { StreamChatItem } from './useAiStream';

export function useApprovalActions() {
  const { hasAuth } = useAuth();
  const busyId = ref('');

  function canApprove(approval: AiApprovalCard | null): boolean {
    if (!approval || approval.status !== 'PENDING') return false;
    if (approval.toolCode === 'workflow.confirm') return true;
    return hasAuth(AI_PERMS.approvalApprove.code);
  }

  function canReject(approval: AiApprovalCard | null): boolean {
    if (!approval || approval.status !== 'PENDING') return false;
    if (approval.toolCode === 'workflow.confirm') return true;
    return hasAuth(AI_PERMS.approvalReject.code);
  }

  function applyReceipt(card: AiApprovalCard, updated: AiApproval | null | undefined): void {
    if (!updated) return;
    card.status = updated.status || card.status;
    card.resultText = updated.resultText ?? null;
    card.errorMessage = updated.errorMessage ?? null;
    card.rejectReason = updated.rejectReason ?? null;
  }

  async function approve(item: StreamChatItem): Promise<string> {
    const approval = item.approval;
    if (!approval) return '';
    if (approval.status !== 'PENDING') throw new Error('审批单已处理或已过期，请勿重复操作');
    if (!canApprove(approval)) {
      throw new Error('当前账号无审批权限（普通写操作需要 ai:approval:approve，工作流确认需为指定审批人）');
    }
    busyId.value = approval.id;
    try {
      const useAdmin = hasAuth(AI_PERMS.approvalApprove.code);
      const updated = useAdmin ? await approveApproval(approval.id) : await myApprove(approval.id);
      applyReceipt(approval, updated);
      // applyReceipt 会把后端最新状态回写到 card，但 TS 不会因函数调用失效此前的字面量收窄，
      // 这里直接以接口返回的最新状态为准（缺失时回退卡片当前状态），运行时取值与回写后一致。
      const latestStatus = updated?.status ?? approval.status;
      if (latestStatus === 'SUCCESS') {
        return `审批通过并已执行「${approval.toolName || approval.toolCode}」${approval.resultText ? `：${approval.resultText}` : ''}`;
      }
      if (latestStatus === 'FAILED') {
        return `审批通过但执行失败「${approval.toolName || approval.toolCode}」：${approval.errorMessage || '未知原因'}`;
      }
      return `审批结果：${latestStatus}`;
    } finally {
      busyId.value = '';
    }
  }

  async function reject(item: StreamChatItem): Promise<string> {
    const approval = item.approval;
    if (!approval) return '';
    if (approval.status !== 'PENDING') throw new Error('审批单已处理或已过期，请勿重复操作');
    if (!canReject(approval)) {
      throw new Error('当前账号无驳回权限（普通写操作需要 ai:approval:reject，工作流确认需为指定审批人）');
    }
    busyId.value = approval.id;
    try {
      const reason = '用户在对话中驳回';
      const useAdmin = hasAuth(AI_PERMS.approvalReject.code);
      const updated = useAdmin ? await rejectApproval(approval.id, reason) : await myReject(approval.id, reason);
      applyReceipt(approval, updated);
      return `已驳回「${approval.toolName || approval.toolCode}」${approval.rejectReason ? `：${approval.rejectReason}` : ''}`;
    } finally {
      busyId.value = '';
    }
  }

  return { busyId, canApprove, canReject, approve, reject };
}
