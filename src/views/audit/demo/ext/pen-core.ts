/**
 * 20261225-chenweihua：W20 穿透式监督 · 核心域演示内存库（组织 / 指标 / 模型 / 层级，reactive 模块级单例）。
 * 演示态新增 / 运行 / 启停实时改写本内存库，resetPenCoreDemo() 复位；返回形状与分页契约一致。
 * 口径对齐超大型中央企业：集团本部 → 板块 → 二级单位 → 三级单位 / 项目部多层穿透，金额单位万元。
 */
import { reactive } from 'vue';
import type { PageData } from '../../types';

// ---------------- 类型定义 ----------------

export type OrgLevel = '集团' | '板块' | '子公司' | '项目部';

export type TraceStatus = 'PENDING' | 'CHECKING' | 'RECTIFIED' | 'CLOSED';

export interface PenOrgNode {
  id: string;
  code: string;
  name: string;
  level: OrgLevel;
  parentId: string;
  ownerName: string;
  riskCount: number;
  issueCount: number;
  rectifyRate: number;
  lastAuditAt: string;
  scope: string;
  summary: string;
}

export interface PenOrgTrace {
  id: string;
  orgId: string;
  topic: string;
  category: string;
  amountWan: number;
  status: TraceStatus;
  ownerName: string;
  at: string;
  summary: string;
}

export type MetricCategory = 'FINANCE' | 'OPERATION' | 'COMPLIANCE' | 'INVEST' | 'PROCUREMENT';

export interface PenMetricUnit {
  orgName: string;
  actual: number;
  abnormal: boolean;
}

export interface PenMetric {
  id: string;
  code: string;
  name: string;
  category: MetricCategory;
  caliber: string;
  targetValue: number;
  unit: string;
  ownerName: string;
  updatedAt: string;
  units: PenMetricUnit[];
}

export type ClueLevel = 'HIGH' | 'MID' | 'LOW';

export interface PenClue {
  id: string;
  metricId: string;
  orgName: string;
  actual: number;
  threshold: number;
  level: ClueLevel;
  status: TraceStatus;
  at: string;
  summary: string;
}

export type PenModelStatus = 'RUNNING' | 'PAUSED' | 'DISABLED';

export interface PenModelHit {
  id: string;
  orgName: string;
  amountWan: number;
  rule: string;
  status: TraceStatus;
  at: string;
}

export interface PenModel {
  id: string;
  code: string;
  name: string;
  coverageLevels: string[];
  ruleCount: number;
  hitCount: number;
  status: PenModelStatus;
  ownerName: string;
  description: string;
  updatedAt: string;
  hits: PenModelHit[];
}

export interface PenHierLevel {
  level: string;
  scope: string;
  ownerName: string;
  unitCount: number;
  coveredCount: number;
  issueCount: number;
}

export interface PenHeatCell {
  row: string;
  col: string;
  value: number;
  level: number;
}

// ---------------- 枚举映射（页面直接复用，避免英文枚举直出） ----------------

export const ORG_LEVEL_MAP: Record<OrgLevel, string> = {
  集团: '集团',
  板块: '板块',
  子公司: '二级单位',
  项目部: '项目部'
};

export const TRACE_STATUS_MAP: Record<TraceStatus, string> = {
  PENDING: '待核查',
  CHECKING: '核查中',
  RECTIFIED: '已整改',
  CLOSED: '已销号'
};

export const METRIC_CATEGORY_MAP: Record<MetricCategory, string> = {
  FINANCE: '财务',
  OPERATION: '运营',
  COMPLIANCE: '合规',
  INVEST: '投资',
  PROCUREMENT: '采购'
};

export const CLUE_LEVEL_MAP: Record<ClueLevel, string> = {
  HIGH: '高',
  MID: '中',
  LOW: '低'
};

export const MODEL_STATUS_MAP: Record<PenModelStatus, string> = {
  RUNNING: '运行中',
  PAUSED: '已暂停',
  DISABLED: '未启用'
};

export const HEAT_DOMAINS = [
  '资金活动',
  '采购管理',
  '投资并购',
  '担保抵押',
  '工程分包',
  '资产管理',
  '合同履约',
  '信息系统'
];

// ---------------- 演示种子 ----------------

