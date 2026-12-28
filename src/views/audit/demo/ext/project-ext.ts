/**
 * 20261225-chenweihua：G1 审计项目作业域演示内存库（reactive）。
 * 覆盖：审计项目、项目团队、独立性声明、审前调查、审计方案、审计程序、任务分工、里程碑、审计抽样。
 * 演示态新增 / 编辑 / 流转 / 复核 / 抽样登记均实时改写本内存库，resetProjectDemo() 复位。
 * 口径对齐后端：方案仅草稿可编辑；审批须留意见；复核通过 / 回避 / 退回均留痕；程序结论须在完成时填写。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';
import {
  independenceMissing,
  milestoneAlertOf,
  programMissingRisk,
  sampleParamIssues,
  schemeMissing,
  todayStr
} from './rules-engine';

// ---------------- 类型与枚举 ----------------

export type ProjectType = 'SPECIAL' | 'ECON_RESP' | 'IC_EVAL' | 'COMPLIANCE' | 'ENGINEERING' | 'IT';
export type ProjectStatus =
  'PREP' | 'APPROVING' | 'ON_SITE' | 'ONSITE_DONE' | 'REPORT' | 'RECTIFY' | 'ARCHIVED' | 'TERMINATED';

export const PROJECT_TYPE_MAP: Record<ProjectType, string> = {
  SPECIAL: '专项审计',
  ECON_RESP: '经济责任审计',
  IC_EVAL: '内控评价',
  COMPLIANCE: '合规审计',
  ENGINEERING: '工程审计',
  IT: '信息系统审计'
};

export const PROJECT_STATUS_MAP: Record<ProjectStatus, string> = {
  PREP: '筹备',
  APPROVING: '立项审批',
  ON_SITE: '实施中',
  ONSITE_DONE: '现场结束',
  REPORT: '报告阶段',
  RECTIFY: '整改跟踪',
  ARCHIVED: '已归档',
  TERMINATED: '已终止'
};

export const PROJECT_STAGES = ['筹备', '审前调查', '方案', '现场实施', '报告', '审核', '归档'];

export type MemberRole = 'LEAD' | 'MAIN' | 'AUDITOR' | 'ASSISTANT' | 'EXPERT' | 'IT_SUPPORT';
export const MEMBER_ROLE_MAP: Record<MemberRole, string> = {
  LEAD: '项目负责人',
  MAIN: '主审',
  AUDITOR: '审计员',
  ASSISTANT: '助理',
  EXPERT: '专家',
  IT_SUPPORT: 'IT 支持'
};
export type MemberStatus = 'ACTIVE' | 'EXITED';

export type DeclareMatter = 'RELATION' | 'STOCK' | 'OFFICE' | 'BUSINESS' | 'OTHER';
export const DECLARE_MATTER_MAP: Record<DeclareMatter, string> = {
  RELATION: '亲属关系',
  STOCK: '持股',
  OFFICE: '任职',
  BUSINESS: '业务往来',
  OTHER: '其他'
};
export type DeclareStatus = 'PENDING_DECLARE' | 'PENDING_REVIEW' | 'PASSED' | 'AVOID_NEEDED' | 'AVOIDED';
export const DECLARE_STATUS_MAP: Record<DeclareStatus, string> = {
  PENDING_DECLARE: '待声明',
  PENDING_REVIEW: '待复核',
  PASSED: '已通过',
  AVOID_NEEDED: '需回避',
  AVOIDED: '已回避'
};

export type PreItemStatus = 'NOT_START' | 'DOING' | 'DONE';
export const PRE_STATUS_MAP: Record<PreItemStatus, string> = {
  NOT_START: '未开始',
  DOING: '进行中',
  DONE: '已完成'
};
export type PreItemType = 'UNIT_INFO' | 'ORG' | 'BUSINESS' | 'FINANCE' | 'IC_STATUS' | 'RISK_CLUE' | 'IT_SYSTEM';
export const PRE_ITEM_TYPE_MAP: Record<PreItemType, string> = {
  UNIT_INFO: '单位基本情况',
  ORG: '组织架构',
  BUSINESS: '业务与收入构成',
  FINANCE: '财务数据',
  IC_STATUS: '内控现状',
  RISK_CLUE: '风险线索',
  IT_SYSTEM: '信息系统'
};

export type SchemeStatus = 'DRAFT' | 'REVIEWING' | 'APPROVED' | 'RETURNED';
export const SCHEME_STATUS_MAP: Record<SchemeStatus, string> = {
  DRAFT: '草稿',
  REVIEWING: '审核中',
  APPROVED: '已批准',
  RETURNED: '已退回'
};

export type ProgramType = 'CHECK' | 'OBSERVE' | 'INQUIRE' | 'CONFIRM' | 'RECALC' | 'REEXEC' | 'ANALYSIS';
export const PROGRAM_TYPE_MAP: Record<ProgramType, string> = {
  CHECK: '检查',
  OBSERVE: '观察',
  INQUIRE: '询问',
  CONFIRM: '函证',
  RECALC: '重新计算',
  REEXEC: '重新执行',
  ANALYSIS: '分析程序'
};
export type ProgramStatus = 'NOT_START' | 'DOING' | 'DONE' | 'N_A';
export const PROGRAM_STATUS_MAP: Record<ProgramStatus, string> = {
  NOT_START: '未开始',
  DOING: '进行中',
  DONE: '已完成',
  N_A: '不适用'
};

export type TaskPriority = 'HIGH' | 'MID' | 'LOW';
export const TASK_PRIORITY_MAP: Record<TaskPriority, string> = { HIGH: '高', MID: '中', LOW: '低' };
export type TaskStatus = 'PENDING' | 'DOING' | 'DONE' | 'DELAYED' | 'CANCELLED';
export const TASK_STATUS_MAP: Record<TaskStatus, string> = {
  PENDING: '待开始',
  DOING: '进行中',
  DONE: '已完成',
  DELAYED: '已延期',
  CANCELLED: '已取消'
};

export type MilestoneStatus = 'UPCOMING' | 'DOING' | 'ACHIEVED' | 'DELAYED';
export const MILESTONE_STATUS_MAP: Record<MilestoneStatus, string> = {
  UPCOMING: '未到期',
  DOING: '进行中',
  ACHIEVED: '已达成',
  DELAYED: '已延期'
};
export type MilestoneAlert = 'NONE' | 'NEAR' | 'OVER';
export const MILESTONE_ALERT_MAP: Record<MilestoneAlert, string> = {
  NONE: '正常',
  NEAR: '临近',
  OVER: '超期'
};

export type SampleMethod = 'RANDOM' | 'SYSTEM' | 'STRATIFIED' | 'JUDGMENT' | 'CLUSTER';
export const SAMPLE_METHOD_MAP: Record<SampleMethod, string> = {
  RANDOM: '随机抽样',
  SYSTEM: '系统抽样',
  STRATIFIED: '分层抽样',
  JUDGMENT: '判断抽样',
  CLUSTER: '整群抽样'
};
export type SampleResult = 'ALL_OK' | 'PARTIAL' | 'MAJOR';
export const SAMPLE_RESULT_MAP: Record<SampleResult, string> = {
  ALL_OK: '全部合格',
  PARTIAL: '部分异常',
  MAJOR: '重大异常'
};

export interface AuditProject {
  id: string;
  code: string;
  name: string;
  type: ProjectType;
  auditedUnit: string;
  owner: string;
  planStart: string;
  planEnd: string;
  progress: number;
  status: ProjectStatus;
  stage: string;
  remark: string;
  createdAt: string;
}

export interface ProjectMember {
  id: string;
  projectId: string;
  name: string;
  empNo: string;
  dept: string;
  role: MemberRole;
  section: string;
  hours: number;
  joinDate: string;
  status: MemberStatus;
}

export interface Declaration {
  id: string;
  projectId: string;
  memberName: string;
  matter: DeclareMatter;
  conflict: 'YES' | 'NO';
  declareDate: string;
  reviewStatus: DeclareStatus;
  reviewer: string;
  note: string;
}

export interface PreItem {
  id: string;
  projectId: string;
  itemType: PreItemType;
  source: string;
  conclusion: string;
  inspector: string;
  status: PreItemStatus;
  attachments: number;
  conclusionText: string;
}

export interface SchemeVersion {
  id: string;
  projectId: string;
  version: string;
  objective: string;
  scope: string;
  focus: string;
  schedule: string;
  staffing: string;
  approveStatus: SchemeStatus;
  author: string;
  approver: string;
  note: string;
  createdAt: string;
}

export interface Program {
  id: string;
  projectId: string;
  code: string;
  name: string;
  objective: string;
  risk: string;
  type: ProgramType;
  executor: string;
  status: ProgramStatus;
  conclusion: string;
  wpCount: number;
}

export interface ProjectTask {
  id: string;
  projectId: string;
  code: string;
  name: string;
  owner: string;
  assistant: string;
  planDate: string;
  actualDate: string;
  hours: number;
  priority: TaskPriority;
  status: TaskStatus;
  progress: number;
}

export interface Milestone {
  id: string;
  projectId: string;
  name: string;
  planDate: string;
  actualDate: string;
  owner: string;
  status: MilestoneStatus;
  alert: MilestoneAlert;
}

export interface SampleRecord {
  id: string;
  projectId: string;
  code: string;
  population: string;
  popSize: number;
  popAmount: number;
  method: SampleMethod;
  sampleSize: number;
  confidence: number;
  materiality: number;
  tolerable: number;
  result: SampleResult;
  sampler: string;
  sampleDate: string;
  programCode: string;
  note: string;
}

// ---------------- 状态 / 播种 / 复位 ----------------

export const projectState = reactive({
  projects: [] as AuditProject[],
  members: [] as ProjectMember[],
  declarations: [] as Declaration[],
  preItems: [] as PreItem[],
  schemes: [] as SchemeVersion[],
  programs: [] as Program[],
  tasks: [] as ProjectTask[],
  milestones: [] as Milestone[],
  samples: [] as SampleRecord[]
});

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

let seq = 3000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

function seedProjects(): AuditProject[] {
  return [
    {
      id: 'PRJ-2026-01',
      code: 'PRJ-2026-01',
      name: '集团本部 2026 年度财务收支与内控综合审计',
      type: 'SPECIAL',
      auditedUnit: '集团本部（本部机关）',
      owner: '陈志远',
      planStart: '2026-03-02',
      planEnd: '2026-05-15',
      progress: 62,
      status: 'ON_SITE',
      stage: '现场实施',
      remark: '年度必审项目，覆盖资金审批、费用报销与采购支付循环。',
      createdAt: '2026-01-12 09:20:00'
    },
    {
      id: 'PRJ-2026-02',
      code: 'PRJ-2026-02',
      name: '财务部资金管理专项审计',
      type: 'SPECIAL',
      auditedUnit: '财务部',
      owner: '黄国强',
      planStart: '2026-04-06',
      planEnd: '2026-06-30',
      progress: 40,
      status: 'ON_SITE',
      stage: '现场实施',
      remark: '账户开立、支付复核与资金归集安全性为关注重点。',
      createdAt: '2026-01-18 10:05:00'
    },
    {
      id: 'PRJ-2026-03',
      code: 'PRJ-2026-03',
      name: '主要领导干部任期经济责任审计',
      type: 'ECON_RESP',
      auditedUnit: '集团党委组织部',
      owner: '高维国',
      planStart: '2026-07-06',
      planEnd: '2026-10-30',
      progress: 8,
      status: 'APPROVING',
      stage: '方案',
      remark: '任期届满拟调任干部经济责任履行情况审计。',
      createdAt: '2026-02-01 14:40:00'
    },
    {
      id: 'PRJ-2026-04',
      code: 'PRJ-2026-04',
      name: '采购与招标合规专项审计',
      type: 'COMPLIANCE',
      auditedUnit: '采购管理部',
      owner: '赵德柱',
      planStart: '2026-09-07',
      planEnd: '2026-10-20',
      progress: 0,
      status: 'PREP',
      stage: '筹备',
      remark: '招投标合规、供应商准入与关联交易核查。',
      createdAt: '2026-02-10 11:12:00'
    },
    {
      id: 'PRJ-2026-05',
      code: 'PRJ-2026-05',
      name: '重大对外投资项目投后专项审计',
      type: 'SPECIAL',
      auditedUnit: '投资发展部',
      owner: '周子昂',
      planStart: '2026-05-11',
      planEnd: '2026-07-20',
      progress: 25,
      status: 'ONSITE_DONE',
      stage: '报告',
      remark: '决策程序、出资进度与投后管理跟踪。',
      createdAt: '2026-01-22 16:30:00'
    },
    {
      id: 'PRJ-2026-06',
      code: 'PRJ-2026-06',
      name: '内部控制体系有效性评价',
      type: 'IC_EVAL',
      auditedUnit: '集团各职能部门',
      owner: '林秀兰',
      planStart: '2026-05-04',
      planEnd: '2026-08-28',
      progress: 55,
      status: 'REPORT',
      stage: '审核',
      remark: '覆盖财务、采购、销售、资金、IT 五大循环内控自评。',
      createdAt: '2026-01-25 08:50:00'
    },
    {
      id: 'PRJ-2026-07',
      code: 'PRJ-2026-07',
      name: '信息化建设与系统权限审计',
      type: 'IT',
      auditedUnit: '信息技术部',
      owner: '冯远鹏',
      planStart: '2026-06-15',
      planEnd: '2026-08-10',
      progress: 12,
      status: 'ON_SITE',
      stage: '审前调查',
      remark: '系统账号回收、外包权限与数据访问权限核查。',
      createdAt: '2026-02-05 15:22:00'
    },
    {
      id: 'PRJ-2026-08',
      code: 'PRJ-2026-08',
      name: '年度基建与技改工程结算审计',
      type: 'ENGINEERING',
      auditedUnit: '工程管理部',
      owner: '吴海涛',
      planStart: '2026-08-03',
      planEnd: '2026-09-25',
      progress: 0,
      status: 'PREP',
      stage: '筹备',
      remark: '专项资金拨付、使用与工程结算核对。',
      createdAt: '2026-02-12 10:18:00'
    },
    {
      id: 'PRJ-2026-09',
      code: 'PRJ-2026-09',
      name: '销售回款与应收坏账专项审计',
      type: 'SPECIAL',
      auditedUnit: '营销中心',
      owner: '孙丽华',
      planStart: '2025-09-01',
      planEnd: '2025-11-30',
      progress: 100,
      status: 'ARCHIVED',
      stage: '归档',
      remark: '历史项目，已出具审计报告并完成整改跟踪。',
      createdAt: '2025-07-20 09:00:00'
    },
    {
      id: 'PRJ-2026-10',
      code: 'PRJ-2026-10',
      name: '存货与仓储周转专项审计（终止）',
      type: 'SPECIAL',
      auditedUnit: '物流仓储部',
      owner: '马俊杰',
      planStart: '2026-05-18',
      planEnd: '2026-07-15',
      progress: 18,
      status: 'TERMINATED',
      stage: '筹备',
      remark: '因被审计单位组织调整，经审批终止立项。',
      createdAt: '2026-02-08 13:45:00'
    }
  ];
}

function seedMembers(): ProjectMember[] {
  const main: ProjectMember[] = [
    {
      id: 'MB-01',
      projectId: 'PRJ-2026-01',
      name: '陈志远',
      empNo: 'GA1021',
      dept: '审计一部',
      role: 'LEAD',
      section: '综合审计组',
      hours: 96,
      joinDate: '2026-01-12',
      status: 'ACTIVE'
    },
    {
      id: 'MB-02',
      projectId: 'PRJ-2026-01',
      name: '林秀兰',
      empNo: 'GA1035',
      dept: '审计一部',
      role: 'MAIN',
      section: '综合审计组',
      hours: 88,
      joinDate: '2026-01-12',
      status: 'ACTIVE'
    },
    {
      id: 'MB-03',
      projectId: 'PRJ-2026-01',
      name: '黄国强',
      empNo: 'GA1042',
      dept: '审计二部',
      role: 'AUDITOR',
      section: '资金循环小组',
      hours: 72,
      joinDate: '2026-01-15',
      status: 'ACTIVE'
    },
    {
      id: 'MB-04',
      projectId: 'PRJ-2026-01',
      name: '赵德柱',
      empNo: 'GA1048',
      dept: '审计二部',
      role: 'AUDITOR',
      section: '采购支付小组',
      hours: 66,
      joinDate: '2026-01-15',
      status: 'ACTIVE'
    },
    {
      id: 'MB-05',
      projectId: 'PRJ-2026-01',
      name: '孙丽华',
      empNo: 'GA1055',
      dept: '审计一部',
      role: 'AUDITOR',
      section: '费用报销小组',
      hours: 58,
      joinDate: '2026-01-16',
      status: 'ACTIVE'
    },
    {
      id: 'MB-06',
      projectId: 'PRJ-2026-01',
      name: '周子昂',
      empNo: 'GA1061',
      dept: '审计三部',
      role: 'ASSISTANT',
      section: '综合审计组',
      hours: 40,
      joinDate: '2026-02-01',
      status: 'ACTIVE'
    },
    {
      id: 'MB-07',
      projectId: 'PRJ-2026-01',
      name: '吴海涛',
      empNo: 'GA1066',
      dept: '外部专家库',
      role: 'EXPERT',
      section: '工程费用咨询',
      hours: 16,
      joinDate: '2026-02-08',
      status: 'ACTIVE'
    },
    {
      id: 'MB-08',
      projectId: 'PRJ-2026-01',
      name: '冯远鹏',
      empNo: 'GA1072',
      dept: '信息审计组',
      role: 'IT_SUPPORT',
      section: '数据抽样支持',
      hours: 24,
      joinDate: '2026-02-10',
      status: 'ACTIVE'
    }
  ];
  const rest: ProjectMember[] = [];
  const pool = [
    ['郑晓梅', 'GA1080', '审计二部', 'AUDITOR', '资金小组'],
    ['何丽君', 'GA1084', '审计一部', 'AUDITOR', '核算小组'],
    ['罗文博', 'GA1089', '审计三部', 'ASSISTANT', '资料整理']
  ];
  const projects: Array<[string, string, string]> = [
    ['PRJ-2026-02', '黄国强', '审计二部'],
    ['PRJ-2026-03', '高维国', '审计一部'],
    ['PRJ-2026-04', '赵德柱', '审计二部'],
    ['PRJ-2026-05', '周子昂', '审计三部'],
    ['PRJ-2026-06', '林秀兰', '审计一部'],
    ['PRJ-2026-07', '冯远鹏', '信息审计组'],
    ['PRJ-2026-08', '吴海涛', '审计三部'],
    ['PRJ-2026-09', '孙丽华', '审计一部'],
    ['PRJ-2026-10', '马俊杰', '审计三部']
  ];
  projects.forEach(([pid, owner, dept], pi) => {
    rest.push({
      id: `MB-${pi + 9}-1`,
      projectId: pid,
      name: owner,
      empNo: `GA1${900 + pi}`,
      dept,
      role: 'LEAD',
      section: '项目负责人',
      hours: 40 + pi * 4,
      joinDate: '2026-01-20',
      status: 'ACTIVE'
    });
    pool.forEach((p, mi) => {
      rest.push({
        id: `MB-${pi + 9}-${mi + 2}`,
        projectId: pid,
        name: p[0],
        empNo: p[1],
        dept: p[2],
        role: p[3] as ProjectMember['role'],
        section: p[4],
        hours: 20 + mi * 6,
        joinDate: '2026-01-22',
        status: 'ACTIVE'
      });
    });
  });
  return [...main, ...rest];
}

function seedDeclarations(): Declaration[] {
  const main: Declaration[] = [
    {
      id: 'DC-01',
      projectId: 'PRJ-2026-01',
      memberName: '陈志远',
      matter: 'RELATION',
      conflict: 'NO',
      declareDate: '2026-01-12',
      reviewStatus: 'PASSED',
      reviewer: '审计部分管领导',
      note: '无亲属关系，不存在利益冲突。'
    },
    {
      id: 'DC-02',
      projectId: 'PRJ-2026-01',
      memberName: '林秀兰',
      matter: 'STOCK',
      conflict: 'NO',
      declareDate: '2026-01-12',
      reviewStatus: 'PASSED',
      reviewer: '审计部分管领导',
      note: '未持有被审计单位及其关联方股份。'
    },
    {
      id: 'DC-03',
      projectId: 'PRJ-2026-01',
      memberName: '黄国强',
      matter: 'BUSINESS',
      conflict: 'NO',
      declareDate: '2026-01-15',
      reviewStatus: 'PENDING_REVIEW',
      reviewer: '',
      note: '本人配偶在被审计单位供应商处任职，待复核是否构成利益冲突。'
    },
    {
      id: 'DC-04',
      projectId: 'PRJ-2026-01',
      memberName: '赵德柱',
      matter: 'OFFICE',
      conflict: 'YES',
      declareDate: '2026-01-15',
      reviewStatus: 'AVOID_NEEDED',
      reviewer: '审计部分管领导',
      note: '曾于 2024 年在采购管理部兼职，已建议回避采购支付循环程序。'
    },
    {
      id: 'DC-05',
      projectId: 'PRJ-2026-01',
      memberName: '孙丽华',
      matter: 'RELATION',
      conflict: 'NO',
      declareDate: '2026-01-16',
      reviewStatus: 'PASSED',
      reviewer: '审计部分管领导',
      note: '无亲属关系。'
    },
    {
      id: 'DC-06',
      projectId: 'PRJ-2026-01',
      memberName: '周子昂',
      matter: 'OTHER',
      conflict: 'NO',
      declareDate: '2026-02-01',
      reviewStatus: 'PENDING_REVIEW',
      reviewer: '',
      note: '无其他利益往来，待项目负责人复核。'
    },
    {
      id: 'DC-07',
      projectId: 'PRJ-2026-01',
      memberName: '吴海涛',
      matter: 'STOCK',
      conflict: 'NO',
      declareDate: '2026-02-08',
      reviewStatus: 'PASSED',
      reviewer: '审计部分管领导',
      note: '外部专家独立声明，无持股。'
    },
    {
      id: 'DC-08',
      projectId: 'PRJ-2026-01',
      memberName: '冯远鹏',
      matter: 'OFFICE',
      conflict: 'NO',
      declareDate: '2026-02-10',
      reviewStatus: 'PENDING_DECLARE',
      reviewer: '',
      note: '待补充声明。'
    }
  ];
  const rest: Declaration[] = [];
  const projects: Array<[string, string]> = [
    ['PRJ-2026-02', '何丽君'],
    ['PRJ-2026-03', '罗文博'],
    ['PRJ-2026-04', '郑晓梅'],
    ['PRJ-2026-05', '周子昂'],
    ['PRJ-2026-06', '林秀兰'],
    ['PRJ-2026-07', '冯远鹏'],
    ['PRJ-2026-09', '孙丽华']
  ];
  projects.forEach(([pid, name], i) => {
    rest.push({
      id: `DC-${i + 9}`,
      projectId: pid,
      memberName: name,
      matter: 'RELATION',
      conflict: 'NO',
      declareDate: '2026-01-22',
      reviewStatus: 'PASSED',
      reviewer: '审计部分管领导',
      note: '无亲属关系，无利益冲突。'
    });
  });
  return [...main, ...rest];
}

function seedPreItems(): PreItem[] {
  const main: PreItem[] = [
    {
      id: 'PA-01',
      projectId: 'PRJ-2026-01',
      itemType: 'UNIT_INFO',
      source: '被审计单位报送资料',
      conclusion: '单位职能、编制与内设部门情况已核实',
      inspector: '林秀兰',
      status: 'DONE',
      attachments: 3,
      conclusionText: '本部机关承担议事决策、资金审批、人事与综合协调职能，编制与部门设置与台账一致。'
    },
    {
      id: 'PA-02',
      projectId: 'PRJ-2026-01',
      itemType: 'ORG',
      source: '组织架构图',
      conclusion: '组织层级与汇报关系已梳理',
      inspector: '林秀兰',
      status: 'DONE',
      attachments: 2,
      conclusionText: '本部下设 6 个职能部门，关键岗位负责人在岗情况已核对。'
    },
    {
      id: 'PA-03',
      projectId: 'PRJ-2026-01',
      itemType: 'BUSINESS',
      source: '经营分析报表',
      conclusion: '业务与收入构成初步掌握',
      inspector: '黄国强',
      status: 'DONE',
      attachments: 2,
      conclusionText: '本部以管理职能为主，收入来源主要为下属单位上缴与资金归集收益。'
    },
    {
      id: 'PA-04',
      projectId: 'PRJ-2026-01',
      itemType: 'FINANCE',
      source: '近三年财务报表',
      conclusion: '财务数据口径已对齐',
      inspector: '黄国强',
      status: 'DOING',
      attachments: 4,
      conclusionText: '近三年收支、结余与预算执行数据已取数，差异调节表仍在核对。'
    },
    {
      id: 'PA-05',
      projectId: 'PRJ-2026-01',
      itemType: 'IC_STATUS',
      source: '内控自评报告',
      conclusion: '内控现状初步评价',
      inspector: '赵德柱',
      status: 'DOING',
      attachments: 2,
      conclusionText: '资金审批与费用报销环节存在留痕不完整线索，需现场程序进一步验证。'
    },
    {
      id: 'PA-06',
      projectId: 'PRJ-2026-01',
      itemType: 'RISK_CLUE',
      source: '历史问题与预警记录',
      conclusion: '风险线索已归集',
      inspector: '孙丽华',
      status: 'DONE',
      attachments: 1,
      conclusionText: '历史整改未闭环问题 2 项、费用支出异常预警 1 条，列入现场重点核查清单。'
    },
    {
      id: 'PA-07',
      projectId: 'PRJ-2026-01',
      itemType: 'IT_SYSTEM',
      source: '信息系统清单',
      conclusion: '核心业务系统已梳理',
      inspector: '冯远鹏',
      status: 'DOING',
      attachments: 1,
      conclusionText: '报销、资金、合同等系统账号与权限清单待提取，抽样口径与 IT 支持确认中。'
    },
    {
      id: 'PA-08',
      projectId: 'PRJ-2026-01',
      itemType: 'UNIT_INFO',
      source: '访谈记录',
      conclusion: '补充访谈已完成',
      inspector: '陈志远',
      status: 'DONE',
      attachments: 2,
      conclusionText: '与部门负责人访谈确认了本年度重点关注事项与配合安排。'
    },
    {
      id: 'PA-09',
      projectId: 'PRJ-2026-01',
      itemType: 'FINANCE',
      source: '银行对账单',
      conclusion: '账户与流水待核对',
      inspector: '何丽君',
      status: 'NOT_START',
      attachments: 0,
      conclusionText: '银行账户清单与对账单尚未收集齐全，待现场进场后调取。'
    },
    {
      id: 'PA-10',
      projectId: 'PRJ-2026-01',
      itemType: 'IC_STATUS',
      source: '制度文本',
      conclusion: '现行制度目录已整理',
      inspector: '赵德柱',
      status: 'NOT_START',
      attachments: 3,
      conclusionText: '费用、采购、资金管理制度文本已收集，条款有效性待现场复核。'
    }
  ];
  const rest: PreItem[] = [];
  const projects: Array<[string, string, PreItemStatus]> = [
    ['PRJ-2026-02', '何丽君', 'DOING'],
    ['PRJ-2026-05', '周子昂', 'DONE'],
    ['PRJ-2026-06', '林秀兰', 'DONE'],
    ['PRJ-2026-07', '冯远鹏', 'DOING'],
    ['PRJ-2026-09', '孙丽华', 'DONE']
  ];
  projects.forEach(([pid, name, st], i) => {
    rest.push({
      id: `PA-${i + 11}`,
      projectId: pid,
      itemType: 'UNIT_INFO',
      source: '被审计单位报送资料',
      conclusion: '单位基本情况已核实',
      inspector: name,
      status: st,
      attachments: 1,
      conclusionText: '被审计单位职能与基本情况已初步核实。'
    });
  });
  return [...main, ...rest];
}

function seedSchemes(): SchemeVersion[] {
  const main: SchemeVersion[] = [
    {
      id: 'SC-01',
      projectId: 'PRJ-2026-01',
      version: 'V1.0',
      objective: '核实财务收支真实性、合法性与内控设计有效性',
      scope: '本部机关 2025 年度资金审批、费用报销、采购支付循环',
      focus: '大额支付审批留痕、报销票据合规、供应商选择与合同签订',
      schedule: '2026-03-02 进场，2026-05-15 现场结束，报告阶段 20 个工作日',
      staffing: '项目负责人 1、主审 1、审计员 3、助理 1、外部专家 1、IT 支持 1',
      approveStatus: 'RETURNED',
      author: '林秀兰',
      approver: '',
      note: '退回原因：重点内容未覆盖费用报销异常预警线索。',
      createdAt: '2026-01-20 10:00:00'
    },
    {
      id: 'SC-02',
      projectId: 'PRJ-2026-01',
      version: 'V1.1',
      objective: '核实财务收支真实性、合法性与内控设计有效性',
      scope: '本部机关 2025 年度资金审批、费用报销、采购支付循环',
      focus: '大额支付审批留痕、报销票据合规、供应商选择与合同签订、异常费用核查',
      schedule: '2026-03-02 进场，2026-05-15 现场结束，报告阶段 20 个工作日',
      staffing: '项目负责人 1、主审 1、审计员 3、助理 1、外部专家 1、IT 支持 1',
      approveStatus: 'REVIEWING',
      author: '林秀兰',
      approver: '',
      note: '补充异常费用核查范围后提交审核。',
      createdAt: '2026-01-28 15:30:00'
    },
    {
      id: 'SC-03',
      projectId: 'PRJ-2026-01',
      version: 'V1.2',
      objective: '核实财务收支真实性、合法性与内控设计有效性',
      scope: '本部机关 2025 年度资金审批、费用报销、采购支付循环',
      focus: '大额支付审批留痕、报销票据合规、供应商选择与合同签订、异常费用核查',
      schedule: '2026-03-02 进场，2026-05-20 现场结束，报告阶段 20 个工作日',
      staffing: '项目负责人 1、主审 1、审计员 3、助理 1、外部专家 1、IT 支持 1',
      approveStatus: 'RETURNED',
      author: '陈志远',
      approver: '',
      note: '退回原因：时间安排与经责项目档期冲突，需微调现场周期。',
      createdAt: '2026-02-05 09:10:00'
    },
    {
      id: 'SC-04',
      projectId: 'PRJ-2026-01',
      version: 'V2.0',
      objective: '核实财务收支真实性、合法性与内控设计有效性，评价关键控制运行有效性',
      scope: '本部机关 2025 年度资金审批、费用报销、采购支付循环',
      focus: '大额支付审批留痕、报销票据合规、供应商选择与合同签订、异常费用核查、关键控制测试',
      schedule: '2026-03-02 进场，2026-05-18 现场结束，报告阶段 20 个工作日',
      staffing: '项目负责人 1、主审 1、审计员 3、助理 1、外部专家 1、IT 支持 1',
      approveStatus: 'APPROVED',
      author: '陈志远',
      approver: '审计部分管领导',
      note: '方案经分管领导批准后执行。',
      createdAt: '2026-02-12 11:00:00'
    }
  ];
  const rest: SchemeVersion[] = [];
  const projects: Array<[string, string, SchemeStatus]> = [
    ['PRJ-2026-02', '黄国强', 'REVIEWING'],
    ['PRJ-2026-05', '周子昂', 'APPROVED'],
    ['PRJ-2026-06', '林秀兰', 'APPROVED'],
    ['PRJ-2026-07', '冯远鹏', 'DRAFT']
  ];
  projects.forEach(([pid, author, st], i) => {
    rest.push({
      id: `SC-${i + 5}`,
      projectId: pid,
      version: 'V1.0',
      objective: '完成既定审计目标并形成可追溯底稿',
      scope: '被审计单位相关业务循环',
      focus: '重点风险环节核查',
      schedule: '按项目计划周期执行',
      staffing: '项目组按方案分工',
      approveStatus: st,
      author,
      approver: st === 'APPROVED' ? '审计部分管领导' : '',
      note: '方案版本记录。',
      createdAt: '2026-01-25 10:00:00'
    });
  });
  return [...main, ...rest];
}

function seedPrograms(): Program[] {
  const main: Array<[string, string, string, string, ProgramType, string, ProgramStatus, string, number]> = [
    [
      'PRG-2026-01-01',
      '检查大额资金支付审批单据完整性',
      '资金审批授权合规',
      '大额支付审批越权风险',
      'CHECK',
      '黄国强',
      'DONE',
      '审批单据齐全，授权层级与制度一致，未发现越权审批。',
      3
    ],
    [
      'PRG-2026-01-02',
      '抽取费用报销凭证核对票据合规性',
      '费用列支真实性',
      '票据不合规、虚报冒领风险',
      'CHECK',
      '孙丽华',
      'DOING',
      '抽样核对进行中，部分凭证附件缺失待补。',
      2
    ],
    [
      'PRG-2026-01-03',
      '函证主要银行账户存款余额',
      '资金账户安全',
      '账户余额不实、资金挪用风险',
      'CONFIRM',
      '黄国强',
      'DONE',
      '银行回函与账面余额一致，未发现未达账项异常。',
      2
    ],
    [
      'PRG-2026-01-04',
      '询问采购管理岗供应商选择流程',
      '采购内控有效性',
      '供应商准入不规范风险',
      'INQUIRE',
      '赵德柱',
      'DONE',
      '访谈记录已归档，选择流程与制度规定基本一致。',
      1
    ],
    [
      'PRG-2026-01-05',
      '重新计算报销标准适用金额',
      '费用标准合规',
      '超标准报销风险',
      'RECALC',
      '孙丽华',
      'DONE',
      '复算结果与报销金额一致，未发现超标准列支。',
      1
    ],
    [
      'PRG-2026-01-06',
      '重新执行付款复核流程抽样测试',
      '支付复核控制有效性',
      '复核流于形式风险',
      'REEXEC',
      '赵德柱',
      'DOING',
      '重新执行抽样进行中，复核痕迹待补充验证。',
      1
    ],
    [
      'PRG-2026-01-07',
      '观察费用报销提交与审批现场操作',
      '报销流程运行状态',
      '绕行系统审批风险',
      'OBSERVE',
      '周子昂',
      'NOT_START',
      '',
      0
    ],
    [
      'PRG-2026-01-08',
      '分析近三年费用支出趋势与结构',
      '费用异常线索识别',
      '异常费用集中列支风险',
      'ANALYSIS',
      '林秀兰',
      'DOING',
      '分析显示差旅费占比偏高，已列入异常清单跟踪。',
      2
    ],
    [
      'PRG-2026-01-09',
      '检查采购合同签订与归档情况',
      '合同管理合规',
      '合同缺失、先执行后补签风险',
      'CHECK',
      '赵德柱',
      'NOT_START',
      '',
      0
    ],
    [
      'PRG-2026-01-10',
      '核对供应商台账与入库记录',
      '供应商管理真实性',
      '关联方非关联化风险',
      'CHECK',
      '周子昂',
      'N_A',
      '本项目采购循环不涉及关联方采购，该程序不适用。',
      0
    ],
    [
      'PRG-2026-01-11',
      '函证大额往来款项余额',
      '往来款项真实性',
      '往来挂账不实风险',
      'CONFIRM',
      '何丽君',
      'NOT_START',
      '',
      0
    ],
    [
      'PRG-2026-01-12',
      '访谈财务负责人资金管理职责',
      '资金岗位职责分离',
      '不相容岗位混同风险',
      'INQUIRE',
      '陈志远',
      'DONE',
      '岗位分离与职责分工符合内部控制要求。',
      1
    ]
  ];
  return main.map((p, i) => ({
    id: `PG-${i + 1}`,
    projectId: 'PRJ-2026-01',
    code: p[0],
    name: p[1],
    objective: p[2],
    risk: p[3],
    type: p[4],
    executor: p[5],
    status: p[6],
    conclusion: p[7],
    wpCount: p[8]
  }));
}

function seedTasks(): ProjectTask[] {
  const main: Array<[string, string, string, string, string, string, number, TaskPriority, TaskStatus, number]> = [
    [
      'TSK-2026-01-01',
      '收集被审计单位基本资料与制度文本',
      '林秀兰',
      '周子昂',
      '2026-02-20',
      '2026-02-18',
      24,
      'HIGH',
      'DONE',
      100
    ],
    ['TSK-2026-01-02', '编制并提交审计方案', '陈志远', '林秀兰', '2026-02-25', '2026-02-12', 16, 'HIGH', 'DONE', 100],
    ['TSK-2026-01-03', '资金循环程序执行与底稿编制', '黄国强', '何丽君', '2026-03-20', '', 72, 'HIGH', 'DOING', 65],
    ['TSK-2026-01-04', '采购支付循环程序执行与底稿编制', '赵德柱', '周子昂', '2026-03-25', '', 60, 'MID', 'DOING', 50],
    ['TSK-2026-01-05', '费用报销循环程序执行与底稿编制', '孙丽华', '周子昂', '2026-03-28', '', 56, 'MID', 'DOING', 45],
    [
      'TSK-2026-01-06',
      '银行账户函证与回函归档',
      '黄国强',
      '何丽君',
      '2026-03-15',
      '2026-03-12',
      20,
      'MID',
      'DONE',
      100
    ],
    ['TSK-2026-01-07', '异常费用线索分析与取证', '林秀兰', '孙丽华', '2026-04-02', '', 28, 'HIGH', 'DOING', 35],
    ['TSK-2026-01-08', '项目组成员独立性复核', '陈志远', '', '2026-02-15', '2026-02-13', 8, 'HIGH', 'DONE', 100],
    [
      'TSK-2026-01-09',
      '现场进场会议与资料清单交接',
      '陈志远',
      '林秀兰',
      '2026-03-02',
      '2026-03-02',
      6,
      'MID',
      'DONE',
      100
    ],
    ['TSK-2026-01-10', '审计程序底稿交叉复核', '林秀兰', '赵德柱', '2026-04-15', '', 32, 'MID', 'PENDING', 0],
    ['TSK-2026-01-11', '审计发现事项汇总与定性讨论', '陈志远', '全体成员', '2026-04-25', '', 24, 'HIGH', 'PENDING', 0],
    ['TSK-2026-01-12', '审计报告初稿起草', '林秀兰', '孙丽华', '2026-05-06', '', 30, 'HIGH', 'DELAYED', 10]
  ];
  return main.map((t, i) => ({
    id: `TK-${i + 1}`,
    projectId: 'PRJ-2026-01',
    code: t[0],
    name: t[1],
    owner: t[2],
    assistant: t[3],
    planDate: t[4],
    actualDate: t[5],
    hours: t[6],
    priority: t[7],
    status: t[8],
    progress: t[9]
  }));
}

function seedMilestones(): Milestone[] {
  const main: Array<[string, string, string, string, MilestoneStatus, MilestoneAlert]> = [
    ['立项批复', '2026-01-15', '2026-01-14', '陈志远', 'ACHIEVED', 'NONE'],
    ['审前调查完成', '2026-02-20', '2026-02-18', '林秀兰', 'ACHIEVED', 'NONE'],
    ['方案批复', '2026-02-25', '2026-02-12', '陈志远', 'ACHIEVED', 'NONE'],
    ['现场进场', '2026-03-02', '2026-03-02', '陈志远', 'ACHIEVED', 'NONE'],
    ['现场结束', '2026-05-18', '', '林秀兰', 'DOING', 'NEAR'],
    ['报告初稿', '2026-05-25', '', '林秀兰', 'UPCOMING', 'NONE'],
    ['报告签发', '2026-06-05', '', '审计部分管领导', 'UPCOMING', 'NONE'],
    ['项目归档', '2026-06-20', '', '周子昂', 'UPCOMING', 'NONE']
  ];
  return main.map((m, i) => ({
    id: `MS-${i + 1}`,
    projectId: 'PRJ-2026-01',
    name: m[0],
    planDate: m[1],
    actualDate: m[2],
    owner: m[3],
    status: m[4],
    alert: m[5]
  }));
}

function seedSamples(): SampleRecord[] {
  const main: Array<
    [string, string, number, number, SampleMethod, number, number, number, number, SampleResult, string, string, string]
  > = [
    [
      'SMP-2026-01-01',
      '大额资金支付凭证',
      286,
      12600,
      'STRATIFIED',
      40,
      95,
      300,
      45,
      'PARTIAL',
      '黄国强',
      '2026-03-10',
      'PRG-2026-01-01'
    ],
    [
      'SMP-2026-01-02',
      '费用报销凭证',
      1542,
      3860,
      'RANDOM',
      60,
      95,
      120,
      18,
      'PARTIAL',
      '孙丽华',
      '2026-03-16',
      'PRG-2026-01-02'
    ],
    [
      'SMP-2026-01-03',
      '银行账户余额',
      18,
      0,
      'SYSTEM',
      18,
      99,
      0,
      0,
      'ALL_OK',
      '黄国强',
      '2026-03-12',
      'PRG-2026-01-03'
    ],
    [
      'SMP-2026-01-04',
      '采购合同归档记录',
      324,
      8600,
      'SYSTEM',
      30,
      95,
      260,
      40,
      'ALL_OK',
      '赵德柱',
      '2026-03-22',
      'PRG-2026-01-09'
    ],
    [
      'SMP-2026-01-05',
      '大额往来款项',
      96,
      5200,
      'JUDGMENT',
      24,
      95,
      180,
      28,
      'MAJOR',
      '何丽君',
      '2026-04-01',
      'PRG-2026-01-11'
    ],
    [
      'SMP-2026-01-06',
      '差旅费报销明细',
      418,
      920,
      'STRATIFIED',
      32,
      90,
      60,
      10,
      'PARTIAL',
      '孙丽华',
      '2026-04-05',
      'PRG-2026-01-08'
    ],
    [
      'SMP-2026-01-07',
      '供应商入库记录',
      168,
      0,
      'CLUSTER',
      20,
      95,
      0,
      0,
      'ALL_OK',
      '周子昂',
      '2026-03-28',
      'PRG-2026-01-10'
    ],
    [
      'SMP-2026-01-08',
      '付款审批单据',
      520,
      9800,
      'RANDOM',
      40,
      95,
      260,
      36,
      'ALL_OK',
      '赵德柱',
      '2026-03-25',
      'PRG-2026-01-06'
    ]
  ];
  return main.map((s, i) => ({
    id: `SM-${i + 1}`,
    projectId: 'PRJ-2026-01',
    code: s[0],
    population: s[1],
    popSize: s[2],
    popAmount: s[3],
    method: s[4],
    sampleSize: s[5],
    confidence: s[6],
    materiality: s[7],
    tolerable: s[8],
    result: s[9],
    sampler: s[10],
    sampleDate: s[11],
    programCode: s[12],
    note: ''
  }));
}

export function resetProjectDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  projectState.projects = clone(seedProjects());
  projectState.members = clone(seedMembers());
  projectState.declarations = clone(seedDeclarations());
  projectState.preItems = clone(seedPreItems());
  projectState.schemes = clone(seedSchemes());
  projectState.programs = clone(seedPrograms());
  projectState.tasks = clone(seedTasks());
  projectState.milestones = clone(seedMilestones());
  projectState.samples = clone(seedSamples());
}

resetProjectDemo();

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

function findProject(id: string): AuditProject | undefined {
  return projectState.projects.find(p => p.id === id || p.code === id);
}

function requireProject(id: string): AuditProject {
  const p = findProject(id);
  if (!p) throw new Error('AUD-PRJ-404 未找到对应项目');
  return p;
}

// ---------------- 项目 ----------------

export function projectPage(query: {
  keyword?: string;
  status?: string | null;
  type?: string | null;
  year?: number | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<AuditProject> {
  const text = kw(query.keyword);
  const list = projectState.projects.filter(p => {
    if (query.status && p.status !== query.status) return false;
    if (query.type && p.type !== query.type) return false;
    if (query.year && !p.planStart.startsWith(String(query.year))) return false;
    if (text) {
      const hit = [p.code, p.name, p.auditedUnit, p.owner].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function projectGet(id: string): AuditProject {
  const p = requireProject(id);
  return JSON.parse(JSON.stringify(p)) as AuditProject;
}

export function projectCreate(cmd: {
  name: string;
  type: ProjectType;
  auditedUnit: string;
  owner: string;
  planStart: string;
  planEnd: string;
  remark?: string;
}): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-PRJ-400 项目名称不能为空');
  if (!cmd.auditedUnit.trim()) throw new Error('AUD-PRJ-400 被审计单位不能为空');
  if (!cmd.planStart || !cmd.planEnd) throw new Error('AUD-PRJ-400 计划起止日期不能为空');
  const id = uid('PRJ-2026');
  const seqNo = String(projectState.projects.length + 1).padStart(2, '0');
  projectState.projects.push({
    id,
    code: `PRJ-2026-${seqNo}`,
    name,
    type: cmd.type,
    auditedUnit: cmd.auditedUnit.trim(),
    owner: cmd.owner || '未指派',
    planStart: cmd.planStart,
    planEnd: cmd.planEnd,
    progress: 0,
    status: 'PREP',
    stage: '筹备',
    remark: cmd.remark || '',
    createdAt: now()
  });
  return id;
}

/** C04：编辑项目立项信息（归档/终止项目锁定，保证审计档案完整性） */
export function projectUpdate(
  id: string,
  cmd: {
    name: string;
    type: ProjectType;
    auditedUnit: string;
    owner: string;
    planStart: string;
    planEnd: string;
    remark?: string;
  }
): void {
  const p = requireProject(id);
  if (p.status === 'ARCHIVED' || p.status === 'TERMINATED') {
    throw new Error('AUD-PRJ-409 已归档或已终止项目不可编辑立项信息');
  }
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-PRJ-400 项目名称不能为空');
  if (!cmd.auditedUnit.trim()) throw new Error('AUD-PRJ-400 被审计单位不能为空');
  if (!cmd.planStart || !cmd.planEnd) throw new Error('AUD-PRJ-400 计划起止日期不能为空');
  if (cmd.planEnd < cmd.planStart) throw new Error('AUD-PRJ-400 计划结束日期不能早于开始日期');
  p.name = name;
  p.type = cmd.type;
  p.auditedUnit = cmd.auditedUnit.trim();
  p.owner = cmd.owner || '未指派';
  p.planStart = cmd.planStart;
  p.planEnd = cmd.planEnd;
  p.remark = cmd.remark || '';
}

