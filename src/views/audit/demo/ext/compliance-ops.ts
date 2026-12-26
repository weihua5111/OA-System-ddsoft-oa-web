/**
 * 20261225-chenweihua：FE-W16 合规运营与合规体系增量演示内存库（reactive）。
 * 覆盖：合规检查 / 违规案件 / 处罚与问责台账 / 举报（吹哨）管理 / 合规手册与制度库 /
 * 合规培训与宣贯 / 合规风险评估 / 合规报告。
 * 演示态新增 / 受理 / 转案 / 立案 / 流转 / 结案 / 执行 / 修订 / 废止 / 结束 / 复核 / 发布等
 * 操作实时改写本内存库，resetComplianceOpsDemo() 复位。页面只经 api/compliance-ops-ext-api.ts 访问，
 * 不直接 import 本模块。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

// ---------------- 枚举与类型 ----------------

export type CheckMethod = 'ON_SITE' | 'OFF_SITE' | 'SPECIAL';
export type CheckStatus = 'PLANNED' | 'ONGOING' | 'REVIEWING' | 'DONE';
export type FindingLevel = 'MINOR' | 'GENERAL' | 'MAJOR';

export interface CheckFinding {
  id: string;
  code: string;
  title: string;
  level: FindingLevel;
  source: 'LEAD' | 'CASE';
  refCode: string;
  note: string;
}

export interface ComplianceCheck {
  id: string;
  code: string;
  title: string;
  method: CheckMethod;
  targetUnit: string;
  inspector: string;
  startDate: string;
  planEndDate: string;
  progress: number;
  issueCount: number;
  status: CheckStatus;
  scope: string;
  findings: CheckFinding[];
}

export type CaseSource = 'CHECK' | 'REPORT' | 'SELF_REPORT' | 'EXTERNAL';
export type CaseStage = 'FILED' | 'INVESTIGATING' | 'TRIAL' | 'CLOSED' | 'TRANSFERRED';

export interface CaseStageLog {
  stage: CaseStage;
  action: string;
  by: string;
  at: string;
  note: string;
}

export interface ComplianceCase {
  id: string;
  code: string;
  source: CaseSource;
  targetUnit: string;
  dept: string;
  violationType: string;
  amount: number;
  fileDate: string;
  stage: CaseStage;
  handler: string;
  summary: string;
  linkedCheckCode: string | null;
  timeline: CaseStageLog[];
}

export type PenaltyType = 'WARNING' | 'CRITICISM' | 'FINANCIAL' | 'DEMOTION' | 'TERMINATE' | 'JUDICIAL';
export type PenaltyExecStatus = 'PENDING' | 'EXECUTING' | 'DONE' | 'APPEALED';

export interface CompliancePenalty {
  id: string;
  code: string;
  caseCode: string;
  targetName: string;
  penaltyType: PenaltyType;
  amount: number;
  term: string;
  decisionDate: string;
  execStatus: PenaltyExecStatus;
  basis: string;
  handler: string;
}

export type WhistleChannel = 'HOTLINE' | 'EMAIL' | 'MAILBOX' | 'ONLINE';
export type WhistleStatus = 'PENDING' | 'ACCEPTED' | 'INVESTIGATING' | 'FEEDBACK' | 'FILED' | 'REJECTED';
export type WhistleSecrecy = 'PUBLIC' | 'CONFIDENTIAL' | 'SECRET';

export interface Whistle {
  id: string;
  code: string;
  channel: WhistleChannel;
  targetObject: string;
  category: string;
  acceptDate: string;
  secrecy: WhistleSecrecy;
  status: WhistleStatus;
  dept: string;
  reporter: string;
  matter: string;
  linkedCaseCode: string | null;
}

export type ManualLevel = 'BASIC' | 'MEASURE' | 'DETAIL';
export type ManualStatus = 'EFFECTIVE' | 'REVISING' | 'REPEALED';

export interface ManualChapter {
  title: string;
  items: string[];
}

export interface ComplianceManual {
  id: string;
  code: string;
  name: string;
  level: ManualLevel;
  ownerDept: string;
  version: string;
  publishDate: string;
  status: ManualStatus;
  scope: string;
  chapters: ManualChapter[];
}

export type TrainingType = 'COMPLIANCE_MONTH' | 'SPECIAL' | 'NEW_CADRE' | 'ONLINE';
export type TrainingStatus = 'PREPARING' | 'ENROLLING' | 'RUNNING' | 'ENDED' | 'ARCHIVED';
export type AttendeeStatus = 'ATTENDED' | 'ENROLLED' | 'ABSENT';

export interface TrainingAttendee {
  name: string;
  dept: string;
  status: AttendeeStatus;
}

export interface ComplianceTraining {
  id: string;
  code: string;
  title: string;
  type: TrainingType;
  planDate: string;
  hostDept: string;
  expectedCount: number;
  attendedCount: number;
  status: TrainingStatus;
  attendees: TrainingAttendee[];
}

export type AssessLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type AssessStatus = 'PENDING' | 'ASSESSING' | 'REVIEWED' | 'DONE';

export interface ComplianceAssess {
  id: string;
  code: string;
  unit: string;
  year: number;
  riskDomain: string;
  likelihood: number;
  impact: number;
  level: AssessLevel;
  controls: string;
  residualLevel: AssessLevel;
  status: AssessStatus;
  ownerName: string;
  conclusion: string;
}

export type ReportType = 'MONTHLY' | 'QUARTERLY' | 'ANNUAL' | 'SPECIAL';
export type ReportStatus = 'DRAFT' | 'REVIEWING' | 'PUBLISHED' | 'ARCHIVED';

export interface ReportKpi {
  label: string;
  value: string;
  trend: 'UP' | 'DOWN' | 'FLAT';
}

export interface ReportSection {
  title: string;
  points: string[];
}

export interface ComplianceReport {
  id: string;
  code: string;
  period: string;
  name: string;
  type: ReportType;
  dept: string;
  status: ReportStatus;
  summary: string;
  kpis: ReportKpi[];
  sections: ReportSection[];
}

// ---------------- 查询类型 ----------------

export interface CheckQuery {
  method?: CheckMethod;
  status?: CheckStatus;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface CaseQuery {
  source?: CaseSource;
  stage?: CaseStage;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface PenaltyQuery {
  penaltyType?: PenaltyType;
  execStatus?: PenaltyExecStatus;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface WhistleQuery {
  channel?: WhistleChannel;
  status?: WhistleStatus;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface ManualQuery {
  level?: ManualLevel;
  status?: ManualStatus;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface TrainingQuery {
  type?: TrainingType;
  status?: TrainingStatus;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface AssessQuery {
  status?: AssessStatus;
  level?: AssessLevel;
  year?: string;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface ReportQuery {
  type?: ReportType;
  status?: ReportStatus;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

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

let seq = 2000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

const today = dayjs().format('YYYY-MM-DD');

// ---------------- 种子：合规检查 ----------------

const seedChecks = (): ComplianceCheck[] => [
  {
    id: 'CHK-01',
    code: 'CMP-CHK-001',
    title: '采购与招投标合规专项检查',
    method: 'SPECIAL',
    targetUnit: '采购中心',
    inspector: '何伟',
    startDate: '2026-03-02',
    planEndDate: '2026-03-27',
    progress: 100,
    issueCount: 2,
    status: 'DONE',
    scope: '复核本年度招投标文件、投标资格审查记录与围标串标线索识别记录。',
    findings: [
      {
        id: 'FND-01',
        code: 'CMP-FND-001',
        title: '部分供应商资格证明材料留痕不全',
        level: 'GENERAL',
        source: 'LEAD',
        refCode: 'CRP-2026-001',
        note: '要求补充资质证明归档。'
      },
      {
        id: 'FND-02',
        code: 'CMP-FND-002',
        title: '报价异常比对记录未按季度留存',
        level: 'MINOR',
        source: 'CASE',
        refCode: 'CMP-CASE-003',
        note: '纳入整改台账跟踪。'
      }
    ]
  },
  {
    id: 'CHK-02',
    code: 'CMP-CHK-002',
    title: '劳动用工与劳动合同合规检查',
    method: 'ON_SITE',
    targetUnit: '人力资源部',
    inspector: '周倩',
    startDate: '2026-03-10',
    planEndDate: '2026-04-10',
    progress: 100,
    issueCount: 1,
    status: 'DONE',
    scope: '核对劳动合同订立时点、合同条款与用工实际一致性，抽查入职与离职档案。',
    findings: [
      {
        id: 'FND-03',
        code: 'CMP-FND-003',
        title: '个别岗位合同条款与岗位实际职责不符',
        level: 'GENERAL',
        source: 'LEAD',
        refCode: 'CRP-2026-005',
        note: '已更换示范文本并补签。'
      }
    ]
  },
  {
    id: 'CHK-03',
    code: 'CMP-CHK-003',
    title: '市场宣传与广告合规非现场检查',
    method: 'OFF_SITE',
    targetUnit: '市场部',
    inspector: '苏蕾',
    startDate: '2026-04-06',
    planEndDate: '2026-04-24',
    progress: 80,
    issueCount: 1,
    status: 'REVIEWING',
    scope: '抽查线上渠道物料、宣传口径与比较性表述，核对极限词使用情况。',
    findings: [
      {
        id: 'FND-04',
        code: 'CMP-FND-004',
        title: '渠道推广物料比较性表述缺少事实依据',
        level: 'GENERAL',
        source: 'LEAD',
        refCode: 'CRP-2026-003',
        note: '待复核整改记录。'
      }
    ]
  },
  {
    id: 'CHK-04',
    code: 'CMP-CHK-004',
    title: '财务税收与发票合规检查',
    method: 'ON_SITE',
    targetUnit: '财务部',
    inspector: '黄静',
    startDate: '2026-04-13',
    planEndDate: '2026-05-15',
    progress: 55,
    issueCount: 1,
    status: 'ONGOING',
    scope: '核对收入确认口径、发票管理与纳税申报资料的真实完整一致性。',
    findings: [
      {
        id: 'FND-05',
        code: 'CMP-FND-005',
        title: '部分费用报销附件归集不完整',
        level: 'MINOR',
        source: 'LEAD',
        refCode: 'CRP-2026-009',
        note: '现场补充附件中。'
      }
    ]
  },
  {
    id: 'CHK-05',
    code: 'CMP-CHK-005',
    title: '数据安全与个人信息保护检查',
    method: 'ON_SITE',
    targetUnit: '信息技术部',
    inspector: '郑凯',
    startDate: '2026-04-20',
    planEndDate: '2026-05-22',
    progress: 40,
    issueCount: 2,
    status: 'ONGOING',
    scope: '梳理个人信息处理活动清单，核对采集授权留痕、访问权限与日志审计记录。',
    findings: [
      {
        id: 'FND-06',
        code: 'CMP-FND-006',
        title: '部分系统访问权限回收不及时',
        level: 'MAJOR',
        source: 'LEAD',
        refCode: 'CRP-2026-007',
        note: '权限回收与复核中。'
      },
      {
        id: 'FND-07',
        code: 'CMP-FND-007',
        title: '个别数据采集字段缺少授权同意记录',
        level: 'GENERAL',
        source: 'LEAD',
        refCode: 'CRP-2026-007',
        note: '补充授权流程中。'
      }
    ]
  },
  {
    id: 'CHK-06',
    code: 'CMP-CHK-006',
    title: '安全生产与现场隐患排查检查',
    method: 'ON_SITE',
    targetUnit: '行政与安全管理部',
    inspector: '陈志远',
    startDate: '2026-05-06',
    planEndDate: '2026-05-29',
    progress: 20,
    issueCount: 0,
    status: 'ONGOING',
    scope: '检查消防、用电、特种设备与作业现场隐患分级排查台账及整改闭环情况。',
    findings: []
  },
  {
    id: 'CHK-07',
    code: 'CMP-CHK-007',
    title: '商业伙伴准入与制裁名单筛查复核',
    method: 'OFF_SITE',
    targetUnit: '采购中心 / 法务部',
    inspector: '吴迪',
    startDate: '2026-05-11',
    planEndDate: '2026-06-10',
    progress: 0,
    issueCount: 0,
    status: 'PLANNED',
    scope: '复核新增供应商与代理商资质、关联关系、涉诉与制裁名单筛查记录。',
    findings: []
  },
  {
    id: 'CHK-08',
    code: 'CMP-CHK-008',
    title: '知识产权与开源合规专项检查',
    method: 'SPECIAL',
    targetUnit: '信息技术部 / 法务部',
    inspector: '郑凯',
    startDate: '2026-05-18',
    planEndDate: '2026-06-18',
    progress: 0,
    issueCount: 0,
    status: 'PLANNED',
    scope: '梳理外购软件、开源组件与自研成果权属边界，核对专利商标使用授权情况。',
    findings: []
  }
];

// ---------------- 种子：违规案件 ----------------

const seedCases = (): ComplianceCase[] => [
  {
    id: 'CASE-01',
    code: 'CMP-CASE-001',
    source: 'CHECK',
    targetUnit: '采购中心 · 采购一科',
    dept: '采购中心',
    violationType: '招投标程序违规',
    amount: 48.6,
    fileDate: '2026-03-28',
    stage: 'CLOSED',
    handler: '吴迪',
    summary: '检查发现部分供应商资格证明留痕不全，核查后确认存在程序瑕疵，未发现利益输送。',
    linkedCheckCode: 'CMP-CHK-001',
    timeline: [
      { stage: 'FILED', action: '立案登记', by: '吴迪', at: '2026-03-28 09:30', note: '依据检查发现问题立案。' },
      {
        stage: 'INVESTIGATING',
        action: '调查取证',
        by: '吴迪',
        at: '2026-04-02 14:10',
        note: '调阅招投标文件与评审记录。'
      },
      { stage: 'TRIAL', action: '审理认定', by: '陈志远', at: '2026-04-16 10:00', note: '认定为程序瑕疵，情节较轻。' },
      { stage: 'CLOSED', action: '结案归档', by: '陈志远', at: '2026-04-20 16:40', note: '移送处罚台账处理。' }
    ]
  },
  {
    id: 'CASE-02',
    code: 'CMP-CASE-002',
    source: 'REPORT',
    targetUnit: '市场部 · 渠道组',
    dept: '市场部',
    violationType: '虚假宣传与比较性表述',
    amount: 12.3,
    fileDate: '2026-04-08',
    stage: 'CLOSED',
    handler: '苏蕾',
    summary: '内部举报渠道推广物料存在比较性贬损表述，核查属实，已下架物料并整改。',
    linkedCheckCode: 'CMP-CHK-003',
    timeline: [
      { stage: 'FILED', action: '立案登记', by: '苏蕾', at: '2026-04-08 11:20', note: '依据举报线索立案。' },
      {
        stage: 'INVESTIGATING',
        action: '调查取证',
        by: '苏蕾',
        at: '2026-04-12 09:00',
        note: '固定物料版本与发布记录。'
      },
      { stage: 'TRIAL', action: '审理认定', by: '陈志远', at: '2026-04-22 15:30', note: '认定违反宣传合规要求。' },
      { stage: 'CLOSED', action: '结案归档', by: '陈志远', at: '2026-04-26 10:10', note: '纳入问责台账。' }
    ]
  },
  {
    id: 'CASE-03',
    code: 'CMP-CASE-003',
    source: 'CHECK',
    targetUnit: '采购中心 · 采购二科',
    dept: '采购中心',
    violationType: '采购记录管理不规范',
    amount: 6.8,
    fileDate: '2026-04-25',
    stage: 'TRIAL',
    handler: '何伟',
    summary: '报价异常比对记录未按季度留存，正在审理认定责任与整改要求。',
    linkedCheckCode: 'CMP-CHK-001',
    timeline: [
      { stage: 'FILED', action: '立案登记', by: '何伟', at: '2026-04-25 09:50', note: '依据检查发现问题立案。' },
      { stage: 'INVESTIGATING', action: '调查取证', by: '何伟', at: '2026-04-30 13:40', note: '核对季度比对记录。' },
      { stage: 'TRIAL', action: '审理认定', by: '陈志远', at: '2026-05-12 14:00', note: '审理中。' }
    ]
  },
  {
    id: 'CASE-04',
    code: 'CMP-CASE-004',
    source: 'SELF_REPORT',
    targetUnit: '信息技术部 · 运维组',
    dept: '信息技术部',
    violationType: '访问权限管理不规范',
    amount: 22.0,
    fileDate: '2026-04-28',
    stage: 'INVESTIGATING',
    handler: '郑凯',
    summary: '部门主动报告部分离岗人员系统权限回收不及时，正在核查权限清单与访问日志。',
    linkedCheckCode: 'CMP-CHK-005',
    timeline: [
      { stage: 'FILED', action: '立案登记', by: '郑凯', at: '2026-04-28 10:15', note: '依据自报情况立案。' },
      {
        stage: 'INVESTIGATING',
        action: '调查取证',
        by: '郑凯',
        at: '2026-05-06 09:30',
        note: '比对权限台账与日志记录。'
      }
    ]
  },
  {
    id: 'CASE-05',
    code: 'CMP-CASE-005',
    source: 'EXTERNAL',
    targetUnit: '供应链合作方 · 某代理商',
    dept: '市场部',
    violationType: '商业伙伴合规承诺违反',
    amount: 35.4,
    fileDate: '2026-05-06',
    stage: 'INVESTIGATING',
    handler: '吴迪',
    summary: '外部转办某渠道代理商存在违规宣传线索，正核查合作协议合规承诺条款。',
    linkedCheckCode: null,
    timeline: [
      { stage: 'FILED', action: '立案登记', by: '吴迪', at: '2026-05-06 16:00', note: '外部转办线索立案。' },
      {
        stage: 'INVESTIGATING',
        action: '调查取证',
        by: '吴迪',
        at: '2026-05-10 11:20',
        note: '调取合作协议与往来记录。'
      }
    ]
  },
  {
    id: 'CASE-06',
    code: 'CMP-CASE-006',
    source: 'REPORT',
    targetUnit: '财务部 · 费用报销岗',
    dept: '财务部',
    violationType: '报销凭证归集不完整',
    amount: 3.2,
    fileDate: '2026-05-08',
    stage: 'FILED',
    handler: '黄静',
    summary: '举报个别报销事项附件归集不完整，已立案待开展调查。',
    linkedCheckCode: 'CMP-CHK-004',
    timeline: [{ stage: 'FILED', action: '立案登记', by: '黄静', at: '2026-05-08 09:40', note: '依据举报立案。' }]
  },
  {
    id: 'CASE-07',
    code: 'CMP-CASE-007',
    source: 'CHECK',
    targetUnit: '人力资源部 · 用工管理岗',
    dept: '人力资源部',
    violationType: '劳动合同条款与实际不符',
    amount: 9.5,
    fileDate: '2026-04-12',
    stage: 'CLOSED',
    handler: '周倩',
    summary: '检查发现个别岗位合同条款与实际职责不符，已补签并完成整改闭环。',
    linkedCheckCode: 'CMP-CHK-002',
    timeline: [
      { stage: 'FILED', action: '立案登记', by: '周倩', at: '2026-04-12 10:00', note: '依据检查发现立案。' },
      { stage: 'INVESTIGATING', action: '调查取证', by: '周倩', at: '2026-04-16 14:30', note: '核对合同与岗位说明。' },
      { stage: 'TRIAL', action: '审理认定', by: '陈志远', at: '2026-04-25 11:00', note: '认定为管理瑕疵。' },
      { stage: 'CLOSED', action: '结案归档', by: '陈志远', at: '2026-04-29 15:20', note: '整改验证通过。' }
    ]
  },
  {
    id: 'CASE-08',
    code: 'CMP-CASE-008',
    source: 'EXTERNAL',
    targetUnit: '信息技术部 · 数据服务组',
    dept: '信息技术部',
    violationType: '个人信息授权留痕不足',
    amount: 18.9,
    fileDate: '2026-05-14',
    stage: 'TRANSFERRED',
    handler: '郑凯',
    summary: '外部监管转办数据采集授权留痕不足线索，涉嫌超出个人信息保护合规边界，已移送司法机关。',
    linkedCheckCode: 'CMP-CHK-005',
    timeline: [
      { stage: 'FILED', action: '立案登记', by: '郑凯', at: '2026-05-14 09:20', note: '外部转办立案。' },
      {
        stage: 'INVESTIGATING',
        action: '调查取证',
        by: '郑凯',
        at: '2026-05-19 10:10',
        note: '固定采集流程与授权记录。'
      },
      { stage: 'TRIAL', action: '审理认定', by: '陈志远', at: '2026-05-28 14:40', note: '认定涉嫌违规。' },
      {
        stage: 'TRANSFERRED',
        action: '移送司法机关',
        by: '陈志远',
        at: '2026-06-02 10:30',
        note: '材料移送司法机关处理。'
      }
    ]
  },
  {
    id: 'CASE-09',
    code: 'CMP-CASE-009',
    source: 'REPORT',
    targetUnit: '研发中心 · 开源使用岗',
    dept: '信息技术部',
    violationType: '知识产权权属不清',
    amount: 26.7,
    fileDate: '2026-05-20',
    stage: 'INVESTIGATING',
    handler: '吴迪',
    summary: '举报部分第三方组件开源许可与自研成果权属边界不清，正在核查组件清单与许可协议。',
    linkedCheckCode: 'CMP-CHK-008',
    timeline: [
      { stage: 'FILED', action: '立案登记', by: '吴迪', at: '2026-05-20 13:50', note: '依据举报立案。' },
      { stage: 'INVESTIGATING', action: '调查取证', by: '吴迪', at: '2026-05-25 09:15', note: '梳理组件与许可协议。' }
    ]
  },
  {
    id: 'CASE-10',
    code: 'CMP-CASE-010',
    source: 'SELF_REPORT',
    targetUnit: '行政与安全管理部',
    dept: '行政与安全管理部',
    violationType: '隐患排查台账记录不规范',
    amount: 1.5,
    fileDate: '2026-05-22',
    stage: 'FILED',
    handler: '陈志远',
    summary: '部门自报安全隐患排查台账部分记录不规范，已立案待调查核实。',
    linkedCheckCode: 'CMP-CHK-006',
    timeline: [{ stage: 'FILED', action: '立案登记', by: '陈志远', at: '2026-05-22 15:40', note: '依据自报立案。' }]
  }
];

// ---------------- 种子：处罚与问责台账 ----------------

const seedPenalties = (): CompliancePenalty[] => [
  {
    id: 'PEN-01',
    code: 'CMP-PEN-001',
    caseCode: 'CMP-CASE-001',
    targetName: '采购中心采购一科（部门通报）',
    penaltyType: 'CRITICISM',
    amount: 0,
    term: '通报批评一次',
    decisionDate: '2026-04-21',
    execStatus: 'DONE',
    basis: '《采购与招投标管理制度》第二十二条',
    handler: '吴迪'
  },
  {
    id: 'PEN-02',
    code: 'CMP-PEN-002',
    caseCode: 'CMP-CASE-002',
    targetName: '市场部渠道组 · 李某',
    penaltyType: 'WARNING',
    amount: 0,
    term: '书面警告一次',
    decisionDate: '2026-04-27',
    execStatus: 'DONE',
    basis: '《市场宣传与品牌管理制度》第十五条',
    handler: '苏蕾'
  },
  {
    id: 'PEN-03',
    code: 'CMP-PEN-003',
    caseCode: 'CMP-CASE-002',
    targetName: '市场部渠道组',
    penaltyType: 'FINANCIAL',
    amount: 2.0,
    term: '扣减绩效 2 个月',
    decisionDate: '2026-04-27',
    execStatus: 'DONE',
    basis: '《员工奖惩管理办法》第十条',
    handler: '周倩'
  },
  {
    id: 'PEN-04',
    code: 'CMP-PEN-004',
    caseCode: 'CMP-CASE-003',
    targetName: '采购中心采购二科（部门通报）',
    penaltyType: 'CRITICISM',
    amount: 0,
    term: '通报批评一次',
    decisionDate: '2026-05-13',
    execStatus: 'EXECUTING',
    basis: '《采购与招投标管理制度》第二十二条',
    handler: '何伟'
  },
  {
    id: 'PEN-05',
    code: 'CMP-PEN-005',
    caseCode: 'CMP-CASE-004',
    targetName: '信息技术部运维组 · 赵某',
    penaltyType: 'DEMOTION',
    amount: 0,
    term: '降职一级，见习期 6 个月',
    decisionDate: '2026-05-10',
    execStatus: 'PENDING',
    basis: '《员工奖惩管理办法》第十三条',
    handler: '郑凯'
  },
  {
    id: 'PEN-06',
    code: 'CMP-PEN-006',
    caseCode: 'CMP-CASE-007',
    targetName: '人力资源部用工管理岗 · 王某',
    penaltyType: 'WARNING',
    amount: 0,
    term: '书面警告一次',
    decisionDate: '2026-04-30',
    execStatus: 'DONE',
    basis: '《员工奖惩管理办法》第十条',
    handler: '周倩'
  },
  {
    id: 'PEN-07',
    code: 'CMP-PEN-007',
    caseCode: 'CMP-CASE-008',
    targetName: '信息技术部数据服务组 · 某员工',
    penaltyType: 'JUDICIAL',
    amount: 0,
    term: '移送司法机关处理',
    decisionDate: '2026-06-02',
    execStatus: 'DONE',
    basis: '个人信息保护相关法律法规',
    handler: '陈志远'
  },
  {
    id: 'PEN-08',
    code: 'CMP-PEN-008',
    caseCode: 'CMP-CASE-005',
    targetName: '某渠道代理商（合作方）',
    penaltyType: 'TERMINATE',
    amount: 12.0,
    term: '解除合作协议并追究违约责任',
    decisionDate: '2026-05-12',
    execStatus: 'APPEALED',
    basis: '渠道合作协议合规承诺条款',
    handler: '吴迪'
  },
  {
    id: 'PEN-09',
    code: 'CMP-PEN-009',
    caseCode: 'CMP-CASE-006',
    targetName: '财务部费用报销岗 · 陈某',
    penaltyType: 'WARNING',
    amount: 0,
    term: '待审理后确定',
    decisionDate: '2026-05-10',
    execStatus: 'PENDING',
    basis: '《财务与费用报销管理制度》第十八条',
    handler: '黄静'
  },
  {
    id: 'PEN-10',
    code: 'CMP-PEN-010',
    caseCode: 'CMP-CASE-009',
    targetName: '研发中心开源使用岗 · 周某',
    penaltyType: 'FINANCIAL',
    amount: 3.5,
    term: '扣减绩效并限期整改',
    decisionDate: '2026-05-26',
    execStatus: 'EXECUTING',
    basis: '《知识产权与软件资产管理制度》第十一条',
    handler: '郑凯'
  }
];

// ---------------- 种子：举报（吹哨） ----------------

const seedWhistles = (): Whistle[] => [
  {
    id: 'WSL-01',
    code: 'CMP-WSL-001',
    channel: 'HOTLINE',
    targetObject: '采购中心 · 供应商对接人员',
    category: '采购利益输送线索',
    acceptDate: '2026-03-25',
    secrecy: 'CONFIDENTIAL',
    status: 'FILED',
    dept: '合规与法务部',
    reporter: '匿名',
    matter: '反映个别采购人员与供应商私下接触、报价异常，要求核查招投标过程公正性。',
    linkedCaseCode: 'CMP-CASE-001'
  },
  {
    id: 'WSL-02',
    code: 'CMP-WSL-002',
    channel: 'EMAIL',
    targetObject: '市场部 · 渠道推广人员',
    category: '宣传表述违规线索',
    acceptDate: '2026-04-05',
    secrecy: 'CONFIDENTIAL',
    status: 'FILED',
    dept: '合规与法务部',
    reporter: '代号 W-017',
    matter: '举报渠道推广物料存在比较性贬损与夸大宣传表述，建议下架复核。',
    linkedCaseCode: 'CMP-CASE-002'
  },
  {
    id: 'WSL-03',
    code: 'CMP-WSL-003',
    channel: 'ONLINE',
    targetObject: '信息技术部 · 系统权限管理员',
    category: '权限与数据安全线索',
    acceptDate: '2026-04-26',
    secrecy: 'SECRET',
    status: 'INVESTIGATING',
    dept: '信息技术部',
    reporter: '代号 W-022',
    matter: '反映部分离岗人员系统权限未及时回收，存在数据访问风险，要求核查权限台账。',
    linkedCaseCode: 'CMP-CASE-004'
  },
  {
    id: 'WSL-04',
    code: 'CMP-WSL-004',
    channel: 'MAILBOX',
    targetObject: '财务部 · 费用报销岗位',
    category: '报销凭证合规线索',
    acceptDate: '2026-05-05',
    secrecy: 'CONFIDENTIAL',
    status: 'ACCEPTED',
    dept: '财务部',
    reporter: '匿名',
    matter: '举报个别费用报销事项附件归集不完整，存在凭证不合规情形。',
    linkedCaseCode: 'CMP-CASE-006'
  },
  {
    id: 'WSL-05',
    code: 'CMP-WSL-005',
    channel: 'HOTLINE',
    targetObject: '研发中心 · 开源组件使用岗位',
    category: '知识产权与权属线索',
    acceptDate: '2026-05-18',
    secrecy: 'CONFIDENTIAL',
    status: 'INVESTIGATING',
    dept: '合规与法务部',
    reporter: '代号 W-031',
    matter: '举报部分第三方组件开源许可不清、自研成果权属边界不明，存在侵权风险。',
    linkedCaseCode: 'CMP-CASE-009'
  },
  {
    id: 'WSL-06',
    code: 'CMP-WSL-006',
    channel: 'ONLINE',
    targetObject: '供应链合作方 · 某代理商',
    category: '商业伙伴合规线索',
    acceptDate: '2026-05-22',
    secrecy: 'PUBLIC',
    status: 'FEEDBACK',
    dept: '采购中心',
    reporter: '内部员工',
    matter: '反映某代理商在渠道推广中存在违规承诺，已反馈核查结论并纳入合作方复核。',
    linkedCaseCode: null
  },
  {
    id: 'WSL-07',
    code: 'CMP-WSL-007',
    channel: 'EMAIL',
    targetObject: '行政与安全管理部',
    category: '安全生产隐患线索',
    acceptDate: '2026-05-25',
    secrecy: 'CONFIDENTIAL',
    status: 'PENDING',
    dept: '行政与安全管理部',
    reporter: '匿名',
    matter: '反映作业现场部分安全警示标识缺失、隐患排查台账记录不规范。',
    linkedCaseCode: null
  },
  {
    id: 'WSL-08',
    code: 'CMP-WSL-008',
    channel: 'MAILBOX',
    targetObject: '某部门对接人',
    category: '不实名且线索模糊',
    acceptDate: '2026-05-27',
    secrecy: 'PUBLIC',
    status: 'REJECTED',
    dept: '合规与法务部',
    reporter: '匿名',
    matter: '反映情况缺乏具体时间、事项与可核实对象，经核查暂不具备受理条件。',
    linkedCaseCode: null
  }
];

// ---------------- 种子：合规手册与制度库 ----------------

const seedManuals = (): ComplianceManual[] => [
  {
    id: 'MAN-01',
    code: 'CMP-MAN-001',
    name: '合规管理基本制度',
    level: 'BASIC',
    ownerDept: '合规与法务部',
    version: 'V2.1',
    publishDate: '2026-01-10',
    status: 'EFFECTIVE',
    scope: '公司总部及全部所属单位、全体员工',
    chapters: [
      { title: '第一章 总则', items: ['合规管理目标与基本原则', '合规管理委员会与合规办公室职责'] },
      { title: '第二章 合规义务与风险', items: ['合规义务识别与台账维护', '合规风险评估与监测'] },
      { title: '第三章 审查、检查与问责', items: ['重大事项合规审查', '合规检查与问题整改', '违规案件与问责处理'] }
    ]
  },
  {
    id: 'MAN-02',
    code: 'CMP-MAN-002',
    name: '采购与招投标管理制度',
    level: 'MEASURE',
    ownerDept: '采购中心',
    version: 'V1.8',
    publishDate: '2026-02-18',
    status: 'EFFECTIVE',
    scope: '采购中心、使用部门及相关供应商',
    chapters: [
      { title: '第一章 采购组织与职责', items: ['采购岗位分工与不相容职责分离', '采购审批权限层级'] },
      { title: '第二章 招投标程序', items: ['投标资格条件与资格审查', '围标串标线索识别与报价异常比对'] }
    ]
  },
  {
    id: 'MAN-03',
    code: 'CMP-MAN-003',
    name: '市场宣传与品牌管理制度',
    level: 'MEASURE',
    ownerDept: '市场部',
    version: 'V1.5',
    publishDate: '2026-02-25',
    status: 'EFFECTIVE',
    scope: '市场部、渠道合作方及品牌相关岗位',
    chapters: [
      { title: '第一章 宣传口径管理', items: ['广告内容合规复核要求', '比较性表述与数据引用依据'] },
      { title: '第二章 物料审核流程', items: ['物料上线前合规审核留痕', '极限词与误导性表述禁止'] }
    ]
  },
  {
    id: 'MAN-04',
    code: 'CMP-MAN-004',
    name: '数据安全与个人信息保护制度',
    level: 'MEASURE',
    ownerDept: '信息技术部',
    version: 'V1.3',
    publishDate: '2026-03-05',
    status: 'REVISING',
    scope: '信息技术部、业务系统使用部门',
    chapters: [
      { title: '第一章 数据分类分级', items: ['个人信息与敏感个人信息识别', '数据采集最小必要原则'] },
      { title: '第二章 权限与审计', items: ['访问授权与定期复核', '操作日志留存与审计要求'] }
    ]
  },
  {
    id: 'MAN-05',
    code: 'CMP-MAN-005',
    name: '员工奖惩管理办法',
    level: 'MEASURE',
    ownerDept: '人力资源部',
    version: 'V1.9',
    publishDate: '2026-01-20',
    status: 'EFFECTIVE',
    scope: '全体员工及管理人员',
    chapters: [
      { title: '第一章 奖励与问责情形', items: ['合规奖励情形', '违规问责情形与种类'] },
      { title: '第二章 程序与执行', items: ['调查认定与审理程序', '处理决定送达与申诉渠道'] }
    ]
  },
  {
    id: 'MAN-06',
    code: 'CMP-MAN-006',
    name: '劳动合同与用工管理操作细则',
    level: 'DETAIL',
    ownerDept: '人力资源部',
    version: 'V1.2',
    publishDate: '2026-03-12',
    status: 'EFFECTIVE',
    scope: '人力资源部及各用人部门',
    chapters: [
      { title: '入职与合同订立', items: ['用工之日起一个月内订立书面合同', '合同条款与岗位职责核对清单'] },
      { title: '变更与终止', items: ['合同变更流程与留痕', '离职交接与权限回收衔接'] }
    ]
  },
  {
    id: 'MAN-07',
    code: 'CMP-MAN-007',
    name: '知识产权与软件资产管理制度',
    level: 'MEASURE',
    ownerDept: '信息技术部 / 法务部',
    version: 'V1.4',
    publishDate: '2026-03-18',
    status: 'EFFECTIVE',
    scope: '研发中心、信息技术部及相关岗位',
    chapters: [
      { title: '第一章 成果权属', items: ['职务发明与成果归属', '外购软件与开源组件许可管理'] },
      { title: '第二章 合规使用', items: ['组件准入与许可协议登记', '侵权风险排查与处置'] }
    ]
  },
  {
    id: 'MAN-08',
    code: 'CMP-MAN-008',
    name: '安全生产与隐患排查治理细则',
    level: 'DETAIL',
    ownerDept: '行政与安全管理部',
    version: 'V1.1',
    publishDate: '2026-04-02',
    status: 'REVISING',
    scope: '办公场所、生产现场及安全管理岗位',
    chapters: [
      { title: '隐患分级排查', items: ['一般隐患与重大隐患分级标准', '排查频次与台账登记要求'] },
      { title: '整改闭环', items: ['整改、验收与销项流程', '超期隐患升级报告机制'] }
    ]
  },
  {
    id: 'MAN-09',
    code: 'CMP-MAN-009',
    name: '商业伙伴合规筛查管理细则',
    level: 'DETAIL',
    ownerDept: '采购中心 / 法务部',
    version: 'V1.0',
    publishDate: '2025-11-15',
    status: 'REPEALED',
    scope: '采购中心、市场部及合作方管理岗位',
    chapters: [{ title: '准入筛查维度', items: ['资质、关联关系与涉诉核查', '制裁名单筛查（旧版口径）'] }]
  },
  {
    id: 'MAN-10',
    code: 'CMP-MAN-010',
    name: '财务与费用报销管理制度',
    level: 'MEASURE',
    ownerDept: '财务部',
    version: 'V1.6',
    publishDate: '2026-01-28',
    status: 'EFFECTIVE',
    scope: '财务部及各费用发生部门',
    chapters: [
      { title: '报销与凭证', items: ['费用报销附件归集要求', '发票管理与真伪核验'] },
      { title: '税务合规', items: ['收入确认与申报口径', '纳税申报资料真实完整要求'] }
    ]
  }
];

// ---------------- 种子：合规培训与宣贯 ----------------

const seedTrainings = (): ComplianceTraining[] => [
  {
    id: 'TRN-01',
    code: 'CMP-TRN-001',
    title: '2026 年度合规月 · 全员合规承诺宣贯',
    type: 'COMPLIANCE_MONTH',
    planDate: '2026-03-20',
    hostDept: '合规与法务部',
    expectedCount: 486,
    attendedCount: 452,
    status: 'ENDED',
    attendees: [
      { name: '林慧敏', dept: '合规与法务部', status: 'ATTENDED' },
      { name: '何伟', dept: '采购中心', status: 'ATTENDED' },
      { name: '苏蕾', dept: '市场部', status: 'ATTENDED' },
      { name: '黄静', dept: '财务部', status: 'ABSENT' }
    ]
  },
  {
    id: 'TRN-02',
    code: 'CMP-TRN-002',
    title: '招投标合规与反商业贿赂专题培训',
    type: 'SPECIAL',
    planDate: '2026-04-11',
    hostDept: '采购中心',
    expectedCount: 62,
    attendedCount: 58,
    status: 'ENDED',
    attendees: [
      { name: '何伟', dept: '采购中心', status: 'ATTENDED' },
      { name: '吴迪', dept: '法务部', status: 'ATTENDED' },
      { name: '郑凯', dept: '信息技术部', status: 'ENROLLED' }
    ]
  },
  {
    id: 'TRN-03',
    code: 'CMP-TRN-003',
    title: '个人信息保护与数据安全专题培训',
    type: 'SPECIAL',
    planDate: '2026-05-16',
    hostDept: '信息技术部',
    expectedCount: 74,
    attendedCount: 41,
    status: 'RUNNING',
    attendees: [
      { name: '郑凯', dept: '信息技术部', status: 'ATTENDED' },
      { name: '苏蕾', dept: '市场部', status: 'ENROLLED' },
      { name: '周倩', dept: '人力资源部', status: 'ENROLLED' }
    ]
  },
  {
    id: 'TRN-04',
    code: 'CMP-TRN-004',
    title: '新任干部合规履职与责任意识培训',
    type: 'NEW_CADRE',
    planDate: '2026-05-28',
    hostDept: '人力资源部',
    expectedCount: 28,
    attendedCount: 0,
    status: 'ENROLLING',
    attendees: [
      { name: '陈志远', dept: '合规与法务部', status: 'ENROLLED' },
      { name: '周倩', dept: '人力资源部', status: 'ENROLLED' }
    ]
  },
  {
    id: 'TRN-05',
    code: 'CMP-TRN-005',
    title: '劳动用工合规线上课程',
    type: 'ONLINE',
    planDate: '2026-04-20',
    hostDept: '人力资源部',
    expectedCount: 120,
    attendedCount: 96,
    status: 'RUNNING',
    attendees: [
      { name: '周倩', dept: '人力资源部', status: 'ATTENDED' },
      { name: '黄静', dept: '财务部', status: 'ATTENDED' }
    ]
  },
  {
    id: 'TRN-06',
    code: 'CMP-TRN-006',
    title: '知识产权与开源合规线上课程',
    type: 'ONLINE',
    planDate: '2026-06-05',
    hostDept: '信息技术部',
    expectedCount: 88,
    attendedCount: 0,
    status: 'PREPARING',
    attendees: []
  },
  {
    id: 'TRN-07',
    code: 'CMP-TRN-007',
    title: '安全生产合规与隐患排查专题培训',
    type: 'SPECIAL',
    planDate: '2026-04-30',
    hostDept: '行政与安全管理部',
    expectedCount: 95,
    attendedCount: 95,
    status: 'ARCHIVED',
    attendees: [{ name: '陈志远', dept: '行政与安全管理部', status: 'ATTENDED' }]
  },
  {
    id: 'TRN-08',
    code: 'CMP-TRN-008',
    title: '财务税收合规与发票管理线上课程',
    type: 'ONLINE',
    planDate: '2026-03-15',
    hostDept: '财务部',
    expectedCount: 56,
    attendedCount: 56,
    status: 'ARCHIVED',
    attendees: [{ name: '黄静', dept: '财务部', status: 'ATTENDED' }]
  }
];

// ---------------- 种子：合规风险评估 ----------------

const assessLevel = (score: number): AssessLevel => {
  if (score >= 16) return 'HIGH';
  if (score >= 9) return 'MEDIUM';
  return 'LOW';
};

const seedAssess = (): ComplianceAssess[] => [
  {
    id: 'ASM-01',
    code: 'CMP-ASM-001',
    unit: '采购中心',
    year: 2026,
    riskDomain: '市场交易合规',
    likelihood: 4,
    impact: 4,
    level: 'HIGH',
    controls: '投标资格审查与围标串标线索识别控制、商业伙伴资质筛查控制',
    residualLevel: 'MEDIUM',
    status: 'DONE',
    ownerName: '何伟',
    conclusion: '资格审查与报价异常比对控制有效，剩余风险可控，保持季度复核。'
  },
  {
    id: 'ASM-02',
    code: 'CMP-ASM-002',
    unit: '市场部',
    year: 2026,
    riskDomain: '市场交易合规',
    likelihood: 3,
    impact: 3,
    level: 'MEDIUM',
    controls: '宣传素材合规复核与比较性表述审核控制',
    residualLevel: 'MEDIUM',
    status: 'REVIEWED',
    ownerName: '苏蕾',
    conclusion: '复核流程已建立，部分渠道物料未留痕，需补充审核记录。'
  },
  {
    id: 'ASM-03',
    code: 'CMP-ASM-003',
    unit: '信息技术部',
    year: 2026,
    riskDomain: '行业专项合规（数据与信息）',
    likelihood: 4,
    impact: 4,
    level: 'HIGH',
    controls: '个人信息采集字段与授权同意核对控制',
    residualLevel: 'HIGH',
    status: 'ASSESSING',
    ownerName: '郑凯',
    conclusion: '采集字段已梳理，权限回收与日志审计仍需强化，列入年度整改。'
  },
  {
    id: 'ASM-04',
    code: 'CMP-ASM-004',
    unit: '人力资源部',
    year: 2026,
    riskDomain: '劳动用工合规',
    likelihood: 2,
    impact: 3,
    level: 'LOW',
    controls: '劳动合同签署时点与条款核对控制',
    residualLevel: 'LOW',
    status: 'DONE',
    ownerName: '周倩',
    conclusion: '入职清单与合同签署时点受控，近一年无未签合同争议。'
  },
  {
    id: 'ASM-05',
    code: 'CMP-ASM-005',
    unit: '财务部',
    year: 2026,
    riskDomain: '财务税收合规',
    likelihood: 3,
    impact: 3,
    level: 'MEDIUM',
    controls: '报销凭证归集与发票核验控制',
    residualLevel: 'MEDIUM',
    status: 'ASSESSING',
    ownerName: '黄静',
    conclusion: '收入确认与申报口径基本一致，凭证归集完整性待加强。'
  },
  {
    id: 'ASM-06',
    code: 'CMP-ASM-006',
    unit: '行政与安全管理部',
    year: 2026,
    riskDomain: '安全环保合规',
    likelihood: 3,
    impact: 4,
    level: 'MEDIUM',
    controls: '隐患分级排查与闭环台账控制',
    residualLevel: 'MEDIUM',
    status: 'PENDING',
    ownerName: '陈志远',
    conclusion: '待完成现场隐患排查台账核对后给出结论。'
  },
  {
    id: 'ASM-07',
    code: 'CMP-ASM-007',
    unit: '采购中心 / 法务部',
    year: 2026,
    riskDomain: '商业伙伴合规',
    likelihood: 3,
    impact: 3,
    level: 'MEDIUM',
    controls: '商业伙伴资质与制裁名单筛查控制',
    residualLevel: 'LOW',
    status: 'DONE',
    ownerName: '吴迪',
    conclusion: '新增伙伴筛查流程受控，存量高风险伙伴纳入年度复核。'
  },
  {
    id: 'ASM-08',
    code: 'CMP-ASM-008',
    unit: '研发中心 / 信息技术部',
    year: 2026,
    riskDomain: '知识产权合规',
    likelihood: 3,
    impact: 4,
    level: 'MEDIUM',
    controls: '组件准入与许可协议登记控制',
    residualLevel: 'MEDIUM',
    status: 'PENDING',
    ownerName: '郑凯',
    conclusion: '待完成开源组件清单与许可协议核查后定级。'
  }
];

// ---------------- 种子：合规报告 ----------------

const seedReports = (): ComplianceReport[] => [
  {
    id: 'RPT-01',
    code: 'CMP-RPT-2026-Q1',
    period: '2026 年第一季度',
    name: '2026 年第一季度合规管理报告',
    type: 'QUARTERLY',
    dept: '合规与法务部',
    status: 'PUBLISHED',
    summary:
      '本季度合规义务映射、风险评估、事项审查与培训宣贯总体运行平稳，检查发现问题按台账跟踪整改，无重大违规事件。',
    kpis: [
      { label: '在册合规风险点', value: '10 项', trend: 'FLAT' },
      { label: '检查发现问题', value: '8 项', trend: 'DOWN' },
      { label: '培训参训率', value: '93%', trend: 'UP' },
      { label: '问题整改闭环率', value: '88%', trend: 'UP' }
    ],
    sections: [
      {
        title: '合规义务与制度运行',
        points: ['外部法规义务映射覆盖率维持在 95% 以上', '制度立改废按计划推进，两项制度处于修订中']
      },
      {
        title: '风险评估与监测',
        points: ['高风险点 3 项，均有缓解控制措施与复核周期', '数据与信息类风险列入重点跟踪']
      },
      {
        title: '检查、案件与问责',
        points: ['完成合规检查 3 项，登记问题 8 项', '在办案件 4 件，已结案 2 件，处罚问责按台账执行']
      }
    ]
  },
  {
    id: 'RPT-02',
    code: 'CMP-RPT-2026-04',
    period: '2026 年 4 月',
    name: '2026 年 4 月合规简报',
    type: 'MONTHLY',
    dept: '合规与法务部',
    status: 'PUBLISHED',
    summary: '4 月重点推进市场宣传、财务税收与数据安全专项检查，举报线索均已受理或转案处理。',
    kpis: [
      { label: '本月受理举报', value: '3 件', trend: 'FLAT' },
      { label: '在办检查任务', value: '3 项', trend: 'UP' },
      { label: '在办案件', value: '6 件', trend: 'UP' }
    ],
    sections: [
      {
        title: '本月合规态势',
        points: ['专项检查按计划推进，发现问题即时登记', '举报渠道运行正常，保密与身份脱敏处理到位']
      },
      { title: '待关注事项', points: ['数据安全类风险整改需加快进度', '部分物料合规复核留痕需补全'] }
    ]
  },
  {
    id: 'RPT-03',
    code: 'CMP-RPT-2026-05',
    period: '2026 年 5 月',
    name: '2026 年 5 月合规简报',
    type: 'MONTHLY',
    dept: '合规与法务部',
    status: 'REVIEWING',
    summary: '5 月数据安全、商业伙伴与知识产权类事项集中，正在汇总检查、案件与培训数据提交审核。',
    kpis: [
      { label: '本月受理举报', value: '3 件', trend: 'FLAT' },
      { label: '在办案件', value: '5 件', trend: 'DOWN' },
      { label: '培训进行中', value: '2 期', trend: 'FLAT' }
    ],
    sections: [
      { title: '本月合规态势', points: ['商业伙伴准入筛查复核已列入计划', '知识产权与开源合规专项检查启动'] },
      { title: '待关注事项', points: ['离职人员权限回收整改需在 6 月内闭环', '新任干部合规培训报名推进中'] }
    ]
  },
  {
    id: 'RPT-04',
    code: 'CMP-RPT-2026-Q4',
    period: '2026 年第四季度',
    name: '2026 年第四季度合规管理报告（草稿）',
    type: 'QUARTERLY',
    dept: '合规与法务部',
    status: 'DRAFT',
    summary: '汇总第四季度合规运行数据与整改闭环情况，供管理评审与年度报告编制使用。',
    kpis: [
      { label: '年度风险评估覆盖率', value: '待汇总', trend: 'FLAT' },
      { label: '年度培训完成率', value: '待汇总', trend: 'FLAT' }
    ],
    sections: [
      { title: '季度运行汇总', points: ['检查、审查、案件与培训数据待归集', '整改闭环率与剩余风险水平待复核'] }
    ]
  },
  {
    id: 'RPT-05',
    code: 'CMP-RPT-2025-ANNUAL',
    period: '2025 年度',
    name: '2025 年度合规管理报告',
    type: 'ANNUAL',
    dept: '合规与法务部',
    status: 'ARCHIVED',
    summary: '2025 年度合规体系建设、风险评估、审查检查、培训宣贯与问责情况综合报告，已归档备查。',
    kpis: [
      { label: '年度合规培训覆盖率', value: '96%', trend: 'UP' },
      { label: '重大违规事件', value: '0 起', trend: 'FLAT' },
      { label: '义务映射覆盖率', value: '92%', trend: 'UP' }
    ],
    sections: [
      { title: '年度合规体系运行', points: ['合规组织与联络员体系覆盖主要业务部门', '制度立改废完成既定计划'] },
      { title: '年度风险与整改', points: ['高风险点均配置缓解措施与复核周期', '问题整改闭环率达到年度目标'] }
    ]
  },
  {
    id: 'RPT-06',
    code: 'CMP-RPT-SPEC-001',
    period: '2026 年 3 月',
    name: '个人信息保护合规专项报告',
    type: 'SPECIAL',
    dept: '信息技术部',
    status: 'PUBLISHED',
    summary: '围绕个人信息处理活动清单、采集授权、访问权限与日志审计形成专项评估结论与整改建议。',
    kpis: [
      { label: '梳理处理活动', value: '18 项', trend: 'FLAT' },
      { label: '待整改事项', value: '5 项', trend: 'DOWN' }
    ],
    sections: [
      { title: '专项评估结论', points: ['采集字段已完成最小必要梳理', '权限回收与日志审计为重点改进方向'] },
      { title: '整改建议', points: ['完善权限定期复核机制', '补全授权同意记录与审计留痕'] }
    ]
  },
  {
    id: 'RPT-07',
    code: 'CMP-RPT-SPEC-002',
    period: '2026 年 4 月',
    name: '采购与招投标合规专项报告',
    type: 'SPECIAL',
    dept: '采购中心',
    status: 'REVIEWING',
    summary: '汇总本年度招投标文件、资格审查与报价异常比对情况，形成专项报告提交合规委员会审核。',
    kpis: [
      { label: '抽查招投标项目', value: '24 个', trend: 'FLAT' },
      { label: '发现程序瑕疵', value: '2 项', trend: 'DOWN' }
    ],
    sections: [
      { title: '专项评估结论', points: ['招投标程序总体规范，个别环节留痕不全', '围标串标线索识别机制运行正常'] }
    ]
  },
  {
    id: 'RPT-08',
    code: 'CMP-RPT-2026-ANNUAL',
    period: '2026 年度',
    name: '2026 年度合规管理报告（计划编制）',
    type: 'ANNUAL',
    dept: '合规与法务部',
    status: 'DRAFT',
    summary: '年度合规管理报告框架已建立，待年度末归集义务覆盖、风险状态、变更闭环、审查结论与培训完成率等数据。',
    kpis: [{ label: '年度管理评审输入', value: '待归集', trend: 'FLAT' }],
    sections: [
      {
        title: '报告框架',
        points: [
          '合规组织与职责运行情况',
          '风险评估与剩余风险水平',
          '检查、案件与问责处理情况',
          '培训宣贯与文化建设情况'
        ]
      }
    ]
  }
];

// ---------------- 状态与复位 ----------------

export const complianceOpsState = reactive({
  checks: [] as ComplianceCheck[],
  cases: [] as ComplianceCase[],
  penalties: [] as CompliancePenalty[],
  whistles: [] as Whistle[],
  manuals: [] as ComplianceManual[],
  trainings: [] as ComplianceTraining[],
  assesses: [] as ComplianceAssess[],
  reports: [] as ComplianceReport[]
});

export function resetComplianceOpsDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  complianceOpsState.checks = clone(seedChecks());
  complianceOpsState.cases = clone(seedCases());
  complianceOpsState.penalties = clone(seedPenalties());
  complianceOpsState.whistles = clone(seedWhistles());
  complianceOpsState.manuals = clone(seedManuals());
  complianceOpsState.trainings = clone(seedTrainings());
  complianceOpsState.assesses = clone(seedAssess());
  complianceOpsState.reports = clone(seedReports());
}

resetComplianceOpsDemo();

// ---------------- 合规检查 ----------------

export function checkPage(query: CheckQuery): PageData<ComplianceCheck> {
  const text = kw(query.keyword);
  const scope = complianceOpsState.checks.filter(c => {
    if (query.method && c.method !== query.method) return false;
    if (query.status && c.status !== query.status) return false;
    if (text) {
      const hit = [c.code, c.title, c.targetUnit, c.inspector, c.scope].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function checkDetail(id: string): ComplianceCheck {
  const c = complianceOpsState.checks.find(x => x.id === id || x.code === id);
  if (!c) throw new Error('AUD-CMP-404 合规检查记录不存在');
  return { ...c, findings: [...c.findings] };
}

export interface CheckCreateCmd {
  title: string;
  method: CheckMethod;
  targetUnit: string;
  inspector: string;
  planEndDate: string;
  scope: string;
}

export function checkCreate(cmd: CheckCreateCmd): string {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-CMP-400 检查事项名称不能为空');
  if (!cmd.method) throw new Error('AUD-CMP-400 请选择检查方式');
  if (!cmd.targetUnit.trim()) throw new Error('AUD-CMP-400 被检查单位不能为空');
  const id = uid('CHK');
  const seqNo = String(complianceOpsState.checks.length + 1).padStart(3, '0');
  complianceOpsState.checks.unshift({
    id,
    code: `CMP-CHK-${seqNo}`,
    title,
    method: cmd.method,
    targetUnit: cmd.targetUnit.trim(),
    inspector: cmd.inspector.trim() || '未指派',
    startDate: today,
    planEndDate: cmd.planEndDate || today,
    progress: 0,
    issueCount: 0,
    status: 'PLANNED',
    scope: cmd.scope.trim(),
    findings: []
  });
  return id;
}

export function checkAddFinding(
  id: string,
  cmd: { title: string; level: FindingLevel; source: 'LEAD' | 'CASE'; refCode: string; note: string }
): void {
  const c = complianceOpsState.checks.find(x => x.id === id || x.code === id);
  if (!c) throw new Error('AUD-CMP-404 合规检查记录不存在');
  if (c.status === 'DONE') throw new Error('AUD-CMP-409 已办结检查不可再录入问题');
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-CMP-400 问题描述不能为空');
  c.findings.push({
    id: uid('FND'),
    code: `CMP-FND-${String(c.findings.length + 1).padStart(3, '0')}`,
    title,
    level: cmd.level || 'GENERAL',
    source: cmd.source,
    refCode: cmd.refCode.trim(),
    note: cmd.note.trim()
  });
  c.issueCount = c.findings.length;
  if (c.status === 'PLANNED') c.status = 'ONGOING';
}

export function checkClose(id: string): void {
  const c = complianceOpsState.checks.find(x => x.id === id || x.code === id);
  if (!c) throw new Error('AUD-CMP-404 合规检查记录不存在');
  if (c.status === 'DONE') throw new Error('AUD-CMP-409 检查已办结');
  c.status = 'DONE';
  c.progress = 100;
}

// ---------------- 违规案件 ----------------

export function casePage(query: CaseQuery): PageData<ComplianceCase> {
  const text = kw(query.keyword);
  const scope = complianceOpsState.cases.filter(c => {
    if (query.source && c.source !== query.source) return false;
    if (query.stage && c.stage !== query.stage) return false;
    if (text) {
      const hit = [c.code, c.targetUnit, c.dept, c.violationType, c.handler, c.summary].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function caseDetail(id: string): ComplianceCase {
  const c = complianceOpsState.cases.find(x => x.id === id || x.code === id);
  if (!c) throw new Error('AUD-CMP-404 违规案件不存在');
  return { ...c, timeline: [...c.timeline] };
}

export interface CaseCreateCmd {
  source: CaseSource;
  targetUnit: string;
  dept: string;
  violationType: string;
  amount: number;
  summary: string;
  linkedCheckCode?: string | null;
}

export function caseCreate(cmd: CaseCreateCmd): string {
  const targetUnit = (cmd.targetUnit || '').trim();
  if (!targetUnit) throw new Error('AUD-CMP-400 涉案单位 / 部门不能为空');
  if (!cmd.violationType.trim()) throw new Error('AUD-CMP-400 违规类型不能为空');
  const id = uid('CASE');
  const seqNo = String(complianceOpsState.cases.length + 1).padStart(3, '0');
  complianceOpsState.cases.unshift({
    id,
    code: `CMP-CASE-${seqNo}`,
    source: cmd.source || 'CHECK',
    targetUnit,
    dept: cmd.dept.trim() || '未指派部门',
    violationType: cmd.violationType.trim(),
    amount: Number(cmd.amount) || 0,
    fileDate: today,
    stage: 'FILED',
    handler: '未指派',
    summary: cmd.summary.trim(),
    linkedCheckCode: cmd.linkedCheckCode || null,
    timeline: [{ stage: 'FILED', action: '立案登记', by: '合规办公室', at: now(), note: '案件立案登记。' }]
  });
  return id;
}

const CASE_FLOW: Record<CaseStage, CaseStage[]> = {
  FILED: ['INVESTIGATING'],
  INVESTIGATING: ['TRIAL'],
  TRIAL: ['CLOSED', 'TRANSFERRED'],
  CLOSED: [],
  TRANSFERRED: []
};

export function caseAdvance(id: string, note: string): void {
  const c = complianceOpsState.cases.find(x => x.id === id || x.code === id);
  if (!c) throw new Error('AUD-CMP-404 违规案件不存在');
  const next = CASE_FLOW[c.stage][0];
  if (!next) throw new Error('AUD-CMP-409 案件已处于终态，不可再流转');
  c.stage = next;
  c.timeline.push({
    stage: next,
    action: '阶段流转',
    by: c.handler,
    at: now(),
    note: note.trim() || '按审理流程流转。'
  });
}

export function caseClose(id: string, note: string): void {
  const c = complianceOpsState.cases.find(x => x.id === id || x.code === id);
  if (!c) throw new Error('AUD-CMP-404 违规案件不存在');
  if (!['TRIAL', 'INVESTIGATING'].includes(c.stage)) throw new Error('AUD-CMP-409 当前阶段不能直接结案');
  c.stage = 'CLOSED';
  c.timeline.push({
    stage: 'CLOSED',
    action: '结案归档',
    by: c.handler,
    at: now(),
    note: note.trim() || '案件结案归档。'
  });
}

export function caseTransfer(id: string, note: string): void {
  const c = complianceOpsState.cases.find(x => x.id === id || x.code === id);
  if (!c) throw new Error('AUD-CMP-404 违规案件不存在');
  if (!['TRIAL', 'INVESTIGATING'].includes(c.stage)) throw new Error('AUD-CMP-409 当前阶段不能移送');
  c.stage = 'TRANSFERRED';
  c.timeline.push({
    stage: 'TRANSFERRED',
    action: '移送司法机关',
    by: c.handler,
    at: now(),
    note: note.trim() || '材料移送司法机关处理。'
  });
}

// ---------------- 处罚与问责台账 ----------------

export function penaltyPage(query: PenaltyQuery): PageData<CompliancePenalty> {
  const text = kw(query.keyword);
  const scope = complianceOpsState.penalties.filter(p => {
    if (query.penaltyType && p.penaltyType !== query.penaltyType) return false;
    if (query.execStatus && p.execStatus !== query.execStatus) return false;
    if (text) {
      const hit = [p.code, p.caseCode, p.targetName, p.basis, p.handler].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function penaltyDetail(id: string): CompliancePenalty {
  const p = complianceOpsState.penalties.find(x => x.id === id || x.code === id);
  if (!p) throw new Error('AUD-CMP-404 处罚记录不存在');
  return { ...p };
}

export function penaltyStats(): { total: number; pending: number; executing: number; done: number; appealed: number } {
  const list = complianceOpsState.penalties;
  return {
    total: list.length,
    pending: list.filter(p => p.execStatus === 'PENDING').length,
    executing: list.filter(p => p.execStatus === 'EXECUTING').length,
    done: list.filter(p => p.execStatus === 'DONE').length,
    appealed: list.filter(p => p.execStatus === 'APPEALED').length
  };
}

export interface PenaltyCreateCmd {
  caseCode: string;
  targetName: string;
  penaltyType: PenaltyType;
  amount: number;
  term: string;
  basis: string;
  handler: string;
}

export function penaltyCreate(cmd: PenaltyCreateCmd): string {
  const targetName = (cmd.targetName || '').trim();
  if (!targetName) throw new Error('AUD-CMP-400 被处罚对象不能为空');
  if (!cmd.penaltyType) throw new Error('AUD-CMP-400 请选择处罚种类');
  if (!cmd.basis.trim()) throw new Error('AUD-CMP-400 处罚依据不能为空');
  const id = uid('PEN');
  const seqNo = String(complianceOpsState.penalties.length + 1).padStart(3, '0');
  complianceOpsState.penalties.unshift({
    id,
    code: `CMP-PEN-${seqNo}`,
    caseCode: cmd.caseCode.trim(),
    targetName,
    penaltyType: cmd.penaltyType,
    amount: Number(cmd.amount) || 0,
    term: cmd.term.trim(),
    decisionDate: today,
    execStatus: 'PENDING',
    basis: cmd.basis.trim(),
    handler: cmd.handler.trim() || '未指派'
  });
  return id;
}

export function penaltyExecute(id: string, execStatus: PenaltyExecStatus): void {
  const p = complianceOpsState.penalties.find(x => x.id === id || x.code === id);
  if (!p) throw new Error('AUD-CMP-404 处罚记录不存在');
  if (p.execStatus === 'DONE') throw new Error('AUD-CMP-409 处罚已执行完毕，不可再更新');
  if (!['PENDING', 'EXECUTING', 'DONE'].includes(execStatus)) throw new Error('AUD-CMP-400 执行状态取值非法');
  p.execStatus = execStatus;
}

export function penaltyAppeal(id: string): void {
  const p = complianceOpsState.penalties.find(x => x.id === id || x.code === id);
  if (!p) throw new Error('AUD-CMP-404 处罚记录不存在');
  if (p.execStatus === 'DONE') throw new Error('AUD-CMP-409 已执行完毕的处罚不可标记申诉');
  p.execStatus = 'APPEALED';
}

// ---------------- 举报（吹哨） ----------------

export function whistlePage(query: WhistleQuery): PageData<Whistle> {
  const text = kw(query.keyword);
  const scope = complianceOpsState.whistles.filter(w => {
    if (query.channel && w.channel !== query.channel) return false;
    if (query.status && w.status !== query.status) return false;
    if (text) {
      const hit = [w.code, w.targetObject, w.category, w.dept, w.matter].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function whistleDetail(id: string): Whistle {
  const w = complianceOpsState.whistles.find(x => x.id === id || x.code === id);
  if (!w) throw new Error('AUD-CMP-404 举报记录不存在');
  return { ...w };
}

export interface WhistleCreateCmd {
  channel: WhistleChannel;
  targetObject: string;
  category: string;
  matter: string;
  secrecy: WhistleSecrecy;
  reporter: string;
}

export function whistleCreate(cmd: WhistleCreateCmd): string {
  const targetObject = (cmd.targetObject || '').trim();
  if (!targetObject) throw new Error('AUD-CMP-400 举报对象不能为空');
  if (!cmd.matter.trim()) throw new Error('AUD-CMP-400 举报事项不能为空');
  const id = uid('WSL');
  const seqNo = String(complianceOpsState.whistles.length + 1).padStart(3, '0');
  complianceOpsState.whistles.unshift({
    id,
    code: `CMP-WSL-${seqNo}`,
    channel: cmd.channel || 'ONLINE',
    targetObject,
    category: cmd.category.trim() || '其他合规线索',
    acceptDate: today,
    secrecy: cmd.secrecy || 'CONFIDENTIAL',
    status: 'PENDING',
    dept: '合规与法务部',
    reporter: cmd.reporter.trim() || '匿名',
    matter: cmd.matter.trim(),
    linkedCaseCode: null
  });
  return id;
}

export function whistleAccept(id: string, dept: string): void {
  const w = complianceOpsState.whistles.find(x => x.id === id || x.code === id);
  if (!w) throw new Error('AUD-CMP-404 举报记录不存在');
  if (w.status !== 'PENDING') throw new Error('AUD-CMP-409 仅待受理举报可以受理');
  w.status = 'ACCEPTED';
  w.dept = dept.trim() || w.dept;
}

export function whistleReject(id: string, note: string): void {
  const w = complianceOpsState.whistles.find(x => x.id === id || x.code === id);
  if (!w) throw new Error('AUD-CMP-404 举报记录不存在');
  if (w.status !== 'PENDING') throw new Error('AUD-CMP-409 仅待受理举报可以不予受理');
  if (!note.trim()) throw new Error('AUD-CMP-400 不予受理须填写理由');
  w.status = 'REJECTED';
}

/** 转案：内存生成一条案件并回传案件编号，举报状态置为已转立案 */
export function whistleTransfer(id: string, summary: string): string {
  const w = complianceOpsState.whistles.find(x => x.id === id || x.code === id);
  if (!w) throw new Error('AUD-CMP-404 举报记录不存在');
  if (w.status === 'FILED' || w.status === 'REJECTED') throw new Error('AUD-CMP-409 该举报已处置，不可重复转案');
  const caseId = caseCreate({
    source: 'REPORT',
    targetUnit: w.targetObject,
    dept: w.dept,
    violationType: w.category,
    amount: 0,
    summary: summary.trim() || `由举报 ${w.code} 转案：${w.matter}`
  });
  const created = complianceOpsState.cases.find(x => x.id === caseId);
  w.status = 'FILED';
  w.linkedCaseCode = created?.code || null;
  return created?.code || caseId;
}

