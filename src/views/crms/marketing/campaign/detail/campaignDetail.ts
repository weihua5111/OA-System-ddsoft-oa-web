/**
 * 活动详情页的公共定义
 *
 * 20261030-chenweihua：把「页签清单」「状态可做的动作」「总结口径的比率」集中在一处 ——
 * 页面、面板、动作按钮都要用到同一套判断，散成三份后
 * 「页头显示可锁定、点进页签里又不能锁定」这类错位就会反复出现。
 */
import type { CrmCampaign, CrmCampaignStatus } from '@/types/api/crms';

/** 页签名 */
export type CampaignDetailTab =
  'overview' | 'summary' | 'log' | 'task' | 'customer' | 'lead' | 'opportunity' | 'attachment';

/** 页签清单：顺序照原型《活动详情》 */
export const CAMPAIGN_DETAIL_TABS: { key: CampaignDetailTab; label: string }[] = [
  { key: 'overview', label: '概况信息' },
  { key: 'summary', label: '总结信息' },
  { key: 'log', label: '活动日志' },
  { key: 'task', label: '任务记录' },
  { key: 'customer', label: '相关客户' },
  { key: 'lead', label: '销售线索' },
  { key: 'opportunity', label: '相关商机' },
  { key: 'attachment', label: '相关附件' }
];

/**
 * 页头可做的状态动作。
 *
 * 20261030-chenweihua：与后端 CampaignApplicationService 的状态机同口径 ——
 * 已结束 / 已锁定 / 已作废是终态；未开始与进行中可锁定、可作废。
 * 前端提前把不可做的动作藏掉，不是替代后端校验：越权与乱序流转仍然由后端拒绝。
 */
export function canLock(campaign: CrmCampaign | null): boolean {
  const status = campaign?.status;
  return status === 'not_started' || status === 'doing';
}

/** 是否可作废：同 canLock 的可流转集合 */
export function canVoid(campaign: CrmCampaign | null): boolean {
  const status = campaign?.status;
  return status === 'not_started' || status === 'doing';
}

/**
 * 是否可总结。
 *
 * 20261030-chenweihua：已作废的活动不允许总结（后端同样拒绝）；
 * 是否「负责人本人」由后端判定，前端只按状态收窄可选范围，
 * 免得普通成员看到按钮点下去才被拒。
 */
export function canSummarize(status?: CrmCampaignStatus | null): boolean {
  return status !== undefined && status !== null && status !== 'void';
}

/**
 * 比率展示：分母为 0 或缺少任一入参时返回 null。
 *
 * 20261030-chenweihua：返回 null 而不是 0 ——
 * 「预计成本为 0」时算出 0% 会被当成「成本控制得极好」，
 * 实际是这笔活动根本没填预算，两者必须区分开。
 */
export function calcRatio(numerator?: number | null, denominator?: number | null): number | null {
  if (numerator === null || numerator === undefined) return null;
  if (denominator === null || denominator === undefined || denominator === 0) return null;
  return (numerator / denominator) * 100;
}
