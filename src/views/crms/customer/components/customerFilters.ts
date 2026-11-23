/**
 * 客户域列表筛选模型与查询参数转换
 *
 * 20261026-chenweihua：客户列表 / 公海 / 垃圾 / 筛选 四个页面共用同一套筛选维度，
 * 把「视图模型 → 后端 Query」的转换收在一处 —— 四个页面各拼一次参数，
 * 漏一个字段就会出现「下拉选了但没生效」，而这种问题在联调时极难定位。
 */
import { CRM_CUSTOMER_SOURCE_LABEL, CRM_CUSTOMER_STATUS_LABEL, CRM_CUSTOMER_TYPE_LABEL } from '@/types/api/crms';
import { CRM_LEVEL_OPTIONS, buildCrmOptions } from '@/views/crms/utils/dict';
import type {
  CrmCustomerQuery,
  CrmCustomerSource,
  CrmCustomerStatus,
  CrmCustomerType,
  CrmDataScope
} from '@/types/api/crms';
import type { CrmDictOption } from '@/views/crms/utils/dict';
import type { CrmCustomerAdvancedCategory, CrmNextFollowupPreset } from './customerAdvancedFilters';
import {
  CRM_CUSTOMER_ADVANCED_CATEGORY_LABEL,
  CRM_NEXT_FOLLOWUP_LABEL,
  resolveNextFollowupRange
} from './customerAdvancedFilters';

/** 客户列表筛选视图模型（与后端 Query 一一对应，星级用字符串承载下拉值） */
export interface CrmCustomerFilters {
  keyword: string;
  /**
   * 客户名称模糊搜索（20261123-chenweihua）。
   * 列表页筛选条最左侧的常驻搜索框，只按名称匹配（keyword 是名称 OR 编号）。
   */
  customerName: string;
  status: CrmCustomerStatus | null;
  source: CrmCustomerSource | null;
  level: string | null;
  customerType: CrmCustomerType | null;
  industry: string | null;
  city: string | null;
  /** 最后跟进时间起（yyyy-MM-dd HH:mm:ss） */
  lastFollowupStart: string | null;
  /** 最后跟进时间止（yyyy-MM-dd HH:mm:ss） */
  lastFollowupEnd: string | null;
  /** 高级筛选：客户分类档位 */
  advancedCategory: CrmCustomerAdvancedCategory;
  /** 高级筛选：下次跟进时间档位 */
  nextFollowupPreset: CrmNextFollowupPreset;
  /** 高级筛选：下次跟进时间自定义区间（毫秒时间戳对） */
  nextFollowupRange: [number, number] | null;
  /** 高级筛选：首字母 */
  firstLetter: string | null;
  /** 高级筛选：归属人员（多选） */
  ownerIds: string[];
}

/** 空筛选条件 */
export function createEmptyCustomerFilters(): CrmCustomerFilters {
  return {
    keyword: '',
    // 20261123-chenweihua：客户名称搜索框的空值（所有构造点都走这里，加字段即全量生效）
    customerName: '',
    status: null,
    source: null,
    level: null,
    customerType: null,
    industry: null,
    city: null,
    lastFollowupStart: null,
    lastFollowupEnd: null,
    advancedCategory: 'all',
    nextFollowupPreset: 'all',
    nextFollowupRange: null,
    firstLetter: null,
    ownerIds: []
  };
}

export const CRM_CUSTOMER_STATUS_OPTIONS = buildCrmOptions(CRM_CUSTOMER_STATUS_LABEL);
export const CRM_CUSTOMER_SOURCE_OPTIONS = buildCrmOptions(CRM_CUSTOMER_SOURCE_LABEL);
export const CRM_CUSTOMER_TYPE_OPTIONS = buildCrmOptions(CRM_CUSTOMER_TYPE_LABEL);

/** 星级选项（1~5 星不在 label 表里，取公共字典） */
export const CRM_CUSTOMER_LEVEL_OPTIONS: CrmDictOption[] = CRM_LEVEL_OPTIONS.map(option => ({
  label: option.label,
  value: option.value
}));

/** 筛选 → 后端查询参数；空值不落到请求里，避免后端把 null 当成过滤条件 */
export function toCustomerQuery(filters: CrmCustomerFilters): CrmCustomerQuery {
  const query: CrmCustomerQuery = { keyword: filters.keyword.trim() || null };
  // 20261123-chenweihua：客户名称专用模糊条件，与 keyword 独立、同时传时后端按 AND 叠加
  if (filters.customerName.trim()) query.customerName = filters.customerName.trim();
  if (filters.status) query.status = filters.status;
  if (filters.source) query.source = filters.source;
  if (filters.level) query.level = Number(filters.level);
  if (filters.customerType) query.customerType = filters.customerType;
  if (filters.industry) query.industry = filters.industry;
  if (filters.city) query.city = filters.city;
  if (filters.lastFollowupStart) query.lastFollowupStart = filters.lastFollowupStart;
  if (filters.lastFollowupEnd) query.lastFollowupEnd = filters.lastFollowupEnd;
  // 归属人员：后端入参只接受一个人，多选时退化为对已加载的这一页过滤
  if (filters.ownerIds.length === 1) query.ownerId = filters.ownerIds[0];
  // 今日新增落在创建时间区间上（客户分页的 dateStart / dateEnd 就是创建时间范围）
  if (filters.advancedCategory === 'todayNew') {
    const today = new Date();
    const pad = (value: number): string => String(value).padStart(2, '0');
    const day = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    query.dateStart = `${day} 00:00:00`;
    query.dateEnd = `${day} 23:59:59`;
  }
  return query;
}

