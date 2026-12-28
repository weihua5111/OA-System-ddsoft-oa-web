/**
 * 20261225-chenweihua：内控整改 / 问责 / 线索域演示内存库（reactive）。
 * 覆盖：审计问题清单、整改措施与佐证材料、督办升级、问责台账、问题线索。
 * 演示态新增 / 下发整改 / 验收通过 / 退回 / 销号 / 督办响应 / 升级 / 办结 / 审批 / 执行 /
 * 线索受理 / 转办 / 了结 / 转立案均实时改写本内存库，resetRemediationDemo() 复位。
 * 口径对齐后端：验收退回需填意见；已销号 / 已结案记录只读；线索转立案后更新状态并提示。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';
import {
  type EscLevelCode,
  dateDiffDays,
  duplicateIssueCandidates,
  escalationLevelByOverdue,
  higherEscLevel,
  measureEvidenceIssues,
  remediationDefaultDays,
  todayStr
} from './rules-engine';

// ---------------- 类型定义 ----------------

export type IssueStatus = 'UNFIXED' | 'FIXING' | 'PENDING_ACCEPT' | 'ACCEPTED' | 'CLOSED' | 'OVERDUE';
export type RemedyStatus = 'PLANNING' | 'MEASURE_SUBMITTED' | 'IN_REMEDY' | 'PENDING_ACCEPT' | 'ACCEPTED';
export type EscLevel = 'LEVEL1' | 'LEVEL2' | 'LEVEL3' | 'LEVEL4';
export type EscStatus = 'WAITING' | 'RESPONDED' | 'REMEDIED' | 'ESCALATED' | 'CLOSED';
export type AccMethod = 'NOTICE' | 'ADMONISH' | 'ECONOMIC' | 'POST_ADJUST' | 'DEMOTE' | 'TRANSFER';
export type AccStatus = 'DRAFT' | 'APPROVED' | 'EXECUTED' | 'APPEALED' | 'CLOSED';
export type ClueSource = 'AUDIT' | 'REPORT' | 'INSPECTION' | 'SPECIAL' | 'BIGDATA';
export type ClueImportance = 'IMPORTANT' | 'NORMAL' | 'ATTENTION';
export type ClueStatus = 'PENDING' | 'ACCEPTED' | 'VERIFYING' | 'FILED' | 'TRANSFERRED' | 'CLOSED';

export interface TimelineItem {
  date: string;
  action: string;
  operator: string;
}

export interface AcceptanceRecord {
  date: string;
  result: '通过' | '退回';
  opinion: string;
  reviewer: string;
}

export interface Issue {
  id: string;
  title: string;
  source: string;
  unit: string;
  category: string;
  severity: string;
  amount: number;
  owner: string;
  dept: string;
  deadline: string;
  status: IssueStatus;
  progress: number;
  facts: string;
  basis: string;
  requirement: string;
  timeline: TimelineItem[];
  evidence: string[];
  acceptance: AcceptanceRecord | null;
  accountabilityNo: string | null;
  createdAt: string;
}

export interface Measure {
  id: string;
  issueId: string;
  measureText: string;
  progressNote: string;
  attachments: string[];
  status: RemedyStatus;
  updatedAt: string;
}

export interface Escalation {
  id: string;
  issueId: string;
  issueNo: string;
  unit: string;
  owner: string;
  level: EscLevel;
  reason: string;
  createdAt: string;
  deadline: string;
  status: EscStatus;
  response: string;
  /** 督办处理轨迹（演示态内存留痕；后端缺失时页面按空数组兜底） */
  logs?: TimelineItem[];
}

export interface Accountability {
  id: string;
  refNo: string;
  person: string;
  position: string;
  unit: string;
  reason: string;
  basis: string;
  method: AccMethod;
  decisionDate: string;
  amount: number;
  status: AccStatus;
  /** 审批意见（演示态内存留痕） */
  approveOpinion?: string;
  /** 问责处理轨迹（演示态内存留痕；后端缺失时页面按空数组兜底） */
  logs?: TimelineItem[];
}

export interface Clue {
  id: string;
  title: string;
  source: ClueSource;
  involvedUnit: string;
  involvedPerson: string;
  category: string;
  amount: number;
  acceptDate: string;
  importance: ClueImportance;
  status: ClueStatus;
  handler: string;
  handlerDept: string;
  timeline: TimelineItem[];
  opinion: string;
}

// ---------------- 枚举映射 ----------------

export const ISSUE_SOURCE_MAP: Record<string, string> = {
  AUDIT: '审计发现',
  EVALUATION: '内控评价',
  COMPLIANCE: '合规检查',
  REGULATOR: '外部监管',
  INSPECTION: '巡察'
};

export const ISSUE_SEVERITY_MAP: Record<string, string> = {
  MAJOR: '重大',
  LARGER: '较大',
  NORMAL: '一般'
};

export const ISSUE_STATUS_MAP: Record<IssueStatus, string> = {
  UNFIXED: '未整改',
  FIXING: '整改中',
  PENDING_ACCEPT: '待验收',
  ACCEPTED: '已验收',
  CLOSED: '已销号',
  OVERDUE: '已逾期'
};

export const REMEDY_STATUS_MAP: Record<RemedyStatus, string> = {
  PLANNING: '待制定措施',
  MEASURE_SUBMITTED: '措施已提交',
  IN_REMEDY: '整改中',
  PENDING_ACCEPT: '待验收',
  ACCEPTED: '已验收'
};

export const ESC_LEVEL_MAP: Record<EscLevel, string> = {
  LEVEL1: '一级催办',
  LEVEL2: '二级督办',
  LEVEL3: '三级约谈',
  LEVEL4: '四级问责移交'
};

export const ESC_STATUS_MAP: Record<EscStatus, string> = {
  WAITING: '待响应',
  RESPONDED: '已响应',
  REMEDIED: '已整改',
  ESCALATED: '已升级',
  CLOSED: '已办结'
};

export const ACC_METHOD_MAP: Record<AccMethod, string> = {
  NOTICE: '通报批评',
  ADMONISH: '诫勉谈话',
  ECONOMIC: '经济处罚',
  POST_ADJUST: '岗位调整',
  DEMOTE: '降职撤职',
  TRANSFER: '移送纪检'
};

export const ACC_STATUS_MAP: Record<AccStatus, string> = {
  DRAFT: '拟问责',
  APPROVED: '已审批',
  EXECUTED: '已执行',
  APPEALED: '已申诉',
  CLOSED: '已结案'
};

export const CLUE_SOURCE_MAP: Record<ClueSource, string> = {
  AUDIT: '审计发现',
  REPORT: '举报转办',
  INSPECTION: '巡察移交',
  SPECIAL: '专项检查',
  BIGDATA: '大数据筛查'
};

export const CLUE_IMPORTANCE_MAP: Record<ClueImportance, string> = {
  IMPORTANT: '重要',
  NORMAL: '一般',
  ATTENTION: '关注'
};

export const CLUE_STATUS_MAP: Record<ClueStatus, string> = {
  PENDING: '待研判',
  ACCEPTED: '已受理',
  VERIFYING: '初核中',
  FILED: '已立案',
  TRANSFERRED: '已转办',
  CLOSED: '已了结'
};

export function issueStatusTagType(s: IssueStatus): 'default' | 'warning' | 'info' | 'success' | 'error' {
  if (s === 'CLOSED' || s === 'ACCEPTED') return 'success';
  if (s === 'OVERDUE') return 'error';
  if (s === 'PENDING_ACCEPT') return 'info';
  if (s === 'FIXING') return 'warning';
  return 'default';
}

export function severityTagType(s: string): 'error' | 'warning' | 'info' {
  if (s === 'MAJOR') return 'error';
  if (s === 'LARGER') return 'warning';
  return 'info';
}

export function escLevelTagType(l: EscLevel): 'warning' | 'error' | 'info' | 'default' {
  if (l === 'LEVEL4') return 'error';
  if (l === 'LEVEL3') return 'warning';
  if (l === 'LEVEL2') return 'info';
  return 'default';
}

export function clueImportanceTagType(i: ClueImportance): 'error' | 'info' | 'warning' {
  if (i === 'IMPORTANT') return 'error';
  if (i === 'ATTENTION') return 'warning';
  return 'info';
}

// ---------------- 状态 / 播种 / 复位 ----------------

export const remediationState = reactive({
  issues: [] as Issue[],
  measures: [] as Measure[],
  escalations: [] as Escalation[],
  accountabilities: [] as Accountability[],
  clues: [] as Clue[]
});

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

function today(): string {
  return dayjs().format('YYYY-MM-DD');
}

let seq = 3000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

