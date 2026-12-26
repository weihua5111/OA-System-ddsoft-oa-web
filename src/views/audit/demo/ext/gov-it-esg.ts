/**
 * 20261225-chenweihua：W18 治理审计（IT 治理 / ESG / 关联交易 / 境外经营）演示内存库。
 * 模块级单例 reactive，演示态新增项目、登记境外机构、发起检查等操作实时改写，resetGovItEsgDemo() 复位。
 * 返回形状与契约一致：分页 { rows, total, pageNum, pageSize }；口径对齐央企审计台账。
 */
import { reactive } from 'vue';
import type { PageData } from '../../types';

// ---------------- 通用枚举 ----------------

export type RiskLevel = 'HIGH' | 'MEDIUM' | 'LOW';

export const RISK_LEVEL_MAP: Record<RiskLevel, string> = {
  HIGH: '高',
  MEDIUM: '中',
  LOW: '低'
};

export const RISK_LEVEL_OPTIONS = (Object.keys(RISK_LEVEL_MAP) as RiskLevel[]).map(k => ({
  label: RISK_LEVEL_MAP[k],
  value: k
}));

// ---------------- IT 治理 ----------------

export type ItGovernanceDimension = 'PLANNING' | 'ORG' | 'METRIC' | 'INVEST';

export const IT_GOV_DIMENSION_MAP: Record<ItGovernanceDimension, string> = {
  PLANNING: 'IT 规划',
  ORG: '组织架构',
  METRIC: '指标体系',
  INVEST: '投入占比'
};

export interface ItGovernanceItem {
  id: string;
  code: string;
  item: string;
  dimension: ItGovernanceDimension;
  content: string;
  ownerName: string;
  status: 'ACTIVE' | 'REVIEW' | 'GAP';
  updatedAt: string;
}

export type ItProjectStatus = 'ONGOING' | 'PAUSED' | 'DONE';

export const IT_PROJECT_STATUS_MAP: Record<ItProjectStatus, string> = {
  ONGOING: '进行中',
  PAUSED: '暂缓',
  DONE: '已完成'
};

export const IT_PROJECT_STATUS_OPTIONS = (Object.keys(IT_PROJECT_STATUS_MAP) as ItProjectStatus[]).map(k => ({
  label: IT_PROJECT_STATUS_MAP[k],
  value: k
}));

export interface ItProject {
  id: string;
  code: string;
  name: string;
  budgetWan: number;
  progress: number;
  status: ItProjectStatus;
  ownerName: string;
  startAt: string;
  desc: string;
}

export interface ItIssue {
  id: string;
  title: string;
  level: RiskLevel;
  owner: string;
  status: 'OPEN' | 'FIXING' | 'CLOSED';
}

const seedItGov: ItGovernanceItem[] = [
  {
    id: 'ITG-001',
    code: 'ITG-01',
    item: '数字化转型三年规划',
    dimension: 'PLANNING',
    content: '明确业务系统升级、数据治理与 AI 应用路线，年度滚动修订。',
    ownerName: '陈国栋',
    status: 'ACTIVE',
    updatedAt: '2026-12-10'
  },
  {
    id: 'ITG-002',
    code: 'ITG-02',
    item: 'IT 治理委员会设置',
    dimension: 'ORG',
    content: '由分管领导牵头，业务、财务、法务与信息化部门共同参与。',
    ownerName: '林婉清',
    status: 'ACTIVE',
    updatedAt: '2026-12-08'
  },
  {
    id: 'ITG-003',
    code: 'ITG-03',
    item: '系统 Owner 与分工矩阵',
    dimension: 'ORG',
    content: '各业务系统明确业务 Owner 与技术 Owner，职责写入岗位说明。',
    ownerName: '陈国栋',
    status: 'REVIEW',
    updatedAt: '2026-12-15'
  },
  {
    id: 'ITG-004',
    code: 'ITG-04',
    item: '系统可用性指标',
    dimension: 'METRIC',
    content: '核心系统可用性 ≥ 99.9%，重大故障响应时效 ≤ 30 分钟。',
    ownerName: '郑凯文',
    status: 'ACTIVE',
    updatedAt: '2026-12-12'
  },
  {
    id: 'ITG-005',
    code: 'ITG-05',
    item: '数据质量考核指标',
    dimension: 'METRIC',
    content: '关键数据域完整率、准确率纳入业务部门季度考核。',
    ownerName: '陈国栋',
    status: 'GAP',
    updatedAt: '2026-12-18'
  },
  {
    id: 'ITG-006',
    code: 'ITG-06',
    item: 'IT 投入占营收比例',
    dimension: 'INVEST',
    content: '年度 IT 投入占营业收入约 2.8%，重点保障核心系统与安全。',
    ownerName: '林婉清',
    status: 'ACTIVE',
    updatedAt: '2026-12-20'
  },
  {
    id: 'ITG-007',
    code: 'ITG-07',
    item: '外包与供应商管理机制',
    dimension: 'ORG',
    content: '外包开发、运维与云服务准入、考核与退出流程。',
    ownerName: '陈国栋',
    status: 'REVIEW',
    updatedAt: '2026-12-16'
  },
  {
    id: 'ITG-008',
    code: 'ITG-08',
    item: '信息安全投入保障',
    dimension: 'INVEST',
    content: '安全建设、密码应用与灾备演练投入单列预算。',
    ownerName: '郑凯文',
    status: 'ACTIVE',
    updatedAt: '2026-12-19'
  }
];