/** C04：删除筹备中项目及其全部演示子表（已进入作业/归档的项目禁止物理删除） */
export function projectRemove(id: string): void {
  const p = requireProject(id);
  if (p.status !== 'PREP') {
    throw new Error('AUD-PRJ-409 仅筹备中（PREP）项目可删除；已立项作业项目请走终止/归档流程');
  }
  projectState.projects = projectState.projects.filter(x => x.id !== id);
  projectState.members = projectState.members.filter(x => x.projectId !== id);
  projectState.declarations = projectState.declarations.filter(x => x.projectId !== id);
  projectState.preItems = projectState.preItems.filter(x => x.projectId !== id);
  projectState.schemes = projectState.schemes.filter(x => x.projectId !== id);
  projectState.programs = projectState.programs.filter(x => x.projectId !== id);
  projectState.tasks = projectState.tasks.filter(x => x.projectId !== id);
  projectState.milestones = projectState.milestones.filter(x => x.projectId !== id);
  projectState.samples = projectState.samples.filter(x => x.projectId !== id);
}

// ---------------- 团队 ----------------

export function memberList(projectId: string): ProjectMember[] {
  requireProject(projectId);
  return JSON.parse(JSON.stringify(projectState.members.filter(m => m.projectId === projectId))) as ProjectMember[];
}