const ORG_SEED: PenOrgNode[] = [
  {
    id: 'PEN-ORG-01',
    code: 'ORG-GROUP',
    name: '中能建设集团有限公司',
    level: '集团',
    parentId: '0',
    ownerName: '陈国栋',
    riskCount: 18,
    issueCount: 12,
    rectifyRate: 83,
    lastAuditAt: '2026-11-18',
    scope: '全集团四级穿透',
    summary: '集团本部统筹资金、投资、担保与采购六条穿透线，对各板块及二级单位开展年度穿透监督。'
  },
  {
    id: 'PEN-ORG-02',
    code: 'ORG-EAST',
    name: '华东工程板块',
    level: '板块',
    parentId: 'PEN-ORG-01',
    ownerName: '林晓芸',
    riskCount: 11,
    issueCount: 7,
    rectifyRate: 86,
    lastAuditAt: '2026-10-26',
    scope: '板块及下属二级单位',
    summary: '覆盖华东区域房建、市政与轨道交通业务，重点穿透大额分包与材料采购集中度。'
  },
  {
    id: 'PEN-ORG-03',
    code: 'ORG-SOUTHWEST',
    name: '西南工程板块',
    level: '板块',
    parentId: 'PEN-ORG-01',
    ownerName: '赵启铭',
    riskCount: 9,
    issueCount: 6,
    rectifyRate: 75,
    lastAuditAt: '2026-10-12',
    scope: '板块及下属二级单位',
    summary: '覆盖西南区域水利水电、矿山工程与设备安装业务，重点穿透项目资金收付与对外担保。'
  },
  {
    id: 'PEN-ORG-04',
    code: 'ORG-OVERSEAS',
    name: '海外事业板块',
    level: '板块',
    parentId: 'PEN-ORG-01',
    ownerName: '孙鸿渐',
    riskCount: 8,
    issueCount: 5,
    rectifyRate: 60,
    lastAuditAt: '2026-09-30',
    scope: '境外项目部及区域公司',
    summary: '覆盖中东、东南亚房建与园区项目，重点穿透跨境资金、关联交易与当地合规义务。'
  },
  {
    id: 'PEN-ORG-05',
    code: 'ORG-EAST-01',
    name: '华东分公司',
    level: '子公司',
    parentId: 'PEN-ORG-02',
    ownerName: '王海涛',
    riskCount: 6,
    issueCount: 4,
    rectifyRate: 75,
    lastAuditAt: '2026-11-02',
    scope: '分公司本部及在建项目',
    summary: '区域直营分公司，下辖房建与市政项目部，穿透检查分包商资质与合同履约情况。'
  },
  {
    id: 'PEN-ORG-06',
    code: 'ORG-EAST-02',
    name: '华东一工程公司',
    level: '子公司',
    parentId: 'PEN-ORG-02',
    ownerName: '周敏华',
    riskCount: 5,
    issueCount: 3,
    rectifyRate: 100,
    lastAuditAt: '2026-10-20',
    scope: '工程公司本部及项目部',
    summary: '专业化工程公司，承担轨道交通车站与区间施工，穿透检查设备租赁与劳务结算。'
  },
  {
    id: 'PEN-ORG-07',
    code: 'ORG-SW-01',
    name: '西南工程公司',
    level: '子公司',
    parentId: 'PEN-ORG-03',
    ownerName: '黄志强',
    riskCount: 7,
    issueCount: 5,
    rectifyRate: 60,
    lastAuditAt: '2026-09-28',
    scope: '公司本部及水利项目',
    summary: '水利水电施工主体，穿透检查前期费用、预付款与项目保函管理。'
  },
  {
    id: 'PEN-ORG-08',
    code: 'ORG-SW-02',
    name: '西南设备安装公司',
    level: '子公司',
    parentId: 'PEN-ORG-03',
    ownerName: '罗建平',
    riskCount: 4,
    issueCount: 2,
    rectifyRate: 100,
    lastAuditAt: '2026-10-15',
    scope: '公司本部及安装项目部',
    summary: '机电设备安装专业化公司，穿透检查备品备件采购与分包结算合规性。'
  },
  {
    id: 'PEN-ORG-09',
    code: 'ORG-OS-01',
    name: '中东项目公司',
    level: '子公司',
    parentId: 'PEN-ORG-04',
    ownerName: '马文彪',
    riskCount: 5,
    issueCount: 3,
    rectifyRate: 67,
    lastAuditAt: '2026-09-20',
    scope: '境外房建项目群',
    summary: '中东区域房建项目群管理主体，穿透检查境外账户、保函与当地税务合规。'
  },
  {
    id: 'PEN-ORG-10',
    code: 'ORG-SC-01',
    name: '华南工程公司',
    level: '子公司',
    parentId: 'PEN-ORG-01',
    ownerName: '梁咏珊',
    riskCount: 4,
    issueCount: 2,
    rectifyRate: 50,
    lastAuditAt: '2026-08-25',
    scope: '公司本部及片区项目',
    summary: '华南区域直营工程公司，穿透检查材料集采与供应商关联关系。'
  },
  {
    id: 'PEN-ORG-11',
    code: 'ORG-PRJ-01',
    name: '某市轨道交通 3 号线项目部',
    level: '项目部',
    parentId: 'PEN-ORG-06',
    ownerName: '郑永康',
    riskCount: 3,
    issueCount: 2,
    rectifyRate: 50,
    lastAuditAt: '2026-11-08',
    scope: '项目全周期穿透',
    summary: '城市轨道交通在建项目，穿透检查大额材料采购、劳务班组结算与变更签证。'
  },
  {
    id: 'PEN-ORG-12',
    code: 'ORG-PRJ-02',
    name: '西部产业园 EPC 项目部',
    level: '项目部',
    parentId: 'PEN-ORG-07',
    ownerName: '唐国华',
    riskCount: 2,
    issueCount: 1,
    rectifyRate: 0,
    lastAuditAt: '2026-09-12',
    scope: 'EPC 总承包项目穿透',
    summary: '产业园区 EPC 总承包项目，穿透检查设计分包、设备采购与进度款支付。'
  }
];