const seedItProjects: ItProject[] = [
  {
    id: 'ITP-001',
    code: 'ITP-2026-001',
    name: 'ERP 主数据升级改造',
    budgetWan: 1860,
    progress: 68,
    status: 'ONGOING',
    ownerName: '陈国栋',
    startAt: '2026-03-01',
    desc: '主数据模型扩展与客商、物料编码统一治理。'
  },
  {
    id: 'ITP-002',
    code: 'ITP-2026-002',
    name: '财务共享平台二期',
    budgetWan: 1240,
    progress: 45,
    status: 'ONGOING',
    ownerName: '林婉清',
    startAt: '2026-05-12',
    desc: '影像报销、往来核销与合并报表自动化。'
  },
  {
    id: 'ITP-003',
    code: 'ITP-2026-003',
    name: '供应链协同平台建设',
    budgetWan: 1580,
    progress: 30,
    status: 'ONGOING',
    ownerName: '赵启明',
    startAt: '2026-06-20',
    desc: '供应商门户、订单协同与库存可视化。'
  },
  {
    id: 'ITP-004',
    code: 'ITP-2026-004',
    name: '数据中台与标签体系',
    budgetWan: 2100,
    progress: 22,
    status: 'PAUSED',
    ownerName: '陈国栋',
    startAt: '2026-08-15',
    desc: '数据归集、指标口径与人员类标签治理，待合规评估后重启。'
  },
  {
    id: 'ITP-005',
    code: 'ITP-2026-005',
    name: '统一身份与权限平台',
    budgetWan: 760,
    progress: 80,
    status: 'ONGOING',
    ownerName: '郑凯文',
    startAt: '2026-02-18',
    desc: '账号生命周期、单点登录与权限复核。'
  },
  {
    id: 'ITP-006',
    code: 'ITP-2026-006',
    name: '灾备中心演练与扩容',
    budgetWan: 920,
    progress: 100,
    status: 'DONE',
    ownerName: '郑凯文',
    startAt: '2026-01-10',
    desc: '核心系统异地灾备切换演练与存储扩容。'
  },
  {
    id: 'ITP-007',
    code: 'ITP-2026-007',
    name: 'EAM 设备资产系统升级',
    budgetWan: 640,
    progress: 57,
    status: 'ONGOING',
    ownerName: '郑凯文',
    startAt: '2026-04-08',
    desc: '设备台账、点检维保与备件库存联动。'
  },
  {
    id: 'ITP-008',
    code: 'ITP-2026-008',
    name: '网络安全防护体系加固',
    budgetWan: 880,
    progress: 73,
    status: 'ONGOING',
    ownerName: '陈国栋',
    startAt: '2026-03-25',
    desc: '边界防护、终端管控、日志审计与漏洞治理。'
  },
  {
    id: 'ITP-009',
    code: 'ITP-2026-009',
    name: '项目管理信息系统推广',
    budgetWan: 520,
    progress: 100,
    status: 'DONE',
    ownerName: '吴海涛',
    startAt: '2026-01-20',
    desc: '立项、预算、进度与投后评价线上闭环。'
  },
  {
    id: 'ITP-010',
    code: 'ITP-2026-010',
    name: 'AI 应用治理与知识库平台',
    budgetWan: 690,
    progress: 15,
    status: 'PAUSED',
    ownerName: '陈国栋',
    startAt: '2026-10-10',
    desc: '模型接入管理、备案留痕与制度知识库 RAG 建设。'
  }
];