/**
 * 客户分类（原型 §2.1 的分类页签）。
 *
 * 20261026-chenweihua：分类 ≠ 数据范围 ——
 * 数据范围（我的 / 下属 / 我协作的）决定「看谁的客户」，分类（重点 / 保护）决定「看哪一类客户」，
 * 两者是正交的：下属的客户里也有重点客户。
 * 两组都长得像页签，但一个走 scope、一个走筛选条件，
 * 混在一起会出现「切了分类却还是自己那几个客户」。
 */
export type CrmCustomerCategory = 'all' | 'key' | 'protect';

/** 分类选项 */
export const CRM_CUSTOMER_CATEGORY_OPTIONS: { label: string; value: CrmCustomerCategory }[] = [
  { label: '全部客户', value: 'all' },
  { label: '重点客户', value: 'key' },
  { label: '保护客户', value: 'protect' }
];

/**
 * 拼接数据范围与客户分类。
 *
 * 20261026-chenweihua：契约 §2.2 的客户分页入参里 scope 是可选字段，
 * 这里原样透传页面上的范围档位，由后端 `CrmDataScopeResolver` 统一解析。
 *
 * <p>前端**不再自己塞 ownerId** —— 后端已按当前登录人收敛，
 * 前端再塞一次会让超管在「我的」档也只看得到自己录入的那几条，
 * 而且两处各写一遍归属口径，迟早分叉。
 *
 * <p>分类只落**一个**标记：重点与保护同时为真会筛出「重点 ∩ 保护」的怪结果，
 * 而原型里这两类客户并不是互斥的分类。
 *
 * <p>标记值按前端契约（CrmCustomerQuery）传 boolean。
 * 注意后端把这两个标记存成 char(1) 的 '0' / '1'，且 CustomerQuery 里还没有 protectFlag 这一列 ——
 * 后端把口径对齐之前，「重点客户 / 保护客户」两档可能筛不出数据，
 * 这属于接口契约未对齐，不是页面分类逻辑的问题。
 *
 * @param filters 筛选态
 * @param scope 数据范围
 * @param category 客户分类；null 视为「全部客户」
 */
export function buildCustomerQuery(
  filters: CrmCustomerFilters,
  scope?: CrmDataScope | null,
  category: CrmCustomerCategory | null = null
): CrmCustomerQuery {
  const query = toCustomerQuery(filters);
  // 高级筛选的「客户分类」优先于页面自带的数据范围：
  // 用户在面板里点了「下属客户」，页面还按「我的」查就是选了不生效。
  const advancedScope = advancedCategoryScope(filters.advancedCategory);
  if (advancedScope) {
    query.scope = advancedScope;
  } else if (scope) {
    query.scope = scope;
  }
  if (category === 'key' || filters.advancedCategory === 'key') {
    query.isKey = true;
  } else if (category === 'protect') {
    query.protectFlag = true;
  }
  // 20261103-chenweihua（BP-10）：「垃圾客户」这一档现在有后端口径了 ——
  // 后端新增了 is_trash 标记（垃圾客户池），高级筛选里的这一档不再禁用。
  if (filters.advancedCategory === 'trash') {
    query.isTrash = true;
  }
  return query;
}

/**
 * 高级筛选的「客户分类」→ 数据范围。
 *
 * 20261027-chenweihua：分类里只有一部分能落到后端的数据范围上：
 * 「全部」不干预页面自带范围，「重点客户」走 isKey 标记，
 * 「下属协作的」后端没有对应口径（面板里已禁用并写明）；
 * 「垃圾客户」后端已有 is_trash 标记（BP-10），由 buildCustomerQuery 落到 query.isTrash 上。
 */
export function advancedCategoryScope(category: CrmCustomerAdvancedCategory): CrmDataScope | null {
  switch (category) {
    case 'mine':
      return 'mine';
    case 'subordinate':
      return 'subordinate';
    case 'collaborated':
      return 'collaborated';
    case 'public':
      return 'public';
    default:
      return null;
  }
}

/** 已选条件里的一枚标签 */
export interface CrmAdvancedTag {
  /** 标签展示名 */
  label: string;
  /** 清除这一枚标签时要把哪个字段置空 */
  reset: Partial<CrmCustomerFilters>;
}

