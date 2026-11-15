// 20261115-mavis：门户身份与注册数据层（账号 / 身份 / 企业主体 / 注册申请 / 邀请码 / 权限矩阵 / 待办）。
// 依赖：vue、demo/data(RoleType)、demo/store(pushToast)。被依赖：PqRoleSwitcher、全部对外站与角色工作台页面。
// 约束：① 身份状态只有一个写入口（switchIdentity），页面只读 currentIdentity；
//       ② 权限判定只有 can / canSee 两个函数，页面禁止写 `if (role === 'xxx')`；
//       ③ 注册审核结论复用既有准入口径（admissionId），不在本层另立审核台账；
//       ④ 跳转用动态 import 取路由实例，避免与路由模块产生静态循环依赖。
// eslint 约束：禁 ++ / 嵌套三元 / 位运算；函数参数 ≤ 3；圈复杂度 ≤ 20；嵌套 ≤ 4。
import { reactive, ref } from 'vue';
import { pushToast } from './store';
import type { RoleType } from './data';

/** 门户身份角色（与伙伴主档上的业务角色是两回事：一个账号可持多个身份） */
export type PortalRole =
  'guest' | 'supplier' | 'dealer' | 'partner' | 'expert' | 'judge' | 'agent' | 'buyer' | 'supervisor';

export interface Account {
  id: string;
  loginName: string;
  displayName: string;
  status: 'active' | 'locked' | 'disabled';
  mfa: boolean;
  lastLoginAt: string;
}

export interface Identity {
  id: string;
  accountId: string;
  role: PortalRole;
  /** 代表的企业主体 id（专家/评委为个人主体 id） */
  partyId: string;
  displayName: string;
  grantedAt: string;
}

export interface Party {
  id: string;
  type: 'company' | 'person';
  name: string;
  unifiedCode?: string;
  /** 业务角色（对齐既有 RoleType，与门户身份分开） */
  roles: RoleType[];
  qualifications: { name: string; validTo: string }[];
  categories: string[];
  grade?: string;
  contact?: string;
}

export interface RegisterRequest {
  id: string;
  role: PortalRole;
  partySnapshot: string;
  attachments: string[];
  status: 'submitted' | 'reviewing' | 'approved' | 'rejected' | 'needs_fix';
  conclusion?: string;
  rejectReason?: string;
  fixHistory: { at: string; note: string }[];
  submittedAt: string;
  decidedAt?: string;
  decidedBy?: string;
  /** 复用既有准入队列的单号 */
  admissionId?: string;
}

export interface InviteCode {
  code: string;
  role: PortalRole;
  partyId: string;
  issuedBy: string;
  issuedAt: string;
  expireAt: string;
  usedAt?: string;
}

export interface PendingTodo {
  id: string;
  role: PortalRole;
  partyId: string;
  type: string;
  title: string;
  dueAt: string;
  status: 'open' | 'done';
  link: string;
}

// ============================================================
// 字典与落点
// ============================================================

export const ROLE_LABEL: Record<PortalRole, string> = {
  guest: '访客',
  supplier: '供应商',
  dealer: '渠道商',
  partner: '生态伙伴',
  expert: '评标专家',
  judge: '评委',
  agent: '招标代理',
  buyer: '采购方',
  supervisor: '监督'
};

export const ROLE_LANDING: Record<PortalRole, string> = {
  guest: '/procurement',
  supplier: '/procurement/workbench/bid',
  dealer: '/procurement/workbench/dealer',
  partner: '/procurement/workbench/partner',
  expert: '/procurement/workbench/expert',
  judge: '/procurement/workbench/expert',
  agent: '/partner/procurement/projects',
  buyer: '/partner/procurement/dashboard',
  supervisor: '/partner/procurement/audit'
};

/** 内部字段：外部身份一律不可见（唯一来源，页面不得另写判断） */
const INTERNAL_FIELDS = [
  'budget',
  'cap',
  'estimate',
  'otherQuotes',
  'expertIdentity',
  'internalRejectReason',
  'committeeSeed',
  'internalCost'
];

