// 20261114-chenweihua：联合商机与生态协同数据层（线索转化 + 商机漏斗 + 联合方案分成审批 + 推进里程碑 + 赢单复盘 + 生态认证权益）。
// 依赖：vue、demo/store（db / pushToast）、demo/authorization（伙伴简称 / 区域 / 产品线词汇）。
// 被依赖：joint-opportunity.vue、PvOpp* / PvLead* / PvSolution* / PvEco* 组件。
// 约束：阶段概率 / 分成上限 / 赢单率 / 逾期判定只在本文件；方案审批通过才生效，复核人≠提交人；
//       赢单/丢单必须带复盘；金额万元、比率 0–1、日期 YYYY-MM-DD。
import { reactive } from 'vue';
import { PRODUCT_LINES, REGIONS, partnerName } from './authorization';
import { db, pushToast } from './store';
import { blockSpecializedWrite } from './source';

// ============================================================
// 类型与状态字典
// ============================================================

export type OppStage = 'lead' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost';
export type LeadStatus = 'new' | 'following' | 'converted' | 'invalid';
export type SolutionStatus = 'draft' | 'reviewing' | 'approved' | 'rejected';
export type CertLevel = 'registered' | 'certified' | 'gold' | 'strategic';
export type CertStatus = 'active' | 'expired' | 'suspended';

export interface Opportunity {
  id: string;
  oppNo: string;
  title: string;
  partnerId: string;
  customerName: string;
  region: string;
  line: string;
  /** 预计金额（万元） */
  expectedAmount: number;
  stage: OppStage;
  /** 20261115-chenweihua：来源补上「市场活动」——种子里的市场活动商机此前与本字段的联合类型不符（类型错误）。 */
  source: '伙伴报备' | '自拓' | '转介绍' | '市场活动';
  /** 我方负责人 */
  owner: string;
  createdAt: string;
  expectedCloseAt: string;
  /** 关闭时记录（赢单/丢单） */
  closeNote?: string;
}

export interface Lead {
  id: string;
  leadNo: string;
  company: string;
  contact: string;
  region: string;
  intentLine: string;
  source: '伙伴报备' | '市场活动' | '官网注册' | '转介绍';
  status: LeadStatus;
  createdAt: string;
  convertedOppId?: string;
  note?: string;
}

export interface JointSolution {
  id: string;
  solNo: string;
  title: string;
  oppId: string;
  partnerId: string;
  version: number;
  status: SolutionStatus;
  /** 我方分成（0–1），与 partnerShare 合计必须为 1 */
  ourShare: number;
  /** 伙伴分成（0–1），不得超过 SHARE_CAP */
  partnerShare: number;
  /** 方案金额（万元） */
  amount: number;
  submittedBy: string;
  reviewedBy?: string;
  reviewNote?: string;
  createdAt: string;
}

export interface Milestone {
  id: string;
  oppId: string;
  name: string;
  owner: string;
  dueAt: string;
  status: 'pending' | 'done';
  doneAt?: string;
}

export interface WinReview {
  id: string;
  oppId: string;
  result: 'won' | 'lost';
  amount: number;
  reason: string;
  lessons: string;
  reviewer: string;
  createdAt: string;
}

export interface EcoCert {
  id: string;
  partnerId: string;
  level: CertLevel;
  status: CertStatus;
  validFrom: string;
  validTo: string;
  certifiedBy: string;
}

export const oppStageLabel: Record<OppStage, string> = {
  lead: '线索',
  qualified: '已验证',
  proposal: '方案中',
  negotiation: '商务中',
  won: '赢单',
  lost: '丢单'
};
export const oppStageTagType: Record<OppStage, 'default' | 'info' | 'warning' | 'success' | 'error'> = {
  lead: 'default',
  qualified: 'info',
  proposal: 'warning',
  negotiation: 'warning',
  won: 'success',
  lost: 'error'
};
export const leadStatusLabel: Record<LeadStatus, string> = {
  new: '新建',
  following: '跟进中',
  converted: '已转化',
  invalid: '无效'
};
export const leadStatusTagType: Record<LeadStatus, 'default' | 'info' | 'success' | 'error'> = {
  new: 'default',
  following: 'info',
  converted: 'success',
  invalid: 'error'
};
export const solutionStatusLabel: Record<SolutionStatus, string> = {
  draft: '草稿',
  reviewing: '待审批',
  approved: '已生效',
  rejected: '已驳回'
};
export const solutionStatusTagType: Record<SolutionStatus, 'default' | 'warning' | 'success' | 'error'> = {
  draft: 'default',
  reviewing: 'warning',
  approved: 'success',
  rejected: 'error'
};
export const certLevelLabel: Record<CertLevel, string> = {
  registered: '注册伙伴',
  certified: '认证伙伴',
  gold: '金牌伙伴',
  strategic: '战略伙伴'
};
export const certStatusLabel: Record<CertStatus, string> = {
  active: '生效中',
  expired: '已过期',
  suspended: '已暂停'
};
export const certStatusTagType: Record<CertStatus, 'success' | 'error' | 'warning'> = {
  active: 'success',
  expired: 'error',
  suspended: 'warning'
};

