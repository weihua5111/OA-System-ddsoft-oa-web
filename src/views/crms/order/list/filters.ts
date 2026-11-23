/**
 * 订单列表的筛选条件与查询参数构造
 *
 * 20261026-chenweihua：与商机列表同一套写法（filters.ts + 查询构造），
 * 两个列表的筛选位几乎一样，口径分开写必然出现「商机按预计成交日期筛、订单按下单日期筛」
 * 这类说不清的差异，所以把日期语义写进字段名里。
 */
import type { CrmDataScope, CrmDeliveryStatus, CrmOrderQuery, CrmOrderStatus, CrmPayStatus } from '@/types/api/crms';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

/**
 * 商机下拉选项：带上客户 id，便于按订单的客户过滤商机
 *
 * 20261026-chenweihua：用 `type` 而不是 `interface` ——
 * interface 没有隐式索引签名，赋给 Naive UI 的 `:options` 会报类型不兼容。
 */
export type OrderOpportunityOption = CrmPickerOption & {
  customerId: string;
};

/** 分类 Tab */
export type OrderCategory = 'all' | 'mine' | 'sub' | 'collab' | 'subCollab';

/** 分类 Tab 选项 */
export const ORDER_CATEGORY_OPTIONS: { label: string; value: OrderCategory }[] = [
  { label: '全部订单', value: 'all' },
  { label: '我的订单', value: 'mine' },
  { label: '下属订单', value: 'sub' },
  { label: '我协作的', value: 'collab' },
  { label: '下属协作', value: 'subCollab' }
];

/** 页面筛选态 */
export interface OrderFilterValue {
  keyword: string;
  customerId: string | null;
  /** 审批状态 */
  orderStatus: CrmOrderStatus | null;
  /**
   * 付款状态。
   *
   * 20261027-chenweihua：原型的筛选栏写的是「付款方式」，
   * 但库里没有「现金 / 转账 / 支票」这类付款方式字段，只有「未付 / 部分付 / 已付」的支付状态；
   * 这里落成支付状态 —— 与其做一个点了没反应的空下拉，不如给出真能筛的东西。
   */
  payStatus: CrmPayStatus | null;
  /** 执行状态 */
  deliveryStatus: CrmDeliveryStatus | null;
  ownerId: string | null;
  /** 所属部门 */
  deptId: string | null;
  /** 签单日期区间（yyyy-MM-dd） */
  orderDateRange: [string, string] | null;
  /** 创建日期区间（yyyy-MM-dd） */
  createRange: [string, string] | null;
}

/** 空筛选态 */
export function createOrderFilters(): OrderFilterValue {
  return {
    keyword: '',
    customerId: null,
    orderStatus: null,
    payStatus: null,
    deliveryStatus: null,
    ownerId: null,
    deptId: null,
    orderDateRange: null,
    createRange: null
  };
}

/**
 * 列表查询参数。
 *
 * 20261026-chenweihua：scope 是契约 §2.2 的数据范围口径，后端由 `CrmDataScopeResolver` 统一解析。
 */
export interface OrderListQuery extends CrmOrderQuery {
  scope?: CrmDataScope | null;
}

/** 查询参数构造入参 */
export interface OrderQueryInput {
  filters: OrderFilterValue;
  category: OrderCategory;
  pageNum: number;
  pageSize: number;
}

/**
 * 分类 → 数据范围口径。
 *
 * 20261026-chenweihua：这里必须用契约里的完整 code（subordinate / collaborated），
 * 前端自造短码（sub / collab）后端匹配不上，会静默按「我的」处理 ——
 * 页面表现为「切了下属还是自己的数据」。
 */
function scopeOf(category: OrderCategory): CrmDataScope | undefined {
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

/** 由筛选态与分类拼出后端查询对象 */
export function buildOrderQuery(input: OrderQueryInput): OrderListQuery {
  const { filters, category, pageNum, pageSize } = input;
  const query: OrderListQuery = {
    pageNum,
    pageSize,
    keyword: filters.keyword.trim() || undefined
  };

  if (filters.customerId) query.customerId = filters.customerId;
  if (filters.orderStatus) query.orderStatus = filters.orderStatus;
  if (filters.payStatus) query.payStatus = filters.payStatus;
  if (filters.deliveryStatus) query.deliveryStatus = filters.deliveryStatus;
  if (filters.ownerId) query.ownerId = filters.ownerId;
  if (filters.deptId) query.deptId = filters.deptId;
  if (filters.orderDateRange) {
    // 签单日期 = order_date（不是创建时间）
    query.dateStart = filters.orderDateRange[0];
    query.dateEnd = filters.orderDateRange[1];
  }
  if (filters.createRange) {
    // 创建时间 = create_time；后端用独立字段承接，不能复用 dateStart（那是 order_date）
    query.createTimeStart = filters.createRange[0];
    query.createTimeEnd = filters.createRange[1];
  }
  const scope = scopeOf(category);
  if (scope) query.scope = scope;

  return query;
}