export function memberAdd(
  projectId: string,
  cmd: {
    name: string;
    empNo: string;
    dept: string;
    role: MemberRole;
    section: string;
    hours: number;
  }
): string {
  requireProject(projectId);
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-PRJ-400 成员姓名不能为空');
  if (projectState.members.some(m => m.projectId === projectId && m.empNo && m.empNo === cmd.empNo)) {
    throw new Error('AUD-PRJ-409 该工号成员已在项目组中');
  }
  const id = uid('MB');
  projectState.members.push({
    id,
    projectId,
    name,
    empNo: cmd.empNo || '-',
    dept: cmd.dept || '-',
    role: cmd.role,
    section: cmd.section || '-',
    hours: Number(cmd.hours) || 0,
    joinDate: dayjs().format('YYYY-MM-DD'),
    status: 'ACTIVE'
  });
  return id;
}

export function memberUpdate(id: string, cmd: { role: MemberRole; section: string; hours: number }): void {
  const m = projectState.members.find(x => x.id === id);
  if (!m) throw new Error('AUD-PRJ-404 团队成员不存在');
  if (m.status === 'EXITED') throw new Error('AUD-PRJ-409 已退出成员不可编辑');
  m.role = cmd.role;
  m.section = cmd.section || m.section;
  m.hours = Number(cmd.hours) || 0;
}