const TRACE_SEED: PenOrgTrace[] = [
  {
    id: 'PEN-TR-01',
    orgId: 'PEN-ORG-01',
    topic: '大额资金支付穿透',
    category: '资金活动',
    amountWan: 12800,
    status: 'CHECKING',
    ownerName: '陈国栋',
    at: '2026-11-20',
    summary: '核查集团本部三季度单笔超 500 万元支付的收款方身份与最终用途。'
  },
  {
    id: 'PEN-TR-02',
    orgId: 'PEN-ORG-02',
    topic: '分包集中度穿透',
    category: '工程分包',
    amountWan: 3600,
    status: 'PENDING',
    ownerName: '林晓芸',
    at: '2026-11-15',
    summary: '核查华东板块前五大分包商合同金额占比及关联关系。'
  },
  {
    id: 'PEN-TR-03',
    orgId: 'PEN-ORG-03',
    topic: '对外担保穿透',
    category: '担保抵押',
    amountWan: 2100,
    status: 'RECTIFIED',
    ownerName: '赵启铭',
    at: '2026-10-28',
    summary: '核查板块对外担保被担保方资产负债率与代偿敞口，已补充反担保措施。'
  },
  {
    id: 'PEN-TR-04',
    orgId: 'PEN-ORG-04',
    topic: '跨境资金穿透',
    category: '资金活动',
    amountWan: 5400,
    status: 'CHECKING',
    ownerName: '孙鸿渐',
    at: '2026-11-06',
    summary: '核查境外项目资金调拨路径、结售汇安排与回款闭环。'
  },
  {
    id: 'PEN-TR-05',
    orgId: 'PEN-ORG-05',
    topic: '材料采购穿透',
    category: '采购管理',
    amountWan: 1850,
    status: 'RECTIFIED',
    ownerName: '王海涛',
    at: '2026-10-30',
    summary: '核查分公司钢材、水泥采购单价与区域集采价格偏离度，已纠偏两笔采购。'
  },
  {
    id: 'PEN-TR-06',
    orgId: 'PEN-ORG-06',
    topic: '设备租赁穿透',
    category: '资产管理',
    amountWan: 920,
    status: 'CLOSED',
    ownerName: '周敏华',
    at: '2026-10-18',
    summary: '核查盾构机等大型设备租赁计价与台班记录，线索已销号。'
  },
  {
    id: 'PEN-TR-07',
    orgId: 'PEN-ORG-07',
    topic: '预付款穿透',
    category: '资金活动',
    amountWan: 2760,
    status: 'PENDING',
    ownerName: '黄志强',
    at: '2026-11-10',
    summary: '核查水利项目预付款支付条件、到货验收与保函核销情况。'
  },
  {
    id: 'PEN-TR-08',
    orgId: 'PEN-ORG-08',
    topic: '备品备件采购穿透',
    category: '采购管理',
    amountWan: 480,
    status: 'CLOSED',
    ownerName: '罗建平',
    at: '2026-10-09',
    summary: '核查安装公司备件采购询价比价流程，未发现异常。'
  },
  {
    id: 'PEN-TR-09',
    orgId: 'PEN-ORG-09',
    topic: '境外合规穿透',
    category: '合规',
    amountWan: 1320,
    status: 'CHECKING',
    ownerName: '马文彪',
    at: '2026-11-12',
    summary: '核查中东项目当地税务、劳工与资质许可合规义务履行情况。'
  },
  {
    id: 'PEN-TR-10',
    orgId: 'PEN-ORG-10',
    topic: '供应商关联关系穿透',
    category: '采购管理',
    amountWan: 1580,
    status: 'PENDING',
    ownerName: '梁咏珊',
    at: '2026-10-22',
    summary: '核查华南工程公司供应商与内部人员持股关联关系。'
  },
  {
    id: 'PEN-TR-11',
    orgId: 'PEN-ORG-11',
    topic: '变更签证穿透',
    category: '合同履约',
    amountWan: 2140,
    status: 'RECTIFIED',
    ownerName: '郑永康',
    at: '2026-11-16',
    summary: '核查轨道交通项目变更签证依据、审批流程与造价影响，已补充履约资料。'
  },
  {
    id: 'PEN-TR-12',
    orgId: 'PEN-ORG-12',
    topic: 'EPC 设计分包穿透',
    category: '工程分包',
    amountWan: 1730,
    status: 'PENDING',
    ownerName: '唐国华',
    at: '2026-11-05',
    summary: '核查产业园 EPC 设计分包资质、成果交付与结算进度匹配性。'
  }
];