/** 伙伴分成上限：超过即「分成超限」，新方案入口拦截，历史留痕整改 */
export const SHARE_CAP = 0.5;
/** 认证临期窗口（天） */
export const CERT_EXPIRING_DAYS = 60;
/** 阶段概率：由阶段单一推导，不允许手填，保证加权管道口径一致 */
export const STAGE_PROBABILITY: Record<OppStage, number> = {
  lead: 0.1,
  qualified: 0.3,
  proposal: 0.5,
  negotiation: 0.7,
  won: 1,
  lost: 0
};
/** 阶段推进顺序（赢单/丢单走关闭动作，不在推进链里） */
export const STAGE_FLOW: OppStage[] = ['lead', 'qualified', 'proposal', 'negotiation'];

/** 生态认证权益：等级越高权益越多，权益只从这张表取，不在页面另行拼 */
export const CERT_BENEFITS: Record<
  CertLevel,
  { rebateBonus: number; mdf: number; leadPriority: boolean; trainingSeats: number }
> = {
  registered: { rebateBonus: 0, mdf: 0, leadPriority: false, trainingSeats: 2 },
  certified: { rebateBonus: 0.01, mdf: 5, leadPriority: false, trainingSeats: 5 },
  gold: { rebateBonus: 0.02, mdf: 15, leadPriority: true, trainingSeats: 10 },
  strategic: { rebateBonus: 0.03, mdf: 30, leadPriority: true, trainingSeats: 20 }
};

// ============================================================
// 种子（12 商机覆盖全阶段 / 10 线索 / 8 方案 / 里程碑 / 复盘 / 8 认证）
// ============================================================

export const oppSeed: Opportunity[] = [
  {
    id: 'op01',
    oppNo: 'OPP-2026-0001',
    title: '华东汽配产线追溯系统',
    partnerId: 'p007',
    customerName: '上海驰加汽车服务',
    region: '华东',
    line: '设备',
    expectedAmount: 180,
    stage: 'lead',
    source: '伙伴报备',
    owner: '渠道部·赵磊',
    createdAt: '2026-11-02',
    expectedCloseAt: '2027-01-31'
  },
  {
    id: 'op02',
    oppNo: 'OPP-2026-0002',
    title: '连锁门店智能巡检',
    partnerId: 'p024',
    customerName: '杭州联华超市',
    region: '华东',
    line: '电子',
    expectedAmount: 95,
    stage: 'lead',
    source: '市场活动',
    owner: '渠道部·赵磊',
    createdAt: '2026-11-08',
    expectedCloseAt: '2027-02-28'
  },
  {
    id: 'op03',
    oppNo: 'OPP-2026-0003',
    title: '新能源电站监控平台',
    partnerId: 'p008',
    customerName: '深圳鹏辉能源',
    region: '华南',
    line: '电气件',
    expectedAmount: 320,
    stage: 'qualified',
    source: '伙伴报备',
    owner: '渠道部·钱敏',
    createdAt: '2026-09-18',
    expectedCloseAt: '2026-12-31'
  },
  {
    id: 'op04',
    oppNo: 'OPP-2026-0004',
    title: '食品产线包装改造',
    partnerId: 'p009',
    customerName: '天津味全食品',
    region: '华北',
    line: '包材',
    expectedAmount: 140,
    stage: 'qualified',
    source: '转介绍',
    owner: '渠道部·钱敏',
    createdAt: '2026-10-05',
    expectedCloseAt: '2027-01-15'
  },
  {
    id: 'op05',
    oppNo: 'OPP-2026-0005',
    title: '化工园区安全监测',
    partnerId: 'p007',
    customerName: '南京蓝星化工',
    region: '华东',
    line: '化工',
    expectedAmount: 260,
    stage: 'proposal',
    source: '伙伴报备',
    owner: '渠道部·赵磊',
    createdAt: '2026-08-22',
    expectedCloseAt: '2026-12-20'
  },
  {
    id: 'op06',
    oppNo: 'OPP-2026-0006',
    title: '跨境电商仓储分拣',
    partnerId: 'p020',
    customerName: '上海洋山保税仓',
    region: '华东',
    line: '设备',
    expectedAmount: 410,
    stage: 'proposal',
    source: '自拓',
    owner: '渠道部·孙浩',
    createdAt: '2026-09-02',
    expectedCloseAt: '2027-01-20'
  },
  {
    id: 'op07',
    oppNo: 'OPP-2026-0007',
    title: 'ISV 联合 SaaS 套件',
    partnerId: 'p005',
    customerName: '云启信息客户群',
    region: '华东',
    line: '电子',
    expectedAmount: 220,
    stage: 'proposal',
    source: '伙伴报备',
    owner: '生态部·周涛',
    createdAt: '2026-09-25',
    expectedCloseAt: '2026-12-31'
  },
  {
    id: 'op08',
    oppNo: 'OPP-2026-0008',
    title: '汽车零部件 MES 升级',
    partnerId: 'p002',
    customerName: '苏州蓝鲸精工',
    region: '华东',
    line: '机械件',
    expectedAmount: 380,
    stage: 'negotiation',
    source: '转介绍',
    owner: '渠道部·孙浩',
    createdAt: '2026-07-30',
    expectedCloseAt: '2026-11-30'
  },
  {
    id: 'op09',
    oppNo: 'OPP-2026-0009',
    title: '智能工厂视觉质检',
    partnerId: 'p015',
    customerName: '合肥天工智造',
    region: '华中',
    line: '电子',
    expectedAmount: 300,
    stage: 'negotiation',
    source: '伙伴报备',
    owner: '生态部·周涛',
    createdAt: '2026-08-10',
    expectedCloseAt: '2026-12-15'
  },
  {
    id: 'op10',
    oppNo: 'OPP-2026-0010',
    title: '区域经销商订货平台',
    partnerId: 'p007',
    customerName: '广联达渠道体系',
    region: '华东',
    line: '电子',
    expectedAmount: 150,
    stage: 'won',
    source: '伙伴报备',
    owner: '渠道部·赵磊',
    createdAt: '2026-06-15',
    expectedCloseAt: '2026-10-31',
    closeNote: '客户认可联合交付能力，按方案分成签约'
  },
  {
    id: 'op11',
    oppNo: 'OPP-2026-0011',
    title: '五金连锁 POS 升级',
    partnerId: 'p024',
    customerName: '星驰分销门店体系',
    region: '华南',
    line: '电子',
    expectedAmount: 120,
    stage: 'won',
    source: '自拓',
    owner: '渠道部·钱敏',
    createdAt: '2026-07-01',
    expectedCloseAt: '2026-10-15',
    closeNote: '价格略高于竞品，但交付周期优势明显'
  },
  {
    id: 'op12',
    oppNo: 'OPP-2026-0012',
    title: '北方供暖计量改造',
    partnerId: 'p009',
    customerName: '沈阳供热集团',
    region: '东北',
    line: '电气件',
    expectedAmount: 200,
    stage: 'lost',
    source: '伙伴报备',
    owner: '渠道部·钱敏',
    createdAt: '2026-06-20',
    expectedCloseAt: '2026-09-30',
    closeNote: '客户预算冻结，项目延期至明年'
  }
];

