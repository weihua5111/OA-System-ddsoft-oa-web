import { genSid, mockDb } from '../mock/db';
import { fuzzyMatch, pageSlice, request } from '../utils/request';
import type { Counterparty, PageQuery, PageResult } from '../types';

export function getCounterpartyList(
  query: { keyword?: string; type?: string; creditLevel?: string; status?: string } & PageQuery
): Promise<PageResult<Counterparty>> {
  return request(() => {
    let list = [...mockDb.counterparties];
    list = fuzzyMatch(list, query.keyword, c => `${c.name} ${c.shortName} ${c.legalPerson} ${c.contactName}`);
    if (query.type) list = list.filter(c => c.type === query.type);
    if (query.creditLevel) list = list.filter(c => c.creditLevel === query.creditLevel);
    if (query.status) list = list.filter(c => c.status === query.status);
    return pageSlice(list, query);
  });
}

export function getCounterpartyById(id: string): Promise<Counterparty | undefined> {
  return request(() => mockDb.findById(mockDb.counterparties, id));
}

export function getCounterpartyContractStats(id: string): Promise<{
  totalContracts: number;
  totalAmount: number;
  activeContracts: number;
  overdueCount: number;
  recentContracts: { contractNo: string; name: string; amount: number; status: string; signDate: string }[];
}> {
  return request(() => {
    const cp = mockDb.findById(mockDb.counterparties, id);
    const name = cp?.name ?? '';
    const list = mockDb.contracts.filter(c => c.partyA.includes(name) || c.partyB.includes(name));
    return {
      totalContracts: list.length,
      totalAmount: list.reduce((s, c) => s + c.amount, 0),
      activeContracts: list.filter(c => c.status === 'active').length,
      overdueCount: list.filter(c => c.status === 'active' && c.expiryDate < new Date().toISOString().slice(0, 10))
        .length,
      recentContracts: list.slice(0, 6).map(c => ({
        contractNo: c.contractNo,
        name: c.name,
        amount: c.amount,
        status: c.status,
        signDate: c.signDate
      }))
    };
  });
}

export function createCounterparty(input: Partial<Counterparty>): Promise<Counterparty> {
  return request(() => {
    const cp: Counterparty = {
      id: genSid('cp'),
      name: input.name ?? '',
      shortName: input.shortName ?? '',
      type: input.type ?? 'customer',
      creditLevel: input.creditLevel ?? 'B',
      taxNo: input.taxNo ?? '',
      legalPerson: input.legalPerson ?? '',
      contactName: input.contactName ?? '',
      contactPhone: input.contactPhone ?? '',
      address: input.address ?? '',
      bankName: input.bankName ?? '',
      bankAccount: input.bankAccount ?? '',
      cooperationCount: 0,
      cooperationAmount: 0,
      riskFlag: false,
      status: input.status ?? 'active',
      remark: input.remark
    };
    mockDb.counterparties.push(cp);
    return cp;
  });
}

export function updateCounterparty(id: string, patch: Partial<Counterparty>): Promise<boolean> {
  return request(() => {
    const c = mockDb.findById(mockDb.counterparties, id);
    if (!c) return false;
    Object.assign(c, patch);
    return true;
  });
}

export function toggleCounterpartyStatus(id: string): Promise<Counterparty | undefined> {
  return request(() => {
    const c = mockDb.findById(mockDb.counterparties, id);
    if (!c) return undefined;
    c.status = c.status === 'active' ? 'frozen' : 'active';
    return c;
  });
}
