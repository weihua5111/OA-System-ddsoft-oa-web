import { genSid, mockDb } from '../mock/db';
import { fuzzyMatch, pageSlice, request } from '../utils/request';
import type { Invoice, PageQuery, PageResult, PayDirection, PaymentPlan, PaymentRecord } from '../types';

export interface PlanQuery extends PageQuery {
  direction?: PayDirection;
  status?: string;
  keyword?: string;
  overdue?: boolean;
  upcoming?: boolean;
}

/** 全部收付款计划台账（跨合同） */
export function getPlanLedger(
  query: PlanQuery
): Promise<PageResult<PaymentPlan & { contractNo: string; contractName: string; counterparty: string }>> {
  return request(() => {
    let list = mockDb.plans.map(p => {
      const c = mockDb.contracts.find(x => x.id === p.contractId);
      let cpName = '';
      if (c) cpName = p.direction === 'receive' ? c.partyB : c.partyA;
      return {
        ...p,
        contractNo: c?.contractNo ?? '',
        contractName: c?.name ?? '',
        counterparty: cpName.replace('思软信息科技集团有限公司', '') || cpName
      };
    });
    if (query.direction) list = list.filter(p => p.direction === query.direction);
    if (query.status) list = list.filter(p => p.status === query.status);
    list = fuzzyMatch(list, query.keyword, p => `${p.contractNo} ${p.contractName} ${p.name}`);
    const today = new Date().toISOString().slice(0, 10);
    if (query.overdue)
      list = list.filter(p => p.status === 'overdue' || (p.status === 'pending' && p.planDate < today));
    if (query.upcoming) {
      const soon = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
      list = list.filter(p => p.status === 'pending' && p.planDate >= today && p.planDate <= soon);
    }
    list.sort((a, b) => a.planDate.localeCompare(b.planDate));
    return pageSlice(list, query);
  });
}

export interface LedgerSummary {
  planCount: number;
  totalPlanAmount: number;
  settledAmount: number;
  pendingAmount: number;
  overdueAmount: number;
  upcoming30: number;
}

export function getLedgerSummary(direction?: PayDirection): Promise<LedgerSummary> {
  return request(() => {
    let plans = mockDb.plans;
    if (direction) plans = plans.filter(p => p.direction === direction);
    const today = new Date().toISOString().slice(0, 10);
    const soon = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    const unpaid = (p: PaymentPlan) => Math.max(0, p.amount - (p.paidAmount ?? 0));
    const isOverdue = (p: PaymentPlan) => p.status === 'overdue' || (p.status !== 'settled' && p.planDate < today);
    return {
      planCount: plans.length,
      totalPlanAmount: plans.reduce((s, p) => s + p.amount, 0),
      settledAmount: plans.reduce((s, p) => s + (p.paidAmount ?? 0), 0),
      pendingAmount: plans.filter(p => !isOverdue(p) && p.status !== 'settled').reduce((s, p) => s + unpaid(p), 0),
      overdueAmount: plans.filter(isOverdue).reduce((s, p) => s + unpaid(p), 0),
      upcoming30: plans
        .filter(p => p.status !== 'settled' && !isOverdue(p) && p.planDate <= soon)
        .reduce((s, p) => s + unpaid(p), 0)
    };
  });
}

/** 新增付款计划 */
export function addPlan(input: Partial<PaymentPlan> & { contractId: string }): Promise<PaymentPlan> {
  return request(() => {
    const plan: PaymentPlan = {
      id: genSid('plan'),
      contractId: input.contractId,
      direction: input.direction ?? 'pay',
      batchNo: input.batchNo ?? mockDb.plans.filter(p => p.contractId === input.contractId).length + 1,
      name: input.name ?? '计划',
      ratio: input.ratio ?? 0,
      amount: input.amount ?? 0,
      planDate: input.planDate ?? new Date().toISOString().slice(0, 10),
      condition: input.condition ?? '',
      status: 'pending',
      paidAmount: 0
    };
    mockDb.plans.push(plan);
    const c = mockDb.findById(mockDb.contracts, input.contractId);
    if (c) {
      c.planCount = (c.planCount ?? 0) + 1;
      c.totalPlanAmount = (c.totalPlanAmount ?? 0) + plan.amount;
    }
    return plan;
  });
}