export const leadSeed: Lead[] = [
  {
    id: 'ld01',
    leadNo: 'LD-2026-0001',
    company: '宁波海天塑机',
    contact: '王工',
    region: '华东',
    intentLine: '机械件',
    source: '伙伴报备',
    status: 'new',
    createdAt: '2026-11-10'
  },
  {
    id: 'ld02',
    leadNo: 'LD-2026-0002',
    company: '东莞新能源科技',
    contact: '李经理',
    region: '华南',
    intentLine: '电气件',
    source: '市场活动',
    status: 'new',
    createdAt: '2026-11-12'
  },
  {
    id: 'ld03',
    leadNo: 'LD-2026-0003',
    company: '成都天府软件园',
    contact: '张主任',
    region: '西南',
    intentLine: '电子',
    source: '官网注册',
    status: 'new',
    createdAt: '2026-11-13'
  },
  {
    id: 'ld04',
    leadNo: 'LD-2026-0004',
    company: '武汉光谷精密',
    contact: '刘总',
    region: '华中',
    intentLine: '机械件',
    source: '伙伴报备',
    status: 'following',
    createdAt: '2026-10-28',
    note: '已约现场勘察'
  },
  {
    id: 'ld05',
    leadNo: 'LD-2026-0005',
    company: '青岛港务物流',
    contact: '陈经理',
    region: '华东',
    intentLine: '设备',
    source: '市场活动',
    status: 'following',
    createdAt: '2026-10-15',
    note: '等待预算批复'
  },
  {
    id: 'ld06',
    leadNo: 'LD-2026-0006',
    company: '西安航天配套园',
    contact: '赵工',
    region: '西北',
    intentLine: '电气件',
    source: '转介绍',
    status: 'following',
    createdAt: '2026-10-02',
    note: '转介绍线索，需核实来源'
  },
  {
    id: 'ld07',
    leadNo: 'LD-2026-0007',
    company: '上海驰加汽车服务',
    contact: '钱店长',
    region: '华东',
    intentLine: '设备',
    source: '伙伴报备',
    status: 'converted',
    createdAt: '2026-10-20',
    convertedOppId: 'op01'
  },
  {
    id: 'ld08',
    leadNo: 'LD-2026-0008',
    company: '深圳鹏辉能源',
    contact: '吴总监',
    region: '华南',
    intentLine: '电气件',
    source: '伙伴报备',
    status: 'converted',
    createdAt: '2026-09-10',
    convertedOppId: 'op03'
  },
  {
    id: 'ld09',
    leadNo: 'LD-2026-0009',
    company: '重复报备测试公司',
    contact: '测试',
    region: '华东',
    intentLine: '电子',
    source: '官网注册',
    status: 'invalid',
    createdAt: '2026-11-01',
    note: '与 LD-2026-0003 重复'
  },
  {
    id: 'ld10',
    leadNo: 'LD-2026-0010',
    company: '空壳贸易公司',
    contact: '无',
    region: '华北',
    intentLine: '包材',
    source: '市场活动',
    status: 'invalid',
    createdAt: '2026-10-22',
    note: '无真实采购意向'
  }
];

