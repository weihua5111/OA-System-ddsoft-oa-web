import dayjs from 'dayjs';
import { genSid, mockDb } from '../mock/db';
import { fuzzyMatch, pageSlice, request } from '../utils/request';
import type {
  ArchiveRecord,
  Contract,
  ContractAttachment,
  ContractChange,
  ContractLog,
  ContractParty,
  ContractQuery,
  ContractRisk,
  ContractStatus,
  FollowupRecord,
  FulfillmentTask,
  Invoice,
  PageQuery,
  PageResult,
  PaymentPlan,
  PaymentRecord,
  RelatedContract,
  RiskLevel
} from '../types';

const TODAY = dayjs().format('YYYY-MM-DD');

/* ----------------------------- 列表与查询 ----------------------------- */

export interface ContractListResult extends PageResult<Contract> {
  totalAmount: number;
  filters: {
    statusCount: Record<ContractStatus, number>;
    typeCount: Record<string, number>;
  };
}

export function getContractList(query: ContractQuery & PageQuery): Promise<ContractListResult> {
  return request(() => {
    let list = [...mockDb.contracts];

    // 关键字（合同号/名称/相对方）
    list = fuzzyMatch(list, query.keyword, c => `${c.contractNo} ${c.name} ${c.partyA} ${c.partyB}`);
    if (query.status) list = list.filter(c => c.status === query.status);
    if (query.type) list = list.filter(c => c.type === query.type);
    if (query.direction) {
      list = list.filter(c =>
        query.direction === 'receive'
          ? ['sale', 'service', 'lease', 'framework'].includes(c.type)
          : !['sale', 'service', 'lease', 'framework'].includes(c.type)
      );
    }
    if (query.counterpartyId) {
      // 通过 parties 按 counterpartyId 归集合同 id 集，相对方更名不丢关联
      const ids = new Set(mockDb.parties.filter(p => p.counterpartyId === query.counterpartyId).map(p => p.contractId));
      if (ids.size) list = list.filter(c => ids.has(c.id));
      else list = [];
    }
    if (query.owner) list = list.filter(c => c.owner === query.owner);
    if (query.department) list = list.filter(c => c.ownerDept === query.department);
    if (query.riskLevel) list = list.filter(c => c.riskLevel === query.riskLevel);
    if (query.amountRange) {
      const [min, max] = query.amountRange;
      list = list.filter(c => c.amount >= min && c.amount <= max);
    }
    if (query.signDateRange) {
      const [start, end] = query.signDateRange;
      list = list.filter(c => c.signDate >= start && c.signDate <= end);
    }
    if (query.expiryDateRange) {
      const [start, end] = query.expiryDateRange;
      list = list.filter(c => c.expiryDate >= start && c.expiryDate <= end);
    }
    if (query.expiringSoon) {
      const soon = dayjs(TODAY).add(90, 'day').format('YYYY-MM-DD');
      list = list.filter(c => c.status === 'active' && c.expiryDate >= TODAY && c.expiryDate <= soon);
    }
    if (query.overdue) {
      list = list.filter(c => c.status === 'active' && c.expiryDate < TODAY);
    }

    // 排序
    const sortKey = query.sortKey ?? 'updatedAt';
    const order = query.sortOrder === 'ascend' ? 1 : -1;
    list.sort((a, b) => {
      const va = a[sortKey as keyof Contract] ?? '';
      const vb = b[sortKey as keyof Contract] ?? '';
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * order;
      return String(va).localeCompare(String(vb)) * order;
    });

    const totalAmount = list.reduce((s, c) => s + c.amount, 0);
    const statusCount = {
      draft: 0,
      pending: 0,
      active: 0,
      completed: 0,
      archived: 0,
      terminated: 0,
      void: 0
    } as Record<ContractStatus, number>;
    const typeCount: Record<string, number> = {};
    list.forEach(c => {
      statusCount[c.status] += 1;
      typeCount[c.type] = (typeCount[c.type] ?? 0) + 1;
    });

    return { ...pageSlice(list, query), totalAmount, filters: { statusCount, typeCount } };
  });
}

