/**
 * 20261225-chenweihua：W2 审计计划域演示内存库（reactive）。
 * 覆盖：审计对象库、对象风险评估、年度审计计划、计划编辑器建议池、计划调整、执行监控、三年滚动计划。
 * 演示态新增 / 编辑 / 评分 / 定稿 / 推送建议池 / 提交 / 发布 / 审批 / 状态切换均实时改写本内存库，
 * resetPlanningDemo() 复位。口径对齐后端：权重合计必须为 100% 才可定稿；人工调整必须填写理由；
 * 已发布计划只读；审批同意 / 驳回均需留意见。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';
import { type PlanEntriesLike, planEntryDateIssues, planHoursExceeded, rotationOverdueObjects } from './rules-engine';

// ---------------- 类型定义 ----------------

export type ObjCategory = 'UNIT' | 'DEPT' | 'BUSINESS' | 'PROJECT' | 'FUND' | 'ASSET' | 'LEADER';
export type ObjStatus = 'ACTIVE' | 'INACTIVE' | 'CRITICAL';
export type ObjGrade = 'A' | 'B' | 'C' | 'D';
export type PlanStatus = 'DRAFT' | 'REVIEWING' | 'PUBLISHED';
export type AdjustStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type RollingCell = 'NONE' | 'PLANNED' | 'COVERED' | 'OVERDUE';

export const OBJ_CATEGORY_MAP: Record<ObjCategory, string> = {
  UNIT: '单位',
  DEPT: '部门',
  BUSINESS: '业务',
  PROJECT: '项目',
  FUND: '资金',
  ASSET: '资产',
  LEADER: '干部'
};

export interface ObjHistoryProject {
  year: string;
  projectNo: string;
  name: string;
  result: string;
}

export interface ObjIssue {
  id: string;
  title: string;
  level: string;
  status: string;
}

export interface ObjWarning {
  id: string;
  date: string;
  level: string;
  title: string;
}

export interface ObjReport {
  id: string;
  date: string;
  title: string;
}

export interface ObjLeaderEval {
  item: string;
  score: number;
}

export interface AuditObject {
  id: string;
  code: string;
  name: string;
  category: ObjCategory;
  ownerName: string;
  ownerDept: string;
  riskScore: number;
  grade: ObjGrade;
  lastAuditDate: string;
  status: ObjStatus;
  tags: string[];
  required: boolean;
  desc: string;
  factors: number[];
  trend: number[];
  historyProjects: ObjHistoryProject[];
  openIssues: ObjIssue[];
  warnings: ObjWarning[];
  reports: ObjReport[];
  leaderEval: ObjLeaderEval[];
}

export interface AssessWeight {
  key: string;
  label: string;
  weight: number;
}

export interface AssessScore {
  objectId: string;
  factors: number[];
  score: number;
  grade: ObjGrade;
  adjusted: boolean;
  adjustedReason: string;
  pushed: boolean;
}

export interface PlanEntry {
  id: string;
  objectId: string;
  objectName: string;
  projectType: string;
  planHours: number;
  startDate: string;
  endDate: string;
  team: string;
  progress: number;
  actualHours: number;
  status: string;
}

export interface AuditPlan {
  id: string;
  year: number;
  versionNo: number;
  status: PlanStatus;
  title: string;
  budgetHours: number;
  versionDate: string;
  owner: string;
  remark: string;
  entries: PlanEntry[];
}

export interface AdjustDiffField {
  field: string;
  before: string;
  after: string;
}

export interface PlanAdjust {
  id: string;
  planId: string;
  planName: string;
  applicant: string;
  reason: string;
  status: AdjustStatus;
  opinion: string;
  createdAt: string;
  diffs: AdjustDiffField[];
}

export interface RollingRow {
  objectId: string;
  cells: Record<string, RollingCell>;
}

export interface MonitorSummary {
  total: number;
  done: number;
  inProgress: number;
  completionRate: number;
  planHours: number;
  actualHours: number;
  warn: number;
  red: number;
}

export interface RollingSummary {
  threeYear: number;
  required: number;
  requiredCovered: number;
  coverageRate: number;
}

export interface ObjectPageQuery {
  category?: string | null;
  keyword?: string;
  status?: string | null;
  pageNum?: number;
  pageSize?: number;
}

export interface ObjectCmd {
  name: string;
  category: ObjCategory;
  ownerName: string;
  ownerDept: string;
  tags: string;
  required: boolean;
  desc: string;
  /** C04：详情页状态流转（在用 / 重点关注 / 停用），编辑弹窗可选 */
  status?: ObjStatus;
}

export interface PlanCmd {
  year: number;
  title: string;
  budgetHours: number;
  remark?: string;
}

export interface EntryCmd {
  objectId: string;
  projectType: string;
  planHours: number;
  startDate: string;
  endDate: string;
  team: string;
}

export interface AdjustCmd {
  planId: string;
  reason: string;
  diffs: AdjustDiffField[];
}

// ---------------- 状态 / 播种 / 复位 ----------------

export const planningState = reactive({
  objects: [] as AuditObject[],
  weights: [] as AssessWeight[],
  scores: [] as AssessScore[],
  plans: [] as AuditPlan[],
  adjusts: [] as PlanAdjust[],
  rolling: [] as RollingRow[],
  finalized: false
});

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

let seq = 2000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

