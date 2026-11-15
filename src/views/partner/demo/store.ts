// 20261113-chenweihua：伙伴管理演示状态层（决策 D4 临时演示层，后端落地后移除）。
// 依赖：vue、demo/data、demo/mode、demo/source、service/api/partner。被依赖：partner-shell 与各演示页。
// 约束：单一 reactive 数据源；演示开启=本地乐观更新+撤销；演示关闭=读写统一走后台 /partner/*（bw 路由），不静默回退假数据。
import { computed, reactive, ref } from 'vue';
import { partnerCreate, partnerRemove, partnerUpdate } from '@/service/api/partner';
import {
  type Admission,
  type BlacklistItem,
  type Category,
  type ChangeLog,
  type Contact,
  type ContractRel,
  type Follow,
  type Grade,
  type Invitation,
  type Partner,
  type PartnerRole,
  type PartnerStatus,
  type Qualification,
  type Relation,
  type RoleType,
  type Tag,
  admissions as seedAdmissions,
  blacklist as seedBlacklist,
  categories as seedCategories,
  changelog as seedChangelog,
  contacts as seedContacts,
  contracts as seedContracts,
  follows as seedFollows,
  invitations as seedInvitations,
  partners as seedPartners,
  qualifications as seedQualifications,
  relations as seedRelations,
  tags as seedTags
} from './data';
import { demoMode } from './mode';
import { reloadDataset, resourceOf } from './source';

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}
let idCounter = 9000;
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}${idCounter}`;
}
function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export interface Toast {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  text: string;
  undo?: () => void;
}
export interface SavedView {
  id: string;
  name: string;
  role: string;
  status: string;
  keyword: string;
}

export const db = reactive({
  partners: clone(seedPartners) as Partner[],
  contacts: clone(seedContacts) as Contact[],
  qualifications: clone(seedQualifications) as Qualification[],
  admissions: clone(seedAdmissions) as Admission[],
  blacklist: clone(seedBlacklist) as BlacklistItem[],
  invitations: clone(seedInvitations) as Invitation[],
  follows: clone(seedFollows) as Follow[],
  changelog: clone(seedChangelog) as ChangeLog[],
  contracts: clone(seedContracts) as ContractRel[],
  relations: clone(seedRelations) as Relation[],
  categories: clone(seedCategories) as Category[],
  tags: clone(seedTags) as Tag[]
});

export const toasts = ref<Toast[]>([]);
export const savedViews = ref<SavedView[]>([
  { id: 'v1', name: '战略供应商', role: 'supplier', status: 'qualified', keyword: '' },
  { id: 'v2', name: '待审核准入', role: '', status: 'auditing', keyword: '' }
]);

export function pushToast(type: Toast['type'], text: string, undo?: () => void): void {
  const id = nextId('toast');
  toasts.value.push({ id, type, text, undo });
  window.setTimeout(() => dismissToast(id), undo ? 7000 : 3800);
}
export function dismissToast(id: string): void {
  toasts.value = toasts.value.filter(t => t.id !== id);
}

// 后台写路由：演示关闭时把写操作发送到后台并刷新；返回 true 表示已处理（调用方不再本地修改）。
// 20261114-chenweihua：载荷与 id 列表合并成一个参数对象，把参数个数压到 3 以内（规范 max-params ≤ 3）。
interface BwArgs {
  payload?: unknown;
  ids?: string[];
}
async function bw(rows: any[], op: 'create' | 'update' | 'remove', args: BwArgs = {}): Promise<boolean> {
  if (demoMode.value) return false;
  const res = resourceOf(rows);
  /*
    20261114-chenweihua：资源映射缺失时必须阻断（与 demo/source.ts 的 backendWrite 同口径）。
    原实现返回 false，调用方会继续改本地假数据：演示关闭态下用户以为已入库，刷新后数据全丢。
  */
  if (!res) {
    pushToast('error', '后台资源映射缺失，本次操作已阻止');
    return true;
  }
  try {
    if (op === 'create') await partnerCreate(res, args.payload);
    else if (op === 'update') await partnerUpdate(res, args.payload);
    else await partnerRemove(res, args.ids ?? []);
    // 20261115-mavis：单资源刷新即可（审计 F6），不再全量重拉 56+ 个数据集
    await reloadDataset(res);
    pushToast('success', '已同步到后台');
  } catch {
    // 20261115-mavis：失败提示由全局请求层原样弹出后端 msg（审计 F7），此处不再叠加通用文案
  }
  return true;
}

// 20261114-chenweihua：变更流水改为单对象入参，避免 5 个位置参数（规范 max-params ≤ 3）。
type LogEntry = Omit<ChangeLog, 'id' | 'operator' | 'createTime'>;
function log(entry: LogEntry): void {
  db.changelog.unshift({
    id: nextId('cl'),
    ...entry,
    operator: '当前用户',
    createTime: today()
  });
}

export function getPartner(id: string): Partner | undefined {
  return db.partners.find(p => p.id === id);
}

/*
  20261114-chenweihua：新增伙伴的默认值拆成「身份段 / 属性段」两个小函数。
  拆分只为把单个函数的复杂度压回上限内，字段与默认值口径与拆分前完全一致。
*/
function partnerIdentity(
  input: Partial<Partner>
): Pick<Partner, 'name' | 'shortName' | 'creditCode' | 'legalPerson' | 'registerCapital' | 'establishDate'> {
  const name = input.name ?? '未命名伙伴';
  return {
    name,
    shortName: input.shortName || name.slice(0, 4),
    creditCode: input.creditCode ?? '',
    legalPerson: input.legalPerson ?? '',
    registerCapital: input.registerCapital ?? 0,
    establishDate: input.establishDate ?? today()
  };
}
function partnerProfile(
  input: Partial<Partner>
): Pick<
  Partner,
  'industry' | 'scale' | 'province' | 'city' | 'address' | 'website' | 'status' | 'source' | 'ownerName' | 'deptName'
> {
  return {
    industry: input.industry ?? '其它',
    scale: input.scale ?? '中型',
    province: input.province ?? '',
    city: input.city ?? '',
    address: input.address ?? '',
    website: input.website ?? '',
    status: input.status ?? 'potential',
    source: input.source ?? '人工录入',
    ownerName: input.ownerName ?? '当前用户',
    deptName: input.deptName ?? '采购部'
  };
}

export async function addPartner(input: Partial<Partner>): Promise<Partner> {
  const id = nextId('p');
  const partner: Partner = {
    id,
    partnerNo: `P2026${String(db.partners.length + 1).padStart(4, '0')}`,
    ...partnerIdentity(input),
    ...partnerProfile(input),
    roles: input.roles ?? [],
    tagIds: input.tagIds ?? [],
    categoryIds: input.categoryIds ?? [],
    lastFollowTime: today(),
    annualAmount: input.annualAmount ?? 0,
    riskScore: input.riskScore ?? 20
  };
  if (await bw(db.partners, 'create', { payload: partner })) return partner;
  db.partners.unshift(partner);
  log({ partnerId: id, changeType: '创建', fieldName: '档案', oldValue: '—', newValue: partner.name });
  pushToast('success', `已创建伙伴「${partner.name}」`);
  return partner;
}

export async function updatePartner(id: string, patch: Partial<Partner>): Promise<void> {
  const p = getPartner(id);
  if (!p) return;
  if (await bw(db.partners, 'update', { payload: { ...p, ...patch } })) return;
  const before = `${p.name} / ${p.status}`;
  Object.assign(p, patch);
  log({ partnerId: id, changeType: '编辑', fieldName: '档案', oldValue: before, newValue: `${p.name} / ${p.status}` });
  pushToast('success', '档案已更新');
}

export async function removePartners(ids: string[]): Promise<void> {
  if (await bw(db.partners, 'remove', { ids })) return;
  const removed = db.partners.filter(p => ids.includes(p.id));
  const snapshot = clone(db.partners);
  db.partners = db.partners.filter(p => !ids.includes(p.id));
  pushToast('warning', `已删除 ${removed.length} 个伙伴`, () => {
    db.partners = snapshot;
    pushToast('info', '已恢复删除的伙伴');
  });
}

export async function setPartnerStatus(id: string, status: PartnerStatus, reason: string): Promise<void> {
  const p = getPartner(id);
  if (!p) return;
  if (await bw(db.partners, 'update', { payload: { ...p, status } })) return;
  const old = p.status;
  p.status = status;
  if (status === 'blacklisted' || status === 'frozen')
    p.roles.forEach(r => {
      r.status = 'suspended';
    });
  if (status === 'qualified')
    p.roles.forEach(r => {
      r.status = 'active';
    });
  log({ partnerId: id, changeType: '状态', fieldName: '生命周期', oldValue: old, newValue: `${status}（${reason}）` });
  pushToast('success', '状态已流转');
}

export async function saveContact(c: Contact): Promise<void> {
  const idx = db.contacts.findIndex(x => x.id === c.id);
  const entity = idx >= 0 ? c : { ...c, id: c.id || nextId('ct') };
  if (await bw(db.contacts, idx >= 0 ? 'update' : 'create', { payload: entity })) return;
  if (idx >= 0) db.contacts[idx] = c;
  else db.contacts.push(entity);
  pushToast('success', '联系人已保存');
}
export async function removeContact(id: string): Promise<void> {
  if (await bw(db.contacts, 'remove', { ids: [id] })) return;
  const snap = clone(db.contacts);
  db.contacts = db.contacts.filter(c => c.id !== id);
  pushToast('warning', '联系人已删除', () => {
    db.contacts = snap;
  });
}

export async function saveQualification(q: Qualification): Promise<void> {
  const idx = db.qualifications.findIndex(x => x.id === q.id);
  const entity = idx >= 0 ? q : { ...q, id: q.id || nextId('q') };
  if (await bw(db.qualifications, idx >= 0 ? 'update' : 'create', { payload: entity })) return;
  if (idx >= 0) db.qualifications[idx] = q;
  else db.qualifications.push(entity);
  pushToast('success', '资质证照已保存');
}
export async function removeQualification(id: string): Promise<void> {
  if (await bw(db.qualifications, 'remove', { ids: [id] })) return;
  const snap = clone(db.qualifications);
  db.qualifications = db.qualifications.filter(q => q.id !== id);
  pushToast('warning', '证照已删除', () => {
    db.qualifications = snap;
  });
}

export async function reviewAdmission(id: string, approved: boolean, opinion: string): Promise<void> {
  const a = db.admissions.find(x => x.id === id);
  if (!a) return;
  if (
    await bw(db.admissions, 'update', {
      payload: {
        ...a,
        status: approved ? 'approved' : 'rejected',
        reviewBy: '当前用户',
        reviewTime: today(),
        reviewOpinion: opinion
      }
    })
  )
    return;
  a.status = approved ? 'approved' : 'rejected';
  a.reviewBy = '当前用户';
  a.reviewTime = today();
  a.reviewOpinion = opinion;
  const p = getPartner(a.partnerId);
  if (p) {
    if (approved) {
      p.status = 'qualified';
      if (!p.roles.some(r => r.type === a.roleType))
        p.roles.push({ type: a.roleType, grade: 'C', status: 'active', qualifiedDate: today() });
      log({
        partnerId: p.id,
        changeType: '准入',
        fieldName: '准入审核',
        oldValue: '审核中',
        newValue: `通过（${a.roleType}）`
      });
    } else {
      p.status = 'potential';
      log({ partnerId: p.id, changeType: '准入', fieldName: '准入审核', oldValue: '审核中', newValue: '驳回' });
    }
  }
  pushToast(approved ? 'success' : 'info', approved ? `已通过「${a.partnerName}」准入` : `已驳回「${a.partnerName}」`);
}

export async function addBlacklist(item: Omit<BlacklistItem, 'id'>): Promise<void> {
  const entity = { ...item, id: nextId('b') };
  if (await bw(db.blacklist, 'create', { payload: entity })) return;
  db.blacklist.unshift(entity);
  const p = getPartner(item.partnerId);
  if (p && item.status === 'active') {
    p.status = item.type === 'black' ? 'blacklisted' : 'frozen';
    log({ partnerId: p.id, changeType: '风险', fieldName: '黑名单', oldValue: p.status, newValue: item.type });
  }
  pushToast('success', '已登记黑名单/灰名单');
}
export async function releaseBlacklist(id: string, reason: string): Promise<void> {
  const b = db.blacklist.find(x => x.id === id);
  if (!b) return;
  if (
    await bw(db.blacklist, 'update', {
      payload: { ...b, status: 'released', releaseReason: reason, releaseBy: '当前用户' }
    })
  )
    return;
  b.status = 'released';
  b.releaseReason = reason;
  b.releaseBy = '当前用户';
  const p = getPartner(b.partnerId);
  if (p) {
    p.status = 'qualified';
    log({ partnerId: p.id, changeType: '风险', fieldName: '黑名单解禁', oldValue: '生效', newValue: reason });
  }
  pushToast('success', '已解禁');
}

export async function addInvitation(item: Omit<Invitation, 'id' | 'token' | 'inviteNo'>): Promise<void> {
  const id = nextId('i');
  const entity = {
    ...item,
    id,
    token: `tk_${Math.random().toString(36).slice(2, 10)}`,
    inviteNo: `INV2026${String(db.invitations.length + 1100).padStart(4, '0')}`
  };
  if (await bw(db.invitations, 'create', { payload: entity })) return;
  db.invitations.unshift(entity);
  pushToast('success', '邀请已生成，可复制注册链接');
}
export async function cancelInvitation(id: string): Promise<void> {
  const i = db.invitations.find(x => x.id === id);
  if (!i) return;
  if (await bw(db.invitations, 'update', { payload: { ...i, status: 'cancelled' } })) return;
  i.status = 'cancelled';
  pushToast('info', '邀请已取消');
}

export async function addCategory(c: Omit<Category, 'id'>): Promise<void> {
  const entity = { ...c, id: nextId('c') };
  if (await bw(db.categories, 'create', { payload: entity })) return;
  db.categories.push(entity);
  pushToast('success', '分类已新增');
}
export async function removeCategory(id: string): Promise<void> {
  if (await bw(db.categories, 'remove', { ids: [id] })) return;
  const snap = clone(db.categories);
  db.categories = db.categories.filter(c => c.id !== id && c.parentId !== id);
  pushToast('warning', '分类已删除', () => {
    db.categories = snap;
  });
}
export async function addTag(name: string, color: string): Promise<void> {
  const entity = { id: nextId('t'), name, color };
  if (await bw(db.tags, 'create', { payload: entity })) return;
  db.tags.push(entity);
  pushToast('success', '标签已新增');
}
export async function removeTag(id: string): Promise<void> {
  if (await bw(db.tags, 'remove', { ids: [id] })) return;
  const snap = clone(db.tags);
  // 20261115-mavis：撤销要同时恢复伙伴身上的 tagIds（审计 F4：原实现只恢复标签字典）
  const partnerTagSnap = db.partners.map(p => ({ id: p.id, tagIds: [...p.tagIds] }));
  db.tags = db.tags.filter(t => t.id !== id);
  db.partners.forEach(p => {
    p.tagIds = p.tagIds.filter(t => t !== id);
  });
  pushToast('warning', '标签已删除', () => {
    db.tags = snap;
    partnerTagSnap.forEach(s => {
      const p = getPartner(s.id);
      if (p) p.tagIds = [...s.tagIds];
    });
  });
}

export async function addFollow(f: Omit<Follow, 'id'>): Promise<void> {
  const entity = { ...f, id: nextId('f') };
  if (await bw(db.follows, 'create', { payload: entity })) return;
  db.follows.unshift(entity);
  const p = getPartner(f.partnerId);
  if (p) p.lastFollowTime = f.createTime;
  pushToast('success', '跟进记录已添加');
}

export async function adjustGrade(
  partnerId: string,
  roleType: string,
  payload: { grade: Partner['roles'][number]['grade']; reason: string }
): Promise<void> {
  const p = getPartner(partnerId);
  const r = p?.roles.find(x => x.type === roleType);
  if (!p || !r) return;
  // 20261115-mavis：后台载荷必须带上新等级（审计 F3：原实现 {...p} 丢失调级结果）
  if (
    await bw(db.partners, 'update', {
      payload: { ...p, roles: p.roles.map(x => (x.type === roleType ? { ...x, grade: payload.grade } : x)) }
    })
  )
    return;
  const old = r.grade;
  r.grade = payload.grade;
  log({
    partnerId,
    changeType: '分级',
    fieldName: `${roleType} 等级`,
    oldValue: old,
    newValue: `${payload.grade}（${payload.reason}）`
  });
  pushToast('success', '等级已调整');
}

export function saveView(view: Omit<SavedView, 'id'>): void {
  savedViews.value.push({ id: nextId('v'), ...view });
  pushToast('success', `视图「${view.name}」已保存`);
}
export function removeView(id: string): void {
  savedViews.value = savedViews.value.filter(v => v.id !== id);
}

export function resetDemo(): void {
  // 20261115-mavis：重置只在演示态可用（审计 F13）——后台态重播种子＝静默回退假数据，与 F1/F8 同口径
  if (!demoMode.value) {
    pushToast('warning', '当前为后台服务模式，重置演示数据不可用');
    return;
  }
  db.partners = clone(seedPartners);
  db.contacts = clone(seedContacts);
  db.qualifications = clone(seedQualifications);
  db.admissions = clone(seedAdmissions);
  db.blacklist = clone(seedBlacklist);
  db.invitations = clone(seedInvitations);
  db.follows = clone(seedFollows);
  db.changelog = clone(seedChangelog);
  db.contracts = clone(seedContracts);
  db.relations = clone(seedRelations);
  db.categories = clone(seedCategories);
  db.tags = clone(seedTags);
  pushToast('info', '演示数据已重置');
}

export const stats = computed(() => {
  const total = db.partners.length;
  const qualified = db.partners.filter(p => p.status === 'qualified').length;
  const suppliers = db.partners.filter(p => p.roles.some(r => r.type === 'supplier')).length;
  const dealers = db.partners.filter(p => p.roles.some(r => r.type === 'dealer')).length;
  const pending = db.admissions.filter(a => a.status === 'submitted').length;
  const expiring = db.qualifications.filter(q => q.status === 'expiring' || q.status === 'expired').length;
  const blackActive = db.blacklist.filter(b => b.status === 'active').length;
  const amount = db.partners.reduce((s, p) => s + p.annualAmount, 0);
  return { total, qualified, suppliers, dealers, pending, expiring, blackActive, amount };
});

/*
  20261114-chenweihua：各演示页从 store 取类型（原来只在本文件 import 不再导出，
  页面从 './demo/store' import type 就报 TS2459/TS2724）。
  这里统一再导出，页面不用再回头 import './demo/data'，类型口径只有一处。
*/
export type {
  Admission,
  BlacklistItem,
  Category,
  ChangeLog,
  Contact,
  ContractRel,
  Follow,
  Grade,
  Invitation,
  Partner,
  PartnerRole,
  PartnerStatus,
  Qualification,
  Relation,
  RoleType,
  Tag
};
