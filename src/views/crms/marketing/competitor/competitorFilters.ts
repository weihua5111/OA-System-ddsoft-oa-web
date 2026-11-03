/**
 * 竞争对手列表的筛选态与查询参数构造
 *
 * 20261027-chenweihua：原型的筛选行是 搜索关键词 / 竞争能力 / 创建时间 / 负责人员 / 发布人员，
 * 后端 `CompetitorQuery` 支持 keyword / ownerId / deptId / industry / scale / province / city
 * 与一组日期区间（落在 **create_time** 上，即原型的「创建时间」）。
 *
 * <p>「竞争能力」后端没有字段也没有入参 ⇒ 筛选位保留但禁用；
 * 「发布人员」后端没有 creatorId 入参 ⇒ 只在前端对已加载的这一页过滤，页面上写明。
 */
import type { CrmCompetitorQuery } from '@/types/api/crms';

/** 页面筛选态 */
export interface CompetitorFilterValue {
  keyword: string;
  /** 竞争能力（后端无字段，禁用） */
  ability: string | null;
  /** 创建时间 */
  dateRange: [string, string] | null;
  /** 负责人员 */
  ownerId: string | null;
  /** 发布人员（后端无入参，前端当前页过滤） */
  publisherId: string | null;
  /** 高级搜索：行业 */
  industry: string;
  /** 高级搜索：城市 */
  city: string;
}

/** 空筛选态 */
export function createCompetitorFilters(): CompetitorFilterValue {
  return {
    keyword: '',
    ability: null,
    dateRange: null,
    ownerId: null,
    publisherId: null,
    industry: '',
    city: ''
  };
}

/** 由筛选态拼出后端查询对象 */
export function buildCompetitorQuery(
  filters: CompetitorFilterValue,
  pageNum: number,
  pageSize: number
): CrmCompetitorQuery {
  const query: CrmCompetitorQuery = {
    pageNum,
    pageSize,
    keyword: filters.keyword.trim() || undefined,
    industry: filters.industry.trim() || undefined,
    city: filters.city.trim() || undefined
  };
  if (filters.ownerId) query.ownerId = filters.ownerId;
  if (filters.dateRange) {
    query.dateStart = filters.dateRange[0];
    query.dateEnd = filters.dateRange[1];
  }
  return query;
}