function seedObjects(): AuditObject[] {
  return [
    {
      id: 'OBJ-2026-01',
      code: 'OBJ-2026-01',
      name: '集团本部（本部机关）',
      category: 'UNIT',
      ownerName: '陈志远',
      ownerDept: '综合管理部',
      riskScore: 86,
      grade: 'C',
      lastAuditDate: '2025-11-18',
      status: 'CRITICAL',
      tags: ['必审', '本级监督', '资金密集'],
      required: true,
      desc: '集团本级机关本部，覆盖议事决策、资金审批、采购与人事等核心权限，属年度必审对象。',
      factors: [4, 5, 5, 4, 3],
      trend: [62, 68, 71, 78, 86],
      historyProjects: [
        { year: '2025', projectNo: 'PRJ-2025-11', name: '本部经济责任与内控综合审计', result: '出具管理建议书 3 份' },
        { year: '2024', projectNo: 'PRJ-2024-06', name: '本部资金审批专项审计', result: '未发现重大违规' }
      ],
      openIssues: [
        { id: 'ISS-2026-01', title: '部分会议决议留痕不完整', level: '重要', status: '整改中' },
        { id: 'ISS-2026-04', title: '审批授权台账更新滞后', level: '一般', status: '整改中' }
      ],
      warnings: [
        { id: 'WARN-OBJ-01', date: '2026-12-10', level: '红色', title: '年末费用支出异常预警' },
        { id: 'WARN-OBJ-02', date: '2026-09-22', level: '黄色', title: '大额合同会签超期预警' }
      ],
      reports: [{ id: 'RPT-OBJ-01', date: '2025-11-20', title: '2025 年度本部综合审计报告' }],
      leaderEval: [
        { item: '决策合规性', score: 4 },
        { item: '资金管理规范性', score: 3 },
        { item: '问题整改落实', score: 3 }
      ]
    },
    {
      id: 'OBJ-2026-02',
      code: 'OBJ-2026-02',
      name: '华南区域事业部',
      category: 'UNIT',
      ownerName: '林秀兰',
      ownerDept: '区域运营中心',
      riskScore: 72,
      grade: 'B',
      lastAuditDate: '2025-09-30',
      status: 'ACTIVE',
      tags: ['区域经营', '收入确认'],
      required: false,
      desc: '华南区域经营主体，覆盖销售签约、回款与库存调度，收入确认与渠道费用为关注重点。',
      factors: [3, 4, 3, 3, 2],
      trend: [55, 60, 64, 69, 72],
      historyProjects: [
        {
          year: '2025',
          projectNo: 'PRJ-2025-07',
          name: '区域收入与回款专项审计',
          result: '发现渠道费用列支不规范问题 2 项'
        }
      ],
      openIssues: [{ id: 'ISS-2026-07', title: '渠道费用分摊依据不足', level: '一般', status: '已整改' }],
      warnings: [{ id: 'WARN-OBJ-03', date: '2026-08-15', level: '黄色', title: '回款账龄结构偏移预警' }],
      reports: [{ id: 'RPT-OBJ-02', date: '2025-10-08', title: '2025 区域经营专项审计报告' }],
      leaderEval: [
        { item: '经营目标达成', score: 4 },
        { item: '费用管控', score: 3 }
      ]
    },
    {
      id: 'OBJ-2026-03',
      code: 'OBJ-2026-03',
      name: '财务部',
      category: 'DEPT',
      ownerName: '黄国强',
      ownerDept: '财务管理中心',
      riskScore: 78,
      grade: 'C',
      lastAuditDate: '2025-10-26',
      status: 'ACTIVE',
      tags: ['资金密集', '必审'],
      required: true,
      desc: '集团财务核算、资金结算与税务管理部门，资金账户与报表合并为关键控制点。',
      factors: [4, 4, 5, 3, 3],
      trend: [58, 63, 70, 74, 78],
      historyProjects: [
        { year: '2025', projectNo: 'PRJ-2025-09', name: '财务收支与资金管理专项审计', result: '完善资金复核流程' }
      ],
      openIssues: [{ id: 'ISS-2026-02', title: '银行对账差异调节不及时', level: '重要', status: '整改中' }],
      warnings: [{ id: 'WARN-OBJ-04', date: '2026-11-05', level: '黄色', title: '月末资金头寸波动预警' }],
      reports: [{ id: 'RPT-OBJ-03', date: '2025-10-30', title: '2025 财务专项审计报告' }],
      leaderEval: [
        { item: '核算准确性', score: 4 },
        { item: '资金安全', score: 3 }
      ]
    },
    {
      id: 'OBJ-2026-04',
      code: 'OBJ-2026-04',
      name: '采购管理部',
      category: 'DEPT',
      ownerName: '赵德柱',
      ownerDept: '供应链中心',
      riskScore: 69,
      grade: 'B',
      lastAuditDate: '2025-08-12',
      status: 'ACTIVE',
      tags: ['采购合规', '供应商管理'],
      required: false,
      desc: '集中采购、招标与供应商准入管理部门，招投标合规与关联交易为关注重点。',
      factors: [3, 3, 3, 4, 2],
      trend: [50, 56, 61, 66, 69],
      historyProjects: [
        { year: '2025', projectNo: 'PRJ-2025-04', name: '采购与招标合规专项审计', result: '补录供应商评价记录' }
      ],
      openIssues: [],
      warnings: [{ id: 'WARN-OBJ-05', date: '2026-07-20', level: '黄色', title: '单一来源采购占比偏高预警' }],
      reports: [{ id: 'RPT-OBJ-04', date: '2025-08-15', title: '2025 采购专项审计报告' }],
      leaderEval: [
        { item: '采购效率', score: 4 },
        { item: '合规留痕', score: 3 }
      ]
    },
    {
      id: 'OBJ-2026-05',
      code: 'OBJ-2026-05',
      name: '销售与回款业务循环',
      category: 'BUSINESS',
      ownerName: '孙丽华',
      ownerDept: '营销中心',
      riskScore: 64,
      grade: 'B',
      lastAuditDate: '2025-07-22',
      status: 'ACTIVE',
      tags: ['收入循环', '应收款项'],
      required: false,
      desc: '从合同签约到开票、回款、坏账核销的端到端业务循环，关注收入确认与应收坏账。',
      factors: [3, 3, 2, 3, 2],
      trend: [48, 52, 58, 61, 64],
      historyProjects: [],
      openIssues: [{ id: 'ISS-2026-09', title: '超长账龄应收款核销审批待补', level: '一般', status: '整改中' }],
      warnings: [],
      reports: [],
      leaderEval: [{ item: '回款管理', score: 3 }]
    },
    {
      id: 'OBJ-2026-06',
      code: 'OBJ-2026-06',
      name: '重大对外投资项目',
      category: 'PROJECT',
      ownerName: '周子昂',
      ownerDept: '投资发展部',
      riskScore: 82,
      grade: 'C',
      lastAuditDate: '2025-12-05',
      status: 'CRITICAL',
      tags: ['重大项目', '决策合规'],
      required: true,
      desc: '单笔投资额超集团审批限额的对外股权投资项目，关注决策程序、出资进度与投后管理。',
      factors: [4, 5, 4, 4, 3],
      trend: [60, 66, 73, 79, 82],
      historyProjects: [
        { year: '2025', projectNo: 'PRJ-2025-13', name: '重大投资项目投后专项审计', result: '提示投后跟踪机制待完善' }
      ],
      openIssues: [{ id: 'ISS-2026-03', title: '投后评估报告未按期提交', level: '重要', status: '整改中' }],
      warnings: [{ id: 'WARN-OBJ-06', date: '2026-10-28', level: '红色', title: '被投企业经营业绩下滑预警' }],
      reports: [{ id: 'RPT-OBJ-05', date: '2025-12-08', title: '2025 投资项目专项审计报告' }],
      leaderEval: [
        { item: '决策合规', score: 3 },
        { item: '投后管理', score: 2 }
      ]
    },
    {
      id: 'OBJ-2026-07',
      code: 'OBJ-2026-07',
      name: '年度基建与技改资金',
      category: 'FUND',
      ownerName: '吴海涛',
      ownerDept: '工程管理部',
      riskScore: 58,
      grade: 'A',
      lastAuditDate: '2025-06-18',
      status: 'ACTIVE',
      tags: ['资金专款', '工程结算'],
      required: false,
      desc: '年度基建、技改专项资金的拨付、使用与结算，关注专款专用与工程进度匹配。',
      factors: [2, 3, 3, 2, 2],
      trend: [44, 49, 53, 56, 58],
      historyProjects: [],
      openIssues: [],
      warnings: [],
      reports: [],
      leaderEval: [{ item: '资金使用合规', score: 4 }]
    },
    {
      id: 'OBJ-2026-08',
      code: 'OBJ-2026-08',
      name: '固定资产与在建工程',
      category: 'ASSET',
      ownerName: '郑晓梅',
      ownerDept: '资产管理部',
      riskScore: 55,
      grade: 'A',
      lastAuditDate: '2025-05-30',
      status: 'ACTIVE',
      tags: ['资产盘点', '账实相符'],
      required: false,
      desc: '房屋建筑物、设备及在建工程台账与盘点，关注账实相符、折旧计提与资产处置。',
      factors: [2, 2, 2, 2, 3],
      trend: [40, 45, 49, 52, 55],
      historyProjects: [
        { year: '2025', projectNo: 'PRJ-2025-02', name: '固定资产抽盘专项审计', result: '盘盈盘亏均已调账' }
      ],
      openIssues: [],
      warnings: [],
      reports: [],
      leaderEval: [{ item: '台账准确性', score: 4 }]
    },
    {
      id: 'OBJ-2026-09',
      code: 'OBJ-2026-09',
      name: '信息化建设与系统项目',
      category: 'PROJECT',
      ownerName: '冯远鹏',
      ownerDept: '信息技术部',
      riskScore: 61,
      grade: 'B',
      lastAuditDate: '2025-09-15',
      status: 'ACTIVE',
      tags: ['IT 项目', '数据权限'],
      required: false,
      desc: '核心业务系统建设、运维与外包项目，关注项目采购、数据权限与外包交接。',
      factors: [3, 3, 2, 3, 2],
      trend: [46, 51, 55, 59, 61],
      historyProjects: [],
      openIssues: [{ id: 'ISS-2026-05', title: '系统账号离职回收不及时', level: '一般', status: '已整改' }],
      warnings: [{ id: 'WARN-OBJ-07', date: '2026-06-11', level: '黄色', title: '外包人员权限超期预警' }],
      reports: [],
      leaderEval: [{ item: '项目交付', score: 3 }]
    },
    {
      id: 'OBJ-2026-10',
      code: 'OBJ-2026-10',
      name: '资金集中管理账户',
      category: 'FUND',
      ownerName: '何丽君',
      ownerDept: '资金结算中心',
      riskScore: 75,
      grade: 'C',
      lastAuditDate: '2025-10-20',
      status: 'ACTIVE',
      tags: ['资金账户', '银企直联'],
      required: true,
      desc: '集团资金池与银企直联账户，关注账户开立、支付复核与资金归集安全性。',
      factors: [4, 3, 5, 3, 2],
      trend: [56, 62, 68, 72, 75],
      historyProjects: [],
      openIssues: [],
      warnings: [{ id: 'WARN-OBJ-08', date: '2026-11-30', level: '黄色', title: '非工作日大额支付预警' }],
      reports: [],
      leaderEval: [{ item: '支付安全', score: 3 }]
    },
    {
      id: 'OBJ-2026-11',
      code: 'OBJ-2026-11',
      name: '供应链与存货资产',
      category: 'ASSET',
      ownerName: '马俊杰',
      ownerDept: '物流仓储部',
      riskScore: 59,
      grade: 'B',
      lastAuditDate: '2025-08-28',
      status: 'ACTIVE',
      tags: ['存货', '仓储存货'],
      required: false,
      desc: '原材料、在制品与产成品存货及仓储周转，关注存货跌价、呆滞库存与出入库手续。',
      factors: [2, 3, 2, 2, 3],
      trend: [45, 50, 54, 57, 59],
      historyProjects: [],
      openIssues: [],
      warnings: [{ id: 'WARN-OBJ-09', date: '2026-05-19', level: '黄色', title: '呆滞库存占比上升预警' }],
      reports: [],
      leaderEval: [{ item: '库存周转', score: 3 }]
    },
    {
      id: 'OBJ-2026-12',
      code: 'OBJ-2026-12',
      name: '主要领导干部（经济责任）',
      category: 'LEADER',
      ownerName: '高维国',
      ownerDept: '党委组织部',
      riskScore: 70,
      grade: 'B',
      lastAuditDate: '2024-12-10',
      status: 'ACTIVE',
      tags: ['经责审计', '任期评价'],
      required: true,
      desc: '任期届满或拟调任的主要领导干部，经济责任审计对象，关注决策合规与廉洁从业。',
      factors: [3, 3, 3, 4, 3],
      trend: [52, 58, 63, 67, 70],
      historyProjects: [
        { year: '2024', projectNo: 'PRJ-2024-09', name: '前任领导干部经济责任审计', result: '出具经责审计报告' }
      ],
      openIssues: [],
      warnings: [],
      reports: [{ id: 'RPT-OBJ-06', date: '2024-12-15', title: '前任经责审计报告' }],
      leaderEval: [
        { item: '重大决策合规', score: 3 },
        { item: '廉洁从业', score: 4 },
        { item: '整改落实', score: 3 }
      ]
    },
    {
      id: 'OBJ-2026-13',
      code: 'OBJ-2026-13',
      name: '研发与知识产权业务循环',
      category: 'BUSINESS',
      ownerName: '罗文博',
      ownerDept: '研发管理部',
      riskScore: 52,
      grade: 'A',
      lastAuditDate: '2025-04-25',
      status: 'INACTIVE',
      tags: ['研发费用', '知识产权'],
      required: false,
      desc: '研发立项、费用归集、专利申请与成果转化业务循环，关注研发费用归集与知识产权保护。',
      factors: [2, 2, 2, 2, 2],
      trend: [38, 42, 46, 49, 52],
      historyProjects: [],
      openIssues: [],
      warnings: [],
      reports: [],
      leaderEval: [{ item: '研发合规', score: 4 }]
    }
  ];
}