export function getContractById(id: string): Promise<Contract | undefined> {
  return request(() => mockDb.findById(mockDb.contracts, id));
}

export function getContractDetail(id: string): Promise<{
  contract: Contract;
  parties: ContractParty[];
  related: RelatedContract[];
  attachments: ContractAttachment[];
  logs: ContractLog[];
  risk: ContractRisk | undefined;
  archive: ArchiveRecord | undefined;
}> {
  return request(() => {
    const contract = mockDb.findById(mockDb.contracts, id);
    if (!contract) throw new Error('合同不存在');
    return {
      contract,
      parties: mockDb.parties.filter(p => p.contractId === id),
      related: mockDb.related.filter(r => r.contractNo === contract.contractNo || r.name.includes(contract.contractNo)),
      attachments: mockDb.attachments.filter(a => a.contractId === id),
      logs: mockDb.logs.filter(l => l.contractId === id).sort((a, b) => a.time.localeCompare(b.time)),
      risk: mockDb.risks.find(r => r.contractId === id),
      archive: mockDb.archives.find(a => a.contractId === id)
    };
  });
}

/* ----------------------------- 新建 / 更新 / 删除 ----------------------------- */

export function createContract(input: Partial<Contract>): Promise<Contract> {
  return request(() => {
    const now = dayjs().format('YYYY-MM-DD');
    const contract: Contract = {
      id: genSid('ct'),
      contractNo: mockDb.nextContractNo(),
      name: input.name ?? '未命名合同',
      type: input.type ?? 'other',
      status: input.status ?? 'draft',
      amount: input.amount ?? 0,
      currency: 'CNY',
      partyA: input.partyA ?? '',
      partyB: input.partyB ?? '',
      signDate: input.signDate ?? now,
      effectiveDate: input.effectiveDate ?? now,
      expiryDate: input.expiryDate ?? now,
      owner: input.owner ?? '',
      ownerDept: input.ownerDept ?? '',
      mainContent: input.mainContent ?? '',
      keyClauses: input.keyClauses ?? [],
      settlementClause: input.settlementClause ?? '',
      source: 'manual',
      paymentAmount: 0,
      receivedAmount: 0,
      invoicedAmount: 0,
      riskLevel: input.riskLevel ?? 'low',
      updatedAt: now,
      totalPlanAmount: 0,
      planCount: 0
    };
    mockDb.contracts.unshift(contract);
    mockDb.logs.push({
      id: genSid('log'),
      contractId: contract.id,
      action: '创建合同',
      operator: contract.owner || '系统',
      operatorDept: contract.ownerDept || '-',
      time: now,
      detail: `新建合同《${contract.name}》`
    });
    return contract;
  });
}

export function updateContract(id: string, patch: Partial<Contract>): Promise<Contract | undefined> {
  return request(() => {
    const c = mockDb.findById(mockDb.contracts, id);
    if (!c) return undefined;
    Object.assign(c, patch, { updatedAt: dayjs().format('YYYY-MM-DD') });
    return c;
  });
}

export function changeContractStatus(id: string, status: ContractStatus, reason?: string): Promise<boolean> {
  return request(() => {
    const c = mockDb.findById(mockDb.contracts, id);
    if (!c) return false;
    c.status = status;
    c.updatedAt = TODAY;
    mockDb.logs.push({
      id: genSid('log'),
      contractId: id,
      action: `流转为「${status}」`,
      operator: '当前用户',
      operatorDept: c.ownerDept,
      time: TODAY,
      detail: reason ?? `合同状态变更为 ${status}`
    });
    return true;
  });
}

export function batchChangeStatus(ids: string[], status: ContractStatus): Promise<number> {
  return request(() => {
    let n = 0;
    ids.forEach(id => {
      const c = mockDb.findById(mockDb.contracts, id);
      if (c) {
        c.status = status;
        c.updatedAt = TODAY;
        n += 1;
      }
    });
    return n;
  });
}