export const rolePermissions: Record<PortalRole, { menus: string[]; fields: string[]; actions: string[] }> = {
  guest: {
    menus: ['public'],
    fields: [],
    actions: ['viewPublic']
  },
  supplier: {
    menus: ['bid'],
    fields: [],
    actions: ['viewBid', 'submitBid', 'viewOwnDeposit', 'viewOwnResult']
  },
  dealer: {
    menus: ['dealer'],
    fields: [],
    actions: ['viewDealer', 'submitAuth', 'submitStock', 'submitPos', 'viewOwnRebate']
  },
  partner: {
    menus: ['partner'],
    fields: [],
    actions: ['viewPartner', 'submitDeal', 'submitJoint', 'viewOwnShare']
  },
  expert: {
    menus: ['expert'],
    fields: [],
    actions: ['viewExpert', 'score', 'avoid', 'signReport']
  },
  judge: {
    menus: ['expert'],
    fields: [],
    actions: ['viewExpert', 'score', 'signReport']
  },
  agent: {
    menus: ['tender'],
    fields: ['budget', 'cap', 'estimate'],
    actions: ['viewBid', 'viewRegistration', 'assistPublish']
  },
  buyer: {
    menus: ['tender'],
    fields: [...INTERNAL_FIELDS],
    actions: ['viewBid', 'viewRegistration', 'publish', 'drawExpert', 'score', 'award', 'handover', 'viewAudit']
  },
  supervisor: {
    menus: ['tender'],
    fields: [...INTERNAL_FIELDS],
    actions: ['viewAudit', 'object', 'supervise', 'viewEvaluation']
  }
};

// ============================================================
// 种子数据
// ============================================================

const PARTY_NAMES = [
  '恒信机电设备有限公司',
  '中远工业物资有限公司',
  '华创智能装备有限公司',
  '东方工程材料有限公司',
  '天工精密制造有限公司',
  '博远能源设备有限公司',
  '瑞达物流服务有限公司',
  '金鼎检测技术有限公司',
  '联信工业控制有限公司',
  '海纳环保科技有限公司',
  '正方机电工程有限公司',
  '兴华劳保用品有限公司'
];

const ACCOUNT_NAMES = [
  'supplier01',
  'supplier02',
  'supplier03',
  'dealer01',
  'dealer02',
  'partner01',
  'partner02',
  'expert01',
  'expert02',
  'expert03',
  'judge01',
  'agent01'
];

const ACCOUNT_STATUS: Account['status'][] = ['active', 'active', 'active', 'active', 'active', 'active', 'locked'];

const PARTY_ROLES: RoleType[][] = [['supplier'], ['supplier'], ['dealer'], ['service'], ['supplier']];

const PARTY_CATEGORIES = [['设备类'], ['材料类'], ['服务类'], ['设备类', '材料类']];

const REQUEST_STATUS: RegisterRequest['status'][] = [
  'submitted',
  'reviewing',
  'approved',
  'rejected',
  'needs_fix',
  'submitted',
  'approved'
];

const REQUEST_ROLE_PLAN: PortalRole[] = [
  'supplier',
  'supplier',
  'dealer',
  'supplier',
  'expert',
  'dealer',
  'supplier',
  'partner'
];

const TODO_ROLE_PLAN: PortalRole[] = [
  'supplier',
  'supplier',
  'supplier',
  'supplier',
  'dealer',
  'dealer',
  'partner',
  'expert',
  'expert',
  'expert',
  'judge',
  'buyer',
  'buyer',
  'buyer',
  'buyer',
  'agent',
  'supervisor'
];

function baseDate(offsetDays: number): string {
  const d = new Date('2026-11-15T09:00:00');
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString();
}