function seedWeights(): AssessWeight[] {
  return [
    { key: 'env', label: '内控环境', weight: 20 },
    { key: 'complexity', label: '业务复杂度', weight: 20 },
    { key: 'scale', label: '资金规模', weight: 25 },
    { key: 'compliance', label: '合规风险', weight: 20 },
    { key: 'history', label: '历史问题', weight: 15 }
  ];
}

function buildScores(objects: AuditObject[]): AssessScore[] {
  const pushedIds = new Set(['OBJ-2026-01', 'OBJ-2026-06', 'OBJ-2026-10', 'OBJ-2026-12']);
  return objects.map(o => ({
    objectId: o.id,
    factors: [...o.factors],
    score: o.riskScore,
    grade: o.grade,
    adjusted: false,
    adjustedReason: '',
    pushed: pushedIds.has(o.id)
  }));
}

function seedPlans(): AuditPlan[] {
  const entries: PlanEntry[] = [
    {
      id: 'ENT-2026-01',
      objectId: 'OBJ-2026-01',
      objectName: '集团本部（本部机关）',
      projectType: '综合审计',
      planHours: 180,
      startDate: '2026-03-02',
      endDate: '2026-05-15',
      team: '审计一组',
      progress: 62,
      actualHours: 118,
      status: 'IN_PROGRESS'
    },
    {
      id: 'ENT-2026-02',
      objectId: 'OBJ-2026-03',
      objectName: '财务部',
      projectType: '专项审计',
      planHours: 120,
      startDate: '2026-04-06',
      endDate: '2026-06-30',
      team: '审计二组',
      progress: 40,
      actualHours: 48,
      status: 'IN_PROGRESS'
    },
    {
      id: 'ENT-2026-03',
      objectId: 'OBJ-2026-06',
      objectName: '重大对外投资项目',
      projectType: '专项审计',
      planHours: 96,
      startDate: '2026-05-11',
      endDate: '2026-07-20',
      team: '审计一组',
      progress: 15,
      actualHours: 12,
      status: 'NOT_STARTED'
    },
    {
      id: 'ENT-2026-04',
      objectId: 'OBJ-2026-10',
      objectName: '资金集中管理账户',
      projectType: '专项审计',
      planHours: 80,
      startDate: '2026-06-01',
      endDate: '2026-07-10',
      team: '审计三组',
      progress: 0,
      actualHours: 0,
      status: 'NOT_STARTED'
    },
    {
      id: 'ENT-2026-05',
      objectId: 'OBJ-2026-12',
      objectName: '主要领导干部（经济责任）',
      projectType: '经责审计',
      planHours: 150,
      startDate: '2026-07-06',
      endDate: '2026-10-30',
      team: '审计二组',
      progress: 0,
      actualHours: 0,
      status: 'NOT_STARTED'
    },
    {
      id: 'ENT-2026-06',
      objectId: 'OBJ-2026-02',
      objectName: '华南区域事业部',
      projectType: '常规审计',
      planHours: 90,
      startDate: '2026-08-03',
      endDate: '2026-09-25',
      team: '审计三组',
      progress: 0,
      actualHours: 0,
      status: 'NOT_STARTED'
    },
    {
      id: 'ENT-2026-07',
      objectId: 'OBJ-2026-04',
      objectName: '采购管理部',
      projectType: '常规审计',
      planHours: 72,
      startDate: '2026-09-07',
      endDate: '2026-10-20',
      team: '审计一组',
      progress: 0,
      actualHours: 0,
      status: 'NOT_STARTED'
    }
  ];
  return [
    {
      id: 'PLN-2026-03',
      year: 2025,
      versionNo: 1,
      status: 'PUBLISHED',
      title: '2025 年度内部审计计划',
      budgetHours: 620,
      versionDate: '2025-01-15',
      owner: '审计部',
      remark: '年度必审对象全覆盖，已发布执行完毕。',
      entries: entries.slice(0, 5).map(e => ({ ...e, status: 'DONE', progress: 100, actualHours: e.planHours }))
    },
    {
      id: 'PLN-2026-02',
      year: 2026,
      versionNo: 2,
      status: 'REVIEWING',
      title: '2026 年度内部审计计划（送审稿）',
      budgetHours: 760,
      versionDate: '2026-01-10',
      owner: '审计部',
      remark: '根据风险评估结果调整必审对象与工时，正在征求意见。',
      entries: [...entries]
    },
    {
      id: 'PLN-2026-01',
      year: 2026,
      versionNo: 1,
      status: 'DRAFT',
      title: '2026 年度内部审计计划（草案）',
      budgetHours: 720,
      versionDate: '2026-01-05',
      owner: '审计部',
      remark: '初稿，待风险评估定稿后补充建议池对象。',
      entries: entries.slice(0, 4)
    },
    {
      id: 'PLN-2027-01',
      year: 2027,
      versionNo: 1,
      status: 'DRAFT',
      title: '2027 年度内部审计计划（预案）',
      budgetHours: 700,
      versionDate: '2026-12-01',
      owner: '审计部',
      remark: '三年滚动衔接预案，条目待年度风险评估后细化。',
      entries: entries.slice(4, 7)
    }
  ];
}

