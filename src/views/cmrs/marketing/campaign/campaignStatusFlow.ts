/**
 * 营销活动状态流转表
 *
 * 20261026-chenweihua：与后端 CampaignApplicationService 的 ALLOWED_TRANSITIONS 逐条对齐 ——
 * 未开始 → 进行中，进行中 → 已结束，两条主链之外随时可以锁定或作废；
 * 已结束、已锁定、已作废是终态不能再流转。
 *
 * 前端照这张表渲染候选状态，是因为后端拒绝非法流转时只会抛一句「不能流转到 X」——
 * 用户点完才知道自己点错了。界面上只给能流转的状态，非法组合根本不会出现。
 */
import type { CrmCampaignStatus } from '@/types/api/cmrs';

/** 当前状态 → 允许流转到的状态 */
export const CAMPAIGN_STATUS_FLOW: Record<CrmCampaignStatus, CrmCampaignStatus[]> = {
  not_started: ['doing', 'locked', 'void'],
  doing: ['finished', 'locked', 'void'],
  finished: [],
  locked: [],
  void: []
};

/** 某状态是否还能流转（终态为 false） */
export function canCampaignTransition(status: CrmCampaignStatus): boolean {
  return (CAMPAIGN_STATUS_FLOW[status] ?? []).length > 0;
}

/** 某状态允许流转到的状态列表 */
export function allowedCampaignTransitions(status: CrmCampaignStatus): CrmCampaignStatus[] {
  return CAMPAIGN_STATUS_FLOW[status] ?? [];
}