function buildParties(): Party[] {
  const parties: Party[] = [];
  for (let i = 1; i <= 16; i += 1) {
    const id = `p${String(i).padStart(3, '0')}`;
    parties.push({
      id,
      type: 'company',
      name: PARTY_NAMES[i - 1] ?? `供应商 ${id}`,
      unifiedCode: `91440${String(100000 + i * 137)}X`,
      roles: PARTY_ROLES[i % PARTY_ROLES.length],
      qualifications: [
        { name: '营业执照', validTo: baseDate(120 + i * 11) },
        { name: '生产许可证', validTo: baseDate(-12 + i * 9) }
      ],
      categories: PARTY_CATEGORIES[i % PARTY_CATEGORIES.length],
      grade: ['A', 'B', 'C', 'D'][i % 4],
      contact: `经办人 ${i}`
    });
  }
  for (let i = 1; i <= 8; i += 1) {
    // 个人主体 id 与采购专家库 e001-e030 对齐，专家工作台按 partyId 匹配评审任务
    const id = `e${String(i).padStart(3, '0')}`;
    parties.push({
      id,
      type: 'person',
      name: `专家${String.fromCharCode(64 + i)}`,
      roles: ['strategic'],
      qualifications: [{ name: '评标专家资格', validTo: baseDate(200 + i * 20) }],
      categories: []
    });
  }
  return parties;
}

function buildAccounts(parties: Party[]): Account[] {
  const accounts: Account[] = [];
  for (let i = 1; i <= 26; i += 1) {
    const id = `ac${String(i).padStart(3, '0')}`;
    const name = ACCOUNT_NAMES[i - 1] ?? `user${String(i).padStart(2, '0')}`;
    const party = parties[i - 1];
    let status: Account['status'] = ACCOUNT_STATUS[i % ACCOUNT_STATUS.length];
    if (i === 19) status = 'disabled';
    accounts.push({
      id,
      loginName: name,
      displayName: party ? party.name : name,
      status,
      mfa: i % 3 !== 0,
      lastLoginAt: baseDate(-(i % 20))
    });
  }
  return accounts;
}

interface IdentityPlan {
  accountIndex: number;
  role: PortalRole;
  partyIndex: number;
}

const IDENTITY_PLAN: IdentityPlan[] = [
  { accountIndex: 0, role: 'supplier', partyIndex: 0 },
  { accountIndex: 1, role: 'supplier', partyIndex: 1 },
  { accountIndex: 2, role: 'supplier', partyIndex: 2 },
  { accountIndex: 3, role: 'dealer', partyIndex: 3 },
  { accountIndex: 4, role: 'dealer', partyIndex: 4 },
  { accountIndex: 5, role: 'partner', partyIndex: 5 },
  { accountIndex: 6, role: 'partner', partyIndex: 6 },
  { accountIndex: 7, role: 'expert', partyIndex: 16 },
  { accountIndex: 8, role: 'expert', partyIndex: 17 },
  { accountIndex: 9, role: 'expert', partyIndex: 18 },
  { accountIndex: 10, role: 'judge', partyIndex: 19 },
  { accountIndex: 11, role: 'agent', partyIndex: 7 },
  { accountIndex: 13, role: 'buyer', partyIndex: 0 },
  { accountIndex: 14, role: 'supervisor', partyIndex: 0 },
  { accountIndex: 15, role: 'buyer', partyIndex: 0 },
  { accountIndex: 16, role: 'supervisor', partyIndex: 0 }
];

function buildIdentities(accounts: Account[], parties: Party[]): Identity[] {
  const identities: Identity[] = [];
  IDENTITY_PLAN.forEach((plan, idx) => {
    const account = accounts[plan.accountIndex];
    const party = parties[plan.partyIndex];
    if (!account || !party) return;
    const displayName = party.type === 'person' ? party.name : ROLE_LABEL[plan.role];
    identities.push({
      id: `id${String(idx + 1).padStart(3, '0')}`,
      accountId: account.id,
      role: plan.role,
      partyId: party.id,
      displayName,
      grantedAt: baseDate(-60 + idx)
    });
  });
  return identities;
}