function seedAdjusts(): PlanAdjust[] {
  return [
    {
      id: 'ADJ-2026-01',
      planId: 'PLN-2026-02',
      planName: '2026 年度内部审计计划（送审稿）',
      applicant: '审计一组',
      reason: '投资项目审计周期与外部尽调时间冲突，申请顺延启动并调整审计组。',
      status: 'APPROVED',
      opinion: '同意顺延，按调整后档期执行并补充进度跟踪。',
      createdAt: '2026-02-18 09:30:00',
      diffs: [
        { field: '启动日期', before: '2026-05-11', after: '2026-05-25' },
        { field: '审计组', before: '审计一组', after: '审计二组' }
      ]
    },
    {
      id: 'ADJ-2026-02',
      planId: 'PLN-2026-02',
      planName: '2026 年度内部审计计划（送审稿）',
      applicant: '审计二组',
      reason: '财务部专项审计工时不足，申请由 120 工时调整为 150 工时。',
      status: 'PENDING',
      opinion: '',
      createdAt: '2026-02-22 14:05:00',
      diffs: [{ field: '计划工时', before: '120 工时', after: '150 工时' }]
    },
    {
      id: 'ADJ-2026-03',
      planId: 'PLN-2026-01',
      planName: '2026 年度内部审计计划（草案）',
      applicant: '审计三组',
      reason: '申请将信息化建设项目从本年度计划中剔除，改为次年安排。',
      status: 'REJECTED',
      opinion: '驳回：该对象存在未整改问题，本年度内仍需安排跟踪审计。',
      createdAt: '2026-01-28 10:12:00',
      diffs: [{ field: '计划条目', before: '纳入信息化建设与系统项目', after: '移出本年度计划' }]
    }
  ];
}