const seedItIssues: ItIssue[] = [
  {
    id: 'ITI-001',
    title: '部分老系统账号权限复核未按季度闭环',
    level: 'HIGH',
    owner: '数字化与信息化部',
    status: 'OPEN'
  },
  {
    id: 'ITI-002',
    title: '外包开发人员离场账号回收不及时',
    level: 'MEDIUM',
    owner: '数字化与信息化部',
    status: 'FIXING'
  },
  { id: 'ITI-003', title: '数据质量考核指标尚未落地到业务部门', level: 'MEDIUM', owner: '质量管理部', status: 'OPEN' },
  {
    id: 'ITI-004',
    title: '个别系统日志保留周期低于合规要求',
    level: 'MEDIUM',
    owner: '数字化与信息化部',
    status: 'FIXING'
  },
  {
    id: 'ITI-005',
    title: '测试环境与生产环境数据未彻底脱敏',
    level: 'HIGH',
    owner: '数字化与信息化部',
    status: 'OPEN'
  },
  { id: 'ITI-006', title: 'IT 项目立项与预算评审材料不完整', level: 'LOW', owner: '财务部', status: 'CLOSED' },
  {
    id: 'ITI-007',
    title: '核心系统可用性指标缺少月度监控报表',
    level: 'LOW',
    owner: '数字化与信息化部',
    status: 'FIXING'
  },
  {
    id: 'ITI-008',
    title: '供应商云服务合同退出与数据返还条款待补',
    level: 'MEDIUM',
    owner: '法务合规部',
    status: 'OPEN'
  }
];

// ---------------- ESG ----------------

export type EsgDimension = 'E' | 'S' | 'G';

export const ESG_DIMENSION_MAP: Record<EsgDimension, string> = {
  E: '环境 E',
  S: '社会 S',
  G: '治理 G'
};

export const ESG_DIMENSION_OPTIONS = (Object.keys(ESG_DIMENSION_MAP) as EsgDimension[]).map(k => ({
  label: ESG_DIMENSION_MAP[k],
  value: k
}));

export interface EsgIndicator {
  id: string;
  code: string;
  dimension: EsgDimension;
  name: string;
  target: number;
  actual: number;
  unit: string;
  reachRate: number;
  ownerName: string;
  updatedAt: string;
  issue: string;
}

const seedEsg: EsgIndicator[] = [
  {
    id: 'ESG-001',
    code: 'ESG-E-01',
    dimension: 'E',
    name: '单位产值综合能耗',
    target: 0.86,
    actual: 0.91,
    unit: '吨标煤/万元',
    reachRate: 94.5,
    ownerName: '安全环保部',
    updatedAt: '2026-12-18',
    issue: '部分老旧设备能效偏低，节能改造待排期。'
  },
  {
    id: 'ESG-002',
    code: 'ESG-E-02',
    dimension: 'E',
    name: '二氧化硫排放量',
    target: 120,
    actual: 96,
    unit: '吨',
    reachRate: 100,
    ownerName: '安全环保部',
    updatedAt: '2026-12-15',
    issue: '达标排放，继续跟踪在线监测数据。'
  },
  {
    id: 'ESG-003',
    code: 'ESG-E-03',
    dimension: 'E',
    name: '一般工业固废综合利用量',
    target: 8500,
    actual: 7920,
    unit: '吨',
    reachRate: 93.2,
    ownerName: '工程装备部',
    updatedAt: '2026-12-16',
    issue: '副产品销售渠道待拓宽。'
  },
  {
    id: 'ESG-004',
    code: 'ESG-E-04',
    dimension: 'E',
    name: '绿电使用比例',
    target: 18,
    actual: 12.6,
    unit: '%',
    reachRate: 70.0,
    ownerName: '安全环保部',
    updatedAt: '2026-12-19',
    issue: '绿电采购协议尚在洽谈，比例低于目标。'
  },
  {
    id: 'ESG-005',
    code: 'ESG-S-01',
    dimension: 'S',
    name: '员工培训人均学时',
    target: 36,
    actual: 31.4,
    unit: '学时',
    reachRate: 87.2,
    ownerName: '人力资源部',
    updatedAt: '2026-12-17',
    issue: '一线倒班员工培训排班受工时限制。'
  },
  {
    id: 'ESG-006',
    code: 'ESG-S-02',
    dimension: 'S',
    name: '安全生产事故起数',
    target: 0,
    actual: 1,
    unit: '起',
    reachRate: 0,
    ownerName: '安全环保部',
    updatedAt: '2026-12-20',
    issue: '一起轻微伤事故，已完成整改与教育复盘。'
  },
  {
    id: 'ESG-007',
    code: 'ESG-S-03',
    dimension: 'S',
    name: '女性员工占比',
    target: 32,
    actual: 30.8,
    unit: '%',
    reachRate: 96.3,
    ownerName: '人力资源部',
    updatedAt: '2026-12-12',
    issue: '职能岗位占比高于生产岗位，结构待优化。'
  },
  {
    id: 'ESG-008',
    code: 'ESG-S-04',
    dimension: 'S',
    name: '供应链本地采购比例',
    target: 55,
    actual: 58.2,
    unit: '%',
    reachRate: 100,
    ownerName: '采购与供应链管理部',
    updatedAt: '2026-12-14',
    issue: '达标，继续带动本地协作企业发展。'
  },
  {
    id: 'ESG-009',
    code: 'ESG-G-01',
    dimension: 'G',
    name: '董事会女性成员占比',
    target: 25,
    actual: 20,
    unit: '%',
    reachRate: 80.0,
    ownerName: '董事会办公室',
    updatedAt: '2026-12-10',
    issue: '换届提名时兼顾专业背景与多样性。'
  },
  {
    id: 'ESG-010',
    code: 'ESG-G-02',
    dimension: 'G',
    name: '反腐败培训覆盖率',
    target: 100,
    actual: 98.4,
    unit: '%',
    reachRate: 98.4,
    ownerName: '纪检监察部',
    updatedAt: '2026-12-18',
    issue: '个别驻外人员培训未完成，需补训。'
  },
  {
    id: 'ESG-011',
    code: 'ESG-G-03',
    dimension: 'G',
    name: '内控缺陷整改完成率',
    target: 95,
    actual: 91.7,
    unit: '%',
    reachRate: 96.5,
    ownerName: '内控审计部',
    updatedAt: '2026-12-21',
    issue: '两笔跨年度缺陷待业务部门落实整改。'
  },
  {
    id: 'ESG-012',
    code: 'ESG-G-04',
    dimension: 'G',
    name: 'ESG 报告鉴证覆盖率',
    target: 60,
    actual: 40,
    unit: '%',
    reachRate: 66.7,
    ownerName: '内控审计部',
    updatedAt: '2026-12-22',
    issue: '关键环境与社会指标尚未引入第三方鉴证。'
  }
];