function buildRequests(parties: Party[]): RegisterRequest[] {
  const requests: RegisterRequest[] = [];
  for (let i = 1; i <= 32; i += 1) {
    const party = parties[i % parties.length];
    const status = REQUEST_STATUS[i % REQUEST_STATUS.length];
    const role = REQUEST_ROLE_PLAN[i % REQUEST_ROLE_PLAN.length];
    const request: RegisterRequest = {
      id: `rr${String(i).padStart(3, '0')}`,
      role,
      partySnapshot: party.name,
      attachments: ['营业执照.pdf', '资质证书.pdf'],
      status,
      fixHistory: [],
      submittedAt: baseDate(-(i % 25)),
      admissionId: `ad${String(1000 + i)}`
    };
    if (status === 'approved') request.conclusion = '资料齐全，核验通过，已入库';
    if (status === 'rejected') request.rejectReason = '资质证书已过期待更新，请更新后重新提交';
    if (status === 'needs_fix') {
      request.rejectReason = '统一社会信用代码与证照不一致，请补正';
      request.fixHistory.push({ at: baseDate(-3), note: '系统标记：统一社会信用代码不一致' });
    }
    if (status !== 'submitted' && status !== 'reviewing') {
      request.decidedAt = baseDate(-(i % 20));
      request.decidedBy = '准入审核员';
    }
    requests.push(request);
  }
  return requests;
}

function buildInvites(parties: Party[]): InviteCode[] {
  const invites: InviteCode[] = [];
  for (let i = 1; i <= 10; i += 1) {
    const party = parties[i % parties.length];
    const invite: InviteCode = {
      code: `INV-${String(20260000 + i)}`,
      role: i % 5 === 0 ? 'expert' : 'supplier',
      partyId: party.id,
      issuedBy: '采购员 A',
      issuedAt: baseDate(-(i * 3)),
      expireAt: baseDate(30 - i * 3)
    };
    if (i % 3 === 0) invite.usedAt = baseDate(-(i * 2));
    invites.push(invite);
  }
  return invites;
}

interface TodoPlan {
  role: PortalRole;
  partyIndex: number;
  type: string;
  title: string;
  link: string;
}

const TODO_PLAN: TodoPlan[] = [
  {
    role: 'supplier',
    partyIndex: 0,
    type: 'register',
    title: '待完成报名：年度备品备件集中采购',
    link: '/procurement/notices'
  },
  {
    role: 'supplier',
    partyIndex: 0,
    type: 'deposit',
    title: '待缴纳投标保证金（标段 1-1）',
    link: '/procurement/workbench/bid'
  },
  {
    role: 'supplier',
    partyIndex: 1,
    type: 'bid',
    title: '待递交投标文件（标段 2-1）',
    link: '/procurement/workbench/bid'
  },
  {
    role: 'supplier',
    partyIndex: 2,
    type: 'clarify',
    title: '待答复澄清：交货周期是否含安装',
    link: '/procurement/workbench/bid'
  },
  { role: 'dealer', partyIndex: 3, type: 'auth', title: '授权申请待提交', link: '/procurement/workbench/dealer' },
  {
    role: 'dealer',
    partyIndex: 4,
    type: 'stock',
    title: '待上报渠道库存（本月）',
    link: '/procurement/workbench/dealer'
  },
  { role: 'partner', partyIndex: 5, type: 'deal', title: '待提交联合营销报备', link: '/procurement/workbench/partner' },
  {
    role: 'expert',
    partyIndex: 16,
    type: 'draw',
    title: '评标抽取待确认（标段 1-1）',
    link: '/procurement/workbench/expert'
  },
  { role: 'expert', partyIndex: 17, type: 'avoid', title: '待确认回避声明', link: '/procurement/workbench/expert' },
  {
    role: 'expert',
    partyIndex: 18,
    type: 'score',
    title: '待完成评审打分（2 个标段）',
    link: '/procurement/workbench/expert'
  },
  { role: 'judge', partyIndex: 19, type: 'score', title: '待完成评审打分', link: '/procurement/workbench/expert' },
  {
    role: 'buyer',
    partyIndex: 0,
    type: 'notice',
    title: '待发布招标公告（3 条）',
    link: '/partner/procurement/notices'
  },
  {
    role: 'buyer',
    partyIndex: 0,
    type: 'qualify',
    title: '待资格审查（5 家）',
    link: '/partner/procurement/registrations'
  },
  {
    role: 'buyer',
    partyIndex: 0,
    type: 'evaluate',
    title: '待组建评标委员会（2 个标段）',
    link: '/partner/procurement/evaluations'
  },
  { role: 'buyer', partyIndex: 0, type: 'award', title: '待定标（1 个标段）', link: '/partner/procurement/awards' },
  {
    role: 'agent',
    partyIndex: 0,
    type: 'draft',
    title: '待编制投标文件（1 项）',
    link: '/partner/procurement/projects'
  },
  {
    role: 'supervisor',
    partyIndex: 0,
    type: 'objection',
    title: '异议待复核（1 件）',
    link: '/partner/procurement/audit'
  }
];

