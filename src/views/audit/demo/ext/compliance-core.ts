/**
 * 20261225-chenweihua：FE-W15 合规治理 / 义务库 / 合规风险点 / 法规变更 / 合规审查 演示内存库（reactive）。
 * 类型与种子数据内置；演示态新增 / 勾选 / 意见书 / 签批 / 驳回 / 影响评估矩阵生成任务等操作实时改写本内存库，
 * resetComplianceCoreDemo() 复位。页面只经 api/compliance-core-ext-api.ts 访问，不直接 import 本模块。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

// ---------------- 枚举与类型 ----------------

export type OrgRoleType = 'COMMITTEE' | 'COO' | 'LIAISON';
export type ObligationSource = 'LAW' | 'REGULATION' | 'STANDARD' | 'INTERNAL';
export type EffectiveStatus = 'EFFECTIVE' | 'REPEALED' | 'UPDATING';
export type RiskCategory = 'MARKET' | 'SAFETY' | 'QUALITY' | 'LABOR' | 'TAX' | 'IP' | 'PARTNER' | 'INDUSTRY';
export type RiskLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type ImpactLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type LawStatus = 'TRACKING' | 'ASSESSED' | 'IN_REMEDIATION' | 'CLOSED';
export type ReviewType = 'STD' | 'CONTRACT' | 'DECISION' | 'BID' | 'INVESTMENT' | 'NEW_BIZ' | 'OTHER';
export type ReviewStage = 'ACCEPTED' | 'REVIEWING' | 'APPROVED' | 'FEEDBACK';
export type ReviewConclusion = 'PASS' | 'CONDITIONAL' | 'REJECTED';

export interface ComplianceOrg {
  id: string;
  code: string;
  roleType: OrgRoleType;
  orgName: string;
  personName: string;
  title: string;
  department: string;
  duties: string;
  contact: string;
  status: 'ACTIVE' | 'INACTIVE';
  sinceDate: string;
}

export interface CompliancePlanMilestone {
  name: string;
  planDate: string;
  status: 'DONE' | 'IN_PROGRESS' | 'PENDING' | 'OVERDUE';
}

export interface CompliancePlan {
  id: string;
  code: string;
  year: number;
  title: string;
  ownerName: string;
  startDate: string;
  endDate: string;
  // 20261226：gov.vue 的 PLAN_STATUS_MAP 已支持 PENDING（待启动），状态联合类型补齐
  status: 'PLANNING' | 'PENDING' | 'IN_PROGRESS' | 'DONE' | 'OVERDUE';
  progress: number;
  milestones: CompliancePlanMilestone[];
  remark: string;
}

export interface ComplianceGoal {
  id: string;
  code: string;
  name: string;
  specific: string;
  measurable: string;
  achievable: string;
  relevant: string;
  timeBound: string;
  progress: number;
  ownerName: string;
  period: string;
  status: 'ON_TRACK' | 'AT_RISK' | 'DONE';
}

export interface ObligationChain {
  obligationId: string;
  obligationName: string;
  stdName: string | null;
  processName: string | null;
  controlName: string | null;
  controlId: string | null;
  riskName: string | null;
  riskId: string | null;
}

export interface ComplianceObligation {
  id: string;
  code: string;
  sourceType: ObligationSource;
  sourceName: string;
  articleNo: string;
  title: string;
  requirementText: string;
  effectiveStatus: EffectiveStatus;
  issueDate: string;
  effectiveDate: string;
  ownerDept: string;
  reviewCycle: string;
  mapped: boolean;
  chain: ObligationChain | null;
}

export interface RiskControlRef {
  controlId: string;
  controlName: string;
}

export interface RiskAssessment {
  assessPeriod: string;
  conclusion: string;
  assessorName: string;
  assessedAt: string;
}

export interface ComplianceRiskPoint {
  id: string;
  code: string;
  category: RiskCategory;
  name: string;
  description: string;
  inherentScore: number;
  residualScore: number;
  level: RiskLevel;
  ownerName: string;
  status: 'OPEN' | 'MITIGATED' | 'CLOSED';
  controls: RiskControlRef[];
  assessment: RiskAssessment | null;
}

export interface LawRemediationTask {
  id: string;
  title: string;
  ownerName: string;
  dueDate: string;
  status: 'TODO' | 'IN_PROGRESS' | 'DONE';
}

export interface LawImpactMatrix {
  std: boolean;
  process: boolean;
  control: boolean;
  contract: boolean;
  system: boolean;
  post: boolean;
  training: boolean;
}

export interface LawChange {
  id: string;
  code: string;
  lawName: string;
  issuer: string;
  issueDate: string;
  effectiveDate: string;
  impactLevel: ImpactLevel;
  title: string;
  summary: string;
  status: LawStatus;
  matrix: LawImpactMatrix;
  tasks: LawRemediationTask[];
}

export interface ReviewChecklistItem {
  id: string;
  title: string;
  checked: boolean;
  note: string;
}

export interface MatchedObligation {
  obligationId: string;
  code: string;
  title: string;
  articleNo: string;
}

export interface ReviewOpinion {
  conclusion: ReviewConclusion | null;
  citedObligationIds: string[];
  suggestion: string;
}

export interface ReviewSignoff {
  signerName: string;
  signedAt: string;
  remark: string;
}

export interface ComplianceReview {
  id: string;
  code: string;
  reviewType: ReviewType;
  title: string;
  applicantName: string;
  dept: string;
  submitDate: string;
  subject: string;
  stage: ReviewStage;
  checklist: ReviewChecklistItem[];
  matched: MatchedObligation[];
  opinion: ReviewOpinion;
  signoff: ReviewSignoff | null;
  createdAt: string;
}

export interface ObligationQuery {
  sourceType?: ObligationSource;
  effectiveStatus?: EffectiveStatus;
  keyword?: string;
  unmappedOnly?: boolean;
  pageNum?: number;
  pageSize?: number;
}

export interface RiskPointQuery {
  category?: RiskCategory;
  level?: RiskLevel;
  keyword?: string;
  year?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface ReviewQuery {
  reviewType?: ReviewType;
  status?: ReviewStage;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

// ---------------- 种子 ----------------

const today = dayjs().format('YYYY-MM-DD');
const fmt = (d: dayjs.Dayjs): string => d.format('YYYY-MM-DD');

const seedOrgs = (): ComplianceOrg[] => [
  {
    id: 'ORG-01',
    code: 'CMP-ORG-01',
    roleType: 'COMMITTEE',
    orgName: '合规管理委员会',
    personName: '陈志远',
    title: '委员会主任 / 首席合规官',
    department: '合规与法务部',
    duties: '审定合规战略与年度计划，审议重大合规风险与审查结论，协调跨部门合规资源。',
    contact: '内线 8001',
    status: 'ACTIVE',
    sinceDate: '2025-01-01'
  },
  {
    id: 'ORG-02',
    code: 'CMP-ORG-02',
    roleType: 'COO',
    orgName: '合规办公室',
    personName: '林慧敏',
    title: '首席合规官（CCO）',
    department: '合规与法务部',
    duties: '牵头合规义务梳理、风险监测、审查组织与整改跟踪，向委员会汇报合规运行情况。',
    contact: '内线 8002',
    status: 'ACTIVE',
    sinceDate: '2025-01-01'
  },
  {
    id: 'ORG-03',
    code: 'CMP-ORG-03',
    roleType: 'LIAISON',
    orgName: '财务部合规联络员',
    personName: '黄静',
    title: '财务合规联络员',
    department: '财务部',
    duties: '对接税务、资金与核算合规事项，反馈财务环节风险线索与整改进展。',
    contact: '内线 8101',
    status: 'ACTIVE',
    sinceDate: '2025-03-01'
  },
  {
    id: 'ORG-04',
    code: 'CMP-ORG-04',
    roleType: 'LIAISON',
    orgName: '采购中心合规联络员',
    personName: '何伟',
    title: '采购合规联络员',
    department: '采购中心',
    duties: '跟踪招投标与供应商准入合规要求，反馈围标串标、关联交易风险线索。',
    contact: '内线 8102',
    status: 'ACTIVE',
    sinceDate: '2025-03-01'
  },
  {
    id: 'ORG-05',
    code: 'CMP-ORG-05',
    roleType: 'LIAISON',
    orgName: '人力资源部合规联络员',
    personName: '周倩',
    title: '用工合规联络员',
    department: '人力资源部',
    duties: '跟踪劳动用工、竞业限制与个人信息保护合规要求，反馈用工争议与培训需求。',
    contact: '内线 8103',
    status: 'ACTIVE',
    sinceDate: '2025-03-01'
  },
  {
    id: 'ORG-06',
    code: 'CMP-ORG-06',
    roleType: 'LIAISON',
    orgName: '法务部合规联络员',
    personName: '吴迪',
    title: '法务合规联络员',
    department: '法务部',
    duties: '维护合同与制度条款的合规口径，配合外部律师处理诉讼与合规调查事项。',
    contact: '内线 8104',
    status: 'ACTIVE',
    sinceDate: '2025-06-01'
  },
  {
    id: 'ORG-07',
    code: 'CMP-ORG-07',
    roleType: 'LIAISON',
    orgName: '信息技术部合规联络员',
    personName: '郑凯',
    title: '数据与系统合规联络员',
    department: '信息技术部',
    duties: '跟踪网络安全、数据出境与系统权限合规要求，反馈系统控制与日志审计线索。',
    contact: '内线 8105',
    status: 'ACTIVE',
    sinceDate: '2025-06-01'
  },
  {
    id: 'ORG-08',
    code: 'CMP-ORG-08',
    roleType: 'LIAISON',
    orgName: '市场部合规联络员',
    personName: '苏蕾',
    title: '市场宣传合规联络员',
    department: '市场部',
    duties: '跟踪广告宣传、价格与反不正当竞争合规要求，反馈营销物料与渠道合作风险。',
    contact: '内线 8106',
    status: 'INACTIVE',
    sinceDate: '2025-09-01'
  }
];

const seedPlans = (): CompliancePlan[] => [
  {
    id: 'PLN-01',
    code: 'CMP-PLN-01',
    year: 2026,
    title: '合规义务梳理与映射台账更新',
    ownerName: '林慧敏',
    startDate: '2026-01-05',
    endDate: '2026-03-31',
    status: 'DONE',
    progress: 100,
    milestones: [
      { name: '外部法规与内部制度清单归集', planDate: '2026-01-31', status: 'DONE' },
      { name: '义务条款拆解与责任人确认', planDate: '2026-02-28', status: 'DONE' },
      { name: '映射链路核对与缺口登记', planDate: '2026-03-31', status: 'DONE' }
    ],
    remark: '形成 120+ 条义务映射台账，缺口纳入整改清单。'
  },
  {
    id: 'PLN-02',
    code: 'CMP-PLN-02',
    year: 2026,
    title: '制度立改废与合规条款修订',
    ownerName: '吴迪',
    startDate: '2026-02-01',
    endDate: '2026-06-30',
    status: 'IN_PROGRESS',
    progress: 62,
    milestones: [
      { name: '制度合规缺口盘点', planDate: '2026-02-28', status: 'DONE' },
      { name: '重点制度条款修订评审', planDate: '2026-05-31', status: 'IN_PROGRESS' },
      { name: '新版制度发布与宣贯', planDate: '2026-06-30', status: 'PENDING' }
    ],
    remark: '与手册条目库、合规义务库联动维护。'
  },
  {
    id: 'PLN-03',
    code: 'CMP-PLN-03',
    year: 2026,
    title: '年度合规风险评估',
    ownerName: '林慧敏',
    startDate: '2026-03-01',
    endDate: '2026-05-31',
    status: 'IN_PROGRESS',
    progress: 45,
    milestones: [
      { name: '风险点识别与分类归集', planDate: '2026-03-31', status: 'DONE' },
      { name: '固有 / 剩余风险打分', planDate: '2026-04-30', status: 'IN_PROGRESS' },
      { name: '评估结论与应对策略确认', planDate: '2026-05-31', status: 'PENDING' }
    ],
    remark: '覆盖市场交易、安全环保、产品质量、劳动用工、财务税收、知识产权、商业伙伴等类别。'
  },
  {
    id: 'PLN-04',
    code: 'CMP-PLN-04',
    year: 2026,
    title: '法规变更跟踪与影响评估',
    ownerName: '郑凯',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    status: 'IN_PROGRESS',
    progress: 58,
    milestones: [
      { name: '法规来源监测与订阅', planDate: '2026-01-31', status: 'DONE' },
      { name: '变更影响矩阵评估', planDate: '2026-07-31', status: 'IN_PROGRESS' },
      { name: '整改任务闭环验证', planDate: '2026-12-31', status: 'PENDING' }
    ],
    remark: '高影响变更须 10 个工作日内完成影响评估。'
  },
  {
    id: 'PLN-05',
    code: 'CMP-PLN-05',
    year: 2026,
    title: '重大事项合规审查常态化运行',
    ownerName: '陈志远',
    startDate: '2026-01-15',
    endDate: '2026-12-15',
    status: 'IN_PROGRESS',
    progress: 70,
    milestones: [
      { name: '送审事项受理与要点清单', planDate: '2026-04-30', status: 'DONE' },
      { name: '条款匹配与意见书出具', planDate: '2026-08-31', status: 'IN_PROGRESS' },
      { name: '签批反馈归档', planDate: '2026-12-15', status: 'PENDING' }
    ],
    remark: '制度、合同、重大决策、招投标、对外投资、新业务等七类事项纳入审查。'
  },
  {
    id: 'PLN-06',
    code: 'CMP-PLN-06',
    year: 2026,
    title: '合规培训与合规承诺签署',
    ownerName: '周倩',
    startDate: '2026-04-01',
    endDate: '2026-09-30',
    status: 'PENDING',
    progress: 10,
    milestones: [
      { name: '培训矩阵与课程编制', planDate: '2026-04-30', status: 'IN_PROGRESS' },
      { name: '分层培训与承诺签署', planDate: '2026-08-31', status: 'PENDING' },
      { name: '完成率统计与补训', planDate: '2026-09-30', status: 'PENDING' }
    ],
    remark: '关键岗位全员签署合规承诺书。'
  },
  {
    id: 'PLN-07',
    code: 'CMP-PLN-07',
    year: 2026,
    title: '合规检查与问题整改闭环',
    ownerName: '黄静',
    startDate: '2026-05-01',
    endDate: '2026-11-30',
    status: 'PENDING',
    progress: 0,
    milestones: [
      { name: '年度检查计划与检查表', planDate: '2026-05-31', status: 'PENDING' },
      { name: '现场检查与问题登记', planDate: '2026-09-30', status: 'PENDING' },
      { name: '整改验证与销项', planDate: '2026-11-30', status: 'PENDING' }
    ],
    remark: '检查发现与风险点、缺陷台账联动。'
  },
  {
    id: 'PLN-08',
    code: 'CMP-PLN-08',
    year: 2026,
    title: '合规管理评审与年度报告',
    ownerName: '林慧敏',
    startDate: '2026-11-01',
    endDate: '2026-12-31',
    status: 'PLANNING',
    progress: 0,
    milestones: [
      { name: '合规运行数据汇总', planDate: '2026-11-30', status: 'PENDING' },
      { name: '管理评审会议与决议', planDate: '2026-12-20', status: 'PENDING' },
      { name: '年度合规报告发布', planDate: '2026-12-31', status: 'PENDING' }
    ],
    remark: '评审输入覆盖义务覆盖、风险状态、变更闭环、审查结论与培训完成率。'
  }
];

const seedGoals = (): ComplianceGoal[] => [
  {
    id: 'GL-01',
    code: 'CMP-GOAL-01',
    name: '合规义务映射覆盖率',
    specific: '完成全部现行有效外部法规义务与内部制度条款的映射，形成义务—制度—流程—控制—风险链路。',
    measurable: '义务映射覆盖率 ≥ 95%，未映射义务逐条登记责任人与整改时限。',
    achievable: '依托现有手册条目库与 RCM 台账，按季度分批核对，可在年内达成。',
    relevant: '直接支撑合规义务全覆盖，降低制度与法规要求脱节风险。',
    timeBound: '2026-12-31 前完成并复核。',
    progress: 78,
    ownerName: '林慧敏',
    period: '2026 年度',
    status: 'ON_TRACK'
  },
  {
    id: 'GL-02',
    code: 'CMP-GOAL-02',
    name: '高影响法规变更响应时效',
    specific: '对高影响级别法规变更在规定时限内完成影响评估矩阵并生成整改任务。',
    measurable: '高影响变更 10 个工作日内完成评估，整改任务闭环率 ≥ 90%。',
    achievable: '由合规办公室牵头，联络员按矩阵维度协同，流程已固化。',
    relevant: '避免因法规滞后知悉导致的违规与处罚风险。',
    timeBound: '2026 全年持续，季度通报。',
    progress: 64,
    ownerName: '郑凯',
    period: '2026 年度',
    status: 'ON_TRACK'
  },
  {
    id: 'GL-03',
    code: 'CMP-GOAL-03',
    name: '重大事项合规审查覆盖率',
    specific: '制度、合同、重大决策、招投标、对外投资、新业务等七类事项送审前完成合规要点核对。',
    measurable: '应审事项审查覆盖率 100%，意见书须引用依据条款后方可提交。',
    achievable: '审查工作台与送审流程联动，缺项自动阻断。',
    relevant: '把合规审查嵌入重大业务决策前置环节。',
    timeBound: '2026-12-31 前常态化运行。',
    progress: 70,
    ownerName: '陈志远',
    period: '2026 年度',
    status: 'ON_TRACK'
  },
  {
    id: 'GL-04',
    code: 'CMP-GOAL-04',
    name: '合规风险点年度评估',
    specific: '完成在册合规风险点的固有与剩余风险评估，明确应对策略与责任人。',
    measurable: '年度评估覆盖率 100%，高风险点均有缓解控制措施与复核周期。',
    achievable: '风险点库与评估工具已就位，按类别分批打分。',
    relevant: '支撑风险偏好设定与资源配置，衔接 RCM 重点覆盖。',
    timeBound: '2026-05-31 前完成评估。',
    progress: 45,
    ownerName: '林慧敏',
    period: '2026H1',
    status: 'AT_RISK'
  },
  {
    id: 'GL-05',
    code: 'CMP-GOAL-05',
    name: '关键岗位合规培训完成率',
    specific: '面向采购、财务、人力、市场、信息技术等关键岗位开展分层合规培训并签署承诺。',
    measurable: '关键岗位培训完成率 ≥ 98%，承诺书签署率 ≥ 98%。',
    achievable: '培训课程与线上承诺签署通道可复用既有学习平台。',
    relevant: '提升全员合规意识，降低人为操作与违规风险。',
    timeBound: '2026-09-30 前完成。',
    progress: 10,
    ownerName: '周倩',
    period: '2026H2',
    status: 'AT_RISK'
  },
  {
    id: 'GL-06',
    code: 'CMP-GOAL-06',
    name: '合规问题整改闭环率',
    specific: '检查、审查与风险监测发现的合规问题全部登记整改任务并跟踪验证销项。',
    measurable: '整改闭环率 ≥ 90%，超期问题自动升级至合规委员会。',
    achievable: '整改任务台账与风险、缺陷台账联动跟踪。',
    relevant: '保证问题不滞留，防止同类问题重复发生。',
    timeBound: '2026-11-30 前完成销项。',
    progress: 0,
    ownerName: '黄静',
    period: '2026 年度',
    status: 'AT_RISK'
  },
  {
    id: 'GL-07',
    code: 'CMP-GOAL-07',
    name: '商业伙伴合规筛查',
    specific: '对新准入供应商与代理商完成资质、信用与制裁名单合规筛查。',
    measurable: '新增商业伙伴筛查率 100%，存量高风险伙伴年度复核。',
    achievable: '采购流程与供应商台账已联动，筛查清单标准化。',
    relevant: '防范串通舞弊、制裁合规与声誉风险。',
    timeBound: '2026-12-31 前持续执行。',
    progress: 52,
    ownerName: '何伟',
    period: '2026 年度',
    status: 'ON_TRACK'
  },
  {
    id: 'GL-08',
    code: 'CMP-GOAL-08',
    name: '合规制度版本一致性',
    specific: '内部制度与现行有效外部法规保持一致，废止条款及时清理并留痕。',
    measurable: '制度条款与法规义务一致率 ≥ 95%，废止版本可追溯。',
    achievable: '依托手册条目库版本管理与立改废计划。',
    relevant: '保证内部制度不与外部要求冲突，减少执行偏差。',
    timeBound: '2026-06-30 前完成修订。',
    progress: 62,
    ownerName: '吴迪',
    period: '2026H1',
    status: 'ON_TRACK'
  }
];

const seedObligations = (): ComplianceObligation[] => [
  {
    id: 'OBL-01',
    code: 'CMP-OBL-001',
    sourceType: 'LAW',
    sourceName: '中华人民共和国劳动合同法',
    articleNo: '第十条',
    title: '书面劳动合同订立与在用工之日起一个月内完成',
    requirementText:
      '建立劳动关系应当订立书面劳动合同；已建立劳动关系未同时订立书面合同的，应当自用工之日起一个月内订立。',
    effectiveStatus: 'EFFECTIVE',
    issueDate: '2012-12-28',
    effectiveDate: '2013-07-01',
    ownerDept: '人力资源部',
    reviewCycle: '年度',
    mapped: true,
    chain: {
      obligationId: 'OBL-01',
      obligationName: '书面劳动合同订立',
      stdName: '员工入职与劳动合同管理制度',
      processName: '员工入职办理流程',
      controlName: '劳动合同签署时点与条款核对控制',
      controlId: 'CTL-001',
      riskName: '未及时订立书面劳动合同争议风险',
      riskId: 'CRP-2026-005'
    }
  },
  {
    id: 'OBL-02',
    code: 'CMP-OBL-002',
    sourceType: 'LAW',
    sourceName: '中华人民共和国招标投标法',
    articleNo: '第二十六条',
    title: '投标人资格条件与串通投标禁止',
    requirementText: '投标人应当具备承担招标项目的能力；不得相互串通投标报价，不得排挤其他投标人的公平竞争。',
    effectiveStatus: 'EFFECTIVE',
    issueDate: '2017-12-28',
    effectiveDate: '2017-12-28',
    ownerDept: '采购中心',
    reviewCycle: '年度',
    mapped: true,
    chain: {
      obligationId: 'OBL-02',
      obligationName: '投标人资格与串标禁止',
      stdName: '采购与招投标管理制度',
      processName: '招投标评审流程',
      controlName: '投标资格审查与围标串标线索识别控制',
      controlId: 'CTL-002',
      riskName: '围标串标与利益输送风险',
      riskId: 'CRP-2026-001'
    }
  },
  {
    id: 'OBL-03',
    code: 'CMP-OBL-003',
    sourceType: 'REGULATION',
    sourceName: '企业内部控制基本规范',
    articleNo: '第二十八条',
    title: '不相容职务分离控制要求',
    requirementText:
      '企业应当结合风险评估结果，通过不相容职务分离、授权审批、会计系统等控制措施，将风险控制在可承受度之内。',
    effectiveStatus: 'EFFECTIVE',
    issueDate: '2008-05-22',
    effectiveDate: '2009-07-01',
    ownerDept: '合规与法务部',
    reviewCycle: '年度',
    mapped: true,
    chain: {
      obligationId: 'OBL-03',
      obligationName: '不相容职务分离控制',
      stdName: '内控手册 · 职责分离篇',
      processName: '业务授权与审批流程',
      controlName: '职责分离矩阵校验与越权审批拦截控制',
      controlId: 'CTL-003',
      riskName: '越权审批与职责混同风险',
      riskId: 'CRP-2026-002'
    }
  },
  {
    id: 'OBL-04',
    code: 'CMP-OBL-004',
    sourceType: 'STANDARD',
    sourceName: 'GB/T 35273 信息安全技术 个人信息安全规范',
    articleNo: '5.4',
    title: '个人信息收集最小必要与告知同意',
    requirementText: '收集个人信息应遵循最小必要原则，向个人信息主体告知收集目的、方式与范围并取得同意。',
    effectiveStatus: 'EFFECTIVE',
    issueDate: '2020-03-06',
    effectiveDate: '2020-10-01',
    ownerDept: '信息技术部',
    reviewCycle: '年度',
    mapped: true,
    chain: {
      obligationId: 'OBL-04',
      obligationName: '个人信息收集最小必要',
      stdName: '数据安全与个人信息保护制度',
      processName: '系统需求与数据采集流程',
      controlName: '个人信息采集字段与授权同意核对控制',
      controlId: 'CTL-004',
      riskName: '个人信息违规收集与泄露风险',
      riskId: 'CRP-2026-007'
    }
  },
  {
    id: 'OBL-05',
    code: 'CMP-OBL-005',
    sourceType: 'LAW',
    sourceName: '中华人民共和国反不正当竞争法',
    articleNo: '第八条',
    title: '虚假宣传与商业诋毁禁止',
    requirementText:
      '经营者不得对其商品的性能、功能、质量等作虚假或者引人误解的商业宣传，不得编造、传播虚假信息损害竞争对手商誉。',
    effectiveStatus: 'EFFECTIVE',
    issueDate: '2019-04-23',
    effectiveDate: '2019-04-23',
    ownerDept: '市场部',
    reviewCycle: '年度',
    mapped: true,
    chain: {
      obligationId: 'OBL-05',
      obligationName: '虚假宣传与商业诋毁禁止',
      stdName: '市场宣传与品牌管理制度',
      processName: '营销物料审核流程',
      controlName: '宣传素材合规复核与比较性表述审核控制',
      controlId: 'CTL-005',
      riskName: '虚假宣传与不正当竞争风险',
      riskId: 'CRP-2026-003'
    }
  },
  {
    id: 'OBL-06',
    code: 'CMP-OBL-006',
    sourceType: 'INTERNAL',
    sourceName: '合规管理委员会决议',
    articleNo: '2026-02 号',
    title: '高风险商业伙伴准入前置合规审查',
    requirementText: '对注册资本、关联关系、涉诉与制裁名单存在疑点的商业伙伴，须在准入前完成合规审查并留存筛查记录。',
    effectiveStatus: 'EFFECTIVE',
    issueDate: '2026-02-20',
    effectiveDate: '2026-03-01',
    ownerDept: '采购中心',
    reviewCycle: '半年度',
    mapped: true,
    chain: {
      obligationId: 'OBL-06',
      obligationName: '高风险商业伙伴准入审查',
      stdName: '供应商准入与评价管理制度',
      processName: '供应商准入评审流程',
      controlName: '商业伙伴资质与制裁名单筛查控制',
      controlId: 'CTL-006',
      riskName: '高风险供应商准入与声誉风险',
      riskId: 'CRP-2026-008'
    }
  },
  {
    id: 'OBL-07',
    code: 'CMP-OBL-007',
    sourceType: 'LAW',
    sourceName: '中华人民共和国安全生产法',
    articleNo: '第四十一条',
    title: '安全生产隐患排查治理义务',
    requirementText:
      '生产经营单位应当建立健全并落实生产安全事故隐患排查治理制度，采取技术、管理措施及时发现并消除事故隐患。',
    effectiveStatus: 'EFFECTIVE',
    issueDate: '2021-06-10',
    effectiveDate: '2021-09-01',
    ownerDept: '行政与安全管理部',
    reviewCycle: '季度',
    mapped: false,
    chain: null
  },
  {
    id: 'OBL-08',
    code: 'CMP-OBL-008',
    sourceType: 'REGULATION',
    sourceName: '中华人民共和国税收征收管理法',
    articleNo: '第二十五条',
    title: '纳税申报资料真实完整义务',
    requirementText: '纳税人必须依照法律、行政法规规定或者税务机关规定的申报期限、申报内容如实办理纳税申报。',
    effectiveStatus: 'EFFECTIVE',
    issueDate: '2015-04-24',
    effectiveDate: '2015-04-24',
    ownerDept: '财务部',
    reviewCycle: '月度',
    mapped: false,
    chain: null
  },
  {
    id: 'OBL-09',
    code: 'CMP-OBL-009',
    sourceType: 'LAW',
    sourceName: '中华人民共和国专利法',
    articleNo: '第十一条',
    title: '专利侵权行为禁止与职务发明权属',
    requirementText:
      '未经专利权人许可，不得为生产经营目的制造、使用、销售其专利产品；职务发明创造申请专利的权利属于单位。',
    effectiveStatus: 'EFFECTIVE',
    issueDate: '2020-10-17',
    effectiveDate: '2021-06-01',
    ownerDept: '信息技术部 / 法务部',
    reviewCycle: '年度',
    mapped: false,
    chain: null
  },
  {
    id: 'OBL-10',
    code: 'CMP-OBL-010',
    sourceType: 'LAW',
    sourceName: '中华人民共和国环境保护法（修订前对照条款）',
    articleNo: '旧法第二十四条',
    title: '排污申报与环境风险防控（条款已被新规替代）',
    requirementText: '相关排污申报与环境风险防控要求已被新修订法规替代，本条目待复核更新后并入现行义务台账。',
    effectiveStatus: 'REPEALED',
    issueDate: '2014-04-24',
    effectiveDate: '2015-01-01',
    ownerDept: '行政与安全管理部',
    reviewCycle: '年度',
    mapped: false,
    chain: null
  }
];

const seedRisks = (): ComplianceRiskPoint[] => [
  {
    id: 'CRP-01',
    code: 'CRP-2026-001',
    category: 'MARKET',
    name: '围标串标与采购利益输送风险',
    description: '招投标过程中供应商相互串通、与采购人员私下接触，导致采购价格失真、程序违规与声誉风险。',
    inherentScore: 16,
    residualScore: 8,
    level: 'HIGH',
    ownerName: '何伟',
    status: 'MITIGATED',
    controls: [
      { controlId: 'CTL-002', controlName: '投标资格审查与围标串标线索识别控制' },
      { controlId: 'CTL-006', controlName: '商业伙伴资质与制裁名单筛查控制' }
    ],
    assessment: {
      assessPeriod: '2026H1',
      conclusion: '资格审查与报价异常比对控制有效，剩余风险可控，保持季度复核。',
      assessorName: '林慧敏',
      assessedAt: '2026-04-18 10:20'
    }
  },
  {
    id: 'CRP-02',
    code: 'CRP-2026-002',
    category: 'INDUSTRY',
    name: '越权审批与职责混同风险',
    description: '不相容岗位未分离，授权审批链条不完整，可能导致资金、合同与系统操作越权。',
    inherentScore: 12,
    residualScore: 6,
    level: 'MEDIUM',
    ownerName: '陈志远',
    status: 'MITIGATED',
    controls: [{ controlId: 'CTL-003', controlName: '职责分离矩阵校验与越权审批拦截控制' }],
    assessment: {
      assessPeriod: '2026H1',
      conclusion: '职责分离矩阵已覆盖主要业务环节，越权拦截规则运行正常。',
      assessorName: '林慧敏',
      assessedAt: '2026-04-18 10:40'
    }
  },
  {
    id: 'CRP-03',
    code: 'CRP-2026-003',
    category: 'MARKET',
    name: '虚假宣传与不正当竞争风险',
    description: '营销物料存在夸大、比较性贬损或未经核实的宣传表述，可能触发反不正当竞争与广告法责任。',
    inherentScore: 10,
    residualScore: 7,
    level: 'MEDIUM',
    ownerName: '苏蕾',
    status: 'OPEN',
    controls: [{ controlId: 'CTL-005', controlName: '宣传素材合规复核与比较性表述审核控制' }],
    assessment: {
      assessPeriod: '2026H1',
      conclusion: '复核流程已建立，但部分渠道物料未留痕，需补充审核记录。',
      assessorName: '吴迪',
      assessedAt: '2026-04-22 15:10'
    }
  },
  {
    id: 'CRP-04',
    code: 'CRP-2026-004',
    category: 'SAFETY',
    name: '办公场所与生产现场安全隐患风险',
    description: '消防、用电、特种设备与作业现场隐患排查不到位，可能引发安全生产事故。',
    inherentScore: 14,
    residualScore: 9,
    level: 'HIGH',
    ownerName: '行政与安全管理部',
    status: 'OPEN',
    controls: [],
    assessment: null
  },
  {
    id: 'CRP-05',
    code: 'CRP-2026-005',
    category: 'LABOR',
    name: '未及时订立书面劳动合同争议风险',
    description: '入职手续与合同签署时点脱节，或合同条款与用工实际不符，引发劳动仲裁与赔偿风险。',
    inherentScore: 9,
    residualScore: 4,
    level: 'LOW',
    ownerName: '周倩',
    status: 'MITIGATED',
    controls: [{ controlId: 'CTL-001', controlName: '劳动合同签署时点与条款核对控制' }],
    assessment: {
      assessPeriod: '2026H1',
      conclusion: '入职清单与合同签署时点受控，近一年无未签合同争议。',
      assessorName: '周倩',
      assessedAt: '2026-04-12 09:30'
    }
  },
  {
    id: 'CRP-06',
    code: 'CRP-2026-006',
    category: 'QUALITY',
    name: '交付产品质量与合规承诺不符风险',
    description: '产品交付质量、标识与对外承诺不一致，可能触发客户索赔、监管通报与品牌声誉损失。',
    inherentScore: 11,
    residualScore: 8,
    level: 'MEDIUM',
    ownerName: '质量管理部',
    status: 'OPEN',
    controls: [],
    assessment: null
  },
  {
    id: 'CRP-07',
    code: 'CRP-2026-007',
    category: 'INDUSTRY',
    name: '个人信息违规收集与泄露风险',
    description: '系统采集个人信息超出最小必要范围、授权留痕不全，或访问权限失控导致泄露与处罚。',
    inherentScore: 15,
    residualScore: 10,
    level: 'HIGH',
    ownerName: '郑凯',
    status: 'OPEN',
    controls: [{ controlId: 'CTL-004', controlName: '个人信息采集字段与授权同意核对控制' }],
    assessment: {
      assessPeriod: '2026H1',
      conclusion: '采集字段已梳理，权限回收与日志审计仍需强化，列入年度整改。',
      assessorName: '郑凯',
      assessedAt: '2026-04-25 14:05'
    }
  },
  {
    id: 'CRP-08',
    code: 'CRP-2026-008',
    category: 'PARTNER',
    name: '高风险供应商准入与声誉风险',
    description: '供应商资质、关联关系、涉诉与制裁名单筛查不充分，可能引入不合规商业伙伴并传导风险。',
    inherentScore: 12,
    residualScore: 6,
    level: 'MEDIUM',
    ownerName: '何伟',
    status: 'MITIGATED',
    controls: [{ controlId: 'CTL-006', controlName: '商业伙伴资质与制裁名单筛查控制' }],
    assessment: {
      assessPeriod: '2026H1',
      conclusion: '新增伙伴筛查流程受控，存量高风险伙伴纳入年度复核。',
      assessorName: '吴迪',
      assessedAt: '2026-04-26 11:20'
    }
  },
  {
    id: 'CRP-09',
    code: 'CRP-2026-009',
    category: 'TAX',
    name: '纳税申报与税务处理合规风险',
    description: '收入确认、发票管理与纳税申报口径不一致，可能导致漏报、迟报与税务处罚。',
    inherentScore: 10,
    residualScore: 7,
    level: 'MEDIUM',
    ownerName: '黄静',
    status: 'OPEN',
    controls: [],
    assessment: null
  },
  {
    id: 'CRP-10',
    code: 'CRP-2026-010',
    category: 'IP',
    name: '知识产权侵权与权属不清风险',
    description: '外购软件、开源组件与自研成果权属边界不清，或使用他人专利、商标未获授权，引发侵权纠纷。',
    inherentScore: 13,
    residualScore: 9,
    level: 'HIGH',
    ownerName: '郑凯',
    status: 'OPEN',
    controls: [],
    assessment: null
  }
];

const seedLaws = (): LawChange[] => {
  // 20261226：issueDate 由下方 map 统一生成（subtract(60,'day')），种子对象不需要该字段
  const laws: Array<Partial<LawChange> & { effectiveDate: string }> = [
    {
      code: 'LCH-2026-001',
      lawName: '企业合规管理办法（征求意见稿修订条款）',
      issuer: '国务院国有资产监督管理委员会',
      effectiveDate: fmt(dayjs().add(38, 'day')),
      impactLevel: 'HIGH',
      title: '合规负责人与合规委员会设置要求强化',
      summary:
        '新规要求规模以上企业明确合规负责人职责、设立合规委员会并定期向治理层报告合规情况，需复核组织与汇报机制。',
      status: 'ASSESSED',
      matrix: { std: true, process: true, control: true, contract: false, system: false, post: true, training: true },
      tasks: [
        {
          id: 'LCH-T-01',
          title: '复核合规组织与汇报机制条款',
          ownerName: '林慧敏',
          dueDate: fmt(dayjs().add(20, 'day')),
          status: 'IN_PROGRESS'
        },
        {
          id: 'LCH-T-02',
          title: '合规委员会职责清单更新',
          ownerName: '陈志远',
          dueDate: fmt(dayjs().add(30, 'day')),
          status: 'TODO'
        }
      ]
    },
    {
      code: 'LCH-2026-002',
      lawName: '个人信息保护合规审计管理规定',
      issuer: '国家互联网信息办公室',
      effectiveDate: fmt(dayjs().add(75, 'day')),
      impactLevel: 'HIGH',
      title: '个人信息处理活动合规审计义务',
      summary: '处理一定规模个人信息的组织须按周期开展个人信息保护合规审计，并留存审计记录备查。',
      status: 'IN_REMEDIATION',
      matrix: { std: true, process: true, control: true, contract: false, system: true, post: true, training: true },
      tasks: [
        {
          id: 'LCH-T-03',
          title: '梳理个人信息处理活动清单与审计口径',
          ownerName: '郑凯',
          dueDate: fmt(dayjs().add(45, 'day')),
          status: 'IN_PROGRESS'
        },
        {
          id: 'LCH-T-04',
          title: '完善个人信息访问权限与日志审计控制',
          ownerName: '郑凯',
          dueDate: fmt(dayjs().add(60, 'day')),
          status: 'TODO'
        }
      ]
    },
    {
      code: 'LCH-2026-003',
      lawName: '招标投标领域公平竞争审查规则',
      issuer: '国家发展和改革委员会',
      effectiveDate: fmt(dayjs().add(120, 'day')),
      impactLevel: 'MEDIUM',
      title: '招投标文件公平竞争审查要点更新',
      summary: '更新投标资格条件、地域限制与评分规则的公平竞争审查要点，需对照现有采购制度修订。',
      status: 'TRACKING',
      matrix: {
        std: false,
        process: false,
        control: false,
        contract: false,
        system: false,
        post: false,
        training: false
      },
      tasks: []
    },
    {
      code: 'LCH-2026-004',
      lawName: '安全生产隐患排查治理新规',
      issuer: '应急管理部',
      effectiveDate: fmt(dayjs().add(15, 'day')),
      impactLevel: 'HIGH',
      title: '隐患分级排查与闭环台账要求',
      summary: '要求隐患按一般、重大分级登记，排查、整改、验收、销项全程留痕，须与安全管理流程联动。',
      status: 'IN_REMEDIATION',
      matrix: { std: true, process: true, control: true, contract: false, system: true, post: true, training: true },
      tasks: [
        {
          id: 'LCH-T-05',
          title: '建立隐患分级排查与闭环台账',
          ownerName: '行政与安全管理部',
          dueDate: fmt(dayjs().add(10, 'day')),
          status: 'IN_PROGRESS'
        }
      ]
    },
    {
      code: 'LCH-2026-005',
      lawName: '劳动合同示范文本与工时口径指引',
      issuer: '人力资源和社会保障部',
      effectiveDate: fmt(dayjs().add(95, 'day')),
      impactLevel: 'MEDIUM',
      title: '劳动合同条款与加班工时表述指引更新',
      summary: '更新劳动合同示范文本中工时、休息休假与加班报酬表述，需复核现有合同模板与入职制度。',
      status: 'TRACKING',
      matrix: {
        std: false,
        process: false,
        control: false,
        contract: true,
        system: false,
        post: false,
        training: false
      },
      tasks: []
    },
    {
      code: 'LCH-2026-006',
      lawName: '税收征管数字化升级配套公告',
      issuer: '国家税务总局',
      effectiveDate: fmt(dayjs().subtract(20, 'day')),
      impactLevel: 'LOW',
      title: '电子发票与申报数据口径调整',
      summary: '电子发票归集与申报数据口径调整已生效，财务部完成对照核验与流程微调。',
      status: 'CLOSED',
      matrix: { std: false, process: true, control: true, contract: false, system: true, post: false, training: false },
      tasks: [
        {
          id: 'LCH-T-06',
          title: '电子发票归集与申报口径核验',
          ownerName: '黄静',
          dueDate: fmt(dayjs().subtract(10, 'day')),
          status: 'DONE'
        }
      ]
    },
    {
      code: 'LCH-2026-007',
      lawName: '商业伙伴制裁名单筛查行业指引',
      issuer: '商务部反垄断局 / 行业协会',
      effectiveDate: fmt(dayjs().add(60, 'day')),
      impactLevel: 'MEDIUM',
      title: '供应商与代理商制裁合规筛查维度扩展',
      summary: '指引扩展关联企业、最终用户与中间商筛查维度，需更新供应商准入筛查清单与台账字段。',
      status: 'ASSESSED',
      matrix: { std: true, process: true, control: true, contract: true, system: false, post: true, training: false },
      tasks: [
        {
          id: 'LCH-T-07',
          title: '更新供应商筛查清单与台账字段',
          ownerName: '何伟',
          dueDate: fmt(dayjs().add(40, 'day')),
          status: 'TODO'
        }
      ]
    },
    {
      code: 'LCH-2026-008',
      lawName: '广告宣传合规表述规范更新',
      issuer: '市场监督管理总局',
      effectiveDate: fmt(dayjs().add(160, 'day')),
      impactLevel: 'LOW',
      title: '比较性宣传与极限词表述边界',
      summary: '更新比较性宣传、数据引用与极限词使用边界，市场部需对照现有营销物料复核。',
      status: 'TRACKING',
      matrix: {
        std: false,
        process: false,
        control: false,
        contract: false,
        system: false,
        post: false,
        training: false
      },
      tasks: []
    },
    {
      code: 'LCH-2026-009',
      lawName: '知识产权维权援助与职务发明规范',
      issuer: '国家知识产权局',
      effectiveDate: fmt(dayjs().add(50, 'day')),
      impactLevel: 'MEDIUM',
      title: '职务发明权属与成果归属条款细化',
      summary: '细化职务发明奖励、成果归属与披露流程要求，需复核研发管理制度与成果披露流程。',
      status: 'TRACKING',
      matrix: {
        std: false,
        process: false,
        control: false,
        contract: false,
        system: false,
        post: false,
        training: false
      },
      tasks: []
    },
    {
      code: 'LCH-2026-010',
      lawName: '数据出境安全评估配套细则',
      issuer: '国家互联网信息办公室',
      effectiveDate: fmt(dayjs().subtract(5, 'day')),
      impactLevel: 'HIGH',
      title: '数据出境路径与申报材料要求',
      summary: '细则已生效，信息技术部需梳理跨境数据路径、评估申报材料并形成整改清单。',
      status: 'IN_REMEDIATION',
      matrix: { std: true, process: true, control: true, contract: false, system: true, post: true, training: true },
      tasks: [
        {
          id: 'LCH-T-08',
          title: '梳理跨境数据路径并形成评估材料',
          ownerName: '郑凯',
          dueDate: fmt(dayjs().add(15, 'day')),
          status: 'IN_PROGRESS'
        }
      ]
    }
  ];
  return laws.map((l, i) => ({
    id: `LCH-${String(i + 1).padStart(2, '0')}`,
    code: l.code!,
    lawName: l.lawName!,
    issuer: l.issuer!,
    issueDate: fmt(dayjs().subtract(60, 'day')),
    effectiveDate: l.effectiveDate,
    impactLevel: l.impactLevel!,
    title: l.title!,
    summary: l.summary!,
    status: l.status!,
    matrix: l.matrix!,
    tasks: l.tasks!
  }));
};

const seedReviews = (): ComplianceReview[] => [
  {
    id: 'CR-2026-01',
    code: 'CR-2026-01',
    reviewType: 'STD',
    title: '《供应商准入与评价管理制度》修订送审',
    applicantName: '何伟',
    dept: '采购中心',
    submitDate: '2026-03-05',
    subject: '修订供应商资质筛查、关联关系核查与准入评审条款，与商业伙伴合规要求对齐。',
    stage: 'APPROVED',
    checklist: [
      { id: 'CL-01', title: '制度条款与现行法规义务一致', checked: true, note: '已对照 CMP-OBL-006 核对' },
      { id: 'CL-02', title: '职责分工与审批层级明确', checked: true, note: '' },
      { id: 'CL-03', title: '与现有流程、控制衔接完整', checked: true, note: '' }
    ],
    matched: [
      { obligationId: 'OBL-06', code: 'CMP-OBL-006', title: '高风险商业伙伴准入前置合规审查', articleNo: '2026-02 号' },
      { obligationId: 'OBL-02', code: 'CMP-OBL-002', title: '投标人资格条件与串通投标禁止', articleNo: '第二十六条' }
    ],
    opinion: {
      conclusion: 'PASS',
      citedObligationIds: ['OBL-06', 'OBL-02'],
      suggestion: '建议发布后同步组织采购联络员培训。'
    },
    signoff: { signerName: '陈志远', signedAt: '2026-03-12 16:20', remark: '同意发布。' },
    createdAt: '2026-03-05 09:12'
  },
  {
    id: 'CR-2026-02',
    code: 'CR-2026-02',
    reviewType: 'CONTRACT',
    title: '年度服务器采购框架合同送审',
    applicantName: '郑凯',
    dept: '信息技术部',
    submitDate: '2026-03-18',
    subject: '年度服务器与云资源采购框架合同，含价格调整、交付与保密条款。',
    stage: 'FEEDBACK',
    checklist: [
      { id: 'CL-01', title: '合同主体资质与授权有效', checked: true, note: '' },
      { id: 'CL-02', title: '保密、数据安全条款完备', checked: true, note: '' },
      { id: 'CL-03', title: '价款与违约责任表述明确', checked: false, note: '违约责任条款待补充' }
    ],
    matched: [
      { obligationId: 'OBL-04', code: 'CMP-OBL-004', title: '个人信息收集最小必要与告知同意', articleNo: '5.4' }
    ],
    opinion: {
      conclusion: 'CONDITIONAL',
      citedObligationIds: ['OBL-04'],
      suggestion: '补充数据保密与违约责任条款后重新送审。'
    },
    signoff: { signerName: '陈志远', signedAt: '2026-03-22 11:05', remark: '有条件通过，按意见修改。' },
    createdAt: '2026-03-18 14:40'
  },
  {
    id: 'CR-2026-03',
    code: 'CR-2026-03',
    reviewType: 'DECISION',
    title: '新设区域销售子公司重大决策合规审查',
    applicantName: '林慧敏',
    dept: '合规与法务部',
    submitDate: '2026-04-10',
    subject: '拟在华南区域新设销售子公司，涉及工商设立、用工、税务与关联交易安排，提请合规前置审查。',
    stage: 'REVIEWING',
    checklist: [
      { id: 'CL-01', title: '决策事项涉及的法规义务已识别', checked: true, note: '劳动用工、税务、关联交易' },
      { id: 'CL-02', title: '关联交易与出资安排合规', checked: true, note: '' },
      { id: 'CL-03', title: '用工与税务落地安排明确', checked: false, note: '待补充当地用工与税务口径' },
      { id: 'CL-04', title: '不存在禁止性经营与制裁名单情形', checked: true, note: '' }
    ],
    matched: [
      {
        obligationId: 'OBL-01',
        code: 'CMP-OBL-001',
        title: '书面劳动合同订立与在用工之日起一个月内完成',
        articleNo: '第十条'
      },
      { obligationId: 'OBL-08', code: 'CMP-OBL-008', title: '纳税申报资料真实完整义务', articleNo: '第二十五条' },
      { obligationId: 'OBL-03', code: 'CMP-OBL-003', title: '不相容职务分离控制要求', articleNo: '第二十八条' }
    ],
    opinion: { conclusion: null, citedObligationIds: [], suggestion: '' },
    signoff: null,
    createdAt: '2026-04-10 10:02'
  },
  {
    id: 'CR-2026-04',
    code: 'CR-2026-04',
    reviewType: 'BID',
    title: '办公楼装修工程招投标文件送审',
    applicantName: '行政与安全管理部',
    dept: '行政部',
    submitDate: '2026-04-15',
    subject: '办公楼装修工程施工单位招投标文件，含资格条件、评分办法与工期要求。',
    stage: 'REVIEWING',
    checklist: [
      { id: 'CL-01', title: '投标资格条件无歧视性限制', checked: true, note: '' },
      { id: 'CL-02', title: '评分规则与公平竞争要求一致', checked: false, note: '' },
      { id: 'CL-03', title: '串通投标线索识别安排明确', checked: true, note: '' }
    ],
    matched: [
      { obligationId: 'OBL-02', code: 'CMP-OBL-002', title: '投标人资格条件与串通投标禁止', articleNo: '第二十六条' }
    ],
    opinion: { conclusion: null, citedObligationIds: [], suggestion: '' },
    signoff: null,
    createdAt: '2026-04-15 09:48'
  },
  {
    id: 'CR-2026-05',
    code: 'CR-2026-05',
    reviewType: 'INVESTMENT',
    title: '产业链上游软件供应商战略投资审查',
    applicantName: '吴迪',
    dept: '法务部',
    submitDate: '2026-04-20',
    subject: '拟对上游软件供应商进行战略投资，涉及尽调、对赌条款与知识产权归属安排。',
    stage: 'ACCEPTED',
    checklist: [
      { id: 'CL-01', title: '尽调覆盖资质、涉诉与制裁名单', checked: false, note: '尽调材料待补充' },
      { id: 'CL-02', title: '知识产权与对赌条款合规', checked: false, note: '' },
      { id: 'CL-03', title: '关联交易与信息披露安排明确', checked: false, note: '' }
    ],
    matched: [
      { obligationId: 'OBL-09', code: 'CMP-OBL-009', title: '专利侵权行为禁止与职务发明权属', articleNo: '第十一条' },
      { obligationId: 'OBL-06', code: 'CMP-OBL-006', title: '高风险商业伙伴准入前置合规审查', articleNo: '2026-02 号' }
    ],
    opinion: { conclusion: null, citedObligationIds: [], suggestion: '' },
    signoff: null,
    createdAt: '2026-04-20 16:30'
  },
  {
    id: 'CR-2026-06',
    code: 'CR-2026-06',
    reviewType: 'NEW_BIZ',
    title: '线上数据增值服务新业务立项合规审查',
    applicantName: '郑凯',
    dept: '信息技术部',
    submitDate: '2026-04-22',
    subject: '拟上线基于脱敏数据的行业指标增值服务，涉及数据采集、授权与对外提供安排。',
    stage: 'REVIEWING',
    checklist: [
      { id: 'CL-01', title: '数据采集授权与最小必要合规', checked: true, note: '' },
      { id: 'CL-02', title: '对外提供数据的脱敏与留痕安排', checked: false, note: '' },
      { id: 'CL-03', title: '个人信息主体权益保障路径明确', checked: false, note: '' }
    ],
    matched: [
      { obligationId: 'OBL-04', code: 'CMP-OBL-004', title: '个人信息收集最小必要与告知同意', articleNo: '5.4' },
      { obligationId: 'OBL-09', code: 'CMP-OBL-009', title: '专利侵权行为禁止与职务发明权属', articleNo: '第十一条' }
    ],
    opinion: { conclusion: null, citedObligationIds: [], suggestion: '' },
    signoff: null,
    createdAt: '2026-04-22 11:15'
  },
  {
    id: 'CR-2026-07',
    code: 'CR-2026-07',
    reviewType: 'OTHER',
    title: '年度市场推广活动对外合作承诺审查',
    applicantName: '苏蕾',
    dept: '市场部',
    submitDate: '2026-04-25',
    subject: '年度市场推广活动对外合作承诺与宣传口径，涉及优惠条件与效果表述。',
    stage: 'APPROVED',
    checklist: [
      { id: 'CL-01', title: '宣传表述不构成虚假或误导', checked: true, note: '' },
      { id: 'CL-02', title: '比较性表述有事实依据', checked: true, note: '' },
      { id: 'CL-03', title: '合作方承诺与违约责任明确', checked: true, note: '' }
    ],
    matched: [{ obligationId: 'OBL-05', code: 'CMP-OBL-005', title: '虚假宣传与商业诋毁禁止', articleNo: '第八条' }],
    opinion: { conclusion: 'PASS', citedObligationIds: ['OBL-05'], suggestion: '活动物料上线前复核宣传口径。' },
    signoff: { signerName: '陈志远', signedAt: '2026-04-28 15:40', remark: '同意按口径执行。' },
    createdAt: '2026-04-25 10:26'
  },
  {
    id: 'CR-2026-08',
    code: 'CR-2026-08',
    reviewType: 'CONTRACT',
    title: '渠道代理商年度合作协议送审',
    applicantName: '苏蕾',
    dept: '市场部',
    submitDate: '2026-04-27',
    subject: '区域渠道代理商年度合作协议，含授权范围、销售约束与合规承诺条款。',
    stage: 'FEEDBACK',
    checklist: [
      { id: 'CL-01', title: '代理商资质与授权有效', checked: true, note: '' },
      { id: 'CL-02', title: '合规承诺与反商业贿赂条款完备', checked: false, note: '条款缺失' },
      { id: 'CL-03', title: '价格与渠道约束明确', checked: false, note: '' }
    ],
    matched: [
      { obligationId: 'OBL-06', code: 'CMP-OBL-006', title: '高风险商业伙伴准入前置合规审查', articleNo: '2026-02 号' },
      { obligationId: 'OBL-05', code: 'CMP-OBL-005', title: '虚假宣传与商业诋毁禁止', articleNo: '第八条' }
    ],
    opinion: {
      conclusion: 'REJECTED',
      citedObligationIds: ['OBL-06'],
      suggestion: '补充反商业贿赂与合规承诺条款，重新提交尽调材料后再行审查。'
    },
    signoff: { signerName: '陈志远', signedAt: '2026-04-29 09:55', remark: '不予通过。' },
    createdAt: '2026-04-27 13:20'
  }
];

// ---------------- 状态与复位 ----------------

export const complianceState = reactive({
  orgs: [] as ComplianceOrg[],
  plans: [] as CompliancePlan[],
  goals: [] as ComplianceGoal[],
  obligations: [] as ComplianceObligation[],
  risks: [] as ComplianceRiskPoint[],
  laws: [] as LawChange[],
  reviews: [] as ComplianceReview[]
});

export function resetComplianceCoreDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  complianceState.orgs = clone(seedOrgs());
  complianceState.plans = clone(seedPlans());
  complianceState.goals = clone(seedGoals());
  complianceState.obligations = clone(seedObligations());
  complianceState.risks = clone(seedRisks());
  complianceState.laws = clone(seedLaws());
  complianceState.reviews = clone(seedReviews());
}

resetComplianceCoreDemo();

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

function findReview(id: string): ComplianceReview {
  const r = complianceState.reviews.find(x => x.id === id || x.code === id);
  if (!r) throw new Error('AUD-CMP-404 合规审查记录不存在');
  return r;
}

// ---------------- 合规治理 ----------------

export function govOrgList(): ComplianceOrg[] {
  return [...complianceState.orgs].sort((a, b) => a.roleType.localeCompare(b.roleType) || a.code.localeCompare(b.code));
}

export function govPlanList(): CompliancePlan[] {
  return [...complianceState.plans].sort((a, b) => a.code.localeCompare(b.code));
}

export function govGoalList(): ComplianceGoal[] {
  return [...complianceState.goals].sort((a, b) => a.code.localeCompare(b.code));
}

// ---------------- 合规义务库 ----------------

export function obligationPage(query: ObligationQuery): PageData<ComplianceObligation> {
  const text = kw(query.keyword);
  const scope = complianceState.obligations.filter(o => {
    if (query.sourceType && o.sourceType !== query.sourceType) return false;
    if (query.effectiveStatus && o.effectiveStatus !== query.effectiveStatus) return false;
    if (query.unmappedOnly && o.mapped) return false;
    if (text) {
      const hit = [o.code, o.sourceName, o.articleNo, o.title, o.requirementText, o.ownerDept].some(v =>
        kw(v).includes(text)
      );
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function obligationDetail(id: string): ComplianceObligation {
  const o = complianceState.obligations.find(x => x.id === id || x.code === id);
  if (!o) throw new Error('AUD-CMP-404 合规义务不存在');
  return { ...o };
}

export function obligationStats(): { total: number; unmapped: number; mapped: number; updating: number } {
  const total = complianceState.obligations.length;
  const unmapped = complianceState.obligations.filter(o => !o.mapped).length;
  return {
    total,
    unmapped,
    mapped: total - unmapped,
    updating: complianceState.obligations.filter(o => o.effectiveStatus === 'UPDATING').length
  };
}

// ---------------- 合规风险点库 ----------------

function riskLevelOf(score: number): RiskLevel {
  if (score >= 12) return 'HIGH';
  if (score >= 7) return 'MEDIUM';
  return 'LOW';
}

export function riskPointPage(query: RiskPointQuery): PageData<ComplianceRiskPoint> {
  const text = kw(query.keyword);
  const scope = complianceState.risks.filter(r => {
    if (query.category && r.category !== query.category) return false;
    if (query.level && r.level !== query.level) return false;
    if (query.year) {
      const period = r.assessment?.assessPeriod || '';
      if (!period.includes(query.year)) return false;
    }
    if (text) {
      const hit = [r.code, r.name, r.description, r.ownerName, r.category].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function riskPointTop(limit = 5): ComplianceRiskPoint[] {
  return [...complianceState.risks].sort((a, b) => b.residualScore - a.residualScore).slice(0, limit);
}

export function riskPointDetail(id: string): ComplianceRiskPoint {
  const r = complianceState.risks.find(x => x.id === id || x.code === id);
  if (!r) throw new Error('AUD-CMP-404 合规风险点不存在');
  return { ...r };
}

export interface RiskPointCmd {
  category: RiskCategory;
  name: string;
  description?: string;
  inherentScore: number;
  residualScore: number;
  ownerName?: string;
}

export function riskPointCreate(cmd: RiskPointCmd): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-CMP-400 风险点名称不能为空');
  const inherent = Number(cmd.inherentScore) || 1;
  const residual = Number(cmd.residualScore) || 1;
  const id = uid('CRP');
  const code = `CRP-2026-${String(complianceState.risks.length + 1).padStart(3, '0')}`;
  complianceState.risks.push({
    id,
    code,
    category: cmd.category,
    name,
    description: cmd.description || '',
    inherentScore: inherent,
    residualScore: residual,
    level: riskLevelOf(residual),
    ownerName: cmd.ownerName || '',
    status: 'OPEN',
    controls: [],
    assessment: null
  });
  return id;
}

export function riskPointUpdate(id: string, cmd: RiskPointCmd): void {
  const r = complianceState.risks.find(x => x.id === id || x.code === id);
  if (!r) throw new Error('AUD-CMP-404 合规风险点不存在');
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-CMP-400 风险点名称不能为空');
  r.name = name;
  r.category = cmd.category;
  r.description = cmd.description || '';
  r.inherentScore = Number(cmd.inherentScore) || r.inherentScore;
  r.residualScore = Number(cmd.residualScore) || r.residualScore;
  r.level = riskLevelOf(r.residualScore);
  r.ownerName = cmd.ownerName || r.ownerName;
}

// ---------------- 法规变更跟踪 ----------------

export function lawChangeList(): LawChange[] {
  return [...complianceState.laws].sort((a, b) => dayjs(a.effectiveDate).valueOf() - dayjs(b.effectiveDate).valueOf());
}

export function lawChangeDetail(id: string): LawChange {
  const l = complianceState.laws.find(x => x.id === id || x.code === id);
  if (!l) throw new Error('AUD-CMP-404 法规变更记录不存在');
  return { ...l };
}

export function lawSaveMatrix(id: string, matrix: LawImpactMatrix, taskTitles: string[]): LawRemediationTask[] {
  const l = complianceState.laws.find(x => x.id === id || x.code === id);
  if (!l) throw new Error('AUD-CMP-404 法规变更记录不存在');
  l.matrix = { ...matrix };
  const selected = Object.values(matrix).filter(Boolean).length;
  if (selected === 0) throw new Error('AUD-CMP-400 请至少勾选一个受影响维度');
  const existing = new Set(l.tasks.map(t => t.title));
  const newTasks = taskTitles.filter(t => kw(t) && !existing.has(kw(t)));
  newTasks.forEach(title => {
    l.tasks.push({
      id: uid('LCH-T'),
      title: title.trim(),
      ownerName: '合规办公室',
      dueDate: fmt(dayjs().add(30, 'day')),
      status: 'TODO'
    });
  });
  l.status = l.tasks.length ? 'IN_REMEDIATION' : 'ASSESSED';
  return [...l.tasks];
}

export function lawAdvanceStatus(id: string, status: LawStatus): void {
  const l = complianceState.laws.find(x => x.id === id || x.code === id);
  if (!l) throw new Error('AUD-CMP-404 法规变更记录不存在');
  if (status === 'CLOSED' && l.tasks.some(t => t.status !== 'DONE')) {
    throw new Error('AUD-CMP-409 存在未闭环整改任务，不能关闭变更');
  }
  l.status = status;
}

// ---------------- 合规审查工作台 ----------------

export function reviewPage(query: ReviewQuery): PageData<ComplianceReview> {
  const text = kw(query.keyword);
  const scope = complianceState.reviews.filter(r => {
    if (query.reviewType && r.reviewType !== query.reviewType) return false;
    if (query.status && r.stage !== query.status) return false;
    if (text) {
      const hit = [r.code, r.title, r.subject, r.applicantName, r.dept].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function reviewDetail(id: string): ComplianceReview {
  return { ...findReview(id) };
}

export interface ReviewCreateCmd {
  reviewType: ReviewType;
  title: string;
  applicantName: string;
  dept: string;
  subject: string;
}

export function reviewCreate(cmd: ReviewCreateCmd): string {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-CMP-400 送审事项名称不能为空');
  if (!cmd.reviewType) throw new Error('AUD-CMP-400 请选择送审类型');
  const id = uid('CR');
  const seqNo = String(complianceState.reviews.length + 1).padStart(2, '0');
  const review: ComplianceReview = {
    id,
    code: `CR-2026-${seqNo}`,
    reviewType: cmd.reviewType,
    title,
    applicantName: cmd.applicantName || '未署名',
    dept: cmd.dept || '',
    submitDate: today,
    subject: cmd.subject || '',
    stage: 'ACCEPTED',
    checklist: [
      { id: uid('CL'), title: '送审事项涉及的法规义务已识别', checked: false, note: '' },
      { id: uid('CL'), title: '与现有制度、流程、控制衔接完整', checked: false, note: '' },
      { id: uid('CL'), title: '不存在禁止性经营或名单限制情形', checked: false, note: '' }
    ],
    matched: [],
    opinion: { conclusion: null, citedObligationIds: [], suggestion: '' },
    signoff: null,
    createdAt: now()
  };
  complianceState.reviews.unshift(review);
  return id;
}

export function reviewToggleCheck(id: string, itemId: string): void {
  const r = findReview(id);
  if (r.stage === 'APPROVED' || r.stage === 'FEEDBACK') throw new Error('AUD-CMP-409 已归档记录不可修改要点');
  const item = r.checklist.find(c => c.id === itemId);
  if (!item) throw new Error('AUD-CMP-404 要点条目不存在');
  item.checked = !item.checked;
}

export function reviewSaveOpinion(id: string, opinion: ReviewOpinion): void {
  const r = findReview(id);
  if (r.stage === 'APPROVED' || r.stage === 'FEEDBACK') throw new Error('AUD-CMP-409 已归档记录不可提交意见书');
  if (!opinion.conclusion) throw new Error('AUD-CMP-400 请选择审查结论');
  if (!opinion.citedObligationIds.length) throw new Error('AUD-CMP-400 意见书须引用至少一条依据条款');
  if (!opinion.suggestion.trim() && opinion.conclusion !== 'PASS') {
    throw new Error('AUD-CMP-400 有条件通过 / 否决须填写修改建议');
  }
  r.opinion = {
    conclusion: opinion.conclusion,
    citedObligationIds: [...opinion.citedObligationIds],
    suggestion: opinion.suggestion.trim()
  };
  if (r.stage === 'ACCEPTED') r.stage = 'REVIEWING';
}

export function reviewSignoff(id: string, remark: string): void {
  const r = findReview(id);
  if (!r.opinion.conclusion) throw new Error('AUD-CMP-409 请先出具审查意见书');
  if (!r.opinion.citedObligationIds.length) throw new Error('AUD-CMP-409 意见书未引用依据条款，不可签批');
  r.signoff = { signerName: '陈志远', signedAt: now(), remark: remark.trim() };
  r.stage = r.opinion.conclusion === 'PASS' ? 'APPROVED' : 'FEEDBACK';
}

export function reviewReject(id: string, remark: string): void {
  const r = findReview(id);
  const text = (remark || '').trim();
  if (!text) throw new Error('AUD-CMP-400 驳回须填写驳回意见');
  r.signoff = { signerName: '陈志远', signedAt: now(), remark: text };
  r.stage = 'FEEDBACK';
}