const METRIC_SEED: PenMetric[] = [
  {
    id: 'PEN-MET-01',
    code: 'PEN-KRI-01',
    name: '大额支付收款方集中度',
    category: 'FINANCE',
    caliber: '单笔超 500 万元支付收款方前五大金额占比',
    targetValue: 60,
    unit: '%',
    ownerName: '陈国栋',
    updatedAt: '2026-11-22',
    units: [
      { orgName: '集团本部', actual: 58, abnormal: false },
      { orgName: '华东工程板块', actual: 67, abnormal: true },
      { orgName: '西南工程板块', actual: 52, abnormal: false },
      { orgName: '海外事业板块', actual: 71, abnormal: true }
    ]
  },
  {
    id: 'PEN-MET-02',
    code: 'PEN-KRI-02',
    name: '分包合同金额占比',
    category: 'OPERATION',
    caliber: '前五大分包商合同金额占在建项目合同额比例',
    targetValue: 55,
    unit: '%',
    ownerName: '林晓芸',
    updatedAt: '2026-11-20',
    units: [
      { orgName: '华东分公司', actual: 49, abnormal: false },
      { orgName: '华东一工程公司', actual: 63, abnormal: true },
      { orgName: '西南工程公司', actual: 57, abnormal: true }
    ]
  },
  {
    id: 'PEN-MET-03',
    code: 'PEN-KRI-03',
    name: '对外担保代偿敞口率',
    category: 'FINANCE',
    caliber: '被担保方资产负债率超 70% 的担保余额占比',
    targetValue: 10,
    unit: '%',
    ownerName: '赵启铭',
    updatedAt: '2026-11-18',
    units: [
      { orgName: '西南工程公司', actual: 12, abnormal: true },
      { orgName: '西南设备安装公司', actual: 6, abnormal: false }
    ]
  },
  {
    id: 'PEN-MET-04',
    code: 'PEN-KRI-04',
    name: '材料采购价格偏离度',
    category: 'PROCUREMENT',
    caliber: '实际采购价与区域集采指导价偏离幅度绝对值均值',
    targetValue: 5,
    unit: '%',
    ownerName: '王海涛',
    updatedAt: '2026-11-15',
    units: [
      { orgName: '华东分公司', actual: 4.2, abnormal: false },
      { orgName: '华南工程公司', actual: 7.8, abnormal: true },
      { orgName: '华东一工程公司', actual: 3.5, abnormal: false }
    ]
  },
  {
    id: 'PEN-MET-05',
    code: 'PEN-KRI-05',
    name: '预付款核销及时率',
    category: 'FINANCE',
    caliber: '预付款到货验收后 30 日内完成核销比例',
    targetValue: 95,
    unit: '%',
    ownerName: '黄志强',
    updatedAt: '2026-11-12',
    units: [
      { orgName: '西南工程公司', actual: 88, abnormal: true },
      { orgName: '西南设备安装公司', actual: 96, abnormal: false }
    ]
  },
  {
    id: 'PEN-MET-06',
    code: 'PEN-KRI-06',
    name: '境外项目合规事项覆盖率',
    category: 'COMPLIANCE',
    caliber: '已识别并闭环的当地合规义务事项占比',
    targetValue: 90,
    unit: '%',
    ownerName: '孙鸿渐',
    updatedAt: '2026-11-10',
    units: [
      { orgName: '中东项目公司', actual: 76, abnormal: true },
      { orgName: '海外事业板块', actual: 84, abnormal: false }
    ]
  },
  {
    id: 'PEN-MET-07',
    code: 'PEN-KRI-07',
    name: '重大投资进度偏差率',
    category: 'INVEST',
    caliber: '重大股权投资实际进度与计划偏差幅度绝对值',
    targetValue: 12,
    unit: '%',
    ownerName: '陈国栋',
    updatedAt: '2026-11-08',
    units: [
      { orgName: '集团本部', actual: 9, abnormal: false },
      { orgName: '华南工程公司', actual: 15, abnormal: true }
    ]
  },
  {
    id: 'PEN-MET-08',
    code: 'PEN-KRI-08',
    name: '关联交易交易金额占比',
    category: 'COMPLIANCE',
    caliber: '与关联方发生交易金额占同类业务比例',
    targetValue: 8,
    unit: '%',
    ownerName: '梁咏珊',
    updatedAt: '2026-11-05',
    units: [
      { orgName: '华南工程公司', actual: 9.6, abnormal: true },
      { orgName: '华东分公司', actual: 5.2, abnormal: false }
    ]
  },
  {
    id: 'PEN-MET-09',
    code: 'PEN-KRI-09',
    name: '闲置设备占比',
    category: 'OPERATION',
    caliber: '超 90 天未使用设备原值占设备原值总额比例',
    targetValue: 15,
    unit: '%',
    ownerName: '周敏华',
    updatedAt: '2026-10-30',
    units: [
      { orgName: '华东一工程公司', actual: 11, abnormal: false },
      { orgName: '西南工程公司', actual: 18, abnormal: true }
    ]
  },
  {
    id: 'PEN-MET-10',
    code: 'PEN-KRI-10',
    name: '变更签证造价影响率',
    category: 'OPERATION',
    caliber: '累计变更签证金额占合同额比例',
    targetValue: 6,
    unit: '%',
    ownerName: '郑永康',
    updatedAt: '2026-10-26',
    units: [
      { orgName: '轨道交通 3 号线项目部', actual: 7.4, abnormal: true },
      { orgName: '西部产业园项目部', actual: 5.1, abnormal: false }
    ]
  }
];

const CLUE_SEED: PenClue[] = [
  {
    id: 'PEN-CL-01',
    metricId: 'PEN-MET-01',
    orgName: '华东工程板块',
    actual: 67,
    threshold: 60,
    level: 'HIGH',
    status: 'CHECKING',
    at: '2026-11-19',
    summary: '大额支付收款方集中度超阈值 7 个百分点，需核查是否存在拆分支付或归集收款。'
  },
  {
    id: 'PEN-CL-02',
    metricId: 'PEN-MET-01',
    orgName: '海外事业板块',
    actual: 71,
    threshold: 60,
    level: 'HIGH',
    status: 'PENDING',
    at: '2026-11-17',
    summary: '跨境收款方集中度偏高，需穿透境外账户与代理行资金链路。'
  },
  {
    id: 'PEN-CL-03',
    metricId: 'PEN-MET-02',
    orgName: '华东一工程公司',
    actual: 63,
    threshold: 55,
    level: 'MID',
    status: 'RECTIFIED',
    at: '2026-11-14',
    summary: '分包集中度超阈值，已补充分包招标与比价记录。'
  },
  {
    id: 'PEN-CL-04',
    metricId: 'PEN-MET-02',
    orgName: '西南工程公司',
    actual: 57,
    threshold: 55,
    level: 'LOW',
    status: 'PENDING',
    at: '2026-11-11',
    summary: '分包占比轻度超限，纳入下一轮穿透复核。'
  },
  {
    id: 'PEN-CL-05',
    metricId: 'PEN-MET-03',
    orgName: '西南工程公司',
    actual: 12,
    threshold: 10,
    level: 'MID',
    status: 'CHECKING',
    at: '2026-11-09',
    summary: '担保代偿敞口率超限，需跟踪被担保方经营与反担保落实情况。'
  },
  {
    id: 'PEN-CL-06',
    metricId: 'PEN-MET-04',
    orgName: '华南工程公司',
    actual: 7.8,
    threshold: 5,
    level: 'HIGH',
    status: 'PENDING',
    at: '2026-11-06',
    summary: '材料采购价格偏离度超阈值，需复核供应商报价与集采渠道。'
  },
  {
    id: 'PEN-CL-07',
    metricId: 'PEN-MET-05',
    orgName: '西南工程公司',
    actual: 88,
    threshold: 95,
    level: 'MID',
    status: 'RECTIFIED',
    at: '2026-11-02',
    summary: '预付款核销滞后，已梳理未核销清单并限期闭环。'
  },
  {
    id: 'PEN-CL-08',
    metricId: 'PEN-MET-06',
    orgName: '中东项目公司',
    actual: 76,
    threshold: 90,
    level: 'HIGH',
    status: 'CHECKING',
    at: '2026-10-29',
    summary: '境外合规事项覆盖率不足，需补充当地税务与劳工合规核查。'
  },
  {
    id: 'PEN-CL-09',
    metricId: 'PEN-MET-07',
    orgName: '华南工程公司',
    actual: 15,
    threshold: 12,
    level: 'MID',
    status: 'PENDING',
    at: '2026-10-25',
    summary: '投资进度偏差超阈值，需复核投后评价与里程碑履约。'
  },
  {
    id: 'PEN-CL-10',
    metricId: 'PEN-MET-10',
    orgName: '轨道交通 3 号线项目部',
    actual: 7.4,
    threshold: 6,
    level: 'MID',
    status: 'RECTIFIED',
    at: '2026-10-22',
    summary: '变更签证影响率超限，已补充签证依据与造价复核意见。'
  }
];