function buildTodos(parties: Party[]): PendingTodo[] {
  const todos: PendingTodo[] = [];
  for (let i = 0; i < 45; i += 1) {
    const plan = TODO_PLAN[i % TODO_PLAN.length];
    const party = parties[plan.partyIndex % parties.length];
    const role = i < TODO_PLAN.length ? plan.role : TODO_ROLE_PLAN[i % TODO_ROLE_PLAN.length];
    const title = i < TODO_PLAN.length ? plan.title : `跟进事项 ${i}`;
    const link = i < TODO_PLAN.length ? plan.link : '/procurement/workbench';
    todos.push({
      id: `td${String(i + 1).padStart(3, '0')}`,
      role,
      partyId: party.id,
      type: i < TODO_PLAN.length ? plan.type : 'followup',
      title,
      dueAt: baseDate(i % 6 === 0 ? -2 : i % 4),
      status: i % 9 === 0 ? 'done' : 'open',
      link
    });
  }
  return todos;
}

// ============================================================
// Store
// ============================================================

const parties = buildParties();
const accounts = buildAccounts(parties);

export const idb = reactive({
  accounts,
  identities: buildIdentities(accounts, parties),
  parties,
  requests: buildRequests(parties),
  invites: buildInvites(parties),
  todos: buildTodos(parties)
});

export function resetIdentity(): void {
  const freshParties = buildParties();
  const freshAccounts = buildAccounts(freshParties);
  Object.assign(idb.accounts, freshAccounts);
  Object.assign(idb.parties, freshParties);
  Object.assign(idb.identities, buildIdentities(freshAccounts, freshParties));
  Object.assign(idb.requests, buildRequests(freshParties));
  Object.assign(idb.invites, buildInvites(freshParties));
  Object.assign(idb.todos, buildTodos(freshParties));
}

// ============================================================
// 当前身份（唯一状态源）
// ============================================================

const IDENTITY_KEY = 'pq-current-identity';

function readStoredIdentity(): PortalRole {
  try {
    const raw = sessionStorage.getItem(IDENTITY_KEY);
    if (raw && raw in ROLE_LABEL) return raw as PortalRole;
  } catch {
    // 隐私模式读不到存储，按访客处理
  }
  return 'guest';
}

export const currentIdentity = ref<PortalRole>(readStoredIdentity());

/**
 * 切换身份：写入唯一状态源并按落点跳转。
 * 跳转用动态 import 取路由实例，避免数据层静态依赖路由模块形成循环。
 */
export function switchIdentity(role: PortalRole): void {
  currentIdentity.value = role;
  try {
    sessionStorage.setItem(IDENTITY_KEY, role);
  } catch {
    // 存储不可用时仅本次会话生效
  }
  const landing = ROLE_LANDING[role];
  import('@/router')
    .then(m => m.router.push(landing))
    .catch(() => {
      // 路由实例不可用时只切状态，不阻断界面
      pushToast('warning', `已切换为「${ROLE_LABEL[role]}」，页面跳转未生效`);
    });
}