export function batchDelete(ids: string[]): Promise<number> {
  return request(() => {
    let n = 0;
    ids.forEach(id => {
      if (mockDb.remove(mockDb.contracts, id)) {
        mockDb.plans = mockDb.plans.filter(x => x.contractId !== id);
        mockDb.records = mockDb.records.filter(x => x.contractId !== id);
        mockDb.invoices = mockDb.invoices.filter(x => x.contractId !== id);
        mockDb.tasks = mockDb.tasks.filter(x => x.contractId !== id);
        mockDb.changes = mockDb.changes.filter(x => x.contractId !== id);
        mockDb.risks = mockDb.risks.filter(x => x.contractId !== id);
        mockDb.archives = mockDb.archives.filter(x => x.contractId !== id);
        mockDb.attachments = mockDb.attachments.filter(x => x.contractId !== id);
        mockDb.logs = mockDb.logs.filter(x => x.contractId !== id);
        mockDb.contractClauses = mockDb.contractClauses.filter(x => x.contractId !== id);
        mockDb.versions = mockDb.versions.filter(x => x.contractId !== id);
        mockDb.signatures = mockDb.signatures.filter(x => x.contractId !== id);
        n += 1;
      }
    });
    return n;
  });
}

export function removeContract(id: string): Promise<boolean> {
  return request(() => mockDb.remove(mockDb.contracts, id));
}

/* ----------------------------- 续签与对比 ----------------------------- */

/** 续签：基于原合同生成新合同，并双向建立关联（补充协议） */
export function renewContract(
  contractId: string,
  input: { name?: string; amount?: number; months?: number; expiryDate?: string; note?: string }
): Promise<Contract> {
  return request(() => {
    const c = mockDb.findById(mockDb.contracts, contractId);
    if (!c) throw new Error('原合同不存在');
    const now = dayjs().format('YYYY-MM-DD');
    const expiry = input.expiryDate
      ? input.expiryDate
      : dayjs(now)
          .add(input.months && input.months > 0 ? input.months : 12, 'month')
          .format('YYYY-MM-DD');

    const nc: Contract = {
      id: genSid('ct'),
      contractNo: mockDb.nextContractNo(),
      name: input.name || `${c.name}（续签）`,
      type: c.type,
      status: 'pending',
      amount: input.amount ?? c.amount,
      currency: c.currency,
      partyA: c.partyA,
      partyB: c.partyB,
      signDate: now,
      effectiveDate: now,
      expiryDate: expiry,
      owner: c.owner,
      ownerDept: c.ownerDept,
      mainContent: c.mainContent,
      keyClauses: [...c.keyClauses],
      settlementClause: c.settlementClause,
      source: c.source,
      paymentAmount: 0,
      receivedAmount: 0,
      invoicedAmount: 0,
      riskLevel: c.riskLevel === 'high' ? 'medium' : c.riskLevel,
      updatedAt: now,
      totalPlanAmount: input.amount ?? c.amount,
      planCount: 0
    };
    mockDb.contracts.unshift(nc);

    // 复制参与方
    mockDb.parties.forEach(p => {
      if (p.contractId === contractId) {
        mockDb.parties.push({ ...p, id: genSid('cp_party'), contractId: nc.id });
      }
    });

    // 双向关联
    mockDb.related.push({
      id: genSid('rel'),
      relationType: 'supplement',
      contractNo: nc.contractNo,
      name: nc.name,
      amount: nc.amount,
      status: nc.status
    });
    mockDb.related.push({
      id: genSid('rel'),
      relationType: 'parent',
      contractNo: c.contractNo,
      name: c.name,
      amount: c.amount,
      status: c.status
    });

    // 日志
    mockDb.logs.push({
      id: genSid('log'),
      contractId: c.id,
      action: '合同续签',
      operator: '当前用户',
      operatorDept: c.ownerDept,
      time: now,
      detail: `基于本合同续签生成《${nc.name}》${input.note ? `（${input.note}）` : ''}`
    });
    mockDb.logs.push({
      id: genSid('log'),
      contractId: nc.id,
      action: '续签生成',
      operator: '当前用户',
      operatorDept: c.ownerDept,
      time: now,
      detail: `由《${c.name}》续签生成，有效期至 ${expiry}`
    });
    return nc;
  });
}