const MODEL_SEED: PenModel[] = [
  {
    id: 'PEN-MDL-01',
    code: 'PEN-MDL-01',
    name: '资金流向穿透模型',
    coverageLevels: ['集团', '板块', '子公司'],
    ruleCount: 12,
    hitCount: 9,
    status: 'RUNNING',
    ownerName: '陈国栋',
    description: '按资金链路识别归集收款、拆分支付与回流闭环异常，穿透至最终收款方与用途。',
    updatedAt: '2026-11-22',
    hits: [
      {
        id: 'PEN-MDL-H01',
        orgName: '华东工程板块',
        amountWan: 1280,
        rule: '收款方归集判定',
        status: 'CHECKING',
        at: '2026-11-20'
      },
      {
        id: 'PEN-MDL-H02',
        orgName: '海外事业板块',
        amountWan: 960,
        rule: '跨境资金链路判定',
        status: 'PENDING',
        at: '2026-11-18'
      }
    ]
  },
  {
    id: 'PEN-MDL-02',
    code: 'PEN-MDL-02',
    name: '担保与抵押穿透模型',
    coverageLevels: ['板块', '子公司'],
    ruleCount: 8,
    hitCount: 4,
    status: 'RUNNING',
    ownerName: '赵启铭',
    description: '穿透对外担保被担保方资产负债率、反担保措施与代偿敞口变化趋势。',
    updatedAt: '2026-11-18',
    hits: [
      {
        id: 'PEN-MDL-H03',
        orgName: '西南工程公司',
        amountWan: 620,
        rule: '敞口超阈判定',
        status: 'RECTIFIED',
        at: '2026-11-15'
      }
    ]
  },
  {
    id: 'PEN-MDL-03',
    code: 'PEN-MDL-03',
    name: '股权与关联交易模型',
    coverageLevels: ['集团', '板块', '子公司'],
    ruleCount: 10,
    hitCount: 6,
    status: 'RUNNING',
    ownerName: '梁咏珊',
    description: '识别多层持股、关联方交易与内部人员持股关联关系，穿透至最终受益人。',
    updatedAt: '2026-11-15',
    hits: [
      {
        id: 'PEN-MDL-H04',
        orgName: '华南工程公司',
        amountWan: 540,
        rule: '关联方识别',
        status: 'PENDING',
        at: '2026-11-12'
      }
    ]
  },
  {
    id: 'PEN-MDL-04',
    code: 'PEN-MDL-04',
    name: '投资并购穿透模型',
    coverageLevels: ['集团', '子公司'],
    ruleCount: 9,
    hitCount: 3,
    status: 'PAUSED',
    ownerName: '陈国栋',
    description: '跟踪重大投资进度、超付款与投后评价，识别进度偏差与投后风险。',
    updatedAt: '2026-11-10',
    hits: [
      {
        id: 'PEN-MDL-H05',
        orgName: '华南工程公司',
        amountWan: 880,
        rule: '进度偏差判定',
        status: 'PENDING',
        at: '2026-11-08'
      }
    ]
  },
  {
    id: 'PEN-MDL-05',
    code: 'PEN-MDL-05',
    name: '采购集中度穿透模型',
    coverageLevels: ['板块', '子公司', '项目部'],
    ruleCount: 11,
    hitCount: 7,
    status: 'RUNNING',
    ownerName: '王海涛',
    description: '分析供应商集中度、价格偏离与询比价流程，识别围标与关联采购。',
    updatedAt: '2026-11-12',
    hits: [
      {
        id: 'PEN-MDL-H06',
        orgName: '华东分公司',
        amountWan: 430,
        rule: '价格偏离判定',
        status: 'CLOSED',
        at: '2026-11-06'
      },
      {
        id: 'PEN-MDL-H07',
        orgName: '华南工程公司',
        amountWan: 710,
        rule: '供应商关联判定',
        status: 'CHECKING',
        at: '2026-11-09'
      }
    ]
  },
  {
    id: 'PEN-MDL-06',
    code: 'PEN-MDL-06',
    name: '工程分包穿透模型',
    coverageLevels: ['子公司', '项目部'],
    ruleCount: 13,
    hitCount: 8,
    status: 'RUNNING',
    ownerName: '林晓芸',
    description: '核查分包商资质、分包占比与结算进度匹配性，识别违规分包与挂靠。',
    updatedAt: '2026-11-16',
    hits: [
      {
        id: 'PEN-MDL-H08',
        orgName: '华东一工程公司',
        amountWan: 1150,
        rule: '分包占比判定',
        status: 'RECTIFIED',
        at: '2026-11-13'
      }
    ]
  },
  {
    id: 'PEN-MDL-07',
    code: 'PEN-MDL-07',
    name: '资产权属穿透模型',
    coverageLevels: ['子公司', '项目部'],
    ruleCount: 7,
    hitCount: 2,
    status: 'DISABLED',
    ownerName: '罗建平',
    description: '核查重要资产权属、抵押状态与运营效益，识别账实不符与闲置资产。',
    updatedAt: '2026-10-20',
    hits: []
  },
  {
    id: 'PEN-MDL-08',
    code: 'PEN-MDL-08',
    name: '合同履约穿透模型',
    coverageLevels: ['子公司', '项目部'],
    ruleCount: 10,
    hitCount: 5,
    status: 'RUNNING',
    ownerName: '郑永康',
    description: '跟踪合同履约节点、变更签证与索赔事项，识别履约偏差与争议风险。',
    updatedAt: '2026-11-19',
    hits: [
      {
        id: 'PEN-MDL-H09',
        orgName: '轨道交通 3 号线项目部',
        amountWan: 690,
        rule: '签证影响判定',
        status: 'RECTIFIED',
        at: '2026-11-16'
      }
    ]
  },
  {
    id: 'PEN-MDL-09',
    code: 'PEN-MDL-09',
    name: '跨境合规穿透模型',
    coverageLevels: ['板块', '子公司'],
    ruleCount: 8,
    hitCount: 4,
    status: 'PAUSED',
    ownerName: '孙鸿渐',
    description: '识别境外项目当地税务、劳工与资质许可合规义务缺口，跟踪闭环情况。',
    updatedAt: '2026-11-05',
    hits: [
      {
        id: 'PEN-MDL-H10',
        orgName: '中东项目公司',
        amountWan: 520,
        rule: '合规义务缺口判定',
        status: 'CHECKING',
        at: '2026-11-02'
      }
    ]
  },
  {
    id: 'PEN-MDL-10',
    code: 'PEN-MDL-10',
    name: '信息系统权限穿透模型',
    coverageLevels: ['集团', '板块', '子公司'],
    ruleCount: 6,
    hitCount: 1,
    status: 'DISABLED',
    ownerName: '陈国栋',
    description: '核查关键岗位权限分配、越权操作与离岗权限回收，识别信息系统内控缺陷。',
    updatedAt: '2026-10-18',
    hits: []
  }
];