function seedIssues(): Issue[] {
  return [
    {
      id: 'ISS-2026-01',
      title: '部分会议决议留痕不完整',
      source: 'AUDIT',
      unit: '集团本部（本部机关）',
      category: '议事决策与授权管理',
      severity: 'LARGER',
      amount: 0,
      owner: '陈志远',
      dept: '综合管理部',
      deadline: '2027-01-20',
      status: 'FIXING',
      progress: 55,
      facts:
        '2026 年度本部总经理办公会 12 次会议中，3 次会议纪要未附表决记录与出席人员签字，2 份重大事项决议未在会后 5 个工作日内归档，决策留痕链条不完整。',
      basis: '《集团内部控制手册》第 3 章第 2 节“议事决策留痕”要求；《公司章程》关于经理层会议记录与决议归档的规定。',
      requirement: '补全历次会议纪要与表决记录，建立会议决议归档台账，明确专人跟踪决议执行情况并定期复盘。',
      timeline: [
        { date: '2026-11-20 09:10', action: '问题立项并下发整改通知', operator: '审计一组' },
        { date: '2026-11-28 15:40', action: '责任部门提交整改措施与责任人', operator: '陈志远' },
        { date: '2026-12-12 10:20', action: '补全 8 份历史会议纪要与表决记录', operator: '梁淑芬' }
      ],
      evidence: ['会议纪要补录清单.pdf', '决议归档台账.xlsx', '表决记录扫描件.zip'],
      acceptance: null,
      accountabilityNo: 'ACC-2026-001',
      createdAt: '2026-11-20 09:10:00'
    },
    {
      id: 'ISS-2026-02',
      title: '银行对账差异调节不及时',
      source: 'AUDIT',
      unit: '财务部',
      category: '资金管理',
      severity: 'LARGER',
      amount: 128.5,
      owner: '黄国强',
      dept: '财务管理中心',
      deadline: '2026-12-10',
      status: 'OVERDUE',
      progress: 70,
      facts:
        '年末 3 个银行账户存在未达账项，最长挂账 27 天，余额调节表由出纳一人编制且未经复核签字，存在资金收付风险。',
      basis: '《资金管理办法》第 5 章银行账户与对账管理要求；不相容岗位分离原则。',
      requirement: '限期清理未达账项，分离对账编制与复核岗位，按月出具经复核签字的余额调节表。',
      timeline: [
        { date: '2026-10-18 14:00', action: '问题立项并下发整改通知', operator: '审计二组' },
        { date: '2026-11-05 11:30', action: '完成 2 个账户未达账项清理', operator: '黄国强' }
      ],
      evidence: ['银行余额调节表（11 月）.xlsx', '岗位分工调整说明.pdf'],
      acceptance: null,
      accountabilityNo: null,
      createdAt: '2026-10-18 14:00:00'
    },
    {
      id: 'ISS-2026-03',
      title: '投后评估报告未按期提交',
      source: 'EVALUATION',
      unit: '投资发展部',
      category: '对外投资管理',
      severity: 'MAJOR',
      amount: 3200.0,
      owner: '周子昂',
      dept: '投资发展部',
      deadline: '2026-12-28',
      status: 'PENDING_ACCEPT',
      progress: 90,
      facts:
        '某股权投资项目出资已满 12 个月，被投企业季度经营数据未按协议回流，投后评估报告延期 2 个季度未提交，重大投资风险跟踪机制未落地。',
      basis: '《对外投资管理办法》第 7 章投后跟踪与评估要求；投资协议中关于信息回流与定期评估的约定。',
      requirement: '补齐被投企业近 4 个季度经营数据，出具投后评估报告，建立季度风险跟踪台账并纳入投后管理。',
      timeline: [
        { date: '2026-09-22 10:00', action: '问题立项并下发整改通知', operator: '审计一组' },
        { date: '2026-11-30 16:20', action: '投后评估报告初稿提交', operator: '周子昂' },
        { date: '2026-12-20 09:40', action: '整改材料提交验收', operator: '周子昂' }
      ],
      evidence: ['投后评估报告（终稿）.pdf', '被投企业季度经营数据.xlsx', '投后跟踪台账.xlsx'],
      acceptance: null,
      accountabilityNo: 'ACC-2026-003',
      createdAt: '2026-09-22 10:00:00'
    },
    {
      id: 'ISS-2026-04',
      title: '审批授权台账更新滞后',
      source: 'EVALUATION',
      unit: '集团本部（本部机关）',
      category: '授权审批管理',
      severity: 'NORMAL',
      amount: 0,
      owner: '陈志远',
      dept: '综合管理部',
      deadline: '2027-02-15',
      status: 'UNFIXED',
      progress: 10,
      facts:
        '岗位调整后 6 名人员的审批授权未同步更新授权台账，部分系统审批权限仍保留在已调离人员名下，授权与岗位脱节。',
      basis: '《授权审批管理办法》第 4 章授权清单动态维护要求；岗位变动权限同步回收规则。',
      requirement: '全面核对在岗人员审批权限，更新授权台账并完成系统权限回收与重授，形成岗位—权限对应清单。',
      timeline: [{ date: '2026-12-05 13:20', action: '问题立项并下发整改通知', operator: '内控评价组' }],
      evidence: [],
      acceptance: null,
      accountabilityNo: null,
      createdAt: '2026-12-05 13:20:00'
    },
    {
      id: 'ISS-2026-05',
      title: '系统账号离职回收不及时',
      source: 'AUDIT',
      unit: '信息技术部',
      category: '信息系统与数据权限',
      severity: 'NORMAL',
      amount: 0,
      owner: '冯远鹏',
      dept: '信息技术部',
      deadline: '2026-11-30',
      status: 'ACCEPTED',
      progress: 100,
      facts:
        '抽查 18 名近半年离职人员，4 个业务系统账号未在离职当日禁用，最长保留 19 天，账号回收依赖人工台账，缺少自动联动。',
      basis: '《信息系统账号与权限管理办法》第 3 章离职账号回收时限要求。',
      requirement: '完成遗留离职账号清理，打通人事离职流程与账号回收联动，按月输出账号权限复核记录。',
      timeline: [
        { date: '2026-09-10 09:00', action: '问题立项并下发整改通知', operator: '审计三组' },
        { date: '2026-10-22 17:10', action: '离职账号联动回收上线', operator: '冯远鹏' },
        { date: '2026-11-28 10:00', action: '验收通过', operator: '审计三组' }
      ],
      evidence: ['离职账号清理清单.xlsx', '账号联动回收方案.pdf', '月度权限复核记录.xlsx'],
      acceptance: {
        date: '2026-11-28 10:00:00',
        result: '通过',
        opinion: '账号清理到位，联动机制已上线，同意验收通过。',
        reviewer: '审计三组'
      },
      accountabilityNo: null,
      createdAt: '2026-09-10 09:00:00'
    },
    {
      id: 'ISS-2026-06',
      title: '渠道费用分摊依据不足',
      source: 'COMPLIANCE',
      unit: '华南区域事业部',
      category: '销售与费用管理',
      severity: 'NORMAL',
      amount: 86.2,
      owner: '林秀兰',
      dept: '区域运营中心',
      deadline: '2027-01-30',
      status: 'FIXING',
      progress: 45,
      facts:
        '下半年渠道返利与市场推广费按区域打包列支，未按项目 / 客户分摊，2 笔合计 32 万元推广费缺少合同与验收依据，费用归集口径不清。',
      basis: '《销售费用管理办法》第 4 章费用分摊与列支依据要求；费用报销凭证完整性规定。',
      requirement: '补全缺失合同与验收材料，按客户 / 项目重建费用分摊口径，规范渠道费用审批与列支依据。',
      timeline: [{ date: '2026-11-08 15:30', action: '问题立项并下发整改通知', operator: '合规检查组' }],
      evidence: ['渠道费用分摊底稿.xlsx'],
      acceptance: null,
      accountabilityNo: null,
      createdAt: '2026-11-08 15:30:00'
    },
    {
      id: 'ISS-2026-07',
      title: '超长账龄应收款核销审批待补',
      source: 'AUDIT',
      unit: '营销中心',
      category: '应收款项管理',
      severity: 'LARGER',
      amount: 456.8,
      owner: '孙丽华',
      dept: '营销中心',
      deadline: '2026-12-15',
      status: 'FIXING',
      progress: 60,
      facts:
        '账龄超 3 年的应收账款 12 笔，部分核销依据仅为业务员说明，缺少法律追偿记录与坏账认定审批，核销计提依据不充分。',
      basis: '《应收款项管理办法》第 6 章坏账认定与核销审批要求；会计核算关于坏账准备计提的规定。',
      requirement: '逐笔补充追偿记录与坏账认定材料，完善核销审批链条，按账龄与回收风险重新评估坏账准备。',
      timeline: [
        { date: '2026-10-25 11:00', action: '问题立项并下发整改通知', operator: '审计二组' },
        { date: '2026-12-02 14:40', action: '完成 7 笔应收款追偿材料补充', operator: '孙丽华' }
      ],
      evidence: ['应收款账龄分析表.xlsx', '追偿记录汇总.pdf'],
      acceptance: null,
      accountabilityNo: 'ACC-2026-005',
      createdAt: '2026-10-25 11:00:00'
    },
    {
      id: 'ISS-2026-08',
      title: '单一来源采购占比偏高',
      source: 'EVALUATION',
      unit: '采购管理部',
      category: '采购与招标管理',
      severity: 'NORMAL',
      amount: 210.0,
      owner: '赵德柱',
      dept: '供应链中心',
      deadline: '2027-03-10',
      status: 'FIXING',
      progress: 20,
      facts:
        '本年度单一来源采购占采购总额 24%，高于内控评价基准 15%，部分项目缺少市场询价与唯一性论证材料，采购竞争性不足。',
      basis: '《采购与招标管理办法》第 5 章单一来源适用情形与论证要求。',
      requirement: '梳理单一来源项目清单，补齐唯一性论证与市场询价材料，扩大招标与竞争性谈判覆盖范围。',
      timeline: [{ date: '2026-12-10 10:30', action: '问题立项并下发整改通知', operator: '内控评价组' }],
      evidence: [],
      acceptance: null,
      accountabilityNo: null,
      createdAt: '2026-12-10 10:30:00'
    },
    {
      id: 'ISS-2026-09',
      title: '工程进度款超付风险核查',
      source: 'REGULATOR',
      unit: '工程管理部',
      category: '工程与项目结算',
      severity: 'MAJOR',
      amount: 1860.0,
      owner: '吴海涛',
      dept: '工程管理部',
      deadline: '2026-12-05',
      status: 'OVERDUE',
      progress: 55,
      facts:
        '外部监管检查指出 2 个在建项目进度款支付比例超出合同约定节点，现场进度确认与监理审核记录不完整，存在超付风险。',
      basis: '《工程项目管理办法》第 7 章进度款支付节点与监理审核要求；工程合同关于进度款支付比例的约定。',
      requirement: '复核已付进度款与现场进度匹配性，完善监理审核与进度确认记录，对超付部分制定回收或抵扣方案。',
      timeline: [
        { date: '2026-09-28 09:30', action: '问题立项并下发整改通知', operator: '监管交办' },
        { date: '2026-11-15 16:00', action: '完成 1 个项目进度款复核', operator: '吴海涛' }
      ],
      evidence: ['进度款支付明细表.xlsx', '监理审核记录汇编.pdf'],
      acceptance: null,
      accountabilityNo: 'ACC-2026-007',
      createdAt: '2026-09-28 09:30:00'
    },
    {
      id: 'ISS-2026-10',
      title: '存货跌价计提依据不足',
      source: 'AUDIT',
      unit: '物流仓储部',
      category: '存货与资产管理',
      severity: 'NORMAL',
      amount: 98.4,
      owner: '马俊杰',
      dept: '物流仓储部',
      deadline: '2027-01-15',
      status: 'FIXING',
      progress: 35,
      facts:
        '呆滞库存占比上升至 11%，部分库龄超 2 年存货未识别为跌价迹象，跌价准备计提未按品类逐项测算，计提依据不充分。',
      basis: '《存货管理办法》第 5 章跌价迹象识别与存货跌价准备计提要求。',
      requirement: '按品类逐项识别呆滞与跌价迹象，补充跌价测算底稿，完善存货库龄与处置审批记录。',
      timeline: [{ date: '2026-11-12 10:10', action: '问题立项并下发整改通知', operator: '审计三组' }],
      evidence: ['存货库龄明细表.xlsx'],
      acceptance: null,
      accountabilityNo: null,
      createdAt: '2026-11-12 10:10:00'
    },
    {
      id: 'ISS-2026-11',
      title: '非工作日大额支付管控待加强',
      source: 'COMPLIANCE',
      unit: '资金结算中心',
      category: '资金支付管理',
      severity: 'LARGER',
      amount: 540.0,
      owner: '何丽君',
      dept: '资金结算中心',
      deadline: '2027-02-20',
      status: 'UNFIXED',
      progress: 5,
      facts: '年内非工作日发生 6 笔单笔超 50 万元支付，授权审批与事后复核记录不全，大额支付例外审批流程未固化到系统。',
      basis: '《资金支付管理办法》第 4 章大额支付审批与例外事项管控要求。',
      requirement: '梳理非工作日大额支付清单并补充审批依据，将例外审批嵌入支付流程，建立大额支付事前复核机制。',
      timeline: [{ date: '2026-12-08 14:20', action: '问题立项并下发整改通知', operator: '合规检查组' }],
      evidence: [],
      acceptance: null,
      accountabilityNo: null,
      createdAt: '2026-12-08 14:20:00'
    },
    {
      id: 'ISS-2026-12',
      title: '对外合同会签超期与归档不全',
      source: 'INSPECTION',
      unit: '营销中心',
      category: '合同管理',
      severity: 'NORMAL',
      amount: 175.3,
      owner: '孙丽华',
      dept: '营销中心',
      deadline: '2027-01-25',
      status: 'FIXING',
      progress: 50,
      facts:
        '巡察移交事项显示 9 份对外合同会签超过约定时限，3 份合同原件未归档至合同台账，合同审批与归档环节衔接不畅。',
      basis: '《合同管理办法》第 4 章会签时限与归档要求；合同台账完整性规定。',
      requirement: '补齐超期合同会签记录与归档材料，明确合同流转时限节点，建立合同到期与归档提醒机制。',
      timeline: [
        { date: '2026-11-20 09:00', action: '巡察移交问题立项', operator: '巡察办' },
        { date: '2026-12-15 17:30', action: '整改措施提交责任部门', operator: '孙丽华' }
      ],
      evidence: ['合同会签超期清单.xlsx'],
      acceptance: null,
      accountabilityNo: null,
      createdAt: '2026-11-20 09:00:00'
    }
  ];
}

