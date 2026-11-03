/**
 * 销售线索高级搜索面板的筛选模型（结构级 1:1 对齐原型《销售线索》隐藏面板）
 *
 * 20261030-chenweihua：原型的「高级搜索」是一块 14 行面板，行序照抄：
 * 输入搜索关键词 / 线索来源 / 归属人员 / 最后联系 / 创建人员 / 创建时间 / 修改时间 /
 * 最后跟进 / 线索状态 / 下次跟进 / 线索分类 / 尊称 / 所属部门 / 角色。
 * 公共线索那份面板少一行（没有「线索分类」），所以销售线索自己有一份模型，
 * 两页各按各自的原型走。
 *
 * 20261030-chenweihua：后端 `LeadQuery` 只认 keyword / status / source / ownerId /
 * deptId / dateStart+End（创建时间）/ lastFollowupStart+End，
 * 没有入参的行（最后联系 / 创建人员 / 修改时间 / 下次跟进 / 线索分类）保留控件但禁用，
 * 并在 tooltip 里写明缺什么 —— 宁可标灰，也不给一个点了没反应的筛选项。
 *
 * 20261102-chenweihua（BP-12）：「尊称 / 角色」两行解禁 ——
 * 迁移 V20261102_01 给 fe_crm_lead 补了 honorific / role 两列，
 * 后端 LeadQuery 也认这两个入参了（原先禁用就是因为表里没有这两列）。
 */
import type { CrmCustomerSource, CrmLeadQuery, CrmLeadStatus } from '@/types/api/crms';

/** 高级搜索面板筛选态 */
export interface LeadAdvancedValue {
  keyword: string;
  source: CrmCustomerSource | null;
  ownerId: string | null;
  deptId: string | null;
  status: CrmLeadStatus | null;
  /** 最后联系区间（后端无入参，禁用） */
  lastContactRange: [string, string] | null;
  /** 创建人员（后端无入参，禁用） */
  creatorId: string | null;
  createTimeRange: [string, string] | null;
  /** 修改时间区间（后端无入参，禁用） */
  updateTimeRange: [string, string] | null;
  lastFollowupRange: [string, string] | null;
  /** 下次跟进区间（后端无入参，禁用） */
  nextFollowupRange: [string, string] | null;
  /** 线索分类（后端线索表没有分类列，禁用） */
  category: string | null;
  /** 尊称（BP-12：后端已支持） */
  honorific: string | null;
  /** 角色（BP-12：后端已支持） */
  role: string | null;
}

/** 空高级搜索态 */
export function createLeadAdvanced(): LeadAdvancedValue {
  return {
    keyword: '',
    source: null,
    ownerId: null,
    deptId: null,
    status: null,
    lastContactRange: null,
    creatorId: null,
    createTimeRange: null,
    updateTimeRange: null,
    lastFollowupRange: null,
    nextFollowupRange: null,
    category: null,
    honorific: null,
    role: null
  };
}

/**
 * 把高级搜索面板的值并进后端查询对象。
 *
 * 20261030-chenweihua：主筛选行与面板重复的几项（关键词 / 线索来源 / 归属人员 /
 * 线索状态 / 最后跟进）以主筛选行为准 —— 用户在主筛选行填的值不该被面板里的空值冲掉。
 *
 * @param query 主筛选行已经组装好的查询对象
 * @param advanced 高级搜索面板的筛选态
 */
export function applyLeadAdvancedQuery(query: CrmLeadQuery, advanced: LeadAdvancedValue): CrmLeadQuery {
  const merged: CrmLeadQuery = { ...query };
  const keyword = merged.keyword?.trim() || advanced.keyword.trim();
  if (keyword) merged.keyword = keyword;
  if (!merged.source && advanced.source) merged.source = advanced.source;
  if (!merged.ownerId && advanced.ownerId) merged.ownerId = advanced.ownerId;
  if (!merged.status && advanced.status) merged.status = advanced.status;
  if (!merged.deptId && advanced.deptId) merged.deptId = advanced.deptId;
  if (!merged.dateStart && advanced.createTimeRange) {
    merged.dateStart = advanced.createTimeRange[0];
    merged.dateEnd = advanced.createTimeRange[1];
  }
  if (!merged.lastFollowupStart && advanced.lastFollowupRange) {
    merged.lastFollowupStart = advanced.lastFollowupRange[0];
    merged.lastFollowupEnd = advanced.lastFollowupRange[1];
  }
  // 20261102-chenweihua（BP-12）：尊称 / 角色已解禁
  if (!merged.honorific && advanced.honorific) merged.honorific = advanced.honorific;
  if (!merged.role && advanced.role) merged.role = advanced.role;
  return merged;
}
