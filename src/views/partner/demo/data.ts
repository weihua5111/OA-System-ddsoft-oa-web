// 20261113-chenweihua：伙伴管理演示种子数据（决策 D4 临时演示层）。
// 依赖：无（纯数据）。被依赖：demo/store.ts 与各演示页。
// 约束：全部为虚构演示数据，后端落地后整层移除；字段口径对齐《20261113-伙伴管理模块-规划方案.md》§5。

export type RoleType = 'supplier' | 'dealer' | 'service' | 'agent' | 'isv' | 'outsourcer' | 'strategic';
export type Grade = 'A' | 'B' | 'C' | 'D' | 'E';
export type PartnerStatus = 'potential' | 'registered' | 'auditing' | 'qualified' | 'frozen' | 'blacklisted' | 'exited';

export interface PartnerRole {
  type: RoleType;
  grade: Grade;
  status: 'active' | 'suspended';
  qualifiedDate: string;
  isTemporary?: boolean;
  expireDate?: string;
}
export interface Contact {
  id: string;
  partnerId: string;
  name: string;
  title: string;
  decisionRole: string;
  phone: string;
  email: string;
  isPrimary: boolean;
}
export interface Qualification {
  id: string;
  partnerId: string;
  qualType: string;
  qualName: string;
  certNo: string;
  issueOrg: string;
  issueDate: string;
  expireDate: string;
  status: 'valid' | 'expiring' | 'expired' | 'revoked';
  fileName: string;
}
export interface Admission {
  id: string;
  admissionNo: string;
  partnerId: string;
  partnerName: string;
  roleType: RoleType;
  source: 'manual' | 'import' | 'invite' | 'portal';
  status: 'draft' | 'submitted' | 'approved' | 'rejected' | 'cancelled';
  submitDate: string;
  reviewBy?: string;
  reviewTime?: string;
  reviewOpinion?: string;
  score?: number;
}
export interface BlacklistItem {
  id: string;
  partnerId: string;
  partnerName: string;
  type: 'black' | 'gray';
  reason: string;
  effectiveDate: string;
  status: 'active' | 'released';
  scope: string;
  releaseReason?: string;
  releaseBy?: string;
}
export interface Invitation {
  id: string;
  inviteNo: string;
  partnerName: string;
  roleType: RoleType;
  inviteeContact: string;
  inviteePhone: string;
  token: string;
  expireTime: string;
  status: 'pending' | 'accepted' | 'expired' | 'cancelled';
  inviterName: string;
}
export interface Follow {
  id: string;
  partnerId: string;
  followType: string;
  content: string;
  nextPlan: string;
  nextTime: string;
  followerName: string;
  createTime: string;
}
export interface ChangeLog {
  id: string;
  partnerId: string;
  changeType: string;
  fieldName: string;
  oldValue: string;
  newValue: string;
  operator: string;
  createTime: string;
}
export interface ContractRel {
  id: string;
  partnerId: string;
  contractNo: string;
  contractName: string;
  contractType: string;
  amount: number;
  signDate: string;
  expireDate: string;
  status: '履行中' | '已到期' | '待签署';
}
export interface Relation {
  id: string;
  partnerId: string;
  relatedPartnerId: string;
  relatedName: string;
  relationType: string;
  desc: string;
}
export interface Category {
  id: string;
  parentId: string | null;
  name: string;
  code: string;
  type: 'purchase' | 'channel';
  sort: number;
}
export interface Tag {
  id: string;
  name: string;
  color: string;
}
export interface Partner {
  id: string;
  partnerNo: string;
  name: string;
  shortName: string;
  creditCode: string;
  legalPerson: string;
  registerCapital: number;
  establishDate: string;
  industry: string;
  scale: string;
  province: string;
  city: string;
  address: string;
  website: string;
  status: PartnerStatus;
  source: string;
  ownerName: string;
  deptName: string;
  roles: PartnerRole[];
  tagIds: string[];
  categoryIds: string[];
  lastFollowTime: string;
  annualAmount: number;
  riskScore: number;
}

