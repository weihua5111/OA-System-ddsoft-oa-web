/**
 * 商机列表的筛选条件与查询参数构造
 *
 * 20261027-chenweihua：把「页面筛选态 → 后端查询对象」的映射收在一处，
 * 否则分类 Tab 与筛选区各写一遍参数拼装，同一条件会在两个地方被翻译成不同字段。
 *
 * <p>原型的筛选维度分两层：
 * 主筛选行 = 搜索关键词 / 商机来源 / 商机阶段 / 成交机率 / 预计签单日期；
 * 高级搜索面板 = 商机来源 / 商机分类 / 商机类型 / 获取日期 / 下次跟进 / 所属部门。
 */
import { CRM_CUSTOMER_SOURCE_LABEL, CRM_OPPORTUNITY_STAGE_LABEL } from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import type { CrmCustomerSource, CrmDataScope, CrmOpportunityQuery, CrmOpportunityStage } from '@/types/api/crms';
import type { CrmDictOption } from '@/views/crms/utils/dict';

/** 分类 Tab */
export type OpportunityCategory = 'all' | 'mine' | 'sub' | 'collab' | 'subCollab' | 'won';

/** 分类 Tab 选项（原型：一层页签，全部商机 / 我的商机 / 下属商机 / 我协作的 / 下属协作） */
export const OPPORTUNITY_CATEGORY_OPTIONS: { label: string; value: OpportunityCategory }[] = [
  { label: '全部商机', value: 'all' },
  { label: '我的商机', value: 'mine' },
  { label: '下属商机', value: 'sub' },
  { label: '我协作的', value: 'collab' },
  { label: '下属协作', value: 'subCollab' },
  { label: '成交商机', value: 'won' }
];

/** 商机阶段选项 */
export const OPPORTUNITY_STAGE_OPTIONS: CrmDictOption[] = buildCrmOptions(CRM_OPPORTUNITY_STAGE_LABEL);

/** 商机来源选项（与线索 / 客户来源同一套口径） */
export const OPPORTUNITY_SOURCE_OPTIONS: CrmDictOption[] = buildCrmOptions(CRM_CUSTOMER_SOURCE_LABEL);

/** 商机分类选项（原型高级搜索面板） */
export const OPPORTUNITY_CATEGORY_FIELD_OPTIONS: CrmDictOption[] = [
  { label: '新客户商机', value: 'new_customer' },
  { label: '老客户商机', value: 'old_customer' },
  { label: '渠道合作', value: 'channel' },
  { label: '主动咨询', value: 'inquiry' }
];

/** 商机类型选项（原型高级搜索面板） */
export const OPPORTUNITY_TYPE_OPTIONS: CrmDictOption[] = [
  { label: '产品销售', value: 'product' },
  { label: '服务合同', value: 'service' },
  { label: '续约', value: 'renew' }
];

/**
 * 成交机率区间选项。
 *
 * 20261027-chenweihua：原型的文案是「成交机率」（原型自身的用字），
 * 这里保留原型文案不改；值拆成区间是为了让后端能落成
 * probabilityMin / probabilityMax 两个可索引条件。
 */
export const OPPORTUNITY_PROBABILITY_OPTIONS: CrmDictOption[] = [
  { label: '0-20%', value: '0-20' },
  { label: '21-40%', value: '21-40' },
  { label: '41-60%', value: '41-60' },
  { label: '61-80%', value: '61-80' },
  { label: '81-100%', value: '81-100' }
];

/** 页面筛选态 */
export interface OpportunityFilterValue {
  keyword: string;
  /** 商机来源 */
  source: CrmCustomerSource | null;
  /** 商机阶段 */
  stage: CrmOpportunityStage | null;
  /** 成交机率区间（'0-20' 这类） */
  probability: string | null;
  /** 预计签单日期区间（yyyy-MM-dd） */
  expectedCloseRange: [string, string] | null;
  // ---- 高级搜索面板 ----
  /** 商机分类 */
  category: string | null;
  /** 商机类型 */
  oppType: string | null;
  /** 获取日期区间（yyyy-MM-dd） */
  getDateRange: [string, string] | null;
  /** 下次跟进时间区间（yyyy-MM-dd HH:mm:ss） */
  nextFollowupRange: [string, string] | null;
  /** 所属部门 */
  deptId: string | null;
  /** 关联客户 */
  customerId: string | null;
  /** 归属人员 */
  ownerId: string | null;
  /** 金额下限 */
  amountMin: number | null;
  /** 金额上限 */
  amountMax: number | null;
}