/** 收付款流水台账（跨合同） */
export function getRecordLedger(
  query: { direction?: PayDirection; status?: string; keyword?: string } & PageQuery
): Promise<PageResult<PaymentRecord & { contractNo: string; contractName: string; planName?: string }>> {
  return request(() => {
    let list = mockDb.records.map(r => {
      const c = mockDb.contracts.find(x => x.id === r.contractId);
      const pn = r.planId ? mockDb.findById(mockDb.plans, r.planId)?.name : '';
      return { ...r, contractNo: c?.contractNo ?? '', contractName: c?.name ?? '', planName: pn };
    });
    if (query.direction) list = list.filter(r => r.direction === query.direction);
    if (query.status) list = list.filter(r => r.status === query.status);
    list = fuzzyMatch(list, query.keyword, r => `${r.contractNo} ${r.contractName} ${r.payer} ${r.payee}`);
    list.sort((a, b) => b.payDate.localeCompare(a.payDate));
    return pageSlice(list, query);
  });
}

export function addPaymentRecord(input: Partial<PaymentRecord>): Promise<PaymentRecord> {
  // 演示数据构造：一个记录要同时回填合同、计划、方向等默认值，分支集中在此，豁免复杂度
  // eslint-disable-next-line complexity
  return request(() => {
    // 未显式指定合同时，由 planId 反查计划归属
    const plan = input.planId ? mockDb.findById(mockDb.plans, input.planId) : undefined;
    const rec: PaymentRecord = {
      id: genSid('rec'),
      contractId: input.contractId ?? plan?.contractId ?? '',
      direction: input.direction ?? 'pay',
      planId: input.planId,
      amount: input.amount ?? 0,
      payDate: input.payDate ?? new Date().toISOString().slice(0, 10),
      method: input.method ?? '银行转账',
      accountName: input.accountName ?? '',
      accountNo: input.accountNo ?? '',
      payer: input.payer ?? '',
      payee: input.payee ?? '',
      status: input.status ?? 'success',
      remark: input.remark
    };
    mockDb.records.push(rec);
    // 同步计划 + 合同统计
    if (plan && rec.status === 'success') {
      plan.paidAmount = (plan.paidAmount ?? 0) + rec.amount;
      plan.status = plan.paidAmount >= plan.amount ? 'settled' : 'partial';
    }
    const c = mockDb.findById(mockDb.contracts, rec.contractId);
    if (c && rec.status === 'success') {
      if (rec.direction === 'receive') c.receivedAmount = (c.receivedAmount ?? 0) + rec.amount;
      else c.paymentAmount = (c.paymentAmount ?? 0) + rec.amount;
      c.updatedAt = new Date().toISOString().slice(0, 10);
    }
    return rec;
  });
}

/** 发票台账 */
export function getInvoiceLedger(
  query: { direction?: PayDirection; status?: string; keyword?: string } & PageQuery
): Promise<PageResult<Invoice & { contractNo: string; contractName: string }>> {
  return request(() => {
    let list = mockDb.invoices.map(v => {
      const c = mockDb.contracts.find(x => x.id === v.contractId);
      return { ...v, contractNo: c?.contractNo ?? '', contractName: c?.name ?? '' };
    });
    if (query.direction) list = list.filter(v => v.direction === query.direction);
    if (query.status) list = list.filter(v => v.status === query.status);
    list = fuzzyMatch(list, query.keyword, v => `${v.invoiceNo} ${v.contractNo} ${v.buyer ?? ''} ${v.seller ?? ''}`);
    list.sort((a, b) => b.issueDate.localeCompare(a.issueDate));
    return pageSlice(list, query);
  });
}