// ============================================================
// 权限判定（唯一来源）
// ============================================================

export function can(role: PortalRole, action: string): boolean {
  const perm = rolePermissions[role];
  return perm ? perm.actions.includes(action) : false;
}

export function canSee(role: PortalRole, field: string): boolean {
  const perm = rolePermissions[role];
  return perm ? perm.fields.includes(field) : false;
}

export function identitiesOf(role: PortalRole): Identity[] {
  return idb.identities.filter(i => i.role === role);
}

export function todosOf(role: PortalRole): PendingTodo[] {
  return idb.todos.filter(t => t.role === role);
}

export function todosOfParty(role: PortalRole, partyId: string): PendingTodo[] {
  return idb.todos.filter(t => t.role === role && t.partyId === partyId);
}

// ============================================================
// 注册流程
// ============================================================

export interface RegisterInput {
  role: PortalRole;
  partyName: string;
  unifiedCode?: string;
  contact?: string;
  attachments: string[];
}

export function submitRegister(input: RegisterInput): RegisterRequest {
  if (!input.partyName) {
    pushToast('error', '请填写企业或机构名称');
    throw new Error('缺少主体名称');
  }
  const request: RegisterRequest = {
    id: `rr${String(idb.requests.length + 1).padStart(3, '0')}`,
    role: input.role,
    partySnapshot: input.partyName,
    attachments: input.attachments,
    status: 'submitted',
    fixHistory: [],
    submittedAt: new Date().toISOString(),
    admissionId: `ad${String(2000 + idb.requests.length + 1)}`
  };
  idb.requests.unshift(request);
  pushToast('success', '注册申请已提交，可在「注册进度」查询审核结论');
  return request;
}

export interface DecideOption {
  reason?: string;
  reviewer?: string;
}

/** 审核结论：驳回必填理由；通过后把主体落进伙伴主档 id 体系 */
export function decideRegister(id: string, passed: boolean, option?: DecideOption): RegisterRequest {
  const reason = option ? option.reason : undefined;
  const reviewer = option && option.reviewer ? option.reviewer : '准入审核员';
  const request = idb.requests.find(r => r.id === id);
  if (!request) {
    pushToast('error', '注册申请不存在');
    throw new Error('注册申请不存在');
  }
  if (!passed && !reason) {
    pushToast('error', '驳回必须写明理由');
    throw new Error('驳回必须写明理由');
  }
  request.decidedAt = new Date().toISOString();
  request.decidedBy = reviewer;
  if (passed) {
    request.status = 'approved';
    request.conclusion = reason ?? '资料齐全，核验通过，已入库';
    idb.parties.push(buildPartyFromRequest(request));
  } else {
    request.status = 'rejected';
    request.rejectReason = reason;
  }
  pushToast('success', passed ? '已通过审核并入库' : '已驳回并记录理由');
  return request;
}

function buildPartyFromRequest(request: RegisterRequest): Party {
  const role: RoleType = request.role === 'dealer' ? 'dealer' : 'supplier';
  return {
    id: `p${String(idb.parties.length + 1).padStart(3, '0')}`,
    type: 'company',
    name: request.partySnapshot,
    unifiedCode: `91440${String(200000 + idb.parties.length)}X`,
    roles: [role],
    qualifications: [],
    categories: [],
    contact: '审核员代填'
  };
}

/** 补正：记录一次补正说明并把状态改回待审 */
export function fixRegister(id: string, note: string): RegisterRequest {
  const request = idb.requests.find(r => r.id === id);
  if (!request) {
    pushToast('error', '注册申请不存在');
    throw new Error('注册申请不存在');
  }
  request.fixHistory.push({ at: new Date().toISOString(), note });
  request.status = 'submitted';
  pushToast('success', '补正已提交，等待重新审核');
  return request;
}