export const solSeed: JointSolution[] = [
  {
    id: 'sol01',
    solNo: 'SOL-2026-0001',
    title: '化工园区安全监测联合方案',
    oppId: 'op05',
    partnerId: 'p007',
    version: 2,
    status: 'reviewing',
    ourShare: 0.6,
    partnerShare: 0.4,
    amount: 260,
    submittedBy: '渠道部·赵磊',
    createdAt: '2026-11-05'
  },
  {
    id: 'sol02',
    solNo: 'SOL-2026-0002',
    title: '跨境仓储分拣联合方案',
    oppId: 'op06',
    partnerId: 'p020',
    version: 1,
    status: 'reviewing',
    ourShare: 0.55,
    partnerShare: 0.45,
    amount: 410,
    submittedBy: '渠道部·孙浩',
    createdAt: '2026-11-09'
  },
  {
    id: 'sol03',
    solNo: 'SOL-2026-0003',
    title: 'ISV 联合 SaaS 套件方案',
    oppId: 'op07',
    partnerId: 'p005',
    version: 3,
    status: 'approved',
    ourShare: 0.5,
    partnerShare: 0.5,
    amount: 220,
    submittedBy: '生态部·周涛',
    reviewedBy: '生态部·何琳',
    reviewNote: '分成对等，交付边界清晰',
    createdAt: '2026-10-12'
  },
  {
    id: 'sol04',
    solNo: 'SOL-2026-0004',
    title: 'MES 升级联合交付方案',
    oppId: 'op08',
    partnerId: 'p002',
    version: 2,
    status: 'approved',
    ourShare: 0.65,
    partnerShare: 0.35,
    amount: 380,
    submittedBy: '渠道部·孙浩',
    reviewedBy: '渠道部·赵磊',
    reviewNote: '伙伴承担实施，分成合理',
    createdAt: '2026-09-28'
  },
  // 20261114-chenweihua：历史分成超限样本——审批口径收紧前生效，留痕作整改对象，新方案入口拦截
  {
    id: 'sol05',
    solNo: 'SOL-2026-0005',
    title: '视觉质检联合方案（旧版）',
    oppId: 'op09',
    partnerId: 'p015',
    version: 1,
    status: 'approved',
    ourShare: 0.4,
    partnerShare: 0.6,
    amount: 300,
    submittedBy: '生态部·周涛',
    reviewedBy: '生态部·何琳',
    reviewNote: '旧口径审批，分成超限待整改',
    createdAt: '2026-08-30'
  },
  {
    id: 'sol06',
    solNo: 'SOL-2026-0006',
    title: '订货平台联合方案',
    oppId: 'op10',
    partnerId: 'p007',
    version: 1,
    status: 'approved',
    ourShare: 0.6,
    partnerShare: 0.4,
    amount: 150,
    submittedBy: '渠道部·赵磊',
    reviewedBy: '渠道部·钱敏',
    reviewNote: '已随赢单归档',
    createdAt: '2026-09-10'
  },
  {
    id: 'sol07',
    solNo: 'SOL-2026-0007',
    title: '电站监控初步方案',
    oppId: 'op03',
    partnerId: 'p008',
    version: 1,
    status: 'draft',
    ourShare: 0.7,
    partnerShare: 0.3,
    amount: 320,
    submittedBy: '渠道部·钱敏',
    createdAt: '2026-11-11'
  },
  {
    id: 'sol08',
    solNo: 'SOL-2026-0008',
    title: '包装改造联合方案',
    oppId: 'op04',
    partnerId: 'p009',
    version: 1,
    status: 'rejected',
    ourShare: 0.45,
    partnerShare: 0.55,
    amount: 140,
    submittedBy: '渠道部·钱敏',
    reviewedBy: '渠道部·赵磊',
    reviewNote: '伙伴分成超上限，请调整后重新提交',
    createdAt: '2026-10-30'
  }
];

export const milestoneSeed: Milestone[] = [
  {
    id: 'ms01',
    oppId: 'op03',
    name: '需求确认',
    owner: '渠道部·钱敏',
    dueAt: '2026-10-10',
    status: 'done',
    doneAt: '2026-10-08'
  },
  { id: 'ms02', oppId: 'op03', name: '方案提交', owner: '渠道部·钱敏', dueAt: '2026-11-20', status: 'pending' },
  { id: 'ms03', oppId: 'op03', name: '商务谈判', owner: '渠道部·钱敏', dueAt: '2026-12-10', status: 'pending' },
  {
    id: 'ms04',
    oppId: 'op04',
    name: '需求确认',
    owner: '渠道部·钱敏',
    dueAt: '2026-10-25',
    status: 'done',
    doneAt: '2026-10-24'
  },
  { id: 'ms05', oppId: 'op04', name: '现场勘察', owner: '伙伴·北辰代理', dueAt: '2026-11-18', status: 'pending' },
  {
    id: 'ms06',
    oppId: 'op05',
    name: '需求确认',
    owner: '渠道部·赵磊',
    dueAt: '2026-09-15',
    status: 'done',
    doneAt: '2026-09-12'
  },
  // 20261114-chenweihua：逾期里程碑样本——POC 超期未完成，巡检要能点名
  { id: 'ms07', oppId: 'op05', name: 'POC 验证', owner: '伙伴·广联达渠道', dueAt: '2026-10-20', status: 'pending' },
  { id: 'ms08', oppId: 'op05', name: '方案提交', owner: '渠道部·赵磊', dueAt: '2026-11-25', status: 'pending' },
  {
    id: 'ms09',
    oppId: 'op06',
    name: '需求确认',
    owner: '渠道部·孙浩',
    dueAt: '2026-09-30',
    status: 'done',
    doneAt: '2026-09-28'
  },
  { id: 'ms10', oppId: 'op06', name: '方案提交', owner: '渠道部·孙浩', dueAt: '2026-11-30', status: 'pending' },
  {
    id: 'ms11',
    oppId: 'op07',
    name: '需求确认',
    owner: '生态部·周涛',
    dueAt: '2026-10-15',
    status: 'done',
    doneAt: '2026-10-14'
  },
  { id: 'ms12', oppId: 'op07', name: '联合 Demo', owner: '伙伴·云启信息', dueAt: '2026-11-22', status: 'pending' },
  {
    id: 'ms13',
    oppId: 'op08',
    name: '需求确认',
    owner: '渠道部·孙浩',
    dueAt: '2026-08-20',
    status: 'done',
    doneAt: '2026-08-18'
  },
  {
    id: 'ms14',
    oppId: 'op08',
    name: '方案提交',
    owner: '渠道部·孙浩',
    dueAt: '2026-09-25',
    status: 'done',
    doneAt: '2026-09-24'
  },
  { id: 'ms15', oppId: 'op08', name: '商务报价', owner: '渠道部·孙浩', dueAt: '2026-11-05', status: 'pending' },
  { id: 'ms16', oppId: 'op08', name: '合同签署', owner: '渠道部·孙浩', dueAt: '2026-11-30', status: 'pending' },
  {
    id: 'ms17',
    oppId: 'op09',
    name: '需求确认',
    owner: '生态部·周涛',
    dueAt: '2026-09-05',
    status: 'done',
    doneAt: '2026-09-03'
  },
  {
    id: 'ms18',
    oppId: 'op09',
    name: 'POC 验证',
    owner: '伙伴·天工智能',
    dueAt: '2026-10-30',
    status: 'done',
    doneAt: '2026-10-29'
  },
  { id: 'ms19', oppId: 'op09', name: '商务谈判', owner: '生态部·周涛', dueAt: '2026-11-28', status: 'pending' }
];

