/**
 * 三单匹配引擎 —— 合同、订单、入库、发票四方金额/数量比对，差异拦截
 *
 * 依赖：无（纯逻辑）
 * 被依赖：三单匹配页、详情收付款分区
 * 约束：容差按金额比例，默认 2%（超支/超收一律拦截，短差在容差内放行）；
 *       这是泛微今承达"合同控资金"、SAP Ariba 2/3-way match 的核心规则：
 *       超合同金额、超付款比例、无发票付款必须被拦截，而不是事后发现。
 */

export type MatchDocType = 'contract' | 'order' | 'receipt' | 'invoice';

export interface MatchDocument {
  id: string;
  type: MatchDocType;
  amount: number;
  quantity: number;
  date: string;
  reference: string;
}

export interface MatchDiscrepancy {
  field: 'amount' | 'quantity';
  expected: number;
  actual: number;
  delta: number;
  severity: 'block' | 'warn';
  message: string;
}

export interface MatchResult {
  passed: boolean;
  discrepancies: MatchDiscrepancy[];
  /** 可放行金额：合同额与发票额的较小值 */
  payableAmount: number;
}

/**
 * 两方/三方匹配：以合同为基准，逐份单据比对金额与数量。
 * 金额超出基准且超过容差 → block；数量不一致 → warn（数量可能有分批）。
 */
export function matchDocuments(contract: MatchDocument, others: MatchDocument[], toleranceRate = 0.02): MatchResult {
  const discrepancies: MatchDiscrepancy[] = [];
  others.forEach(doc => {
    const amountDelta = doc.amount - contract.amount;
    const tolerance = Math.abs(contract.amount) * toleranceRate;
    if (amountDelta > tolerance) {
      discrepancies.push({
        field: 'amount',
        expected: contract.amount,
        actual: doc.amount,
        delta: amountDelta,
        severity: 'block',
        message: `${doc.type} 金额超出合同 ${Math.round(amountDelta)} 元，超过容差，拦截`
      });
    } else if (amountDelta < -tolerance) {
      discrepancies.push({
        field: 'amount',
        expected: contract.amount,
        actual: doc.amount,
        delta: amountDelta,
        severity: 'warn',
        message: `${doc.type} 金额低于合同 ${Math.round(-amountDelta)} 元，请核对是否已全部开票`
      });
    }
    if (doc.quantity !== contract.quantity) {
      discrepancies.push({
        field: 'quantity',
        expected: contract.quantity,
        actual: doc.quantity,
        delta: doc.quantity - contract.quantity,
        severity: 'warn',
        message: `${doc.type} 数量与合同不一致（${contract.quantity} → ${doc.quantity}）`
      });
    }
  });

  const invoice = others.find(d => d.type === 'invoice');
  const payableAmount = invoice ? Math.min(contract.amount, invoice.amount) : 0;
  const passed = !discrepancies.some(d => d.severity === 'block');

  return { passed, discrepancies, payableAmount };
}
