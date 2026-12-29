/**
 * 运行时块构造辅助（20261228-chenweihua）：只把运行时状态投影为白名单块，不承载业务规则。
 */
import { FILEMANAGER_DEFAULT_CLASSIC_ROUTE, type FileObjectRef } from '../semantic/objects';
import type { FilemanagerBlock } from '../blocks/types';
import type { ActionProposal } from '../capabilities/types';
import { safeText } from '../capabilities/projection';

export function makeNoticeBlockForRuntime(options: {
  id: string;
  text: string;
  level: 'info' | 'warn' | 'error' | 'success';
  fallbackRoute?: string;
  sourceRefs?: FileObjectRef[];
}): FilemanagerBlock {
  const text = safeText(options.text, 300) || '暂无提示';
  const fallbackRoute = options.fallbackRoute || FILEMANAGER_DEFAULT_CLASSIC_ROUTE;
  return {
    id: options.id,
    type: 'notice',
    version: '1',
    dataReady: options.level !== 'error',
    notice: text,
    sourceRefs: options.sourceRefs ?? [],
    fallbackRoute,
    data: { level: options.level, text }
  };
}

export function buildApprovalBlockForRuntime(
  proposal: ActionProposal,
  confirmCard?: Record<string, unknown>
): FilemanagerBlock {
  return {
    id: `blk-fm-approval-${proposal.idempotencyKey}`,
    type: 'approvalCard',
    version: '1',
    title: `${proposal.actionLabel} · 待人工确认`,
    dataReady: true,
    notice: safeText(confirmCard?.businessDefinition, 300) || '确认前不会执行业务写入。',
    sourceRefs: proposal.sourceRefs,
    fallbackRoute: proposal.approvalRoute,
    data: {
      capabilityId: proposal.capabilityId,
      actionLabel: proposal.actionLabel,
      paramsPreview: proposal.paramsPreview,
      riskLevel: proposal.riskLevel,
      approvalRoute: proposal.approvalRoute,
      idempotencyKey: proposal.idempotencyKey,
      state: proposal.state,
      confirmCard
    }
  };
}

