import dayjs from 'dayjs';
import type {
  ArchiveRecord,
  Clause,
  Contract,
  ContractAttachment,
  ContractChange,
  ContractClauseRef,
  ContractLog,
  ContractParty,
  ContractRisk,
  ContractTemplate,
  ContractVersion,
  Counterparty,
  FollowupRecord,
  FulfillmentTask,
  Invoice,
  PaymentPlan,
  PaymentRecord,
  RelatedContract,
  Signature
} from '../types';
import { seedDatabase } from './seed';

/**
 * 内存数据库：以种子数据为基座，支持运行时增删改。
 * 未来接真实后端时，仅需替换 service/api 各接口实现对 mockDb 的引用。
 */
class MockDb {
  counterparties: Counterparty[];
  contracts: Contract[];
  parties: ContractParty[];
  plans: PaymentPlan[];
  records: PaymentRecord[];
  invoices: Invoice[];
  tasks: FulfillmentTask[];
  followups: FollowupRecord[];
  changes: ContractChange[];
  risks: ContractRisk[];
  archives: ArchiveRecord[];
  attachments: ContractAttachment[];
  logs: ContractLog[];
  related: RelatedContract[];
  templates: ContractTemplate[];
  /* ---- 合同协同域 ---- */
  clauses: Clause[];
  contractClauses: ContractClauseRef[];
  versions: ContractVersion[];
  signatures: Signature[];

  constructor() {
    const seed = seedDatabase;
    this.counterparties = seed.counterparties;
    this.contracts = seed.contracts;
    this.parties = seed.parties;
    this.plans = seed.plans;
    this.records = seed.records;
    this.invoices = seed.invoices;
    this.tasks = seed.tasks;
    this.followups = seed.followups;
    this.changes = seed.changes;
    this.risks = seed.risks;
    this.archives = seed.archives;
    this.attachments = seed.attachments;
    this.logs = seed.logs;
    this.related = seed.related;
    this.templates = seed.templates;
    this.clauses = seed.clauses;
    this.contractClauses = seed.contractClauses;
    this.versions = seed.versions;
    this.signatures = seed.signatures;
  }

  /** 按合同号生成下一个编号（年份随当前日期滚动） */
  nextContractNo(): string {
    const year = dayjs().format('YYYY');
    const nums = this.contracts
      .map(c => {
        const m = c.contractNo.match(new RegExp(`HT-${year}-(\\d+)`));
        return m ? Number(m[1]) : 0;
      })
      .filter(Boolean);
    const next = nums.length ? Math.max(...nums) + 1 : 1;
    return `HT-${year}-${String(next).padStart(4, '0')}`;
  }

  /** 从列表中删除匹配项（纯工具方法，与实例状态无关） */
  // eslint-disable-next-line class-methods-use-this
  remove<T extends { id: string }>(list: T[], id: string): boolean {
    const idx = list.findIndex(x => x.id === id);
    if (idx >= 0) {
      list.splice(idx, 1);
      return true;
    }
    return false;
  }

  /** 通过 id 查单条（纯工具方法，与实例状态无关） */
  // eslint-disable-next-line class-methods-use-this
  findById<T extends { id: string }>(list: T[], id: string): T | undefined {
    return list.find(x => x.id === id);
  }
}

export const mockDb = new MockDb();

/** 生成新 id */
export function genSid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