/**
 * 由筛选态算出「已选条件」标签。
 *
 * 20261027-chenweihua：原型最后一行的标签区是面板的可读性关键 ——
 * 选了七八个档位以后没人记得自己选过什么。
 */
export function buildCustomerAdvancedTags(filters: CrmCustomerFilters): CrmAdvancedTag[] {
  const tags: CrmAdvancedTag[] = [];
  if (filters.advancedCategory !== 'all') {
    tags.push({
      label: `客户分类：${CRM_CUSTOMER_ADVANCED_CATEGORY_LABEL[filters.advancedCategory]}`,
      reset: { advancedCategory: 'all' }
    });
  }
  if (filters.customerType) {
    tags.push({
      label: `客户类型：${crmLabelOf(CRM_CUSTOMER_TYPE_LABEL, filters.customerType)}`,
      reset: { customerType: null }
    });
  }
  if (filters.status) {
    tags.push({
      label: `客户状态：${crmLabelOf(CRM_CUSTOMER_STATUS_LABEL, filters.status)}`,
      reset: { status: null }
    });
  }
  if (filters.level) {
    tags.push({ label: `客户星级：${filters.level} 星`, reset: { level: null } });
  }
  if (filters.nextFollowupPreset !== 'all') {
    tags.push({
      label: `下次跟进时间：${CRM_NEXT_FOLLOWUP_LABEL[filters.nextFollowupPreset]}`,
      reset: { nextFollowupPreset: 'all', nextFollowupRange: null }
    });
  }
  if (filters.firstLetter) {
    tags.push({ label: `首字母：${filters.firstLetter}`, reset: { firstLetter: null } });
  }
  if (filters.industry) {
    tags.push({ label: `所属行业：${filters.industry}`, reset: { industry: null } });
  }
  if (filters.source) {
    tags.push({
      label: `客户来源：${crmLabelOf(CRM_CUSTOMER_SOURCE_LABEL, filters.source)}`,
      reset: { source: null }
    });
  }
  if (filters.city) {
    tags.push({ label: `所在城市：${filters.city}`, reset: { city: null } });
  }
  if (filters.ownerIds.length) {
    tags.push({ label: `归属人员：${filters.ownerIds.length} 人`, reset: { ownerIds: [] } });
  }
  if (filters.lastFollowupStart || filters.lastFollowupEnd) {
    tags.push({
      label: '最后跟进：有区间',
      reset: { lastFollowupStart: null, lastFollowupEnd: null }
    });
  }
  return tags;
}

/** 取枚举的中文名；枚举里没有这个值就原样返回 */
function crmLabelOf(labelMap: Record<string, string>, value: string): string {
  return labelMap[value] ?? value;
}

/**
 * 后端没有入参、只能落在当前页的筛选项。
 *
 * 20261027-chenweihua：「下次跟进时间」「首字母筛选」「归属人员（多选）」
 * 后端的客户分页查询没有对应入参，只能对已经加载出来的这一页做过滤。
 * 页面上会写明这一点 —— 悄悄只筛当前页而不说，用户会以为筛选没生效。
 */
export function hasCurrentPageOnlyFilter(filters: CrmCustomerFilters): boolean {
  return filters.nextFollowupPreset !== 'all' || filters.firstLetter !== null || filters.ownerIds.length > 1;
}

/**
 * 当前页过滤：下次跟进时间 / 首字母 / 归属人员（多选）。
 *
 * @param rows 当前页的客户行
 * @param filters 筛选态
 */
export function filterCustomerRowsOnCurrentPage<
  T extends { nextFollowupTime?: string | null; customerName?: string | null; ownerId?: string | null }
>(rows: T[], filters: CrmCustomerFilters): T[] {
  const range = resolveNextFollowupRange(filters.nextFollowupPreset, filters.nextFollowupRange);
  return rows.filter(row => {
    if (filters.nextFollowupPreset === 'none') {
      if (row.nextFollowupTime) return false;
    } else if (range) {
      const at = row.nextFollowupTime ? new Date(row.nextFollowupTime.replace(' ', 'T')).getTime() : null;
      if (at === null || Number.isNaN(at)) return false;
      const start = new Date(range.start.replace(' ', 'T')).getTime();
      const end = new Date(range.end.replace(' ', 'T')).getTime();
      if (at < start || at > end) return false;
    }
    if (filters.firstLetter) {
      const name = (row.customerName ?? '').trim();
      const first = name ? name.charAt(0).toUpperCase() : '#';
      const letter = /[A-Z]/.test(first) ? first : '#';
      if (letter !== filters.firstLetter) return false;
    }
    if (filters.ownerIds.length > 1) {
      if (!row.ownerId || !filters.ownerIds.includes(row.ownerId)) return false;
    }
    return true;
  });
}