// ---------------- 合规手册与制度库 ----------------

export function manualPage(query: ManualQuery): PageData<ComplianceManual> {
  const text = kw(query.keyword);
  const scope = complianceOpsState.manuals.filter(m => {
    if (query.level && m.level !== query.level) return false;
    if (query.status && m.status !== query.status) return false;
    if (text) {
      const hit = [m.code, m.name, m.ownerDept, m.scope, m.version].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function manualDetail(id: string): ComplianceManual {
  const m = complianceOpsState.manuals.find(x => x.id === id || x.code === id);
  if (!m) throw new Error('AUD-CMP-404 制度文件不存在');
  return { ...m, chapters: m.chapters.map(c => ({ ...c, items: [...c.items] })) };
}

export interface ManualCreateCmd {
  name: string;
  level: ManualLevel;
  ownerDept: string;
  scope: string;
  chapters: ManualChapter[];
}

export function manualCreate(cmd: ManualCreateCmd): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-CMP-400 制度名称不能为空');
  if (!cmd.ownerDept.trim()) throw new Error('AUD-CMP-400 归口部门不能为空');
  const id = uid('MAN');
  const seqNo = String(complianceOpsState.manuals.length + 1).padStart(3, '0');
  complianceOpsState.manuals.unshift({
    id,
    code: `CMP-MAN-${seqNo}`,
    name,
    level: cmd.level || 'MEASURE',
    ownerDept: cmd.ownerDept.trim(),
    version: 'V1.0',
    publishDate: today,
    status: 'EFFECTIVE',
    scope: cmd.scope.trim(),
    chapters: cmd.chapters.length ? cmd.chapters : [{ title: '第一章 总则', items: ['制度待补充章节内容'] }]
  });
  return id;
}

export function manualRevise(id: string): void {
  const m = complianceOpsState.manuals.find(x => x.id === id || x.code === id);
  if (!m) throw new Error('AUD-CMP-404 制度文件不存在');
  if (m.status === 'REPEALED') throw new Error('AUD-CMP-409 已废止制度不可发起修订');
  m.status = 'REVISING';
  const match = m.version.match(/V(\d+)/);
  const ver = Number(match ? match[1] : '1');
  m.version = `V${ver + 1}.0`;
}

export function manualAbolish(id: string): void {
  const m = complianceOpsState.manuals.find(x => x.id === id || x.code === id);
  if (!m) throw new Error('AUD-CMP-404 制度文件不存在');
  if (m.status === 'REPEALED') throw new Error('AUD-CMP-409 制度已废止');
  m.status = 'REPEALED';
}

// ---------------- 合规培训与宣贯 ----------------

export function trainingPage(query: TrainingQuery): PageData<ComplianceTraining> {
  const text = kw(query.keyword);
  const scope = complianceOpsState.trainings.filter(t => {
    if (query.type && t.type !== query.type) return false;
    if (query.status && t.status !== query.status) return false;
    if (text) {
      const hit = [t.code, t.title, t.hostDept].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function trainingDetail(id: string): ComplianceTraining {
  const t = complianceOpsState.trainings.find(x => x.id === id || x.code === id);
  if (!t) throw new Error('AUD-CMP-404 培训记录不存在');
  return { ...t, attendees: [...t.attendees] };
}

export interface TrainingCreateCmd {
  title: string;
  type: TrainingType;
  planDate: string;
  hostDept: string;
  expectedCount: number;
}

export function trainingCreate(cmd: TrainingCreateCmd): string {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-CMP-400 培训主题不能为空');
  if (!cmd.hostDept.trim()) throw new Error('AUD-CMP-400 主办部门不能为空');
  const id = uid('TRN');
  const seqNo = String(complianceOpsState.trainings.length + 1).padStart(3, '0');
  complianceOpsState.trainings.unshift({
    id,
    code: `CMP-TRN-${seqNo}`,
    title,
    type: cmd.type || 'SPECIAL',
    planDate: cmd.planDate || today,
    hostDept: cmd.hostDept.trim(),
    expectedCount: Number(cmd.expectedCount) || 0,
    attendedCount: 0,
    status: 'PREPARING',
    attendees: []
  });
  return id;
}

export function trainingEnd(id: string): void {
  const t = complianceOpsState.trainings.find(x => x.id === id || x.code === id);
  if (!t) throw new Error('AUD-CMP-404 培训记录不存在');
  if (['ENDED', 'ARCHIVED'].includes(t.status)) throw new Error('AUD-CMP-409 培训已结束，不可重复结束');
  t.status = 'ENDED';
  t.attendedCount = t.attendees.filter(a => a.status === 'ATTENDED').length;
}

// ---------------- 合规风险评估 ----------------

export function assessPage(query: AssessQuery): PageData<ComplianceAssess> {
  const text = kw(query.keyword);
  const scope = complianceOpsState.assesses.filter(a => {
    if (query.status && a.status !== query.status) return false;
    if (query.level && a.level !== query.level) return false;
    if (query.year && !String(a.year).includes(query.year)) return false;
    if (text) {
      const hit = [a.code, a.unit, a.riskDomain, a.ownerName].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function assessDetail(id: string): ComplianceAssess {
  const a = complianceOpsState.assesses.find(x => x.id === id || x.code === id);
  if (!a) throw new Error('AUD-CMP-404 评估记录不存在');
  return { ...a };
}

export interface AssessCreateCmd {
  unit: string;
  year: number;
  riskDomain: string;
  controls: string;
  ownerName: string;
}

export function assessCreate(cmd: AssessCreateCmd): string {
  const unit = (cmd.unit || '').trim();
  if (!unit) throw new Error('AUD-CMP-400 评估单元 / 机构不能为空');
  if (!cmd.riskDomain.trim()) throw new Error('AUD-CMP-400 一级合规风险域不能为空');
  const id = uid('ASM');
  const seqNo = String(complianceOpsState.assesses.length + 1).padStart(3, '0');
  complianceOpsState.assesses.unshift({
    id,
    code: `CMP-ASM-${seqNo}`,
    unit,
    year: Number(cmd.year) || dayjs().year(),
    riskDomain: cmd.riskDomain.trim(),
    likelihood: 1,
    impact: 1,
    level: 'LOW',
    controls: cmd.controls.trim(),
    residualLevel: 'LOW',
    status: 'ASSESSING',
    ownerName: cmd.ownerName.trim() || '未指派',
    conclusion: ''
  });
  return id;
}

export function assessSaveScore(
  id: string,
  cmd: { likelihood: number; impact: number; residualLevel: AssessLevel; conclusion: string }
): void {
  const a = complianceOpsState.assesses.find(x => x.id === id || x.code === id);
  if (!a) throw new Error('AUD-CMP-404 评估记录不存在');
  if (a.status === 'DONE') throw new Error('AUD-CMP-409 已完成评估不可再录入评分');
  const l = Math.min(5, Math.max(1, Number(cmd.likelihood) || 1));
  const i = Math.min(5, Math.max(1, Number(cmd.impact) || 1));
  a.likelihood = l;
  a.impact = i;
  a.level = assessLevel(l * i);
  a.residualLevel = cmd.residualLevel || a.residualLevel;
  a.conclusion = cmd.conclusion.trim();
  if (a.status === 'PENDING') a.status = 'ASSESSING';
}

export function assessReview(id: string): void {
  const a = complianceOpsState.assesses.find(x => x.id === id || x.code === id);
  if (!a) throw new Error('AUD-CMP-404 评估记录不存在');
  if (a.status === 'DONE') throw new Error('AUD-CMP-409 评估已完成');
  if (a.likelihood <= 1 && a.impact <= 1) throw new Error('AUD-CMP-409 请先录入可能性与影响评分');
  a.status = 'REVIEWED';
}

export function assessComplete(id: string): void {
  const a = complianceOpsState.assesses.find(x => x.id === id || x.code === id);
  if (!a) throw new Error('AUD-CMP-404 评估记录不存在');
  if (a.status !== 'REVIEWED') throw new Error('AUD-CMP-409 复核通过后方可完成评估');
  a.status = 'DONE';
}

// ---------------- 合规报告 ----------------

export function reportPage(query: ReportQuery): PageData<ComplianceReport> {
  const text = kw(query.keyword);
  const scope = complianceOpsState.reports.filter(r => {
    if (query.type && r.type !== query.type) return false;
    if (query.status && r.status !== query.status) return false;
    if (text) {
      const hit = [r.code, r.name, r.period, r.dept].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function reportDetail(id: string): ComplianceReport {
  const r = complianceOpsState.reports.find(x => x.id === id || x.code === id);
  if (!r) throw new Error('AUD-CMP-404 合规报告不存在');
  return { ...r, kpis: [...r.kpis], sections: r.sections.map(s => ({ ...s, points: [...s.points] })) };
}

export interface ReportCreateCmd {
  name: string;
  type: ReportType;
  period: string;
  dept: string;
  summary: string;
}

export function reportGenerate(cmd: ReportCreateCmd): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-CMP-400 报告名称不能为空');
  if (!cmd.period.trim()) throw new Error('AUD-CMP-400 报告期不能为空');
  const id = uid('RPT');
  const seqNo = String(complianceOpsState.reports.length + 1).padStart(3, '0');
  complianceOpsState.reports.unshift({
    id,
    code: `CMP-RPT-${dayjs().year()}-${seqNo}`,
    period: cmd.period.trim(),
    name,
    type: cmd.type || 'MONTHLY',
    dept: cmd.dept.trim() || '合规与法务部',
    status: 'DRAFT',
    summary: cmd.summary.trim(),
    kpis: [{ label: '合规态势', value: '待汇总', trend: 'FLAT' }],
    sections: [{ title: '报告要点', points: ['报告要点待编制与归集'] }]
  });
  return id;
}

export function reportSubmitReview(id: string): void {
  const r = complianceOpsState.reports.find(x => x.id === id || x.code === id);
  if (!r) throw new Error('AUD-CMP-404 合规报告不存在');
  if (r.status !== 'DRAFT') throw new Error('AUD-CMP-409 仅草稿报告可提交审核');
  r.status = 'REVIEWING';
}

export function reportPublish(id: string): void {
  const r = complianceOpsState.reports.find(x => x.id === id || x.code === id);
  if (!r) throw new Error('AUD-CMP-404 合规报告不存在');
  if (r.status !== 'REVIEWING') throw new Error('AUD-CMP-409 审核通过后方可发布');
  r.status = 'PUBLISHED';
}

export function reportArchive(id: string): void {
  const r = complianceOpsState.reports.find(x => x.id === id || x.code === id);
  if (!r) throw new Error('AUD-CMP-404 合规报告不存在');
  if (r.status !== 'PUBLISHED') throw new Error('AUD-CMP-409 已发布报告方可归档');
  r.status = 'ARCHIVED';
}
