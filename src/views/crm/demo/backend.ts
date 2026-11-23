/**
 * CRM 后台适配层（20261123-chenweihua）
 *
 * 职责：把 /crm/** 契约（@/service/api/crms）的出参收敛成演示页使用的旧版视图模型（views/crm/types.ts）。
 * 为什么需要这一层：演示页的字段名是 2026-04 版本（customerStatus / estimatedAmount / name…），
 * 契约是 2026-10 版本（status / amount / contactName…）。直接在页面里改字段会牵动几十个模板，
 * 所以只在数据出入口做一次映射；后端补齐新页面后，本文件可整层移除。
 *
 * 约束：
 * - 只做形状转换，不编造业务值：后端没有的字段给空值/0，绝不随机生成。
 * - 只覆盖已接入的域（客户 / 公海 / 联系人 / 跟进 / 线索 / 商机），其余域由 api.ts 走 pending。
 */
import {
  claimCrmCustomer,
  convertCrmLead,
  crmContactApi,
  crmCustomerApi,
  crmFollowupApi,
  crmLeadApi,
  crmOpportunityApi
} from '@/service/api/crms';
import type {
  CrmContact as ApiContact,
  CrmCustomer as ApiCustomer,
  CrmFollowup as ApiFollowup
} from '@/types/api/crms';
import type {
  CrmContact,
  CrmCustomer,
  CrmCustomerFull,
  CrmCustomerLevel,
  CrmCustomerQuery,
  CrmCustomerStatus,
  CrmCustomerType,
  CrmFollowupRecord,
  CrmLead,
  CrmLeadQuery,
  CrmLeadStatus,
  CrmOpportunity,
  CrmOpportunityQuery,
  CrmOpportunityStage,
  CrmPublicPoolCustomer
} from '../types';

type Loose = Record<string, any>;

const text = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const numeric = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const list = <T>(v: T[] | null | undefined): T[] => v ?? [];

/* ============================ 枚举收敛（契约 → 旧视图） ============================ */

function toLocalCustomerStatus(status?: string | null): CrmCustomerStatus {
  if (status === 'active') return 'active';
  if (status === 'lost') return 'churned';
  if (status === 'following') return 'developing';
  return 'potential';
}

function fromLocalCustomerStatus(status?: CrmCustomerStatus | null): string | undefined {
  if (!status) return undefined;
  if (status === 'developing') return 'following';
  if (status === 'churned') return 'lost';
  if (status === 'inactive') return 'following';
  return status;
}

function toLocalCustomerType(type?: string | null): CrmCustomerType {
  return type === 'individual' ? 'individual' : 'enterprise';
}

function toLocalContactGender(gender?: string | null): 'male' | 'female' | 'unknown' {
  return gender === 'male' || gender === 'female' ? gender : 'unknown';
}

function toLocalLeadStatus(status?: string | null): CrmLeadStatus {
  if (status === 'converted') return 'converted';
  if (status === 'invalid') return 'lost';
  if (status === 'following') return 'qualified';
  return 'new';
}

function toLocalOppStage(stage?: string | null): CrmOpportunityStage {
  if (stage === 'won') return 'won';
  if (stage === 'lost') return 'lost';
  if (stage === 'quote') return 'proposal';
  if (stage === 'communicate') return 'negotiation';
  return 'potential';
}

/* ============================ 客户 ============================ */

