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

export interface CommitteeChapter {
  id: string;
  no: string;
  title: string;
  content: string;
  dataBlock: string | null;
}

export type TopicStatus = 'PASSED' | 'REJECTED' | 'VOTING';

export interface CommitteeTopic {
  id: string;
  title: string;
  proposer: string;
  dept: string;
  date: string;
  status: TopicStatus;
  summary: string;
  votesFor: number;
  votesAgainst: number;
  resolution: string;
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
  progress: number;
}

export type SubFreq = 'WEEKLY' | 'MONTHLY' | 'QUARTERLY';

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
  chapters: [] as CommitteeChapter[],
  topics: [] as CommitteeTopic[],
  statRows: [] as StatRow[],
  profiles: [] as UnitProfile[],
  briefings: [] as Briefing[],
  subs: [] as Subscription[],
  biCards: [] as BiCard[],
  biTemplates: [] as BiTemplate[]
});

// ---------------- 播种 / 复位 ----------------

function seedChapters(): CommitteeChapter[] {
  return [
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
}

function seedTopics(): CommitteeTopic[] {
  return [
    {
      id: 'TOP-01',
      title: '关于审议《2026 年度内部审计工作报告》的议案',
      proposer: '陈志远',
      dept: '审计与风控部',
      date: '2026-12-18',
      status: 'PASSED',
      summary: '报告全面回顾年度审计开展情况、问题整改与重点风险提示，经审议同意按程序提交董事会审议。',
      votesFor: 11,
      votesAgainst: 0,
      resolution: '表决通过，同意报告内容及下一年度审计安排。'
    },
    {
      id: 'TOP-02',
      title: '关于采购与供应链专项审计发现问题整改方案的议案',
      proposer: '林淑华',
      dept: '采购中心',
      date: '2026-12-18',
      status: 'PASSED',
      summary: '针对供应商集中度、询价记录不完整等问题，采购中心提交整改方案，明确责任部门与时限节点。',
      votesFor: 10,
      votesAgainst: 1,
      resolution: '表决通过，整改方案报审计委员会备案并按节点跟踪闭环。'
    },
    {
      id: 'TOP-03',
      title: '关于海外业务合规边界专项审计立项的议案',
      proposer: '周建国',
      dept: '法务合规部',
      date: '2026-12-18',
      status: 'VOTING',
      summary: '拟将海外业务合规边界纳入下一年度专项审计范围，重点核查当地法规遵从、合同条款与授权链条。',
      votesFor: 6,
      votesAgainst: 2,
      resolution: ''
    },
    {
      id: 'TOP-04',
      title: '关于调整审计部门年度项目预算的议案',
      proposer: '赵启铭',
      dept: '财务共享中心',
      date: '2026-11-26',
      status: 'REJECTED',
      summary: '拟调增审计差旅费与外部专家咨询费用，经审议认为现有预算可保障项目开展，暂不调整。',
      votesFor: 3,
      votesAgainst: 8,
      resolution: '表决未通过，预算维持原额度，如需追加另行专题报批。'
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
  return [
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
}

function seedSubs(): Subscription[] {
  return [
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

export function resetInsightCoreDemo(): void {
  state.chapters = seedChapters();
  state.topics = seedTopics();
  state.statRows = seedStatRows();
  state.profiles = seedProfiles();
  state.briefings = seedBriefings();
  state.subs = seedSubs();
  state.biCards = seedBiCards();
  state.biTemplates = seedBiTemplates();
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

export function committeeChapters(): CommitteeChapter[] {
  return [...state.chapters];
}

export function committeeUpdateChapter(
  id: string,
  cmd: { title: string; content: string; dataBlock: string | null }
): void {
  const ch = state.chapters.find(c => c.id === id);
  if (!ch) throw new Error('AUD-INS-404 章节不存在');
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-INS-400 章节标题不能为空');
  ch.title = title;
  ch.content = cmd.content || '';
  ch.dataBlock = cmd.dataBlock || null;
}

export function committeeTopics(): CommitteeTopic[] {
  return [...state.topics];
}

export function committeeTopicCreate(cmd: { title: string; proposer: string; dept: string; summary: string }): string {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-INS-400 议题标题不能为空');
  const id = `TOP-${String(state.topics.length + 1).padStart(2, '0')}`;
  state.topics.unshift({
    id,
    title,
    proposer: cmd.proposer || '未署名',
    dept: cmd.dept || '未登记部门',
    date: '2026-12-25',
    status: 'VOTING',
    summary: cmd.summary || '',
    votesFor: 0,
    votesAgainst: 0,
    resolution: ''
  });
  return id;
}

export function committeeTopicVote(id: string, decision: 'PASSED' | 'REJECTED'): void {
  const t = state.topics.find(x => x.id === id);
  if (!t) throw new Error('AUD-INS-404 议题不存在');
  if (t.status !== 'VOTING') throw new Error('AUD-INS-409 议题已表决，不可重复操作');
  if (decision === 'PASSED') {
    t.votesFor += 1;
    t.status = 'PASSED';
    t.resolution = '表决通过，同意按议题内容提交后续程序办理。';
  } else {
    t.votesAgainst += 1;
    t.status = 'REJECTED';
    t.resolution = '表决未通过，议题事项暂缓办理。';
  }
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

export function briefingCreate(cmd: BriefingCmd): string {
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-INS-400 专报标题不能为空');
  const id = `BR-${String(state.briefings.length + 1).padStart(2, '0')}`;
  const serial = `YB-2026-${String(state.briefings.length + 1).padStart(3, '0')}`;
  state.briefings.unshift({
    id,
    serial,
    title,
    status: 'DRAFT',
    dept: cmd.dept || '未登记部门',
    author: cmd.author || '未署名',
    createdAt: '2026-12-25',
    signedAt: null,
    body: cmd.body || '',
    remarks: [],
    progress: 0
  });
  return id;
}

export function briefingSign(id: string): void {
  const b = state.briefings.find(x => x.id === id);
  if (!b) throw new Error('AUD-INS-404 专报不存在');
  if (b.status !== 'PENDING_SIGN' && b.status !== 'DRAFT') throw new Error('AUD-INS-409 当前状态不可签发');
  b.status = 'SIGNED';
  b.signedAt = '2026-12-25';
  b.progress = Math.max(b.progress, 20);
}

export function briefingRegisterRemark(id: string, cmd: { leader: string; content: string }): void {
  const b = state.briefings.find(x => x.id === id);
  if (!b) throw new Error('AUD-INS-404 专报不存在');
  const content = (cmd.content || '').trim();
  if (!content) throw new Error('AUD-INS-400 批示内容不能为空');
  b.remarks.push({
    id: `RM-${b.remarks.length + 1}`,
    leader: cmd.leader || '未署名领导',
    content,
    date: '2026-12-25',
    status: 'REGISTERED'
  });
  if (b.status === 'SIGNED') b.status = 'IMPLEMENTING';
}

export function briefingClose(id: string): void {
  const b = state.briefings.find(x => x.id === id);
  if (!b) throw new Error('AUD-INS-404 专报不存在');
  b.status = 'CLOSED';
  b.progress = 100;
  b.remarks.forEach(r => (r.status = 'CLOSED'));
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
  const id = `SUB-${String(state.subs.length + 1).padStart(2, '0')}`;
  state.subs.unshift({
    id,
    subscriber: cmd.subscriber.trim(),
    role: cmd.role || '未登记角色',
    freq: cmd.freq,
    contentTypes: [...cmd.contentTypes],
    enabled: cmd.enabled,
    total: 0,
    read: 0,
    lastReadAt: null
  });
  return id;
}

export function subRemind(id: string): void {
  const s = state.subs.find(x => x.id === id);
  if (!s) throw new Error('AUD-INS-404 订阅记录不存在');
  if (s.read >= s.total) throw new Error('AUD-INS-409 已全部阅读，无需催阅');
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

export function biPublish(): { cardCount: number } {
  if (!state.biCards.length) throw new Error('AUD-INS-409 画布为空，无法发布');
  return { cardCount: state.biCards.length };
}