// ---------------- 关联交易 ----------------

export type RelatedRelationType = 'SUB' | 'ASSOC' | 'JV' | 'EXEC';

export const RELATION_TYPE_MAP: Record<RelatedRelationType, string> = {
  SUB: '控股子公司',
  ASSOC: '联营/合营企业',
  JV: '合资公司',
  EXEC: '董监高关联企业'
};

export interface RelatedParty {
  id: string;
  code: string;
  name: string;
  relationType: RelatedRelationType;
  contact: string;
}

export type RelatedDealType = 'PURCHASE' | 'SALE' | 'FUND' | 'GUARANTEE' | 'LEASE';

export const RELATED_DEAL_TYPE_MAP: Record<RelatedDealType, string> = {
  PURCHASE: '采购',
  SALE: '销售',
  FUND: '资金往来',
  GUARANTEE: '担保',
  LEASE: '租赁'
};

export type Fairness = 'FAIR' | 'DEBATABLE' | 'UNFAIR';

export const FAIRNESS_MAP: Record<Fairness, string> = {
  FAIR: '定价公允',
  DEBATABLE: '公允性存疑',
  UNFAIR: '定价不公允'
};

export type RelatedApproval = 'APPROVED' | 'PENDING' | 'REJECTED';

export const RELATED_APPROVAL_MAP: Record<RelatedApproval, string> = {
  APPROVED: '已审批',
  PENDING: '待审批',
  REJECTED: '未通过'
};

export const RELATED_APPROVAL_OPTIONS = (Object.keys(RELATED_APPROVAL_MAP) as RelatedApproval[]).map(k => ({
  label: RELATED_APPROVAL_MAP[k],
  value: k
}));

export interface RelatedTransaction {
  id: string;
  code: string;
  counterpartyId: string;
  type: RelatedDealType;
  amountWan: number;
  ratioPct: number;
  fairness: Fairness;
  approval: RelatedApproval;
  ownerName: string;
  dealAt: string;
  desc: string;
}

const seedParties: RelatedParty[] = [
  { id: 'RP-001', code: 'RP-01', name: '华晟新能源装备有限公司', relationType: 'SUB', contact: '王建国 · 财务部' },
  { id: 'RP-002', code: 'RP-02', name: '粤海供应链管理有限公司', relationType: 'ASSOC', contact: '李慧敏 · 采购部' },
  { id: 'RP-003', code: 'RP-03', name: '中南重工合资公司', relationType: 'JV', contact: '刘志远 · 项目部' },
  { id: 'RP-004', code: 'RP-04', name: '嘉禾工程咨询事务所', relationType: 'EXEC', contact: '陈嘉宁 · 法务部' },
  { id: 'RP-005', code: 'RP-05', name: '恒信融资租赁有限公司', relationType: 'ASSOC', contact: '赵雪梅 · 资金部' },
  { id: 'RP-006', code: 'RP-06', name: '泰达物流（华南）公司', relationType: 'SUB', contact: '孙志强 · 物流部' },
  { id: 'RP-007', code: 'RP-07', name: '联创数字科技有限公司', relationType: 'JV', contact: '周文斌 · 信息化部' },
  {
    id: 'RP-008',
    code: 'RP-08',
    name: '明德人力资源服务有限公司',
    relationType: 'EXEC',
    contact: '吴丽华 · 人力资源部'
  }
];