export const reviewSeed: WinReview[] = [
  {
    id: 'rv01',
    oppId: 'op10',
    result: 'won',
    amount: 150,
    reason: '联合交付能力获客户认可，伙伴渠道覆盖是关键',
    lessons: '尽早拉伙伴进需求确认，分成方案前置审批能缩短签约周期',
    reviewer: '渠道部·赵磊',
    createdAt: '2026-10-31'
  },
  {
    id: 'rv02',
    oppId: 'op11',
    result: 'won',
    amount: 120,
    reason: '交付周期比竞品短 3 周，客户愿意为确定性付溢价',
    lessons: '报价时把交付里程碑写进方案，避免只拼价格',
    reviewer: '渠道部·钱敏',
    createdAt: '2026-10-15'
  }
  // 20261114-chenweihua：op12 丢单缺复盘——巡检要点名，关闭商机必须带复盘的口径由此落地
];

export const certSeed: EcoCert[] = [
  {
    id: 'ct01',
    partnerId: 'p007',
    level: 'gold',
    status: 'active',
    validFrom: '2026-07-01',
    validTo: '2027-06-30',
    certifiedBy: '生态部·何琳'
  },
  {
    id: 'ct02',
    partnerId: 'p024',
    level: 'certified',
    status: 'active',
    validFrom: '2026-04-01',
    validTo: '2027-03-31',
    certifiedBy: '生态部·何琳'
  },
  {
    id: 'ct03',
    partnerId: 'p008',
    level: 'gold',
    status: 'active',
    validFrom: '2025-12-21',
    validTo: '2026-12-20',
    certifiedBy: '生态部·何琳'
  },
  {
    id: 'ct04',
    partnerId: 'p009',
    level: 'certified',
    status: 'expired',
    validFrom: '2025-10-01',
    validTo: '2026-09-30',
    certifiedBy: '生态部·何琳'
  },
  {
    id: 'ct05',
    partnerId: 'p005',
    level: 'strategic',
    status: 'active',
    validFrom: '2026-10-01',
    validTo: '2027-09-30',
    certifiedBy: '生态部·何琳'
  },
  {
    id: 'ct06',
    partnerId: 'p015',
    level: 'certified',
    status: 'active',
    validFrom: '2026-06-01',
    validTo: '2027-05-31',
    certifiedBy: '生态部·何琳'
  },
  {
    id: 'ct07',
    partnerId: 'p020',
    level: 'registered',
    status: 'active',
    validFrom: '2026-02-01',
    validTo: '2027-01-31',
    certifiedBy: '生态部·何琳'
  },
  {
    id: 'ct08',
    partnerId: 'p002',
    level: 'registered',
    status: 'active',
    validFrom: '2026-03-01',
    validTo: '2027-02-28',
    certifiedBy: '生态部·何琳'
  }
];

export const odb = reactive({
  opps: oppSeed.map(o => ({ ...o })),
  leads: leadSeed.map(l => ({ ...l })),
  solutions: solSeed.map(s => ({ ...s })),
  milestones: milestoneSeed.map(m => ({ ...m })),
  reviews: reviewSeed.map(r => ({ ...r })),
  certs: certSeed.map(c => ({ ...c }))
});

export function resetOpportunity(): void {
  odb.opps = oppSeed.map(o => ({ ...o }));
  odb.leads = leadSeed.map(l => ({ ...l }));
  odb.solutions = solSeed.map(s => ({ ...s }));
  odb.milestones = milestoneSeed.map(m => ({ ...m }));
  odb.reviews = reviewSeed.map(r => ({ ...r }));
  odb.certs = certSeed.map(c => ({ ...c }));
}

// ============================================================
// 派生口径（阈值与判定只在这里）
// ============================================================

