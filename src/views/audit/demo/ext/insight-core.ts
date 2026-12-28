/**
 * 20261225-chenweihua：W09 领导洞察演示内存库（reactive，模块级单例）。
 * 覆盖：领导驾驶舱 KPI / 趋势 / 分布、审计委员会报告与议题决议、多维统计、单位/干部/供应商画像、
 * 要情专报、分发订阅与阅读回执、自助看板 BI。演示态新增 / 编辑 / 表决 / 签发 / 催阅 / 卡片编排
 * 实时改写本内存库，resetInsightCoreDemo() 复位；返回形状与后台接口一致。
 */
import { reactive } from 'vue';
import type { PageData } from '../../types';

// ---------------- 类型定义 ----------------

export interface NameValue {
  code: string;
  label: string;
  value: number;
}

export interface InsightKpi {
  yearPlanCompleteRate: number;
  findingCount: number;
  rectifyRate: number;
  recoveredAmount: number;
  majorRiskCount: number;
  auditCount: number;
  overdueCount: number;
}

export interface TrendPoint {
  period: string;
  findings: number;
  rectified: number;
  recovered: number;
  audits: number;
}

/** 报告章节内可插入的数据块：指标 / 图表 / 表格 / 文本摘要，插入时对洞察总览数据做快照 */
export type CommitteeBlockKind = 'METRIC' | 'CHART' | 'TABLE' | 'TEXT';

export interface CommitteeBlock {
  id: string;
  kind: CommitteeBlockKind;
  title: string;
  source: string;
  /** METRIC：展示值与单位 */
  value?: string;
  unit?: string;
  /** CHART：图表类型与数据点 */
  chartType?: BiChartType | 'LINE' | 'HBAR' | 'BAR' | 'PIE';
  chartData?: NameValue[];
  /** TABLE：表头与行（单元格均为字符串，便于 Word / Markdown / 预览同源渲染） */
  columns?: string[];
  rows?: string[][];
  /** 可编辑备注 */
  note?: string;
}

export interface CommitteeChapter {
  id: string;
  no: string;
  title: string;
  content: string;
  /** 兼容旧字段：数据块纯文本摘要，保存时由 blocks 同步生成 */
  dataBlock: string | null;
  blocks: CommitteeBlock[];
  updatedAt: string | null;
  updatedBy: string | null;
}

export type TopicStatus = 'VOTING' | 'PASSED' | 'REJECTED' | 'POSTPONED';

export type VoteChoice = 'FOR' | 'AGAINST' | 'ABSTAIN';

export interface CommitteeMember {
  id: string;
  name: string;
  role: string;
}

export interface TopicBallot {
  memberId: string;
  memberName: string;
  choice: VoteChoice;
  time: string;
}

export type TopicLogAction = 'CREATE' | 'VOTE' | 'PASS' | 'REJECT' | 'POSTPONE' | 'RESUME' | 'UPDATE';

export interface TopicLog {
  id: string;
  time: string;
  operator: string;
  action: TopicLogAction;
  detail: string;
}

export interface CommitteeTopic {
  id: string;
  title: string;
  /** 议题类型：审计报告 / 整改方案 / 立项 / 预算 / 制度等 */
  type: string;
  proposer: string;
  dept: string;
  date: string;
  status: TopicStatus;
  summary: string;
  /** 表决要求，如“全体委员过半数同意”“三分之二以上同意” */
  voteRule: string;
  shouldAttend: number;
  attendees: number;
  votesFor: number;
  votesAgainst: number;
  votesAbstain: number;
  ballots: TopicBallot[];
  logs: TopicLog[];
  resolution: string;
  postponeReason: string;
  decidedAt: string | null;
  operator: string | null;
}