function seedMeasures(issues: Issue[]): Measure[] {
  // 20261226：元组多声明了一列 string，导致 attachments/status 整体错位；仅修正类型声明，数据与运行时不变
  const rows: Array<[string, string, string[], RemedyStatus, number]> = [
    [
      '补全会议纪要与表决记录，建立决议归档台账',
      '已完成 8 份历史纪要补录，归档台账上线试运行。',
      ['会议纪要补录清单.pdf', '决议归档台账.xlsx'],
      'IN_REMEDY',
      55
    ],
    [
      '清理未达账项并分离对账编制复核岗位',
      '2 个账户未达账项已清理，岗位分工调整说明已出具。',
      ['银行余额调节表（11 月）.xlsx'],
      'IN_REMEDY',
      70
    ],
    [
      '补齐投后经营数据并出具投后评估报告',
      '投后评估报告终稿已提交，季度跟踪台账已建立。',
      ['投后评估报告（终稿）.pdf', '投后跟踪台账.xlsx'],
      'PENDING_ACCEPT',
      90
    ],
    ['核对在岗人员审批权限并更新授权台账', '授权清单梳理中，待完成系统权限回收重授。', [], 'PLANNING', 10],
    [
      '打通离职流程与账号回收联动机制',
      '遗留账号已清理，联动回收上线并按月复核。',
      ['离职账号清理清单.xlsx'],
      'ACCEPTED',
      100
    ],
    [
      '重建渠道费用分摊口径并补全列支依据',
      '费用分摊底稿完成初稿，缺失合同材料正在补齐。',
      ['渠道费用分摊底稿.xlsx'],
      'IN_REMEDY',
      45
    ],
    [
      '补充应收款追偿记录并完善核销审批',
      '7 笔应收款追偿材料已补充，坏账认定材料在补。',
      ['应收款账龄分析表.xlsx'],
      'IN_REMEDY',
      60
    ],
    ['梳理单一来源清单并补齐论证询价材料', '单一来源项目清单梳理中。', [], 'PLANNING', 20],
    [
      '复核进度款与现场进度匹配性',
      '1 个项目进度款复核完成，超付抵扣方案待制定。',
      ['进度款支付明细表.xlsx'],
      'IN_REMEDY',
      55
    ],
    [
      '按品类识别跌价迹象并补充测算底稿',
      '存货库龄分析完成，跌价测算底稿编制中。',
      ['存货库龄明细表.xlsx'],
      'IN_REMEDY',
      35
    ],
    ['梳理非工作日大额支付并固化例外审批', '支付清单梳理中，例外审批流程待嵌入系统。', [], 'PLANNING', 5],
    [
      '补齐合同会签与归档材料并建立提醒机制',
      '超期合同清单已汇总，流转时限节点明确中。',
      ['合同会签超期清单.xlsx'],
      'MEASURE_SUBMITTED',
      50
    ]
  ];
  return issues.map((issue, i) => ({
    id: `MSR-2026-${String(i + 1).padStart(2, '0')}`,
    issueId: issue.id,
    measureText: rows[i][0],
    progressNote: rows[i][1],
    attachments: rows[i][2],
    status: rows[i][3],
    updatedAt: '2026-12-20 10:00:00'
  }));
}

function seedEscalations(): Escalation[] {
  const rows: Escalation[] = [
    {
      id: 'ESC-2026-001',
      issueId: 'ISS-2026-02',
      issueNo: 'ISS-2026-02',
      unit: '财务部',
      owner: '黄国强',
      level: 'LEVEL2',
      reason: '整改期限临近且未达验收标准，余额调节表复核岗位仍未分离，资金风险尚未闭环。',
      createdAt: '2026-12-08 09:20:00',
      deadline: '2026-12-18',
      status: 'RESPONDED',
      response: '已提交岗位调整说明，剩余 1 个账户未达账项正在清理，预计 12 月 25 日前完成。'
    },
    {
      id: 'ESC-2026-002',
      issueId: 'ISS-2026-03',
      issueNo: 'ISS-2026-03',
      unit: '投资发展部',
      owner: '周子昂',
      level: 'LEVEL1',
      reason: '投后评估报告延期两个季度，需提醒责任部门加快材料补齐并按期提交验收。',
      createdAt: '2026-11-18 10:00:00',
      deadline: '2026-12-05',
      status: 'REMEDIED',
      response: '投后评估报告已提交，跟踪台账已建立。'
    },
    {
      id: 'ESC-2026-003',
      issueId: 'ISS-2026-07',
      issueNo: 'ISS-2026-07',
      unit: '营销中心',
      owner: '孙丽华',
      level: 'LEVEL1',
      reason: '超长账龄应收款核销材料补齐进度滞后，需督促责任部门限期补充追偿记录。',
      createdAt: '2026-11-25 14:30:00',
      deadline: '2026-12-12',
      status: 'WAITING',
      response: ''
    },
    {
      id: 'ESC-2026-004',
      issueId: 'ISS-2026-09',
      issueNo: 'ISS-2026-09',
      unit: '工程管理部',
      owner: '吴海涛',
      level: 'LEVEL3',
      reason: '外部监管交办事项逾期未闭环，进度款超付风险涉及金额较大，提请分管领导约谈督办。',
      createdAt: '2026-12-02 11:10:00',
      deadline: '2026-12-15',
      status: 'ESCALATED',
      response: '已形成复核阶段汇报，超付抵扣方案正在会签。'
    },
    {
      id: 'ESC-2026-005',
      issueId: 'ISS-2026-02',
      issueNo: 'ISS-2026-02',
      unit: '财务部',
      owner: '黄国强',
      level: 'LEVEL3',
      reason: '二级督办后仍未在期限内闭环，对账岗位分离未落地，升级约谈并跟踪整改承诺。',
      createdAt: '2026-12-16 09:40:00',
      deadline: '2026-12-22',
      status: 'WAITING',
      response: ''
    },
    {
      id: 'ESC-2026-006',
      issueId: 'ISS-2026-06',
      issueNo: 'ISS-2026-06',
      unit: '华南区域事业部',
      owner: '林秀兰',
      level: 'LEVEL1',
      reason: '渠道费用分摊依据不足，需督促补全合同与验收材料，规范费用列支口径。',
      createdAt: '2026-12-06 16:00:00',
      deadline: '2026-12-26',
      status: 'RESPONDED',
      response: '费用分摊底稿编制中，缺失合同正在向供应商催收。'
    },
    {
      id: 'ESC-2026-007',
      issueId: 'ISS-2026-09',
      issueNo: 'ISS-2026-09',
      unit: '工程管理部',
      owner: '吴海涛',
      level: 'LEVEL4',
      reason: '三级约谈后超付风险仍未消除，涉及金额重大，按程序移交问责处理。',
      createdAt: '2026-12-20 10:30:00',
      deadline: '2026-12-25',
      status: 'CLOSED',
      response: '问责移交材料已随问责台账归档，本督办事项办结。'
    },
    {
      id: 'ESC-2026-008',
      issueId: 'ISS-2026-10',
      issueNo: 'ISS-2026-10',
      unit: '物流仓储部',
      owner: '马俊杰',
      level: 'LEVEL2',
      reason: '呆滞库存跌价计提依据不足，需督促完成品类逐项测算并补充跌价底稿。',
      createdAt: '2026-12-10 13:50:00',
      deadline: '2027-01-08',
      status: 'RESPONDED',
      response: '库龄分析已完成，跌价测算底稿预计 1 月上旬提交。'
    }
  ];
  // 20261226：补齐督办单处理轨迹（仅派生展示数据，不改既有 ID 与业务字段）
  return rows.map(e => {
    const logs: TimelineItem[] = [
      { date: e.createdAt, action: `发起${ESC_LEVEL_MAP[e.level]}：${e.reason}`, operator: '审计部' }
    ];
    if (e.response) {
      logs.push({
        date: dayjs(e.createdAt).add(2, 'day').format('YYYY-MM-DD HH:mm:ss'),
        action: `登记响应：${e.response}`,
        operator: e.owner
      });
    }
    if (e.status === 'ESCALATED' || e.status === 'CLOSED') {
      logs.push({
        date: dayjs(e.createdAt).add(5, 'day').format('YYYY-MM-DD HH:mm:ss'),
        action: `级别升级为${ESC_LEVEL_MAP[e.level]}`,
        operator: '审计部'
      });
    }
    if (e.status === 'CLOSED') {
      logs.push({
        date: dayjs(e.createdAt).add(8, 'day').format('YYYY-MM-DD HH:mm:ss'),
        action: '督办事项办结归档',
        operator: '审计部'
      });
    }
    return { ...e, logs };
  });
}