function mapCustomer(c: ApiCustomer): CrmCustomer {
  return {
    id: c.id,
    customerNo: c.customerNo,
    customerName: c.customerName,
    customerType: toLocalCustomerType(c.customerType),
    contactName: text(c.firstContactName),
    contactPhone: text(c.firstContactPhone),
    contactEmail: '',
    industry: text(c.industry),
    customerLevel: text(c.level || 1) as CrmCustomerLevel,
    source: (c.source || undefined) as CrmCustomer['source'],
    customerStatus: toLocalCustomerStatus(c.status),
    ownerId: c.ownerId,
    ownerName: text(c.ownerName),
    teamId: text(c.deptId),
    teamName: text(c.deptName),
    city: text(c.city),
    region: text(c.region),
    address: text(c.address),
    remark: text(c.remark),
    firstContactTime: text(c.createTime),
    lastFollowTime: text(c.lastFollowupTime),
    nextFollowTime: text(c.nextFollowupTime),
    followCount: numeric(c.followupCount),
    dealCount: numeric(c.dealCount),
    totalDealAmount: numeric(c.totalAmount),
    tags: [],
    pool: c.isPublic ? 'public' : 'private',
    creditCode: text(c.taxNo),
    legalPerson: text(c.legalPerson),
    registeredCapital: c.registerCapital === null || c.registerCapital === undefined ? '' : String(c.registerCapital),
    website: text(c.website),
    createTime: text(c.createTime),
    updateTime: text(c.updateTime)
  };
}

function toBackendCustomerQuery(params: CrmCustomerQuery): Loose {
  return {
    pageNum: params.pageNo,
    pageSize: params.pageSize,
    keyword: params.keyword || undefined,
    status: fromLocalCustomerStatus(params.customerStatus),
    level: params.customerLevel ? Number(params.customerLevel) : undefined,
    industry: params.industry || undefined,
    ownerId: params.ownerId || undefined,
    deptId: params.teamId || undefined,
    isPublic: params.publicPoolStatus === 'in_public' ? true : undefined,
    scale: params.scale || undefined
  };
}

export async function customerPage(params: CrmCustomerQuery): Promise<{ rows: CrmCustomer[]; total: number }> {
  const page = await crmCustomerApi.page(toBackendCustomerQuery(params) as never);
  return { rows: list(page?.rows).map(mapCustomer), total: numeric(page?.total) };
}

export async function customerDetail(id: string): Promise<CrmCustomerFull | null> {
  const c = await crmCustomerApi.detail(id);
  if (!c) return null;
  const base = mapCustomer(c);
  // 详情页的「联系人 / 跟进 / 合同」三联页签：联系人、跟进各取本域接口；合同域暂无 CRM 契约，先给空数组
  const [contacts, followups] = await Promise.all([
    crmContactApi.page({ pageNum: 1, pageSize: 50, customerId: id } as never).catch(() => null),
    crmFollowupApi.page({ pageNum: 1, pageSize: 50, bizType: 'customer', bizId: id } as never).catch(() => null)
  ]);
  return {
    ...base,
    contactList: list(contacts?.rows).map(mapContact),
    followupList: list(followups?.rows).map(mapFollowup),
    contractList: [],
    salesFollow: {
      ownerId: base.ownerId || '',
      ownerName: base.ownerName || '',
      teamId: base.teamId || '',
      teamName: base.teamName || '',
      followStatus: base.customerStatus === 'active' ? 'completed' : 'in_progress',
      followCount: base.followCount,
      lastFollowTime: base.lastFollowTime,
      nextFollowTime: base.nextFollowTime
    }
  };
}

export async function customerSave(data: Partial<CrmCustomer>): Promise<{ id: string; success: boolean }> {
  const body = {
    id: data.id,
    customerName: data.customerName,
    customerType: data.customerType,
    level: data.customerLevel ? Number(data.customerLevel) : undefined,
    status: fromLocalCustomerStatus(data.customerStatus),
    industry: data.industry,
    city: data.city,
    address: data.address,
    ownerId: data.ownerId,
    ownerName: data.ownerName,
    remark: data.remark
  } as Loose;
  if (data.id) {
    await crmCustomerApi.update(body as never);
    return { id: data.id, success: true };
  }
  const id = await crmCustomerApi.create(body as never);
  return { id, success: true };
}

export async function customerRemove(id: string): Promise<{ success: boolean }> {
  await crmCustomerApi.remove(id);
  return { success: true };
}

