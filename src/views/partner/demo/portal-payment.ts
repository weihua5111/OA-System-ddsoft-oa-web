// 20261209-chenweihua：门户付款数据层（应付账单 + 付款计划 + 授信额度 + 开票申请）。
// 依赖：vue、demo/portal（订单与金额口径）、demo/authorization（授信额度与占用）、demo/store（pushToast）、demo/source（写守卫）。
// 被依赖：demo/portal-role、demo/source、views/partner/workbench。
// 约束：账单不另建金额口径——一律由门户订单派生（数量 × 单价 / 10000，万元）；
//       授信可用额复用授权域 occupancyOf，门户只读不写他域；账期与逾期判定只在本文件；
//       写操作只走动作函数，校验失败 pushToast 点名原因。
import { reactive } from 'vue';
import { type Authorization, adb, occupancyOf } from './authorization';
import { type PortalOrder, orderAmount, ordersOf } from './portal';
import { pushToast } from './store';
import { blockSpecializedWrite } from './source';

// 类型与状态字典

export type BillStatus = 'unpaid' | 'paid';
export type PayMethod = 'transfer' | 'credit';
export type InvoiceStatus = 'none' | 'requested';

export interface PortalBill {
  id: string;
  billNo: string;
  partnerId: string;
  orderId: string;
  orderNo: string;
  product: string;
  qty: number;
  /** 成交单价（元/件），与订单同源 */
  price: number;
  /** 应付金额（万元），取订单金额口径 */
  amount: number;
  dueDate: string;
  status: BillStatus;
  paidAt?: string;
  method?: PayMethod;
  /** 支付凭证号（演示：转账流水 / 授信支付单号） */
  voucherNo?: string;
  invoiceStatus: InvoiceStatus;
  invoiceTitle?: string;
  invoiceTaxNo?: string;
  invoicedAt?: string;
}

/** 账期：平台确认订单后 30 天内付款；逾期判定与罚息都不做，逾期只作为催办口径 */
export const BILL_TERMS_DAYS = 30;

export const payMethodLabel: Record<PayMethod, string> = {
  transfer: '银行转账',
  credit: '授信支付'
};

export const billStatusLabel: Record<BillStatus, string> = {
  unpaid: '待付款',
  paid: '已付款'
};

export const invoiceStatusLabel: Record<InvoiceStatus, string> = {
  none: '未开票',
  requested: '开票中'
};

// 账单存储：账单由订单派生，种子在首次读取时按订单补齐（见 syncBills）

export const pmdb = reactive({
  bills: [] as PortalBill[]
});