function seedAccountabilities(): Accountability[] {
  const rows: Accountability[] = [
    {
      id: 'ACC-2026-001',
      refNo: 'ISS-2026-01',
      person: '陈志远',
      position: '综合管理部主任',
      unit: '集团本部（本部机关）',
      reason: '会议决议留痕不完整，决策记录归档管理不到位，对本部门内控执行疏于督促。',
      basis: '《员工奖惩管理办法》第 3 章管理失职问责条款；内控责任书相关约定。',
      method: 'ADMONISH',
      decisionDate: '2026-12-18',
      amount: 0,
      status: 'APPROVED'
    },
    {
      id: 'ACC-2026-002',
      refNo: 'ISS-2026-02',
      person: '黄国强',
      position: '财务部副部长',
      unit: '财务部',
      reason: '银行对账岗位未分离、未达账项长期挂账，资金内控风险防控落实不到位。',
      basis: '《资金管理办法》第 9 章责任追究条款；不相容岗位分离管控要求。',
      method: 'NOTICE',
      decisionDate: '2026-12-10',
      amount: 0,
      status: 'EXECUTED'
    },
    {
      id: 'ACC-2026-003',
      refNo: 'ISS-2026-03',
      person: '周子昂',
      position: '投资发展部部长',
      unit: '投资发展部',
      reason: '投后评估长期未按期提交，重大投资风险跟踪机制未落地，投后管理履职不到位。',
      basis: '《对外投资管理办法》第 10 章投后管理责任追究条款。',
      method: 'ADMONISH',
      decisionDate: '2026-12-22',
      amount: 0,
      status: 'APPROVED'
    },
    {
      id: 'ACC-2026-004',
      refNo: 'ISS-2026-05',
      person: '冯远鹏',
      position: '信息技术部主管',
      unit: '信息技术部',
      reason: '离职账号回收不及时，权限联动机制缺失，信息安全管控存在疏漏（已整改从轻处理）。',
      basis: '《信息系统账号与权限管理办法》第 7 章责任追究条款。',
      method: 'NOTICE',
      decisionDate: '2026-11-28',
      amount: 0,
      status: 'CLOSED'
    },
    {
      id: 'ACC-2026-005',
      refNo: 'ISS-2026-07',
      person: '孙丽华',
      position: '营销中心区域经理',
      unit: '营销中心',
      reason: '超长账龄应收款核销依据不足，追偿与坏账认定材料长期未补齐，款项回收管理不到位。',
      basis: '《应收款项管理办法》第 8 章坏账责任追究条款。',
      method: 'ECONOMIC',
      decisionDate: '2026-12-15',
      amount: 1.2,
      status: 'DRAFT'
    },
    {
      id: 'ACC-2026-006',
      refNo: 'CLU-2026-003',
      person: '赵德柱',
      position: '采购管理部副部长',
      unit: '采购管理部',
      reason: '单一来源采购论证材料缺失，采购竞争性不足，存在利益输送风险线索待核。',
      basis: '《采购与招标管理办法》第 9 章违规采购责任追究条款。',
      method: 'POST_ADJUST',
      decisionDate: '2026-12-08',
      amount: 0,
      status: 'APPEALED'
    },
    {
      id: 'ACC-2026-007',
      refNo: 'ISS-2026-09',
      person: '吴海涛',
      position: '工程管理部部长',
      unit: '工程管理部',
      reason: '工程进度款超付风险未及时管控，监理审核与进度确认记录不完整，造成重大资金风险隐患。',
      basis: '《工程项目管理办法》第 10 章工程结算责任追究条款；监管交办事项问责要求。',
      method: 'DEMOTE',
      decisionDate: '2026-12-20',
      amount: 0,
      status: 'APPROVED'
    },
    {
      id: 'ACC-2026-008',
      refNo: 'ISS-2026-11',
      person: '何丽君',
      position: '资金结算中心主管',
      unit: '资金结算中心',
      reason: '非工作日大额支付审批记录不全，例外支付管控流程未固化，资金支付合规性存疑。',
      basis: '《资金支付管理办法》第 8 章支付违规责任追究条款。',
      method: 'ADMONISH',
      decisionDate: '2026-12-19',
      amount: 0,
      status: 'DRAFT'
    },
    {
      id: 'ACC-2026-009',
      refNo: 'CLU-2026-007',
      person: '梁淑芬',
      position: '区域财务主管',
      unit: '华南区域事业部',
      reason: '渠道费用列支依据不足，涉嫌费用报销环节违规，线索待初核后按程序移送。',
      basis: '《财务收支管理办法》第 9 章违规报销责任追究条款。',
      method: 'TRANSFER',
      decisionDate: '2026-12-12',
      amount: 0,
      status: 'EXECUTED'
    },
    {
      id: 'ACC-2026-010',
      refNo: 'ISS-2026-12',
      person: '宋春生',
      position: '营销中心合同管理员',
      unit: '营销中心',
      reason: '合同会签超期、原件归档不全，合同流转台账维护不及时，合同管理环节存在疏漏。',
      basis: '《合同管理办法》第 8 章合同管理责任追究条款。',
      method: 'NOTICE',
      decisionDate: '2026-12-16',
      amount: 0,
      status: 'CLOSED'
    }
  ];
  // 20261226：补齐问责审批 / 执行 / 申诉 / 结案轨迹（仅派生展示数据，不改既有 ID 与业务字段）
  return rows.map(a => {
    const logs: TimelineItem[] = [
      { date: `${a.decisionDate} 09:00:00`, action: '问责记录发起（拟问责）', operator: '审计部' }
    ];
    if (a.status !== 'DRAFT') {
      logs.push({
        date: `${a.decisionDate} 10:30:00`,
        action: '问责审批通过：同意按规定问责方式执行',
        operator: '审计委员会'
      });
    }
    if (a.status === 'EXECUTED' || a.status === 'CLOSED' || a.status === 'APPEALED') {
      logs.push({ date: `${a.decisionDate} 14:00:00`, action: '问责决定执行完毕', operator: '人力资源部' });
    }
    if (a.status === 'APPEALED') {
      logs.push({
        date: dayjs(a.decisionDate).add(2, 'day').format('YYYY-MM-DD HH:mm:ss'),
        action: '被问责人提出申诉，申诉复核中',
        operator: a.person
      });
    }
    if (a.status === 'CLOSED') {
      logs.push({
        date: dayjs(a.decisionDate).add(5, 'day').format('YYYY-MM-DD HH:mm:ss'),
        action: '问责事项结案归档',
        operator: '审计部'
      });
    }
    return {
      ...a,
      approveOpinion: a.status !== 'DRAFT' ? '同意，按规定方式执行问责。' : undefined,
      logs
    };
  });
}