let seq = 9000;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}${seq}`;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysSince(date: string): number {
  return Math.round((new Date(today()).getTime() - new Date(date).getTime()) / 86400000);
}

export { partnerName, PRODUCT_LINES, REGIONS };

export function oppOf(id: string): Opportunity | undefined {
  return odb.opps.find(o => o.id === id);
}

export function stageProbability(stage: OppStage): number {
  return STAGE_PROBABILITY[stage];
}

/** 加权期望金额：预计金额 × 阶段概率（关闭的商机不计入管道） */
export function weightedAmount(o: Opportunity): number {
  if (o.stage === 'won' || o.stage === 'lost') return 0;
  return Number((o.expectedAmount * STAGE_PROBABILITY[o.stage]).toFixed(1));
}

export function isActiveOpp(o: Opportunity): boolean {
  return o.stage !== 'won' && o.stage !== 'lost';
}

/** 漏斗：线索→已验证→方案中→商务中→赢单（丢单不入漏斗） */
export function funnelData(): { label: string; value: number }[] {
  const stages: OppStage[] = ['lead', 'qualified', 'proposal', 'negotiation', 'won'];
  return stages.map(s => ({ label: oppStageLabel[s], value: odb.opps.filter(o => o.stage === s).length }));
}

/** 赢单率：赢单 / (赢单 + 丢单)，没有关闭商机返回 null */
export function winRate(): number | null {
  const won = odb.opps.filter(o => o.stage === 'won').length;
  const lost = odb.opps.filter(o => o.stage === 'lost').length;
  return won + lost > 0 ? Number((won / (won + lost)).toFixed(4)) : null;
}

export function milestonesOf(oppId: string): Milestone[] {
  return odb.milestones.filter(m => m.oppId === oppId);
}

export function isMilestoneOverdue(m: Milestone): boolean {
  return m.status === 'pending' && daysSince(m.dueAt) > 0;
}

export function overdueMilestones(): Milestone[] {
  return odb.milestones.filter(isMilestoneOverdue);
}

/** 逾期天数（仅待完成且已过期才有值），展示用，判定仍以 isMilestoneOverdue 为准 */
export function overdueDaysOf(m: Milestone): number {
  return isMilestoneOverdue(m) ? daysSince(m.dueAt) : 0;
}

export function reviewOf(oppId: string): WinReview | undefined {
  return odb.reviews.find(r => r.oppId === oppId);
}

/** 赢单/丢单必须有复盘，缺失即异常 */
export function missingReviewOpps(): Opportunity[] {
  return odb.opps.filter(o => (o.stage === 'won' || o.stage === 'lost') && !reviewOf(o.id));
}

/** 方案分成校验（单一口径）：合计为 1、伙伴分成不超上限、金额为正 */
export function checkSolution(input: { ourShare: number; partnerShare: number; amount?: number }): string[] {
  const issues: string[] = [];
  const sum = Number((input.ourShare + input.partnerShare).toFixed(4));
  if (sum !== 1) issues.push(`双方分成合计必须为 100%（当前 ${(sum * 100).toFixed(0)}%）`);
  if (input.partnerShare > SHARE_CAP)
    issues.push(`伙伴分成 ${(input.partnerShare * 100).toFixed(0)}% 超过上限 ${SHARE_CAP * 100}%`);
  if (input.ourShare < 0 || input.partnerShare < 0) issues.push('分成不能为负');
  if (input.amount !== undefined && input.amount <= 0) issues.push('方案金额必须大于 0');
  return issues;
}

export function solutionIssuesOf(s: JointSolution): string[] {
  return checkSolution({ ourShare: s.ourShare, partnerShare: s.partnerShare, amount: s.amount });
}

export function overCapSolutions(): JointSolution[] {
  return odb.solutions.filter(s => s.partnerShare > SHARE_CAP);
}

export function solutionsOf(oppId: string): JointSolution[] {
  return odb.solutions.filter(s => s.oppId === oppId);
}

export function openLeads(): Lead[] {
  return odb.leads.filter(l => l.status === 'new' || l.status === 'following');
}

export function daysToCertExpiry(c: EcoCert): number {
  return -daysSince(c.validTo);
}

export function isCertExpiringSoon(c: EcoCert): boolean {
  const d = daysToCertExpiry(c);
  return c.status === 'active' && d >= 0 && d <= CERT_EXPIRING_DAYS;
}

export function expiredCerts(): EcoCert[] {
  return odb.certs.filter(c => c.status === 'expired' || (c.status === 'active' && daysToCertExpiry(c) < 0));
}

export function opportunityMetrics(): {
  total: number;
  active: number;
  pipeline: number;
  winRate: number | null;
  pendingSolutions: number;
  overdueMilestones: number;
  openLeads: number;
  missingReviews: number;
  overCap: number;
  expiredCerts: number;
} {
  return {
    total: odb.opps.length,
    active: odb.opps.filter(isActiveOpp).length,
    pipeline: Number(odb.opps.reduce((t, o) => t + weightedAmount(o), 0).toFixed(1)),
    winRate: winRate(),
    pendingSolutions: odb.solutions.filter(s => s.status === 'reviewing').length,
    overdueMilestones: overdueMilestones().length,
    openLeads: openLeads().length,
    missingReviews: missingReviewOpps().length,
    overCap: overCapSolutions().length,
    expiredCerts: expiredCerts().length
  };
}

// ============================================================
// 动作（校验失败 pushToast 点名原因并返回 false，弹窗不关）
// ============================================================

export async function createOpportunity(input: {
  title: string;
  partnerId: string;
  customerName: string;
  region: string;
  line: string;
  expectedAmount: number;
  source: Opportunity['source'];
  owner: string;
  expectedCloseAt: string;
}): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const p = db.partners.find(x => x.id === input.partnerId);
  if (!p) {
    pushToast('warning', '请先选择伙伴');
    return false;
  }
  if (p.status !== 'qualified') {
    pushToast('warning', '只有「合格」状态的伙伴可以报备商机（当前主档状态不允许）');
    return false;
  }
  if (!input.title.trim() || !input.customerName.trim()) {
    pushToast('warning', '请填写商机名称与客户名称');
    return false;
  }
  if (!input.region || !input.line) {
    pushToast('warning', '请选择区域与产品线');
    return false;
  }
  if (input.expectedAmount <= 0) {
    pushToast('warning', '预计金额必须大于 0');
    return false;
  }
  if (!input.expectedCloseAt || input.expectedCloseAt <= today()) {
    pushToast('warning', '预计关闭日期必须晚于今天');
    return false;
  }
  odb.opps.unshift({
    id: nextId('op'),
    oppNo: `OPP-${today().slice(0, 4)}-${String(seq).slice(-4)}`,
    title: input.title.trim(),
    partnerId: input.partnerId,
    customerName: input.customerName.trim(),
    region: input.region,
    line: input.line,
    expectedAmount: input.expectedAmount,
    stage: 'lead',
    source: input.source,
    owner: input.owner || '渠道部·赵磊',
    createdAt: today(),
    expectedCloseAt: input.expectedCloseAt
  });
  pushToast('success', '商机已创建，进入线索阶段');
  return true;
}

/** 阶段推进：只能沿 线索→已验证→方案中→商务中 前进，赢单/丢单走关闭动作 */
export async function advanceOpp(id: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const o = oppOf(id);
  if (!o || !isActiveOpp(o)) {
    pushToast('warning', '已关闭的商机不能推进');
    return false;
  }
  const idx = STAGE_FLOW.indexOf(o.stage);
  if (idx < 0 || idx >= STAGE_FLOW.length - 1) {
    pushToast('warning', '商务中之后请走「赢单/丢单」关闭并填写复盘');
    return false;
  }
  o.stage = STAGE_FLOW[idx + 1];
  pushToast('success', `「${o.title}」推进到「${oppStageLabel[o.stage]}」`);
  return true;
}

/** 关闭商机：赢单/丢单必须带原因与经验教训，同步生成复盘 */
export async function closeOpp(input: {
  id: string;
  result: 'won' | 'lost';
  reason: string;
  lessons: string;
  reviewer: string;
}): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const o = oppOf(input.id);
  if (!o || !isActiveOpp(o)) {
    pushToast('warning', '只有进行中的商机可以关闭');
    return false;
  }
  if (!input.reason.trim()) {
    pushToast('warning', '请填写赢单/丢单原因，复盘要能追溯');
    return false;
  }
  if (!input.lessons.trim()) {
    pushToast('warning', '请填写经验教训，复盘不是走形式');
    return false;
  }
  if (!input.reviewer.trim()) {
    pushToast('warning', '请填写复盘人');
    return false;
  }
  o.stage = input.result;
  o.closeNote = input.reason.trim();
  odb.reviews.push({
    id: nextId('rv'),
    oppId: o.id,
    result: input.result,
    amount: o.expectedAmount,
    reason: input.reason.trim(),
    lessons: input.lessons.trim(),
    reviewer: input.reviewer.trim(),
    createdAt: today()
  });
  pushToast('success', `「${o.title}」已${input.result === 'won' ? '赢单' : '丢单'}，复盘已归档`);
  return true;
}

/** 复盘补录：仅针对已关闭且缺复盘的商机，补录不改变商机阶段 */
export async function backfillReview(input: {
  oppId: string;
  reason: string;
  lessons: string;
  reviewer: string;
}): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const o = oppOf(input.oppId);
  if (!o || isActiveOpp(o)) {
    pushToast('warning', '只有已关闭的商机可以补录复盘');
    return false;
  }
  if (reviewOf(o.id)) {
    pushToast('warning', '该商机已有复盘，无需补录');
    return false;
  }
  if (!input.reason.trim() || !input.lessons.trim() || !input.reviewer.trim()) {
    pushToast('warning', '补录复盘必须填写原因、经验教训与复盘人');
    return false;
  }
  odb.reviews.push({
    id: nextId('rv'),
    oppId: o.id,
    result: o.stage === 'won' ? 'won' : 'lost',
    amount: o.expectedAmount,
    reason: input.reason.trim(),
    lessons: input.lessons.trim(),
    reviewer: input.reviewer.trim(),
    createdAt: today()
  });
  pushToast('success', `「${o.title}」复盘已补录归档`);
  return true;
}

/** 线索转化：生成商机并回写线索状态，一个线索只能转化一次 */
export async function convertLead(input: {
  leadId: string;
  partnerId: string;
  expectedAmount: number;
  expectedCloseAt: string;
}): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const l = odb.leads.find(x => x.id === input.leadId);
  if (!l || l.status === 'converted' || l.status === 'invalid') {
    pushToast('warning', '只有新建/跟进中的线索可以转化');
    return false;
  }
  const p = db.partners.find(x => x.id === input.partnerId);
  if (!p || p.status !== 'qualified') {
    pushToast('warning', '请选择「合格」状态的伙伴承接该线索');
    return false;
  }
  if (input.expectedAmount <= 0) {
    pushToast('warning', '预计金额必须大于 0');
    return false;
  }
  if (!input.expectedCloseAt || input.expectedCloseAt <= today()) {
    pushToast('warning', '预计关闭日期必须晚于今天');
    return false;
  }
  const oppId = nextId('op');
  odb.opps.unshift({
    id: oppId,
    oppNo: `OPP-${today().slice(0, 4)}-${String(seq).slice(-4)}`,
    title: `${l.company} ${l.intentLine}商机`,
    partnerId: input.partnerId,
    customerName: l.company,
    region: l.region,
    line: l.intentLine,
    expectedAmount: input.expectedAmount,
    stage: 'qualified',
    source: l.source === '市场活动' || l.source === '官网注册' ? '自拓' : l.source,
    owner: '渠道部·赵磊',
    createdAt: today(),
    expectedCloseAt: input.expectedCloseAt
  });
  l.status = 'converted';
  l.convertedOppId = oppId;
  pushToast('success', `线索「${l.company}」已转化为商机（已验证阶段）`);
  return true;
}

export async function createSolution(input: {
  title: string;
  oppId: string;
  ourShare: number;
  partnerShare: number;
  amount: number;
  submittedBy: string;
}): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const o = oppOf(input.oppId);
  if (!o) {
    pushToast('warning', '请先选择商机');
    return false;
  }
  if (!isActiveOpp(o)) {
    pushToast('warning', '已关闭的商机不能再建联合方案');
    return false;
  }
  if (!input.title.trim()) {
    pushToast('warning', '请填写方案名称');
    return false;
  }
  const issues = checkSolution({ ourShare: input.ourShare, partnerShare: input.partnerShare, amount: input.amount });
  if (issues.length) {
    pushToast('warning', `方案被拦截：${issues.join('；')}`);
    return false;
  }
  if (!input.submittedBy.trim()) {
    pushToast('warning', '请填写提交人');
    return false;
  }
  odb.solutions.unshift({
    id: nextId('sol'),
    solNo: `SOL-${today().slice(0, 4)}-${String(seq).slice(-4)}`,
    title: input.title.trim(),
    oppId: input.oppId,
    partnerId: o.partnerId,
    version: 1,
    status: 'reviewing',
    ourShare: input.ourShare,
    partnerShare: input.partnerShare,
    amount: input.amount,
    submittedBy: input.submittedBy.trim(),
    createdAt: today()
  });
  pushToast('success', '联合方案已提交审批，审批通过才生效');
  return true;
}

/** 草稿提交：提交前重跑分成校验，通过才进入待审批 */
export async function submitSolution(id: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const s = odb.solutions.find(x => x.id === id);
  if (!s || s.status !== 'draft') {
    pushToast('warning', '只有草稿状态的方案可以提交审批');
    return false;
  }
  const issues = solutionIssuesOf(s);
  if (issues.length) {
    pushToast('warning', `提交被拦截：${issues.join('；')}`);
    return false;
  }
  s.status = 'reviewing';
  pushToast('success', `方案「${s.title}」已提交审批`);
  return true;
}

/** 方案审批：复核人不得与提交人相同，通过才置为生效 */
export async function reviewSolution(input: {
  id: string;
  approve: boolean;
  reviewer: string;
  note: string;
}): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const s = odb.solutions.find(x => x.id === input.id);
  if (!s || s.status !== 'reviewing') {
    pushToast('warning', '只有待审批的方案可以审批');
    return false;
  }
  if (!input.reviewer.trim()) {
    pushToast('warning', '请填写复核人');
    return false;
  }
  if (input.reviewer.trim() === s.submittedBy) {
    pushToast('warning', '复核人不得与提交人相同，防止自批自审');
    return false;
  }
  if (!input.note.trim()) {
    pushToast('warning', '请填写审批意见');
    return false;
  }
  if (input.approve) {
    const issues = checkSolution({ ourShare: s.ourShare, partnerShare: s.partnerShare, amount: s.amount });
    if (issues.length) {
      pushToast('warning', `不能通过：${issues.join('；')}`);
      return false;
    }
  }
  s.status = input.approve ? 'approved' : 'rejected';
  s.reviewedBy = input.reviewer.trim();
  s.reviewNote = input.note.trim();
  pushToast('success', input.approve ? `方案「${s.title}」已生效` : `方案「${s.title}」已驳回`);
  return true;
}

export async function completeMilestone(id: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const m = odb.milestones.find(x => x.id === id);
  if (!m || m.status === 'done') {
    pushToast('warning', '该里程碑已完成或不存在');
    return false;
  }
  m.status = 'done';
  m.doneAt = today();
  pushToast('success', `里程碑「${m.name}」已完成`);
  return true;
}

/** 认证续期：新有效期必须晚于今天且晚于原有效期 */
export async function renewCert(id: string, newValidTo: string): Promise<boolean> {
  // 20261115-mavis：后台态写守卫（审计 F2）——专项接口未接后台前一律拦截
  if (blockSpecializedWrite()) return false;
  const c = odb.certs.find(x => x.id === id);
  if (!c) {
    pushToast('warning', '认证不存在');
    return false;
  }
  if (!newValidTo || newValidTo <= today()) {
    pushToast('warning', '新有效期必须晚于今天');
    return false;
  }
  if (newValidTo <= c.validTo) {
    pushToast('warning', '新有效期必须晚于原有效期，续期不是改期');
    return false;
  }
  c.validTo = newValidTo;
  c.status = 'active';
  pushToast('success', `「${partnerName(c.partnerId)}」认证已续期至 ${newValidTo}`);
  return true;
}