export function memberRemove(id: string): void {
  const m = projectState.members.find(x => x.id === id);
  if (!m) throw new Error('AUD-PRJ-404 团队成员不存在');
  if (m.role === 'LEAD') throw new Error('AUD-PRJ-409 项目负责人不可移出');
  m.status = 'EXITED';
}

// ---------------- 独立性声明 ----------------

export function declarationList(projectId: string): Declaration[] {
  requireProject(projectId);
  return JSON.parse(JSON.stringify(projectState.declarations.filter(d => d.projectId === projectId))) as Declaration[];
}

export function declarationCreate(cmd: {
  projectId: string;
  memberName: string;
  matter: DeclareMatter;
  conflict: 'YES' | 'NO';
  note: string;
}): string {
  requireProject(cmd.projectId);
  if (!cmd.memberName.trim()) throw new Error('AUD-PRJ-400 成员姓名不能为空');
  const id = uid('DC');
  projectState.declarations.push({
    id,
    projectId: cmd.projectId,
    memberName: cmd.memberName.trim(),
    matter: cmd.matter,
    conflict: cmd.conflict,
    declareDate: dayjs().format('YYYY-MM-DD'),
    reviewStatus: 'PENDING_REVIEW',
    reviewer: '',
    note: cmd.note || ''
  });
  return id;
}

