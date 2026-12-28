/**
 * 20261225-chenweihua：W19 战略审计运营域演示内存库（reactive，模块级单例）。
 * 覆盖：投资项目台账与偏差分析、领导人员任期战略经济责任考核、战略研究课题、战略诊断指标与问题清单。
 * 演示态新增 / 提交成果 / 生成结论 / 发起诊断实时改写本内存库，resetStratOpsDemo() 复位；
 * 返回形状与契约一致（分页 { rows, total, pageNum, pageSize }）。
 * 口径：中央企业口径，投资额单位万元，日期 2026-xx-xx，状态/等级均为中文标签映射。
 */
import { reactive } from 'vue';
import type { PageData } from '../../types';

/** 演示态操作日期取浏览器真实当天（yyyy-MM-dd），新增/流转记录不写死日期 */
function demoToday(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function demoYearLater(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// ---------------- 类型定义 ----------------

export type InvestStage = 'INIT' | 'FEASIBILITY' | 'IMPLEMENT' | 'POST_EVAL';
export type InvestStatus = 'PROGRESS' | 'PAUSED' | 'COMPLETED' | 'HALTED';

export interface InvestProject {
  id: string;
  code: string;
  name: string;
  field: string;
  stage: InvestStage;
  status: InvestStatus;
  budget: number;
  actual: number;
  deviation: number;
  ownerName: string;
  startAt: string;
  postEvalAt: string;
  note: string;
}

export type RespGrade = 'A' | 'B' | 'C' | 'D';

export interface EconResp {
  id: string;
  code: string;
  leaderName: string;
  unit: string;
  period: string;
  year: number;
  strategyScore: number;
  opsScore: number;
  totalScore: number;
  grade: RespGrade;
  eval: string;
  conclusion: string;
  concludedAt: string | null;
}

export type ResearchPhase = 'PROPOSE' | 'RESEARCH' | 'DRAFT' | 'DELIVERED';
export type ResearchStatus = 'ONGOING' | 'COMPLETED' | 'SUSPENDED';

export interface ResearchTopic {
  id: string;
  code: string;
  name: string;
  field: string;
  ownerName: string;
  phase: ResearchPhase;
  outputForm: string;
  status: ResearchStatus;
  summary: string;
  startedAt: string;
  deliveredAt: string | null;
}

export type DiagnosisDimension = 'FINANCE' | 'CUSTOMER' | 'OPERATION' | 'GROWTH';
export type IssuePriority = 'HIGH' | 'MEDIUM' | 'LOW';
export type IssueStatus = 'OPEN' | 'TRACKING' | 'CLOSED';

export interface DiagnosisDimensionScore {
  key: DiagnosisDimension;
  name: string;
  score: number;
  target: number;
  note: string;
}

export interface DiagnosisIssue {
  id: string;
  code: string;
  dimension: DiagnosisDimension;
  problem: string;
  rootCause: string;
  suggestion: string;
  priority: IssuePriority;
  status: IssueStatus;
  foundAt: string;
}

// ---------------- 枚举映射（页面直接复用，避免英文枚举直出） ----------------

export const INVEST_STAGE_MAP: Record<InvestStage, string> = {
  INIT: '立项',
  FEASIBILITY: '可研',
  IMPLEMENT: '实施',
  POST_EVAL: '后评价'
};
export const INVEST_STAGE_OPTIONS = Object.entries(INVEST_STAGE_MAP).map(([value, label]) => ({
  label,
  value
}));

export const INVEST_STATUS_MAP: Record<InvestStatus, string> = {
  PROGRESS: '推进中',
  PAUSED: '已暂停',
  COMPLETED: '已完成',
  HALTED: '已中止'
};
export const INVEST_STATUS_OPTIONS = Object.entries(INVEST_STATUS_MAP).map(([value, label]) => ({
  label,
  value
}));

export const RESP_GRADE_MAP: Record<RespGrade, string> = {
  A: '优秀',
  B: '良好',
  C: '基本达标',
  D: '待改进'
};
export const RESP_GRADE_OPTIONS = Object.entries(RESP_GRADE_MAP).map(([value, label]) => ({ label, value }));

export const RESEARCH_PHASE_MAP: Record<ResearchPhase, string> = {
  PROPOSE: '立项评审',
  RESEARCH: '调研中',
  DRAFT: '撰写中',
  DELIVERED: '已交付'
};
export const RESEARCH_PHASE_OPTIONS = Object.entries(RESEARCH_PHASE_MAP).map(([value, label]) => ({
  label,
  value
}));

export const RESEARCH_STATUS_MAP: Record<ResearchStatus, string> = {
  ONGOING: '进行中',
  COMPLETED: '已完成',
  SUSPENDED: '已暂停'
};
export const RESEARCH_STATUS_OPTIONS = Object.entries(RESEARCH_STATUS_MAP).map(([value, label]) => ({
  label,
  value
}));

export const DIAG_DIMENSION_MAP: Record<DiagnosisDimension, string> = {
  FINANCE: '财务',
  CUSTOMER: '客户',
  OPERATION: '运营',
  GROWTH: '成长'
};
export const DIAG_DIMENSION_OPTIONS = Object.entries(DIAG_DIMENSION_MAP).map(([value, label]) => ({
  label,
  value
}));

export const ISSUE_PRIORITY_MAP: Record<IssuePriority, string> = {
  HIGH: '高',
  MEDIUM: '中',
  LOW: '低'
};
export const ISSUE_PRIORITY_OPTIONS = Object.entries(ISSUE_PRIORITY_MAP).map(([value, label]) => ({
  label,
  value
}));

export const ISSUE_STATUS_MAP: Record<IssueStatus, string> = {
  OPEN: '待跟踪',
  TRACKING: '跟踪中',
  CLOSED: '已闭环'
};

// ---------------- 内存状态与播种 ----------------

export const stratOpsState = reactive({
  investProjects: [] as InvestProject[],
  econResps: [] as EconResp[],
  researchTopics: [] as ResearchTopic[],
  dimensions: [] as DiagnosisDimensionScore[],
  issues: [] as DiagnosisIssue[]
});

const SEED_INVEST: InvestProject[] = [
  {
    id: 'INV-2026-01',
    code: 'INV-2026-01',
    name: '沿海风光储一体化基地项目',
    field: '新能源',
    stage: 'IMPLEMENT',
    status: 'PROGRESS',
    budget: 186000,
    actual: 172400,
    deviation: -7.3,
    ownerName: '王建国',
    startAt: '2026-02-10',
    postEvalAt: '2027-06-30',
    note: '项目按节点推进，投资控制在预算范围内，造价结余'
  },
  {
    id: 'INV-2026-02',
    code: 'INV-2026-02',
    name: '智能制造产线扩能改造',
    field: '智能制造',
    stage: 'IMPLEMENT',
    status: 'PROGRESS',
    budget: 96000,
    actual: 104200,
    deviation: 8.5,
    ownerName: '李文静',
    startAt: '2026-03-05',
    postEvalAt: '2027-03-31',
    note: '设备选型升级导致投资超概 8.5%，已履行变更审批'
  },
  {
    id: 'INV-2026-03',
    code: 'INV-2026-03',
    name: '数字化中台与数据治理项目',
    field: '数字化',
    stage: 'FEASIBILITY',
    status: 'PROGRESS',
    budget: 42000,
    actual: 18600,
    deviation: 0,
    ownerName: '陈晓峰',
    startAt: '2026-05-18',
    postEvalAt: '2027-12-31',
    note: '可研论证阶段，投资按里程碑分期投放，暂无偏差'
  },
  {
    id: 'INV-2026-04',
    code: 'INV-2026-04',
    name: '海外区域仓配中心建设',
    field: '海外业务',
    stage: 'INIT',
    status: 'PAUSED',
    budget: 68000,
    actual: 12400,
    deviation: 0,
    ownerName: '赵雪梅',
    startAt: '2026-04-22',
    postEvalAt: '2028-06-30',
    note: '当地合规审查未完成，项目暂缓，已投入费用为前期调研支出'
  },
  {
    id: 'INV-2026-05',
    code: 'INV-2026-05',
    name: '新材料中试与产业化基地',
    field: '新材料',
    stage: 'IMPLEMENT',
    status: 'PROGRESS',
    budget: 128000,
    actual: 139600,
    deviation: 9.1,
    ownerName: '刘志远',
    startAt: '2026-01-28',
    postEvalAt: '2027-09-30',
    note: '土建与配套工程超概，偏差 9.1%，需复核概算调整依据'
  },
  {
    id: 'INV-2026-06',
    code: 'INV-2026-06',
    name: '节能环保技改与余热回收',
    field: '绿色低碳',
    stage: 'POST_EVAL',
    status: 'COMPLETED',
    budget: 36000,
    actual: 33800,
    deviation: -6.1,
    ownerName: '郑海涛',
    startAt: '2025-09-10',
    postEvalAt: '2026-08-31',
    note: '项目已投用，后评价显示节能收益达到预期，投资结余'
  },
  {
    id: 'INV-2026-07',
    code: 'INV-2026-07',
    name: '核心供应链仓储网络升级',
    field: '供应链',
    stage: 'FEASIBILITY',
    status: 'PROGRESS',
    budget: 54000,
    actual: 9800,
    deviation: 0,
    ownerName: '张伟民',
    startAt: '2026-06-08',
    postEvalAt: '2027-10-31',
    note: '可研编制中，仓储选址与容量方案正在比选'
  },
  {
    id: 'INV-2026-08',
    code: 'INV-2026-08',
    name: '关键零部件产能配套项目',
    field: '智能制造',
    stage: 'IMPLEMENT',
    status: 'PROGRESS',
    budget: 72000,
    actual: 84600,
    deviation: 17.5,
    ownerName: '周国强',
    startAt: '2026-02-16',
    postEvalAt: '2027-05-31',
    note: '原材料与设备价格上涨，投资超概 17.5%，红标预警'
  },
  {
    id: 'INV-2026-09',
    code: 'INV-2026-09',
    name: '海外并购标的整合尽调项目',
    field: '海外业务',
    stage: 'FEASIBILITY',
    status: 'HALTED',
    budget: 26000,
    actual: 9200,
    deviation: 0,
    ownerName: '孙丽娟',
    startAt: '2026-03-30',
    postEvalAt: '2026-12-31',
    note: '尽调发现标的合规风险超出承受范围，项目中止，前期费用已核销'
  },
  {
    id: 'INV-2026-10',
    code: 'INV-2026-10',
    name: '新能源储能装备制造基地',
    field: '新能源',
    stage: 'IMPLEMENT',
    status: 'PROGRESS',
    budget: 152000,
    actual: 141800,
    deviation: -6.7,
    ownerName: '林晓华',
    startAt: '2026-01-20',
    postEvalAt: '2027-08-31',
    note: '基地建设按期推进，招标节支形成投资结余'
  }
];

const SEED_RESP: EconResp[] = [
  {
    id: 'ER-2026-01',
    code: 'ER-2026-01',
    leaderName: '王建国',
    unit: '新能源事业部',
    period: '2023-2026 任期',
    year: 2026,
    strategyScore: 92,
    opsScore: 88,
    totalScore: 90.2,
    grade: 'A',
    eval: '任期内战略目标推进有力，新能源装机与收入占比达标，经营业绩良好',
    conclusion: '任期战略执行到位，经营指标完成较好，综合评价优秀，同意通过任期经济责任审计结论。',
    concludedAt: '2026-07-05'
  },
  {
    id: 'ER-2026-02',
    code: 'ER-2026-02',
    leaderName: '李文静',
    unit: '智能制造事业部',
    period: '2023-2026 任期',
    year: 2026,
    strategyScore: 85,
    opsScore: 79,
    totalScore: 82.6,
    grade: 'B',
    eval: '战略落地基本达标，产线改造按期完成，收入与成本管控存在改进空间',
    conclusion: '任期履职总体规范，经营指标基本达标，综合评价良好，相关成本管控事项纳入后续跟踪。',
    concludedAt: '2026-07-08'
  },
  {
    id: 'ER-2026-03',
    code: 'ER-2026-03',
    leaderName: '张伟民',
    unit: '供应链管理部',
    period: '2023-2026 任期',
    year: 2026,
    strategyScore: 80,
    opsScore: 76,
    totalScore: 78.4,
    grade: 'B',
    eval: '集中采购与库存压降取得成效，两金占用去化进度略滞后于目标',
    conclusion: '任期内采购管理总体规范，综合评价良好，库存去化与供应商评价事项需持续整改。',
    concludedAt: '2026-06-28'
  },
  {
    id: 'ER-2026-04',
    code: 'ER-2026-04',
    leaderName: '陈晓峰',
    unit: '数字化转型办公室',
    period: '2024-2026 任期',
    year: 2026,
    strategyScore: 83,
    opsScore: 81,
    totalScore: 82.2,
    grade: 'B',
    eval: '数字化平台建设按计划推进，主数据治理与需求变更管理有待加强',
    conclusion: '任期战略任务完成较好，综合评价良好，项目变更留痕与验收标准管理需进一步完善。',
    concludedAt: '2026-07-02'
  },
  {
    id: 'ER-2026-05',
    code: 'ER-2026-05',
    leaderName: '赵雪梅',
    unit: '海外业务部',
    period: '2023-2026 任期',
    year: 2026,
    strategyScore: 74,
    opsScore: 71,
    totalScore: 72.8,
    grade: 'C',
    eval: '海外渠道拓展进度滞后，合规审查与谈判周期超预期，收入目标完成度偏低',
    conclusion: '任期战略推进偏慢，经营指标基本达标，综合评价基本达标，海外合规与渠道建设事项限期改进。',
    concludedAt: null
  },
  {
    id: 'ER-2026-06',
    code: 'ER-2026-06',
    leaderName: '刘志远',
    unit: '技术中心',
    period: '2023-2026 任期',
    year: 2026,
    strategyScore: 88,
    opsScore: 84,
    totalScore: 86.4,
    grade: 'A',
    eval: '研发成果产出突出，新材料中试按期落地，成果转化衔接机制逐步健全',
    conclusion: '任期战略与研发任务完成优秀，综合评价优秀，成果产业化衔接事项按计划推进。',
    concludedAt: '2026-06-30'
  },
  {
    id: 'ER-2026-07',
    code: 'ER-2026-07',
    leaderName: '孙丽娟',
    unit: '财务部',
    period: '2023-2026 任期',
    year: 2026,
    strategyScore: 81,
    opsScore: 86,
    totalScore: 83.0,
    grade: 'B',
    eval: '预算与成本管控体系健全，财务共享与流程标准化建设成效明显',
    conclusion: '任期财务履职规范，综合评价良好，成本费用压降目标需在下一任期持续巩固。',
    concludedAt: '2026-06-25'
  },
  {
    id: 'ER-2026-08',
    code: 'ER-2026-08',
    leaderName: '周国强',
    unit: '风险合规部',
    period: '2023-2026 任期',
    year: 2026,
    strategyScore: 86,
    opsScore: 83,
    totalScore: 84.8,
    grade: 'B',
    eval: '风险合规体系完善，三级风险目录修订完成，合规培训覆盖到位',
    conclusion: '任期风险合规管理履职到位，综合评价良好，风险监测预警机制需持续迭代。',
    concludedAt: '2026-07-10'
  },
  {
    id: 'ER-2026-09',
    code: 'ER-2026-09',
    leaderName: '郑海涛',
    unit: '运营管理部',
    period: '2023-2026 任期',
    year: 2026,
    strategyScore: 72,
    opsScore: 75,
    totalScore: 73.8,
    grade: 'C',
    eval: '节能改造进度偏慢，单位产值能耗下降目标完成度不足',
    conclusion: '任期经营指标基本达标，综合评价基本达标，绿色低碳项目推进节奏需加快并明确节点责任。',
    concludedAt: null
  },
  {
    id: 'ER-2026-10',
    code: 'ER-2026-10',
    leaderName: '林晓华',
    unit: '区域子公司（华南）',
    period: '2024-2026 任期',
    year: 2026,
    strategyScore: 68,
    opsScore: 66,
    totalScore: 67.2,
    grade: 'D',
    eval: '市场拓展与经营改善未达预期，关键经营指标低于任期目标，管理短板较明显',
    conclusion: '任期战略目标完成不足，经营指标待改进，综合评价待改进，要求限期提交整改方案并跟踪复核。',
    concludedAt: null
  }
];

const SEED_RESEARCH: ResearchTopic[] = [
  {
    id: 'RES-2026-01',
    code: 'RES-2026-01',
    name: '新能源行业“十五五”发展趋势与政策研判',
    field: '行业趋势',
    ownerName: '王建国',
    phase: 'DELIVERED',
    outputForm: '研究报告',
    status: 'COMPLETED',
    summary: '梳理新能源装机、电价机制与消纳政策走向，形成“十五五”业务布局建议与重点机会清单。',
    startedAt: '2026-01-15',
    deliveredAt: '2026-04-20'
  },
  {
    id: 'RES-2026-02',
    code: 'RES-2026-02',
    name: '主要竞争对手产能布局与价格策略分析',
    field: '竞争格局',
    ownerName: '李文静',
    phase: 'DRAFT',
    outputForm: '专题简报',
    status: 'ONGOING',
    summary: '对标主要同业产能、客户结构与报价区间，识别价格竞争压力与差异化空间，简报成稿中。',
    startedAt: '2026-03-08',
    deliveredAt: null
  },
  {
    id: 'RES-2026-03',
    code: 'RES-2026-03',
    name: '储能技术路线演进与产业化适用性研究',
    field: '技术路线',
    ownerName: '刘志远',
    phase: 'RESEARCH',
    outputForm: '数据白皮书',
    status: 'ONGOING',
    summary: '对比电化学储能、压缩空气等技术路线成本与寿命指标，评估公司场景下的适用性与布局节奏。',
    startedAt: '2026-04-12',
    deliveredAt: null
  },
  {
    id: 'RES-2026-04',
    code: 'RES-2026-04',
    name: '海外重点市场准入合规与贸易政策研究',
    field: '政策环境',
    ownerName: '赵雪梅',
    phase: 'RESEARCH',
    outputForm: '研究报告',
    status: 'ONGOING',
    summary: '调研东南亚、中东区域市场准入、关税与合规要求，形成出海风险清单与渠道合作建议。',
    startedAt: '2026-05-06',
    deliveredAt: null
  },
  {
    id: 'RES-2026-05',
    code: 'RES-2026-05',
    name: '数字化转型商业模式与价值变现路径研究',
    field: '商业模式',
    ownerName: '陈晓峰',
    phase: 'PROPOSE',
    outputForm: '决策建议',
    status: 'ONGOING',
    summary: '评估数据产品化、平台化服务等模式的收入潜力与投入节奏，为数字化投入决策提供依据。',
    startedAt: '2026-06-18',
    deliveredAt: null
  },
  {
    id: 'RES-2026-06',
    code: 'RES-2026-06',
    name: '原材料价格波动与供应链安全应对研究',
    field: '行业趋势',
    ownerName: '张伟民',
    phase: 'DELIVERED',
    outputForm: '专题简报',
    status: 'COMPLETED',
    summary: '分析主要原材料价格周期与供应集中度，提出备选供应商、锁价与库存策略组合建议。',
    startedAt: '2026-02-20',
    deliveredAt: '2026-05-15'
  },
  {
    id: 'RES-2026-07',
    code: 'RES-2026-07',
    name: '智能制造场景下的自动化与人机协同研究',
    field: '技术路线',
    ownerName: '李文静',
    phase: 'DRAFT',
    outputForm: '研究报告',
    status: 'ONGOING',
    summary: '梳理产线自动化改造案例与投入产出指标，形成分阶段改造路线图与优先级建议。',
    startedAt: '2026-04-25',
    deliveredAt: null
  },
  {
    id: 'RES-2026-08',
    code: 'RES-2026-08',
    name: '绿色低碳政策约束下的产品竞争力研究',
    field: '政策环境',
    ownerName: '郑海涛',
    phase: 'PROPOSE',
    outputForm: '决策建议',
    status: 'SUSPENDED',
    summary: '结合能耗双控与碳足迹要求评估产品合规成本，课题待政策口径进一步明确后恢复。',
    startedAt: '2026-05-30',
    deliveredAt: null
  },
  {
    id: 'RES-2026-09',
    code: 'RES-2026-09',
    name: '客户结构与下游需求景气度跟踪研究',
    field: '竞争格局',
    ownerName: '林晓华',
    phase: 'RESEARCH',
    outputForm: '数据白皮书',
    status: 'ONGOING',
    summary: '按下游行业跟踪订单与开工率变化，识别需求疲软领域与增购机会，形成季度景气跟踪。',
    startedAt: '2026-06-02',
    deliveredAt: null
  },
  {
    id: 'RES-2026-10',
    code: 'RES-2026-10',
    name: '新材料产业化场景与客户对接研究',
    field: '商业模式',
    ownerName: '刘志远',
    phase: 'DELIVERED',
    outputForm: '研究报告',
    status: 'COMPLETED',
    summary: '梳理新材料中试成果可对接的下游场景与潜在客户，形成产业化落地优先级建议。',
    startedAt: '2026-01-28',
    deliveredAt: '2026-04-30'
  }
];

const SEED_DIMENSIONS: DiagnosisDimensionScore[] = [
  {
    key: 'FINANCE',
    name: '财务',
    score: 84,
    target: 90,
    note: '盈利与周转指标基本达标，两金占用与成本费用率仍有改善空间'
  },
  { key: 'CUSTOMER', name: '客户', score: 78, target: 85, note: '重点客户稳定性较好，海外与新领域客户拓展进度偏慢' },
  {
    key: 'OPERATION',
    name: '运营',
    score: 81,
    target: 85,
    note: '生产与供应链运营总体平稳，库存与质量追溯环节存在短板'
  },
  { key: 'GROWTH', name: '成长', score: 76, target: 82, note: '新业务与新产品储备不足，研发成果转化节奏需加快' }
];

const SEED_ISSUES: DiagnosisIssue[] = [
  {
    id: 'DIA-2026-01',
    code: 'DIA-2026-01',
    dimension: 'FINANCE',
    problem: '两金占用规模高于任期目标，去化进度滞后',
    rootCause: '库存与应收账款责任分解不足，考核约束偏弱',
    suggestion: '建立两金占用分部门压降台账，纳入季度经营考核',
    priority: 'HIGH',
    status: 'TRACKING',
    foundAt: '2026-06-10'
  },
  {
    id: 'DIA-2026-02',
    code: 'DIA-2026-02',
    dimension: 'FINANCE',
    problem: '成本费用率高于目标值，非生产性支出压降不足',
    rootCause: '预算分解偏粗，费用归口管理与审批标准不够细化',
    suggestion: '细化费用预算归口与分级审批，定期通报费用执行偏差',
    priority: 'MEDIUM',
    status: 'OPEN',
    foundAt: '2026-06-18'
  },
  {
    id: 'DIA-2026-03',
    code: 'DIA-2026-03',
    dimension: 'CUSTOMER',
    problem: '海外客户拓展进度滞后于战略目标',
    rootCause: '渠道体系与本地合规能力建设不足，投入节奏偏慢',
    suggestion: '明确海外区域渠道建设节点，配置本地化合规与商务资源',
    priority: 'HIGH',
    status: 'OPEN',
    foundAt: '2026-06-22'
  },
  {
    id: 'DIA-2026-04',
    code: 'DIA-2026-04',
    dimension: 'CUSTOMER',
    problem: '下游部分行业订单景气度走弱，客户结构偏集中',
    rootCause: '行业分散布局不足，对单一客户与行业依赖度较高',
    suggestion: '拓展新行业与新客户群体，制定客户结构优化清单',
    priority: 'MEDIUM',
    status: 'TRACKING',
    foundAt: '2026-06-28'
  },
  {
    id: 'DIA-2026-05',
    code: 'DIA-2026-05',
    dimension: 'OPERATION',
    problem: '在制品库存周转偏慢，盘点频次不足',
    rootCause: '物料分类管理不细，生产批次与台账联动不够',
    suggestion: '按物料 ABC 分类设定盘点周期，提升高频物料盘点频次',
    priority: 'MEDIUM',
    status: 'OPEN',
    foundAt: '2026-07-02'
  },
  {
    id: 'DIA-2026-06',
    code: 'DIA-2026-06',
    dimension: 'OPERATION',
    problem: '质量异常追溯记录分散，闭环台账不健全',
    rootCause: '质量问题处理流程缺少统一台账与复核时限要求',
    suggestion: '建立质量异常闭环台账，明确责任部门与复核时限',
    priority: 'MEDIUM',
    status: 'TRACKING',
    foundAt: '2026-07-05'
  },
  {
    id: 'DIA-2026-07',
    code: 'DIA-2026-07',
    dimension: 'GROWTH',
    problem: '新业务收入占比提升缓慢，战略储备项目不足',
    rootCause: '业务组合规划与资源投放节奏衔接不够紧密',
    suggestion: '滚动更新战略储备项目清单，明确各板块新业务投入节点',
    priority: 'HIGH',
    status: 'OPEN',
    foundAt: '2026-07-08'
  },
  {
    id: 'DIA-2026-08',
    code: 'DIA-2026-08',
    dimension: 'GROWTH',
    problem: '研发成果向产业化转化的衔接机制偏弱',
    rootCause: '研发与产业化部门之间缺少固定的成果评审衔接机制',
    suggestion: '建立成果转化季度评审机制，明确产业化衔接责任部门',
    priority: 'MEDIUM',
    status: 'TRACKING',
    foundAt: '2026-07-10'
  },
  {
    id: 'DIA-2026-09',
    code: 'DIA-2026-09',
    dimension: 'FINANCE',
    problem: '部分投资项目超概，投资偏差分析跟踪不及时',
    rootCause: '概算调整与变更审批留痕不足，偏差预警节点偏后',
    suggestion: '建立投资偏差月度分析机制，超概变更及时履行审批留痕',
    priority: 'HIGH',
    status: 'OPEN',
    foundAt: '2026-07-12'
  },
  {
    id: 'DIA-2026-10',
    code: 'DIA-2026-10',
    dimension: 'OPERATION',
    problem: '核心系统数据标准不统一，影响运营分析时效',
    rootCause: '历史系统主数据治理滞后，数据口径缺少统一维护机制',
    suggestion: '推进主数据治理，统一核心指标口径并纳入系统配置管理',
    priority: 'LOW',
    status: 'CLOSED',
    foundAt: '2026-05-30'
  }
];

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

let seq = 2000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

export function resetStratOpsDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  stratOpsState.investProjects = clone(SEED_INVEST);
  stratOpsState.econResps = clone(SEED_RESP);
  stratOpsState.researchTopics = clone(SEED_RESEARCH);
  stratOpsState.dimensions = clone(SEED_DIMENSIONS);
  stratOpsState.issues = clone(SEED_ISSUES);
}

resetStratOpsDemo();

// ---------------- 投资审计 ----------------

export function investPage(params: {
  field?: string | null;
  stage?: InvestStage | null;
  status?: InvestStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<InvestProject> {
  const text = kw(params.keyword);
  const list = stratOpsState.investProjects.filter(p => {
    if (params.field && p.field !== params.field) return false;
    if (params.stage && p.stage !== params.stage) return false;
    if (params.status && p.status !== params.status) return false;
    if (text && ![p.name, p.field, p.ownerName, p.note].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function investDetail(id: string): InvestProject {
  const item = stratOpsState.investProjects.find(p => p.id === id);
  if (!item) throw new Error('AUD-STRAT-404 投资项目不存在');
  return { ...item };
}

export function investCreate(cmd: {
  name: string;
  field: string;
  stage: InvestStage;
  budget: number;
  actual: number;
  ownerName: string;
  startAt: string;
  note: string;
}): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-STRAT-400 项目名称不能为空');
  if (!cmd.field.trim()) throw new Error('AUD-STRAT-400 投资领域不能为空');
  const budget = Number(cmd.budget);
  const actual = Number(cmd.actual);
  if (Number.isNaN(budget) || budget <= 0) throw new Error('AUD-STRAT-400 预算投资额必须为正数');
  const deviation = budget > 0 && !Number.isNaN(actual) ? Math.round(((actual - budget) / budget) * 1000) / 10 : 0;
  const id = uid('inv');
  const seqNo = String(stratOpsState.investProjects.length + 1).padStart(2, '0');
  stratOpsState.investProjects.unshift({
    id,
    code: `INV-2026-${seqNo}`,
    name,
    field: cmd.field.trim(),
    stage: cmd.stage || 'INIT',
    status: 'PROGRESS',
    budget,
    actual: Number.isNaN(actual) ? 0 : actual,
    deviation,
    ownerName: cmd.ownerName.trim() || '未指定',
    startAt: cmd.startAt || demoToday(),
    postEvalAt: demoYearLater(),
    note: cmd.note.trim() || '新增投资项目待可研论证'
  });
  return id;
}

// ---------------- 战略经济责任审计 ----------------

export function econRespPage(params: {
  year?: number | null;
  grade?: RespGrade | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<EconResp> {
  const text = kw(params.keyword);
  const list = stratOpsState.econResps.filter(r => {
    if (params.year && Number(r.year) !== Number(params.year)) return false;
    if (params.grade && r.grade !== params.grade) return false;
    if (text && ![r.leaderName, r.unit, r.period, r.eval].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function econRespDetail(id: string): EconResp {
  const item = stratOpsState.econResps.find(r => r.id === id);
  if (!item) throw new Error('AUD-STRAT-404 经济责任考核记录不存在');
  return { ...item };
}

function verdictText(grade: RespGrade): string {
  if (grade === 'D') {
    return '任期战略目标完成不足，经营指标待改进，综合评价待改进，要求限期提交整改方案并跟踪复核。';
  }
  if (grade === 'C') {
    return '任期经营指标基本达标，综合评价基本达标，相关短板事项列入后续跟踪并限期改进。';
  }
  if (grade === 'B') {
    return '任期履职总体规范，经营指标基本达标，综合评价良好，相关改进事项纳入后续跟踪。';
  }
  return '任期战略执行到位，经营指标完成较好，综合评价优秀，同意通过任期经济责任审计结论。';
}

export function econRespConclude(id: string): EconResp {
  const item = stratOpsState.econResps.find(r => r.id === id);
  if (!item) throw new Error('AUD-STRAT-404 经济责任考核记录不存在');
  if (item.conclusion) {
    throw new Error('AUD-STRAT-409 该任期评价结论已生成，不可重复操作');
  }
  item.conclusion = verdictText(item.grade);
  item.concludedAt = demoToday();
  return { ...item };
}

// ---------------- 战略研究 ----------------

export function researchPage(params: {
  field?: string | null;
  status?: ResearchStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<ResearchTopic> {
  const text = kw(params.keyword);
  const list = stratOpsState.researchTopics.filter(t => {
    if (params.field && t.field !== params.field) return false;
    if (params.status && t.status !== params.status) return false;
    if (text && ![t.name, t.field, t.ownerName, t.outputForm, t.summary].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function researchDetail(id: string): ResearchTopic {
  const item = stratOpsState.researchTopics.find(t => t.id === id);
  if (!item) throw new Error('AUD-STRAT-404 研究课题不存在');
  return { ...item };
}

export function researchCreate(cmd: {
  name: string;
  field: string;
  ownerName: string;
  outputForm: string;
  summary: string;
}): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-STRAT-400 课题名称不能为空');
  if (!cmd.field.trim()) throw new Error('AUD-STRAT-400 研究领域不能为空');
  const id = uid('res');
  const seqNo = String(stratOpsState.researchTopics.length + 1).padStart(2, '0');
  stratOpsState.researchTopics.unshift({
    id,
    code: `RES-2026-${seqNo}`,
    name,
    field: cmd.field.trim(),
    ownerName: cmd.ownerName.trim() || '未指定',
    phase: 'PROPOSE',
    outputForm: cmd.outputForm.trim() || '研究报告',
    status: 'ONGOING',
    summary: cmd.summary.trim() || '课题研究内容待补充',
    startedAt: demoToday(),
    deliveredAt: null
  });
  return id;
}

export function researchSubmit(id: string, summary: string): ResearchTopic {
  const item = stratOpsState.researchTopics.find(t => t.id === id);
  if (!item) throw new Error('AUD-STRAT-404 研究课题不存在');
  if (item.status === 'COMPLETED') throw new Error('AUD-STRAT-409 课题成果已提交，不可重复提交');
  item.phase = 'DELIVERED';
  item.status = 'COMPLETED';
  item.summary = summary.trim() || item.summary;
  item.deliveredAt = demoToday();
  return { ...item };
}

// ---------------- 战略诊断 ----------------

export function diagnosisDimensions(): DiagnosisDimensionScore[] {
  return stratOpsState.dimensions.map(d => ({ ...d }));
}

export function diagnosisIssuePage(params: {
  dimension?: DiagnosisDimension | null;
  priority?: IssuePriority | null;
  status?: IssueStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<DiagnosisIssue> {
  const text = kw(params.keyword);
  const list = stratOpsState.issues.filter(i => {
    if (params.dimension && i.dimension !== params.dimension) return false;
    if (params.priority && i.priority !== params.priority) return false;
    if (params.status && i.status !== params.status) return false;
    if (text && ![i.problem, i.rootCause, i.suggestion].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function diagnosisIssueDetail(id: string): DiagnosisIssue {
  const item = stratOpsState.issues.find(i => i.id === id);
  if (!item) throw new Error('AUD-STRAT-404 诊断问题不存在');
  return { ...item };
}

export function diagnosisRerun(): DiagnosisDimensionScore[] {
  // 内存操作：模拟重新发起诊断，在种子得分附近小幅波动，保持在目标值区间内
  stratOpsState.dimensions = stratOpsState.dimensions.map(d => {
    const delta = Math.round((Math.random() - 0.4) * 4);
    const score = Math.min(98, Math.max(60, d.score + delta));
    return { ...d, score };
  });
  return stratOpsState.dimensions.map(d => ({ ...d }));
}

export function diagnosisIssueStatus(id: string, status: IssueStatus): void {
  const item = stratOpsState.issues.find(i => i.id === id);
  if (!item) throw new Error('AUD-STRAT-404 诊断问题不存在');
  if (!['OPEN', 'TRACKING', 'CLOSED'].includes(status)) throw new Error('AUD-STRAT-400 问题状态取值非法');
  item.status = status;
}

// ============================================================================
// 20261227-C10 深度补齐：投资 / 经济责任 / 研究课题 / 诊断问题与维度的增改删、流转。
// 仅改写前端演示内存库，刷新后由 resetStratOpsDemo 复位；新增 ID 使用 c10- 前缀，不动既有种子 ID。
// ============================================================================

function c10Id(prefix: string): string {
  return `${prefix}-c10-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4).toString(36)}`;
}

// ---- 投资项目 ----

export interface InvestUpdateCmd {
  name: string;
  field: string;
  stage: InvestStage;
  status: InvestStatus;
  budget: number;
  actual: number;
  ownerName: string;
  startAt: string;
  postEvalAt: string;
  note: string;
}

export function investUpdate(id: string, cmd: InvestUpdateCmd): void {
  const p = stratOpsState.investProjects.find(x => x.id === id);
  if (!p) throw new Error('投资项目不存在');
  if (!cmd.name.trim()) throw new Error('项目名称不能为空');
  const budget = Number(cmd.budget);
  const actual = Number(cmd.actual);
  if (!Number.isFinite(budget) || budget <= 0) throw new Error('预算投资额必须为正数');
  const deviation = Number.isFinite(actual) ? Math.round(((actual - budget) / budget) * 1000) / 10 : 0;
  Object.assign(p, {
    name: cmd.name.trim(),
    field: cmd.field.trim() || p.field,
    stage: cmd.stage,
    status: cmd.status,
    budget,
    actual: Number.isFinite(actual) ? actual : 0,
    deviation,
    ownerName: cmd.ownerName.trim() || p.ownerName,
    startAt: cmd.startAt || p.startAt,
    postEvalAt: cmd.postEvalAt || p.postEvalAt,
    note: cmd.note.trim()
  });
}

export function investRemove(id: string): void {
  const idx = stratOpsState.investProjects.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('投资项目不存在');
  stratOpsState.investProjects.splice(idx, 1);
}

export function investStatus(id: string, status: InvestStatus): void {
  const p = stratOpsState.investProjects.find(x => x.id === id);
  if (!p) throw new Error('投资项目不存在');
  p.status = status;
}

// ---- 经济责任 ----

export interface EconRespCmd {
  leaderName: string;
  unit: string;
  period: string;
  year: number;
  strategyScore: number;
  opsScore: number;
  grade: RespGrade;
  eval: string;
  conclusion: string;
}

function calcTotal(strategyScore: number, opsScore: number): number {
  return Math.round(((Number(strategyScore) || 0) * 0.6 + (Number(opsScore) || 0) * 0.4) * 10) / 10;
}

export function econRespCreate(cmd: EconRespCmd): string {
  if (!cmd.leaderName.trim()) throw new Error('请填写领导人员姓名');
  if (!cmd.unit.trim()) throw new Error('请填写所在单位');
  const id = c10Id('er');
  stratOpsState.econResps.unshift({
    id,
    code: `ER-C10-${String(stratOpsState.econResps.length + 1).padStart(2, '0')}`,
    leaderName: cmd.leaderName.trim(),
    unit: cmd.unit.trim(),
    period: cmd.period.trim() || '2023-2026 任期',
    year: Number(cmd.year) || 2026,
    strategyScore: Number(cmd.strategyScore) || 0,
    opsScore: Number(cmd.opsScore) || 0,
    totalScore: calcTotal(cmd.strategyScore, cmd.opsScore),
    grade: cmd.grade,
    eval: cmd.eval.trim(),
    conclusion: cmd.conclusion.trim(),
    concludedAt: cmd.conclusion.trim() ? demoToday() : null
  });
  return id;
}

export function econRespUpdate(id: string, cmd: EconRespCmd): void {
  const r = stratOpsState.econResps.find(x => x.id === id);
  if (!r) throw new Error('经济责任考核记录不存在');
  if (r.concludedAt) throw new Error('已出具结论的记录为只读台账，不可编辑');
  Object.assign(r, {
    leaderName: cmd.leaderName.trim() || r.leaderName,
    unit: cmd.unit.trim() || r.unit,
    period: cmd.period.trim() || r.period,
    year: Number(cmd.year) || r.year,
    strategyScore: Number(cmd.strategyScore) || 0,
    opsScore: Number(cmd.opsScore) || 0,
    totalScore: calcTotal(cmd.strategyScore, cmd.opsScore),
    grade: cmd.grade,
    eval: cmd.eval.trim(),
    conclusion: cmd.conclusion.trim(),
    concludedAt: cmd.conclusion.trim() ? demoToday() : null
  });
}

export function econRespRemove(id: string): void {
  const idx = stratOpsState.econResps.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('经济责任考核记录不存在');
  stratOpsState.econResps.splice(idx, 1);
}

// ---- 研究课题 ----

export interface ResearchUpdateCmd {
  name: string;
  field: string;
  ownerName: string;
  outputForm: string;
  phase: ResearchPhase;
  status: ResearchStatus;
  summary: string;
}

export function researchUpdate(id: string, cmd: ResearchUpdateCmd): void {
  const t = stratOpsState.researchTopics.find(x => x.id === id);
  if (!t) throw new Error('研究课题不存在');
  if (!cmd.name.trim()) throw new Error('课题名称不能为空');
  Object.assign(t, {
    name: cmd.name.trim(),
    field: cmd.field.trim() || t.field,
    ownerName: cmd.ownerName.trim() || t.ownerName,
    outputForm: cmd.outputForm.trim() || t.outputForm,
    phase: cmd.phase,
    status: cmd.status,
    summary: cmd.summary.trim(),
    deliveredAt: cmd.status === 'COMPLETED' ? t.deliveredAt || demoToday() : null
  });
}

export function researchRemove(id: string): void {
  const idx = stratOpsState.researchTopics.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('研究课题不存在');
  stratOpsState.researchTopics.splice(idx, 1);
}

// ---- 战略诊断 ----

export interface DiagnosisIssueCmd {
  dimension: DiagnosisDimension;
  problem: string;
  rootCause: string;
  suggestion: string;
  priority: IssuePriority;
  status: IssueStatus;
}

export function diagnosisIssueCreate(cmd: DiagnosisIssueCmd): string {
  if (!cmd.problem.trim()) throw new Error('请填写诊断问题');
  const id = c10Id('dia');
  stratOpsState.issues.unshift({
    id,
    code: `DIA-C10-${String(stratOpsState.issues.length + 1).padStart(2, '0')}`,
    dimension: cmd.dimension,
    problem: cmd.problem.trim(),
    rootCause: cmd.rootCause.trim() || '待分析',
    suggestion: cmd.suggestion.trim() || '待提出改进建议',
    priority: cmd.priority,
    status: cmd.status || 'OPEN',
    foundAt: demoToday()
  });
  return id;
}

export function diagnosisIssueUpdate(id: string, cmd: DiagnosisIssueCmd): void {
  const i = stratOpsState.issues.find(x => x.id === id);
  if (!i) throw new Error('诊断问题不存在');
  if (!cmd.problem.trim()) throw new Error('诊断问题不能为空');
  Object.assign(i, {
    dimension: cmd.dimension,
    problem: cmd.problem.trim(),
    rootCause: cmd.rootCause.trim(),
    suggestion: cmd.suggestion.trim(),
    priority: cmd.priority,
    status: cmd.status
  });
}

export function diagnosisIssueRemove(id: string): void {
  const idx = stratOpsState.issues.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('诊断问题不存在');
  stratOpsState.issues.splice(idx, 1);
}

export interface DimensionUpdateCmd {
  score: number;
  target: number;
  note: string;
}

export function diagnosisDimensionUpdate(key: DiagnosisDimension, cmd: DimensionUpdateCmd): void {
  const d = stratOpsState.dimensions.find(x => x.key === key);
  if (!d) throw new Error('诊断维度不存在');
  const s = Math.min(100, Math.max(0, Number(cmd.score) || 0));
  const t = Math.min(100, Math.max(0, Number(cmd.target) || 0));
  Object.assign(d, { score: s, target: t, note: cmd.note.trim() });
}