function seedRolling(objects: AuditObject[]): RollingRow[] {
  const cellsByObject: Record<string, Record<string, RollingCell>> = {
    'OBJ-2026-01': { '2026': 'COVERED', '2027': 'PLANNED', '2028': 'NONE' },
    'OBJ-2026-02': { '2026': 'PLANNED', '2027': 'NONE', '2028': 'NONE' },
    'OBJ-2026-03': { '2026': 'COVERED', '2027': 'NONE', '2028': 'PLANNED' },
    'OBJ-2026-04': { '2026': 'PLANNED', '2027': 'NONE', '2028': 'NONE' },
    'OBJ-2026-05': { '2026': 'NONE', '2027': 'PLANNED', '2028': 'NONE' },
    'OBJ-2026-06': { '2026': 'COVERED', '2027': 'OVERDUE', '2028': 'NONE' },
    'OBJ-2026-07': { '2026': 'NONE', '2027': 'NONE', '2028': 'NONE' },
    'OBJ-2026-08': { '2026': 'NONE', '2027': 'PLANNED', '2028': 'NONE' },
    'OBJ-2026-09': { '2026': 'NONE', '2027': 'NONE', '2028': 'PLANNED' },
    'OBJ-2026-10': { '2026': 'PLANNED', '2027': 'NONE', '2028': 'NONE' },
    'OBJ-2026-11': { '2026': 'NONE', '2027': 'NONE', '2028': 'PLANNED' },
    'OBJ-2026-12': { '2026': 'COVERED', '2027': 'NONE', '2028': 'PLANNED' },
    'OBJ-2026-13': { '2026': 'NONE', '2027': 'NONE', '2028': 'NONE' }
  };
  return objects.map(o => ({
    objectId: o.id,
    cells: cellsByObject[o.id] || { '2026': 'NONE', '2027': 'NONE', '2028': 'NONE' }
  }));
}

export function resetPlanningDemo(): void {
  const objects = seedObjects();
  planningState.objects = objects;
  planningState.weights = seedWeights();
  planningState.scores = buildScores(objects);
  planningState.plans = seedPlans();
  planningState.adjusts = seedAdjusts();
  planningState.rolling = seedRolling(objects);
  planningState.finalized = false;
}

resetPlanningDemo();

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

export function gradeOf(score: number): ObjGrade {
  if (score >= 90) return 'D';
  if (score >= 75) return 'C';
  if (score >= 60) return 'B';
  return 'A';
}

function findObject(id: string): AuditObject | undefined {
  return planningState.objects.find(o => o.id === id);
}

// ---------------- 审计对象库 ----------------

export function objectTree(): Array<{ category: ObjCategory; label: string; count: number }> {
  const cats = Object.keys(OBJ_CATEGORY_MAP) as ObjCategory[];
  return cats.map(c => ({
    category: c,
    label: OBJ_CATEGORY_MAP[c],
    count: planningState.objects.filter(o => o.category === c).length
  }));
}