const seedTransactions: RelatedTransaction[] = [
  {
    id: 'RT-001',
    code: 'RT-2026-001',
    counterpartyId: 'RP-001',
    type: 'PURCHASE',
    amountWan: 3260,
    ratioPct: 12.4,
    fairness: 'FAIR',
    approval: 'APPROVED',
    ownerName: '采购与供应链管理部',
    dealAt: '2026-03-15',
    desc: '向子公司采购配套装备，价格参照同期外部报价。'
  },
  {
    id: 'RT-002',
    code: 'RT-2026-002',
    counterpartyId: 'RP-002',
    type: 'SALE',
    amountWan: 2180,
    ratioPct: 9.8,
    fairness: 'FAIR',
    approval: 'APPROVED',
    ownerName: '市场营销部',
    dealAt: '2026-04-22',
    desc: '向联营企业销售成品，按年度框架协议定价。'
  },
  {
    id: 'RT-003',
    code: 'RT-2026-003',
    counterpartyId: 'RP-003',
    type: 'LEASE',
    amountWan: 860,
    ratioPct: 6.1,
    fairness: 'DEBATABLE',
    approval: 'PENDING',
    ownerName: '工程装备部',
    dealAt: '2026-06-10',
    desc: '厂区仓库租赁，租金较周边市场价偏高，待补充比价依据。'
  },
  {
    id: 'RT-004',
    code: 'RT-2026-004',
    counterpartyId: 'RP-004',
    type: 'PURCHASE',
    amountWan: 420,
    ratioPct: 3.2,
    fairness: 'DEBATABLE',
    approval: 'PENDING',
    ownerName: '内控审计部',
    dealAt: '2026-07-18',
    desc: '工程咨询服务，费用按工时结算，缺少可比报价。'
  },
  {
    id: 'RT-005',
    code: 'RT-2026-005',
    counterpartyId: 'RP-005',
    type: 'GUARANTEE',
    amountWan: 5000,
    ratioPct: 18.6,
    fairness: 'FAIR',
    approval: 'APPROVED',
    ownerName: '资金运营部',
    dealAt: '2026-05-30',
    desc: '为联营企业银行融资提供连带责任担保，已反担保。'
  },
  {
    id: 'RT-006',
    code: 'RT-2026-006',
    counterpartyId: 'RP-006',
    type: 'FUND',
    amountWan: 1500,
    ratioPct: 5.4,
    fairness: 'FAIR',
    approval: 'APPROVED',
    ownerName: '资金运营部',
    dealAt: '2026-08-12',
    desc: '子公司临时资金拆借，按同期 LPR 计息。'
  },
  {
    id: 'RT-007',
    code: 'RT-2026-007',
    counterpartyId: 'RP-007',
    type: 'PURCHASE',
    amountWan: 1180,
    ratioPct: 7.9,
    fairness: 'UNFAIR',
    approval: 'REJECTED',
    ownerName: '数字化与信息化部',
    dealAt: '2026-09-05',
    desc: '信息化开发服务报价高于外部中标价，审批未通过。'
  },
  {
    id: 'RT-008',
    code: 'RT-2026-008',
    counterpartyId: 'RP-008',
    type: 'PURCHASE',
    amountWan: 690,
    ratioPct: 4.6,
    fairness: 'FAIR',
    approval: 'APPROVED',
    ownerName: '人力资源部',
    dealAt: '2026-06-25',
    desc: '劳务派遣与招聘服务，按服务人数结算。'
  },
  {
    id: 'RT-009',
    code: 'RT-2026-009',
    counterpartyId: 'RP-002',
    type: 'LEASE',
    amountWan: 540,
    ratioPct: 3.8,
    fairness: 'FAIR',
    approval: 'APPROVED',
    ownerName: '采购与供应链管理部',
    dealAt: '2026-10-14',
    desc: '周转库房租赁，合同含租金调整条款。'
  },
  {
    id: 'RT-010',
    code: 'RT-2026-010',
    counterpartyId: 'RP-003',
    type: 'FUND',
    amountWan: 2300,
    ratioPct: 8.7,
    fairness: 'DEBATABLE',
    approval: 'PENDING',
    ownerName: '资金运营部',
    dealAt: '2026-11-20',
    desc: '合资公司往来款，资金用途与还款计划待补充说明。'
  },
  {
    id: 'RT-011',
    code: 'RT-2026-011',
    counterpartyId: 'RP-001',
    type: 'SALE',
    amountWan: 1760,
    ratioPct: 8.2,
    fairness: 'FAIR',
    approval: 'APPROVED',
    ownerName: '市场营销部',
    dealAt: '2026-09-28',
    desc: '成品调拨给子公司，价格含合理利润。'
  },
  {
    id: 'RT-012',
    code: 'RT-2026-012',
    counterpartyId: 'RP-007',
    type: 'SALE',
    amountWan: 380,
    ratioPct: 1.9,
    fairness: 'FAIR',
    approval: 'APPROVED',
    ownerName: '数字化与信息化部',
    dealAt: '2026-12-06',
    desc: '软件授权与技术服务收费。'
  }
];

