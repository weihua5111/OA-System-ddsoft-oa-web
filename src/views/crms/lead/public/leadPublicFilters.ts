/**
 * 公共线索的筛选模型（结构级 1:1 对齐原型《公共线索》）
 *
 * 20261028-chenweihua：原型《公共线索》有两层筛选：
 * - 主筛选行：搜索关键词 / 线索来源 / 线索状态 / 前归属人 / 最后跟进 / 查询 / 重置 + 「高级搜索」入口；
 * - 高级搜索面板：输入搜索关键词 / 线索来源 / 归属人员 / 最后联系 / 创建人员 / 创建时间 /
 *   修改时间 / 最后跟进 / 线索状态 / 下次跟进 / 角色 / 尊称 / 所属部门。
 *
 * <p>两层里都有「线索状态」，原型是两个控件（主筛选行那个带「全部」，面板里那个带关键词搜索），
 * 落到后端都是同一个 status 入参，所以这里两边共用一个值。
 *
 * <p>后端 `LeadQuery` 只认 keyword / status / source / level / ownerId / scope / deptId /
 * isPublic / dateStart+End（创建时间）/ lastFollowupStart+End，
 * 所以面板里没有入参的那几项（前归属人 / 最后联系 / 创建人员 / 修改时间 / 下次跟进 / 角色 / 尊称）
 * 保留控件但禁用并写明原因 —— 宁可标灰，也不给一个「点了没反应」的筛选项。
 */
import type { CrmCustomerSource, CrmLeadQuery, CrmLeadStatus } from '@/types/api/crms';

/** 主筛选行筛选态 */
export interface LeadPublicFilterValue {
  keyword: string;
  /** 线索来源 */
  source: CrmCustomerSource | null;
  /** 线索状态 */
  status: CrmLeadStatus | null;
  /** 前归属人（后端无入参，禁用） */
  previousOwnerId: string | null;
  /** 最后跟进区间 */
  lastFollowupRange: [string, string] | null;
}

/** 空主筛选态 */
export function createLeadPublicFilters(): LeadPublicFilterValue {
  return {
    keyword: '',
    source: null,
    status: null,
    previousOwnerId: null,
    lastFollowupRange: null
  };
}

/** 高级搜索面板筛选态 */
export interface LeadPublicAdvancedValue {
  keyword: string;
  source: CrmCustomerSource | null;
  ownerId: string | null;
  deptId: string | null;
  /** 最后联系区间（后端无入参，禁用） */
  lastContactRange: [string, string] | null;
  /** 创建人员（后端无入参，禁用） */
  creatorId: string | null;
  createTimeRange: [string, string] | null;
  /** 修改时间区间（后端无入参，禁用） */
  updateTimeRange: [string, string] | null;
  lastFollowupRange: [string, string] | null;
  status: CrmLeadStatus | null;
  /** 下次跟进区间（后端无入参，禁用） */
  nextFollowupRange: [string, string] | null;
  /** 角色（BP-12：后端已支持） */
  role: string | null;
  /** 尊称（BP-12：后端已支持） */
  honorific: string | null;
}

/** 空高级搜索态 */
export function createLeadPublicAdvanced(): LeadPublicAdvancedValue {
  return {
    keyword: '',
    source: null,
    ownerId: null,
    deptId: null,
    lastContactRange: null,
    creatorId: null,
    createTimeRange: null,
    updateTimeRange: null,
    lastFollowupRange: null,
    status: null,
    nextFollowupRange: null,
    role: null,
    honorific: null
  };
}

/**
 * 由主筛选行 + 高级搜索面板合成后端查询对象。
 *
 * @param filters 主筛选行
 * @param advanced 高级搜索面板
 * @param pageNum 页码
 * @param pageSize 每页条数
 */
export function buildLeadPublicQuery(
  filters: LeadPublicFilterValue,
  advanced: LeadPublicAdvancedValue,
  pageNum: number,
  pageSize: number
): CrmLeadQuery {
  const query: CrmLeadQuery = {
    pageNum,
    pageSize,
    // 公共线索这一页只看公共池里的线索，不做归属收敛
    isPublic: true
  };
  const keyword = filters.keyword.trim() || advanced.keyword.trim();
  if (keyword) query.keyword = keyword;
  const source = filters.source ?? advanced.source;
  if (source) query.source = source;
  if (advanced.ownerId) query.ownerId = advanced.ownerId;
  if (advanced.deptId) query.deptId = advanced.deptId;
  // 主筛选行与高级搜索面板都有「线索状态」，共用一个后端入参
  const status = filters.status ?? advanced.status;
  if (status) query.status = status;
  if (advanced.createTimeRange) {
    query.dateStart = advanced.createTimeRange[0];
    query.dateEnd = advanced.createTimeRange[1];
  }
  const lastFollowup = filters.lastFollowupRange ?? advanced.lastFollowupRange;
  if (lastFollowup) {
    query.lastFollowupStart = lastFollowup[0];
    query.lastFollowupEnd = lastFollowup[1];
  }
  // 20261102-chenweihua（BP-12）：尊称 / 角色已解禁
  if (advanced.honorific) query.honorific = advanced.honorific;
  if (advanced.role) query.role = advanced.role;
  return query;
}