const HIER_LEVEL_SEED: PenHierLevel[] = [
  {
    level: '集团本部',
    scope: '全集团穿透监督统筹',
    ownerName: '陈国栋',
    unitCount: 12,
    coveredCount: 12,
    issueCount: 12
  },
  {
    level: '业务板块',
    scope: '板块级资金、分包与担保穿透',
    ownerName: '林晓芸',
    unitCount: 3,
    coveredCount: 3,
    issueCount: 18
  },
  {
    level: '二级单位',
    scope: '公司本部及在建项目穿透',
    ownerName: '王海涛',
    unitCount: 7,
    coveredCount: 6,
    issueCount: 16
  },
  {
    level: '项目部',
    scope: '项目全周期合同与收支穿透',
    ownerName: '郑永康',
    unitCount: 2,
    coveredCount: 2,
    issueCount: 3
  }
];

const HEAT_ROWS = [
  '集团本部',
  '华东工程板块',
  '西南工程板块',
  '海外事业板块',
  '华东分公司',
  '西南工程公司',
  '中东项目公司',
  '华南工程公司'
];

const HEAT_SEED: PenHeatCell[] = [
  { row: '集团本部', col: '资金活动', value: 62, level: 2 },
  { row: '集团本部', col: '采购管理', value: 35, level: 1 },
  { row: '集团本部', col: '投资并购', value: 48, level: 2 },
  { row: '集团本部', col: '担保抵押', value: 22, level: 1 },
  { row: '集团本部', col: '工程分包', value: 30, level: 1 },
  { row: '集团本部', col: '资产管理', value: 15, level: 0 },
  { row: '集团本部', col: '合同履约', value: 28, level: 1 },
  { row: '集团本部', col: '信息系统', value: 12, level: 0 },
  { row: '华东工程板块', col: '资金活动', value: 40, level: 1 },
  { row: '华东工程板块', col: '采购管理', value: 55, level: 2 },
  { row: '华东工程板块', col: '投资并购', value: 18, level: 0 },
  { row: '华东工程板块', col: '担保抵押', value: 26, level: 1 },
  { row: '华东工程板块', col: '工程分包', value: 71, level: 3 },
  { row: '华东工程板块', col: '资产管理', value: 24, level: 1 },
  { row: '华东工程板块', col: '合同履约', value: 38, level: 1 },
  { row: '华东工程板块', col: '信息系统', value: 9, level: 0 },
  { row: '西南工程板块', col: '资金活动', value: 51, level: 2 },
  { row: '西南工程板块', col: '采购管理', value: 27, level: 1 },
  { row: '西南工程板块', col: '投资并购', value: 14, level: 0 },
  { row: '西南工程板块', col: '担保抵押', value: 64, level: 3 },
  { row: '西南工程板块', col: '工程分包', value: 33, level: 1 },
  { row: '西南工程板块', col: '资产管理', value: 20, level: 1 },
  { row: '西南工程板块', col: '合同履约', value: 25, level: 1 },
  { row: '西南工程板块', col: '信息系统', value: 11, level: 0 },
  { row: '海外事业板块', col: '资金活动', value: 68, level: 3 },
  { row: '海外事业板块', col: '采购管理', value: 31, level: 1 },
  { row: '海外事业板块', col: '投资并购', value: 22, level: 1 },
  { row: '海外事业板块', col: '担保抵押', value: 18, level: 0 },
  { row: '海外事业板块', col: '工程分包', value: 26, level: 1 },
  { row: '海外事业板块', col: '资产管理', value: 13, level: 0 },
  { row: '海外事业板块', col: '合同履约', value: 35, level: 1 },
  { row: '海外事业板块', col: '信息系统', value: 16, level: 0 },
  { row: '华东分公司', col: '资金活动', value: 33, level: 1 },
  { row: '华东分公司', col: '采购管理', value: 46, level: 2 },
  { row: '华东分公司', col: '投资并购', value: 8, level: 0 },
  { row: '华东分公司', col: '担保抵押', value: 15, level: 0 },
  { row: '华东分公司', col: '工程分包', value: 42, level: 2 },
  { row: '华东分公司', col: '资产管理', value: 19, level: 0 },
  { row: '华东分公司', col: '合同履约', value: 30, level: 1 },
  { row: '华东分公司', col: '信息系统', value: 10, level: 0 },
  { row: '西南工程公司', col: '资金活动', value: 57, level: 2 },
  { row: '西南工程公司', col: '采购管理', value: 24, level: 1 },
  { row: '西南工程公司', col: '投资并购', value: 12, level: 0 },
  { row: '西南工程公司', col: '担保抵押', value: 58, level: 2 },
  { row: '西南工程公司', col: '工程分包', value: 39, level: 1 },
  { row: '西南工程公司', col: '资产管理', value: 32, level: 1 },
  { row: '西南工程公司', col: '合同履约', value: 27, level: 1 },
  { row: '西南工程公司', col: '信息系统', value: 14, level: 0 },
  { row: '中东项目公司', col: '资金活动', value: 49, level: 2 },
  { row: '中东项目公司', col: '采购管理', value: 21, level: 1 },
  { row: '中东项目公司', col: '投资并购', value: 16, level: 0 },
  { row: '中东项目公司', col: '担保抵押', value: 9, level: 0 },
  { row: '中东项目公司', col: '工程分包', value: 28, level: 1 },
  { row: '中东项目公司', col: '资产管理', value: 11, level: 0 },
  { row: '中东项目公司', col: '合同履约', value: 44, level: 2 },
  { row: '中东项目公司', col: '信息系统', value: 17, level: 0 },
  { row: '华南工程公司', col: '资金活动', value: 29, level: 1 },
  { row: '华南工程公司', col: '采购管理', value: 63, level: 3 },
  { row: '华南工程公司', col: '投资并购', value: 36, level: 1 },
  { row: '华南工程公司', col: '担保抵押', value: 13, level: 0 },
  { row: '华南工程公司', col: '工程分包', value: 22, level: 1 },
  { row: '华南工程公司', col: '资产管理', value: 18, level: 0 },
  { row: '华南工程公司', col: '合同履约', value: 26, level: 1 },
  { row: '华南工程公司', col: '信息系统', value: 15, level: 0 }
];