export function declarationSubmit(id: string): void {
  const d = projectState.declarations.find(x => x.id === id);
  if (!d) throw new Error('AUD-PRJ-404 声明记录不存在');
  if (d.reviewStatus !== 'PENDING_DECLARE') throw new Error('AUD-PRJ-409 仅待声明记录可提交');
  d.reviewStatus = 'PENDING_REVIEW';
}

export function declarationReview(id: string, action: 'PASSED' | 'AVOID_NEEDED' | 'AVOIDED', opinion: string): void {
  const d = projectState.declarations.find(x => x.id === id);
  if (!d) throw new Error('AUD-PRJ-404 声明记录不存在');
  if (d.reviewStatus !== 'PENDING_REVIEW') throw new Error('AUD-PRJ-409 仅待复核声明可处理');
  if (!opinion.trim()) throw new Error('AUD-PRJ-400 复核意见不能为空');
  d.reviewStatus = action;
  d.reviewer = '审计部分管领导';
  d.note = opinion.trim();
}

/**
 * R-PRJ-001：返回尚未完成独立性 / 回避声明复核（通过或已回避）的在册成员姓名。
 * 规则扫描与进场校验（方案批准前）共用。
 */
export function fieldworkGateMissing(projectId: string): string[] {
  const members = projectState.members.filter(m => m.projectId === projectId);
  const declarations = projectState.declarations.filter(d => d.projectId === projectId);
  return independenceMissing(members, declarations);
}

