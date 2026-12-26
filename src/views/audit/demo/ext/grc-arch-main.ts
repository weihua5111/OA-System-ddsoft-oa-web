/**
 * 20261225-chenweihua：W31 GRC 架构模块（主组）演示内存库。
 * 覆盖：GRC 架构总览 / 术语词典 / 控制整合 / GRC 协同 / 成熟度 / 管理评审 / 综合报告。
 * 模块级单例 reactive，演示态新增、合并、决议闭环、报告生成等操作实时改写，resetGrcArchMainDemo() 复位。
 * 返回形状与契约一致：分页 { rows, total, pageNum, pageSize }；口径对齐超大型中央企业 GRC 台账。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

// ---------------- 通用枚举 ----------------

export type DomainKey = 'GOVERNANCE' | 'RISK' | 'CONTROL' | 'COMPLIANCE' | 'AUDIT';

export const DOMAIN_MAP: Record<DomainKey, string> = {
  GOVERNANCE: '治理',
  RISK: '风险',
  CONTROL: '内控',
  COMPLIANCE: '合规',
  AUDIT: '审计'
};

export const DOMAIN_OPTIONS = (Object.keys(DOMAIN_MAP) as DomainKey[]).map(k => ({
  label: DOMAIN_MAP[k],
  value: k
}));

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 10): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 10);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ================= GRC 架构总览 =================

export interface ArchComponent {
  name: string;
  desc: string;
}

export interface ArchLayer {
  id: string;
  code: string;
  name: string;
  en: string;
  duty: string;
  componentCount: number;
  maturity: number;
  components: ArchComponent[];
}

export type ArchCoverage = 'COVERED' | 'PARTIAL' | 'MISSING';

export interface ArchMatrixCell {
  covered: ArchCoverage;
}

export interface ArchMatrixRow {
  id: string;
  component: string;
  cells: Record<DomainKey, ArchCoverage>;
}

export interface ArchTimelineNode {
  year: string;
  title: string;
  note: string;
}

export interface ArchOverview {
  layers: ArchLayer[];
  matrix: ArchMatrixRow[];
  timeline: ArchTimelineNode[];
}

const seedLayers: ArchLayer[] = [
  {
    id: 'LAYER-GOV',
    code: 'GRC-L1',
    name: '治理层',
    en: 'Governance Layer',
    duty: '董事会、审计与风险委员会定方向、定政策、定授权，对集团 GRC 整体有效性承担最终责任。',
    componentCount: 3,
    maturity: 4,
    components: [
      { name: '董事会审计与风险委员会', desc: '审议风险管理战略、内控体系与重大风险事项' },
      { name: 'GRC 治理委员会', desc: '统筹风险、内控、合规、审计四条线的协同与资源配置' },
      { name: '分管领导议事机制', desc: '按季度召开治理专题会议，跟踪决议落实情况' }
    ]
  },
  {
    id: 'LAYER-MGT',
    code: 'GRC-L2',
    name: '管理层',
    en: 'Management Layer',
    duty: '风险、内控、合规、审计职能部门组织体系建设、制度落地、过程监督与跨部门协调。',
    componentCount: 4,
    maturity: 4,
    components: [
      { name: '风险管理部', desc: '牵头风险识别、评估、应对与风险地图维护' },
      { name: '内控合规部', desc: '组织内控手册、控制清单与合规义务台账管理' },
      { name: '法律合规部', desc: '监管政策跟踪、合规审查与境外合规支持' },
      { name: '内部审计部', desc: '独立监督评价内控有效性与整改闭环' }
    ]
  },
  {
    id: 'LAYER-EXEC',
    code: 'GRC-L3',
    name: '执行层',
    en: 'Execution Layer',
    duty: '各业务部门、子企业及岗位把风险应对、控制活动、合规要求嵌入业务流程与日常操作。',
    componentCount: 5,
    maturity: 3,
    components: [
      { name: '业务部门风险控制岗', desc: '在采购、销售、资金、工程等流程中落地控制活动' },
      { name: '子企业 GRC 联络人', desc: '承接集团制度并反馈一线执行问题与风险信号' },
      { name: '流程 Owner 机制', desc: '对流程风险与控制设计有效性负直接责任' },
      { name: '岗位权限与职责分离', desc: '按不相容职务分离原则配置系统权限' },
      { name: '一线风险上报渠道', desc: '支持员工、供应商与客户风险信号直报' }
    ]
  },
  {
    id: 'LAYER-DATA',
    code: 'GRC-L4',
    name: '数据层',
    en: 'Data Layer',
    duty: '汇聚风险、控制、合规、审计、监督预警数据，形成统一语义与指标口径，支撑量化评价。',
    componentCount: 4,
    maturity: 3,
    components: [
      { name: 'GRC 数据台账', desc: '风险、控制、合规义务、缺陷与报告统一归档' },
      { name: '监督预警指标库', desc: '按域配置阈值、触发规则与预警分级' },
      { name: '审计证据库', desc: '底稿、样本、访谈记录与整改凭证集中留存' },
      { name: '指标口径中心', desc: '统一成熟度、覆盖率、整改率等指标计算口径' }
    ]
  }
];

const seedMatrix: ArchMatrixRow[] = [
  {
    id: 'MX-01',
    component: '战略与治理议事机制',
    cells: { GOVERNANCE: 'COVERED', RISK: 'PARTIAL', CONTROL: 'MISSING', COMPLIANCE: 'PARTIAL', AUDIT: 'MISSING' }
  },
  {
    id: 'MX-02',
    component: '风险与内控委员会',
    cells: { GOVERNANCE: 'COVERED', RISK: 'COVERED', CONTROL: 'COVERED', COMPLIANCE: 'PARTIAL', AUDIT: 'PARTIAL' }
  },
  {
    id: 'MX-03',
    component: '合规管理部',
    cells: { GOVERNANCE: 'PARTIAL', RISK: 'PARTIAL', CONTROL: 'PARTIAL', COMPLIANCE: 'COVERED', AUDIT: 'MISSING' }
  },
  {
    id: 'MX-04',
    component: '内部审计部',
    cells: { GOVERNANCE: 'PARTIAL', RISK: 'PARTIAL', CONTROL: 'PARTIAL', COMPLIANCE: 'PARTIAL', AUDIT: 'COVERED' }
  },
  {
    id: 'MX-05',
    component: '财务共享中心',
    cells: { GOVERNANCE: 'MISSING', RISK: 'PARTIAL', CONTROL: 'COVERED', COMPLIANCE: 'PARTIAL', AUDIT: 'PARTIAL' }
  },
  {
    id: 'MX-06',
    component: '数字化风控平台',
    cells: { GOVERNANCE: 'MISSING', RISK: 'COVERED', CONTROL: 'PARTIAL', COMPLIANCE: 'PARTIAL', AUDIT: 'MISSING' }
  },
  {
    id: 'MX-07',
    component: 'GRC 管理平台',
    cells: { GOVERNANCE: 'COVERED', RISK: 'COVERED', CONTROL: 'COVERED', COMPLIANCE: 'COVERED', AUDIT: 'PARTIAL' }
  },
  {
    id: 'MX-08',
    component: '审计作业平台',
    cells: { GOVERNANCE: 'MISSING', RISK: 'PARTIAL', CONTROL: 'PARTIAL', COMPLIANCE: 'MISSING', AUDIT: 'COVERED' }
  },
  {
    id: 'MX-09',
    component: '数据中台与指标中心',
    cells: { GOVERNANCE: 'PARTIAL', RISK: 'PARTIAL', CONTROL: 'PARTIAL', COMPLIANCE: 'PARTIAL', AUDIT: 'PARTIAL' }
  },
  {
    id: 'MX-10',
    component: '监督预警中心',
    cells: { GOVERNANCE: 'PARTIAL', RISK: 'COVERED', CONTROL: 'PARTIAL', COMPLIANCE: 'COVERED', AUDIT: 'COVERED' }
  }
];

const seedTimeline: ArchTimelineNode[] = [
  { year: '2023', title: '基础梳理', note: '完成风险分类、控制清单与合规义务台账的首轮梳理' },
  { year: '2024', title: '制度统一', note: '统一集团与子企业内控制度口径，废止重复条款' },
  { year: '2025', title: '流程贯通', note: '风险、控制、合规、审计流程在 GRC 平台贯通运行' },
  { year: '2026', title: '智能协同', note: '监督预警与指标量化评价上线，四职能协同机制固化' },
  { year: '2027', title: '数智引领', note: '推进 AI 辅助风险洞察与持续审计，形成闭环智能治理' }
];

// ================= 术语词典 =================

export type TermStatus = 'ACTIVE' | 'REVIEWING';

export const TERM_STATUS_MAP: Record<TermStatus, string> = { ACTIVE: '已启用', REVIEWING: '评审中' };
export const TERM_STATUS_OPTIONS = (Object.keys(TERM_STATUS_MAP) as TermStatus[]).map(k => ({
  label: TERM_STATUS_MAP[k],
  value: k
}));

export interface TermRef {
  type: string;
  name: string;
  code: string;
}

export interface GrcTerm {
  id: string;
  code: string;
  term: string;
  en: string;
  definition: string;
  domain: DomainKey;
  aliases: string[];
  status: TermStatus;
  refs: TermRef[];
  updatedAt: string;
}

const seedTerms: GrcTerm[] = [
  {
    id: 'TERM-001',
    code: 'GRC-001',
    term: '全面风险管理',
    en: 'Enterprise Risk Management',
    definition: '围绕集团战略目标，对影响目标实现的不确定性进行识别、评估、应对与监控的全过程管理活动。',
    domain: 'RISK',
    aliases: ['ERM', '企业风险管理'],
    status: 'ACTIVE',
    updatedAt: '2026-11-20',
    refs: [{ type: '风险分类', name: '战略风险', code: 'RSK-STRAT-01' }]
  },
  {
    id: 'TERM-002',
    code: 'GRC-002',
    term: '内部控制',
    en: 'Internal Control',
    definition: '由董事会、管理层与全体员工实施，为经营效率、合规经营与财务报告可靠性提供合理保证的过程。',
    domain: 'CONTROL',
    aliases: ['内控'],
    status: 'ACTIVE',
    updatedAt: '2026-11-18',
    refs: [{ type: '控制清单', name: '资金支付控制', code: 'CTL-FUND-01' }]
  },
  {
    id: 'TERM-003',
    code: 'GRC-003',
    term: '合规义务',
    en: 'Compliance Obligation',
    definition: '监管法规、行业准则、合同承诺与内部制度中要求企业必须遵守的强制性规定集合。',
    domain: 'COMPLIANCE',
    aliases: ['合规要求', '合规条款'],
    status: 'ACTIVE',
    updatedAt: '2026-12-02',
    refs: [{ type: '合规义务', name: '数据出境合规要求', code: 'CMP-OBL-08' }]
  },
  {
    id: 'TERM-004',
    code: 'GRC-004',
    term: '三道防线',
    en: 'Three Lines of Defense',
    definition: '业务部门第一道防线自我控制，风险与合规职能第二道防线监督支持，内部审计第三道防线独立评价。',
    domain: 'GOVERNANCE',
    aliases: ['三线模型'],
    status: 'ACTIVE',
    updatedAt: '2026-10-29',
    refs: [{ type: '治理机制', name: 'GRC 治理委员会', code: 'GOV-COM-01' }]
  },
  {
    id: 'TERM-005',
    code: 'GRC-005',
    term: '关键风险',
    en: 'Key Risk',
    definition: '发生概率高或影响重大、可能显著影响战略目标或经营业绩，需要纳入重点监控的风险事项。',
    domain: 'RISK',
    aliases: ['重大风险', '重点风险'],
    status: 'ACTIVE',
    updatedAt: '2026-12-05',
    refs: [{ type: '风险清单', name: '大额合同履约风险', code: 'RSK-CONT-03' }]
  },
  {
    id: 'TERM-006',
    code: 'GRC-006',
    term: '关键控制',
    en: 'Key Control',
    definition: '对风险应对起决定性作用，若失效将显著增加风险敞口，须重点测试与持续监控的控制活动。',
    domain: 'CONTROL',
    aliases: ['核心控制'],
    status: 'ACTIVE',
    updatedAt: '2026-11-27',
    refs: [{ type: '控制清单', name: '采购审批控制', code: 'CTL-PUR-02' }]
  },
  {
    id: 'TERM-007',
    code: 'GRC-007',
    term: '合规风险',
    en: 'Compliance Risk',
    definition: '因未遵守法律法规、监管要求、行业准则或内部制度而可能遭受处罚、损失或声誉损害的风险。',
    domain: 'COMPLIANCE',
    aliases: ['合规性风险'],
    status: 'ACTIVE',
    updatedAt: '2026-11-15',
    refs: [{ type: '风险分类', name: '合规风险', code: 'RSK-CMPL-02' }]
  },
  {
    id: 'TERM-008',
    code: 'GRC-008',
    term: '内控缺陷',
    en: 'Internal Control Deficiency',
    definition: '控制设计或运行不能及时预防、发现并纠正风险，按影响程度分为一般缺陷、重要缺陷与重大缺陷。',
    domain: 'CONTROL',
    aliases: ['内控问题', '控制缺陷'],
    status: 'ACTIVE',
    updatedAt: '2026-12-08',
    refs: [{ type: '缺陷清单', name: '审批权限越权', code: 'DEF-012' }]
  },
  {
    id: 'TERM-009',
    code: 'GRC-009',
    term: '审计独立性',
    en: 'Audit Independence',
    definition: '内部审计部门在组织地位、汇报关系与人员安排上独立于被审计对象，以保证客观评价。',
    domain: 'AUDIT',
    aliases: ['审计客观独立性'],
    status: 'REVIEWING',
    updatedAt: '2026-12-10',
    refs: [{ type: '审计项目', name: '境外子企业专项审计', code: 'AUD-2026-05' }]
  },
  {
    id: 'TERM-010',
    code: 'GRC-010',
    term: '风险敞口',
    en: 'Risk Exposure',
    definition: '风险事件发生后可能造成的损失规模，通常结合发生概率与影响程度进行量化评估。',
    domain: 'RISK',
    aliases: ['风险暴露'],
    status: 'REVIEWING',
    updatedAt: '2026-12-11',
    refs: [{ type: '风险清单', name: '汇率波动风险', code: 'RSK-FX-04' }]
  }
];

// ================= 控制整合 =================

export type MergeSuggestion = 'MERGE' | 'KEEP' | 'REVIEW';
export type MergeStatus = 'PENDING' | 'DECIDED' | 'MERGED';

export const MERGE_SUGGESTION_MAP: Record<MergeSuggestion, string> = {
  MERGE: '建议合并',
  KEEP: '保留独立',
  REVIEW: '待评估'
};
export const MERGE_SUGGESTION_OPTIONS = (Object.keys(MERGE_SUGGESTION_MAP) as MergeSuggestion[]).map(k => ({
  label: MERGE_SUGGESTION_MAP[k],
  value: k
}));

export const MERGE_STATUS_MAP: Record<MergeStatus, string> = { PENDING: '待处理', DECIDED: '已决策', MERGED: '已整合' };
export const MERGE_STATUS_OPTIONS = (Object.keys(MERGE_STATUS_MAP) as MergeStatus[]).map(k => ({
  label: MERGE_STATUS_MAP[k],
  value: k
}));

export interface MergeControl {
  code: string;
  name: string;
}

export interface MergeItem {
  id: string;
  code: string;
  controlA: MergeControl;
  controlB: MergeControl;
  similarity: number;
  suggestion: MergeSuggestion;
  status: MergeStatus;
  reason: string;
  mergedName: string | null;
  owner: string;
  updatedAt: string;
}

const seedMerges: MergeItem[] = [
  {
    id: 'MRG-001',
    code: 'MRG-2026-01',
    controlA: { code: 'CTL-PUR-01', name: '采购申请部门负责人审批' },
    controlB: { code: 'CTL-PUR-02', name: '采购需求部门主管复核' },
    similarity: 92,
    suggestion: 'MERGE',
    status: 'MERGED',
    reason: '两者复核环节重叠，合并为采购需求分级审批控制，保留金额分层授权。',
    mergedName: '采购需求分级审批控制',
    owner: '采购管理部',
    updatedAt: '2026-11-22'
  },
  {
    id: 'MRG-002',
    code: 'MRG-2026-02',
    controlA: { code: 'CTL-PAY-01', name: '付款单据财务复核' },
    controlB: { code: 'CTL-PAY-03', name: '付款凭证会计审核' },
    similarity: 88,
    suggestion: 'MERGE',
    status: 'MERGED',
    reason: '复核与会计审核环节重复，合并为付款单据财务审核控制，附凭证与合同校验。',
    mergedName: '付款单据财务审核控制',
    owner: '财务部',
    updatedAt: '2026-11-25'
  },
  {
    id: 'MRG-003',
    code: 'MRG-2026-03',
    controlA: { code: 'CTL-CON-01', name: '合同法务会签' },
    controlB: { code: 'CTL-CON-04', name: '合同合规条款审查' },
    similarity: 76,
    suggestion: 'MERGE',
    status: 'DECIDED',
    reason: '法律会签已覆盖合规条款，合并为合同法律合规会审控制。',
    mergedName: '合同法律合规会审控制',
    owner: '法律合规部',
    updatedAt: '2026-12-03'
  },
  {
    id: 'MRG-004',
    code: 'MRG-2026-04',
    controlA: { code: 'CTL-EMP-01', name: '入职资料核验' },
    controlB: { code: 'CTL-EMP-02', name: '背景调查复核' },
    similarity: 61,
    suggestion: 'REVIEW',
    status: 'PENDING',
    reason: '部分环节相近，但背景调查涉及外部征信，需评估合并后责任边界。',
    mergedName: null,
    owner: '人力资源部',
    updatedAt: '2026-12-06'
  },
  {
    id: 'MRG-005',
    code: 'MRG-2026-05',
    controlA: { code: 'CTL-INV-01', name: '存货盘点监盘' },
    controlB: { code: 'CTL-INV-03', name: '库存账实差异复核' },
    similarity: 58,
    suggestion: 'KEEP',
    status: 'DECIDED',
    reason: '监盘是现场观察程序，差异复核是事后分析程序，职责不同，保留独立。',
    mergedName: null,
    owner: '财务部',
    updatedAt: '2026-12-07'
  },
  {
    id: 'MRG-006',
    code: 'MRG-2026-06',
    controlA: { code: 'CTL-SAL-01', name: '客户授信额度审批' },
    controlB: { code: 'CTL-SAL-05', name: '客户信用等级复核' },
    similarity: 71,
    suggestion: 'REVIEW',
    status: 'PENDING',
    reason: '额度审批与等级复核关联紧密，需结合信用管理流程再定整合方式。',
    mergedName: null,
    owner: '市场经营部',
    updatedAt: '2026-12-09'
  },
  {
    id: 'MRG-007',
    code: 'MRG-2026-07',
    controlA: { code: 'CTL-CAP-01', name: '固定资产购置审批' },
    controlB: { code: 'CTL-CAP-02', name: '资本性支出预算校验' },
    similarity: 67,
    suggestion: 'MERGE',
    status: 'PENDING',
    reason: '审批与预算校验可串联为资本性支出立项控制，待财务确认预算口径。',
    mergedName: null,
    owner: '财务部',
    updatedAt: '2026-12-12'
  },
  {
    id: 'MRG-008',
    code: 'MRG-2026-08',
    controlA: { code: 'CTL-IT-01', name: '账号开通审批' },
    controlB: { code: 'CTL-IT-02', name: '权限角色分配复核' },
    similarity: 83,
    suggestion: 'MERGE',
    status: 'DECIDED',
    reason: '开通与分配复核整合为账号权限审批控制，纳入季度权限复核。',
    mergedName: '账号权限审批控制',
    owner: '信息化部',
    updatedAt: '2026-12-14'
  }
];

// ================= GRC 协同 =================

export type SynergyStatus = 'OPEN' | 'COORDINATING' | 'CLOSED';

export const SYNERGY_STATUS_MAP: Record<SynergyStatus, string> = {
  OPEN: '待协同',
  COORDINATING: '协同中',
  CLOSED: '已闭环'
};
export const SYNERGY_STATUS_OPTIONS = (Object.keys(SYNERGY_STATUS_MAP) as SynergyStatus[]).map(k => ({
  label: SYNERGY_STATUS_MAP[k],
  value: k
}));

export interface SynergyRecord {
  time: string;
  actor: string;
  content: string;
}

export interface SynergyItem {
  id: string;
  code: string;
  topic: string;
  functions: DomainKey[];
  leadParty: string;
  status: SynergyStatus;
  lastSyncAt: string;
  description: string;
  records: SynergyRecord[];
}

const seedSynergies: SynergyItem[] = [
  {
    id: 'SYN-001',
    code: 'SYN-2026-01',
    topic: '大额合同履约风险联合管控',
    functions: ['RISK', 'CONTROL', 'COMPLIANCE'],
    leadParty: '风险管理部',
    status: 'COORDINATING',
    lastSyncAt: '2026-12-18 10:20',
    description: '针对大额采购与销售合同，风险、内控、合规职能联合梳理履约风险点与控制措施。',
    records: [
      { time: '2026-12-05 09:30', actor: '风险管理部', content: '完成 20 份大额合同履约风险点初筛，形成风险清单。' },
      { time: '2026-12-12 14:00', actor: '内控合规部', content: '复核合同条款与控制缺口，提出 6 项控制强化建议。' },
      { time: '2026-12-18 10:20', actor: '法律合规部', content: '确认合规条款嵌入方案，跟踪后续合同范本修订。' }
    ]
  },
  {
    id: 'SYN-002',
    code: 'SYN-2026-02',
    topic: '境外投资合规风险联动排查',
    functions: ['COMPLIANCE', 'RISK', 'AUDIT'],
    leadParty: '法律合规部',
    status: 'COORDINATING',
    lastSyncAt: '2026-12-16 16:40',
    description: '联合排查境外子企业与项目所在国监管政策、制裁与数据合规风险，审计职能同步取证。',
    records: [
      { time: '2026-11-28 11:00', actor: '法律合规部', content: '梳理东南亚、欧洲重点国别监管政策变化清单。' },
      { time: '2026-12-10 15:30', actor: '风险管理部', content: '评估政策变化对境外业务的风险敞口与应对优先级。' },
      { time: '2026-12-16 16:40', actor: '内部审计部', content: '抽取境外机构台账与合规凭证，纳入专项审计样本。' }
    ]
  },
  {
    id: 'SYN-003',
    code: 'SYN-2026-03',
    topic: '采购环节舞弊风险专项治理',
    functions: ['CONTROL', 'AUDIT', 'RISK'],
    leadParty: '内部审计部',
    status: 'OPEN',
    lastSyncAt: '2026-12-08 09:10',
    description: '围绕供应商准入、评标定标、合同执行与付款环节，联合识别舞弊风险并设计监督措施。',
    records: [
      { time: '2026-12-08 09:10', actor: '内部审计部', content: '明确专项治理范围与职能分工，待风险与内控部门进场。' }
    ]
  },
  {
    id: 'SYN-004',
    code: 'SYN-2026-04',
    topic: '资金支付控制有效性复核',
    functions: ['CONTROL', 'AUDIT'],
    leadParty: '内控合规部',
    status: 'CLOSED',
    lastSyncAt: '2026-11-30 17:20',
    description: '复核资金支付审批、复核与对账控制有效性，问题缺陷已纳入整改跟踪。',
    records: [
      { time: '2026-11-18 10:00', actor: '内控合规部', content: '抽取付款样本穿行测试，记录控制设计与运行问题。' },
      { time: '2026-11-30 17:20', actor: '内部审计部', content: '复核整改证据，确认缺陷闭环，专项协同结束。' }
    ]
  },
  {
    id: 'SYN-005',
    code: 'SYN-2026-05',
    topic: '数据安全与个人信息保护协同',
    functions: ['COMPLIANCE', 'RISK', 'CONTROL'],
    leadParty: '法律合规部',
    status: 'OPEN',
    lastSyncAt: '2026-12-19 11:05',
    description: '围绕个人信息收集、存储、共享与出境流程，联合识别合规与信息安全风险并完善控制。',
    records: [
      {
        time: '2026-12-19 11:05',
        actor: '法律合规部',
        content: '启动数据资产与个人信息处理活动盘点，待风险部门参与评估。'
      }
    ]
  },
  {
    id: 'SYN-006',
    code: 'SYN-2026-06',
    topic: '整改缺陷跨部门跟踪',
    functions: ['AUDIT', 'CONTROL'],
    leadParty: '内部审计部',
    status: 'COORDINATING',
    lastSyncAt: '2026-12-17 13:50',
    description: '将内外部审计、自查发现的缺陷统一纳入跟踪台账，内控部门督促责任部门按期整改。',
    records: [
      { time: '2026-12-02 09:00', actor: '内部审计部', content: '汇总本年度审计缺陷 18 项，明确责任部门与整改期限。' },
      { time: '2026-12-17 13:50', actor: '内控合规部', content: '核对整改进度，2 项超期缺陷已提示责任部门分管领导。' }
    ]
  },
  {
    id: 'SYN-007',
    code: 'SYN-2026-07',
    topic: '合规义务更新与制度衔接',
    functions: ['COMPLIANCE', 'GOVERNANCE'],
    leadParty: '法律合规部',
    status: 'CLOSED',
    lastSyncAt: '2026-11-22 15:00',
    description: '跟踪新发布监管政策，更新合规义务台账并推动相关制度条款衔接修订。',
    records: [
      { time: '2026-11-10 10:30', actor: '法律合规部', content: '梳理新出台监管要求 11 项，映射到对应业务制度。' },
      { time: '2026-11-22 15:00', actor: '风险管理部', content: '完成制度修订建议会签，协同事项归档。' }
    ]
  }
];

// ================= 成熟度 =================

export type MaturityLevel = 1 | 2 | 3 | 4 | 5;

export interface MaturityDimension {
  id: string;
  code: string;
  name: string;
  level: MaturityLevel;
  score: number;
  desc: string;
  benchmark: number;
  trend: Array<{ year: string; score: number }>;
}

const seedMaturity: MaturityDimension[] = [
  {
    id: 'MAT-STR',
    code: 'MAT-D1',
    name: '战略治理',
    level: 4,
    score: 78,
    benchmark: 72,
    desc: '董事会与 GRC 委员会职责清晰，风险偏好与战略目标对齐，治理决议跟踪闭环。',
    trend: [
      { year: '2023', score: 58 },
      { year: '2024', score: 64 },
      { year: '2025', score: 71 },
      { year: '2026', score: 78 }
    ]
  },
  {
    id: 'MAT-ORG',
    code: 'MAT-D2',
    name: '组织职能',
    level: 3,
    score: 66,
    benchmark: 70,
    desc: '风险、内控、合规、审计职能已设岗定责，子企业联络机制仍需补强。',
    trend: [
      { year: '2023', score: 52 },
      { year: '2024', score: 58 },
      { year: '2025', score: 62 },
      { year: '2026', score: 66 }
    ]
  },
  {
    id: 'MAT-PRC',
    code: 'MAT-D3',
    name: '流程机制',
    level: 4,
    score: 74,
    benchmark: 71,
    desc: '风险评估、控制活动、合规审查与审计监督流程贯通，关键流程嵌入系统运行。',
    trend: [
      { year: '2023', score: 55 },
      { year: '2024', score: 61 },
      { year: '2025', score: 69 },
      { year: '2026', score: 74 }
    ]
  },
  {
    id: 'MAT-DAT',
    code: 'MAT-D4',
    name: '数据量化',
    level: 3,
    score: 61,
    benchmark: 68,
    desc: '风险、控制与审计台账基本完整，指标口径统一与数据自动取数仍在完善中。',
    trend: [
      { year: '2023', score: 46 },
      { year: '2024', score: 52 },
      { year: '2025', score: 57 },
      { year: '2026', score: 61 }
    ]
  },
  {
    id: 'MAT-TEC',
    code: 'MAT-D5',
    name: '技术工具',
    level: 3,
    score: 59,
    benchmark: 66,
    desc: 'GRC 平台与审计作业平台上线运行，智能预警与持续审计能力有待提升。',
    trend: [
      { year: '2023', score: 44 },
      { year: '2024', score: 50 },
      { year: '2025', score: 55 },
      { year: '2026', score: 59 }
    ]
  },
  {
    id: 'MAT-CUL',
    code: 'MAT-D6',
    name: '合规文化',
    level: 4,
    score: 72,
    benchmark: 69,
    desc: '培训、竞赛与宣传活动常态化，员工风险与合规意识持续增强。',
    trend: [
      { year: '2023', score: 57 },
      { year: '2024', score: 62 },
      { year: '2025', score: 68 },
      { year: '2026', score: 72 }
    ]
  }
];

// ================= 管理评审 =================

export type ReviewStatus = 'PLANNED' | 'HELD' | 'CLOSED';
export type DecisionStatus = 'OPEN' | 'DOING' | 'CLOSED';

export const REVIEW_STATUS_MAP: Record<ReviewStatus, string> = { PLANNED: '待召开', HELD: '已召开', CLOSED: '已闭环' };
export const REVIEW_STATUS_OPTIONS = (Object.keys(REVIEW_STATUS_MAP) as ReviewStatus[]).map(k => ({
  label: REVIEW_STATUS_MAP[k],
  value: k
}));

export const DECISION_STATUS_MAP: Record<DecisionStatus, string> = {
  OPEN: '待落实',
  DOING: '落实中',
  CLOSED: '已闭环'
};

export interface ReviewMaterial {
  label: string;
  content: string;
}

export interface ReviewDecision {
  id: string;
  code: string;
  title: string;
  owner: string;
  status: DecisionStatus;
  dueDate: string;
}

export interface MgmtReview {
  id: string;
  code: string;
  period: string;
  date: string;
  host: string;
  inputCount: number;
  outputCount: number;
  decisionCount: number;
  status: ReviewStatus;
  inputs: ReviewMaterial[];
  outputs: ReviewMaterial[];
  decisions: ReviewDecision[];
}

const seedReviews: MgmtReview[] = [
  {
    id: 'REV-001',
    code: 'MR-2026-01',
    period: '2026 年上半年',
    date: '2026-07-18',
    host: '集团分管领导',
    inputCount: 5,
    outputCount: 4,
    decisionCount: 4,
    status: 'CLOSED',
    inputs: [
      { label: '风险管理报告', content: '上半年重大风险 12 项，风险地图与应对措施更新情况。' },
      { label: '内控评价报告', content: '关键控制 86 项测试结果，发现一般缺陷 5 项。' },
      { label: '合规义务台账', content: '新增监管要求 9 项，合规风险排查与整改情况。' },
      { label: '内部审计报告', content: '本年度审计项目完成情况与典型问题缺陷。' },
      { label: '监督预警情况', content: '预警指标触发 14 次，处置时效与重复预警分析。' }
    ],
    outputs: [
      { label: '体系改进方向', content: '补强数据量化与技术工具两项短板，纳入下半年重点。' },
      { label: '资源配置意见', content: '增加风险合规岗位配置，子企业联络人机制全覆盖。' }
    ],
    decisions: [
      {
        id: 'DEC-001',
        code: 'DEC-2026-01',
        title: '完成关键控制清单年度复核',
        owner: '内控合规部',
        status: 'CLOSED',
        dueDate: '2026-09-30'
      },
      {
        id: 'DEC-002',
        code: 'DEC-2026-02',
        title: '上线监督预警指标二期',
        owner: '风险管理部',
        status: 'CLOSED',
        dueDate: '2026-10-31'
      },
      {
        id: 'DEC-003',
        code: 'DEC-2026-03',
        title: '完善境外合规台账',
        owner: '法律合规部',
        status: 'CLOSED',
        dueDate: '2026-11-30'
      },
      {
        id: 'DEC-004',
        code: 'DEC-2026-04',
        title: '开展采购舞弊专项排查',
        owner: '内部审计部',
        status: 'CLOSED',
        dueDate: '2026-12-15'
      }
    ]
  },
  {
    id: 'REV-002',
    code: 'MR-2026-02',
    period: '2026 年第三季度',
    date: '2026-10-22',
    host: '集团总经理',
    inputCount: 5,
    outputCount: 3,
    decisionCount: 3,
    status: 'HELD',
    inputs: [
      { label: '风险监测报告', content: '三季度风险变化与新增重大风险应对情况。' },
      { label: '缺陷整改跟踪', content: '缺陷 18 项整改进度与超期事项说明。' },
      { label: '合规审查情况', content: '境外合规与数据安全审查要点。' },
      { label: '审计发现汇总', content: '专项审计发现与管理建议。' },
      { label: '成熟度自评', content: '六维度成熟度得分与对标差距。' }
    ],
    outputs: [{ label: '改进优先级', content: '优先推进数据中台与指标口径统一，支撑量化评价。' }],
    decisions: [
      {
        id: 'DEC-005',
        code: 'DEC-2026-05',
        title: '统一下辖指标计算口径',
        owner: '风险管理部',
        status: 'DOING',
        dueDate: '2027-01-31'
      },
      {
        id: 'DEC-006',
        code: 'DEC-2026-06',
        title: '补齐子企业 GRC 联络人',
        owner: '内控合规部',
        status: 'DOING',
        dueDate: '2027-02-28'
      },
      {
        id: 'DEC-007',
        code: 'DEC-2026-07',
        title: '推进持续审计试点',
        owner: '内部审计部',
        status: 'OPEN',
        dueDate: '2027-03-31'
      }
    ]
  },
  {
    id: 'REV-003',
    code: 'MR-2026-03',
    period: '2026 年年度',
    date: '2027-01-15',
    host: '董事会审计与风险委员会',
    inputCount: 6,
    outputCount: 0,
    decisionCount: 0,
    status: 'PLANNED',
    inputs: [
      { label: '年度 GRC 综合报告', content: '全年治理、风险、内控、合规、审计五域评价结果。' },
      { label: '成熟度评估报告', content: '六维度成熟度评分与行业对标差距。' }
    ],
    outputs: [],
    decisions: []
  },
  {
    id: 'REV-004',
    code: 'MR-2025-04',
    period: '2025 年下半年',
    date: '2026-01-20',
    host: '集团分管领导',
    inputCount: 4,
    outputCount: 3,
    decisionCount: 3,
    status: 'CLOSED',
    inputs: [
      { label: '风险地图更新', content: '2025 年末风险分类与重大风险应对回顾。' },
      { label: '内控测试结果', content: '关键控制有效性测试与缺陷整改情况。' },
      { label: '合规检查通报', content: '监管检查与内部合规自查结果。' },
      { label: '审计整改台账', content: '历年审计缺陷闭环情况。' }
    ],
    outputs: [{ label: '体系运行结论', content: 'GRC 体系总体有效，重点补强组织与技术短板。' }],
    decisions: [
      {
        id: 'DEC-008',
        code: 'DEC-2025-08',
        title: '完成制度手册修订发布',
        owner: '内控合规部',
        status: 'CLOSED',
        dueDate: '2026-03-31'
      },
      {
        id: 'DEC-009',
        code: 'DEC-2025-09',
        title: '建设 GRC 管理平台一期',
        owner: '信息化部',
        status: 'CLOSED',
        dueDate: '2026-06-30'
      },
      {
        id: 'DEC-010',
        code: 'DEC-2025-10',
        title: '开展合规培训全覆盖',
        owner: '法律合规部',
        status: 'CLOSED',
        dueDate: '2026-08-31'
      }
    ]
  },
  {
    id: 'REV-005',
    code: 'MR-2026-04',
    period: '2026 年第二季度',
    date: '2026-04-18',
    host: '集团副总经理',
    inputCount: 4,
    outputCount: 2,
    decisionCount: 2,
    status: 'CLOSED',
    inputs: [
      { label: '一季度风险回顾', content: '重大风险变化与应对措施落实情况。' },
      { label: '内控缺陷清单', content: '一季度自查发现缺陷与整改安排。' },
      { label: '合规政策跟踪', content: '新出台监管政策与合规义务映射。' },
      { label: '审计项目计划', content: '年度审计计划与上半年项目安排。' }
    ],
    outputs: [{ label: '协同机制建议', content: '强化风险、内控、合规、审计跨职能例会节奏。' }],
    decisions: [
      {
        id: 'DEC-011',
        code: 'DEC-2026-11',
        title: '建立 GRC 月度协同例会',
        owner: '风险管理部',
        status: 'CLOSED',
        dueDate: '2026-05-31'
      },
      {
        id: 'DEC-012',
        code: 'DEC-2026-12',
        title: '完善供应商准入审查',
        owner: '市场经营部',
        status: 'CLOSED',
        dueDate: '2026-07-31'
      }
    ]
  }
];

// ================= 综合报告 =================

export type ReportStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export const REPORT_STATUS_MAP: Record<ReportStatus, string> = {
  DRAFT: '草稿',
  PUBLISHED: '已发布',
  ARCHIVED: '已归档'
};
export const REPORT_STATUS_OPTIONS = (Object.keys(REPORT_STATUS_MAP) as ReportStatus[]).map(k => ({
  label: REPORT_STATUS_MAP[k],
  value: k
}));

export interface ReportDomainScore {
  governance: number;
  risk: number;
  control: number;
  compliance: number;
  audit: number;
}

export interface GrcReport {
  id: string;
  code: string;
  name: string;
  period: string;
  score: number;
  status: ReportStatus;
  domainScores: ReportDomainScore;
  summary: string;
  generatedAt: string;
}

const seedReports: GrcReport[] = [
  {
    id: 'RPT-001',
    code: 'RPT-GRC-2026-H1',
    name: '2026 年上半年 GRC 综合评价报告',
    period: '2026 年上半年',
    score: 76,
    status: 'PUBLISHED',
    generatedAt: '2026-07-20 09:30',
    domainScores: { governance: 80, risk: 77, control: 75, compliance: 76, audit: 73 },
    summary:
      '上半年治理与流程机制运行平稳，风险识别与控制活动覆盖率提升；数据量化与技术工具仍是主要短板，境外合规与采购舞弊风险需重点跟踪。'
  },
  {
    id: 'RPT-002',
    code: 'RPT-GRC-2026-Q3',
    name: '2026 年第三季度 GRC 运行报告',
    period: '2026 年第三季度',
    score: 73,
    status: 'PUBLISHED',
    generatedAt: '2026-10-25 14:10',
    domainScores: { governance: 77, risk: 72, control: 74, compliance: 73, audit: 70 },
    summary:
      '三季度风险总体可控，缺陷整改按计划推进；监督预警覆盖范围扩大，但指标自动取数与持续审计能力不足，成熟度对标仍有差距。'
  },
  {
    id: 'RPT-003',
    code: 'RPT-GRC-2026-Q2',
    name: '2026 年第二季度 GRC 运行报告',
    period: '2026 年第二季度',
    score: 71,
    status: 'ARCHIVED',
    generatedAt: '2026-07-05 10:00',
    domainScores: { governance: 74, risk: 70, control: 72, compliance: 71, audit: 68 },
    summary:
      '二季度内控评价与合规审查按计划完成，跨职能协同例会机制固化；数据台账完整性提升，境外机构合规台账仍需补全。'
  },
  {
    id: 'RPT-004',
    code: 'RPT-GRC-2025',
    name: '2025 年度 GRC 综合评价报告',
    period: '2025 年度',
    score: 69,
    status: 'ARCHIVED',
    generatedAt: '2026-01-22 16:30',
    domainScores: { governance: 72, risk: 68, control: 70, compliance: 69, audit: 66 },
    summary:
      '2025 年 GRC 体系完成制度统一与平台一期建设，风险、内控、合规、审计流程贯通；组织配置与技术工具为下一年度改进重点。'
  },
  {
    id: 'RPT-005',
    code: 'RPT-GRC-2026-Q4',
    name: '2026 年第四季度 GRC 运行报告',
    period: '2026 年第四季度',
    score: 0,
    status: 'DRAFT',
    generatedAt: '2026-12-20 11:00',
    domainScores: { governance: 0, risk: 0, control: 0, compliance: 0, audit: 0 },
    summary: '报告编制中，待四季度风险、控制、合规与审计数据归集后生成综合评分与结论。'
  },
  {
    id: 'RPT-006',
    code: 'RPT-GRC-2026-Q1',
    name: '2026 年第一季度 GRC 运行报告',
    period: '2026 年第一季度',
    score: 68,
    status: 'ARCHIVED',
    generatedAt: '2026-04-10 09:20',
    domainScores: { governance: 71, risk: 67, control: 69, compliance: 68, audit: 65 },
    summary: '一季度完成风险地图首轮更新与控制清单梳理，合规政策跟踪机制建立；审计项目按年度计划启动。'
  },
  {
    id: 'RPT-007',
    code: 'RPT-GRC-SPECIAL-01',
    name: '境外业务合规风险专项报告',
    period: '2026 年专项',
    score: 70,
    status: 'PUBLISHED',
    generatedAt: '2026-12-08 15:40',
    domainScores: { governance: 68, risk: 71, control: 67, compliance: 74, audit: 70 },
    summary: '专项排查境外重点国别监管政策、制裁与数据合规风险，形成台账与应对清单；审计取证已纳入下一年度专项计划。'
  }
];

// ---------------- 内存状态与复位 ----------------

export const grcArchMainState = reactive({
  terms: [...seedTerms],
  merges: [...seedMerges],
  synergies: [...seedSynergies],
  maturity: [...seedMaturity],
  reviews: [...seedReviews],
  reports: [...seedReports]
});

export function resetGrcArchMainDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  grcArchMainState.terms = clone(seedTerms);
  grcArchMainState.merges = clone(seedMerges);
  grcArchMainState.synergies = clone(seedSynergies);
  grcArchMainState.maturity = clone(seedMaturity);
  grcArchMainState.reviews = clone(seedReviews);
  grcArchMainState.reports = clone(seedReports);
}

resetGrcArchMainDemo();

// ---------------- 架构总览 ----------------

export function archOverview(): ArchOverview {
  return { layers: seedLayers, matrix: seedMatrix, timeline: seedTimeline };
}

// ---------------- 术语词典 ----------------

export function termPage(params: {
  domain?: DomainKey;
  status?: TermStatus;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<GrcTerm> {
  const text = kw(params.keyword);
  const list = grcArchMainState.terms.filter(t => {
    if (params.domain && t.domain !== params.domain) return false;
    if (params.status && t.status !== params.status) return false;
    if (text) {
      const hit = [t.term, t.en, t.definition, t.code, ...t.aliases].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function termDetail(id: string): GrcTerm {
  const t = grcArchMainState.terms.find(x => x.id === id);
  if (!t) throw new Error('AUD-GRC-404 术语不存在');
  return t;
}

let termSeq = seedTerms.length;
export function termCreate(cmd: {
  term: string;
  en: string;
  definition: string;
  domain: DomainKey;
  aliases: string[];
}): string {
  const term = (cmd.term || '').trim();
  if (!term) throw new Error('AUD-GRC-400 术语名称不能为空');
  if (!cmd.definition?.trim()) throw new Error('AUD-GRC-400 术语定义不能为空');
  if (grcArchMainState.terms.some(x => x.term === term)) throw new Error('AUD-GRC-409 同名术语已存在');
  termSeq += 1;
  const item: GrcTerm = {
    id: `TERM-${String(termSeq).padStart(3, '0')}`,
    code: `GRC-${String(termSeq).padStart(3, '0')}`,
    term,
    en: cmd.en || '',
    definition: cmd.definition.trim(),
    domain: cmd.domain,
    aliases: cmd.aliases || [],
    status: 'REVIEWING',
    refs: [],
    updatedAt: '2026-12-25'
  };
  grcArchMainState.terms.unshift(item);
  return item.id;
}

// ---------------- 控制整合 ----------------

export function mergePage(params: {
  suggestion?: MergeSuggestion;
  status?: MergeStatus;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<MergeItem> {
  const text = kw(params.keyword);
  const list = grcArchMainState.merges.filter(m => {
    if (params.suggestion && m.suggestion !== params.suggestion) return false;
    if (params.status && m.status !== params.status) return false;
    if (text) {
      const hit = [m.controlA.name, m.controlB.name, m.controlA.code, m.controlB.code, m.code].some(v =>
        kw(v).includes(text)
      );
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function mergeDetail(id: string): MergeItem {
  const m = grcArchMainState.merges.find(x => x.id === id);
  if (!m) throw new Error('AUD-GRC-404 整合事项不存在');
  return m;
}

export function mergeDecision(id: string, decision: MergeSuggestion, reason: string): void {
  const m = grcArchMainState.merges.find(x => x.id === id);
  if (!m) throw new Error('AUD-GRC-404 整合事项不存在');
  if (m.status === 'MERGED') throw new Error('AUD-GRC-409 已整合事项不可重复决策');
  m.suggestion = decision;
  m.reason = reason?.trim() || m.reason;
  if (decision === 'MERGE') {
    m.mergedName ||= `${m.controlA.name}（整合）`;
    m.status = 'MERGED';
  } else {
    m.status = 'DECIDED';
  }
  m.updatedAt = dayjs().format('YYYY-MM-DD');
}

// ---------------- GRC 协同 ----------------

export function synergyPage(params: {
  function?: DomainKey;
  status?: SynergyStatus;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<SynergyItem> {
  const text = kw(params.keyword);
  const list = grcArchMainState.synergies.filter(s => {
    if (params.function && !s.functions.includes(params.function)) return false;
    if (params.status && s.status !== params.status) return false;
    if (text && ![s.topic, s.leadParty, s.code, s.description].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function synergyDetail(id: string): SynergyItem {
  const s = grcArchMainState.synergies.find(x => x.id === id);
  if (!s) throw new Error('AUD-GRC-404 协同事项不存在');
  return s;
}

let synSeq = seedSynergies.length;
export function synergyCreate(cmd: {
  topic: string;
  functions: DomainKey[];
  leadParty: string;
  description: string;
}): string {
  const topic = (cmd.topic || '').trim();
  if (!topic) throw new Error('AUD-GRC-400 协同主题不能为空');
  if (!cmd.functions?.length) throw new Error('AUD-GRC-400 请至少选择一个协同职能');
  synSeq += 1;
  const item: SynergyItem = {
    id: `SYN-${String(synSeq).padStart(3, '0')}`,
    code: `SYN-2026-${String(synSeq).padStart(2, '0')}`,
    topic,
    functions: cmd.functions,
    leadParty: cmd.leadParty || '风险管理部',
    status: 'OPEN',
    lastSyncAt: '2026-12-25 09:00',
    description: cmd.description || '',
    records: [
      {
        time: '2026-12-25 09:00',
        actor: cmd.leadParty || '风险管理部',
        content: '协同事项已发起，待相关职能进场对接。'
      }
    ]
  };
  grcArchMainState.synergies.unshift(item);
  return item.id;
}

// ---------------- 成熟度 ----------------

export function maturityDimensions(): MaturityDimension[] {
  return grcArchMainState.maturity;
}

export function maturityDetail(id: string): MaturityDimension {
  const d = grcArchMainState.maturity.find(x => x.id === id);
  if (!d) throw new Error('AUD-GRC-404 成熟度维度不存在');
  return d;
}

export function maturityEvaluate(): MaturityDimension[] {
  grcArchMainState.maturity.forEach(d => {
    const boost = d.score < 70 ? 2 : 1;
    d.score = Math.min(100, d.score + boost);
    d.level = Math.max(1, Math.min(5, Math.round(d.score / 20))) as MaturityLevel;
    const last = d.trend[d.trend.length - 1];
    if (last) last.score = d.score;
  });
  return grcArchMainState.maturity;
}

// ---------------- 管理评审 ----------------

export function reviewPage(params: {
  year?: string;
  status?: ReviewStatus;
  pageNum?: number;
  pageSize?: number;
}): PageData<MgmtReview> {
  const list = grcArchMainState.reviews.filter(r => {
    if (params.status && r.status !== params.status) return false;
    if (params.year && !r.period.includes(params.year)) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function reviewDetail(id: string): MgmtReview {
  const r = grcArchMainState.reviews.find(x => x.id === id);
  if (!r) throw new Error('AUD-GRC-404 管理评审不存在');
  return r;
}

let reviewSeq = seedReviews.length;
export function reviewCreate(cmd: { period: string; host: string; date: string }): string {
  if (!cmd.period?.trim()) throw new Error('AUD-GRC-400 评审期次不能为空');
  reviewSeq += 1;
  const item: MgmtReview = {
    id: `REV-${String(reviewSeq).padStart(3, '0')}`,
    code: `MR-2026-${String(reviewSeq).padStart(2, '0')}`,
    period: cmd.period.trim(),
    date: cmd.date || '2026-12-25',
    host: cmd.host || '集团分管领导',
    inputCount: 0,
    outputCount: 0,
    decisionCount: 0,
    status: 'PLANNED',
    inputs: [],
    outputs: [],
    decisions: []
  };
  grcArchMainState.reviews.unshift(item);
  return item.id;
}

export function reviewCloseDecision(decisionId: string): void {
  const r = grcArchMainState.reviews.find(x => x.decisions.some(d => d.id === decisionId));
  if (!r) throw new Error('AUD-GRC-404 决议事项不存在');
  const d = r.decisions.find(x => x.id === decisionId);
  if (!d) throw new Error('AUD-GRC-404 决议事项不存在');
  if (d.status === 'CLOSED') throw new Error('AUD-GRC-409 决议已闭环');
  d.status = 'CLOSED';
  r.decisionCount = r.decisions.filter(x => x.status === 'CLOSED').length;
}

// ---------------- 综合报告 ----------------

export function reportPage(params: {
  status?: ReportStatus;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<GrcReport> {
  const text = kw(params.keyword);
  const list = grcArchMainState.reports.filter(r => {
    if (params.status && r.status !== params.status) return false;
    if (text && ![r.name, r.code, r.period].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, params.pageNum, params.pageSize);
}

export function reportDetail(id: string): GrcReport {
  const r = grcArchMainState.reports.find(x => x.id === id);
  if (!r) throw new Error('AUD-GRC-404 报告不存在');
  return r;
}

let reportSeq = seedReports.length;
export function reportGenerate(cmd: { name: string; period: string }): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-GRC-400 报告名称不能为空');
  reportSeq += 1;
  const base = 70;
  const item: GrcReport = {
    id: `RPT-${String(reportSeq).padStart(3, '0')}`,
    code: `RPT-GRC-2026-${String(reportSeq).padStart(2, '0')}`,
    name,
    period: cmd.period || '2026 年下期',
    score: base,
    status: 'DRAFT',
    generatedAt: dayjs().format('YYYY-MM-DD HH:mm'),
    domainScores: { governance: base, risk: base, control: base, compliance: base, audit: base },
    summary: '新报告已生成，五域评分依据本期风险、控制、合规与审计数据归集后更新。'
  };
  grcArchMainState.reports.unshift(item);
  return item.id;
}

export function reportPublish(id: string): void {
  const r = grcArchMainState.reports.find(x => x.id === id);
  if (!r) throw new Error('AUD-GRC-404 报告不存在');
  if (r.score === 0) throw new Error('AUD-GRC-409 评分尚未生成，不可发布');
  r.status = 'PUBLISHED';
}