// ---------------- 状态（reactive 单例） ----------------

export const penCoreState = reactive({
  orgs: [] as PenOrgNode[],
  traces: [] as PenOrgTrace[],
  metrics: [] as PenMetric[],
  clues: [] as PenClue[],
  models: [] as PenModel[],
  hierLevels: [] as PenHierLevel[],
  heatCells: [] as PenHeatCell[]
});

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export function resetPenCoreDemo(): void {
  penCoreState.orgs = clone(ORG_SEED);
  penCoreState.traces = clone(TRACE_SEED);
  penCoreState.metrics = clone(METRIC_SEED);
  penCoreState.clues = clone(CLUE_SEED);
  penCoreState.models = clone(MODEL_SEED);
  penCoreState.hierLevels = clone(HIER_LEVEL_SEED);
  penCoreState.heatCells = clone(HEAT_SEED);
}

resetPenCoreDemo();

// ---------------- 通用工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 10): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 10);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ---------------- 组织穿透 ----------------

export function orgTree(filterLevel?: string | null): Array<PenOrgNode & { children: PenOrgNode[] }> {
  let list = penCoreState.orgs;
  if (filterLevel) list = list.filter(n => n.level === filterLevel);
  const map = new Map<string, PenOrgNode & { children: PenOrgNode[] }>();
  list.forEach(n => map.set(n.id, { ...n, children: [] }));
  const roots: Array<PenOrgNode & { children: PenOrgNode[] }> = [];
  map.forEach(n => {
    const parent = n.parentId === '0' ? undefined : map.get(n.parentId);
    if (parent) parent.children.push(n);
    else roots.push(n);
  });
  return roots;
}

export function orgDetail(id: string): PenOrgNode {
  const node = penCoreState.orgs.find(n => n.id === id);
  if (!node) throw new Error('AUD-PEN-404 穿透组织节点不存在');
  return { ...node };
}