/** R-PRJ-001：独立性声明未签（或未完成复核）不得进场 */
export function assertFieldworkGate(projectId: string): void {
  requireProject(projectId);
  const missing = fieldworkGateMissing(projectId);
  if (missing.length) {
    throw new Error(`R-PRJ-001 独立性 / 回避声明未完成签署复核，不得进场实施：${missing.join('、')}`);
  }
}

// ---------------- 审前调查 ----------------

export function preItemList(projectId: string): PreItem[] {
  requireProject(projectId);
  return JSON.parse(JSON.stringify(projectState.preItems.filter(i => i.projectId === projectId))) as PreItem[];
}

export function preItemCreate(cmd: {
  projectId: string;
  itemType: PreItemType;
  source: string;
  conclusion: string;
  inspector: string;
  conclusionText: string;
}): string {
  requireProject(cmd.projectId);
  if (!cmd.conclusion.trim()) throw new Error('AUD-PRJ-400 调查结论不能为空');
  const id = uid('PA');
  projectState.preItems.push({
    id,
    projectId: cmd.projectId,
    itemType: cmd.itemType,
    source: cmd.source || '-',
    conclusion: cmd.conclusion.trim(),
    inspector: cmd.inspector || '未指派',
    status: 'NOT_START',
    attachments: 0,
    conclusionText: cmd.conclusionText || ''
  });
  return id;
}