function seedClues(): Clue[] {
  return [
    {
      id: 'CLU-2026-001',
      title: '本部会议决策程序留痕缺失线索',
      source: 'AUDIT',
      involvedUnit: '集团本部（本部机关）',
      involvedPerson: '陈志远',
      category: '议事决策合规',
      amount: 0,
      acceptDate: '2026-11-21',
      importance: 'IMPORTANT',
      status: 'TRANSFERRED',
      handler: '审计一组',
      handlerDept: '审计部',
      timeline: [
        { date: '2026-11-21 09:30', action: '线索登记受理', operator: '审计部' },
        { date: '2026-11-25 10:00', action: '研判后移交问题整改流程', operator: '审计一组' }
      ],
      opinion: '线索对应问题已纳入问题清单 ISS-2026-01，按整改流程跟踪。'
    },
    {
      id: 'CLU-2026-002',
      title: '银行对账岗位混同与资金挂账线索',
      source: 'AUDIT',
      involvedUnit: '财务部',
      involvedPerson: '黄国强',
      category: '资金管理合规',
      amount: 128.5,
      acceptDate: '2026-10-19',
      importance: 'IMPORTANT',
      status: 'VERIFYING',
      handler: '审计二组',
      handlerDept: '审计部',
      timeline: [
        { date: '2026-10-19 10:20', action: '线索登记受理', operator: '审计部' },
        { date: '2026-11-02 14:00', action: '转入初核，调取银行流水与对账资料', operator: '审计二组' }
      ],
      opinion: '初核阶段，重点核实未达账项真实性与岗位分离情况。'
    },
    {
      id: 'CLU-2026-003',
      title: '单一来源采购疑似规避招标线索',
      source: 'REPORT',
      involvedUnit: '采购管理部',
      involvedPerson: '赵德柱',
      category: '采购合规与廉洁风险',
      amount: 210.0,
      acceptDate: '2026-11-30',
      importance: 'IMPORTANT',
      status: 'ACCEPTED',
      handler: '纪检监察组',
      handlerDept: '纪检监察室',
      timeline: [{ date: '2026-11-30 16:40', action: '举报转办线索登记受理', operator: '纪检监察室' }],
      opinion: '待研判供应商选择与定价过程是否存在关联交易。'
    },
    {
      id: 'CLU-2026-004',
      title: '被投企业经营数据回流异常线索',
      source: 'BIGDATA',
      involvedUnit: '投资发展部',
      involvedPerson: '周子昂',
      category: '对外投资管理',
      amount: 3200.0,
      acceptDate: '2026-09-25',
      importance: 'ATTENTION',
      status: 'TRANSFERRED',
      handler: '审计一组',
      handlerDept: '审计部',
      timeline: [
        { date: '2026-09-25 08:50', action: '大数据筛查预警线索登记', operator: '审计部' },
        { date: '2026-10-08 11:00', action: '移交投后管理专项核查', operator: '审计一组' }
      ],
      opinion: '已并入投资项目专项核查，跟踪投后评估补齐情况。'
    },
    {
      id: 'CLU-2026-005',
      title: '超长账龄应收款坏账核销疑点',
      source: 'AUDIT',
      involvedUnit: '营销中心',
      involvedPerson: '孙丽华',
      category: '应收款项管理',
      amount: 456.8,
      acceptDate: '2026-10-26',
      importance: 'NORMAL',
      status: 'VERIFYING',
      handler: '审计二组',
      handlerDept: '审计部',
      timeline: [
        { date: '2026-10-26 11:30', action: '线索登记受理', operator: '审计部' },
        { date: '2026-11-10 09:20', action: '初核应收款账龄与追偿记录', operator: '审计二组' }
      ],
      opinion: '核实坏账认定依据是否充分，关注是否存在虚列坏账。'
    },
    {
      id: 'CLU-2026-006',
      title: '工程进度款超付与监理审核缺失线索',
      source: 'INSPECTION',
      involvedUnit: '工程管理部',
      involvedPerson: '吴海涛',
      category: '工程结算合规',
      amount: 1860.0,
      acceptDate: '2026-09-29',
      importance: 'IMPORTANT',
      status: 'FILED',
      handler: '纪检监察组',
      handlerDept: '纪检监察室',
      timeline: [
        { date: '2026-09-29 09:00', action: '巡察移交线索登记受理', operator: '纪检监察室' },
        { date: '2026-11-18 15:30', action: '线索转立案审查', operator: '纪检监察室' }
      ],
      opinion: '已立案，重点核查进度款支付审批与现场进度确认的真实性。'
    },
    {
      id: 'CLU-2026-007',
      title: '渠道费用报销依据不足疑点',
      source: 'SPECIAL',
      involvedUnit: '华南区域事业部',
      involvedPerson: '梁淑芬',
      category: '费用报销合规',
      amount: 86.2,
      acceptDate: '2026-11-09',
      importance: 'NORMAL',
      status: 'TRANSFERRED',
      handler: '合规检查组',
      handlerDept: '合规管理部',
      timeline: [
        { date: '2026-11-09 13:40', action: '专项检查线索登记受理', operator: '合规管理部' },
        { date: '2026-11-22 10:30', action: '移交费用合规专项核查', operator: '合规检查组' }
      ],
      opinion: '核查推广费合同、验收单与报销审批链条是否完整。'
    },
    {
      id: 'CLU-2026-008',
      title: '非工作日大额支付审批缺失线索',
      source: 'SPECIAL',
      involvedUnit: '资金结算中心',
      involvedPerson: '何丽君',
      category: '资金支付合规',
      amount: 540.0,
      acceptDate: '2026-12-09',
      importance: 'ATTENTION',
      status: 'PENDING',
      handler: '',
      handlerDept: '',
      timeline: [{ date: '2026-12-09 14:10', action: '线索登记待研判', operator: '审计部' }],
      opinion: '待研判支付例外审批是否经过授权，是否存在规避审批情形。'
    },
    {
      id: 'CLU-2026-009',
      title: '离职人员系统账号留存疑点',
      source: 'BIGDATA',
      involvedUnit: '信息技术部',
      involvedPerson: '冯远鹏',
      category: '信息安全与权限',
      amount: 0,
      acceptDate: '2026-09-11',
      importance: 'NORMAL',
      status: 'CLOSED',
      handler: '审计三组',
      handlerDept: '审计部',
      timeline: [
        { date: '2026-09-11 10:15', action: '大数据筛查线索登记', operator: '审计部' },
        { date: '2026-11-28 10:30', action: '核实整改到位，线索了结', operator: '审计三组' }
      ],
      opinion: '账号已清理、联动回收已上线，无继续核查必要，予以了结。'
    },
    {
      id: 'CLU-2026-010',
      title: '合同会签超期与原件归档缺失线索',
      source: 'INSPECTION',
      involvedUnit: '营销中心',
      involvedPerson: '宋春生',
      category: '合同管理合规',
      amount: 175.3,
      acceptDate: '2026-11-21',
      importance: 'NORMAL',
      status: 'ACCEPTED',
      handler: '合规检查组',
      handlerDept: '合规管理部',
      timeline: [{ date: '2026-11-21 09:50', action: '巡察移交线索登记受理', operator: '合规管理部' }],
      opinion: '待核实合同流转时限与归档完整性，纳入合同管理专项检查。'
    }
  ];
}

export function resetRemediationDemo(): void {
  const issues = seedIssues();
  remediationState.issues = issues;
  remediationState.measures = seedMeasures(issues);
  remediationState.escalations = seedEscalations();
  remediationState.accountabilities = seedAccountabilities();
  remediationState.clues = seedClues();
}

resetRemediationDemo();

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

function findIssue(id: string): Issue | undefined {
  return remediationState.issues.find(i => i.id === id);
}

function findMeasure(id: string): Measure | undefined {
  return remediationState.measures.find(m => m.id === id);
}

// ---------------- 审计问题 ----------------

export interface IssuePageQuery {
  status?: string | null;
  severity?: string | null;
  unit?: string | null;
  keyword?: string;
  overdue?: boolean | null;
  pageNum?: number;
  pageSize?: number;
}