/** 合同对比：多合同核心维度提取 */
export interface ContractComparisonRow {
  id: string;
  contractNo: string;
  name: string;
  type: Contract['type'];
  status: ContractStatus;
  amount: number;
  currency: string;
  partyA: string;
  partyB: string;
  signDate: string;
  effectiveDate: string;
  expiryDate: string;
  owner: string;
  ownerDept: string;
  riskLevel: RiskLevel;
  receivedAmount: number;
  paymentAmount: number;
  invoicedAmount: number;
  planCount: number;
  totalPlanAmount: number;
  fulfillRate: number;
  daysToExpiry: number;
}

export function compareContracts(ids: string[]): Promise<ContractComparisonRow[]> {
  return request(() => {
    return ids
      .map(id => mockDb.findById(mockDb.contracts, id))
      .filter((c): c is Contract => Boolean(c))
      .map(c => {
        const settled = c.receivedAmount + c.paymentAmount;
        return {
          id: c.id,
          contractNo: c.contractNo,
          name: c.name,
          type: c.type,
          status: c.status,
          amount: c.amount,
          currency: c.currency,
          partyA: c.partyA,
          partyB: c.partyB,
          signDate: c.signDate,
          effectiveDate: c.effectiveDate,
          expiryDate: c.expiryDate,
          owner: c.owner,
          ownerDept: c.ownerDept,
          riskLevel: c.riskLevel,
          receivedAmount: c.receivedAmount,
          paymentAmount: c.paymentAmount,
          invoicedAmount: c.invoicedAmount,
          planCount: c.planCount ?? 0,
          totalPlanAmount: c.totalPlanAmount ?? 0,
          fulfillRate: c.amount > 0 ? Math.min(100, Math.round((settled / c.amount) * 100)) : 0,
          daysToExpiry: dayjs(c.expiryDate).diff(dayjs(), 'day')
        };
      });
  });
}

/* ----------------------------- 子域数据 ----------------------------- */

export function getContractParties(contractId: string): Promise<ContractParty[]> {
  return request(() => mockDb.parties.filter(p => p.contractId === contractId));
}

export function getPaymentPlans(contractId: string): Promise<PaymentPlan[]> {
  return request(() => mockDb.plans.filter(p => p.contractId === contractId));
}

export function getPaymentRecords(contractId: string): Promise<PaymentRecord[]> {
  return request(() => mockDb.records.filter(r => r.contractId === contractId));
}

export function getInvoices(contractId: string): Promise<Invoice[]> {
  return request(() => mockDb.invoices.filter(v => v.contractId === contractId));
}

export function getTasks(contractId: string): Promise<FulfillmentTask[]> {
  return request(() => mockDb.tasks.filter(t => t.contractId === contractId));
}

export function getTaskFollowups(taskId: string): Promise<FollowupRecord[]> {
  return request(() => mockDb.followups.filter(f => f.taskId === taskId));
}

export function addFollowup(taskId: string, content: string): Promise<FollowupRecord> {
  return request(() => {
    const rec: FollowupRecord = {
      id: genSid('fol'),
      taskId,
      content,
      operator: '当前用户',
      time: TODAY
    };
    mockDb.followups.push(rec);
    const task = mockDb.findById(mockDb.tasks, taskId);
    if (task) task.followupCount = (task.followupCount ?? 0) + 1;
    return rec;
  });
}

export function getChanges(contractId: string): Promise<ContractChange[]> {
  return request(() => mockDb.changes.filter(c => c.contractId === contractId));
}