let seq = 8100;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}${seq}`;
}
function today(): string {
  return new Date().toISOString().slice(0, 10);
}
function addDays(date: string, days: number): string {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}
function daysSince(date: string): number {
  return Math.round((new Date(today()).getTime() - new Date(date).getTime()) / 86400000);
}

/** 参与计费的订单状态：平台已确认即产生应付，未确认/草稿/取消不计费 */
const BILLABLE_STATUS = ['confirmed', 'shipped', 'received'];

/** 按订单补齐账单：只对已确认及之后的订单生成，订单取消后账单一并作废（不保留历史演示脏数据） */
function syncBills(partnerId: string): void {
  const orders = ordersOf(partnerId).filter(o => BILLABLE_STATUS.includes(o.status));
  orders.forEach(o => {
    if (pmdb.bills.some(b => b.orderId === o.id)) return;
    pmdb.bills.push({
      id: nextId('bl'),
      billNo: `BL-${o.orderNo.slice(3)}`,
      partnerId,
      orderId: o.id,
      orderNo: o.orderNo,
      product: o.product,
      qty: o.qty,
      price: o.price,
      amount: orderAmount(o),
      dueDate: addDays(o.confirmedAt ?? o.createdAt, BILL_TERMS_DAYS),
      status: 'unpaid',
      invoiceStatus: 'none'
    });
  });
}

// 派生口径

export function billsOf(partnerId: string): PortalBill[] {
  syncBills(partnerId);
  return pmdb.bills.filter(b => b.partnerId === partnerId);
}

export function isBillOverdue(b: PortalBill): boolean {
  return b.status === 'unpaid' && daysSince(b.dueDate) > 0;
}

export function overdueDays(b: PortalBill): number {
  return isBillOverdue(b) ? daysSince(b.dueDate) : 0;
}

export function unpaidAmount(partnerId: string): number {
  return Number(
    billsOf(partnerId)
      .filter(b => b.status === 'unpaid')
      .reduce((s, b) => s + b.amount, 0)
      .toFixed(2)
  );
}

/** 付款计划：未付账单按到期日升序，就是伙伴接下来要付的顺序 */
export function paymentPlan(partnerId: string): PortalBill[] {
  return billsOf(partnerId)
    .filter(b => b.status === 'unpaid')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

/** 伙伴当前生效授权（授信额度来源）；无生效授权即无可用额度 */
export function activeAuthOf(partnerId: string): Authorization | undefined {
  return adb.auths.find(a => a.partnerId === partnerId && a.status === 'active');
}

export interface CreditSnapshot {
  hasAuth: boolean;
  limit: number;
  used: number;
  available: number;
  validTo?: string;
}

/** 授信快照：额度与占用取授权域口径，门户不另算；无授权时额度为 0 */
export function creditOf(partnerId: string): CreditSnapshot {
  const auth = activeAuthOf(partnerId);
  if (!auth) return { hasAuth: false, limit: 0, used: 0, available: 0 };
  const occ = occupancyOf(auth);
  return {
    hasAuth: true,
    limit: auth.creditLimit,
    used: occ.used,
    available: Number(Math.max(0, auth.creditLimit - occ.used).toFixed(2)),
    validTo: auth.validTo
  };
}

// 动作

export function checkPay(b: PortalBill, method: PayMethod): string[] {
  const issues: string[] = [];
  if (b.status !== 'unpaid') issues.push('该账单已付款，不能重复支付');
  if (method === 'credit') {
    const credit = creditOf(b.partnerId);
    if (!credit.hasAuth) issues.push('没有生效中的授权，不能使用授信支付');
    else if (b.amount > credit.available) {
      issues.push(`超出可用授信：应付 ${b.amount} 万 > 可用 ${credit.available} 万`);
    }
  }
  return issues;
}

export async function payBill(id: string, method: PayMethod): Promise<boolean> {
  if (blockSpecializedWrite()) return false;
  const b = pmdb.bills.find(x => x.id === id);
  if (!b) {
    pushToast('warning', '账单不存在');
    return false;
  }
  const issues = checkPay(b, method);
  if (issues.length) {
    pushToast('warning', `支付被拦截：${issues.join('；')}`);
    return false;
  }
  b.status = 'paid';
  b.method = method;
  b.paidAt = today();
  b.voucherNo = `${method === 'credit' ? 'CR' : 'TR'}-${today().replace(/-/g, '')}-${String(seq).slice(-4)}`;
  pushToast('success', `账单 ${b.billNo} 已支付（${payMethodLabel[method]}）`);
  return true;
}

export function checkInvoice(b: PortalBill, input: { title: string; taxNo: string }): string[] {
  const issues: string[] = [];
  if (b.invoiceStatus !== 'none') issues.push('该账单已申请开票，不能重复申请');
  if (!input.title.trim()) issues.push('请填写发票抬头');
  if (!/^[A-Z0-9]{15,20}$/.test(input.taxNo.trim().toUpperCase())) {
    issues.push('税号须为 15–20 位大写字母或数字');
  }
  return issues;
}

export async function requestInvoice(id: string, input: { title: string; taxNo: string }): Promise<boolean> {
  if (blockSpecializedWrite()) return false;
  const b = pmdb.bills.find(x => x.id === id);
  if (!b) {
    pushToast('warning', '账单不存在');
    return false;
  }
  const issues = checkInvoice(b, input);
  if (issues.length) {
    pushToast('warning', `开票申请被拦截：${issues.join('；')}`);
    return false;
  }
  b.invoiceStatus = 'requested';
  b.invoiceTitle = input.title.trim();
  b.invoiceTaxNo = input.taxNo.trim().toUpperCase();
  b.invoicedAt = today();
  pushToast('success', `账单 ${b.billNo} 开票申请已提交`);
  return true;
}

/** 订单是否已结清：门户订单与账单一对一，账单付清即视为结清 */
export function isOrderSettled(o: PortalOrder): boolean {
  return pmdb.bills.some(b => b.orderId === o.id && b.status === 'paid');
}

export function resetPortalPayment(): void {
  pmdb.bills = [];
}