export function objectPage(query: ObjectPageQuery): PageData<AuditObject> {
  const text = kw(query.keyword);
  const list = planningState.objects.filter(o => {
    if (query.category && o.category !== query.category) return false;
    if (query.status && o.status !== query.status) return false;
    if (text) {
      const hit = [o.name, o.code, o.ownerName, o.ownerDept, o.desc, ...o.tags].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function objectGet(id: string): AuditObject {
  const o = findObject(id);
  if (!o) throw new Error('AUD-PLAN-404 审计对象不存在');
  return JSON.parse(JSON.stringify(o)) as AuditObject;
}

export function objectCreate(cmd: ObjectCmd): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-PLAN-400 对象名称不能为空');
  const id = uid('OBJ-2026');
  const code = `OBJ-2026-${String(planningState.objects.length + 1).padStart(2, '0')}`;
  const obj: AuditObject = {
    id,
    code,
    name,
    category: cmd.category,
    ownerName: cmd.ownerName || '未指派',
    ownerDept: cmd.ownerDept || '-',
    riskScore: 50,
    grade: 'A',
    lastAuditDate: '-',
    status: 'ACTIVE',
    tags: cmd.tags
      ? cmd.tags
          .split(/[,，、]/)
          .map(t => t.trim())
          .filter(Boolean)
      : [],
    required: cmd.required,
    desc: cmd.desc || '',
    factors: [3, 3, 3, 3, 3],
    trend: [50],
    historyProjects: [],
    openIssues: [],
    warnings: [],
    reports: [],
    leaderEval: []
  };
  planningState.objects.push(obj);
  planningState.scores.push({
    objectId: obj.id,
    factors: [3, 3, 3, 3, 3],
    score: 50,
    grade: 'A',
    adjusted: false,
    adjustedReason: '',
    pushed: false
  });
  return id;
}

export function objectUpdate(id: string, cmd: ObjectCmd): void {
  const o = findObject(id);
  if (!o) throw new Error('AUD-PLAN-404 审计对象不存在');
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-PLAN-400 对象名称不能为空');
  o.name = name;
  o.category = cmd.category;
  o.ownerName = cmd.ownerName || o.ownerName;
  o.ownerDept = cmd.ownerDept || o.ownerDept;
  o.tags = cmd.tags
    ? cmd.tags
        .split(/[,，、]/)
        .map(t => t.trim())
        .filter(Boolean)
    : [];
  o.required = cmd.required;
  o.desc = cmd.desc || '';
  if (cmd.status && cmd.status !== o.status) {
    o.status = cmd.status;
  }
}

export function objectRemove(id: string): void {
  const o = findObject(id);
  if (!o) throw new Error('AUD-PLAN-404 审计对象不存在');
  if (planningState.plans.some(p => p.entries.some(e => e.objectId === id))) {
    throw new Error('AUD-PLAN-409 对象已被审计计划引用，不能删除');
  }
  planningState.objects = planningState.objects.filter(x => x.id !== id);
  planningState.scores = planningState.scores.filter(s => s.objectId !== id);
}

export function syncHr(): { synced: number; skipped: number; message: string } {
  const inactive = planningState.objects.filter(o => o.status === 'INACTIVE').length;
  const active = planningState.objects.length - inactive;
  return {
    synced: active,
    skipped: inactive,
    message: `已从 HR 组织主数据同步 ${active} 个在岗对象，${inactive} 个停用 / 离职对象已跳过`
  };
}

// ---------------- 对象风险评估 ----------------

export function assessWeights(): AssessWeight[] {
  return [...planningState.weights];
}

export function assessWeightSum(): number {
  return planningState.weights.reduce((acc, w) => acc + Number(w.weight) || 0, 0);
}

export function assessSaveWeights(weights: AssessWeight[]): void {
  const sum = weights.reduce((acc, w) => acc + Number(w.weight) || 0, 0);
  if (sum !== 100) throw new Error(`R-PLN-004 权重合计必须为 100%，当前合计 ${sum}%（AUD-PLAN-422）`);
  planningState.weights = weights.map(w => ({ ...w, weight: Number(w.weight) }));
}

function recomputeScore(score: AssessScore): void {
  const wsum = planningState.weights.reduce((a, x) => a + x.weight, 0) || 100;
  const weighted = planningState.weights.reduce((a, w, i) => a + w.weight * (score.factors[i] || 3), 0);
  const avg = weighted / wsum;
  score.score = Math.round((avg / 5) * 100);
  score.grade = gradeOf(score.score);
}

export interface AssessRow extends AssessScore {
  objectName: string;
  category: ObjCategory;
  ownerName: string;
  required: boolean;
}

export function assessRows(): AssessRow[] {
  return planningState.scores.map(s => {
    const o = findObject(s.objectId);
    return {
      ...s,
      objectName: o?.name || s.objectId,
      category: o?.category || 'UNIT',
      ownerName: o?.ownerName || '-',
      required: o?.required || false
    };
  });
}

export function assessSetFactor(objectId: string, index: number, value: number): void {
  const s = planningState.scores.find(x => x.objectId === objectId);
  if (!s) throw new Error('AUD-PLAN-404 评估记录不存在');
  const v = Math.min(5, Math.max(1, Number(value) || 1));
  s.factors[index] = v;
  if (!s.adjusted) recomputeScore(s);
}

export function assessApplyAdjust(objectId: string, reason: string): void {
  const s = planningState.scores.find(x => x.objectId === objectId);
  if (!s) throw new Error('AUD-PLAN-404 评估记录不存在');
  if (!reason.trim()) throw new Error('AUD-PLAN-400 人工调整必须填写理由');
  s.adjusted = true;
  s.adjustedReason = reason.trim();
  // 人工调整后风险分上浮一档，留痕理由
  s.score = Math.min(100, s.score + 10);
  s.grade = gradeOf(s.score);
}

export function assessFinalize(): void {
  if (assessWeightSum() !== 100) throw new Error('R-PLN-004 权重合计未达到 100%，不能定稿');
  planningState.finalized = true;
}

export function assessPushPool(objectId: string): { pushed: number; message: string } {
  const s = planningState.scores.find(x => x.objectId === objectId);
  const o = findObject(objectId);
  if (!s || !o) throw new Error('AUD-PLAN-404 审计对象不存在');
  if (s.pushed) return { pushed: 0, message: '该对象已在建议池中' };
  s.pushed = true;
  return { pushed: 1, message: `已将「${o.name}」纳入年度计划建议池` };
}

// ---------------- 年度审计计划 ----------------

export function planPage(query: {
  year?: number | null;
  status?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<AuditPlan> {
  const list = planningState.plans.filter(p => {
    if (query.year && Number(p.year) !== Number(query.year)) return false;
    if (query.status && p.status !== query.status) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function planGet(id: string): AuditPlan {
  const p = planningState.plans.find(x => x.id === id);
  if (!p) throw new Error('AUD-PLAN-404 审计计划不存在');
  return JSON.parse(JSON.stringify(p)) as AuditPlan;
}

export function planCreate(cmd: PlanCmd): string {
  if (!cmd.year) throw new Error('AUD-PLAN-400 计划年度不能为空');
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-PLAN-400 计划名称不能为空');
  const id = uid('PLN');
  const year = Number(cmd.year);
  const maxVer = planningState.plans.filter(p => p.year === year).reduce((m, p) => Math.max(m, p.versionNo), 0);
  planningState.plans.push({
    id,
    year,
    versionNo: maxVer + 1,
    status: 'DRAFT',
    title,
    budgetHours: Number(cmd.budgetHours) || 0,
    versionDate: dayjs().format('YYYY-MM-DD'),
    owner: '审计部',
    remark: cmd.remark || '',
    entries: []
  });
  return id;
}

export function planSubmitReview(id: string): void {
  const p = planningState.plans.find(x => x.id === id);
  if (!p) throw new Error('AUD-PLAN-404 审计计划不存在');
  if (p.status !== 'DRAFT') throw new Error('AUD-PLAN-409 仅草稿可提交审批');
  if (!p.entries.length) throw new Error('AUD-PLAN-409 计划条目为空，不能提交');
  // R-PLN-002：条目起止日期与工时上限（计划工时合计不得超过可用工时 110%）
  const dateIssues = planEntryDateIssues(p.entries);
  if (dateIssues.length) throw new Error(`R-PLN-002 ${dateIssues[0]}`);
  const hours = planHoursExceeded(p.entries, p.budgetHours);
  if (hours.exceeded) {
    throw new Error(
      `R-PLN-002 计划工时合计 ${hours.total}h 超过可用工时 ${p.budgetHours}h 的 110%（上限 ${hours.limit}h），请压缩条目工时后再送审`
    );
  }
  // R-PLN-001：轮审到期的必审对象必须纳入本年度计划
  const overdue = rotationOverdueObjects(
    planningState.objects,
    p.entries.map(e => e.objectId),
    p.year
  );
  if (overdue.length) {
    const names = overdue
      .slice(0, 3)
      .map(o => `${o.name}（${o.grade} 级，上次审计 ${o.lastAuditDate || '无记录'}）`)
      .join('、');
    throw new Error(
      `R-PLN-001 轮审到期的必审对象尚未纳入计划：${names}${overdue.length > 3 ? ` 等 ${overdue.length} 项` : ''}`
    );
  }
  p.status = 'REVIEWING';
}

export function planPublish(id: string): void {
  const p = planningState.plans.find(x => x.id === id);
  if (!p) throw new Error('AUD-PLAN-404 审计计划不存在');
  if (p.status === 'PUBLISHED') throw new Error('AUD-PLAN-409 计划已发布，不可重复发布');
  if (p.status !== 'REVIEWING') throw new Error('AUD-PLAN-409 仅送审版本可发布');
  p.status = 'PUBLISHED';
  p.versionDate = dayjs().format('YYYY-MM-DD');
}

/** C04：草稿计划头信息编辑（送审/发布后锁定，调整走 adjust 流程） */
export function planUpdate(id: string, cmd: PlanCmd): void {
  const p = planningState.plans.find(x => x.id === id);
  if (!p) throw new Error('AUD-PLAN-404 审计计划不存在');
  if (p.status !== 'DRAFT') throw new Error('AUD-PLAN-409 仅草稿状态计划可编辑，送审/已发布版本请走计划调整');
  const title = (cmd.title || '').trim();
  if (!title) throw new Error('AUD-PLAN-400 计划名称不能为空');
  p.year = Number(cmd.year) || p.year;
  p.title = title;
  p.budgetHours = Number(cmd.budgetHours) || 0;
  p.remark = cmd.remark || '';
}

/** C04：删除草稿计划（送审/已发布计划保留版本轨迹，禁止物理删除） */
export function planRemove(id: string): void {
  const p = planningState.plans.find(x => x.id === id);
  if (!p) throw new Error('AUD-PLAN-404 审计计划不存在');
  if (p.status !== 'DRAFT') {
    throw new Error('AUD-PLAN-409 仅草稿状态计划可删除；送审/已发布计划须走调整或作废流程');
  }
  planningState.plans = planningState.plans.filter(x => x.id !== id);
}

export function planEntries(planId: string): PlanEntry[] {
  const p = planningState.plans.find(x => x.id === planId);
  if (!p) throw new Error('AUD-PLAN-404 审计计划不存在');
  return JSON.parse(JSON.stringify(p.entries)) as PlanEntry[];
}

/** 编辑器：建议池（已推送且尚未在本计划中的对象）+ 计划条目 */
export function editorPool(
  planId: string
): Array<{ objectId: string; objectName: string; riskScore: number; grade: ObjGrade; inPlan: boolean }> {
  const p = planningState.plans.find(x => x.id === planId);
  if (!p) return [];
  const inPlan = new Set(p.entries.map(e => e.objectId));
  return planningState.scores
    .filter(s => s.pushed)
    .map(s => {
      const o = findObject(s.objectId);
      return {
        objectId: s.objectId,
        objectName: o?.name || s.objectId,
        riskScore: s.score,
        grade: s.grade,
        inPlan: inPlan.has(s.objectId)
      };
    });
}

export function editorSaveEntries(planId: string, entries: EntryCmd[]): void {
  const p = planningState.plans.find(x => x.id === planId);
  if (!p) throw new Error('AUD-PLAN-404 审计计划不存在');
  if (p.status === 'PUBLISHED') throw new Error('AUD-PLAN-409 已发布计划只读，不可编辑条目');
  // R-PLN-002：条目起止日期合法；合计工时不得超过可用工时 110%
  const dateIssues = planEntryDateIssues(entries as PlanEntriesLike[]);
  if (dateIssues.length) throw new Error(`R-PLN-002 ${dateIssues[0]}`);
  const hours = planHoursExceeded(entries, p.budgetHours);
  if (hours.exceeded) {
    throw new Error(
      `R-PLN-002 计划条目工时合计 ${hours.total}h 超过可用工时 ${p.budgetHours}h 的 110%（上限 ${hours.limit}h），未保存`
    );
  }
  p.entries = entries.map((e, i) => {
    const o = findObject(e.objectId);
    return {
      id: uid('ENT'),
      objectId: e.objectId,
      objectName: o?.name || e.objectId,
      projectType: e.projectType || '常规审计',
      planHours: Number(e.planHours) || 0,
      startDate: e.startDate,
      endDate: e.endDate,
      team: e.team || '审计一组',
      progress: 0,
      actualHours: 0,
      status: 'NOT_STARTED' as const,
      sort: i
    } as PlanEntry;
  });
}

// ---------------- 计划调整 ----------------

export function adjustList(): PlanAdjust[] {
  return [...planningState.adjusts].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function adjustCreate(cmd: AdjustCmd): string {
  const plan = planningState.plans.find(x => x.id === cmd.planId);
  if (!plan) throw new Error('AUD-PLAN-404 审计计划不存在');
  const reason = (cmd.reason || '').trim();
  if (!reason) throw new Error('AUD-PLAN-400 调整理由不能为空');
  const id = uid('ADJ');
  planningState.adjusts.push({
    id,
    planId: plan.id,
    planName: plan.title,
    applicant: '审计组',
    reason,
    status: 'PENDING',
    opinion: '',
    createdAt: now(),
    diffs: cmd.diffs || []
  });
  return id;
}

export function adjustApprove(id: string, opinion: string): void {
  const a = planningState.adjusts.find(x => x.id === id);
  if (!a) throw new Error('AUD-PLAN-404 调整申请不存在');
  if (a.status !== 'PENDING') throw new Error('AUD-PLAN-409 仅待审批申请可处理');
  if (!opinion.trim()) throw new Error('AUD-PLAN-400 审批意见不能为空');
  a.status = 'APPROVED';
  a.opinion = opinion.trim();
  // R-PLN-002：调整生效后生成新版本快照（版本号 +1），原版本保留只读，diff 可追溯
  const plan = planningState.plans.find(x => x.id === a.planId);
  if (plan) {
    const maxVer = planningState.plans.filter(x => x.year === plan.year).reduce((m, x) => Math.max(m, x.versionNo), 0);
    const cloned = JSON.parse(JSON.stringify(plan)) as AuditPlan;
    planningState.plans.push({
      ...cloned,
      id: uid('PLN'),
      versionNo: maxVer + 1,
      status: 'PUBLISHED',
      versionDate: dayjs().format('YYYY-MM-DD'),
      remark: `计划调整生效（${a.id}）：${a.reason}`,
      entries: cloned.entries.map(e => ({ ...e, id: uid('ENT') }))
    });
  }
}

export function adjustReject(id: string, opinion: string): void {
  const a = planningState.adjusts.find(x => x.id === id);
  if (!a) throw new Error('AUD-PLAN-404 调整申请不存在');
  if (a.status !== 'PENDING') throw new Error('AUD-PLAN-409 仅待审批申请可处理');
  if (!opinion.trim()) throw new Error('AUD-PLAN-400 驳回意见不能为空');
  a.status = 'REJECTED';
  a.opinion = opinion.trim();
}

/** C04 r3：仅待审批调整单可由申请人撤回删除；已批准/已驳回单保留审批轨迹 */
export function adjustRemove(id: string): void {
  const i = planningState.adjusts.findIndex(x => x.id === id);
  if (i < 0) throw new Error('AUD-PLAN-404 调整申请不存在');
  if (planningState.adjusts[i].status !== 'PENDING')
    throw new Error('AUD-PLAN-409 仅待审批调整单可撤回删除，已处理单据保留审批轨迹');
  planningState.adjusts.splice(i, 1);
}

// ---------------- 执行监控 ----------------

export interface MonitorRow extends PlanEntry {
  planName: string;
  deviationHours: number;
  deviationRate: number;
  level: 'RED' | 'YELLOW' | 'OK';
}

export function monitorRows(): MonitorRow[] {
  const rows: MonitorRow[] = [];
  for (const p of planningState.plans) {
    for (const e of p.entries) {
      const deviationHours = Math.round(e.actualHours - e.planHours * (e.progress / 100));
      const deviationRate = e.planHours > 0 ? Math.round((deviationHours / e.planHours) * 100) : 0;
      let level: MonitorRow['level'] = 'OK';
      const overdueNotStarted = e.status === 'NOT_STARTED' && new Date().getTime() > new Date(e.startDate).getTime();
      if (overdueNotStarted || deviationRate >= 20) {
        level = 'RED';
      } else if (e.progress >= 100 || deviationRate > 0) {
        level = 'YELLOW';
      }
      rows.push({
        ...e,
        planName: p.title,
        deviationHours,
        deviationRate,
        level
      });
    }
  }
  return rows;
}

export function monitorSummary(): {
  total: number;
  done: number;
  inProgress: number;
  completionRate: number;
  planHours: number;
  actualHours: number;
  warn: number;
  red: number;
} {
  const rows = monitorRows();
  const done = rows.filter(r => r.status === 'DONE' || r.progress >= 100).length;
  const inProgress = rows.filter(r => r.status === 'IN_PROGRESS').length;
  const planHours = rows.reduce((a, r) => a + r.planHours, 0);
  const actualHours = rows.reduce((a, r) => a + r.actualHours, 0);
  const red = rows.filter(r => r.level === 'RED').length;
  const warn = rows.filter(r => r.level === 'YELLOW').length;
  return {
    total: rows.length,
    done,
    inProgress,
    completionRate: rows.length ? Math.round((done / rows.length) * 100) : 0,
    planHours,
    actualHours,
    warn,
    red
  };
}

// ---------------- 三年滚动计划 ----------------

export function rollingRows(): Array<
  RollingRow & { objectName: string; category: ObjCategory; required: boolean; riskScore: number }
> {
  return planningState.rolling.map(r => {
    const o = findObject(r.objectId);
    return {
      ...r,
      objectName: o?.name || r.objectId,
      category: o?.category || 'UNIT',
      required: o?.required || false,
      riskScore: o?.riskScore || 0
    };
  });
}

export function rollingToggle(objectId: string, year: string): RollingCell {
  const row = planningState.rolling.find(r => r.objectId === objectId);
  if (!row) throw new Error('AUD-PLAN-404 滚动计划对象不存在');
  const cycle: RollingCell[] = ['NONE', 'PLANNED', 'COVERED', 'OVERDUE'];
  const cur = row.cells[year] || 'NONE';
  const next = cycle[(cycle.indexOf(cur) + 1) % cycle.length];
  row.cells[year] = next;
  return next;
}

export function rollingSummary(): {
  threeYear: number;
  required: number;
  requiredCovered: number;
  coverageRate: number;
} {
  const rows = planningState.rolling;
  const years = ['2026', '2027', '2028'];
  let covered = 0;
  let required = 0;
  let requiredCovered = 0;
  for (const r of rows) {
    const o = findObject(r.objectId);
    const anyCovered = years.some(y => r.cells[y] === 'COVERED' || r.cells[y] === 'PLANNED');
    if (anyCovered) covered += 1;
    if (o?.required) {
      required += 1;
      if (years.some(y => r.cells[y] === 'COVERED' || r.cells[y] === 'PLANNED')) requiredCovered += 1;
    }
  }
  return {
    threeYear: covered,
    required,
    requiredCovered,
    coverageRate: rows.length ? Math.round((covered / rows.length) * 100) : 0
  };
}