/** 空筛选态 */
export function createOpportunityFilters(): OpportunityFilterValue {
  return {
    keyword: '',
    source: null,
    stage: null,
    probability: null,
    expectedCloseRange: null,
    category: null,
    oppType: null,
    getDateRange: null,
    nextFollowupRange: null,
    deptId: null,
    customerId: null,
    ownerId: null,
    amountMin: null,
    amountMax: null
  };
}

/** 列表查询参数 */
export interface OpportunityListQuery extends CrmOpportunityQuery {
  scope?: CrmDataScope | null;
}

/** 查询参数构造入参 */
export interface OpportunityQueryInput {
  filters: OpportunityFilterValue;
  category: OpportunityCategory;
  pageNum: number;
  pageSize: number;
}

/**
 * 分类 → 数据范围口径。
 *
 * 20261027-chenweihua：必须用契约里的完整 code（subordinate / collaborated），
 * 前端自造短码后端匹配不上会静默按「我的」处理。
 */
function scopeOf(category: OpportunityCategory): CrmDataScope | undefined {
  switch (category) {
    case 'mine':
      return 'mine';
    case 'sub':
      return 'subordinate';
    case 'collab':
      return 'collaborated';
    case 'subCollab':
      // 下属 ∪ 我协作的：后端没有并集口径，两档都降级为「本部门可见」，取其一结果相同
      return 'subordinate';
    case 'all':
      return 'all';
    default:
      return undefined;
  }
}

/** 把「0-20」这类区间值拆成上下界 */
function probabilityBounds(value: string | null): { min: number; max: number } | null {
  if (!value) return null;
  const parts = value.split('-');
  const min = Number(parts[0]);
  const max = Number(parts[1]);
  if (Number.isNaN(min) || Number.isNaN(max)) return null;
  return { min, max };
}

/** 由筛选态与分类拼出后端查询对象 */
export function buildOpportunityQuery(input: OpportunityQueryInput): OpportunityListQuery {
  const { filters, category, pageNum, pageSize } = input;
  const query: OpportunityListQuery = {
    pageNum,
    pageSize,
    keyword: filters.keyword.trim() || undefined
  };

  if (filters.source) query.source = filters.source;
  if (filters.stage) query.stage = filters.stage;
  if (filters.customerId) query.customerId = filters.customerId;
  if (filters.ownerId) query.ownerId = filters.ownerId;
  if (filters.deptId) query.deptId = filters.deptId;
  if (filters.category) query.category = filters.category;
  if (filters.oppType) query.oppType = filters.oppType;
  if (filters.amountMin !== null) query.amountMin = filters.amountMin;
  if (filters.amountMax !== null) query.amountMax = filters.amountMax;

  // 预计签单日期 = expected_close_date
  if (filters.expectedCloseRange) {
    query.expectedCloseStart = filters.expectedCloseRange[0];
    query.expectedCloseEnd = filters.expectedCloseRange[1];
  }
  // 获取日期 = 创建时间
  if (filters.getDateRange) {
    query.dateStart = filters.getDateRange[0];
    query.dateEnd = filters.getDateRange[1];
  }
  if (filters.nextFollowupRange) {
    query.nextFollowupStart = filters.nextFollowupRange[0];
    query.nextFollowupEnd = filters.nextFollowupRange[1];
  }
  const bounds = probabilityBounds(filters.probability);
  if (bounds) {
    query.probabilityMin = bounds.min;
    query.probabilityMax = bounds.max;
  }

  const scope = scopeOf(category);
  if (scope) query.scope = scope;

  // 「成交商机」是状态筛选，走后端条件而不是本页过滤
  if (category === 'won') query.status = 'won';

  return query;
}