// ---------------- 境外经营 ----------------

export type OverseasOperateStatus = 'RUNNING' | 'SETUP' | 'RESTRUCT' | 'CLOSED';

export const OVERSEAS_OPERATE_MAP: Record<OverseasOperateStatus, string> = {
  RUNNING: '正常经营',
  SETUP: '设立中',
  RESTRUCT: '重组中',
  CLOSED: '已关闭'
};

export type OverseasAuditStatus = 'NOT_STARTED' | 'COLLECTING' | 'REVIEWING' | 'CLOSED';

export const OVERSEAS_AUDIT_MAP: Record<OverseasAuditStatus, string> = {
  NOT_STARTED: '未启动',
  COLLECTING: '资料收集',
  REVIEWING: '复核中',
  CLOSED: '已归档'
};

export const OVERSEAS_AUDIT_OPTIONS = (Object.keys(OVERSEAS_AUDIT_MAP) as OverseasAuditStatus[]).map(k => ({
  label: OVERSEAS_AUDIT_MAP[k],
  value: k
}));

export type CheckStatus = 'PASS' | 'FAIL' | 'WARN' | 'NA';

export const OVERSEAS_CHECK_MAP: Record<CheckStatus, string> = {
  PASS: '符合',
  FAIL: '不符合',
  WARN: '待核查',
  NA: '不适用'
};

export interface OverseasCheck {
  key: string;
  label: string;
  status: CheckStatus;
}

export interface OverseasIssue {
  id: string;
  title: string;
  level: RiskLevel;
  owner: string;
  status: 'OPEN' | 'FIXING' | 'CLOSED';
}

export interface OverseasEntity {
  id: string;
  code: string;
  country: string;
  orgName: string;
  bizType: string;
  operateStatus: OverseasOperateStatus;
  auditStatus: OverseasAuditStatus;
  ownerName: string;
  checks: OverseasCheck[];
  issues: OverseasIssue[];
}