export function orgTracePage(params: {
  orgId?: string;
  category?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<PenOrgTrace> {
  const text = kw(params.category);
  const list = penCoreState.traces.filter(t => {
    if (params.orgId && t.orgId !== params.orgId) return false;
    if (text && !t.category.toLowerCase().includes(text)) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

// ---------------- 指标穿透 ----------------

export function metricPage(params: {
  category?: MetricCategory | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<PenMetric> {
  const text = kw(params.keyword);
  const list = penCoreState.metrics.filter(m => {
    if (params.category && m.category !== params.category) return false;
    if (text && !m.name.toLowerCase().includes(text) && !m.code.toLowerCase().includes(text)) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function metricDetail(id: string): PenMetric {
  const m = penCoreState.metrics.find(x => x.id === id);
  if (!m) throw new Error('AUD-PEN-404 穿透指标不存在');
  return { ...m, units: [...m.units] };
}

export function cluePage(params: {
  metricId?: string;
  level?: ClueLevel | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<PenClue> {
  const list = penCoreState.clues.filter(c => {
    if (params.metricId && c.metricId !== params.metricId) return false;
    if (params.level && c.level !== params.level) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

// ---------------- 模型穿透 ----------------

export function modelPage(params: {
  status?: PenModelStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<PenModel> {
  const text = kw(params.keyword);
  const list = penCoreState.models.filter(m => {
    if (params.status && m.status !== params.status) return false;
    if (text && !m.name.toLowerCase().includes(text) && !m.code.toLowerCase().includes(text)) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function modelDetail(id: string): PenModel {
  const m = penCoreState.models.find(x => x.id === id);
  if (!m) throw new Error('AUD-PEN-404 穿透模型不存在');
  return { ...m, hits: [...m.hits], coverageLevels: [...m.coverageLevels] };
}

export function modelRun(id: string): PenModelHit[] {
  const m = penCoreState.models.find(x => x.id === id);
  if (!m) throw new Error('AUD-PEN-404 穿透模型不存在');
  if (m.status === 'DISABLED') throw new Error('AUD-PEN-409 未启用模型不可运行');
  m.status = 'RUNNING';
  m.updatedAt = '2026-12-25';
  return [...m.hits];
}

export function modelStatus(id: string, status: PenModelStatus): void {
  const m = penCoreState.models.find(x => x.id === id);
  if (!m) throw new Error('AUD-PEN-404 穿透模型不存在');
  m.status = status;
  m.updatedAt = '2026-12-25';
}

export interface PenModelCmd {
  name: string;
  coverageLevels: string[];
  ruleCount: number;
  description: string;
  ownerName: string;
}

export function modelCreate(cmd: PenModelCmd): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-PEN-400 模型名称不能为空');
  if (!cmd.coverageLevels.length) throw new Error('AUD-PEN-400 请选择覆盖层级');
  const id = `PEN-MDL-${String(penCoreState.models.length + 1).padStart(2, '0')}`;
  penCoreState.models.push({
    id,
    code: id,
    name,
    coverageLevels: [...cmd.coverageLevels],
    ruleCount: Number(cmd.ruleCount) || 0,
    hitCount: 0,
    status: 'DISABLED',
    ownerName: cmd.ownerName || '未指派',
    description: cmd.description || '',
    updatedAt: '2026-12-25',
    hits: []
  });
  return id;
}

/** C09 深度维护：编辑穿透模型（保留 id/code/状态/命中） */
export function modelUpdate(id: string, cmd: Partial<PenModelCmd>): void {
  const m = penCoreState.models.find(x => x.id === id);
  if (!m) throw new Error('AUD-PEN-404 穿透模型不存在');
  if (cmd.name !== undefined) {
    const name = cmd.name.trim();
    if (!name) throw new Error('AUD-PEN-400 模型名称不能为空');
    m.name = name;
  }
  if (cmd.coverageLevels) m.coverageLevels = [...cmd.coverageLevels];
  if (cmd.ruleCount !== undefined) m.ruleCount = Number(cmd.ruleCount) || 0;
  if (cmd.ownerName !== undefined) m.ownerName = cmd.ownerName || '未指派';
  if (cmd.description !== undefined) m.description = cmd.description;
  m.updatedAt = '2026-12-27';
}

/** C09 深度维护：删除穿透模型及其命中记录 */
export function modelRemove(id: string): void {
  const idx = penCoreState.models.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-PEN-404 穿透模型不存在');
  penCoreState.models.splice(idx, 1);
}

/** C09 深度维护：新增模型命中记录 */
export function modelHitCreate(modelId: string, hit: Omit<PenModelHit, 'id'>): string {
  const m = penCoreState.models.find(x => x.id === modelId);
  if (!m) throw new Error('AUD-PEN-404 穿透模型不存在');
  const id = `PEN-HIT-${String(m.hits.length + 1).padStart(3, '0')}-${Date.now().toString(36).slice(-4)}`;
  m.hits.unshift({ id, ...hit });
  m.hitCount += 1;
  return id;
}

/** C09 深度维护：编辑命中记录 */
export function modelHitUpdate(modelId: string, hitId: string, patch: Partial<Omit<PenModelHit, 'id'>>): void {
  const m = penCoreState.models.find(x => x.id === modelId);
  const hit = m?.hits.find(x => x.id === hitId);
  if (!m || !hit) throw new Error('AUD-PEN-404 命中记录不存在');
  Object.assign(hit, patch);
}

/** C09 深度维护：删除命中记录 */
export function modelHitRemove(modelId: string, hitId: string): void {
  const m = penCoreState.models.find(x => x.id === modelId);
  if (!m) throw new Error('AUD-PEN-404 穿透模型不存在');
  m.hits = m.hits.filter(x => x.id !== hitId);
  m.hitCount = Math.max(0, m.hitCount - 1);
}

// ---------------- 层级穿透 ----------------

export function hierarchyLevels(): PenHierLevel[] {
  return [...penCoreState.hierLevels];
}

export function hierarchyMatrix(): { rows: string[]; domains: string[]; cells: PenHeatCell[] } {
  return { rows: [...HEAT_ROWS], domains: [...HEAT_DOMAINS], cells: [...penCoreState.heatCells] };
}