export function addChange(contractId: string, input: Partial<ContractChange>): Promise<ContractChange> {
  return request(() => {
    const change: ContractChange = {
      id: genSid('chg'),
      contractId,
      type: input.type ?? 'other',
      reason: input.reason ?? '',
      beforeValue: input.beforeValue ?? '',
      afterValue: input.afterValue ?? '',
      applyBy: input.applyBy ?? '当前用户',
      applyTime: TODAY,
      effectiveTime: input.effectiveTime ?? TODAY,
      supplementNo: input.supplementNo ?? `BC-${Math.floor(1000 + Math.random() * 9000)}`,
      status: 'effective'
    };
    mockDb.changes.push(change);

    // 金额变更业务闭环：回写合同金额、按比例重算收付款计划、追加操作日志
    if (change.type === 'amount') {
      const target = Number(change.afterValue);
      const original = Number(change.beforeValue);
      const c = mockDb.findById(mockDb.contracts, contractId);
      if (c && Number.isFinite(target) && target >= 0) {
        c.amount = target;
        c.updatedAt = TODAY;
        if (Number.isFinite(original) && original > 0) {
          const scale = target / original;
          mockDb.plans
            .filter(p => p.contractId === contractId)
            .forEach(p => {
              p.amount = Math.round(p.amount * scale);
            });
        }
        mockDb.logs.push({
          id: genSid('log'),
          contractId,
          action: '金额变更',
          operator: '当前用户',
          operatorDept: c.ownerDept || '-',
          time: `${TODAY} 12:00:00`,
          detail: `合同金额由 ${original} 调整为 ${target}（补充协议 ${change.supplementNo}）`
        });
      }
    }
    return change;
  });
}

export function getRisk(contractId: string): Promise<ContractRisk[]> {
  return request(() => mockDb.risks.filter(r => r.contractId === contractId));
}

/** 跨合同风险台账（风险中心聚合） */
export function getRiskLedger(
  query: { level?: string; category?: string; status?: string; keyword?: string } & PageQuery
): Promise<PageResult<ContractRisk & { contractNo: string; contractName: string }>> {
  return request(() => {
    let list = mockDb.risks.map(r => {
      const c = mockDb.contracts.find(x => x.id === r.contractId);
      return { ...r, contractNo: c?.contractNo ?? '', contractName: c?.name ?? '' };
    });
    if (query.level) list = list.filter(r => r.level === query.level);
    if (query.category) list = list.filter(r => r.category === query.category);
    if (query.status) list = list.filter(r => r.status === query.status);
    list = fuzzyMatch(list, query.keyword, r => `${r.title} ${r.contractNo} ${r.contractName}`);
    list.sort(
      (a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1) || a.createdAt.localeCompare(b.createdAt)
    );
    return pageSlice(list, query);
  });
}

export function getRiskSummary(): Promise<{
  open: number;
  high: number;
  medium: number;
  low: number;
  closed: number;
  total: number;
}> {
  return request(() => {
    const list = mockDb.risks;
    const unclosed = list.filter(r => r.status !== 'closed');
    return {
      open: unclosed.length,
      high: unclosed.filter(r => r.level === 'high').length,
      medium: unclosed.filter(r => r.level === 'medium').length,
      low: unclosed.filter(r => r.level === 'low').length,
      closed: list.filter(r => r.status === 'closed').length,
      total: list.length
    };
  });
}

export function addRisk(contractId: string, input: Partial<ContractRisk>): Promise<ContractRisk> {
  return request(() => {
    const risk: ContractRisk = {
      id: genSid('risk'),
      contractId,
      title: input.title ?? '',
      level: input.level ?? 'medium',
      category: input.category ?? 'other',
      description: input.description ?? '',
      impact: input.impact ?? '',
      suggestion: input.suggestion ?? '',
      status: 'open',
      owner: input.owner ?? '当前用户',
      createdAt: TODAY
    };
    mockDb.risks.push(risk);
    const c = mockDb.findById(mockDb.contracts, contractId);
    if (c) {
      if (risk.level === 'high') c.riskLevel = 'high';
      else if (c.riskLevel === 'low') c.riskLevel = 'medium';
    }
    return risk;
  });
}

