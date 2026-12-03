/**
 * 业绩目标列表的筛选态与查询参数构造
 *
 * 20261026-chenweihua：把「页面筛选态 → 后端查询对象」的映射收在一处，
 * 否则筛选区与列表页各写一遍参数拼装，同一条件会在两个地方被翻译成不同字段。
 */
import type { CrmTargetMetric, CrmTargetPeriod, CrmTargetQuery, CrmTargetScope } from '@/types/api/crms';

/** 页面筛选态 */
export interface TargetFilterValue {
  keyword: string;
  /** 目标范围（成员 / 部门 / 公司）：业务口径，与数据范围不是一回事 */
  targetScope: CrmTargetScope | null;
  metric: CrmTargetMetric | null;
  period: CrmTargetPeriod | null;
  year: number | null;
  month: number | null;
  quarter: number | null;
  ownerId: string | null;
}

/** 空筛选态 */
export function createTargetFilters(): TargetFilterValue {
  return {
    keyword: '',
    targetScope: null,
    metric: null,
    period: null,
    year: null,
    month: null,
    quarter: null,
    ownerId: null
  };
}

/**
 * 由筛选态拼出后端查询对象。
 *
 * 20261026-chenweihua：月份与季度只在周期明确时才有意义 ——
 * 库里年目标的月份与季度都是 0、月目标的季度是 0，
 * 「选了周期是月又填了季度 2」这种组合既没有对应的记录，也没法向用户解释结果为什么是空的。
 */
export function buildTargetQuery(filters: TargetFilterValue, pageNum: number, pageSize: number): CrmTargetQuery {
  const query: CrmTargetQuery = {
    pageNum,
    pageSize,
    keyword: filters.keyword.trim() || undefined
  };
  if (filters.targetScope) query.targetScope = filters.targetScope;
  if (filters.metric) query.metric = filters.metric;
  if (filters.period) query.period = filters.period;
  if (filters.year !== null) query.year = filters.year;
  if (filters.ownerId) query.ownerId = filters.ownerId;

  if (filters.period === 'month' && filters.month !== null) query.month = filters.month;
  if (filters.period === 'quarter' && filters.quarter !== null) query.quarter = filters.quarter;

  return query;
}