export async function publicPoolPage(params: Loose): Promise<{ rows: CrmPublicPoolCustomer[]; total: number }> {
  const page = await crmCustomerApi.page({
    pageNum: params?.pageNo ?? 1,
    pageSize: params?.pageSize ?? 10,
    keyword: params?.keyword || undefined,
    isPublic: true
  } as never);
  const rows: CrmPublicPoolCustomer[] = list(page?.rows).map(c => {
    const intoPoolTime = text(c.updateTime);
    const days = intoPoolTime ? Math.max(0, Math.floor((Date.now() - new Date(intoPoolTime).getTime()) / 86400000)) : 0;
    return {
      id: c.id,
      customerName: c.customerName,
      contactName: text(c.firstContactName),
      contactPhone: text(c.firstContactPhone),
      industry: text(c.industry),
      city: text(c.city),
      lastFollowTime: text(c.lastFollowupTime),
      followCount: numeric(c.followupCount),
      source: text(c.source),
      intoPoolTime,
      daysInPool: days
    };
  });
  return { rows, total: numeric(page?.total) };
}

export async function poolClaim(id: string): Promise<{ success: boolean; customerId?: string }> {
  await claimCrmCustomer(id);
  return { success: true, customerId: id };
}

/* ============================ 联系人 / 跟进 ============================ */

function mapContact(c: ApiContact): CrmContact {
  return {
    id: c.id,
    customerId: text(c.customerId),
    customerName: text(c.customerName),
    name: c.contactName,
    gender: toLocalContactGender(c.gender),
    department: text(c.role),
    position: text(c.position),
    mobile: text(c.phone),
    landline: text(c.tel),
    companyEmail: text(c.email),
    personalEmail: '',
    wechat: text(c.wechat),
    qq: text(c.qq),
    birthday: text(c.birthday),
    decisionInfluence: 'medium',
    isDefault: Boolean(c.isKey),
    contactStatus: 'active',
    remark: '',
    createTime: text(c.createTime),
    updateTime: text(c.updateTime)
  };
}

function mapFollowup(f: ApiFollowup): CrmFollowupRecord {
  const methodMap: Record<string, CrmFollowupRecord['followMethod']> = {
    visit: 'visit',
    phone: 'phone',
    wechat: 'wechat',
    sms: 'other',
    email: 'email',
    qq: 'other'
  };
  return {
    id: f.id,
    customerId: text(f.bizId),
    customerName: text(f.bizName),
    followTime: text(f.followTime),
    followMethod: methodMap[f.followType] ?? 'other',
    followContent: text(f.content),
    nextFollowTime: text(f.nextFollowupTime),
    nextFollowPurpose: text(f.nextContent),
    followBy: text(f.creatorId),
    followByName: text(f.creatorName),
    followStatus: 'completed',
    attachments: [],
    createTime: text(f.createTime)
  };
}

/* ============================ 线索 ============================ */

function mapLead(l: Loose): CrmLead {
  const levelMap: Record<number, CrmLead['intentionLevel']> = { 1: 'A', 2: 'B', 3: 'C', 4: 'D' };
  return {
    id: l.id,
    leadName: text(l.leadName),
    contactName: text(l.contactName),
    contactPhone: text(l.contactPhone),
    contactEmail: text(l.contactEmail),
    company: text(l.customerName),
    position: text(l.position),
    industry: text(l.industry),
    source: text(l.source),
    status: toLocalLeadStatus(l.status),
    intentionLevel: levelMap[numeric(l.level)] ?? 'C',
    estimatedAmount: 0,
    ownerId: text(l.ownerId),
    ownerName: text(l.ownerName),
    nextFollowTime: text(l.nextFollowupTime),
    lastFollowTime: text(l.lastFollowupTime),
    followCount: numeric(l.followupCount),
    convertedCustomerId: text(l.convertedCustomerId) || undefined,
    convertedTime: text(l.convertTime) || undefined,
    remark: text(l.remark),
    createTime: text(l.createTime),
    updateTime: text(l.updateTime)
  };
}

function toBackendLeadStatus(status?: CrmLeadQuery['status']): string | undefined {
  if (!status) return undefined;
  if (status === 'contacted' || status === 'qualified') return 'following';
  if (status === 'lost') return 'invalid';
  return status;
}