// 确定性伪随机（演示数据可复现，避免每次刷新跳变）
let seed = 20261113;
// 20261114-chenweihua：改用取模替代按位与（no-bitwise）。模数 2^32 / 2^31 与原掩码 0x7fffffff
// 的取数语义完全一致，生成的演示数据与原实现逐值相同，故不改变种子数据内容
function rnd(): number {
  const raw = seed * 1103515245 + 12345;
  seed = (raw % 4294967296) % 2147483648;
  return seed / 2147483647;
}
function pick<T>(arr: T[]): T {
  return arr[Math.floor(rnd() * arr.length)];
}
function pad(n: number, w = 4): string {
  return String(n).padStart(w, '0');
}
function dateOffset(days: number): string {
  const d = new Date(2026, 10, 13);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export const tags: Tag[] = [
  { id: 't1', name: '战略核心', color: '#C8912A' },
  { id: 't2', name: '长期合作', color: '#1F7A6D' },
  { id: 't3', name: '新准入', color: '#2F6BFF' },
  { id: 't4', name: '重点观察', color: '#E0A030' },
  { id: 't5', name: '高风险', color: '#D64545' },
  { id: 't6', name: '区域独家', color: '#B8418F' },
  { id: 't7', name: '国产替代', color: '#2FA36B' },
  { id: 't8', name: '跨境供应', color: '#5E8B86' }
];

export const categories: Category[] = [
  { id: 'c1', parentId: null, name: '原材料', code: 'PUR-RAW', type: 'purchase', sort: 1 },
  { id: 'c11', parentId: 'c1', name: '金属原料', code: 'PUR-RAW-MET', type: 'purchase', sort: 1 },
  { id: 'c12', parentId: 'c1', name: '化工原料', code: 'PUR-RAW-CHE', type: 'purchase', sort: 2 },
  { id: 'c13', parentId: 'c1', name: '电子元器件', code: 'PUR-RAW-ELE', type: 'purchase', sort: 3 },
  { id: 'c2', parentId: null, name: '设备与服务', code: 'PUR-SVC', type: 'purchase', sort: 2 },
  { id: 'c21', parentId: 'c2', name: '生产设备', code: 'PUR-SVC-EQP', type: 'purchase', sort: 1 },
  { id: 'c22', parentId: 'c2', name: 'IT 服务', code: 'PUR-SVC-IT', type: 'purchase', sort: 2 },
  { id: 'c23', parentId: 'c2', name: '物流仓储', code: 'PUR-SVC-LOG', type: 'purchase', sort: 3 },
  { id: 'c3', parentId: null, name: '工程外包', code: 'PUR-ENG', type: 'purchase', sort: 3 },
  { id: 'd1', parentId: null, name: '华东大区', code: 'CH-EAST', type: 'channel', sort: 1 },
  { id: 'd11', parentId: 'd1', name: '江浙沪', code: 'CH-EAST-JZH', type: 'channel', sort: 1 },
  { id: 'd12', parentId: 'd1', name: '皖闽赣', code: 'CH-EAST-WMG', type: 'channel', sort: 2 },
  { id: 'd2', parentId: null, name: '华南大区', code: 'CH-SOUTH', type: 'channel', sort: 2 },
  { id: 'd3', parentId: null, name: '华北大区', code: 'CH-NORTH', type: 'channel', sort: 3 },
  { id: 'd4', parentId: null, name: '西部大区', code: 'CH-WEST', type: 'channel', sort: 4 }
];

const industries = [
  '智能制造',
  '电子科技',
  '新材料',
  '精细化工',
  '现代物流',
  '软件信息',
  '生物医药',
  '新能源',
  '汽车零部件',
  '食品饮料'
];
const scales = ['大型', '中型', '小型', '微型'];
const cities: [string, string][] = [
  ['浙江', '杭州'],
  ['江苏', '苏州'],
  ['广东', '深圳'],
  ['上海', '上海'],
  ['北京', '北京'],
  ['山东', '青岛'],
  ['四川', '成都'],
  ['湖北', '武汉'],
  ['福建', '厦门'],
  ['安徽', '合肥']
];
const owners = ['陈伟华', '林晓峰', '王雅琴', '赵启明', '孙立群', '周慕云'];
const depts = ['采购部', '渠道管理部', '供应链中心', '战略合作部'];
const legalNames = ['张建国', '李明远', '王海涛', '刘振华', '陈志强', '杨光', '黄伟', '周敏', '吴刚', '徐丽'];

interface RawPartner {
  name: string;
  short: string;
  roles: [RoleType, Grade][];
  status: PartnerStatus;
  tags: string[];
  cats: string[];
  amount: number;
  risk: number;
}
const raw: RawPartner[] = [
  {
    name: '华鼎精密制造有限公司',
    short: '华鼎精密',
    roles: [
      ['supplier', 'A'],
      ['strategic', 'A']
    ],
    status: 'qualified',
    tags: ['t1', 't2', 't7'],
    cats: ['c11', 'c21'],
    amount: 4860,
    risk: 12
  },
  {
    name: '蓝鲸电子科技股份公司',
    short: '蓝鲸电子',
    roles: [['supplier', 'B']],
    status: 'qualified',
    tags: ['t2', 't8'],
    cats: ['c13'],
    amount: 3270,
    risk: 18
  },
  {
    name: '恒通新材料集团有限公司',
    short: '恒通新材',
    roles: [
      ['supplier', 'B'],
      ['dealer', 'C']
    ],
    status: 'qualified',
    tags: ['t2', 't7'],
    cats: ['c12', 'c11'],
    amount: 2980,
    risk: 22
  },
  {
    name: '中远联合物流有限公司',
    short: '中远联合',
    roles: [['service', 'B']],
    status: 'qualified',
    tags: ['t2'],
    cats: ['c23'],
    amount: 1560,
    risk: 15
  },
  {
    name: '云启信息技术有限公司',
    short: '云启信息',
    roles: [
      ['isv', 'A'],
      ['service', 'B']
    ],
    status: 'qualified',
    tags: ['t1', 't7'],
    cats: ['c22'],
    amount: 2240,
    risk: 10
  },
  {
    name: '东方宏业化工有限公司',
    short: '东方宏业',
    roles: [['supplier', 'C']],
    status: 'qualified',
    tags: ['t4'],
    cats: ['c12'],
    amount: 1180,
    risk: 46
  },
  {
    name: '广联达渠道销售有限公司',
    short: '广联达渠道',
    roles: [['dealer', 'A']],
    status: 'qualified',
    tags: ['t1', 't6'],
    cats: ['d11'],
    amount: 5320,
    risk: 14
  },
  {
    name: '南方联合经销集团有限公司',
    short: '南方联合',
    roles: [
      ['dealer', 'B'],
      ['agent', 'B']
    ],
    status: 'qualified',
    tags: ['t2', 't6'],
    cats: ['d2'],
    amount: 4110,
    risk: 20
  },
  {
    name: '北辰区域代理有限公司',
    short: '北辰代理',
    roles: [
      ['dealer', 'C'],
      ['agent', 'C']
    ],
    status: 'qualified',
    tags: ['t4'],
    cats: ['d3'],
    amount: 1890,
    risk: 38
  },
  {
    name: '西部天成商贸有限公司',
    short: '西部天成',
    roles: [['dealer', 'D']],
    status: 'frozen',
    tags: ['t4', 't5'],
    cats: ['d4'],
    amount: 760,
    risk: 72
  },
  {
    name: '瑞泽生物医药有限公司',
    short: '瑞泽生物',
    roles: [['supplier', 'B']],
    status: 'qualified',
    tags: ['t2', 't7'],
    cats: ['c12'],
    amount: 2050,
    risk: 16
  },
  {
    name: '晶科新能源科技有限公司',
    short: '晶科新能源',
    roles: [
      ['supplier', 'A'],
      ['strategic', 'B']
    ],
    status: 'qualified',
    tags: ['t1', 't7'],
    cats: ['c13', 'c21'],
    amount: 3980,
    risk: 11
  },
  {
    name: '宏远汽车零部件有限公司',
    short: '宏远汽配',
    roles: [['supplier', 'C']],
    status: 'auditing',
    tags: ['t3'],
    cats: ['c11'],
    amount: 0,
    risk: 30
  },
  {
    name: '味源食品饮料有限公司',
    short: '味源食品',
    roles: [
      ['supplier', 'C'],
      ['dealer', 'D']
    ],
    status: 'qualified',
    tags: ['t4'],
    cats: ['c12', 'd12'],
    amount: 940,
    risk: 41
  },
  {
    name: '天工智能装备有限公司',
    short: '天工智能',
    roles: [['supplier', 'B']],
    status: 'qualified',
    tags: ['t2'],
    cats: ['c21'],
    amount: 2670,
    risk: 19
  },
  {
    name: '捷顺供应链管理有限公司',
    short: '捷顺供应链',
    roles: [
      ['service', 'C'],
      ['outsourcer', 'C']
    ],
    status: 'qualified',
    tags: ['t2'],
    cats: ['c23', 'c3'],
    amount: 1320,
    risk: 25
  },
  {
    name: '数智云图科技有限公司',
    short: '数智云图',
    roles: [['isv', 'B']],
    status: 'registered',
    tags: ['t3'],
    cats: ['c22'],
    amount: 0,
    risk: 28
  },
  {
    name: '华信建设工程有限公司',
    short: '华信建设',
    roles: [['outsourcer', 'C']],
    status: 'qualified',
    tags: ['t4'],
    cats: ['c3'],
    amount: 1740,
    risk: 35
  },
  {
    name: '盛达包装材料有限公司',
    short: '盛达包装',
    roles: [['supplier', 'D']],
    status: 'qualified',
    tags: ['t4', 't5'],
    cats: ['c12'],
    amount: 620,
    risk: 64
  },
  {
    name: '金桥跨境贸易有限公司',
    short: '金桥跨境',
    roles: [
      ['supplier', 'C'],
      ['dealer', 'C']
    ],
    status: 'qualified',
    tags: ['t8'],
    cats: ['c13', 'd2'],
    amount: 1480,
    risk: 33
  },
  {
    name: '中原失信贸易有限公司',
    short: '中原失信',
    roles: [['dealer', 'E']],
    status: 'blacklisted',
    tags: ['t5'],
    cats: ['d3'],
    amount: 380,
    risk: 95
  },
  {
    name: '海纳百川科技有限公司',
    short: '海纳百川',
    roles: [
      ['isv', 'C'],
      ['service', 'C']
    ],
    status: 'potential',
    tags: ['t3'],
    cats: ['c22'],
    amount: 0,
    risk: 26
  },
  {
    name: '老旧机械制造有限公司',
    short: '老旧机械',
    roles: [['supplier', 'E']],
    status: 'exited',
    tags: ['t5'],
    cats: ['c21'],
    amount: 210,
    risk: 88
  },
  {
    name: '星驰区域分销有限公司',
    short: '星驰分销',
    roles: [['dealer', 'B']],
    status: 'qualified',
    tags: ['t2', 't6'],
    cats: ['d11', 'd12'],
    amount: 2860,
    risk: 17
  }
];

function creditCode(i: number): string {
  return `91330100MA2${pad(70000 + i * 137, 5)}X${pad(i % 10, 1)}`;
}

export const partners: Partner[] = raw.map((r, i) => {
  const id = `p${pad(i + 1, 3)}`;
  const [province, city] = cities[i % cities.length];
  const roles: PartnerRole[] = r.roles.map(([type, grade], j) => ({
    type,
    grade,
    status: r.status === 'frozen' || r.status === 'blacklisted' ? 'suspended' : 'active',
    qualifiedDate: dateOffset(-400 + i * 11 + j * 30),
    isTemporary: type === 'supplier' && grade === 'D' && i % 3 === 0,
    expireDate: type === 'supplier' && grade === 'D' ? dateOffset(20 + i) : undefined
  }));
  return {
    id,
    partnerNo: `P2026${pad(i + 1, 4)}`,
    name: r.name,
    shortName: r.short,
    creditCode: creditCode(i),
    legalPerson: legalNames[i % legalNames.length],
    registerCapital: [500, 1000, 2000, 5000, 8000][i % 5],
    establishDate: dateOffset(-3600 + i * 90),
    industry: industries[i % industries.length],
    scale: scales[i % scales.length],
    province,
    city,
    address: `${province}${city}高新区科创路 ${100 + i * 7} 号`,
    website: `www.${r.short}.com`,
    status: r.status,
    source: pick(['人工录入', '邀请注册', '门户自主', '批量导入']),
    ownerName: owners[i % owners.length],
    deptName: depts[i % depts.length],
    roles,
    tagIds: r.tags,
    categoryIds: r.cats,
    lastFollowTime: dateOffset(-(i % 28)),
    annualAmount: r.amount,
    riskScore: r.risk
  };
});

const contactNames = ['赵敏', '钱峰', '孙涛', '李娜', '周强', '吴静', '郑凯', '冯磊'];
const titles = ['采购总监', '总经理', '财务经理', '销售副总', '供应链经理', '技术负责人'];
const decisionRoles = ['决策人', '使用人', '财务', '技术评估'];
export const contacts: Contact[] = partners.flatMap((p, i) => {
  const n = 2 + (i % 3);
  return Array.from({ length: n }, (_, j) => ({
    id: `${p.id}-ct${j}`,
    partnerId: p.id,
    name: contactNames[(i + j) % contactNames.length],
    title: titles[(i + j) % titles.length],
    decisionRole: decisionRoles[j % decisionRoles.length],
    phone: `13${pad(800000000 + i * 137 + j * 11, 9)}`,
    email: `contact${j}@${p.shortName}.com`,
    isPrimary: j === 0
  }));
});

const qualTypes = [
  ['business_license', '营业执照'],
  ['operation_permit', '经营许可证'],
  ['iso9001', 'ISO9001 质量体系'],
  ['iso14001', 'ISO14001 环境体系'],
  ['production_permit', '生产许可证'],
  ['authorization', '品牌授权书']
];
// 20261114-chenweihua：资质到期偏移与到期状态分档抽成函数，避免嵌套三元难以核对
function qualOffset(bucket: number): number {
  if (bucket < 2) return -40 + bucket * 10;
  if (bucket < 5) return 5 + bucket * 4;
  return 200 + bucket * 30;
}
function qualStatus(offset: number): Qualification['status'] {
  if (offset < 0) return 'expired';
  if (offset <= 30) return 'expiring';
  return 'valid';
}
export const qualifications: Qualification[] = partners.flatMap((p, i) => {
  const n = 2 + (i % 4);
  return Array.from({ length: n }, (_, j) => {
    const [qualType, qualName] = qualTypes[(i + j) % qualTypes.length];
    // 制造到期分布：部分已过期 / 临期 / 正常
    const bucket = (i * 3 + j * 7) % 10;
    const offset = qualOffset(bucket);
    const status = qualStatus(offset);
    return {
      id: `${p.id}-q${j}`,
      partnerId: p.id,
      qualType,
      qualName,
      certNo: `CERT-${pad(i * 100 + j, 6)}`,
      issueOrg: pick(['市场监管局', '工信部', '认证认可协会', '行业协会']),
      issueDate: dateOffset(offset - 730),
      expireDate: dateOffset(offset),
      status: i === 20 ? 'revoked' : status,
      fileName: `${qualName}_${p.shortName}.pdf`
    };
  });
});

export const admissions: Admission[] = [
  {
    id: 'a1',
    admissionNo: 'ADM20261101',
    partnerId: 'p013',
    partnerName: '宏远汽车零部件有限公司',
    roleType: 'supplier',
    source: 'portal',
    status: 'submitted',
    submitDate: dateOffset(-3),
    score: 78
  },
  {
    id: 'a2',
    admissionNo: 'ADM20261102',
    partnerId: 'p017',
    partnerName: '数智云图科技有限公司',
    roleType: 'isv',
    source: 'invite',
    status: 'submitted',
    submitDate: dateOffset(-2),
    score: 85
  },
  {
    id: 'a3',
    admissionNo: 'ADM20261103',
    partnerId: 'p022',
    partnerName: '海纳百川科技有限公司',
    roleType: 'service',
    source: 'portal',
    status: 'submitted',
    submitDate: dateOffset(-1),
    score: 66
  },
  {
    id: 'a8',
    admissionNo: 'ADM20261105',
    partnerId: 'p021',
    partnerName: '中原失信贸易有限公司',
    roleType: 'supplier',
    source: 'portal',
    status: 'submitted',
    submitDate: dateOffset(-1),
    // 20261115-chenweihua：异常样本——申请自报分高于评分卡总分，用于覆盖「准入门禁拦截」路径
    score: 78
  },
  {
    id: 'a4',
    admissionNo: 'ADM20261095',
    partnerId: 'p001',
    partnerName: '华鼎精密制造有限公司',
    roleType: 'supplier',
    source: 'manual',
    status: 'approved',
    submitDate: dateOffset(-40),
    reviewBy: '陈伟华',
    reviewTime: dateOffset(-38),
    reviewOpinion: '资质齐全，质量体系达标，同意准入。',
    score: 92
  },
  {
    id: 'a5',
    admissionNo: 'ADM20261088',
    partnerId: 'p010',
    partnerName: '西部天成商贸有限公司',
    roleType: 'dealer',
    source: 'invite',
    status: 'approved',
    submitDate: dateOffset(-60),
    reviewBy: '林晓峰',
    reviewTime: dateOffset(-57),
    reviewOpinion: '区域覆盖能力达标。',
    score: 74
  },
  {
    id: 'a6',
    admissionNo: 'ADM20261076',
    partnerId: 'p019',
    partnerName: '盛达包装材料有限公司',
    roleType: 'supplier',
    source: 'manual',
    status: 'rejected',
    submitDate: dateOffset(-75),
    reviewBy: '王雅琴',
    reviewTime: dateOffset(-72),
    reviewOpinion: '环保资质缺失，整改后可重新申请。',
    score: 52
  },
  {
    id: 'a7',
    admissionNo: 'ADM20261104',
    partnerId: 'p006',
    partnerName: '东方宏业化工有限公司',
    roleType: 'supplier',
    source: 'import',
    status: 'draft',
    submitDate: dateOffset(0)
  }
];

export const blacklist: BlacklistItem[] = [
  {
    id: 'b1',
    partnerId: 'p021',
    partnerName: '中原失信贸易有限公司',
    type: 'black',
    reason: '合同违约且拒不付款，涉及多起诉讼。',
    effectiveDate: dateOffset(-90),
    status: 'active',
    scope: '全集团'
  },
  {
    id: 'b2',
    partnerId: 'p023',
    partnerName: '老旧机械制造有限公司',
    type: 'black',
    reason: '重大质量事故，造成产线停机。',
    effectiveDate: dateOffset(-200),
    status: 'released',
    scope: '全集团',
    releaseReason: '完成整改并通过复审，解禁观察期。',
    releaseBy: '陈伟华'
  },
  {
    id: 'b3',
    partnerId: 'p010',
    partnerName: '西部天成商贸有限公司',
    type: 'gray',
    reason: '连续两季度回款逾期，列入灰名单观察。',
    effectiveDate: dateOffset(-30),
    status: 'active',
    scope: '本公司'
  },
  {
    id: 'b4',
    partnerId: 'p019',
    partnerName: '盛达包装材料有限公司',
    type: 'gray',
    reason: '环保资质过期未续，暂停新订单。',
    effectiveDate: dateOffset(-12),
    status: 'active',
    scope: '本公司'
  }
];

export const invitations: Invitation[] = [
  {
    id: 'i1',
    inviteNo: 'INV20261101',
    partnerName: '待注册·精密铸造厂',
    roleType: 'supplier',
    inviteeContact: '何工',
    inviteePhone: '13800001111',
    token: 'tk_a1b2c3d4',
    expireTime: dateOffset(7),
    status: 'pending',
    inviterName: '陈伟华'
  },
  {
    id: 'i2',
    inviteNo: 'INV20261102',
    partnerName: '待注册·区域经销商',
    roleType: 'dealer',
    inviteeContact: '马经理',
    inviteePhone: '13800002222',
    token: 'tk_e5f6g7h8',
    expireTime: dateOffset(5),
    status: 'pending',
    inviterName: '林晓峰'
  },
  {
    id: 'i3',
    inviteNo: 'INV20261090',
    partnerName: '数智云图科技有限公司',
    roleType: 'isv',
    inviteeContact: '徐丽',
    inviteePhone: '13800003333',
    token: 'tk_i9j0k1l2',
    expireTime: dateOffset(-2),
    status: 'accepted',
    inviterName: '王雅琴'
  },
  {
    id: 'i4',
    inviteNo: 'INV20261080',
    partnerName: '待注册·物流公司',
    roleType: 'service',
    inviteeContact: '高经理',
    inviteePhone: '13800004444',
    token: 'tk_m3n4o5p6',
    expireTime: dateOffset(-6),
    status: 'expired',
    inviterName: '赵启明'
  },
  {
    id: 'i5',
    inviteNo: 'INV20261075',
    partnerName: '待注册·外包团队',
    roleType: 'outsourcer',
    inviteeContact: '罗工',
    inviteePhone: '13800005555',
    token: 'tk_q7r8s9t0',
    expireTime: dateOffset(3),
    status: 'cancelled',
    inviterName: '孙立群'
  }
];

const followTypes = ['电话', '拜访', '线上', '会议', '其它'];
const followContents = [
  '沟通季度供货计划与价格调整。',
  '现场审核质量体系运行情况。',
  '确认对账差异与发票开具。',
  '讨论新品联合推广方案。',
  '跟进资质续期进度。',
  '协商返利兑现与账期。'
];
export const follows: Follow[] = partners.flatMap((p, i) => {
  const n = 1 + (i % 4);
  return Array.from({ length: n }, (_, j) => ({
    id: `${p.id}-f${j}`,
    partnerId: p.id,
    followType: followTypes[(i + j) % followTypes.length],
    content: followContents[(i + j) % followContents.length],
    nextPlan: pick(['下周回访', '发送报价单', '安排质检', '等待资质更新']),
    nextTime: dateOffset(3 + j * 4),
    followerName: p.ownerName,
    createTime: dateOffset(-(j * 9 + (i % 12)))
  }));
});

export const changelog: ChangeLog[] = partners.flatMap((p, i) => {
  const base: ChangeLog[] = [
    {
      id: `${p.id}-cl0`,
      partnerId: p.id,
      changeType: '创建',
      fieldName: '档案',
      oldValue: '—',
      newValue: p.name,
      operator: p.ownerName,
      createTime: dateOffset(-400 + i * 11)
    }
  ];
  if (i % 2 === 0)
    base.push({
      id: `${p.id}-cl1`,
      partnerId: p.id,
      changeType: '分级',
      fieldName: '供应商等级',
      oldValue: 'C 合格',
      newValue: `${p.roles[0].grade} 级`,
      operator: pick(owners),
      createTime: dateOffset(-60 + i)
    });
  if (i % 3 === 0)
    base.push({
      id: `${p.id}-cl2`,
      partnerId: p.id,
      changeType: '状态',
      fieldName: '生命周期',
      oldValue: '审核中',
      newValue: '合格',
      operator: '陈伟华',
      createTime: dateOffset(-380 + i * 11)
    });
  return base;
});

const contractTypes = ['采购合同', '经销协议', '授权书', '返利协议', '保密协议', '服务合同'];
export const contracts: ContractRel[] = partners.flatMap((p, i) => {
  const n = i % 3;
  return Array.from({ length: n }, (_, j) => {
    const status = (['履行中', '履行中', '已到期', '待签署'] as const)[(i + j) % 4];
    return {
      id: `${p.id}-co${j}`,
      partnerId: p.id,
      contractNo: `HT2026${pad(i * 10 + j, 4)}`,
      contractName: `${p.shortName}${contractTypes[(i + j) % contractTypes.length]}`,
      contractType: contractTypes[(i + j) % contractTypes.length],
      amount: Math.round(p.annualAmount * (0.2 + j * 0.15)),
      signDate: dateOffset(-300 + i * 5),
      expireDate: dateOffset(60 + j * 90),
      status
    };
  });
});

export const relations: Relation[] = [
  {
    id: 'r1',
    partnerId: 'p001',
    relatedPartnerId: 'p003',
    relatedName: '恒通新材料集团有限公司',
    relationType: '股权关联',
    desc: '华鼎精密持有恒通新材 18% 股权。'
  },
  {
    id: 'r2',
    partnerId: 'p003',
    relatedPartnerId: 'p001',
    relatedName: '华鼎精密制造有限公司',
    relationType: '股权关联',
    desc: '反向关联。'
  },
  {
    id: 'r3',
    partnerId: 'p007',
    relatedPartnerId: 'p024',
    relatedName: '星驰区域分销有限公司',
    relationType: '母子公司',
    desc: '广联达渠道为星驰分销母公司。'
  },
  {
    id: 'r4',
    partnerId: 'p021',
    relatedPartnerId: 'p009',
    relatedName: '北辰区域代理有限公司',
    relationType: '同法人',
    desc: '两家企业法定代表人相同，黑名单穿透预警。'
  },
  {
    id: 'r5',
    partnerId: 'p012',
    relatedPartnerId: 'p015',
    relatedName: '天工智能装备有限公司',
    relationType: '股权关联',
    desc: '晶科新能源参股天工智能。'
  }
];

export const qualTypeLabel: Record<string, string> = Object.fromEntries(qualTypes);
export const followTypeLabel: Record<string, string> = {
  电话: '电话',
  拜访: '拜访',
  线上: '线上',
  会议: '会议',
  其它: '其它'
};
export const relationTypeLabel: Record<string, string> = {
  股权关联: '股权关联',
  母子公司: '母子公司',
  同法人: '同法人',
  其它: '其它'
};
