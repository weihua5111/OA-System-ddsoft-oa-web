/**
 * CRM 列表排序参数（BP-02）。
 *
 * 20261030-chenweihua：排序从「前端重排当前页」改成「回服务端重查」——
 * 页内重排只能改这一页的先后，改不了「哪些记录该出现在这一页」，
 * 翻到第二页看到的还是没排序的全量数据，那不是排序，是假象。
 * 现在排序字段与方向随列表查询一起发给服务端，由服务端按列引用白名单排序。
 */
import type { CrmSortDirection } from '@/types/api/crms';
import type { CrmSortState } from '@/views/crms/components/CrmSortPopover.vue';

/** 排序查询参数 */
export interface CrmSortQuery {
  orderBy?: string;
  orderDirection?: CrmSortDirection;
}

/**
 * 排序状态转列表查询参数。
 *
 * 没选排序字段时不带 orderBy —— 让服务端用该列表的默认排序，
 * 而不是发一个空串让服务端去猜。
 */
export function crmSortQuery(sort: CrmSortState): CrmSortQuery {
  if (!sort.field) return {};
  return { orderBy: sort.field, orderDirection: sort.order };
}