export function issuePage(query: IssuePageQuery): PageData<Issue> {
  const text = kw(query.keyword);
  const list = remediationState.issues.filter(i => {
    if (query.status && i.status !== query.status) return false;
    if (query.severity && i.severity !== query.severity) return false;
    if (query.unit && i.unit !== query.unit) return false;
    if (query.overdue && i.status !== 'OVERDUE') return false;
    if (text) {
      const hit = [i.id, i.title, i.unit, i.category, i.owner, i.dept].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function issueGet(id: string): Issue {
  const i = findIssue(id);
  if (!i) throw new Error('AUD-REM-404 审计问题不存在');
  return JSON.parse(JSON.stringify(i)) as Issue;
}

export interface IssueCmd {
  title: string;
  source: string;
  unit: string;
  category: string;
  severity: string;
  amount: number;
  owner: string;
  dept: string;
  deadline: string;
  facts: string;
  basis: string;
  requirement: string;
}

export function issueCreate(cmd: IssueCmd): string {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-REM-400 问题标题不能为空');
  if (!cmd.unit) throw new Error('AUD-REM-400 被审计单位不能为空');
  // R-REM-001：未指定期限按等级默认（重大 90 / 较大 60 / 一般 30 天）；指定期限不得早于当日
  const severity = cmd.severity || 'NORMAL';
  const todayDate = todayStr();
  if (cmd.deadline && dateDiffDays(cmd.deadline, todayDate) > 0) {
    throw new Error(`R-REM-001 整改期限 ${cmd.deadline} 早于当日 ${todayDate}，不合法`);
  }
  const deadline = cmd.deadline || dayjs().add(remediationDefaultDays(severity), 'day').format('YYYY-MM-DD');
  const seqNo = String(remediationState.issues.length + 1).padStart(2, '0');
  const id = `ISS-2026-${seqNo}`;
  const issue: Issue = {
    id,
    title,
    source: cmd.source || 'AUDIT',
    unit: cmd.unit,
    category: cmd.category || '其他',
    severity,
    amount: Number(cmd.amount) || 0,
    owner: cmd.owner || '待指派',
    dept: cmd.dept || '-',
    deadline,
    status: 'UNFIXED',
    progress: 0,
    facts: cmd.facts || '',
    basis: cmd.basis || '',
    requirement: cmd.requirement || '',
    timeline: [{ date: now(), action: `问题登记立项（默认整改期限 ${deadline}）`, operator: '审计部' }],
    evidence: [],
    acceptance: null,
    accountabilityNo: null,
    createdAt: now()
  };
  remediationState.issues.unshift(issue);
  remediationState.measures.push({
    id: `MSR-2026-${uid('M').slice(-4)}`,
    issueId: id,
    measureText: '',
    progressNote: '',
    attachments: [],
    status: 'PLANNING',
    updatedAt: now()
  });
  return id;
}

/** R-REM-005：查询与指定单位 / 类别在 12 个月内重复的历史问题（供页面提示与规则扫描） */
export function duplicateIssueHints(unit: string, category: string, excludeId?: string): Issue[] {
  return duplicateIssueCandidates(remediationState.issues, { id: excludeId, unit, category });
}

export function issueUpdate(id: string, cmd: Partial<IssueCmd>): void {
  const i = findIssue(id);
  if (!i) throw new Error('AUD-REM-404 审计问题不存在');
  if (i.status === 'CLOSED') throw new Error('AUD-REM-409 已销号问题不可编辑');
  if (cmd.title !== undefined) i.title = (cmd.title || '').trim() || i.title;
  if (cmd.unit !== undefined) i.unit = cmd.unit;
  if (cmd.category !== undefined) i.category = cmd.category;
  if (cmd.severity !== undefined) i.severity = cmd.severity;
  if (cmd.amount !== undefined) i.amount = Number(cmd.amount) || 0;
  if (cmd.owner !== undefined) i.owner = cmd.owner;
  if (cmd.dept !== undefined) i.dept = cmd.dept;
  if (cmd.deadline !== undefined) i.deadline = cmd.deadline;
  if (cmd.facts !== undefined) i.facts = cmd.facts;
  if (cmd.basis !== undefined) i.basis = cmd.basis;
  if (cmd.requirement !== undefined) i.requirement = cmd.requirement;
}

/** 下发整改：未整改 → 整改中 */
export function issueDispatch(id: string): void {
  const i = findIssue(id);
  if (!i) throw new Error('AUD-REM-404 审计问题不存在');
  if (i.status !== 'UNFIXED') throw new Error('AUD-REM-409 仅未整改问题可下发整改');
  i.status = 'FIXING';
  i.timeline.push({ date: now(), action: '整改通知已下发责任部门', operator: '审计部' });
}

/** 验收：通过 / 退回（退回需填意见，回到整改中） */
export function issueAccept(id: string, cmd: { result: '通过' | '退回'; opinion: string }): void {
  const i = findIssue(id);
  if (!i) throw new Error('AUD-REM-404 审计问题不存在');
  if (i.status !== 'PENDING_ACCEPT') throw new Error('AUD-REM-409 仅待验收问题可发起验收');
  if (!cmd.opinion.trim()) throw new Error('AUD-REM-400 验收意见不能为空');
  if (cmd.result === '通过') {
    i.status = 'ACCEPTED';
    i.progress = 100;
    i.acceptance = { date: now(), result: '通过', opinion: cmd.opinion.trim(), reviewer: '审计部' };
  } else {
    i.status = 'FIXING';
    i.acceptance = { date: now(), result: '退回', opinion: cmd.opinion.trim(), reviewer: '审计部' };
    i.timeline.push({ date: now(), action: `验收退回：${cmd.opinion.trim()}`, operator: '审计部' });
  }
}

/** 销号：已验收 → 已销号 */
export function issueClose(id: string): void {
  const i = findIssue(id);
  if (!i) throw new Error('AUD-REM-404 审计问题不存在');
  if (i.status !== 'ACCEPTED') throw new Error('AUD-REM-409 仅已验收问题可销号');
  i.status = 'CLOSED';
  i.timeline.push({ date: now(), action: '问题已销号归档', operator: '审计部' });
}

// ---------------- 整改措施 / 佐证 ----------------

export function measureList(issueId: string): Measure[] {
  return remediationState.measures
    .filter(m => m.issueId === issueId)
    .map(m => JSON.parse(JSON.stringify(m)) as Measure);
}

export function measureUpdate(id: string, cmd: { measureText: string; progressNote: string }): void {
  const m = findMeasure(id);
  if (!m) throw new Error('AUD-REM-404 整改措施不存在');
  if (m.status === 'ACCEPTED') throw new Error('AUD-REM-409 已验收措施不可修改');
  const text = (cmd.measureText || '').trim();
  // R-REM-003：整改措施内容不能为空（空措施不计入销号）
  if (!text) throw new Error('R-REM-003 整改措施内容不能为空');
  m.measureText = text;
  m.progressNote = (cmd.progressNote || '').trim();
  m.updatedAt = now();
  if (m.status === 'PLANNING') m.status = 'MEASURE_SUBMITTED';
}

export function evidenceAdd(issueId: string, name: string): string {
  const i = findIssue(issueId);
  if (!i) throw new Error('AUD-REM-404 审计问题不存在');
  const fileName = (name || '').trim();
  if (!fileName) throw new Error('AUD-REM-400 佐证材料名称不能为空');
  i.evidence.push(fileName);
  const m = remediationState.measures.find(x => x.issueId === issueId);
  if (m) m.attachments.push(fileName);
  return fileName;
}

/** 整改任务（责任方视角）：mine / dept / all */
export function remedyTasks(scope: 'mine' | 'dept' | 'all'): Issue[] {
  const ME = '陈志远';
  const DEPT = '综合管理部';
  return remediationState.issues.filter(i => {
    if (scope === 'mine') return i.owner === ME;
    if (scope === 'dept') return i.dept === DEPT;
    return true;
  });
}

export function remedySummary(): {
  total: number;
  fixing: number;
  pendingAccept: number;
  closed: number;
  overdue: number;
  completionRate: number;
} {
  const all = remediationState.issues;
  const fixing = all.filter(i => i.status === 'FIXING').length;
  const pendingAccept = all.filter(i => i.status === 'PENDING_ACCEPT').length;
  const closed = all.filter(i => i.status === 'CLOSED' || i.status === 'ACCEPTED').length;
  const overdue = all.filter(i => i.status === 'OVERDUE').length;
  const completionRate = all.length ? Math.round((closed / all.length) * 100) : 0;
  return { total: all.length, fixing, pendingAccept, closed, overdue, completionRate };
}

/** 整改跟踪详情：问题 + 措施 + 佐证 + 督办 + 验收 */
export function remedyDetail(issueId: string): {
  issue: Issue;
  measures: Measure[];
  escalations: Escalation[];
} {
  const issue = findIssue(issueId);
  if (!issue) throw new Error('AUD-REM-404 整改问题不存在');
  return {
    issue: JSON.parse(JSON.stringify(issue)) as Issue,
    measures: measureList(issueId),
    escalations: remediationState.escalations
      .filter(e => e.issueId === issueId)
      .map(e => JSON.parse(JSON.stringify(e)) as Escalation)
  };
}

/** 提交验收：整改中 / 措施已提交 → 待验收 */
export function remedySubmitAcceptance(issueId: string): void {
  const i = findIssue(issueId);
  if (!i) throw new Error('AUD-REM-404 审计问题不存在');
  if (i.status === 'CLOSED' || i.status === 'ACCEPTED') throw new Error('AUD-REM-409 已验收 / 已销号问题不可重复提交');
  if (!i.evidence.length) throw new Error('AUD-REM-409 请先上传整改佐证材料再提交验收');
  // R-REM-003：销号标准——每条已填报措施都须有佐证，且问题至少有一条佐证
  const mIssues = measureEvidenceIssues(measureList(issueId));
  if (mIssues.length) throw new Error(`R-REM-003 不满足销号标准：${mIssues.join('；')}`);
  i.status = 'PENDING_ACCEPT';
  i.timeline.push({ date: now(), action: '整改材料提交验收', operator: i.owner });
}

/**
 * R-REM-004：整改回头看验证。结论为「虚假整改」时自动重开问题（已验收/已销号 → 整改中），
 * 并生成一条拟问责记录（状态 DRAFT）；其他结论仅留痕。
 */
export type VerifyConclusion = '真实整改' | '部分整改' | '未整改' | '虚假整改';

export function remedyVerify(issueId: string, conclusion: VerifyConclusion, opinion: string): void {
  const i = findIssue(issueId);
  if (!i) throw new Error('AUD-REM-404 审计问题不存在');
  if (!opinion.trim()) throw new Error('AUD-REM-400 验证意见不能为空');
  i.timeline.push({ date: now(), action: `回头看验证：${conclusion}（${opinion.trim()}）`, operator: '审计部' });
  if (conclusion !== '虚假整改') return;
  // 虚假整改：重开问题 + 生成问责草稿 + 通知 CAE（时间线留痕）
  i.status = 'FIXING';
  i.progress = 0;
  i.acceptance = { date: now(), result: '退回', opinion: `虚假整改：${opinion.trim()}`, reviewer: '审计部' };
  i.timeline.push({
    date: now(),
    action: '认定为虚假整改，问题重开并生成问责建议草稿，已通知总审计师',
    operator: '审计部'
  });
  const seqNo = String(remediationState.accountabilities.length + 1).padStart(3, '0');
  const accId = `ACC-2026-${seqNo}`;
  remediationState.accountabilities.unshift({
    id: accId,
    refNo: i.id,
    person: i.owner,
    position: '-',
    unit: i.unit,
    reason: `问题「${i.title}」虚假整改：${opinion.trim()}`,
    basis: 'R-REM-004 虚假整改问责',
    method: 'NOTICE',
    decisionDate: today(),
    amount: 0,
    status: 'DRAFT'
  });
  i.accountabilityNo = accId;
}

// ---------------- 督办升级 ----------------

export interface EscalationPageQuery {
  status?: string | null;
  level?: string | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export function escalationPage(query: EscalationPageQuery): PageData<Escalation> {
  const text = kw(query.keyword);
  const list = remediationState.escalations.filter(e => {
    if (query.status && e.status !== query.status) return false;
    if (query.level && e.level !== query.level) return false;
    if (text) {
      const hit = [e.id, e.issueNo, e.unit, e.owner, e.reason].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function escalationGet(id: string): Escalation {
  const e = remediationState.escalations.find(x => x.id === id);
  if (!e) throw new Error('AUD-REM-404 督办单不存在');
  return JSON.parse(JSON.stringify(e)) as Escalation;
}

export interface EscalationCmd {
  issueId: string;
  level: EscLevel;
  reason: string;
  deadline: string;
}

export function escalationCreate(cmd: EscalationCmd): string {
  const issue = findIssue(cmd.issueId);
  if (!issue) throw new Error('AUD-REM-404 关联问题不存在');
  if (!cmd.reason.trim()) throw new Error('AUD-REM-400 督办原因不能为空');
  // R-REM-002：按逾期天数定级（≥1 一级 / ≥15 二级 / ≥30 三级 / ≥60 四级），人工级别不得低于系统定级
  const overdue = Math.max(0, dateDiffDays(issue.deadline, todayStr()));
  const auto = escalationLevelByOverdue(overdue);
  const chosen = ((cmd.level || 'LEVEL1') as EscLevelCode) || 'LEVEL1';
  const level = higherEscLevel(chosen, auto);
  const seqNo = String(remediationState.escalations.length + 1).padStart(3, '0');
  const id = `ESC-2026-${seqNo}`;
  const esc: Escalation = {
    id,
    issueId: issue.id,
    issueNo: issue.id,
    unit: issue.unit,
    owner: issue.owner,
    level,
    reason: cmd.reason.trim(),
    createdAt: now(),
    deadline: cmd.deadline || dayjs().add(15, 'day').format('YYYY-MM-DD'),
    status: 'WAITING',
    response: '',
    logs: [{ date: now(), action: `发起${ESC_LEVEL_MAP[level]}：${cmd.reason.trim()}`, operator: '审计部' }]
  };
  remediationState.escalations.unshift(esc);
  return id;
}

export function escalationRespond(id: string, opinion: string): void {
  const e = remediationState.escalations.find(x => x.id === id);
  if (!e) throw new Error('AUD-REM-404 督办单不存在');
  if (e.status !== 'WAITING') throw new Error('AUD-REM-409 仅待响应督办单可登记响应');
  if (!opinion.trim()) throw new Error('AUD-REM-400 响应说明不能为空');
  e.status = 'RESPONDED';
  e.response = opinion.trim();
  e.logs ||= [];
  e.logs.push({ date: now(), action: `登记响应：${opinion.trim()}`, operator: e.owner });
}

export function escalationEscalate(id: string, level: EscLevel): void {
  const e = remediationState.escalations.find(x => x.id === id);
  if (!e) throw new Error('AUD-REM-404 督办单不存在');
  const order: EscLevel[] = ['LEVEL1', 'LEVEL2', 'LEVEL3', 'LEVEL4'];
  if (order.indexOf(level) <= order.indexOf(e.level)) throw new Error('AUD-REM-409 升级级别须高于当前级别');
  e.level = level;
  e.status = 'ESCALATED';
  e.logs ||= [];
  e.logs.push({ date: now(), action: `督办级别升级为${ESC_LEVEL_MAP[level]}`, operator: '审计部' });
}

export function escalationClose(id: string): void {
  const e = remediationState.escalations.find(x => x.id === id);
  if (!e) throw new Error('AUD-REM-404 督办单不存在');
  if (e.status === 'CLOSED') throw new Error('AUD-REM-409 督办单已办结');
  e.status = 'CLOSED';
  e.logs ||= [];
  e.logs.push({ date: now(), action: '督办事项办结归档', operator: '审计部' });
}

// ---------------- 问责台账 ----------------

export interface AccountabilityPageQuery {
  status?: string | null;
  method?: string | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export function accountabilityPage(query: AccountabilityPageQuery): PageData<Accountability> {
  const text = kw(query.keyword);
  const list = remediationState.accountabilities.filter(a => {
    if (query.status && a.status !== query.status) return false;
    if (query.method && a.method !== query.method) return false;
    if (text) {
      const hit = [a.id, a.refNo, a.person, a.unit, a.reason].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function accountabilityStats(): {
  total: number;
  draft: number;
  approved: number;
  executed: number;
  appealed: number;
  closed: number;
} {
  const all = remediationState.accountabilities;
  return {
    total: all.length,
    draft: all.filter(a => a.status === 'DRAFT').length,
    approved: all.filter(a => a.status === 'APPROVED').length,
    executed: all.filter(a => a.status === 'EXECUTED').length,
    appealed: all.filter(a => a.status === 'APPEALED').length,
    closed: all.filter(a => a.status === 'CLOSED').length
  };
}

export interface AccountabilityCmd {
  refNo: string;
  person: string;
  position: string;
  unit: string;
  reason: string;
  basis: string;
  method: AccMethod;
  amount: number;
}

export function accountabilityCreate(cmd: AccountabilityCmd): string {
  if (!cmd.person.trim()) throw new Error('AUD-REM-400 被问责人不能为空');
  if (!cmd.reason.trim()) throw new Error('AUD-REM-400 问责事由不能为空');
  const seqNo = String(remediationState.accountabilities.length + 1).padStart(3, '0');
  const id = `ACC-2026-${seqNo}`;
  remediationState.accountabilities.unshift({
    id,
    refNo: cmd.refNo || '-',
    person: cmd.person.trim(),
    position: cmd.position || '-',
    unit: cmd.unit || '-',
    reason: cmd.reason.trim(),
    basis: cmd.basis || '-',
    method: cmd.method || 'NOTICE',
    decisionDate: today(),
    amount: Number(cmd.amount) || 0,
    status: 'DRAFT',
    logs: [{ date: now(), action: '问责记录发起（拟问责）', operator: '审计部' }]
  });
  return id;
}

export function accountabilityApprove(id: string, opinion: string): void {
  const a = remediationState.accountabilities.find(x => x.id === id);
  if (!a) throw new Error('AUD-REM-404 问责记录不存在');
  if (a.status !== 'DRAFT') throw new Error('AUD-REM-409 仅拟问责记录可审批');
  if (!opinion.trim()) throw new Error('AUD-REM-400 审批意见不能为空');
  a.status = 'APPROVED';
  a.approveOpinion = opinion.trim();
  a.logs ||= [];
  a.logs.push({ date: now(), action: `问责审批通过：${opinion.trim()}`, operator: '审计委员会' });
}

export function accountabilityExecute(id: string): void {
  const a = remediationState.accountabilities.find(x => x.id === id);
  if (!a) throw new Error('AUD-REM-404 问责记录不存在');
  if (a.status !== 'APPROVED') throw new Error('AUD-REM-409 仅已审批记录可执行');
  a.status = 'EXECUTED';
  a.logs ||= [];
  a.logs.push({ date: now(), action: '问责决定执行完毕', operator: '人力资源部' });
}

export function accountabilityAppeal(id: string): void {
  const a = remediationState.accountabilities.find(x => x.id === id);
  if (!a) throw new Error('AUD-REM-404 问责记录不存在');
  if (a.status === 'CLOSED') throw new Error('AUD-REM-409 已结案记录不可申诉');
  a.status = 'APPEALED';
  a.logs ||= [];
  a.logs.push({ date: now(), action: '被问责人提出申诉，申诉复核中', operator: a.person });
}

// ---------------- 问题线索 ----------------

export interface CluePageQuery {
  status?: string | null;
  source?: string | null;
  importance?: string | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export function cluePage(query: CluePageQuery): PageData<Clue> {
  const text = kw(query.keyword);
  const list = remediationState.clues.filter(c => {
    if (query.status && c.status !== query.status) return false;
    if (query.source && c.source !== query.source) return false;
    if (query.importance && c.importance !== query.importance) return false;
    if (text) {
      const hit = [c.id, c.title, c.involvedUnit, c.involvedPerson, c.handler].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function clueGet(id: string): Clue {
  const c = remediationState.clues.find(x => x.id === id);
  if (!c) throw new Error('AUD-REM-404 问题线索不存在');
  return JSON.parse(JSON.stringify(c)) as Clue;
}

export interface ClueCmd {
  title: string;
  source: ClueSource;
  involvedUnit: string;
  involvedPerson: string;
  category: string;
  amount: number;
  importance: ClueImportance;
}

export function clueCreate(cmd: ClueCmd): string {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-REM-400 线索标题不能为空');
  const seqNo = String(remediationState.clues.length + 1).padStart(3, '0');
  const id = `CLU-2026-${seqNo}`;
  remediationState.clues.unshift({
    id,
    title,
    source: cmd.source || 'AUDIT',
    involvedUnit: cmd.involvedUnit || '-',
    involvedPerson: cmd.involvedPerson || '-',
    category: cmd.category || '其他',
    amount: Number(cmd.amount) || 0,
    acceptDate: today(),
    importance: cmd.importance || 'NORMAL',
    status: 'PENDING',
    handler: '',
    handlerDept: '',
    timeline: [{ date: now(), action: '线索登记受理', operator: '审计部' }],
    opinion: ''
  });
  return id;
}

export function clueAccept(id: string, handler: string, handlerDept: string): void {
  const c = remediationState.clues.find(x => x.id === id);
  if (!c) throw new Error('AUD-REM-404 问题线索不存在');
  if (c.status !== 'PENDING') throw new Error('AUD-REM-409 仅待研判线索可受理');
  if (!handler.trim()) throw new Error('AUD-REM-400 承办人不能为空');
  c.status = 'ACCEPTED';
  c.handler = handler.trim();
  c.handlerDept = handlerDept.trim() || '-';
  c.timeline.push({ date: now(), action: `线索受理，由 ${handler.trim()} 承办`, operator: '审计部' });
}

export function clueTransfer(id: string, opinion: string): void {
  const c = remediationState.clues.find(x => x.id === id);
  if (!c) throw new Error('AUD-REM-404 问题线索不存在');
  if (c.status !== 'ACCEPTED' && c.status !== 'VERIFYING') throw new Error('AUD-REM-409 已受理 / 初核中线索可转办');
  if (!opinion.trim()) throw new Error('AUD-REM-400 转办意见不能为空');
  // R-REM-007：线索移送双人经办——未受理、未明确承办人 / 承办部门的线索不得移送
  if (!c.handler.trim() || !c.handlerDept.trim() || c.handlerDept.trim() === '-') {
    throw new Error('R-REM-007 线索移送须双人经办：请先受理并明确承办人与承办部门');
  }
  c.status = 'TRANSFERRED';
  c.opinion = opinion.trim();
  c.timeline.push({ date: now(), action: `线索转办：${opinion.trim()}`, operator: c.handler || '审计部' });
}

export function clueClose(id: string, opinion: string): void {
  const c = remediationState.clues.find(x => x.id === id);
  if (!c) throw new Error('AUD-REM-404 问题线索不存在');
  if (c.status === 'CLOSED' || c.status === 'FILED') throw new Error('AUD-REM-409 已了结 / 已立案线索不可了结');
  if (!opinion.trim()) throw new Error('AUD-REM-400 了结意见不能为空');
  c.status = 'CLOSED';
  c.opinion = opinion.trim();
  c.timeline.push({ date: now(), action: `线索了结：${opinion.trim()}`, operator: c.handler || '审计部' });
}

/** 转立案：受理 / 初核中 → 已立案 */
export function clueToCase(id: string): void {
  const c = remediationState.clues.find(x => x.id === id);
  if (!c) throw new Error('AUD-REM-404 问题线索不存在');
  if (c.status !== 'ACCEPTED' && c.status !== 'VERIFYING') throw new Error('AUD-REM-409 已受理 / 初核中线索可转立案');
  c.status = 'FILED';
  c.timeline.push({ date: now(), action: '线索转立案，进入立案审查程序', operator: c.handler || '纪检监察室' });
}

// ============================================================================
// C05 深度补齐（20261227）：仅增量追加，不改变既有函数签名与语义。
// 问题删除/进度更新/佐证移除、措施新增/删除、督办删除、问责编辑/结案/删除、
// 线索编辑/删除/转入初核；写操作均在前端演示内存态生效并追加轨迹。
// ============================================================================

// ---------------- 审计问题：删除 / 进度 / 佐证移除 ----------------

export function issueRemove(id: string): void {
  const idx = remediationState.issues.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-REM-404 审计问题不存在');
  const i = remediationState.issues[idx];
  if (i.status !== 'UNFIXED')
    throw new Error('AUD-REM-409 仅未整改且未下发的问题可删除，已进入整改流程的问题请走作废/销号');
  remediationState.issues.splice(idx, 1);
  for (let k = remediationState.measures.length - 1; k >= 0; k -= 1) {
    if (remediationState.measures[k].issueId === id) remediationState.measures.splice(k, 1);
  }
}

export function issueProgress(id: string, progress: number, note: string): void {
  const i = findIssue(id);
  if (!i) throw new Error('AUD-REM-404 审计问题不存在');
  if (i.status === 'CLOSED' || i.status === 'ACCEPTED') throw new Error('AUD-REM-409 已验收 / 已销号问题不可更新进度');
  const p = Math.max(0, Math.min(100, Math.round(Number(progress) || 0)));
  i.progress = p;
  if (i.status === 'UNFIXED' && p > 0) i.status = 'FIXING';
  const text = (note || '').trim();
  i.timeline.push({
    date: now(),
    action: `整改进度更新为 ${p}%${text ? `：${text}` : ''}`,
    operator: i.owner || '当前用户'
  });
}

export function evidenceRemove(issueId: string, fileName: string): void {
  const i = findIssue(issueId);
  if (!i) throw new Error('AUD-REM-404 审计问题不存在');
  const idx = i.evidence.indexOf(fileName);
  if (idx < 0) throw new Error('佐证材料不存在或已移除');
  i.evidence.splice(idx, 1);
  const m = remediationState.measures.find(x => x.issueId === issueId);
  if (m) {
    const mIdx = m.attachments.indexOf(fileName);
    if (mIdx >= 0) m.attachments.splice(mIdx, 1);
  }
  i.timeline.push({ date: now(), action: `移除佐证材料：${fileName}`, operator: '当前用户' });
}

// ---------------- 整改措施：新增 / 删除 ----------------

export function measureCreate(issueId: string, measureText: string): string {
  const i = findIssue(issueId);
  if (!i) throw new Error('AUD-REM-404 审计问题不存在');
  if (i.status === 'CLOSED' || i.status === 'ACCEPTED') throw new Error('AUD-REM-409 已验收 / 已销号问题不可新增措施');
  const text = (measureText || '').trim();
  if (!text) throw new Error('R-REM-003 整改措施内容不能为空');
  const id = `MSR-2026-${uid('M').slice(-4)}`;
  remediationState.measures.push({
    id,
    issueId,
    measureText: text,
    progressNote: '',
    attachments: [],
    status: 'PLANNING',
    updatedAt: now()
  });
  i.timeline.push({ date: now(), action: `新增整改措施：${text.slice(0, 40)}`, operator: i.owner || '当前用户' });
  return id;
}

export function measureRemove(id: string): void {
  const idx = remediationState.measures.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-REM-404 整改措施不存在');
  const m = remediationState.measures[idx];
  if (m.status === 'ACCEPTED') throw new Error('AUD-REM-409 已验收措施不可删除');
  remediationState.measures.splice(idx, 1);
  const i = findIssue(m.issueId);
  i?.timeline.push({ date: now(), action: '删除一条整改措施', operator: '当前用户' });
}

// ---------------- 督办：删除（仅待响应） ----------------

export function escalationRemove(id: string): void {
  const idx = remediationState.escalations.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-REM-404 督办单不存在');
  const e = remediationState.escalations[idx];
  if (e.status !== 'WAITING') throw new Error('AUD-REM-409 仅待响应督办单可撤销，已响应/升级/办结单据须保留留痕');
  remediationState.escalations.splice(idx, 1);
}

export type EscalationUpdateCmd = Partial<Pick<EscalationCmd, 'level' | 'reason' | 'deadline'>>;

export function escalationUpdate(id: string, cmd: EscalationUpdateCmd): void {
  const e = remediationState.escalations.find(x => x.id === id);
  if (!e) throw new Error('AUD-REM-404 督办单不存在');
  if (e.status !== 'WAITING') throw new Error('AUD-REM-409 仅待响应督办单可编辑，响应/升级/办结后须通过流转动作维护');
  if (cmd.reason !== undefined) {
    const reason = cmd.reason.trim();
    if (!reason) throw new Error('AUD-REM-400 督办原因不能为空');
    e.reason = reason;
  }
  if (cmd.deadline !== undefined) {
    if (!cmd.deadline) throw new Error('AUD-REM-400 督办期限不能为空');
    e.deadline = cmd.deadline;
  }
  if (cmd.level !== undefined) e.level = cmd.level;
  e.logs ||= [];
  e.logs.push({ date: now(), action: '编辑督办单要素（级别/原因/期限）', operator: '审计部' });
}

// ---------------- 问责：编辑 / 结案 / 删除 ----------------

export type AccountabilityUpdateCmd = Partial<AccountabilityCmd>;

export function accountabilityUpdate(id: string, cmd: AccountabilityUpdateCmd): void {
  const a = remediationState.accountabilities.find(x => x.id === id);
  if (!a) throw new Error('AUD-REM-404 问责记录不存在');
  if (a.status !== 'DRAFT') throw new Error('AUD-REM-409 仅拟问责（草稿）记录可编辑，审批后变更须重新发起');
  if (cmd.person !== undefined) {
    const person = cmd.person.trim();
    if (!person) throw new Error('AUD-REM-400 被问责人不能为空');
    a.person = person;
  }
  if (cmd.reason !== undefined) {
    const reason = cmd.reason.trim();
    if (!reason) throw new Error('AUD-REM-400 问责事由不能为空');
    a.reason = reason;
  }
  if (cmd.refNo !== undefined) a.refNo = cmd.refNo.trim() || '-';
  if (cmd.position !== undefined) a.position = cmd.position.trim() || '-';
  if (cmd.unit !== undefined) a.unit = cmd.unit.trim() || '-';
  if (cmd.basis !== undefined) a.basis = cmd.basis.trim() || '-';
  if (cmd.method !== undefined) a.method = cmd.method;
  if (cmd.amount !== undefined) a.amount = Number(cmd.amount) || 0;
  a.logs ||= [];
  a.logs.push({ date: now(), action: '编辑问责草稿', operator: '审计部' });
}

export function accountabilityClose(id: string): void {
  const a = remediationState.accountabilities.find(x => x.id === id);
  if (!a) throw new Error('AUD-REM-404 问责记录不存在');
  if (a.status === 'CLOSED') throw new Error('AUD-REM-409 问责记录已结案');
  if (a.status === 'DRAFT') throw new Error('AUD-REM-409 拟问责记录须先审批并执行，方可结案');
  a.status = 'CLOSED';
  a.logs ||= [];
  a.logs.push({ date: now(), action: '问责事项结案归档', operator: '审计部' });
}

export function accountabilityRemove(id: string): void {
  const idx = remediationState.accountabilities.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-REM-404 问责记录不存在');
  const a = remediationState.accountabilities[idx];
  if (a.status !== 'DRAFT') throw new Error('AUD-REM-409 仅拟问责草稿可删除，已审批记录须保留留痕');
  remediationState.accountabilities.splice(idx, 1);
}

// ---------------- 线索：编辑 / 删除 / 转入初核 ----------------

export type ClueUpdateCmd = Partial<ClueCmd>;

export function clueUpdate(id: string, cmd: ClueUpdateCmd): void {
  const c = remediationState.clues.find(x => x.id === id);
  if (!c) throw new Error('AUD-REM-404 问题线索不存在');
  if (c.status !== 'PENDING') throw new Error('AUD-REM-409 仅待研判线索可编辑，受理后须通过流转动作维护');
  if (cmd.title !== undefined) {
    const title = cmd.title.trim();
    if (!title) throw new Error('AUD-REM-400 线索标题不能为空');
    c.title = title;
  }
  if (cmd.source !== undefined) c.source = cmd.source;
  if (cmd.involvedUnit !== undefined) c.involvedUnit = cmd.involvedUnit.trim() || '-';
  if (cmd.involvedPerson !== undefined) c.involvedPerson = cmd.involvedPerson.trim() || '-';
  if (cmd.category !== undefined) c.category = cmd.category.trim() || '其他';
  if (cmd.amount !== undefined) c.amount = Number(cmd.amount) || 0;
  if (cmd.importance !== undefined) c.importance = cmd.importance;
  c.timeline.push({ date: now(), action: '编辑线索登记信息', operator: '审计部' });
}

export function clueRemove(id: string): void {
  const idx = remediationState.clues.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-REM-404 问题线索不存在');
  const c = remediationState.clues[idx];
  if (c.status !== 'PENDING') throw new Error('AUD-REM-409 仅待研判线索可删除，已受理线索须按程序流转或了结');
  remediationState.clues.splice(idx, 1);
}

export function clueStartVerify(id: string, handler?: string, handlerDept?: string): void {
  const c = remediationState.clues.find(x => x.id === id);
  if (!c) throw new Error('AUD-REM-404 问题线索不存在');
  if (c.status !== 'ACCEPTED') throw new Error('AUD-REM-409 仅已受理线索可转入初核');
  // 兼容既有单参调用；页面可在转入初核时补录 / 修正承办人与部门
  if (handler !== undefined && handler.trim()) c.handler = handler.trim();
  if (handlerDept !== undefined && handlerDept.trim()) c.handlerDept = handlerDept.trim();
  if (!c.handler.trim() || !c.handlerDept.trim() || c.handlerDept === '-') {
    throw new Error('R-REM-007 转入初核前须明确承办人与承办部门');
  }
  c.status = 'VERIFYING';
  c.timeline.push({ date: now(), action: '线索转入初步核实程序', operator: c.handler });
}