export function closeRisk(id: string): Promise<boolean> {
  return request(() => {
    const r = mockDb.findById(mockDb.risks, id);
    if (!r) return false;
    r.status = 'closed';
    r.closedAt = TODAY;
    return true;
  });
}

export function updateTask(id: string, patch: Partial<FulfillmentTask>): Promise<boolean> {
  return request(() => {
    const t = mockDb.findById(mockDb.tasks, id);
    if (!t) return false;
    Object.assign(t, patch);
    return true;
  });
}

export function getArchive(contractId: string): Promise<ArchiveRecord | undefined> {
  return request(() => mockDb.archives.find(a => a.contractId === contractId));
}

/** 跨合同档案台账（档案中心） */
export function getArchiveLedger(
  query: { status?: string; keyword?: string } & PageQuery
): Promise<
  PageResult<
    ArchiveRecord & { contractNo: string; contractName: string; amount: number; signDate: string; expiryDate: string }
  >
> {
  return request(() => {
    let list = mockDb.archives.map(a => {
      const c = mockDb.contracts.find(x => x.id === a.contractId);
      return {
        ...a,
        contractNo: c?.contractNo ?? '',
        contractName: c?.name ?? '',
        amount: c?.amount ?? 0,
        signDate: c?.signDate ?? '',
        expiryDate: c?.expiryDate ?? ''
      };
    });
    if (query.status) list = list.filter(a => a.status === query.status);
    list = fuzzyMatch(list, query.keyword, a => `${a.contractNo} ${a.contractName} ${a.archiveBox}`);
    list.sort((a, b) => (b.archiveTime ?? '').localeCompare(a.archiveTime ?? ''));
    return pageSlice(list, query);
  });
}

/** 借阅/归还/归档操作 */
export function updateArchive(id: string, patch: Partial<ArchiveRecord>): Promise<boolean> {
  return request(() => {
    const a = mockDb.findById(mockDb.archives, id);
    if (!a) return false;
    Object.assign(a, patch);
    return true;
  });
}

export function addAttachment(input: {
  contractId: string;
  name: string;
  size: number;
  type: string;
}): Promise<ContractAttachment> {
  const { contractId, name, size, type } = input;
  return request(() => {
    const att: ContractAttachment = {
      id: genSid('att'),
      contractId,
      name,
      type: type as ContractAttachment['type'],
      size,
      uploader: '当前用户',
      uploadTime: TODAY,
      version: 1
    };
    mockDb.attachments.push(att);
    return att;
  });
}

export function removeAttachment(id: string): Promise<boolean> {
  return request(() => mockDb.remove(mockDb.attachments, id));
}

/* ------------------------------------------------------------------ */
/* 演示页补充：合同下拉选项 / 档案汇总                                  */
/* 20261204-chenweihua：外壳里的「合同文本」页需要按合同切换，档案页需要   */
/* 顶部指标，两者都只是已有数据的另一种聚合，接后端时替换为对应接口即可。   */
/* ------------------------------------------------------------------ */

export interface ContractOption {
  id: string;
  contractNo: string;
  name: string;
  status: string;
  amount: number;
}

export function getContractOptions(keyword?: string): Promise<ContractOption[]> {
  return request(() => {
    const list = fuzzyMatch(mockDb.contracts, keyword, c => `${c.contractNo} ${c.name}`);
    return list.map(c => ({
      id: c.id,
      contractNo: c.contractNo,
      name: c.name,
      status: c.status,
      amount: c.amount
    }));
  });
}

export function getArchiveSummary(): Promise<{ total: number; shelved: number; borrowed: number; overdue: number }> {
  return request(() => {
    const list = mockDb.archives;
    return {
      total: list.length,
      shelved: list.filter(a => a.status === 'shelved').length,
      borrowed: list.filter(a => a.status === 'borrowed').length,
      overdue: list.filter(a => a.status === 'overdue_return').length
    };
  });
}
