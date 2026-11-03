/**
 * 商机报价的共享计算层（《产品报价》《确认报价》《选择产品》三张原型共用）
 *
 * 20261029-chenweihua：
 * - 报价行存在商机的 products（jsonb）里，后端把它当**透传文本**处理
 *   （Cmd 里是 Object，出入参都原样序列化），所以产品编号 / 标准单价 / 折扣 /
 *   规格 / 礼品 / 备注这些原型字段直接跟着 jsonb 走，不需要建列；
 * - 「整单折扣」没有对应的列，用「商机金额」与「产品总金额」的关系反推：
 *   折扣 = (1 - 商机金额 ÷ 产品总金额) × 100。
 *   提交报价时把折后金额写回商机金额 ⇒ 刷新后还能算出同一个折扣，不丢值。
 *
 * <p>口径说明：报价总金额 = 产品总金额 × (1 - 整单折扣 ÷ 100)，
 * 原型《确认报价》底部就是这么给的（整单折扣(%) 是输入框，报价总金额(元) 是结果框）。
 */
import type { CrmProductItem, CrmQuoteLine } from '@/types/api/crms';

/** 报价汇总 */
export interface CrmQuoteSummary {
  /** 产品记录条数 */
  count: number;
  /** 产品总数量 */
  quantity: number;
  /** 产品总金额（折前） */
  amount: number;
  /** 整单折扣（百分数） */
  discount: number;
  /** 报价总金额（折后） */
  total: number;
}

/** 四舍五入到分 */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** 行总价 = 实际售价 × 数量 */
export function lineAmount(line: CrmQuoteLine): number {
  return round2(line.price * line.quantity);
}

/**
 * jsonb（products）→ 页面报价行。
 *
 * 老数据（种子数据）只有 productId / productName / price / quantity / amount 五个字段，
 * 这里给缺省值：编号回退到 productId，标准单价回退到实际售价。
 */
export function toQuoteLines(products?: CrmProductItem[] | null): CrmQuoteLine[] {
  return (products ?? []).map(item => ({
    productNo: item.productNo ?? item.productId ?? '',
    productName: item.productName ?? '',
    standardPrice: item.standardPrice ?? item.price ?? 0,
    price: item.price ?? 0,
    quantity: item.quantity ?? 0,
    discount: item.discount ?? 0,
    spec: item.spec ?? '',
    gift: item.gift ?? '',
    remark: item.remark ?? ''
  }));
}

/** 页面报价行 → jsonb（products） */
export function toProductItems(lines: CrmQuoteLine[]): CrmProductItem[] {
  return lines.map(line => ({
    productId: line.productNo.trim() || null,
    productNo: line.productNo.trim() || null,
    productName: line.productName.trim(),
    standardPrice: line.standardPrice,
    price: line.price,
    quantity: line.quantity,
    amount: lineAmount(line),
    discount: line.discount,
    spec: line.spec.trim() || null,
    gift: line.gift.trim() || null,
    remark: line.remark.trim() || null
  }));
}

/** 汇总：条数 / 总数量 / 产品总金额 / 整单折扣 / 报价总金额 */
export function calcQuoteSummary(lines: CrmQuoteLine[], orderDiscount: number): CrmQuoteSummary {
  const amount = round2(lines.reduce((sum, line) => sum + lineAmount(line), 0));
  const discount = Math.min(100, Math.max(0, orderDiscount || 0));
  return {
    count: lines.length,
    quantity: lines.reduce((sum, line) => sum + (line.quantity || 0), 0),
    amount,
    discount,
    total: round2(amount * (1 - discount / 100))
  };
}

/**
 * 由「商机金额」与「产品总金额」反推整单折扣。
 *
 * @param productTotal 产品总金额（折前）
 * @param opportunityAmount 商机金额（提交报价后写的是折后金额）
 */
export function calcOrderDiscount(productTotal: number, opportunityAmount?: number | null): number {
  if (!productTotal || opportunityAmount === null || opportunityAmount === undefined) return 0;
  const discount = (1 - opportunityAmount / productTotal) * 100;
  if (!Number.isFinite(discount)) return 0;
  return Math.round(Math.min(100, Math.max(0, discount)) * 10) / 10;
}