export function preItemComplete(id: string): void {
  const i = projectState.preItems.find(x => x.id === id);
  if (!i) throw new Error('AUD-PRJ-404 调查项不存在');
  if (!i.conclusionText.trim()) throw new Error('AUD-PRJ-409 结论说明填写后才可标记完成');
  i.status = 'DONE';
}

export function preItemUpdate(
  id: string,
  cmd: {
    conclusion?: string;
    conclusionText?: string;
    attachments?: number;
    source?: string;
    inspector?: string;
  }
): void {
  const i = projectState.preItems.find(x => x.id === id);
  if (!i) throw new Error('AUD-PRJ-404 调查项不存在');
  if (i.status === 'DONE') throw new Error('AUD-PRJ-409 已完成调查项含结论与附件记录，不可编辑');
  if (cmd.conclusion !== undefined) i.conclusion = cmd.conclusion;
  if (cmd.conclusionText !== undefined) i.conclusionText = cmd.conclusionText;
  if (cmd.attachments !== undefined) i.attachments = Number(cmd.attachments) || 0;
  if (cmd.source !== undefined) i.source = cmd.source;
  if (cmd.inspector !== undefined) i.inspector = cmd.inspector;
}

/** C04：删除未完成的审前调查项；已完成调查结论作为作业记录保留 */
export function preItemRemove(id: string): void {
  const i = projectState.preItems.find(x => x.id === id);
  if (!i) throw new Error('AUD-PRJ-404 调查项不存在');
  if (i.status === 'DONE') throw new Error('AUD-PRJ-409 已完成调查项含结论与附件记录，不可删除');
  projectState.preItems = projectState.preItems.filter(x => x.id !== id);
}

// ---------------- 审计方案 ----------------

export function schemeVersions(projectId: string): SchemeVersion[] {
  requireProject(projectId);
  return [...projectState.schemes.filter(s => s.projectId === projectId)].sort((a, b) =>
    b.version.localeCompare(a.version)
  );
}

export function schemeSave(cmd: {
  projectId: string;
  version: string;
  objective: string;
  scope: string;
  focus: string;
  schedule: string;
  staffing: string;
  note: string;
}): string {
  requireProject(cmd.projectId);
  if (!cmd.objective.trim()) throw new Error('AUD-PRJ-400 审计目标不能为空');
  const id = uid('SC');
  projectState.schemes.push({
    id,
    projectId: cmd.projectId,
    version: cmd.version || 'V1.0',
    objective: cmd.objective.trim(),
    scope: cmd.scope || '',
    focus: cmd.focus || '',
    schedule: cmd.schedule || '',
    staffing: cmd.staffing || '',
    approveStatus: 'DRAFT',
    author: '项目负责人',
    approver: '',
    note: cmd.note || '',
    createdAt: now()
  });
  return id;
}

export function schemeUpdate(
  id: string,
  cmd: { objective: string; scope: string; focus: string; schedule: string; staffing: string; note: string }
): void {
  const s = projectState.schemes.find(x => x.id === id);
  if (!s) throw new Error('AUD-PRJ-404 方案版本不存在');
  if (s.approveStatus === 'APPROVED') throw new Error('AUD-PRJ-409 已批准方案只读，不可编辑');
  if (s.approveStatus === 'REVIEWING') throw new Error('AUD-PRJ-409 审核中方案不可编辑');
  if (!cmd.objective.trim()) throw new Error('AUD-PRJ-400 审计目标不能为空');
  s.objective = cmd.objective.trim();
  s.scope = cmd.scope || '';
  s.focus = cmd.focus || '';
  s.schedule = cmd.schedule || '';
  s.staffing = cmd.staffing || '';
  s.note = cmd.note || '';
}

export function schemeSubmit(id: string): void {
  const s = projectState.schemes.find(x => x.id === id);
  if (!s) throw new Error('AUD-PRJ-404 方案版本不存在');
  if (s.approveStatus !== 'DRAFT' && s.approveStatus !== 'RETURNED')
    throw new Error('AUD-PRJ-409 仅草稿或退回版本可提交审批');
  // R-SCH-001：目标 / 范围 / 重点 / 时间安排 / 人员分工缺一不可提交审批
  const missing = schemeMissing({
    objective: s.objective,
    scope: s.scope,
    focus: s.focus,
    schedule: s.schedule,
    staffing: s.staffing
  });
  if (missing.length) throw new Error(`R-SCH-001 审计方案必填要素缺失：${missing.join('、')}`);
  s.approveStatus = 'REVIEWING';
}

export function schemeApprove(id: string, opinion: string): void {
  const s = projectState.schemes.find(x => x.id === id);
  if (!s) throw new Error('AUD-PRJ-404 方案版本不存在');
  if (s.approveStatus !== 'REVIEWING') throw new Error('AUD-PRJ-409 仅审核中方案可批准');
  if (!opinion.trim()) throw new Error('AUD-PRJ-400 审批意见不能为空');
  // R-PRJ-001：方案批准即进入进场准备，在册成员须先完成独立性 / 回避声明签署复核
  assertFieldworkGate(s.projectId);
  s.approveStatus = 'APPROVED';
  s.approver = '审计部分管领导';
  s.note = opinion.trim();
}

export function schemeReject(id: string, opinion: string): void {
  const s = projectState.schemes.find(x => x.id === id);
  if (!s) throw new Error('AUD-PRJ-404 方案版本不存在');
  if (s.approveStatus !== 'REVIEWING') throw new Error('AUD-PRJ-409 仅审核中方案可退回');
  if (!opinion.trim()) throw new Error('AUD-PRJ-400 退回意见不能为空');
  s.approveStatus = 'RETURNED';
  s.note = opinion.trim();
}

// ---------------- 审计程序 ----------------

export function programList(projectId: string, query?: { status?: string | null; keyword?: string }): Program[] {
  requireProject(projectId);
  const text = kw(query?.keyword);
  return projectState.programs.filter(p => {
    if (p.projectId !== projectId) return false;
    if (query?.status && p.status !== query.status) return false;
    if (text && ![p.code, p.name, p.objective, p.executor].some(v => kw(v).includes(text))) return false;
    return true;
  });
}

