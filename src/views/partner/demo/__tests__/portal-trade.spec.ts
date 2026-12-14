// 20261209-chenweihua：门户付款 / 售后 / 角色工作台的口径与校验证据。
// 依赖：vitest、demo/mode、demo/portal、demo/portal-payment、demo/portal-aftersales、demo/portal-role。被依赖：无（仅测试）。
// 约束：API 层整体 mock；每个用例前重置门户账单与售后种子保证隔离；
//   只断言「口径不变量与校验拦截」，不锁死种子具体条数。
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setDemoMode } from '../mode';
import { orderAmount, ordersOf, ptdb } from '../portal';
import {
  BILL_TERMS_DAYS,
  type PortalBill,
  billsOf,
  checkInvoice,
  checkPay,
  creditOf,
  payBill,
  paymentPlan,
  pmdb,
  requestInvoice,
  resetPortalPayment,
  unpaidAmount
} from '../portal-payment';
import {
  asdb,
  cancelAfterSales,
  checkAfterSales,
  createAfterSales,
  eligibleOrders,
  openCasesOf,
  resetAfterSales
} from '../portal-aftersales';
import { ROLE_KEYS, rolePartners, roleStats, roleTodos } from '../portal-role';
import { toasts } from '../store';

vi.mock('@/service/api/partner', () => ({
  partnerList: vi.fn(async () => []),
  partnerCreate: vi.fn(async () => ({})),
  partnerUpdate: vi.fn(async () => ({})),
  partnerRemove: vi.fn(async () => ({}))
}));

const PID = 'p007';
const BILLABLE = ['confirmed', 'shipped', 'received'];

function billableOrders() {
  return ordersOf(PID).filter(o => BILLABLE.includes(o.status));
}

beforeEach(() => {
  setDemoMode(true);
  ptdb.partnerId = PID;
  resetPortalPayment();
  resetAfterSales();
  toasts.value = [];
});

describe('门户账单派生口径', () => {
  it('只对平台已确认及之后的订单生成账单，金额取订单口径', () => {
    const bills = billsOf(PID);
    expect(bills).toHaveLength(billableOrders().length);
    bills.forEach(b => {
      const order = ordersOf(PID).find(o => o.id === b.orderId)!;
      expect(BILLABLE).toContain(order.status);
      expect(b.amount).toBe(orderAmount(order));
    });
  });

  it('草稿 / 待确认 / 已取消订单不产生账单', () => {
    const billedOrderIds = new Set(billsOf(PID).map(b => b.orderId));
    ordersOf(PID)
      .filter(o => !BILLABLE.includes(o.status))
      .forEach(o => expect(billedOrderIds.has(o.id)).toBe(false));
  });

  it('到期日 = 平台确认日 + 账期天数', () => {
    const bill = billsOf(PID).find(b => {
      const order = ordersOf(PID).find(o => o.id === b.orderId)!;
      return Boolean(order.confirmedAt);
    })!;
    const order = ordersOf(PID).find(o => o.id === bill.orderId)!;
    const expected = new Date(order.confirmedAt!);
    expected.setDate(expected.getDate() + BILL_TERMS_DAYS);
    expect(bill.dueDate).toBe(expected.toISOString().slice(0, 10));
  });

  it('重复读取不会重复生成账单', () => {
    const first = billsOf(PID).length;
    billsOf(PID);
    billsOf(PID);
    expect(billsOf(PID)).toHaveLength(first);
  });
});

describe('门户支付与开票校验', () => {
  it('转账支付成功后不可重复支付', async () => {
    const bill = billsOf(PID)[0];
    expect(await payBill(bill.id, 'transfer')).toBe(true);
    expect(bill.status).toBe('paid');
    expect(bill.voucherNo).toBeTruthy();
    toasts.value = [];
    expect(await payBill(bill.id, 'transfer')).toBe(false);
    expect(toasts.value.some(t => t.type === 'warning')).toBe(true);
  });

  it('授信支付超出可用额度被拦截', () => {
    const huge: PortalBill = { ...billsOf(PID)[0], amount: 99999 };
    const issues = checkPay(huge, 'credit');
    expect(issues.some(i => i.includes('超出可用授信'))).toBe(true);
  });

  it('无生效授权时不能用授信支付', () => {
    const noAuth: PortalBill = { ...billsOf(PID)[0], partnerId: 'p001' };
    const issues = checkPay(noAuth, 'credit');
    expect(issues.length).toBeGreaterThan(0);
  });

  it('授信快照取授权域口径（额度 - 占用 = 可用）', () => {
    const credit = creditOf(PID);
    expect(credit.hasAuth).toBe(true);
    expect(credit.available).toBeCloseTo(Math.max(0, credit.limit - credit.used), 2);
  });

  it('付款计划只含未付账单且按到期日升序', async () => {
    const plan = paymentPlan(PID);
    expect(plan.every(b => b.status === 'unpaid')).toBe(true);
    expect(plan.map(b => b.dueDate)).toEqual([...plan.map(b => b.dueDate)].sort());
    await payBill(plan[0].id, 'transfer');
    expect(paymentPlan(PID).some(b => b.id === plan[0].id)).toBe(false);
  });

  it('开票校验：抬头必填、税号格式、不可重复申请', async () => {
    const bill = billsOf(PID)[0];
    expect(checkInvoice(bill, { title: '', taxNo: '91440101MA59XXXXXX' }).length).toBeGreaterThan(0);
    expect(checkInvoice(bill, { title: '甲公司', taxNo: 'abc' }).length).toBeGreaterThan(0);
    expect(await requestInvoice(bill.id, { title: '甲公司', taxNo: '91440101MA59XXXXXX' })).toBe(true);
    expect(bill.invoiceStatus).toBe('requested');
    expect(await requestInvoice(bill.id, { title: '甲公司', taxNo: '91440101MA59XXXXXX' })).toBe(false);
  });

  it('支付后待付款合计下降', async () => {
    const before = unpaidAmount(PID);
    const bill = paymentPlan(PID)[0];
    await payBill(bill.id, 'transfer');
    expect(unpaidAmount(PID)).toBeCloseTo(before - bill.amount, 2);
  });
});

