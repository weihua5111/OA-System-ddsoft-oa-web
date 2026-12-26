/**
 * 20261225-chenweihua：FE-W27 实施细则领域库（领域 / 授权矩阵 / 检查表题库 / 一键生成草稿）演示内存库（reactive）。
 * 类型与种子数据内置；演示态新增 / 编辑 / 启停 / 试算审批链 / 生成 CSA 问卷与草稿等操作实时改写本内存库，
 * resetRulebookDemo() 复位。页面只经 api/rulebook-ext-api.ts 访问，不直接 import 本模块。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

// ---------------- 枚举与类型 ----------------

export type CheckMethod = 'INQUIRE' | 'OBSERVE' | 'INSPECT' | 'REPERFORM';
export type Level = 'HIGH' | 'MEDIUM' | 'LOW';

export interface RulebookGoal {
  id: string;
  code: string;
  title: string;
  description: string;
}

export interface RulebookRisk {
  id: string;
  code: string;
  name: string;
  description: string;
  level: Level;
}

export interface RulebookProcess {
  id: string;
  code: string;
  name: string;
  description: string;
  owner: string;
}

export interface RulebookControl {
  id: string;
  code: string;
  name: string;
  description: string;
  riskRef: string;
  frequency: string;
}

export interface RulebookDomain {
  id: string;
  code: string;
  name: string;
  ownerDept: string;
  ownerName: string;
  version: string;
  updatedAt: string;
  status: 'ENABLE' | 'DISABLE';
  itemCount: number;
  controlCount: number;
  riskCount: number;
  authCount: number;
  checklistCount: number;
  goals: RulebookGoal[];
  risks: RulebookRisk[];
  processes: RulebookProcess[];
  controls: RulebookControl[];
}

export interface AuthMatrixRow {
  id: string;
  code: string;
  name: string;
  domainId: string;
  domainName: string;
  amountMin: number;
  amountMax: number;
  initiatorRole: string;
  approverChain: string[];
  finalApprover: string;
  filingReq: string;
}

export interface ChecklistItem {
  id: string;
  code: string;
  domainId: string;
  domainName: string;
  description: string;
  method: CheckMethod;
  sampleAdvice: string;
  controlRef: string;
  difficulty: Level;
  importance: Level;
  status: 'ENABLE' | 'DISABLE';
}

export interface CsaQuestionnaire {
  id: string;
  code: string;
  name: string;
  questionIds: string[];
  createdAt: string;
}

export interface GeneratedDraft {
  id: string;
  code: string;
  type: string;
  title: string;
  status: string;
  createdAt: string;
}

export interface DomainQuery {
  keyword?: string;
  status?: 'ENABLE' | 'DISABLE';
  pageNum?: number;
  pageSize?: number;
}

export interface AuthQuery {
  domainId?: string;
  keyword?: string;
}

export interface ChecklistQuery {
  domainId?: string;
  method?: CheckMethod;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

// ---------------- 种子 ----------------

const today = dayjs().format('YYYY-MM-DD');

const rb01Goals: RulebookGoal[] = [
  {
    id: 'RB01-G1',
    code: 'RB01-G1',
    title: '采购付款真实、完整、及时',
    description: '确保采购交易真实发生、计价准确，付款记录完整并在正确会计期间入账。'
  },
  {
    id: 'RB01-G2',
    code: 'RB01-G2',
    title: '供应商准入与价格公允',
    description: '供应商资质合规、竞争充分，采购价格公允，不存在利益输送与关联交易未披露情形。'
  },
  {
    id: 'RB01-G3',
    code: 'RB01-G3',
    title: '采购职责分离与授权合规',
    description: '请购、审批、采购、验收、付款职责相互分离，审批层级与授权矩阵一致。'
  },
  {
    id: 'RB01-G4',
    code: 'RB01-G4',
    title: '合同与发票单据链条完整',
    description: '采购合同、订单、验收单、入库单与发票相互匹配，单据链条完整可追溯。'
  },
  {
    id: 'RB01-G5',
    code: 'RB01-G5',
    title: '应付账款记录准确',
    description: '应付账款余额真实完整，暂估入账与对账差异及时处理，不存在少计负债。'
  }
];

const rb01Risks: RulebookRisk[] = [
  {
    id: 'RB01-R1',
    code: 'RB01-R1',
    name: '虚假采购与资金支付风险',
    description: '虚构采购交易或供应商，套取公司资金，造成资金损失。',
    level: 'HIGH'
  },
  {
    id: 'RB01-R2',
    code: 'RB01-R2',
    name: '围标串标与利益输送风险',
    description: '供应商相互串通或与采购人员存在利益关系，导致采购价格失真、程序违规。',
    level: 'HIGH'
  },
  {
    id: 'RB01-R3',
    code: 'RB01-R3',
    name: '关联交易未披露风险',
    description: '供应商与员工或管理层存在关联关系未识别、未披露，违反关联交易管理要求。',
    level: 'MEDIUM'
  },
  {
    id: 'RB01-R4',
    code: 'RB01-R4',
    name: '付款审批越权风险',
    description: '付款事项超出授权层级审批，或审批链条缺失，导致违规付款。',
    level: 'MEDIUM'
  },
  {
    id: 'RB01-R5',
    code: 'RB01-R5',
    name: '应付账款漏记与暂估不当风险',
    description: '已收货未到票交易未及时暂估入账，或对账差异长期挂账，导致负债不完整。',
    level: 'MEDIUM'
  }
];

const rb01Processes: RulebookProcess[] = [
  {
    id: 'RB01-P1',
    code: 'RB01-P1',
    name: '请购与需求审批流程',
    description: '需求部门提出请购申请，按预算与事项类别分级审批，明确采购需求与预算来源。',
    owner: '需求部门 / 采购中心'
  },
  {
    id: 'RB01-P2',
    code: 'RB01-P2',
    name: '供应商选择与比价流程',
    description: '供应商准入评审、询比价或招投标，确定成交供应商与价格，留存比价记录。',
    owner: '采购中心'
  },
  {
    id: 'RB01-P3',
    code: 'RB01-P3',
    name: '合同签订与订单下达流程',
    description: '采购合同条款评审后签订，订单与合同一致，明确质量、交付、付款与违约责任。',
    owner: '采购中心 / 法务部'
  },
  {
    id: 'RB01-P4',
    code: 'RB01-P4',
    name: '验收与入库流程',
    description: '到货后按订单与合同验收数量、质量，入库单与验收单签字确认，不合格品退换处理。',
    owner: '仓储部 / 质量部'
  },
  {
    id: 'RB01-P5',
    code: 'RB01-P5',
    name: '发票核对与付款结算流程',
    description: '三单匹配核对发票、验收单与订单，按授权层级审批后办理付款与账务处理。',
    owner: '财务部'
  }
];

const rb01Controls: RulebookControl[] = [
  {
    id: 'RB01-C1',
    code: 'RB01-C1',
    name: '供应商准入资质审查控制',
    description: '新供应商准入前核查资质、信用、关联关系与涉诉信息，合格名录内供应商方可交易。',
    riskRef: 'RB01-R2 / RB01-R3',
    frequency: '准入时 + 年度复核'
  },
  {
    id: 'RB01-C2',
    code: 'RB01-C2',
    name: '询比价与报价异常比对控制',
    description: '重大采购保留不少于三家报价，对报价异常集中、偏离市场行情的情形进行复核说明。',
    riskRef: 'RB01-R2',
    frequency: '每笔采购'
  },
  {
    id: 'RB01-C3',
    code: 'RB01-C3',
    name: '采购与付款职责分离控制',
    description: '请购、采购、验收、付款岗位相互分离，同一人不得兼任不相容采购与付款职责。',
    riskRef: 'RB01-R4',
    frequency: '持续运行'
  },
  {
    id: 'RB01-C4',
    code: 'RB01-C4',
    name: '三单匹配付款审批控制',
    description: '付款前核对合同、订单、验收单与发票一致，按授权矩阵完成分级审批后付款。',
    riskRef: 'RB01-R1 / RB01-R4',
    frequency: '每笔付款'
  },
  {
    id: 'RB01-C5',
    code: 'RB01-C5',
    name: '应付账款对账与暂估核对控制',
    description: '定期与供应商对账，年末对已收货未到票交易暂估入账，跟踪处理对账差异。',
    riskRef: 'RB01-R5',
    frequency: '月度 / 年末'
  }
];

const seedDomains = (): RulebookDomain[] => [
  {
    id: 'RB-01',
    code: 'RB-01',
    name: '采购与付款',
    ownerDept: '采购中心 / 财务部',
    ownerName: '何伟',
    version: 'v3.2',
    updatedAt: '2026-12-18',
    status: 'ENABLE',
    itemCount: 48,
    controlCount: 18,
    riskCount: 12,
    authCount: 6,
    checklistCount: 14,
    goals: rb01Goals,
    risks: rb01Risks,
    processes: rb01Processes,
    controls: rb01Controls
  },
  {
    id: 'RB-02',
    code: 'RB-02',
    name: '销售与收款',
    ownerDept: '销售部 / 财务部',
    ownerName: '苏蕾',
    version: 'v2.8',
    updatedAt: '2026-12-15',
    status: 'ENABLE',
    itemCount: 42,
    controlCount: 15,
    riskCount: 10,
    authCount: 5,
    checklistCount: 12,
    goals: [],
    risks: [],
    processes: [],
    controls: []
  },
  {
    id: 'RB-03',
    code: 'RB-03',
    name: '资金管理',
    ownerDept: '财务部',
    ownerName: '黄静',
    version: 'v2.5',
    updatedAt: '2026-12-12',
    status: 'ENABLE',
    itemCount: 36,
    controlCount: 14,
    riskCount: 9,
    authCount: 6,
    checklistCount: 11,
    goals: [],
    risks: [],
    processes: [],
    controls: []
  },
  {
    id: 'RB-04',
    code: 'RB-04',
    name: '存货与成本',
    ownerDept: '仓储部 / 成本核算组',
    ownerName: '马俊',
    version: 'v2.3',
    updatedAt: '2026-12-10',
    status: 'ENABLE',
    itemCount: 30,
    controlCount: 12,
    riskCount: 8,
    authCount: 3,
    checklistCount: 10,
    goals: [],
    risks: [],
    processes: [],
    controls: []
  },
  {
    id: 'RB-05',
    code: 'RB-05',
    name: '固定资产',
    ownerDept: '行政与资产管理部',
    ownerName: '高翔',
    version: 'v2.1',
    updatedAt: '2026-12-08',
    status: 'ENABLE',
    itemCount: 28,
    controlCount: 11,
    riskCount: 7,
    authCount: 4,
    checklistCount: 9,
    goals: [],
    risks: [],
    processes: [],
    controls: []
  },
  {
    id: 'RB-06',
    code: 'RB-06',
    name: '工程项目',
    ownerDept: '工程管理部',
    ownerName: '罗斌',
    version: 'v1.9',
    updatedAt: '2026-12-05',
    status: 'ENABLE',
    itemCount: 26,
    controlCount: 10,
    riskCount: 8,
    authCount: 4,
    checklistCount: 8,
    goals: [],
    risks: [],
    processes: [],
    controls: []
  },
  {
    id: 'RB-07',
    code: 'RB-07',
    name: '人力资源与薪酬',
    ownerDept: '人力资源部',
    ownerName: '周倩',
    version: 'v2.2',
    updatedAt: '2026-12-02',
    status: 'ENABLE',
    itemCount: 32,
    controlCount: 12,
    riskCount: 8,
    authCount: 3,
    checklistCount: 10,
    goals: [],
    risks: [],
    processes: [],
    controls: []
  },
  {
    id: 'RB-08',
    code: 'RB-08',
    name: '财务报告与结账',
    ownerDept: '财务部',
    ownerName: '黄静',
    version: 'v2.6',
    updatedAt: '2026-11-28',
    status: 'ENABLE',
    itemCount: 34,
    controlCount: 13,
    riskCount: 9,
    authCount: 2,
    checklistCount: 10,
    goals: [],
    risks: [],
    processes: [],
    controls: []
  },
  {
    id: 'RB-09',
    code: 'RB-09',
    name: '税务管理',
    ownerDept: '财务部 / 税务组',
    ownerName: '林岚',
    version: 'v1.8',
    updatedAt: '2026-11-25',
    status: 'ENABLE',
    itemCount: 24,
    controlCount: 9,
    riskCount: 7,
    authCount: 2,
    checklistCount: 8,
    goals: [],
    risks: [],
    processes: [],
    controls: []
  },
  {
    id: 'RB-10',
    code: 'RB-10',
    name: '关联交易',
    ownerDept: '财务部 / 法务部',
    ownerName: '吴迪',
    version: 'v1.6',
    updatedAt: '2026-11-20',
    status: 'ENABLE',
    itemCount: 20,
    controlCount: 8,
    riskCount: 6,
    authCount: 3,
    checklistCount: 7,
    goals: [],
    risks: [],
    processes: [],
    controls: []
  },
  {
    id: 'RB-11',
    code: 'RB-11',
    name: '信息系统与数据',
    ownerDept: '信息技术部',
    ownerName: '郑凯',
    version: 'v2.0',
    updatedAt: '2026-11-18',
    status: 'ENABLE',
    itemCount: 30,
    controlCount: 14,
    riskCount: 10,
    authCount: 3,
    checklistCount: 12,
    goals: [],
    risks: [],
    processes: [],
    controls: []
  },
  {
    id: 'RB-12',
    code: 'RB-12',
    name: '投资与并购',
    ownerDept: '战略投资部 / 法务部',
    ownerName: '吴迪',
    version: 'v1.4',
    updatedAt: '2026-11-15',
    status: 'DISABLE',
    itemCount: 18,
    controlCount: 7,
    riskCount: 6,
    authCount: 3,
    checklistCount: 6,
    goals: [],
    risks: [],
    processes: [],
    controls: []
  }
];

const seedAuths = (): AuthMatrixRow[] => [
  {
    id: 'AUTH-01',
    code: 'AUTH-01',
    name: '采购付款审批',
    domainId: 'RB-01',
    domainName: '采购与付款',
    amountMin: 0,
    amountMax: 50000,
    initiatorRole: '采购专员',
    approverChain: ['部门负责人', '财务复核'],
    finalApprover: '部门负责人',
    filingReq: '合同、订单、验收单、发票归档备查'
  },
  {
    id: 'AUTH-02',
    code: 'AUTH-02',
    name: '采购付款审批',
    domainId: 'RB-01',
    domainName: '采购与付款',
    amountMin: 50000,
    amountMax: 200000,
    initiatorRole: '采购专员',
    approverChain: ['部门负责人', '财务经理', '分管领导'],
    finalApprover: '分管领导',
    filingReq: '比价记录与合同归档备查'
  },
  {
    id: 'AUTH-03',
    code: 'AUTH-03',
    name: '采购付款审批',
    domainId: 'RB-01',
    domainName: '采购与付款',
    amountMin: 200000,
    amountMax: 1000000,
    initiatorRole: '采购经理',
    approverChain: ['部门负责人', '财务经理', '分管领导', '财务总监'],
    finalApprover: '财务总监',
    filingReq: '招投标 / 比价文件与合同归档备查'
  },
  {
    id: 'AUTH-04',
    code: 'AUTH-04',
    name: '采购付款审批',
    domainId: 'RB-01',
    domainName: '采购与付款',
    amountMin: 1000000,
    amountMax: 99999999,
    initiatorRole: '采购经理',
    approverChain: ['部门负责人', '财务经理', '分管领导', '财务总监', '总经理'],
    finalApprover: '总经理',
    filingReq: '决策纪要、招投标文件与合同归档备查'
  },
  {
    id: 'AUTH-05',
    code: 'AUTH-05',
    name: '合同签署授权',
    domainId: 'RB-02',
    domainName: '销售与收款',
    amountMin: 0,
    amountMax: 300000,
    initiatorRole: '销售经理',
    approverChain: ['销售部门负责人', '法务复核'],
    finalApprover: '销售部门负责人',
    filingReq: '合同与客户信用资料归档'
  },
  {
    id: 'AUTH-06',
    code: 'AUTH-06',
    name: '费用报销审批',
    domainId: 'RB-07',
    domainName: '人力资源与薪酬',
    amountMin: 0,
    amountMax: 10000,
    initiatorRole: '经办人',
    approverChain: ['部门负责人', '财务复核'],
    finalApprover: '部门负责人',
    filingReq: '发票与费用明细归档'
  },
  {
    id: 'AUTH-07',
    code: 'AUTH-07',
    name: '费用报销审批',
    domainId: 'RB-07',
    domainName: '人力资源与薪酬',
    amountMin: 10000,
    amountMax: 50000,
    initiatorRole: '经办人',
    approverChain: ['部门负责人', '财务经理', '分管领导'],
    finalApprover: '分管领导',
    filingReq: '发票、费用说明与审批记录归档'
  },
  {
    id: 'AUTH-08',
    code: 'AUTH-08',
    name: '资金调拨审批',
    domainId: 'RB-03',
    domainName: '资金管理',
    amountMin: 0,
    amountMax: 500000,
    initiatorRole: '资金会计',
    approverChain: ['财务经理', '财务总监'],
    finalApprover: '财务总监',
    filingReq: '调拨申请与审批记录归档'
  },
  {
    id: 'AUTH-09',
    code: 'AUTH-09',
    name: '资金调拨审批',
    domainId: 'RB-03',
    domainName: '资金管理',
    amountMin: 500000,
    amountMax: 99999999,
    initiatorRole: '资金会计',
    approverChain: ['财务经理', '财务总监', '总经理'],
    finalApprover: '总经理',
    filingReq: '调拨方案、决策纪要归档'
  },
  {
    id: 'AUTH-10',
    code: 'AUTH-10',
    name: '投资事项审批',
    domainId: 'RB-12',
    domainName: '投资与并购',
    amountMin: 0,
    amountMax: 5000000,
    initiatorRole: '投资经理',
    approverChain: ['部门负责人', '财务总监', '分管领导'],
    finalApprover: '分管领导',
    filingReq: '尽调报告与投资建议书归档'
  },
  {
    id: 'AUTH-11',
    code: 'AUTH-11',
    name: '资产处置审批',
    domainId: 'RB-05',
    domainName: '固定资产',
    amountMin: 0,
    amountMax: 20000,
    initiatorRole: '资产管理员',
    approverChain: ['部门负责人', '财务复核'],
    finalApprover: '部门负责人',
    filingReq: '资产卡片与处置审批单归档'
  },
  {
    id: 'AUTH-12',
    code: 'AUTH-12',
    name: '资产处置审批',
    domainId: 'RB-05',
    domainName: '固定资产',
    amountMin: 20000,
    amountMax: 99999999,
    initiatorRole: '资产管理员',
    approverChain: ['部门负责人', '财务经理', '分管领导'],
    finalApprover: '分管领导',
    filingReq: '资产评估报告与处置审批单归档'
  }
];

const seedChecklists = (): ChecklistItem[] => [
  {
    id: 'CHK-01',
    code: 'CHK-01',
    domainId: 'RB-01',
    domainName: '采购与付款',
    description: '抽查采购合同与订单，核对请购、审批、采购、验收、付款职责是否相互分离。',
    method: 'INSPECT',
    sampleAdvice: '按金额分层抽取 20 笔采购交易，含大额采购 8 笔。',
    controlRef: 'RB01-C3',
    difficulty: 'MEDIUM',
    importance: 'HIGH',
    status: 'ENABLE'
  },
  {
    id: 'CHK-02',
    code: 'CHK-02',
    domainId: 'RB-01',
    domainName: '采购与付款',
    description: '检查新供应商准入档案，核查资质、信用、关联关系与涉诉信息记录是否完整。',
    method: 'INSPECT',
    sampleAdvice: '抽取本年度新增供应商全部档案，存量供应商复核不少于 10 家。',
    controlRef: 'RB01-C1',
    difficulty: 'MEDIUM',
    importance: 'HIGH',
    status: 'ENABLE'
  },
  {
    id: 'CHK-03',
    code: 'CHK-03',
    domainId: 'RB-01',
    domainName: '采购与付款',
    description: '重新执行三单匹配核对，检查付款前合同、订单、验收单与发票是否一致。',
    method: 'REPERFORM',
    sampleAdvice: '抽取 15 笔付款记录重新匹配，重点核对大额付款与临期付款。',
    controlRef: 'RB01-C4',
    difficulty: 'HIGH',
    importance: 'HIGH',
    status: 'ENABLE'
  },
  {
    id: 'CHK-04',
    code: 'CHK-04',
    domainId: 'RB-01',
    domainName: '采购与付款',
    description: '访谈采购与财务人员，了解询比价流程执行情况及报价异常情形的复核处理。',
    method: 'INQUIRE',
    sampleAdvice: '访谈采购专员、采购经理与财务复核岗各 1 名。',
    controlRef: 'RB01-C2',
    difficulty: 'LOW',
    importance: 'MEDIUM',
    status: 'ENABLE'
  },
  {
    id: 'CHK-05',
    code: 'CHK-05',
    domainId: 'RB-01',
    domainName: '采购与付款',
    description: '观察到货验收现场，核对验收数量、质量与订单、合同是否一致并签字确认。',
    method: 'OBSERVE',
    sampleAdvice: '现场观察 2 次验收过程，抽查验收单签字记录。',
    controlRef: 'RB01-C5',
    difficulty: 'LOW',
    importance: 'MEDIUM',
    status: 'ENABLE'
  },
  {
    id: 'CHK-06',
    code: 'CHK-06',
    domainId: 'RB-02',
    domainName: '销售与收款',
    description: '检查销售合同与客户信用审批记录，核对信用额度与回款账期是否经过审批。',
    method: 'INSPECT',
    sampleAdvice: '抽取 20 份销售合同，含赊销客户全部档案。',
    controlRef: 'CTL-SAL-02',
    difficulty: 'MEDIUM',
    importance: 'HIGH',
    status: 'ENABLE'
  },
  {
    id: 'CHK-07',
    code: 'CHK-07',
    domainId: 'RB-03',
    domainName: '资金管理',
    description: '重新执行银行存款余额调节表编制，核对未达账项是否真实完整并及时处理。',
    method: 'REPERFORM',
    sampleAdvice: '选取 3 个主要账户重新编制余额调节表。',
    controlRef: 'CTL-FUND-03',
    difficulty: 'HIGH',
    importance: 'HIGH',
    status: 'ENABLE'
  },
  {
    id: 'CHK-08',
    code: 'CHK-08',
    domainId: 'RB-04',
    domainName: '存货与成本',
    description: '观察存货盘点过程，检查账实差异处理与盘点记录留痕情况。',
    method: 'OBSERVE',
    sampleAdvice: '参与一次月度盘点，抽取高价值存货抽盘。',
    controlRef: 'CTL-INV-04',
    difficulty: 'MEDIUM',
    importance: 'MEDIUM',
    status: 'ENABLE'
  },
  {
    id: 'CHK-09',
    code: 'CHK-09',
    domainId: 'RB-05',
    domainName: '固定资产',
    description: '检查固定资产报废处置审批单，核对处置是否按授权矩阵分级审批并留存记录。',
    method: 'INSPECT',
    sampleAdvice: '抽取本年度全部资产处置记录，逐项核对审批层级。',
    controlRef: 'CTL-FA-05',
    difficulty: 'MEDIUM',
    importance: 'HIGH',
    status: 'ENABLE'
  },
  {
    id: 'CHK-10',
    code: 'CHK-10',
    domainId: 'RB-07',
    domainName: '人力资源与薪酬',
    description: '访谈薪酬核算人员，了解考勤、绩效与薪酬数据核对流程及薪酬发放审批情况。',
    method: 'INQUIRE',
    sampleAdvice: '访谈薪酬核算岗与人力资源负责人各 1 名。',
    controlRef: 'CTL-HR-03',
    difficulty: 'LOW',
    importance: 'MEDIUM',
    status: 'ENABLE'
  },
  {
    id: 'CHK-11',
    code: 'CHK-11',
    domainId: 'RB-08',
    domainName: '财务报告与结账',
    description: '检查结账检查清单与调整分录，核对期末结账步骤是否完整、调整事项是否经复核。',
    method: 'INSPECT',
    sampleAdvice: '选取最近两个会计期间结账记录复核。',
    controlRef: 'CTL-RPT-02',
    difficulty: 'MEDIUM',
    importance: 'HIGH',
    status: 'ENABLE'
  },
  {
    id: 'CHK-12',
    code: 'CHK-12',
    domainId: 'RB-09',
    domainName: '税务管理',
    description: '重新执行纳税申报表与账面收入、税金核对，检查申报数据一致性与及时性。',
    method: 'REPERFORM',
    sampleAdvice: '抽取 3 个主要税种申报记录重新核对。',
    controlRef: 'CTL-TAX-04',
    difficulty: 'HIGH',
    importance: 'MEDIUM',
    status: 'DISABLE'
  },
  {
    id: 'CHK-13',
    code: 'CHK-13',
    domainId: 'RB-11',
    domainName: '信息系统与数据',
    description: '访谈系统管理员，了解离职人员账号回收与权限审批流程执行情况。',
    method: 'INQUIRE',
    sampleAdvice: '访谈系统管理员与人力资源对接岗各 1 名。',
    controlRef: 'CTL-IT-06',
    difficulty: 'LOW',
    importance: 'MEDIUM',
    status: 'ENABLE'
  },
  {
    id: 'CHK-14',
    code: 'CHK-14',
    domainId: 'RB-10',
    domainName: '关联交易',
    description: '检查关联方清单与关联交易披露记录，核对关联交易定价与审批留痕。',
    method: 'INSPECT',
    sampleAdvice: '抽取本年度全部关联方交易记录复核。',
    controlRef: 'CTL-REL-03',
    difficulty: 'MEDIUM',
    importance: 'HIGH',
    status: 'ENABLE'
  }
];

// ---------------- 状态与复位 ----------------

export const rulebookState = reactive({
  domains: [] as RulebookDomain[],
  auths: [] as AuthMatrixRow[],
  checklists: [] as ChecklistItem[],
  questionnaires: [] as CsaQuestionnaire[],
  drafts: [] as GeneratedDraft[]
});

export function resetRulebookDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  rulebookState.domains = clone(seedDomains());
  rulebookState.auths = clone(seedAuths());
  rulebookState.checklists = clone(seedChecklists());
  rulebookState.questionnaires = [];
  rulebookState.drafts = [];
}

resetRulebookDemo();

// ---------------- 通用工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 20): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 20);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

let seq = 1000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

// ---------------- 领域库 ----------------

export function domainList(query: DomainQuery): PageData<RulebookDomain> {
  const text = kw(query.keyword);
  const scope = rulebookState.domains.filter(d => {
    if (query.status && d.status !== query.status) return false;
    if (text) {
      const hit = [d.code, d.name, d.ownerDept, d.ownerName].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function domainDetail(id: string): RulebookDomain {
  const d = rulebookState.domains.find(x => x.id === id || x.code === id);
  if (!d) throw new Error('AUD-RB-404 实施细则领域不存在');
  return {
    ...d,
    goals: [...d.goals],
    risks: [...d.risks],
    processes: [...d.processes],
    controls: [...d.controls]
  };
}

export interface DomainCmd {
  name: string;
  ownerDept: string;
  ownerName: string;
}

export function domainCreate(cmd: DomainCmd): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-RB-400 领域名称不能为空');
  const code = `RB-${String(rulebookState.domains.length + 1).padStart(2, '0')}`;
  if (rulebookState.domains.some(d => d.code === code)) throw new Error('AUD-RB-409 领域编号重复');
  const id = uid('RB');
  const domain: RulebookDomain = {
    id,
    code,
    name,
    ownerDept: cmd.ownerDept || '未指定部门',
    ownerName: cmd.ownerName || '未指定责任人',
    version: 'v1.0',
    updatedAt: today,
    status: 'ENABLE',
    itemCount: 0,
    controlCount: 0,
    riskCount: 0,
    authCount: 0,
    checklistCount: 0,
    goals: [],
    risks: [],
    processes: [],
    controls: []
  };
  rulebookState.domains.push(domain);
  return id;
}

// ---------------- 授权矩阵 ----------------

export function authList(query: AuthQuery): AuthMatrixRow[] {
  const text = kw(query.keyword);
  return rulebookState.auths.filter(a => {
    if (query.domainId && a.domainId !== query.domainId) return false;
    if (text) {
      const hit = [a.code, a.name, a.initiatorRole, a.finalApprover, a.domainName].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
}

export interface AuthViolation {
  code: string;
  name: string;
  message: string;
}

/** 金额区间校验：同一事项（同 domainId + name）区间不得重叠、须从 0 连续覆盖至上限。 */
export function authValidate(): AuthViolation[] {
  const violations: AuthViolation[] = [];
  const groups = new Map<string, AuthMatrixRow[]>();
  rulebookState.auths.forEach(a => {
    const key = `${a.domainId}::${a.name}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(a);
  });
  groups.forEach(rows => {
    const sorted = [...rows].sort((a, b) => a.amountMin - b.amountMin);
    sorted.forEach(r => {
      if (r.amountMin > r.amountMax) {
        violations.push({ code: r.code, name: r.name, message: '金额下限大于上限，区间非法。' });
      }
      if (r.amountMin < 0) {
        violations.push({ code: r.code, name: r.name, message: '金额下限不能为负。' });
      }
    });
    if (sorted.length > 1) {
      if (sorted[0].amountMin !== 0) {
        violations.push({
          code: sorted[0].code,
          name: sorted[0].name,
          message: '区间未从 0 起覆盖，存在低额事项授权缺口。'
        });
      }
      for (let i = 1; i < sorted.length; i += 1) {
        const prev = sorted[i - 1];
        const cur = sorted[i];
        if (cur.amountMin < prev.amountMax) {
          violations.push({
            code: cur.code,
            name: cur.name,
            message: `与上一区间（上限 ${prev.amountMax}）重叠，金额区间冲突。`
          });
        } else if (cur.amountMin > prev.amountMax) {
          violations.push({
            code: cur.code,
            name: cur.name,
            message: `与上一区间（上限 ${prev.amountMax}）之间存在缺口，未连续覆盖。`
          });
        }
      }
    }
  });
  return violations;
}

export interface AuthCmd {
  name: string;
  domainId: string;
  amountMin: number;
  amountMax: number;
  initiatorRole: string;
  approverChain: string[];
  finalApprover: string;
  filingReq: string;
}

function findAuth(id: string): AuthMatrixRow {
  const a = rulebookState.auths.find(x => x.id === id || x.code === id);
  if (!a) throw new Error('AUD-RB-404 授权事项不存在');
  return a;
}

export function authCreate(cmd: AuthCmd): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-RB-400 授权事项名称不能为空');
  const domain = rulebookState.domains.find(d => d.id === cmd.domainId || d.code === cmd.domainId);
  if (!domain) throw new Error('AUD-RB-404 所属领域不存在');
  const min = Number(cmd.amountMin) || 0;
  const max = Number(cmd.amountMax) || 0;
  if (min > max) throw new Error('AUD-RB-400 金额下限不能大于上限');
  if (!cmd.approverChain.length) throw new Error('AUD-RB-400 审批层级链不能为空');
  const id = uid('AUTH');
  const code = `AUTH-${String(rulebookState.auths.length + 1).padStart(2, '0')}`;
  const row: AuthMatrixRow = {
    id,
    code,
    name,
    domainId: domain.id,
    domainName: domain.name,
    amountMin: min,
    amountMax: max,
    initiatorRole: cmd.initiatorRole || '经办人',
    approverChain: [...cmd.approverChain],
    finalApprover: cmd.finalApprover || cmd.approverChain[cmd.approverChain.length - 1],
    filingReq: cmd.filingReq || ''
  };
  rulebookState.auths.push(row);
  return id;
}

export function authUpdate(id: string, cmd: AuthCmd): void {
  const row = findAuth(id);
  const min = Number(cmd.amountMin) || 0;
  const max = Number(cmd.amountMax) || 0;
  if (min > max) throw new Error('AUD-RB-400 金额下限不能大于上限');
  if (!cmd.approverChain.length) throw new Error('AUD-RB-400 审批层级链不能为空');
  const domain = rulebookState.domains.find(d => d.id === cmd.domainId || d.code === cmd.domainId);
  if (!domain) throw new Error('AUD-RB-404 所属领域不存在');
  row.name = (cmd.name || '').trim();
  row.domainId = domain.id;
  row.domainName = domain.name;
  row.amountMin = min;
  row.amountMax = max;
  row.initiatorRole = cmd.initiatorRole || row.initiatorRole;
  row.approverChain = [...cmd.approverChain];
  row.finalApprover = cmd.finalApprover || row.finalApprover;
  row.filingReq = cmd.filingReq || '';
}

export interface AuthTrialResult {
  row: AuthMatrixRow;
  chain: string[];
}

export function authTrial(keyword: string, amount: number): AuthTrialResult {
  const text = kw(keyword);
  const amt = Number(amount);
  if (!text) throw new Error('AUD-RB-400 请输入事项名称或编号');
  if (!Number.isFinite(amt) || amt < 0) throw new Error('AUD-RB-400 请输入有效金额');
  const row = rulebookState.auths.find(
    a =>
      (kw(a.name).includes(text) || kw(a.code).includes(text) || kw(a.domainName).includes(text)) &&
      amt >= a.amountMin &&
      amt <= a.amountMax
  );
  if (!row) throw new Error('AUD-RB-404 未匹配到覆盖该金额的授权事项，请检查事项名称与金额区间');
  return { row, chain: [...row.approverChain] };
}

// ---------------- 检查表题库 ----------------

export function checklistPage(query: ChecklistQuery): PageData<ChecklistItem> {
  const text = kw(query.keyword);
  const scope = rulebookState.checklists.filter(c => {
    if (query.domainId && c.domainId !== query.domainId) return false;
    if (query.method && c.method !== query.method) return false;
    if (text) {
      const hit = [c.code, c.description, c.controlRef, c.sampleAdvice].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export interface ChecklistCmd {
  domainId: string;
  description: string;
  method: CheckMethod;
  sampleAdvice: string;
  controlRef: string;
  difficulty: Level;
  importance: Level;
}

export function checklistCreate(cmd: ChecklistCmd): string {
  const description = (cmd.description || '').trim();
  if (!description) throw new Error('AUD-RB-400 检查项描述不能为空');
  const domain = rulebookState.domains.find(d => d.id === cmd.domainId || d.code === cmd.domainId);
  if (!domain) throw new Error('AUD-RB-404 所属领域不存在');
  const id = uid('CHK');
  const code = `CHK-${String(rulebookState.checklists.length + 1).padStart(2, '0')}`;
  const item: ChecklistItem = {
    id,
    code,
    domainId: domain.id,
    domainName: domain.name,
    description,
    method: cmd.method,
    sampleAdvice: cmd.sampleAdvice || '',
    controlRef: cmd.controlRef || '',
    difficulty: cmd.difficulty || 'MEDIUM',
    importance: cmd.importance || 'MEDIUM',
    status: 'ENABLE'
  };
  rulebookState.checklists.unshift(item);
  return id;
}

export function checklistUpdate(id: string, cmd: ChecklistCmd): void {
  const item = rulebookState.checklists.find(x => x.id === id || x.code === id);
  if (!item) throw new Error('AUD-RB-404 检查题目不存在');
  const description = (cmd.description || '').trim();
  if (!description) throw new Error('AUD-RB-400 检查项描述不能为空');
  const domain = rulebookState.domains.find(d => d.id === cmd.domainId || d.code === cmd.domainId);
  if (!domain) throw new Error('AUD-RB-404 所属领域不存在');
  item.domainId = domain.id;
  item.domainName = domain.name;
  item.description = description;
  item.method = cmd.method;
  item.sampleAdvice = cmd.sampleAdvice || '';
  item.controlRef = cmd.controlRef || '';
  item.difficulty = cmd.difficulty;
  item.importance = cmd.importance;
}

export function checklistToggle(id: string): void {
  const item = rulebookState.checklists.find(x => x.id === id || x.code === id);
  if (!item) throw new Error('AUD-RB-404 检查题目不存在');
  item.status = item.status === 'ENABLE' ? 'DISABLE' : 'ENABLE';
}

export function generateQuestionnaire(name: string, questionIds: string[]): CsaQuestionnaire {
  const title = (name || '').trim();
  if (!title) throw new Error('AUD-RB-400 问卷名称不能为空');
  if (!questionIds.length) throw new Error('AUD-RB-400 请至少勾选一道题目');
  const code = `CSA-Q-${String(rulebookState.questionnaires.length + 1).padStart(2, '0')}`;
  const q: CsaQuestionnaire = {
    id: uid('CSA-Q'),
    code,
    name: title,
    questionIds: [...questionIds],
    createdAt: now()
  };
  rulebookState.questionnaires.unshift(q);
  return q;
}

export function questionnaireList(): CsaQuestionnaire[] {
  return [...rulebookState.questionnaires];
}

// ---------------- 一键生成草稿 ----------------

const DRAFT_TYPE_LABEL: Record<string, string> = {
  RISK: '风险草稿',
  CONTROL: '控制草稿',
  SOD: 'SoD 规则',
  CSA: 'CSA 问卷',
  TEST: '测试程序'
};

export function draftGenerate(domainId: string, type: string): GeneratedDraft {
  const domain = rulebookState.domains.find(d => d.id === domainId || d.code === domainId);
  if (!domain) throw new Error('AUD-RB-404 所属领域不存在');
  const code = `DRF-${String(rulebookState.drafts.length + 1).padStart(3, '0')}`;
  const draft: GeneratedDraft = {
    id: uid('DRF'),
    code,
    type,
    title: `${domain.name} · ${DRAFT_TYPE_LABEL[type] || '生成条目'}（草稿）`,
    status: '已生成待复核',
    createdAt: now()
  };
  rulebookState.drafts.unshift(draft);
  return draft;
}

export function draftList(domainId?: string): GeneratedDraft[] {
  if (!domainId) return [...rulebookState.drafts];
  return rulebookState.drafts.filter(d =>
    d.title.includes(rulebookState.domains.find(x => x.id === domainId)?.name || '')
  );
}
