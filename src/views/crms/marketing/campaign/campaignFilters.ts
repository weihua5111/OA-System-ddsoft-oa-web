/**
 * 营销活动列表的筛选态与查询参数构造
 *
 * 20261027-chenweihua：筛选态与查询对象的映射收在一处 ——
 * 否则筛选区改了字段名、页面还按老字段拼参数，筛选会静默失效（查出来永远是全量）。
 *
 * <p>原型的筛选位：搜索关键词 / 活动类型 / 活动状态 / 发布时间 / 负责人员，
 * 高级搜索面板里是 输入搜索关键词 / 发布人员 / 发布时间 / 活动状态 / 活动类型 /
 * 负责人员 / 参与人员 / 开始时间 / 结束时间。
 *
 * <p>后端 `CampaignQuery` 支持 keyword / campaignType / status / ownerId / deptId
 * 与一组日期区间（落在 **start_time** 上），没有 creatorId、也没有独立的参与人员入参，
 * 所以「发布人员 / 参与人员」这两个条件后端表达不了 —— 页面上如实写明，不给假筛选。
 */
import type { CrmCampaignQuery, CrmCampaignStatus } from '@/types/api/crms';

/** 页面筛选态 */
export interface CampaignFilterValue {
  keyword: string;
  campaignType: string | null;
  status: CrmCampaignStatus | null;
  ownerId: string | null;
  /** 主筛选行的「发布时间」 */
  dateRange: [string, string] | null;
  /** 高级搜索的「开始时间」 */
  startDateRange: [string, string] | null;
  /** 高级搜索的「结束时间」 */
  endDateRange: [string, string] | null;
}

/** 空筛选态 */
export function createCampaignFilters(): CampaignFilterValue {
  return {
    keyword: '',
    campaignType: null,
    status: null,
    ownerId: null,
    dateRange: null,
    startDateRange: null,
    endDateRange: null
  };
}

/** 由筛选态拼出后端查询对象 */
export function buildCampaignQuery(filters: CampaignFilterValue, pageNum: number, pageSize: number): CrmCampaignQuery {
  const query: CrmCampaignQuery = {
    pageNum,
    pageSize,
    keyword: filters.keyword.trim() || undefined
  };
  if (filters.status) query.status = filters.status;
  if (filters.campaignType) query.campaignType = filters.campaignType;
  if (filters.ownerId) query.ownerId = filters.ownerId;
  // 20261027-chenweihua：后端只有一组日期入参，且落在 start_time 上。
  // 高级搜索的「开始 / 结束时间」比主筛选行的「发布时间」更具体，优先用高级搜索的。
  const range = filters.startDateRange ?? filters.dateRange;
  if (range) {
    query.dateStart = range[0];
    query.dateEnd = range[1];
  }
  return query;
}