const seedOverseas: OverseasEntity[] = [
  {
    id: 'OVS-001',
    code: 'OVS-01',
    country: '新加坡',
    orgName: '东南亚区域销售总部',
    bizType: '贸易与区域管理',
    operateStatus: 'RUNNING',
    auditStatus: 'REVIEWING',
    ownerName: '国际业务部',
    checks: [
      { key: 'local', label: '当地合规登记', status: 'PASS' },
      { key: 'tax', label: '税务申报合规', status: 'PASS' },
      { key: 'fx', label: '外汇与资金管理', status: 'WARN' },
      { key: 'labor', label: '当地用工合规', status: 'PASS' }
    ],
    issues: [{ id: 'OVI-001', title: '关联交易定价文档待补充', level: 'MEDIUM', owner: '财务部', status: 'FIXING' }]
  },
  {
    id: 'OVS-002',
    code: 'OVS-02',
    country: '德国',
    orgName: '欧洲装备服务中心',
    bizType: '售后服务与备件',
    operateStatus: 'RUNNING',
    auditStatus: 'COLLECTING',
    ownerName: '国际业务部',
    checks: [
      { key: 'local', label: '当地合规登记', status: 'PASS' },
      { key: 'tax', label: '税务申报合规', status: 'WARN' },
      { key: 'fx', label: '外汇与资金管理', status: 'NA' },
      { key: 'labor', label: '当地用工合规', status: 'FAIL' }
    ],
    issues: [
      { id: 'OVI-002', title: '用工合同与工会协议备案不完整', level: 'HIGH', owner: '人力资源部', status: 'OPEN' }
    ]
  },
  {
    id: 'OVS-003',
    code: 'OVS-03',
    country: '阿联酋',
    orgName: '中东工程代表处',
    bizType: '项目开拓与现场服务',
    operateStatus: 'SETUP',
    auditStatus: 'NOT_STARTED',
    ownerName: '国际业务部',
    checks: [
      { key: 'local', label: '当地合规登记', status: 'WARN' },
      { key: 'tax', label: '税务申报合规', status: 'NA' },
      { key: 'fx', label: '外汇与资金管理', status: 'NA' },
      { key: 'labor', label: '当地用工合规', status: 'NA' }
    ],
    issues: [
      { id: 'OVI-003', title: '代表处经营范围与执照待核准', level: 'MEDIUM', owner: '法务合规部', status: 'OPEN' }
    ]
  },
  {
    id: 'OVS-004',
    code: 'OVS-04',
    country: '澳大利亚',
    orgName: '澳新矿业设备合作公司',
    bizType: '合资经营',
    operateStatus: 'RESTRUCT',
    auditStatus: 'COLLECTING',
    ownerName: '战略与投资部',
    checks: [
      { key: 'local', label: '当地合规登记', status: 'PASS' },
      { key: 'tax', label: '税务申报合规', status: 'FAIL' },
      { key: 'fx', label: '外汇与资金管理', status: 'PASS' },
      { key: 'labor', label: '当地用工合规', status: 'PASS' }
    ],
    issues: [
      { id: 'OVI-004', title: '历史年度转让定价文档缺失', level: 'HIGH', owner: '财务部', status: 'OPEN' },
      { id: 'OVI-005', title: '合资协议股东权责待重新确认', level: 'MEDIUM', owner: '法务合规部', status: 'FIXING' }
    ]
  },
  {
    id: 'OVS-005',
    code: 'OVS-05',
    country: '巴西',
    orgName: '南美物流服务网点',
    bizType: '物流与仓储',
    operateStatus: 'RUNNING',
    auditStatus: 'CLOSED',
    ownerName: '国际业务部',
    checks: [
      { key: 'local', label: '当地合规登记', status: 'PASS' },
      { key: 'tax', label: '税务申报合规', status: 'PASS' },
      { key: 'fx', label: '外汇与资金管理', status: 'PASS' },
      { key: 'labor', label: '当地用工合规', status: 'PASS' }
    ],
    issues: []
  },
  {
    id: 'OVS-006',
    code: 'OVS-06',
    country: '南非',
    orgName: '非洲项目维保站',
    bizType: '设备维保服务',
    operateStatus: 'RUNNING',
    auditStatus: 'REVIEWING',
    ownerName: '工程装备部',
    checks: [
      { key: 'local', label: '当地合规登记', status: 'WARN' },
      { key: 'tax', label: '税务申报合规', status: 'WARN' },
      { key: 'fx', label: '外汇与资金管理', status: 'FAIL' },
      { key: 'labor', label: '当地用工合规', status: 'PASS' }
    ],
    issues: [
      { id: 'OVI-006', title: '当地账户资金归集审批流程待完善', level: 'MEDIUM', owner: '资金运营部', status: 'OPEN' }
    ]
  },
  {
    id: 'OVS-007',
    code: 'OVS-07',
    country: '泰国',
    orgName: '东南亚零部件组装厂',
    bizType: '生产制造',
    operateStatus: 'RUNNING',
    auditStatus: 'COLLECTING',
    ownerName: '国际业务部',
    checks: [
      { key: 'local', label: '当地合规登记', status: 'PASS' },
      { key: 'tax', label: '税务申报合规', status: 'PASS' },
      { key: 'fx', label: '外汇与资金管理', status: 'PASS' },
      { key: 'labor', label: '当地用工合规', status: 'WARN' }
    ],
    issues: [
      { id: 'OVI-007', title: '加班与工时记录待按当地法规复核', level: 'LOW', owner: '人力资源部', status: 'FIXING' }
    ]
  },
  {
    id: 'OVS-008',
    code: 'OVS-08',
    country: '加拿大',
    orgName: '北美技术联络办公室',
    bizType: '技术联络与研发',
    operateStatus: 'CLOSED',
    auditStatus: 'CLOSED',
    ownerName: '战略与投资部',
    checks: [
      { key: 'local', label: '当地合规登记', status: 'PASS' },
      { key: 'tax', label: '税务申报合规', status: 'PASS' },
      { key: 'fx', label: '外汇与资金管理', status: 'NA' },
      { key: 'labor', label: '当地用工合规', status: 'PASS' }
    ],
    issues: []
  },
  {
    id: 'OVS-009',
    code: 'OVS-09',
    country: '印度尼西亚',
    orgName: '雅加达设备销售办事处',
    bizType: '市场开拓与销售',
    operateStatus: 'SETUP',
    auditStatus: 'NOT_STARTED',
    ownerName: '国际业务部',
    checks: [
      { key: 'local', label: '当地合规登记', status: 'NA' },
      { key: 'tax', label: '税务申报合规', status: 'NA' },
      { key: 'fx', label: '外汇与资金管理', status: 'NA' },
      { key: 'labor', label: '当地用工合规', status: 'NA' }
    ],
    issues: [
      { id: 'OVI-008', title: '办事处注册与税务登记尚未启动', level: 'MEDIUM', owner: '法务合规部', status: 'OPEN' }
    ]
  },
  {
    id: 'OVS-010',
    code: 'OVS-10',
    country: '墨西哥',
    orgName: '北美备件仓储中心',
    bizType: '仓储与备件供应',
    operateStatus: 'RUNNING',
    auditStatus: 'COLLECTING',
    ownerName: '国际业务部',
    checks: [
      { key: 'local', label: '当地合规登记', status: 'PASS' },
      { key: 'tax', label: '税务申报合规', status: 'WARN' },
      { key: 'fx', label: '外汇与资金管理', status: 'PASS' },
      { key: 'labor', label: '当地用工合规', status: 'PASS' }
    ],
    issues: [{ id: 'OVI-009', title: '进口备件关税申报口径待核对', level: 'LOW', owner: '财务部', status: 'FIXING' }]
  }
];