export function programCreate(cmd: {
  projectId: string;
  name: string;
  objective: string;
  risk: string;
  type: ProgramType;
  executor: string;
}): string {
  requireProject(cmd.projectId);
  if (!cmd.name.trim()) throw new Error('AUD-PRJ-400 程序名称不能为空');
  // R-SCH-001：新增审计程序必须关联风险
  if (programMissingRisk(cmd.risk)) throw new Error('R-SCH-001 审计程序必须关联风险，请填写对应风险或风险点');
  const seqNo = String(projectState.programs.filter(p => p.projectId === cmd.projectId).length + 1).padStart(2, '0');
  const id = uid('PG');
  projectState.programs.push({
    id,
    projectId: cmd.projectId,
    code: `PRG-2026-${seqNo}`,
    name: cmd.name.trim(),
    objective: cmd.objective || '',
    risk: cmd.risk || '',
    type: cmd.type,
    executor: cmd.executor || '未指派',
    status: 'NOT_START',
    conclusion: '',
    wpCount: 0
  });
  return id;
}

export function programUpdate(id: string, cmd: { status: ProgramStatus; conclusion: string; wpCount: number }): void {
  const p = projectState.programs.find(x => x.id === id);
  if (!p) throw new Error('AUD-PRJ-404 审计程序不存在');
  if (cmd.status === 'DONE' && !cmd.conclusion.trim()) {
    throw new Error('AUD-PRJ-409 程序完成前必须填写结论');
  }
  p.status = cmd.status;
  p.conclusion = cmd.conclusion || '';
  p.wpCount = Number(cmd.wpCount) || 0;
}

/** C04：删除未完成审计程序；已完成程序含结论与底稿索引，禁止删除 */
export function programRemove(id: string): void {
  const p = projectState.programs.find(x => x.id === id);
  if (!p) throw new Error('AUD-PRJ-404 审计程序不存在');
  if (p.status === 'DONE') throw new Error('AUD-PRJ-409 已完成程序含审计结论与底稿索引，不可删除');
  projectState.programs = projectState.programs.filter(x => x.id !== id);
}

// ---------------- 任务分工 ----------------

export function taskList(
  projectId: string,
  query?: { owner?: string | null; status?: string | null; priority?: string | null }
): ProjectTask[] {
  requireProject(projectId);
  return projectState.tasks.filter(t => {
    if (t.projectId !== projectId) return false;
    if (query?.owner && t.owner !== query.owner) return false;
    if (query?.status && t.status !== query.status) return false;
    if (query?.priority && t.priority !== query.priority) return false;
    return true;
  });
}

export function taskCreate(cmd: {
  projectId: string;
  name: string;
  owner: string;
  assistant: string;
  planDate: string;
  hours: number;
  priority: TaskPriority;
}): string {
  requireProject(cmd.projectId);
  if (!cmd.name.trim()) throw new Error('AUD-PRJ-400 任务名称不能为空');
  const seqNo = String(projectState.tasks.filter(t => t.projectId === cmd.projectId).length + 1).padStart(2, '0');
  const id = uid('TK');
  projectState.tasks.push({
    id,
    projectId: cmd.projectId,
    code: `TSK-2026-${seqNo}`,
    name: cmd.name.trim(),
    owner: cmd.owner || '未指派',
    assistant: cmd.assistant || '',
    planDate: cmd.planDate || '',
    actualDate: '',
    hours: Number(cmd.hours) || 0,
    priority: cmd.priority,
    status: 'PENDING',
    progress: 0
  });
  return id;
}

export function taskUpdate(id: string, cmd: { progress: number; status: TaskStatus; actualDate: string }): void {
  const t = projectState.tasks.find(x => x.id === id);
  if (!t) throw new Error('AUD-PRJ-404 任务不存在');
  t.progress = Math.min(100, Math.max(0, Number(cmd.progress) || 0));
  t.status = cmd.status;
  t.actualDate = cmd.actualDate || '';
  if (t.status === 'DONE') {
    t.progress = 100;
    t.actualDate ||= dayjs().format('YYYY-MM-DD');
  }
}

/** C04：删除未完成任务；已完成任务保留分派与完成记录 */
export function taskRemove(id: string): void {
  const t = projectState.tasks.find(x => x.id === id);
  if (!t) throw new Error('AUD-PRJ-404 任务不存在');
  if (t.status === 'DONE') throw new Error('AUD-PRJ-409 已完成任务含执行记录，不可删除');
  projectState.tasks = projectState.tasks.filter(x => x.id !== id);
}

// ---------------- 里程碑 ----------------

export function milestoneList(projectId: string): Milestone[] {
  requireProject(projectId);
  return [...projectState.milestones.filter(m => m.projectId === projectId)].sort((a, b) =>
    a.planDate.localeCompare(b.planDate)
  );
}

export function milestoneCreate(cmd: { projectId: string; name: string; planDate: string; owner: string }): string {
  requireProject(cmd.projectId);
  if (!cmd.name.trim()) throw new Error('AUD-PRJ-400 里程碑名称不能为空');
  if (!cmd.planDate) throw new Error('AUD-PRJ-400 计划日期不能为空');
  const id = uid('MS');
  projectState.milestones.push({
    id,
    projectId: cmd.projectId,
    name: cmd.name.trim(),
    planDate: cmd.planDate,
    actualDate: '',
    owner: cmd.owner || '未指派',
    status: 'UPCOMING',
    alert: 'NONE'
  });
  return id;
}

export function milestoneAdvance(
  id: string,
  cmd: { actualDate: string; status: MilestoneStatus; alert: MilestoneAlert }
): void {
  const m = projectState.milestones.find(x => x.id === id);
  if (!m) throw new Error('AUD-PRJ-404 里程碑不存在');
  m.actualDate = cmd.actualDate || '';
  m.status = cmd.status;
  // R-PRJ-002：告警级别由系统按计划日期 / 实际日期 / 当前日期自动判定（≥7 提示、≥15 警告、≥30 严重），不信任前端传值
  m.alert = milestoneAlertOf(m.planDate, m.actualDate || null, todayStr()).alert;
}

/** C04：删除未达成里程碑；已达成节点作为项目轨迹保留 */
export function milestoneRemove(id: string): void {
  const m = projectState.milestones.find(x => x.id === id);
  if (!m) throw new Error('AUD-PRJ-404 里程碑不存在');
  if (m.status !== 'UPCOMING') throw new Error('AUD-PRJ-409 已达成 / 延期里程碑保留管控轨迹，不可删除');
  projectState.milestones = projectState.milestones.filter(x => x.id !== id);
}

// ---------------- 抽样 ----------------

export function sampleList(projectId: string): SampleRecord[] {
  requireProject(projectId);
  return JSON.parse(JSON.stringify(projectState.samples.filter(s => s.projectId === projectId))) as SampleRecord[];
}

export function sampleCreate(cmd: {
  projectId: string;
  population: string;
  popSize: number;
  popAmount: number;
  method: SampleMethod;
  sampleSize: number;
  confidence: number;
  materiality: number;
  tolerable: number;
  programCode: string;
}): string {
  requireProject(cmd.projectId);
  if (!cmd.population.trim()) throw new Error('AUD-PRJ-400 抽样总体不能为空');
  // R-SMP-001：总体规模 / 样本量 / 置信水平 / 重要性水平 / 可容忍误差参数合法性
  const paramIssues = sampleParamIssues({
    popSize: Number(cmd.popSize),
    sampleSize: Number(cmd.sampleSize),
    confidence: Number(cmd.confidence),
    materiality: Number(cmd.materiality),
    tolerable: Number(cmd.tolerable)
  });
  if (paramIssues.length) throw new Error(`R-SMP-001 抽样参数不合法：${paramIssues.join('；')}`);
  const seqNo = String(projectState.samples.filter(s => s.projectId === cmd.projectId).length + 1).padStart(2, '0');
  const id = uid('SM');
  projectState.samples.push({
    id,
    projectId: cmd.projectId,
    code: `SMP-2026-${seqNo}`,
    population: cmd.population.trim(),
    popSize: Number(cmd.popSize),
    popAmount: Number(cmd.popAmount) || 0,
    method: cmd.method,
    sampleSize: Number(cmd.sampleSize),
    confidence: Number(cmd.confidence) || 95,
    materiality: Number(cmd.materiality) || 0,
    tolerable: Number(cmd.tolerable) || 0,
    result: 'ALL_OK',
    sampler: '项目组成员',
    sampleDate: dayjs().format('YYYY-MM-DD'),
    programCode: cmd.programCode || '',
    note: ''
  });
  return id;
}

export function sampleRegisterResult(id: string, result: SampleResult, note: string): void {
  const s = projectState.samples.find(x => x.id === id);
  if (!s) throw new Error('AUD-PRJ-404 抽样记录不存在');
  s.result = result;
  s.note = note || '';
}