export async function leadPage(params: CrmLeadQuery): Promise<{ rows: CrmLead[]; total: number }> {
  const page = await crmLeadApi.page({
    pageNum: params.pageNo,
    pageSize: params.pageSize,
    keyword: params.keyword || undefined,
    status: toBackendLeadStatus(params.status),
    ownerId: params.ownerId || undefined
  } as never);
  return { rows: list(page?.rows).map(mapLead), total: numeric(page?.total) };
}

export async function leadSave(data: Partial<CrmLead>): Promise<{ id: string; success: boolean }> {
  const body = {
    id: data.id,
    leadName: data.leadName,
    customerName: data.company,
    contactName: data.contactName,
    contactPhone: data.contactPhone,
    contactEmail: data.contactEmail,
    position: data.position,
    industry: data.industry,
    source: data.source || undefined,
    ownerId: data.ownerId,
    ownerName: data.ownerName,
    level: ({ A: 1, B: 2, C: 3, D: 4 } as Record<string, number>)[data.intentionLevel || 'C'] ?? 3
  } as Loose;
  if (data.id) {
    await crmLeadApi.update(body as never);
    return { id: data.id, success: true };
  }
  const id = await crmLeadApi.create(body as never);
  return { id, success: true };
}

export async function leadRemove(id: string): Promise<{ success: boolean }> {
  await crmLeadApi.remove(id);
  return { success: true };
}

export async function leadConvert(id: string): Promise<{ success: boolean; customerId?: string }> {
  const customerId = await convertCrmLead(id);
  return { success: true, customerId };
}

/* ============================ 商机 ============================ */

function mapOpportunity(o: Loose): CrmOpportunity {
  return {
    id: o.id,
    opportunityName: text(o.oppName),
    customerId: text(o.customerId),
    customerName: text(o.customerName),
    contactId: text(o.contactId),
    contactName: text(o.contactName),
    stage: toLocalOppStage(o.stage),
    estimatedAmount: numeric(o.amount),
    probability: numeric(o.probability),
    expectedCloseDate: text(o.expectedCloseDate),
    actualCloseDate: text(o.actualCloseDate) || undefined,
    winReason: '',
    lossReason: text(o.lossReason) || undefined,
    ownerId: text(o.ownerId),
    ownerName: text(o.ownerName),
    productLines: list(o.products as Loose[] | null | undefined).map((p: Loose) => text(p.productName)),
    competitor: '',
    remark: text(o.remark),
    createTime: text(o.createTime),
    updateTime: text(o.updateTime)
  };
}

export async function opportunityPage(params: CrmOpportunityQuery): Promise<{ rows: CrmOpportunity[]; total: number }> {
  const page = await crmOpportunityApi.page({
    pageNum: params.pageNo,
    pageSize: params.pageSize,
    keyword: params.keyword || undefined,
    customerId: params.customerId || undefined,
    ownerId: params.ownerId || undefined
  } as never);
  return { rows: list(page?.rows).map(mapOpportunity), total: numeric(page?.total) };
}

export async function opportunitySave(data: Partial<CrmOpportunity>): Promise<{ id: string; success: boolean }> {
  const body = {
    id: data.id,
    oppName: data.opportunityName,
    customerId: data.customerId,
    customerName: data.customerName,
    contactId: data.contactId,
    contactName: data.contactName,
    amount: data.estimatedAmount,
    stage: data.stage === 'won' || data.stage === 'lost' ? data.stage : 'communicate',
    probability: data.probability,
    expectedCloseDate: data.expectedCloseDate,
    ownerId: data.ownerId,
    ownerName: data.ownerName,
    remark: data.remark
  } as Loose;
  if (data.id) {
    await crmOpportunityApi.update(body as never);
    return { id: data.id, success: true };
  }
  const id = await crmOpportunityApi.create(body as never);
  return { id, success: true };
}

export async function opportunityRemove(id: string): Promise<{ success: boolean }> {
  await crmOpportunityApi.remove(id);
  return { success: true };
}
