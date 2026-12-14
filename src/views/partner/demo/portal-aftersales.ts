// 20261209-chenweihua：门户售后数据层（退货 / 换货 / 索赔申请与跟踪）。
// 依赖：vue、demo/portal（订单、金额口径与门户身份）、demo/store（pushToast）、demo/source（写守卫）。
// 被依赖：demo/portal-role、demo/source、views/partner/workbench。
// 约束：只有已发货 / 已收货订单可申请；同一订单存在未完结售后单时不得重复提交；
//       退货换货金额按订单单价折算（万元），索赔金额由伙伴申报；写操作只走动作函数，校验失败 pushToast 点名原因。
//       后端目前只有采购侧退货（/partner/returnOrder），换货与索赔尚无表无接口，此处为前端先行。
import { reactive } from 'vue';
import { type PortalOrder, ordersOf, ptdb } from './portal';
import { pushToast } from './store';
import { blockSpecializedWrite } from './source';

// 类型与状态字典

export type AfterSalesType = 'return' | 'exchange' | 'claim';
export type AfterSalesStatus = 'submitted' | 'approved' | 'rejected' | 'done' | 'cancelled';

export interface AfterSalesCase {
  id: string;
  asNo: string;
  partnerId: string;
  orderId: string;
  orderNo: string;
  sku: string;
  product: string;
  type: AfterSalesType;
  /** 退货 / 换货数量；索赔固定取订单数量 */
  qty: number;
  /** 涉及金额（万元）：退货 / 换货按订单单价折算，索赔取申报金额 */
  amount: number;
  reason: string;
  status: AfterSalesStatus;
  createdAt: string;
  handledAt?: string;
  reply?: string;
}

export const afterSalesTypeLabel: Record<AfterSalesType, string> = {
  return: '退货',
  exchange: '换货',
  claim: '索赔'
};

export const afterSalesStatusLabel: Record<AfterSalesStatus, string> = {
  submitted: '待处理',
  approved: '已受理',
  rejected: '已驳回',
  done: '已完结',
  cancelled: '已撤销'
};

export const afterSalesStatusTagType: Record<AfterSalesStatus, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
  submitted: 'warning',
  approved: 'info',
  rejected: 'error',
  done: 'success',
  cancelled: 'default'
};

/** 可申请售后的订单状态：未发货只能取消，不能售后 */
const AFTER_SALES_ORDER_STATUS = ['shipped', 'received'];
/** 未完结状态：存在即不允许对同一订单再次提交 */
const OPEN_STATUS: AfterSalesStatus[] = ['submitted', 'approved'];

// 种子（演示）：挂在既有门户订单上，数量与金额与订单口径一致

const caseSeed: AfterSalesCase[] = [
  {
    id: 'as01',
    asNo: 'AS-2026-0001',
    partnerId: 'p007',
    orderId: 'po01',
    orderNo: 'PO-2026-0001',
    sku: 'DQ-750W',
    product: '伺服电机 750W',
    type: 'return',
    qty: 4,
    amount: 1.02,
    reason: '到货 4 台外壳磕碰，客户拒收',
    status: 'done',
    createdAt: '2026-10-18',
    handledAt: '2026-10-22',
    reply: '已确认外观损伤，4 台退回并补发新品'
  },
  {
    id: 'as02',
    asNo: 'AS-2026-0002',
    partnerId: 'p007',
    orderId: 'po02',
    orderNo: 'PO-2026-0002',
    sku: 'JX-6205',
    product: '精密轴承 6205',
    type: 'claim',
    qty: 300,
    amount: 0.65,
    reason: '抽检发现 12 套游隙超差，要求补偿检验与返工费用',
    status: 'submitted',
    createdAt: '2026-11-20'
  }
];

export const asdb = reactive({
  cases: caseSeed.map(x => ({ ...x }))
});

let seq = 8200;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}${seq}`;
}
function today(): string {
  return new Date().toISOString().slice(0, 10);
}

// 派生口径

export function casesOf(partnerId: string): AfterSalesCase[] {
  return asdb.cases.filter(c => c.partnerId === partnerId);
}

export function openCasesOf(partnerId: string): AfterSalesCase[] {
  return casesOf(partnerId).filter(c => OPEN_STATUS.includes(c.status));
}

/** 可申请售后的订单：已发货 / 已收货，且没有未完结售后单 */
export function eligibleOrders(partnerId: string): PortalOrder[] {
  const openOrderIds = new Set(openCasesOf(partnerId).map(c => c.orderId));
  return ordersOf(partnerId).filter(o => AFTER_SALES_ORDER_STATUS.includes(o.status) && !openOrderIds.has(o.id));
}

// 动作

export interface CreateAfterSalesInput {
  orderId: string;
  type: AfterSalesType;
  qty: number;
  /** 索赔申报金额（万元），仅索赔类型使用 */
  claimAmount?: number;
  reason: string;
}

export function checkAfterSales(input: CreateAfterSalesInput): string[] {
  const issues: string[] = [];
  const order = ordersOf(ptdb.partnerId).find(o => o.id === input.orderId);
  if (!order) {
    issues.push('请选择可申请售后的订单');
  } else {
    if (!AFTER_SALES_ORDER_STATUS.includes(order.status)) issues.push('只有已发货或已收货的订单可以申请售后');
    if (openCasesOf(order.partnerId).some(c => c.orderId === order.id)) {
      issues.push('该订单已有未完结的售后单，请等处理结果');
    }
  }
  if (!input.reason.trim()) issues.push('请填写售后原因');
  if (input.type === 'claim') {
    if (!input.claimAmount || input.claimAmount <= 0) issues.push('索赔金额必须大于 0');
  } else if (order) {
    if (input.qty <= 0) issues.push('数量必须大于 0');
    else if (input.qty > order.qty) issues.push(`数量不能超过订单数量 ${order.qty}`);
  }
  return issues;
}

export async function createAfterSales(input: CreateAfterSalesInput): Promise<boolean> {
  if (blockSpecializedWrite()) return false;
  const issues = checkAfterSales(input);
  if (issues.length) {
    pushToast('warning', `售后申请被拦截：${issues.join('；')}`);
    return false;
  }
  const order = ordersOf(ptdb.partnerId).find(o => o.id === input.orderId)!;
  const qty = input.type === 'claim' ? order.qty : input.qty;
  const amount =
    input.type === 'claim'
      ? Number((input.claimAmount ?? 0).toFixed(2))
      : Number(((qty * order.price) / 10000).toFixed(2));
  asdb.cases.unshift({
    id: nextId('as'),
    asNo: `AS-${today().slice(0, 4)}-${String(seq).slice(-4)}`,
    partnerId: order.partnerId,
    orderId: order.id,
    orderNo: order.orderNo,
    sku: order.sku,
    product: order.product,
    type: input.type,
    qty,
    amount,
    reason: input.reason.trim(),
    status: 'submitted',
    createdAt: today()
  });
  pushToast('success', `售后申请已提交（${afterSalesTypeLabel[input.type]}）`);
  return true;
}

export async function cancelAfterSales(id: string): Promise<boolean> {
  if (blockSpecializedWrite()) return false;
  const c = asdb.cases.find(x => x.id === id);
  if (!c || c.status !== 'submitted') {
    pushToast('warning', '只有待处理的售后单可以撤销');
    return false;
  }
  c.status = 'cancelled';
  c.handledAt = today();
  pushToast('success', `售后单 ${c.asNo} 已撤销`);
  return true;
}

export function resetAfterSales(): void {
  asdb.cases = caseSeed.map(x => ({ ...x }));
}