export interface CommitteeReportMeta {
  title: string;
  period: string;
  meetingName: string;
  reportDate: string;
  issuer: string;
  status: 'DRAFT' | 'SAVED';
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface CommitteeExportLog {
  id: string;
  time: string;
  operator: string;
  format: string;
  filename: string;
  scope: string;
}

export interface CommitteeBlockOption {
  id: string;
  group: 'METRIC' | 'CHART' | 'TABLE';
  label: string;
  hint: string;
}

export interface StatRow {
  dimension: string;
  groupKey: string;
  label: string;
  problemCount: number;
  amount: number;
  rectifyRate: number;
  yoy: number;
  mom: number;
}

export interface ProfileScore {
  compliance: number;
  internalControl: number;
  risk: number;
  rectify: number;
  quality: number;
}

export interface ProfileIssue {
  code: string;
  title: string;
  date: string;
  level: string;
}

export type ProfileKind = 'UNIT' | 'CADRE' | 'SUPPLIER';

export interface UnitProfile {
  id: string;
  kind: ProfileKind;
  name: string;
  code: string;
  org: string;
  post: string;
  score: ProfileScore;
  issueCount: number;
  riskTags: string[];
  recent: ProfileIssue[];
}

export type BriefingStatus = 'DRAFT' | 'PENDING_SIGN' | 'SIGNED' | 'IMPLEMENTING' | 'CLOSED';

export interface BriefingRemark {
  id: string;
  leader: string;
  content: string;
  date: string;
  status: 'REGISTERED' | 'IMPL' | 'CLOSED';
}

export interface BriefingLog {
  id: string;
  time: string;
  operator: string;
  action: 'CREATE' | 'SIGN' | 'REMARK' | 'CLOSE';
  detail: string;
}

export interface Briefing {
  id: string;
  serial: string;
  title: string;
  status: BriefingStatus;
  dept: string;
  author: string;
  createdAt: string;
  signedAt: string | null;
  body: string;
  remarks: BriefingRemark[];
  logs: BriefingLog[];
  progress: number;
}

export type SubFreq = 'WEEKLY' | 'MONTHLY' | 'QUARTERLY';

export interface SubRemindLog {
  id: string;
  time: string;
  operator: string;
}

export interface Subscription {
  id: string;
  subscriber: string;
  role: string;
  freq: SubFreq;
  contentTypes: string[];
  enabled: boolean;
  total: number;
  read: number;
  lastReadAt: string | null;
  lastRemindAt: string | null;
  remindCount: number;
  remindLogs: SubRemindLog[];
}

export type BiChartType = 'BAR' | 'LINE' | 'PIE' | 'METRIC' | 'HBAR';

export interface BiCard {
  id: string;
  title: string;
  chartType: BiChartType;
  source: string;
  dataset: NameValue[];
}

export interface BiTemplate {
  id: string;
  name: string;
  chartType: BiChartType;
  desc: string;
}

export interface BriefingCmd {
  title: string;
  dept: string;
  author: string;
  body: string;
}

export interface SubCmd {
  subscriber: string;
  role: string;
  freq: SubFreq;
  contentTypes: string[];
  enabled: boolean;
}

// ---------------- 枚举映射（页面直接复用，避免英文枚举直出） ----------------

export const BRIEFING_STATUS_MAP: Record<BriefingStatus, string> = {
  DRAFT: '草稿',
  PENDING_SIGN: '待签发',
  SIGNED: '已签发',
  IMPLEMENTING: '批示落实中',
  CLOSED: '已办结'
};

export const SUB_FREQ_MAP: Record<SubFreq, string> = {
  WEEKLY: '每周',
  MONTHLY: '每月',
  QUARTERLY: '每季'
};

export const BI_CHART_MAP: Record<BiChartType, string> = {
  BAR: '柱状图',
  HBAR: '条形图',
  LINE: '折线图',
  PIE: '饼图',
  METRIC: '指标卡'
};

// ---------------- 内存状态 ----------------

const state = reactive({
  reportMeta: null as CommitteeReportMeta | null,
  members: [] as CommitteeMember[],
  chapters: [] as CommitteeChapter[],
  topics: [] as CommitteeTopic[],
  exportLogs: [] as CommitteeExportLog[],
  statRows: [] as StatRow[],
  profiles: [] as UnitProfile[],
  briefings: [] as Briefing[],
  subs: [] as Subscription[],
  biCards: [] as BiCard[],
  biTemplates: [] as BiTemplate[],
  biLastSavedAt: null as string | null
});

// ---------------- 时间工具（新增记录一律取真实当前时间，禁止写死日期） ----------------

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function todayDate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function nowDateTime(): string {
  const d = new Date();
  return `${todayDate()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function nextSeq(list: Array<{ id: string }>, prefix: string): number {
  let max = 0;
  list.forEach(item => {
    const m = item.id.match(new RegExp(`^${prefix}-(\\d+)$`));
    if (m) max = Math.max(max, Number(m[1]));
  });
  return max + 1;
}

// ---------------- 播种 / 复位 ----------------

function seedChapters(): CommitteeChapter[] {
  const base = [
    {
      id: 'CH-01',
      no: '一',
      title: '年度审计工作开展情况',
      content:
        '2026 年度内部审计围绕公司战略目标与年度审计计划，完成财务收支、采购招投标、工程投资、内部控制与信息系统等专项审计项目 23 个，覆盖总部本部及 9 家区域分公司、3 家专业中心。审计项目平均周期较上年压缩 12%，底稿复核与报告质量评审通过率保持在较高水平。',
      dataBlock: '年度计划完成率 86.5% · 已完成项目 23 / 计划 26'
    },
    {
      id: 'CH-02',
      no: '二',
      title: '审计发现问题与整改落实',
      content:
        '本年度累计发现各类问题 142 项，其中重大风险 9 项、重要问题 38 项。问题整改闭环率 78.9%，追回及挽回损失合计 3268.4 万元。未闭环事项主要集中在采购制度执行、工程变更签证与内控流程落地等领域，已纳入下一年度跟踪审计范围。',
      dataBlock: '发现问题 142 项 · 整改率 78.9% · 追回金额 3268.4 万元'
    },
    {
      id: 'CH-03',
      no: '三',
      title: '重点领域风险提示',
      content:
        '结合风险地图与年度审计发现，提示重点关注供应链集中度偏高、海外业务合规边界、信息系统权限职责分离、合同履约跟踪滞后等四类风险。建议相关业务部门完善制度细则、强化过程留痕，审计部门将在后续专项审计中持续跟踪。',
      dataBlock: '重大风险 9 项 · 重点领域 4 类'
    },
    {
      id: 'CH-04',
      no: '四',
      title: '下一年度审计工作安排',
      content:
        '下一年度拟安排审计项目 28 个，聚焦重大投资项目后评价、采购与供应链专项、境外业务合规与数字化审计能力建设。计划推进审计数据归集与风险预警模型落地，扩大非现场审计覆盖面，提升监督的及时性与前瞻性。',
      dataBlock: '计划项目 28 个 · 新增专项 5 个'
    }
  ];
  return base.map(c => ({ ...c, blocks: [] as CommitteeBlock[], updatedAt: '2026-12-18 17:30', updatedBy: '陈志远' }));
}

function seedMembers(): CommitteeMember[] {
  return [
    { id: 'MB-01', name: '陈志远', role: '主任委员 · 审计与风控部' },
    { id: 'MB-02', name: '王建国', role: '副主任委员 · 监事会办公室' },
    { id: 'MB-03', name: '林淑华', role: '委员 · 采购中心' },
    { id: 'MB-04', name: '周建国', role: '委员 · 法务合规部' },
    { id: 'MB-05', name: '赵启铭', role: '委员 · 财务共享中心' },
    { id: 'MB-06', name: '黄雅琴', role: '委员 · 信息技术中心' },
    { id: 'MB-07', name: '王海涛', role: '委员 · 供应链中心' },
    { id: 'MB-08', name: '李慧敏', role: '委员 · 人力资源部' },
    { id: 'MB-09', name: '张伟', role: '委员 · 战略投资部' },
    { id: 'MB-10', name: '陈静', role: '委员 · 纪检监察室' },
    { id: 'MB-11', name: '吴国强', role: '委员 · 风险管理部' }
  ];
}

function seedReportMeta(): CommitteeReportMeta {
  return {
    title: '2026 年度审计委员会工作报告',
    period: '2026 年度（2026-01-01 至 2026-12-31）',
    meetingName: '审计委员会 2026 年第 4 次会议',
    reportDate: '2026-12-18',
    issuer: '审计委员会',
    status: 'SAVED',
    updatedAt: '2026-12-18 17:30',
    updatedBy: '陈志远'
  };
}

/** 按赞成 / 反对 / 弃权票数生成委员表决明细（演示播种数据，与票数保持一致） */
function seedBallots(opts: { forN: number; againstN: number; abstainN: number; time: string }): TopicBallot[] {
  const { forN, againstN, abstainN, time } = opts;
  const members = seedMembers();
  const choices: VoteChoice[] = [
    ...Array<VoteChoice>(forN).fill('FOR'),
    ...Array<VoteChoice>(againstN).fill('AGAINST'),
    ...Array<VoteChoice>(abstainN).fill('ABSTAIN')
  ];
  return choices.slice(0, members.length).map((choice, i) => ({
    memberId: members[i].id,
    memberName: members[i].name,
    choice,
    time
  }));
}

function seedTopics(): CommitteeTopic[] {
  const common = {
    shouldAttend: 11,
    attendees: 11,
    voteRule: '全体委员过半数同意',
    postponeReason: '',
    operator: '审计委员会办公室'
  };
  return [
    {
      ...common,
      id: 'TOP-01',
      title: '关于审议《2026 年度内部审计工作报告》的议案',
      type: '审计报告审议',
      proposer: '陈志远',
      dept: '审计与风控部',
      date: '2026-12-18',
      status: 'PASSED',
      summary: '报告全面回顾年度审计开展情况、问题整改与重点风险提示，经审议同意按程序提交董事会审议。',
      votesFor: 11,
      votesAgainst: 0,
      votesAbstain: 0,
      ballots: seedBallots({ forN: 11, againstN: 0, abstainN: 0, time: '2026-12-18 10:32' }),
      resolution: '表决通过，同意报告内容及下一年度审计安排。',
      decidedAt: '2026-12-18 10:35',
      logs: [
        {
          id: 'LOG-0101',
          time: '2026-12-18 09:05',
          operator: '陈志远',
          action: 'CREATE',
          detail: '议题提交审计委员会审议'
        },
        {
          id: 'LOG-0102',
          time: '2026-12-18 10:32',
          operator: '审计委员会办公室',
          action: 'VOTE',
          detail: '委员表决：赞成 11 票、反对 0 票、弃权 0 票'
        },
        {
          id: 'LOG-0103',
          time: '2026-12-18 10:35',
          operator: '王建国',
          action: 'PASS',
          detail: '表决通过，同意报告内容及下一年度审计安排。'
        }
      ]
    },
    {
      ...common,
      id: 'TOP-02',
      title: '关于采购与供应链专项审计发现问题整改方案的议案',
      type: '整改方案审议',
      proposer: '林淑华',
      dept: '采购中心',
      date: '2026-12-18',
      status: 'PASSED',
      summary: '针对供应商集中度、询价记录不完整等问题，采购中心提交整改方案，明确责任部门与时限节点。',
      votesFor: 10,
      votesAgainst: 1,
      votesAbstain: 0,
      ballots: seedBallots({ forN: 10, againstN: 1, abstainN: 0, time: '2026-12-18 11:02' }),
      resolution: '表决通过，整改方案报审计委员会备案并按节点跟踪闭环。',
      decidedAt: '2026-12-18 11:05',
      logs: [
        {
          id: 'LOG-0201',
          time: '2026-12-18 09:20',
          operator: '林淑华',
          action: 'CREATE',
          detail: '议题提交审计委员会审议'
        },
        {
          id: 'LOG-0202',
          time: '2026-12-18 11:02',
          operator: '审计委员会办公室',
          action: 'VOTE',
          detail: '委员表决：赞成 10 票、反对 1 票、弃权 0 票'
        },
        {
          id: 'LOG-0203',
          time: '2026-12-18 11:05',
          operator: '王建国',
          action: 'PASS',
          detail: '表决通过，整改方案报审计委员会备案并按节点跟踪闭环。'
        }
      ]
    },
    {
      ...common,
      id: 'TOP-03',
      title: '关于海外业务合规边界专项审计立项的议案',
      type: '审计立项',
      proposer: '周建国',
      dept: '法务合规部',
      date: '2026-12-18',
      status: 'VOTING',
      summary: '拟将海外业务合规边界纳入下一年度专项审计范围，重点核查当地法规遵从、合同条款与授权链条。',
      votesFor: 6,
      votesAgainst: 2,
      votesAbstain: 3,
      ballots: seedBallots({ forN: 6, againstN: 2, abstainN: 3, time: '2026-12-18 11:40' }),
      resolution: '',
      decidedAt: null,
      logs: [
        {
          id: 'LOG-0301',
          time: '2026-12-18 09:40',
          operator: '周建国',
          action: 'CREATE',
          detail: '议题提交审计委员会审议'
        },
        {
          id: 'LOG-0302',
          time: '2026-12-18 11:40',
          operator: '审计委员会办公室',
          action: 'VOTE',
          detail: '现场表决进行中：已登记赞成 6 票、反对 2 票、弃权 3 票，待主持人宣布结果'
        }
      ]
    },
    {
      ...common,
      id: 'TOP-04',
      title: '关于调整审计部门年度项目预算的议案',
      type: '预算调整',
      proposer: '赵启铭',
      dept: '财务共享中心',
      date: '2026-11-26',
      status: 'REJECTED',
      summary: '拟调增审计差旅费与外部专家咨询费用，经审议认为现有预算可保障项目开展，暂不调整。',
      votesFor: 3,
      votesAgainst: 8,
      votesAbstain: 0,
      ballots: seedBallots({ forN: 3, againstN: 8, abstainN: 0, time: '2026-11-26 15:10' }),
      resolution: '表决未通过，预算维持原额度，如需追加另行专题报批。',
      decidedAt: '2026-11-26 15:15',
      logs: [
        {
          id: 'LOG-0401',
          time: '2026-11-26 14:30',
          operator: '赵启铭',
          action: 'CREATE',
          detail: '议题提交审计委员会审议'
        },
        {
          id: 'LOG-0402',
          time: '2026-11-26 15:10',
          operator: '审计委员会办公室',
          action: 'VOTE',
          detail: '委员表决：赞成 3 票、反对 8 票、弃权 0 票'
        },
        {
          id: 'LOG-0403',
          time: '2026-11-26 15:15',
          operator: '王建国',
          action: 'REJECT',
          detail: '表决未通过，预算维持原额度，如需追加另行专题报批。'
        }
      ]
    }
  ];
}

function seedStatRows(): StatRow[] {
  const units = [
    ['U01', '总部本部'],
    ['U02', '华东区域分公司'],
    ['U03', '华南区域分公司'],
    ['U04', '华北区域分公司'],
    ['U05', '西南区域分公司'],
    ['U06', '供应链中心'],
    ['U07', '财务共享中心'],
    ['U08', '信息技术中心'],
    ['U09', '采购中心'],
    ['U10', '海外业务部']
  ];
  const types = ['财务收支', '采购招投标', '工程投资', '内控流程', '信息系统', '合同管理'];
  const rows: StatRow[] = [];
  units.forEach(([code, label], i) => {
    rows.push({
      dimension: 'UNIT',
      groupKey: code,
      label,
      problemCount: 12 + ((i * 7) % 18),
      amount: Math.round((260 + i * 96) * 10) / 10,
      rectifyRate: Math.round((62 + ((i * 13) % 36)) * 10) / 10,
      yoy: Math.round((-8 + ((i * 17) % 24)) * 10) / 10,
      mom: Math.round((-5 + ((i * 11) % 12)) * 10) / 10
    });
  });
  types.forEach((label, i) => {
    rows.push({
      dimension: 'TYPE',
      groupKey: `T0${i + 1}`,
      label,
      problemCount: 10 + ((i * 9) % 16),
      amount: Math.round((180 + i * 132) * 10) / 10,
      rectifyRate: Math.round((66 + ((i * 11) % 30)) * 10) / 10,
      yoy: Math.round((-6 + ((i * 19) % 20)) * 10) / 10,
      mom: Math.round((-4 + ((i * 7) % 10)) * 10) / 10
    });
  });
  const severities: Array<[string, string, number, number, number]> = [
    ['SEV-01', '重大风险', 9, 1268.5, 84.2],
    ['SEV-02', '重要问题', 38, 1126.8, 79.6],
    ['SEV-03', '一般问题', 95, 873.1, 76.3]
  ];
  severities.forEach(([code, label, count, amount, rate], i) => {
    rows.push({
      dimension: 'SEVERITY',
      groupKey: code,
      label,
      problemCount: count,
      amount,
      rectifyRate: rate,
      yoy: Math.round((-5 + ((i * 13) % 16)) * 10) / 10,
      mom: Math.round((-3 + ((i * 9) % 9)) * 10) / 10
    });
  });
  const years: Array<[string, string, number, number, number]> = [
    ['Y-2026', '2026 年度', 142, 3268.4, 78.9],
    ['Y-2025', '2025 年度', 158, 2986.2, 74.5]
  ];
  years.forEach(([code, label, count, amount, rate], i) => {
    rows.push({
      dimension: 'YEAR',
      groupKey: code,
      label,
      problemCount: count,
      amount,
      rectifyRate: rate,
      yoy: Math.round((-8 + i * 12) * 10) / 10,
      mom: Math.round((-2 + i * 5) * 10) / 10
    });
  });
  return rows;
}

function seedProfiles(): UnitProfile[] {
  return [
    {
      id: 'PF-U01',
      kind: 'UNIT',
      name: '华东区域分公司',
      code: 'ORG-EAST',
      org: '华东区域分公司',
      post: '区域经营班子',
      issueCount: 14,
      riskTags: ['采购制度执行', '工程变更签证'],
      score: { compliance: 82, internalControl: 76, risk: 71, rectify: 84, quality: 80 },
      recent: [
        { code: 'FD-2026-112', title: '部分采购询价记录不完整', date: '2026-11-14', level: '重要' },
        { code: 'FD-2026-098', title: '工程变更签证审批滞后', date: '2026-09-28', level: '一般' }
      ]
    },
    {
      id: 'PF-U02',
      kind: 'UNIT',
      name: '华南区域分公司',
      code: 'ORG-SOUTH',
      org: '华南区域分公司',
      post: '区域经营班子',
      issueCount: 11,
      riskTags: ['合同履约跟踪'],
      score: { compliance: 78, internalControl: 80, risk: 68, rectify: 79, quality: 82 },
      recent: [{ code: 'FD-2026-105', title: '部分合同履约节点未按期跟踪', date: '2026-10-30', level: '一般' }]
    },
    {
      id: 'PF-U03',
      kind: 'UNIT',
      name: '供应链中心',
      code: 'ORG-SCM',
      org: '供应链中心',
      post: '中心负责人',
      issueCount: 9,
      riskTags: ['供应商集中度'],
      score: { compliance: 74, internalControl: 72, risk: 65, rectify: 73, quality: 77 },
      recent: [{ code: 'FD-2026-087', title: '前五大供应商占比偏高', date: '2026-09-12', level: '重要' }]
    },
    {
      id: 'PF-C01',
      kind: 'CADRE',
      name: '陈志远',
      code: 'EMP-1001',
      org: '审计与风控部',
      post: '部门负责人',
      issueCount: 2,
      riskTags: ['任期内控履职'],
      score: { compliance: 88, internalControl: 85, risk: 80, rectify: 86, quality: 87 },
      recent: [{ code: 'ISS-2026-021', title: '分管领域整改事项跟踪到位', date: '2026-11-20', level: '一般' }]
    },
    {
      id: 'PF-C02',
      kind: 'CADRE',
      name: '林淑华',
      code: 'EMP-1002',
      org: '采购中心',
      post: '部门副职',
      issueCount: 3,
      riskTags: ['采购流程合规'],
      score: { compliance: 71, internalControl: 74, risk: 69, rectify: 72, quality: 75 },
      recent: [{ code: 'ISS-2026-018', title: '采购合同会签环节留痕不足', date: '2026-10-16', level: '一般' }]
    },
    {
      id: 'PF-C03',
      kind: 'CADRE',
      name: '周建国',
      code: 'EMP-1003',
      org: '法务合规部',
      post: '部门负责人',
      issueCount: 1,
      riskTags: ['合规边界把握'],
      score: { compliance: 90, internalControl: 83, risk: 78, rectify: 81, quality: 84 },
      recent: []
    },
    {
      id: 'PF-S01',
      kind: 'SUPPLIER',
      name: '粤海建材集团有限公司',
      code: 'SUP-2001',
      org: '供应链中心',
      post: '工程材料供应商',
      issueCount: 4,
      riskTags: ['交付质量波动', '资质证照'],
      score: { compliance: 76, internalControl: 70, risk: 72, rectify: 78, quality: 74 },
      recent: [{ code: 'FD-2026-076', title: '批次供货质量抽检不合格', date: '2026-08-22', level: '一般' }]
    },
    {
      id: 'PF-S02',
      kind: 'SUPPLIER',
      name: '恒信工程咨询有限公司',
      code: 'SUP-2002',
      org: '采购中心',
      post: '咨询服务供应商',
      issueCount: 2,
      riskTags: ['报价透明度'],
      score: { compliance: 81, internalControl: 78, risk: 74, rectify: 80, quality: 83 },
      recent: []
    },
    {
      id: 'PF-S03',
      kind: 'SUPPLIER',
      name: '宏图信息技术有限公司',
      code: 'SUP-2003',
      org: '信息技术中心',
      post: '信息化系统供应商',
      issueCount: 3,
      riskTags: ['交付验收', '数据保密'],
      score: { compliance: 73, internalControl: 75, risk: 70, rectify: 71, quality: 76 },
      recent: [{ code: 'FD-2026-069', title: '项目验收资料归档不及时', date: '2026-07-30', level: '一般' }]
    }
  ];
}

function seedBriefings(): Briefing[] {
  const list: Omit<Briefing, 'logs'>[] = [
    {
      id: 'BR-01',
      serial: 'YB-2026-018',
      title: '关于华东区域分公司采购专项审计发现问题的专报',
      status: 'IMPLEMENTING',
      dept: '审计与风控部',
      author: '陈志远',
      createdAt: '2026-12-12',
      signedAt: '2026-12-15',
      body: '本次专项审计发现华东区域分公司在采购询价、供应商比选与合同签订环节存在程序不够规范的问题，涉及采购项目 12 个、金额合计 4860 万元。相关问题已反馈采购中心与区域分公司，拟通过完善询价记录模板、强化比价留痕与事后抽查加以整改。',
      remarks: [
        {
          id: 'RM-01',
          leader: '分管副总经理',
          content: '请采购中心牵头整改，两个月内反馈闭环情况。',
          date: '2026-12-16',
          status: 'IMPL'
        }
      ],
      progress: 65
    },
    {
      id: 'BR-02',
      serial: 'YB-2026-017',
      title: '关于工程投资项目变更签证滞后问题的专报',
      status: 'SIGNED',
      dept: '审计与风控部',
      author: '林淑华',
      createdAt: '2026-12-08',
      signedAt: '2026-12-11',
      body: '抽查 9 个在建工程投资项目，发现 6 个项目存在变更签证审批滞后、现场签证与结算资料不一致的情况，涉及变更金额 1240 万元。建议工程管理部门建立签证节点台账，明确时限与责任分工。',
      remarks: [],
      progress: 30
    },
    {
      id: 'BR-03',
      serial: 'YB-2026-016',
      title: '关于信息系统权限职责分离检查情况的专报',
      status: 'PENDING_SIGN',
      dept: '信息技术中心',
      author: '赵启铭',
      createdAt: '2026-12-05',
      signedAt: null,
      body: '对核心业务系统的账号权限与职责分离情况进行了检查，发现部分岗位存在录入与复核权限未分离、离岗账号未及时回收等问题，涉及账号 27 个。拟在系统权限矩阵中补充职责分离规则并定期复核。',
      remarks: [],
      progress: 10
    },
    {
      id: 'BR-04',
      serial: 'YB-2026-015',
      title: '关于海外业务合规风险线索的专报',
      status: 'DRAFT',
      dept: '法务合规部',
      author: '周建国',
      createdAt: '2026-12-02',
      signedAt: null,
      body: '结合境外业务台账与合同条款梳理，提示关注当地法规遵从、授权链条完整性与境外代理费用边界等风险，拟在补充实地核查材料后形成正式专报。',
      remarks: [],
      progress: 0
    },
    {
      id: 'BR-05',
      serial: 'YB-2026-014',
      title: '关于财务共享中心费用报销合规性的专报',
      status: 'CLOSED',
      dept: '审计与风控部',
      author: '陈志远',
      createdAt: '2026-11-20',
      signedAt: '2026-11-24',
      body: '费用报销专项审计发现部分单据附件不全、标准执行偏差等问题，涉及报销单据 86 份。经整改，相关附件已补齐，报销标准执行口径已统一培训。',
      remarks: [
        {
          id: 'RM-02',
          leader: '总会计师',
          content: '整改到位后归档，后续纳入常态化抽查。',
          date: '2026-11-26',
          status: 'CLOSED'
        }
      ],
      progress: 100
    },
    {
      id: 'BR-06',
      serial: 'YB-2026-013',
      title: '关于合同履约跟踪滞后问题的专报',
      status: 'IMPLEMENTING',
      dept: '法务合规部',
      author: '周建国',
      createdAt: '2026-11-15',
      signedAt: '2026-11-19',
      body: '抽查在执行合同 120 份，发现 22 份合同履约节点未按期跟踪、验收与结算资料归档滞后。建议建立合同履约台账并设置节点提醒。',
      remarks: [
        {
          id: 'RM-03',
          leader: '分管副总经理',
          content: '请法务合规部会同业务部门完善合同台账。',
          date: '2026-11-20',
          status: 'REGISTERED'
        },
        { id: 'RM-04', leader: '总法律顾问', content: '按节点反馈整改进展。', date: '2026-12-01', status: 'IMPL' }
      ],
      progress: 52
    }
  ];
  return list.map((b): Briefing => ({
    ...b,
    logs: [
      { id: `${b.id}-LOG1`, time: b.createdAt, operator: b.author, action: 'CREATE', detail: '专报起草完成并提交' },
      ...(b.signedAt
        ? [{ id: `${b.id}-LOG2`, time: b.signedAt, operator: '分管领导', action: 'SIGN' as const, detail: '专报签发' }]
        : []),
      ...b.remarks.map((r, i) => ({
        id: `${b.id}-LOG-R${i + 1}`,
        time: r.date,
        operator: r.leader,
        action: 'REMARK' as const,
        detail: `登记批示：${r.content}`
      })),
      ...(b.status === 'CLOSED'
        ? [
            {
              id: `${b.id}-LOG3`,
              time: b.signedAt || b.createdAt,
              operator: '审计与风控部',
              action: 'CLOSE' as const,
              detail: '专报办结归档'
            }
          ]
        : [])
    ]
  }));
}

function seedSubs(): Subscription[] {
  const list: Omit<Subscription, 'lastRemindAt' | 'remindCount' | 'remindLogs'>[] = [
    {
      id: 'SUB-01',
      subscriber: '陈志远',
      role: '审计与风控部负责人',
      freq: 'WEEKLY',
      contentTypes: ['专报', '问题通报', '风险提示'],
      enabled: true,
      total: 24,
      read: 22,
      lastReadAt: '2026-12-24 09:12'
    },
    {
      id: 'SUB-02',
      subscriber: '林淑华',
      role: '采购中心部门副职',
      freq: 'MONTHLY',
      contentTypes: ['问题通报'],
      enabled: true,
      total: 12,
      read: 9,
      lastReadAt: '2026-12-18 16:40'
    },
    {
      id: 'SUB-03',
      subscriber: '周建国',
      role: '法务合规部负责人',
      freq: 'WEEKLY',
      contentTypes: ['专报', '风险提示'],
      enabled: true,
      total: 24,
      read: 24,
      lastReadAt: '2026-12-25 08:55'
    },
    {
      id: 'SUB-04',
      subscriber: '赵启铭',
      role: '财务共享中心负责人',
      freq: 'QUARTERLY',
      contentTypes: ['问题通报', '整改通知'],
      enabled: false,
      total: 6,
      read: 4,
      lastReadAt: '2026-11-30 14:20'
    },
    {
      id: 'SUB-05',
      subscriber: '王海涛',
      role: '供应链中心经办人',
      freq: 'MONTHLY',
      contentTypes: ['整改通知'],
      enabled: true,
      total: 12,
      read: 6,
      lastReadAt: '2026-12-05 11:08'
    },
    {
      id: 'SUB-06',
      subscriber: '黄雅琴',
      role: '信息技术中心经办人',
      freq: 'MONTHLY',
      contentTypes: ['风险提示', '问题通报'],
      enabled: true,
      total: 12,
      read: 11,
      lastReadAt: '2026-12-22 17:31'
    }
  ];
  return list.map(s => ({ ...s, lastRemindAt: null, remindCount: 0, remindLogs: [] }));
}

function seedBiTemplates(): BiTemplate[] {
  return [
    { id: 'TPL-01', name: '各单位问题数量分布', chartType: 'HBAR', desc: '按被审计单位统计问题数量，横向条形对比' },
    { id: 'TPL-02', name: '近 12 个月问题趋势', chartType: 'LINE', desc: '按月展示发现问题与整改完成趋势' },
    { id: 'TPL-03', name: '问题类型构成', chartType: 'PIE', desc: '按问题类型统计占比' },
    { id: 'TPL-04', name: '整改率指标卡', chartType: 'METRIC', desc: '总体整改率与超期未闭环指标' },
    { id: 'TPL-05', name: '追回金额对比', chartType: 'BAR', desc: '按单位展示追回及挽回金额' },
    { id: 'TPL-06', name: '严重程度分布', chartType: 'BAR', desc: '重大 / 重要 / 一般问题数量对比' }
  ];
}

function seedBiCards(): BiCard[] {
  return [
    {
      id: 'BI-01',
      title: '各单位问题数量分布',
      chartType: 'HBAR',
      source: '审计发现问题台账',
      dataset: [
        { code: 'U01', label: '总部本部', value: 18 },
        { code: 'U02', label: '华东区域分公司', value: 14 },
        { code: 'U03', label: '华南区域分公司', value: 11 },
        { code: 'U04', label: '华北区域分公司', value: 9 },
        { code: 'U06', label: '供应链中心', value: 9 },
        { code: 'U09', label: '采购中心', value: 8 }
      ]
    },
    {
      id: 'BI-02',
      title: '近 12 个月问题趋势',
      chartType: 'LINE',
      source: '审计发现问题台账',
      dataset: [
        { code: '01', label: '1月', value: 9 },
        { code: '02', label: '2月', value: 7 },
        { code: '03', label: '3月', value: 12 },
        { code: '04', label: '4月', value: 11 },
        { code: '05', label: '5月', value: 10 },
        { code: '06', label: '6月', value: 13 },
        { code: '07', label: '7月', value: 8 },
        { code: '08', label: '8月', value: 12 },
        { code: '09', label: '9月', value: 11 },
        { code: '10', label: '10月', value: 14 },
        { code: '11', label: '11月', value: 13 },
        { code: '12', label: '12月', value: 10 }
      ]
    },
    {
      id: 'BI-03',
      title: '问题类型构成',
      chartType: 'PIE',
      source: '问题分类字典',
      dataset: [
        { code: 'T01', label: '财务收支', value: 34 },
        { code: 'T02', label: '采购招投标', value: 31 },
        { code: 'T03', label: '工程投资', value: 26 },
        { code: 'T04', label: '内控流程', value: 28 },
        { code: 'T05', label: '信息系统', value: 23 },
        { code: 'T06', label: '合同管理', value: 30 }
      ]
    }
  ];
}

// BI 模板 id 单调序列（种子 TPL-01~06），reset 时复位
let biTemplateSeq = 6;

export function resetInsightCoreDemo(): void {
  state.reportMeta = seedReportMeta();
  state.members = seedMembers();
  state.chapters = seedChapters();
  state.topics = seedTopics();
  state.exportLogs = [];
  state.statRows = seedStatRows();
  state.profiles = seedProfiles();
  state.briefings = seedBriefings();
  state.subs = seedSubs();
  state.biCards = seedBiCards();
  state.biTemplates = seedBiTemplates();
  biTemplateSeq = 6;
  state.biLastSavedAt = null;
  // 章节默认数据块依赖 statRows / biCards / dashboard 数据，必须在上述播种完成后填充
  seedDefaultChapterBlocks();
}

resetInsightCoreDemo();

// ---------------- 通用工具 ----------------

function kw(v?: string | null): string {
  return (v || '').trim().toLowerCase();
}

function paginate<T>(list: T[], pageNum = 1, pageSize = 8): PageData<T> {
  const p = Math.max(1, Number(pageNum) || 1);
  const s = Math.max(1, Number(pageSize) || 8);
  const start = (p - 1) * s;
  return { rows: list.slice(start, start + s), total: list.length, pageNum: p, pageSize: s };
}

// ---------------- 驾驶舱 ----------------

export function dashboardOverview(): InsightKpi {
  return {
    yearPlanCompleteRate: 86.5,
    findingCount: 142,
    rectifyRate: 78.9,
    recoveredAmount: 3268.4,
    majorRiskCount: 9,
    auditCount: 23,
    overdueCount: 12
  };
}

export function dashboardTrend(): TrendPoint[] {
  return [
    { period: '2026-01', findings: 9, rectified: 6, recovered: 186.2, audits: 2 },
    { period: '2026-02', findings: 7, rectified: 5, recovered: 142.8, audits: 1 },
    { period: '2026-03', findings: 12, rectified: 9, recovered: 268.5, audits: 3 },
    { period: '2026-04', findings: 11, rectified: 8, recovered: 220.4, audits: 2 },
    { period: '2026-05', findings: 10, rectified: 9, recovered: 196.1, audits: 2 },
    { period: '2026-06', findings: 13, rectified: 10, recovered: 312.7, audits: 3 },
    { period: '2026-07', findings: 8, rectified: 7, recovered: 168.9, audits: 1 },
    { period: '2026-08', findings: 12, rectified: 9, recovered: 284.3, audits: 2 },
    { period: '2026-09', findings: 11, rectified: 10, recovered: 241.6, audits: 2 },
    { period: '2026-10', findings: 14, rectified: 11, recovered: 336.0, audits: 3 },
    { period: '2026-11', findings: 13, rectified: 12, recovered: 298.4, audits: 2 },
    { period: '2026-12', findings: 10, rectified: 9, recovered: 312.5, audits: 2 }
  ];
}

export function dashboardOrgDist(): NameValue[] {
  return state.statRows
    .filter(r => r.dimension === 'UNIT')
    .map(r => ({ code: r.groupKey, label: r.label, value: r.problemCount }));
}

export function dashboardTypeDist(): NameValue[] {
  return state.statRows
    .filter(r => r.dimension === 'TYPE')
    .map(r => ({ code: r.groupKey, label: r.label, value: r.problemCount }));
}

// ---------------- 审计委员会 ----------------

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export function committeeMembers(): CommitteeMember[] {
  return clone(state.members);
}

export function committeeReportMeta(): CommitteeReportMeta {
  if (!state.reportMeta) state.reportMeta = seedReportMeta();
  return clone(state.reportMeta);
}

export function committeeSaveReportMeta(
  cmd: Partial<Omit<CommitteeReportMeta, 'status' | 'updatedAt' | 'updatedBy'>> & { operator?: string }
): CommitteeReportMeta {
  const meta = committeeReportMeta();
  const title = (cmd.title ?? meta.title).trim();
  if (!title) throw new Error('AUD-INS-400 报告标题不能为空');
  meta.title = title;
  meta.period = (cmd.period ?? meta.period).trim();
  meta.meetingName = (cmd.meetingName ?? meta.meetingName).trim();
  meta.reportDate = cmd.reportDate || meta.reportDate;
  meta.issuer = (cmd.issuer ?? meta.issuer).trim();
  meta.status = 'SAVED';
  meta.updatedAt = nowDateTime();
  meta.updatedBy = cmd.operator?.trim() || meta.updatedBy || '审计委员会办公室';
  state.reportMeta = meta;
  return clone(meta);
}

export function committeeChapters(): CommitteeChapter[] {
  return clone(state.chapters);
}

export interface CommitteeChapterCmd {
  title: string;
  content: string;
  /** 兼容旧接口：纯文本摘要；新页面优先传 blocks，保存时自动同步摘要 */
  dataBlock?: string | null;
  blocks?: CommitteeBlock[];
  operator?: string;
}

export function committeeUpdateChapter(id: string, cmd: CommitteeChapterCmd): void {
  const ch = state.chapters.find(c => c.id === id);
  if (!ch) throw new Error('AUD-INS-404 章节不存在');
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-INS-400 章节标题不能为空');
  ch.title = title;
  ch.content = cmd.content || '';
  if (Array.isArray(cmd.blocks)) ch.blocks = clone(cmd.blocks);
  const blockSummary = ch.blocks
    .map(b => b.title)
    .filter(Boolean)
    .join('；');
  ch.dataBlock = cmd.dataBlock !== undefined ? cmd.dataBlock : blockSummary || null;
  ch.updatedAt = nowDateTime();
  ch.updatedBy = cmd.operator?.trim() || '审计委员会办公室';
}

export function committeeTopics(): CommitteeTopic[] {
  return clone(state.topics);
}

export interface CommitteeTopicCreateCmd {
  title: string;
  type?: string;
  proposer: string;
  dept: string;
  summary: string;
  voteRule?: string;
  shouldAttend?: number;
  attendees?: number;
  operator?: string;
}

export function committeeTopicCreate(cmd: CommitteeTopicCreateCmd): string {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-INS-400 议题标题不能为空');
  const id = `TOP-${String(nextSeq(state.topics, 'TOP')).padStart(2, '0')}`;
  const total = Math.max(1, Number(cmd.shouldAttend) || state.members.length);
  const attendees = Math.min(total, Math.max(0, Number(cmd.attendees) || total));
  const operator = cmd.operator?.trim() || '审计委员会办公室';
  const t: CommitteeTopic = {
    id,
    title,
    type: cmd.type?.trim() || '综合议案',
    proposer: cmd.proposer?.trim() || '未署名',
    dept: cmd.dept?.trim() || '未登记部门',
    date: todayDate(),
    status: 'VOTING',
    summary: cmd.summary || '',
    voteRule: cmd.voteRule?.trim() || '全体委员过半数同意',
    shouldAttend: total,
    attendees,
    votesFor: 0,
    votesAgainst: 0,
    votesAbstain: 0,
    ballots: [],
    logs: [
      {
        id: `${id}-LOG1`,
        time: nowDateTime(),
        operator,
        action: 'CREATE',
        detail: `议题提交审计委员会审议（类型：${cmd.type?.trim() || '综合议案'}；表决要求：${cmd.voteRule?.trim() || '全体委员过半数同意'}）`
      }
    ],
    resolution: '',
    postponeReason: '',
    decidedAt: null,
    operator: null
  };
  state.topics.unshift(t);
  return id;
}

export interface CommitteeVoteCmd {
  decision: 'PASSED' | 'REJECTED' | 'POSTPONED';
  operator?: string;
  ballots?: TopicBallot[];
  attendees?: number;
  resolution?: string;
  reason?: string;
}

function voteThreshold(t: CommitteeTopic): number {
  const total = t.shouldAttend || state.members.length;
  return t.voteRule.includes('三分之二') ? Math.ceil((total * 2) / 3) : Math.ceil(total / 2);
}

/** 以委员明细重算票数；无明细时兼容旧版两参调用（api 层 committeeTopicVote）单次登记一票 */
function applyTopicBallots(t: CommitteeTopic, cmd: CommitteeVoteCmd, time: string): void {
  if (Array.isArray(cmd.ballots) && cmd.ballots.length) {
    const seen = new Set<string>();
    cmd.ballots.forEach(b => {
      if (!b.memberId || seen.has(b.memberId)) throw new Error('AUD-INS-400 表决明细存在重复或缺失委员');
      seen.add(b.memberId);
      if (!['FOR', 'AGAINST', 'ABSTAIN'].includes(b.choice)) throw new Error('AUD-INS-400 表决意见不合法');
    });
    t.ballots = clone(cmd.ballots).map(b => ({ ...b, time: b.time || time }));
    t.votesFor = t.ballots.filter(b => b.choice === 'FOR').length;
    t.votesAgainst = t.ballots.filter(b => b.choice === 'AGAINST').length;
    t.votesAbstain = t.ballots.filter(b => b.choice === 'ABSTAIN').length;
    t.attendees = cmd.attendees ?? t.ballots.length;
    return;
  }
  if (cmd.decision === 'PASSED') t.votesFor += 1;
  else t.votesAgainst += 1;
}

/** 校验通过门槛并写入最终状态、决议与留痕 */
function finalizeTopicDecision(ctx: {
  t: CommitteeTopic;
  cmd: CommitteeVoteCmd;
  operator: string;
  time: string;
  threshold: number;
}): void {
  const { t, cmd, operator, time, threshold } = ctx;
  const voteSummary = `委员表决：赞成 ${t.votesFor} 票、反对 ${t.votesAgainst} 票、弃权 ${t.votesAbstain} 票（应到 ${t.shouldAttend} 人 / 实到 ${t.attendees} 人，通过门槛 ${threshold} 票）`;
  t.logs.push({ id: `${t.id}-LOG-${t.logs.length + 1}`, time, operator, action: 'VOTE', detail: voteSummary });

  if (cmd.decision === 'PASSED') {
    if (t.ballots.length && t.votesFor < threshold) {
      throw new Error(`AUD-INS-409 赞成 ${t.votesFor} 票未达到「${t.voteRule}」要求的 ${threshold} 票，不能登记通过`);
    }
    t.status = 'PASSED';
    t.decidedAt = time;
    t.operator = operator;
    t.resolution =
      cmd.resolution?.trim() ||
      `表决通过（赞成 ${t.votesFor} 票、反对 ${t.votesAgainst} 票、弃权 ${t.votesAbstain} 票），同意按议题内容提交后续程序办理。`;
    t.logs.push({ id: `${t.id}-LOG-${t.logs.length + 1}`, time, operator, action: 'PASS', detail: t.resolution });
    return;
  }

  if (t.ballots.length && t.votesFor >= threshold) {
    throw new Error(`AUD-INS-409 赞成 ${t.votesFor} 票已达到通过门槛 ${threshold} 票，不能登记为驳回`);
  }
  t.status = 'REJECTED';
  t.decidedAt = time;
  t.operator = operator;
  t.resolution =
    cmd.resolution?.trim() ||
    `表决未通过（赞成 ${t.votesFor} 票、反对 ${t.votesAgainst} 票、弃权 ${t.votesAbstain} 票），议题事项不予通过。`;
  t.logs.push({ id: `${t.id}-LOG-${t.logs.length + 1}`, time, operator, action: 'REJECT', detail: t.resolution });
}

/** 议题表决 / 驳回 / 暂缓登记，全部写操作留痕；ballots 存在时以委员明细重算票数并校验通过门槛 */
export function committeeTopicDecide(id: string, cmd: CommitteeVoteCmd): void {
  const t = state.topics.find(x => x.id === id);
  if (!t) throw new Error('AUD-INS-404 议题不存在');
  const operator = cmd.operator?.trim() || '审计委员会办公室';
  const time = nowDateTime();

  if (cmd.decision === 'POSTPONED') {
    if (t.status !== 'VOTING') throw new Error('AUD-INS-409 当前议题状态不可暂缓');
    const reason = (cmd.reason || '').trim();
    if (!reason) throw new Error('AUD-INS-400 暂缓议题必须填写原因');
    t.status = 'POSTPONED';
    t.postponeReason = reason;
    t.operator = operator;
    t.logs.push({
      id: `${t.id}-LOG-${t.logs.length + 1}`,
      time,
      operator,
      action: 'POSTPONE',
      detail: `议题暂缓审议：${reason}`
    });
    return;
  }

  if (t.status !== 'VOTING') throw new Error('AUD-INS-409 议题已表决，不可重复操作');

  applyTopicBallots(t, cmd, time);
  finalizeTopicDecision({ t, cmd, operator, time, threshold: voteThreshold(t) });
}

/** 兼容 api 层旧签名 committeeTopicVote(id, decision) */
export function committeeTopicVote(id: string, decision: 'PASSED' | 'REJECTED', cmd?: CommitteeVoteCmd): void {
  committeeTopicDecide(id, { ...(cmd || {}), decision });
}

export function committeeTopicResume(id: string, operator?: string): void {
  const t = state.topics.find(x => x.id === id);
  if (!t) throw new Error('AUD-INS-404 议题不存在');
  if (t.status !== 'POSTPONED') throw new Error('AUD-INS-409 仅暂缓议题可恢复审议');
  t.status = 'VOTING';
  t.postponeReason = '';
  t.logs.push({
    id: `${t.id}-LOG-${t.logs.length + 1}`,
    time: nowDateTime(),
    operator: operator?.trim() || '审计委员会办公室',
    action: 'RESUME',
    detail: '议题恢复审议，可继续登记表决'
  });
}

// ---------------- 报告数据块（从洞察总览动态取数并快照） ----------------

export function committeeBlockOptions(): {
  metrics: CommitteeBlockOption[];
  charts: CommitteeBlockOption[];
  tables: CommitteeBlockOption[];
} {
  const kpi = dashboardOverview();
  const metrics: CommitteeBlockOption[] = [
    {
      id: 'metric:yearPlanCompleteRate',
      group: 'METRIC',
      label: '年度计划完成率',
      hint: `当前 ${kpi.yearPlanCompleteRate}%`
    },
    { id: 'metric:auditCount', group: 'METRIC', label: '已完成审计项目', hint: `当前 ${kpi.auditCount} 个` },
    { id: 'metric:findingCount', group: 'METRIC', label: '发现问题数', hint: `当前 ${kpi.findingCount} 项` },
    { id: 'metric:rectifyRate', group: 'METRIC', label: '整改闭环率', hint: `当前 ${kpi.rectifyRate}%` },
    { id: 'metric:recoveredAmount', group: 'METRIC', label: '追回挽回金额', hint: `当前 ${kpi.recoveredAmount} 万元` },
    { id: 'metric:majorRiskCount', group: 'METRIC', label: '重大风险数', hint: `当前 ${kpi.majorRiskCount} 项` },
    { id: 'metric:overdueCount', group: 'METRIC', label: '超期未闭环事项', hint: `当前 ${kpi.overdueCount} 项` }
  ];
  const charts: CommitteeBlockOption[] = [
    { id: 'chart:trend', group: 'CHART', label: '近 12 个月审计趋势', hint: '发现 / 整改 / 追回 / 项目' },
    { id: 'chart:org', group: 'CHART', label: '问题数量按单位分布', hint: '洞察总览 · 单位分布' },
    { id: 'chart:type', group: 'CHART', label: '问题数量按类型分布', hint: '洞察总览 · 类型分布' },
    ...state.biCards.map(c => ({
      id: `chart:bi:${c.id}`,
      group: 'CHART' as const,
      label: c.title,
      hint: `自助看板 · ${BI_CHART_MAP[c.chartType]}`
    }))
  ];
  const tables: CommitteeBlockOption[] = [
    { id: 'table:unit', group: 'TABLE', label: '各单位问题统计明细表', hint: '多维统计 · 单位维度' },
    { id: 'table:type', group: 'TABLE', label: '问题类型统计明细表', hint: '多维统计 · 类型维度' },
    { id: 'table:severity', group: 'TABLE', label: '严重程度统计明细表', hint: '多维统计 · 严重程度' },
    { id: 'table:year', group: 'TABLE', label: '年度对比统计明细表', hint: '多维统计 · 年度维度' }
  ];
  return { metrics, charts, tables };
}

function newBlockId(): string {
  return `BLK-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4).toString(36)}`;
}

/** 按选择器选项构造数据块快照（插入后与洞察总览解耦，章节保存时随报告持久化） */
export function committeeBuildBlock(optionId: string): CommitteeBlock {
  const [kind, key, sub] = optionId.split(':');
  if (kind === 'metric') {
    const kpi = dashboardOverview();
    const map: Record<string, { title: string; value: string; unit: string }> = {
      yearPlanCompleteRate: { title: '年度计划完成率', value: kpi.yearPlanCompleteRate.toFixed(1), unit: '%' },
      auditCount: { title: '已完成审计项目', value: String(kpi.auditCount), unit: '个' },
      findingCount: { title: '发现问题数', value: String(kpi.findingCount), unit: '项' },
      rectifyRate: { title: '整改闭环率', value: kpi.rectifyRate.toFixed(1), unit: '%' },
      recoveredAmount: { title: '追回及挽回金额', value: kpi.recoveredAmount.toFixed(1), unit: '万元' },
      majorRiskCount: { title: '重大风险数', value: String(kpi.majorRiskCount), unit: '项' },
      overdueCount: { title: '超期未闭环事项', value: String(kpi.overdueCount), unit: '项' }
    };
    const m = map[key];
    if (!m) throw new Error('AUD-INS-404 指标不存在');
    return {
      id: newBlockId(),
      kind: 'METRIC',
      title: m.title,
      source: '领导审计驾驶舱 · 核心指标',
      value: m.value,
      unit: m.unit
    };
  }
  if (kind === 'chart') {
    if (key === 'trend') {
      const trend = dashboardTrend();
      return {
        id: newBlockId(),
        kind: 'CHART',
        title: '近 12 个月审计趋势',
        source: '领导审计驾驶舱 · 趋势分析',
        chartType: 'LINE',
        chartData: trend.map(p => ({ code: p.period, label: p.period.slice(5), value: p.findings })),
        columns: ['月份', '发现问题', '整改完成', '追回金额(万元)', '审计项目'],
        rows: trend.map(p => [
          p.period,
          String(p.findings),
          String(p.rectified),
          p.recovered.toFixed(1),
          String(p.audits)
        ])
      };
    }
    if (key === 'org' || key === 'type') {
      const data = key === 'org' ? dashboardOrgDist() : dashboardTypeDist();
      return {
        id: newBlockId(),
        kind: 'CHART',
        title: key === 'org' ? '问题数量按单位分布' : '问题数量按类型分布',
        source: key === 'org' ? '领导审计驾驶舱 · 单位分布' : '领导审计驾驶舱 · 类型分布',
        chartType: 'HBAR',
        chartData: clone(data),
        columns: ['分组', '问题数'],
        rows: data.map(d => [d.label, String(d.value)])
      };
    }
    if (key === 'bi') {
      const card = state.biCards.find(c => c.id === sub);
      if (!card) throw new Error('AUD-INS-404 看板卡片不存在');
      return {
        id: newBlockId(),
        kind: 'CHART',
        title: card.title,
        source: `自助看板 BI · ${card.source}`,
        chartType: card.chartType,
        chartData: clone(card.dataset),
        columns: ['项目', '数值'],
        rows: card.dataset.map(d => [d.label, String(d.value)])
      };
    }
  }
  if (kind === 'table') {
    const dimMap: Record<string, StatRow['dimension']> = {
      unit: 'UNIT',
      type: 'TYPE',
      severity: 'SEVERITY',
      year: 'YEAR'
    };
    const dim = dimMap[key];
    if (!dim) throw new Error('AUD-INS-404 统计表不存在');
    const rows = statisticsRows({ dimensions: [dim], metric: 'PROBLEM' });
    const titleMap: Record<string, string> = {
      unit: '各单位问题统计明细表',
      type: '问题类型统计明细表',
      severity: '严重程度统计明细表',
      year: '年度对比统计明细表'
    };
    return {
      id: newBlockId(),
      kind: 'TABLE',
      title: titleMap[key],
      source: '审计多维统计 · 分组汇总',
      columns: ['分组', '问题数', '金额(万元)', '整改率', '同比', '环比'],
      rows: rows.map(r => [
        r.label,
        String(r.problemCount),
        r.amount.toFixed(1),
        `${r.rectifyRate.toFixed(1)}%`,
        `${r.yoy > 0 ? '+' : ''}${r.yoy.toFixed(1)}%`,
        `${r.mom > 0 ? '+' : ''}${r.mom.toFixed(1)}%`
      ])
    };
  }
  throw new Error('AUD-INS-404 数据块不存在');
}

/**
 * 首屏默认报告数据块：每个章节至少 1 个，全部由 committeeBuildBlock 从洞察总览 / 多维统计 / BI
 * 演示数据快照生成，保证首次打开 committee 页面预览与导出即包含数据块；用户仍可在页面内编辑 / 删除 / 插入。
 * 注意：仅填充 blocks，保留章节原有 dataBlock 摘要字符串与 CH-01~04 既有 ID。
 */
function seedDefaultChapterBlocks(): void {
  const plan: Record<string, string[]> = {
    'CH-01': ['metric:yearPlanCompleteRate', 'metric:auditCount', 'chart:trend'],
    'CH-02': ['metric:findingCount', 'metric:rectifyRate', 'metric:recoveredAmount', 'table:type'],
    'CH-03': ['metric:majorRiskCount', 'chart:org', 'table:severity'],
    'CH-04': ['metric:overdueCount', 'table:year']
  };
  state.chapters.forEach(ch => {
    const optionIds = plan[ch.id] || [];
    ch.blocks = optionIds.map(id => committeeBuildBlock(id));
  });
}

// ---------------- 报告导出留痕 ----------------

export function committeeAddExportLog(entry: {
  format: string;
  filename: string;
  scope: string;
  operator?: string;
}): CommitteeExportLog {
  const log: CommitteeExportLog = {
    id: `EXP-${String(nextSeq(state.exportLogs, 'EXP')).padStart(3, '0')}`,
    time: nowDateTime(),
    operator: entry.operator?.trim() || '审计委员会办公室',
    format: entry.format,
    filename: entry.filename,
    scope: entry.scope
  };
  state.exportLogs.unshift(log);
  if (state.exportLogs.length > 50) state.exportLogs.length = 50;
  return clone(log);
}

export function committeeExportLogs(): CommitteeExportLog[] {
  return clone(state.exportLogs);
}

// ---------------- 多维统计 ----------------

function metricValue(row: StatRow, metric: string): number {
  if (metric === 'AMOUNT') return row.amount;
  if (metric === 'RATE') return row.rectifyRate;
  return row.problemCount;
}

export function statisticsRows(query?: { dimensions?: string[]; metric?: string }): StatRow[] {
  let rows = [...state.statRows];
  if (query?.dimensions && query.dimensions.length) {
    rows = rows.filter(r => query.dimensions!.includes(r.dimension));
  }
  const metric = query?.metric || 'PROBLEM';
  rows.sort((a, b) => metricValue(b, metric) - metricValue(a, metric));
  return rows;
}

// ---------------- 画像 ----------------

export function profilePage(params: {
  kind?: ProfileKind;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<UnitProfile> {
  let list = state.profiles;
  if (params.kind) list = list.filter(p => p.kind === params.kind);
  const text = kw(params.keyword);
  if (text) {
    list = list.filter(
      p =>
        kw(p.name).includes(text) ||
        kw(p.org).includes(text) ||
        kw(p.post).includes(text) ||
        p.riskTags.some(t => kw(t).includes(text))
    );
  }
  return paginate(list, params.pageNum, params.pageSize);
}

export function profileDetail(id: string): UnitProfile {
  const p = state.profiles.find(x => x.id === id);
  if (!p) throw new Error('AUD-INS-404 画像对象不存在');
  return { ...p, recent: [...p.recent] };
}

// ---------------- 要情专报 ----------------

export function briefingPage(params: {
  status?: BriefingStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<Briefing> {
  let list = [...state.briefings];
  if (params.status) list = list.filter(b => b.status === params.status);
  const text = kw(params.keyword);
  if (text)
    list = list.filter(b => kw(b.title).includes(text) || kw(b.serial).includes(text) || kw(b.dept).includes(text));
  list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return paginate(list, params.pageNum, params.pageSize);
}

export function briefingDetail(id: string): Briefing {
  const b = state.briefings.find(x => x.id === id);
  if (!b) throw new Error('AUD-INS-404 专报不存在');
  return { ...b, remarks: [...b.remarks] };
}

export interface BriefingCreateCmd extends BriefingCmd {
  operator?: string;
}

export function briefingCreate(cmd: BriefingCreateCmd): string {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-INS-400 专报标题不能为空');
  const id = `BR-${String(nextSeq(state.briefings, 'BR')).padStart(2, '0')}`;
  const serial = `YB-${new Date().getFullYear()}-${String(nextSeq(state.briefings, 'BR')).padStart(3, '0')}`;
  const now = nowDateTime();
  const operator = cmd.operator?.trim() || cmd.author?.trim() || '审计与风控部';
  state.briefings.unshift({
    id,
    serial,
    title,
    status: 'DRAFT',
    dept: cmd.dept || '未登记部门',
    author: cmd.author || '未署名',
    createdAt: todayDate(),
    signedAt: null,
    body: cmd.body || '',
    remarks: [],
    logs: [{ id: `${id}-LOG1`, time: now, operator, action: 'CREATE', detail: '专报起草完成并保存为草稿' }],
    progress: 0
  });
  return id;
}

export function briefingSign(id: string, operator?: string): void {
  const b = state.briefings.find(x => x.id === id);
  if (!b) throw new Error('AUD-INS-404 专报不存在');
  if (b.status !== 'PENDING_SIGN' && b.status !== 'DRAFT') throw new Error('AUD-INS-409 当前状态不可签发');
  const now = nowDateTime();
  const who = operator?.trim() || '分管领导';
  b.status = 'SIGNED';
  b.signedAt = todayDate();
  b.progress = Math.max(b.progress, 20);
  b.logs.push({ id: `${b.id}-LOG-${b.logs.length + 1}`, time: now, operator: who, action: 'SIGN', detail: '专报签发' });
}

export function briefingRegisterRemark(id: string, cmd: { leader: string; content: string; operator?: string }): void {
  const b = state.briefings.find(x => x.id === id);
  if (!b) throw new Error('AUD-INS-404 专报不存在');
  const content = (cmd.content || '').trim();
  if (!content) throw new Error('AUD-INS-400 批示内容不能为空');
  const now = nowDateTime();
  const leader = cmd.leader?.trim() || '未署名领导';
  b.remarks.push({
    id: `RM-${b.remarks.length + 1}`,
    leader,
    content,
    date: todayDate(),
    status: 'REGISTERED'
  });
  b.logs.push({
    id: `${b.id}-LOG-${b.logs.length + 1}`,
    time: now,
    operator: cmd.operator?.trim() || leader,
    action: 'REMARK',
    detail: `登记领导批示（${leader}）：${content}`
  });
  if (b.status === 'SIGNED') b.status = 'IMPLEMENTING';
}

export function briefingClose(id: string, operator?: string): void {
  const b = state.briefings.find(x => x.id === id);
  if (!b) throw new Error('AUD-INS-404 专报不存在');
  b.status = 'CLOSED';
  b.progress = 100;
  b.remarks.forEach(r => (r.status = 'CLOSED'));
  b.logs.push({
    id: `${b.id}-LOG-${b.logs.length + 1}`,
    time: nowDateTime(),
    operator: operator?.trim() || '审计与风控部',
    action: 'CLOSE',
    detail: '专报办结归档，全部批示标记为已办结'
  });
}

// ---------------- 订阅与回执 ----------------

export function subList(): Subscription[] {
  return [...state.subs];
}

export function subUpdate(id: string, cmd: SubCmd): void {
  const s = state.subs.find(x => x.id === id);
  if (!s) throw new Error('AUD-INS-404 订阅记录不存在');
  if (!cmd.subscriber.trim()) throw new Error('AUD-INS-400 订阅人不能为空');
  s.subscriber = cmd.subscriber.trim();
  s.role = cmd.role || '未登记角色';
  s.freq = cmd.freq;
  s.contentTypes = [...cmd.contentTypes];
  s.enabled = cmd.enabled;
}

export function subCreate(cmd: SubCmd): string {
  if (!cmd.subscriber.trim()) throw new Error('AUD-INS-400 订阅人不能为空');
  const id = `SUB-${String(nextSeq(state.subs, 'SUB')).padStart(2, '0')}`;
  state.subs.unshift({
    id,
    subscriber: cmd.subscriber.trim(),
    role: cmd.role || '未登记角色',
    freq: cmd.freq,
    contentTypes: [...cmd.contentTypes],
    enabled: cmd.enabled,
    total: 0,
    read: 0,
    lastReadAt: null,
    lastRemindAt: null,
    remindCount: 0,
    remindLogs: []
  });
  return id;
}

export function subRemind(id: string, operator?: string): SubRemindLog {
  const s = state.subs.find(x => x.id === id);
  if (!s) throw new Error('AUD-INS-404 订阅记录不存在');
  if (s.read >= s.total) throw new Error('AUD-INS-409 已全部阅读，无需催阅');
  const log: SubRemindLog = {
    id: `RM-${s.id}-${s.remindLogs.length + 1}`,
    time: nowDateTime(),
    operator: operator?.trim() || '审计与风控部'
  };
  s.remindLogs.unshift(log);
  s.remindCount += 1;
  s.lastRemindAt = log.time;
  return clone(log);
}

// ---------------- 自助看板 BI ----------------

export function biTemplates(): BiTemplate[] {
  return [...state.biTemplates];
}

export function biCards(): BiCard[] {
  return [...state.biCards];
}

export function biAddCard(tplId: string): BiCard {
  const tpl = state.biTemplates.find(t => t.id === tplId);
  if (!tpl) throw new Error('AUD-INS-404 模板不存在');
  const id = `BI-${String(state.biCards.length + 1).padStart(2, '0')}`;
  const card: BiCard = {
    id,
    title: tpl.name,
    chartType: tpl.chartType,
    source: '审计业务数据',
    dataset: [
      { code: 'A', label: '一类', value: 18 },
      { code: 'B', label: '二类', value: 13 },
      { code: 'C', label: '三类', value: 9 }
    ]
  };
  state.biCards.push(card);
  return card;
}

export function biRemoveCard(id: string): void {
  const idx = state.biCards.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-INS-404 卡片不存在');
  state.biCards.splice(idx, 1);
}

export function biMoveCard(id: string, dir: 'UP' | 'DOWN'): void {
  const idx = state.biCards.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-INS-404 卡片不存在');
  const target = dir === 'UP' ? idx - 1 : idx + 1;
  if (target < 0 || target >= state.biCards.length) throw new Error('AUD-INS-409 已位于边界，不可移动');
  const [card] = state.biCards.splice(idx, 1);
  state.biCards.splice(target, 0, card);
}

export function biSetChartType(id: string, chartType: BiChartType): void {
  const card = state.biCards.find(x => x.id === id);
  if (!card) throw new Error('AUD-INS-404 卡片不存在');
  card.chartType = chartType;
}

export function biSaveLayout(): { savedAt: string; cardCount: number } {
  if (!state.biCards.length) throw new Error('AUD-INS-409 画布为空，无法保存');
  state.biLastSavedAt = nowDateTime();
  return { savedAt: state.biLastSavedAt, cardCount: state.biCards.length };
}

export function biLastSaved(): string | null {
  return state.biLastSavedAt;
}

export function biPublish(): { cardCount: number; publishedAt: string } {
  if (!state.biCards.length) throw new Error('AUD-INS-409 画布为空，无法发布');
  return { cardCount: state.biCards.length, publishedAt: nowDateTime() };
}

// ---------------- C07 深度补齐：画像标签 / 评分维护 ----------------

export interface ProfileUpdateCmd {
  riskTags?: string[];
  score?: Partial<ProfileScore>;
}

export function profileUpdate(id: string, cmd: ProfileUpdateCmd): UnitProfile {
  const p = state.profiles.find(x => x.id === id);
  if (!p) throw new Error('AUD-INS-404 画像对象不存在');
  if (Array.isArray(cmd.riskTags)) {
    p.riskTags = cmd.riskTags.map(t => t.trim()).filter(Boolean);
  }
  if (cmd.score) {
    (Object.keys(p.score) as Array<keyof ProfileScore>).forEach(k => {
      const v = cmd.score?.[k];
      if (typeof v === 'number' && Number.isFinite(v)) {
        p.score[k] = Math.max(0, Math.min(100, Math.round(v)));
      }
    });
  }
  return clone(p);
}

export function profileIssueAdd(id: string, issue: { code: string; title: string; date: string; level: string }): void {
  const p = state.profiles.find(x => x.id === id);
  if (!p) throw new Error('AUD-INS-404 画像对象不存在');
  if (!issue.title.trim()) throw new Error('AUD-INS-400 问题标题不能为空');
  p.recent.unshift({
    code: issue.code.trim() || `ISS-${Date.now().toString(36).toUpperCase()}`,
    title: issue.title.trim(),
    date: issue.date || todayDate(),
    level: issue.level || '一般'
  });
  p.issueCount += 1;
}

export function profileIssueRemove(id: string, code: string): void {
  const p = state.profiles.find(x => x.id === id);
  if (!p) throw new Error('AUD-INS-404 画像对象不存在');
  const idx = p.recent.findIndex(i => i.code === code);
  if (idx < 0) throw new Error('AUD-INS-404 关联问题不存在');
  p.recent.splice(idx, 1);
  p.issueCount = Math.max(0, p.issueCount - 1);
}

// ---------------- C07 深度补齐：专报编辑 / 删除 / 进度 / 批示删除 ----------------

export function briefingUpdate(id: string, cmd: BriefingCmd): void {
  const b = state.briefings.find(x => x.id === id);
  if (!b) throw new Error('AUD-INS-404 专报不存在');
  if (b.status !== 'DRAFT') throw new Error('AUD-INS-409 仅草稿状态专报可编辑，已签发内容请通过批示跟踪');
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-INS-400 专报标题不能为空');
  b.title = title;
  b.dept = cmd.dept || b.dept;
  b.author = cmd.author || b.author;
  b.body = cmd.body || '';
  b.logs.push({
    id: `${b.id}-LOG-${b.logs.length + 1}`,
    time: nowDateTime(),
    operator: b.author,
    action: 'CREATE',
    detail: '草稿内容已更新'
  });
}

export function briefingRemove(id: string): void {
  const idx = state.briefings.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-INS-404 专报不存在');
  if (state.briefings[idx].status !== 'DRAFT') throw new Error('AUD-INS-409 仅草稿专报可删除，已流转专报请办结归档');
  state.briefings.splice(idx, 1);
}

export function briefingUpdateProgress(id: string, cmd: { progress: number; note?: string; operator?: string }): void {
  const b = state.briefings.find(x => x.id === id);
  if (!b) throw new Error('AUD-INS-404 专报不存在');
  if (b.status === 'DRAFT' || b.status === 'CLOSED') throw new Error('AUD-INS-409 草稿或已办结专报不可更新落实进度');
  const value = Math.max(0, Math.min(100, Math.round(Number(cmd.progress) || 0)));
  b.progress = value;
  // 上方守卫已排除 DRAFT / CLOSED，此处剩余 PENDING_SIGN / SIGNED / IMPLEMENTING；进度满 100% 进入落实中
  if (value >= 100) b.status = 'IMPLEMENTING';
  b.logs.push({
    id: `${b.id}-LOG-${b.logs.length + 1}`,
    time: nowDateTime(),
    operator: cmd.operator?.trim() || '审计与风控部',
    action: 'REMARK',
    detail: `落实进度更新为 ${value}%${cmd.note?.trim() ? `：${cmd.note.trim()}` : ''}`
  });
}

export function briefingRemoveRemark(id: string, remarkId: string): void {
  const b = state.briefings.find(x => x.id === id);
  if (!b) throw new Error('AUD-INS-404 专报不存在');
  const idx = b.remarks.findIndex(r => r.id === remarkId);
  if (idx < 0) throw new Error('AUD-INS-404 批示不存在');
  b.remarks.splice(idx, 1);
  b.logs.push({
    id: `${b.id}-LOG-${b.logs.length + 1}`,
    time: nowDateTime(),
    operator: '审计与风控部',
    action: 'REMARK',
    detail: '删除一条领导批示登记'
  });
}

// ---------------- C07 深度补齐：订阅删除 ----------------

export function subRemove(id: string): void {
  const idx = state.subs.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-INS-404 订阅记录不存在');
  state.subs.splice(idx, 1);
}

// ---------------- C07 深度补齐：BI 卡片重命名 / 模板维护 ----------------

export function biRenameCard(id: string, title: string): void {
  const card = state.biCards.find(x => x.id === id);
  if (!card) throw new Error('AUD-INS-404 看板卡片不存在');
  const name = title.trim();
  if (!name) throw new Error('AUD-INS-400 卡片标题不能为空');
  card.title = name;
}

export interface BiTemplateCmd {
  name: string;
  chartType: BiChartType;
  desc: string;
}

// 单调序列：删除模板后不复用其 id（已入画布卡片可能仍引用 templateId），避免撞号
function nextBiTemplateId(): string {
  const maxSeed = state.biTemplates.reduce((max, t) => {
    const matched = /^TPL-(\d+)$/.exec(t.id);
    const n = matched ? Number(matched[1]) : 0;
    return Number.isFinite(n) ? Math.max(max, n) : max;
  }, 0);
  biTemplateSeq = Math.max(biTemplateSeq, maxSeed);
  biTemplateSeq += 1;
  return `TPL-${String(biTemplateSeq).padStart(2, '0')}`;
}

export function biTemplateCreate(cmd: BiTemplateCmd): string {
  if (!cmd.name.trim()) throw new Error('AUD-INS-400 模板名称不能为空');
  const id = nextBiTemplateId();
  state.biTemplates.push({ id, name: cmd.name.trim(), chartType: cmd.chartType, desc: cmd.desc.trim() });
  return id;
}

export function biTemplateRemove(id: string): void {
  const idx = state.biTemplates.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-INS-404 模板不存在');
  state.biTemplates.splice(idx, 1);
}