// ---------------- 内存状态 ----------------

export const govItEsgState = reactive({
  itGov: [] as ItGovernanceItem[],
  itProjects: [] as ItProject[],
  itIssues: [] as ItIssue[],
  esg: [] as EsgIndicator[],
  parties: [] as RelatedParty[],
  transactions: [] as RelatedTransaction[],
  overseas: [] as OverseasEntity[]
});

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export function resetGovItEsgDemo(): void {
  govItEsgState.itGov = clone(seedItGov);
  govItEsgState.itProjects = clone(seedItProjects);
  govItEsgState.itIssues = clone(seedItIssues);
  govItEsgState.esg = clone(seedEsg);
  govItEsgState.parties = clone(seedParties);
  govItEsgState.transactions = clone(seedTransactions);
  govItEsgState.overseas = clone(seedOverseas);
}

resetGovItEsgDemo();

// ---------------- 工具 ----------------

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

// ---------------- IT 治理查询 ----------------

export function itGovList(): ItGovernanceItem[] {
  return clone(govItEsgState.itGov);
}

export function itProjectPage(params: {
  status?: ItProjectStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<ItProject> {
  const text = kw(params.keyword);
  const list = govItEsgState.itProjects.filter(p => {
    if (params.status && p.status !== params.status) return false;
    if (text && ![p.name, p.code, p.ownerName].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function itIssueList(): ItIssue[] {
  return clone(govItEsgState.itIssues);
}

// ---------------- ESG 查询 ----------------

export function esgPage(params: {
  dimension?: EsgDimension | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<EsgIndicator> {
  const text = kw(params.keyword);
  const list = govItEsgState.esg.filter(e => {
    if (params.dimension && e.dimension !== params.dimension) return false;
    if (text && ![e.name, e.code, e.ownerName].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function esgDetail(id: string): EsgIndicator {
  const e = govItEsgState.esg.find(x => x.id === id);
  if (!e) throw new Error('AUD-GOV-404 ESG 指标不存在');
  return clone(e);
}

// ---------------- 关联交易查询 ----------------

export function relatedPartyList(): RelatedParty[] {
  return clone(govItEsgState.parties);
}

export function partyName(id: string): string {
  return govItEsgState.parties.find(p => p.id === id)?.name || id;
}

export function relatedTxPage(params: {
  type?: RelatedDealType | null;
  approval?: RelatedApproval | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<RelatedTransaction> {
  const text = kw(params.keyword);
  const list = govItEsgState.transactions.filter(t => {
    if (params.type && t.type !== params.type) return false;
    if (params.approval && t.approval !== params.approval) return false;
    if (text && ![t.desc, t.code, t.ownerName, partyName(t.counterpartyId)].some(v => kw(v).includes(text)))
      return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function relatedTxDetail(id: string): RelatedTransaction {
  const t = govItEsgState.transactions.find(x => x.id === id);
  if (!t) throw new Error('AUD-GOV-404 关联交易记录不存在');
  return clone(t);
}

// ---------------- 境外经营查询 ----------------

export function overseasPage(params: {
  auditStatus?: OverseasAuditStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<OverseasEntity> {
  const text = kw(params.keyword);
  const list = govItEsgState.overseas.filter(o => {
    if (params.auditStatus && o.auditStatus !== params.auditStatus) return false;
    if (text && ![o.orgName, o.country, o.code, o.ownerName].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function overseasDetail(id: string): OverseasEntity {
  const o = govItEsgState.overseas.find(x => x.id === id);
  if (!o) throw new Error('AUD-GOV-404 境外机构不存在');
  return clone(o);
}

export function overseasCreate(cmd: { country: string; orgName: string; bizType: string; ownerName: string }): string {
  const orgName = (cmd.orgName || '').trim();
  if (!orgName) throw new Error('AUD-GOV-400 机构名称不能为空');
  if (!cmd.country.trim()) throw new Error('AUD-GOV-400 请填写所在国别/地区');
  const id = uid('ovs');
  const entity: OverseasEntity = {
    id,
    code: `OVS-${String(govItEsgState.overseas.length + 1).padStart(2, '0')}`,
    country: cmd.country.trim(),
    orgName,
    bizType: cmd.bizType || '待登记业务类型',
    operateStatus: 'SETUP',
    auditStatus: 'NOT_STARTED',
    ownerName: cmd.ownerName || '国际业务部',
    checks: [
      { key: 'local', label: '当地合规登记', status: 'NA' },
      { key: 'tax', label: '税务申报合规', status: 'NA' },
      { key: 'fx', label: '外汇与资金管理', status: 'NA' },
      { key: 'labor', label: '当地用工合规', status: 'NA' }
    ],
    issues: []
  };
  govItEsgState.overseas.push(entity);
  return id;
}