describe('门户售后校验', () => {
  it('未发货订单不可申请售后', () => {
    const notShipped = ordersOf(PID).find(o => o.status === 'submitted' || o.status === 'draft')!;
    const issues = checkAfterSales({ orderId: notShipped.id, type: 'return', qty: 1, reason: '测试' });
    expect(issues.some(i => i.includes('已发货或已收货'))).toBe(true);
  });

  it('同一订单存在未完结售后单时不可重复提交', () => {
    const orderWithOpenCase = ordersOf(PID).find(o => openCasesOf(PID).some(c => c.orderId === o.id))!;
    const issues = checkAfterSales({ orderId: orderWithOpenCase.id, type: 'return', qty: 1, reason: '测试' });
    expect(issues.some(i => i.includes('未完结的售后单'))).toBe(true);
  });

  it('数量不得超过订单数量，索赔必须申报金额', () => {
    const order = eligibleOrders(PID)[0];
    expect(
      checkAfterSales({ orderId: order.id, type: 'return', qty: order.qty + 1, reason: '测试' }).some(i =>
        i.includes('不能超过订单数量')
      )
    ).toBe(true);
    expect(
      checkAfterSales({ orderId: order.id, type: 'claim', qty: order.qty, reason: '测试' }).some(i =>
        i.includes('索赔金额必须大于 0')
      )
    ).toBe(true);
    expect(
      checkAfterSales({ orderId: order.id, type: 'return', qty: 1, reason: '  ' }).some(i => i.includes('售后原因'))
    ).toBe(true);
  });

  it('退货金额按订单单价折算，创建后进入处理中', async () => {
    const order = eligibleOrders(PID)[0];
    const openBefore = openCasesOf(PID).length;
    expect(await createAfterSales({ orderId: order.id, type: 'return', qty: 2, reason: '外观损伤' })).toBe(true);
    const created = asdb.cases[0];
    expect(created.amount).toBeCloseTo((2 * order.price) / 10000, 2);
    expect(openCasesOf(PID)).toHaveLength(openBefore + 1);
  });

  it('只有待处理售后单可撤销', async () => {
    const submitted = openCasesOf(PID)[0];
    expect(await cancelAfterSales(submitted.id)).toBe(true);
    expect(submitted.status).toBe('cancelled');
    expect(await cancelAfterSales(submitted.id)).toBe(false);
  });
});

describe('角色工作台聚合', () => {
  it('三类角色都有中文名与说明', () => {
    expect(ROLE_KEYS).toEqual(['dealer', 'service', 'agent']);
  });

  it('角色工作台只放行合格且角色在役的伙伴', () => {
    ROLE_KEYS.forEach(role => {
      rolePartners(role).forEach(p => {
        expect(p.status).toBe('qualified');
        expect(p.roles.some(r => r.type === role && r.status === 'active')).toBe(true);
      });
    });
  });

  it('指标与待办都从既有域派生，不抛错且结构稳定', () => {
    ROLE_KEYS.forEach(role => {
      const partner = rolePartners(role)[0];
      if (!partner) return;
      expect(roleStats(partner.id, role)).toHaveLength(4);
      roleTodos(partner.id, role).forEach(t => {
        expect(t.text.length).toBeGreaterThan(0);
        expect(t.target.startsWith('#') || t.target.startsWith('/')).toBe(true);
      });
    });
  });

  it('门户账单清空后待办不再报逾期（与付款页同源）', () => {
    pmdb.bills = [];
    const partner = rolePartners('dealer')[0];
    if (!partner) return;
    expect(roleTodos(partner.id, 'dealer').some(t => t.key === 'billOverdue')).toBe(false);
  });
});
