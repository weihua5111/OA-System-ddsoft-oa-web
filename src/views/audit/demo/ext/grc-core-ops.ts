/**
 * 20261225-chenweihua：FE-W30 内控运营（评价报告 / 工作台 / 培训 / 风险报告 / 内控文化 / 内控检查）演示内存库（reactive）。
 * 类型与种子数据内置；演示态登记 / 提交 / 印发 / 报名 / 结班 / 登记问题等操作实时改写本内存库，
 * resetGrcCoreOpsDemo() 复位。页面只经 api/grc-core-ops-ext-api.ts 访问，不直接 import 本模块。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

// ---------------- 枚举与类型 ----------------

export type EvalStatus = 'DRAFT' | 'REVIEWING' | 'ISSUED';
export type WorkTodoType = 'REVIEW' | 'REMEDIATE' | 'ASSESS' | 'CONFIRM';
export type WorkTodoStatus = 'TODO' | 'DONE';
export type TrainingStatus = 'PLANNING' | 'OPEN' | 'IN_PROGRESS' | 'ENDED';
export type RiskReportLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type RiskReportStatus = 'DRAFT' | 'REVIEWED' | 'ISSUED';
export type CultureForm = 'LECTURE' | 'EXHIBITION' | 'COMPETITION' | 'WORKSHOP';
export type CultureStatus = 'PLANNED' | 'HELD' | 'ENDED';
export type InspectStatus = 'PLANNING' | 'ONGOING' | 'DONE';
export type IssueLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type IssueStatus = 'OPEN' | 'RECTIFYING' | 'CLOSED';

export interface EvalChapter {
  title: string;
  summary: string;
}

export interface EvalDefectStats {
  major: number;
  general: number;
  minor: number;
}

export interface EvalReport {
  id: string;
  code: string;
  year: number;
  name: string;
  unit: string;
  status: EvalStatus;
  creatorName: string;
  createdAt: string;
  summary: string;
  chapters: EvalChapter[];
  defects: EvalDefectStats;
}

export interface WorkTodo {
  id: string;
  type: WorkTodoType;
  title: string;
  source: string;
  dueDate: string;
  status: WorkTodoStatus;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
}

export interface WorkAnnouncement {
  id: string;
  title: string;
  dept: string;
  date: string;
  content: string;
}

export interface WorkCalendarEvent {
  date: string;
  title: string;
  dept: string;
}

export interface TrainingCourse {
  name: string;
  hours: number;
  points: number;
}

export interface TrainingStudent {
  name: string;
  dept: string;
  score: number;
}

export interface TrainingSession {
  id: string;
  code: string;
  name: string;
  audience: string;
  instructor: string;
  time: string;
  enrolled: number;
  capacity: number;
  completionRate: number;
  status: TrainingStatus;
  courses: TrainingCourse[];
  students: TrainingStudent[];
}

export interface RiskTopItem {
  rank: number;
  name: string;
  level: RiskReportLevel;
  owner: string;
  measure: string;
}

export interface RiskReport {
  id: string;
  code: string;
  name: string;
  period: string;
  category: string;
  level: RiskReportLevel;
  status: RiskReportStatus;
  summary: string;
  matrix: number[][];
  topRisks: RiskTopItem[];
}

export interface CultureActivity {
  id: string;
  code: string;
  name: string;
  form: CultureForm;
  time: string;
  participants: number;
  status: CultureStatus;
  remark: string;
}

export interface CultureMaterial {
  id: string;
  name: string;
  type: string;
  dept: string;
  views: number;
}

export interface CultureAssess {
  dept: string;
  score: number;
}

export interface InspectIssue {
  id: string;
  problem: string;
  level: IssueLevel;
  status: IssueStatus;
}

export interface InspectTask {
  id: string;
  code: string;
  name: string;
  target: string;
  team: string;
  time: string;
  status: InspectStatus;
  issues: InspectIssue[];
}

export interface EvalReportQuery {
  year?: number;
  status?: EvalStatus;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface WorkTaskQuery {
  type?: WorkTodoType;
  status?: WorkTodoStatus;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface TrainingQuery {
  status?: TrainingStatus;
  audience?: string;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface RiskReportQuery {
  category?: string;
  level?: RiskReportLevel;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface CultureQuery {
  form?: CultureForm;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface InspectQuery {
  status?: InspectStatus;
  year?: number;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}

export interface EvalReportCmd {
  year: number;
  name: string;
  unit: string;
  summary: string;
}

export interface TrainingCmd {
  name: string;
  audience: string;
  instructor: string;
  time: string;
  capacity: number;
}

export interface RiskReportCmd {
  name: string;
  period: string;
  category: string;
  level: RiskReportLevel;
  summary: string;
}

export interface CultureActivityCmd {
  name: string;
  form: CultureForm;
  time: string;
  remark: string;
}

export interface InspectTaskCmd {
  name: string;
  target: string;
  team: string;
  time: string;
}

export interface InspectIssueCmd {
  problem: string;
  level: IssueLevel;
}

// ---------------- 种子 ----------------

const seedEvalReports = (): EvalReport[] => [
  {
    id: 'EVR-01',
    code: 'RPT-EVR-2026-01',
    year: 2026,
    name: '2026 年度内部控制评价报告（中期）',
    unit: '内控合规部',
    status: 'REVIEWING',
    creatorName: '周明哲',
    createdAt: '2026-07-15 09:30',
    summary: '中期评价覆盖采购、资金、工程项目三类核心流程，识别一般缺陷若干，重要缺陷已纳入整改专项跟踪。',
    chapters: [
      { title: '评价工作概述', summary: '说明评价范围、依据、方法与抽样口径。' },
      { title: '内控体系健全性评价', summary: '对照内控基本规范评价组织、制度、流程与控制措施完整性。' },
      { title: '内控运行有效性评价', summary: '基于穿行测试与控制测试结果评价关键控制运行有效性。' },
      { title: '缺陷认定与整改安排', summary: '列示缺陷分级、责任部门与整改时限。' }
    ],
    defects: { major: 0, general: 4, minor: 7 }
  },
  {
    id: 'EVR-02',
    code: 'RPT-EVR-2025-01',
    year: 2025,
    name: '2025 年度内部控制评价报告',
    unit: '内控合规部',
    status: 'ISSUED',
    creatorName: '周明哲',
    createdAt: '2025-12-18 14:20',
    summary: '年度评价结论为内控体系健全、运行总体有效；未发现重大缺陷，重要缺陷两项已完成整改销项。',
    chapters: [
      { title: '评价工作概述', summary: '说明年度评价范围、依据、方法与抽样口径。' },
      { title: '内控体系健全性评价', summary: '评价制度、流程、岗位与授权安排完整性。' },
      { title: '内控运行有效性评价', summary: '评价关键控制运行有效性与测试结论。' },
      { title: '缺陷认定与整改闭环', summary: '列示缺陷分级、整改措施与销项验证结果。' }
    ],
    defects: { major: 0, general: 2, minor: 5 }
  },
  {
    id: 'EVR-03',
    code: 'RPT-EVR-2026-02',
    year: 2026,
    name: '子企业内控评价专项报告（装备制造板块）',
    unit: '中能建设装备制造有限公司',
    status: 'DRAFT',
    creatorName: '任丽娟',
    createdAt: '2026-11-02 10:05',
    summary: '针对装备制造板块生产、采购与存货环节开展专项评价，底稿待补充复核。',
    chapters: [
      { title: '专项评价范围', summary: '说明生产、采购、存货与仓储环节评价范围。' },
      { title: '控制测试结论', summary: '汇总样本测试结果与控制有效性判断。' },
      { title: '问题与改进建议', summary: '列示识别问题及改进建议。' }
    ],
    defects: { major: 0, general: 2, minor: 3 }
  },
  {
    id: 'EVR-04',
    code: 'RPT-EVR-2026-03',
    year: 2026,
    name: '工程项目分包环节内控评价专项报告',
    unit: '工程管理部',
    status: 'DRAFT',
    creatorName: '崔国栋',
    createdAt: '2026-11-10 16:40',
    summary: '围绕分包商准入、合同签订与计量结算环节开展评价，待补充现场检查底稿。',
    chapters: [
      { title: '专项评价背景', summary: '说明分包环节风险关注点与评价依据。' },
      { title: '流程与控制评价', summary: '评价分包准入、比价、结算控制有效性。' },
      { title: '问题清单与建议', summary: '列示问题清单、责任部门与改进建议。' }
    ],
    defects: { major: 1, general: 3, minor: 4 }
  },
  {
    id: 'EVR-05',
    code: 'RPT-EVR-2026-04',
    year: 2026,
    name: '资金与支付环节内控评价专项报告',
    unit: '财务部',
    status: 'ISSUED',
    creatorName: '黄丽华',
    createdAt: '2026-06-25 11:15',
    summary: '资金支付审批与对账控制总体有效，发现一般缺陷两项，已落实整改措施。',
    chapters: [
      { title: '专项评价范围', summary: '说明账户、支付、对账与票据保管环节。' },
      { title: '控制有效性结论', summary: '汇总资金环节关键控制测试结论。' },
      { title: '缺陷与整改', summary: '列示缺陷、整改措施与复核结果。' }
    ],
    defects: { major: 0, general: 2, minor: 2 }
  },
  {
    id: 'EVR-06',
    code: 'RPT-EVR-2026-05',
    year: 2026,
    name: '信息系统权限与数据安全评价专项报告',
    unit: '信息技术部',
    status: 'REVIEWING',
    creatorName: '高建军',
    createdAt: '2026-10-28 09:50',
    summary: '评价系统权限分配、变更管理与日志审计控制，发现权限回收不及时一般缺陷。',
    chapters: [
      { title: '评价范围与方法', summary: '说明账号、角色、变更与日志评价范围。' },
      { title: '权限与变更评价', summary: '汇总权限复核与变更控制测试结论。' },
      { title: '风险提示与建议', summary: '列示数据安全风险提示与改进建议。' }
    ],
    defects: { major: 0, general: 1, minor: 3 }
  },
  {
    id: 'EVR-07',
    code: 'RPT-EVR-2026-06',
    year: 2026,
    name: '采购与招投标环节内控评价专项报告',
    unit: '采购中心',
    status: 'ISSUED',
    creatorName: '何志远',
    createdAt: '2026-05-20 15:30',
    summary: '采购招标流程控制总体有效，供应商准入档案存在一般缺陷，已限期补全。',
    chapters: [
      { title: '专项评价范围', summary: '说明采购方式、评标定标与供应商管理范围。' },
      { title: '控制有效性结论', summary: '汇总采购环节关键控制测试结论。' },
      { title: '缺陷与整改', summary: '列示缺陷、整改措施与复核结果。' }
    ],
    defects: { major: 0, general: 1, minor: 4 }
  },
  {
    id: 'EVR-08',
    code: 'RPT-EVR-2026-07',
    year: 2026,
    name: '2026 年度内部控制评价报告（全年汇总）',
    unit: '内控合规部',
    status: 'DRAFT',
    creatorName: '周明哲',
    createdAt: '2026-12-20 08:40',
    summary: '年度汇总报告编制中，待自评底稿与缺陷统计复核后提交审核。',
    chapters: [
      { title: '评价工作概述', summary: '年度评价范围、依据与方法说明。' },
      { title: '内控体系评价', summary: '健全性与运行有效性评价结论。' },
      { title: '缺陷统计与整改', summary: '缺陷分级统计与整改闭环情况。' }
    ],
    defects: { major: 1, general: 5, minor: 9 }
  }
];

const seedTodos = (): WorkTodo[] => [
  {
    id: 'TODO-01',
    type: 'REVIEW',
    title: '中期内控评价报告审核',
    source: '评价报告 RPT-EVR-2026-01',
    dueDate: '2026-12-28',
    status: 'TODO',
    priority: 'HIGH'
  },
  {
    id: 'TODO-02',
    type: 'REMEDIATE',
    title: '采购供应商准入档案补全',
    source: '检查任务 INS-2026-04',
    dueDate: '2026-12-30',
    status: 'TODO',
    priority: 'MEDIUM'
  },
  {
    id: 'TODO-03',
    type: 'ASSESS',
    title: '子企业风险点年度复评',
    source: '风险台账 RSK-2026-Q4',
    dueDate: '2026-12-26',
    status: 'TODO',
    priority: 'HIGH'
  },
  {
    id: 'TODO-04',
    type: 'CONFIRM',
    title: '资金支付控制测试底稿确认',
    source: '检查任务 INS-2026-02',
    dueDate: '2026-12-27',
    status: 'TODO',
    priority: 'MEDIUM'
  },
  {
    id: 'TODO-05',
    type: 'REMEDIATE',
    title: '系统离职账号权限回收复核',
    source: '专项评价 EVR-2026-05',
    dueDate: '2026-12-29',
    status: 'TODO',
    priority: 'LOW'
  },
  {
    id: 'TODO-06',
    type: 'REVIEW',
    title: '风险报告（四季度）复核',
    source: '风险报告 RR-2026-04',
    dueDate: '2026-12-25',
    status: 'DONE',
    priority: 'MEDIUM'
  },
  {
    id: 'TODO-07',
    type: 'CONFIRM',
    title: '内控培训签到与成绩确认',
    source: '培训班 TRN-2026-03',
    dueDate: '2026-12-18',
    status: 'DONE',
    priority: 'LOW'
  },
  {
    id: 'TODO-08',
    type: 'ASSESS',
    title: '工程项目分包风险补充评估',
    source: '风险报告 RR-2026-03',
    dueDate: '2026-12-22',
    status: 'DONE',
    priority: 'MEDIUM'
  }
];

const seedAnnouncements = (): WorkAnnouncement[] => [
  {
    id: 'ANN-01',
    title: '2026 年度内控自评工作安排',
    dept: '内控合规部',
    date: '2026-12-10',
    content: '请各部门及子企业于 12 月 31 日前完成自评问卷填报，缺陷事项逐条登记责任人与整改时限。'
  },
  {
    id: 'ANN-02',
    title: '制度立改废征求意见通知',
    dept: '内控合规部',
    date: '2026-12-05',
    content: '现行制度清单与修订草案已发布，各部门可在 12 月 25 日前反馈意见。'
  },
  {
    id: 'ANN-03',
    title: '内控合规培训报名提醒',
    dept: '人力资源部',
    date: '2026-12-02',
    content: '关键岗位分层培训第三期开放报名，培训记录纳入岗位合规档案。'
  },
  {
    id: 'ANN-04',
    title: '重大风险应对方案复核要求',
    dept: '内控合规部',
    date: '2026-11-28',
    content: '请风险责任人按季度更新应对措施落地情况，超期事项自动升级至审计与风险委员会。'
  }
];

const seedCalendar = (): WorkCalendarEvent[] => [
  { date: '2026-12-26', title: '子企业风险点复评截止', dept: '内控合规部' },
  { date: '2026-12-28', title: '中期评价报告提交审核', dept: '内控合规部' },
  { date: '2026-12-30', title: '供应商准入档案整改复核', dept: '采购中心' },
  { date: '2027-01-08', title: '年度评价报告委员会审议', dept: '审计与风险委员会' },
  { date: '2027-01-15', title: '内控 KPI 年度数据汇总', dept: '内控合规部' }
];

const seedTrainings = (): TrainingSession[] => [
  {
    id: 'TRN-01',
    code: 'TRN-2026-01',
    name: '内控体系建设与手册解读（第一期）',
    audience: '各部门内控联络员',
    instructor: '周明哲',
    time: '2026-03-15 09:30',
    enrolled: 36,
    capacity: 40,
    completionRate: 92,
    status: 'ENDED',
    courses: [
      { name: '内控基本规范要点', hours: 3, points: 2 },
      { name: '手册条目与控制矩阵解读', hours: 2, points: 1 }
    ],
    students: [
      { name: '李静怡', dept: '内控合规部', score: 94 },
      { name: '林国栋', dept: '财务部', score: 88 },
      { name: '许文静', dept: '采购中心', score: 91 }
    ]
  },
  {
    id: 'TRN-02',
    code: 'TRN-2026-02',
    name: '采购与招投标合规专题培训',
    audience: '采购、工程、法务岗位',
    instructor: '何志远',
    time: '2026-05-22 14:00',
    enrolled: 28,
    capacity: 30,
    completionRate: 86,
    status: 'ENDED',
    courses: [
      { name: '招投标合规红线', hours: 2.5, points: 2 },
      { name: '围标串标线索识别', hours: 1.5, points: 1 }
    ],
    students: [
      { name: '许文静', dept: '采购中心', score: 90 },
      { name: '段永强', dept: '装备制造公司', score: 82 }
    ]
  },
  {
    id: 'TRN-03',
    code: 'TRN-2026-03',
    name: '资金支付与授权审批合规培训',
    audience: '财务、资金与审批岗位',
    instructor: '黄丽华',
    time: '2026-09-18 09:30',
    enrolled: 22,
    capacity: 30,
    completionRate: 78,
    status: 'ENDED',
    courses: [
      { name: '资金支付不相容分离控制', hours: 2, points: 1 },
      { name: '授权额度与越权处理', hours: 2, points: 1 }
    ],
    students: [
      { name: '林国栋', dept: '财务部', score: 93 },
      { name: '潘晓燕', dept: '第一工程公司', score: 85 }
    ]
  },
  {
    id: 'TRN-04',
    code: 'TRN-2026-04',
    name: '风险辨识与评估方法工作坊',
    audience: '各部门风险责任人',
    instructor: '郑海峰',
    time: '2026-12-20 14:00',
    enrolled: 31,
    capacity: 35,
    completionRate: 60,
    status: 'IN_PROGRESS',
    courses: [
      { name: '风险分类与打分方法', hours: 3, points: 2 },
      { name: '应对策略选择与跟踪', hours: 1.5, points: 1 }
    ],
    students: [
      { name: '吴倩', dept: '内控合规部', score: 89 },
      { name: '侯伟', dept: '科技公司', score: 84 }
    ]
  },
  {
    id: 'TRN-05',
    code: 'TRN-2026-05',
    name: '信息系统权限与数据安全培训',
    audience: '信息技术与关键业务系统岗位',
    instructor: '高建军',
    time: '2027-01-10 09:30',
    enrolled: 12,
    capacity: 25,
    completionRate: 0,
    status: 'OPEN',
    courses: [
      { name: '权限申请与回收控制', hours: 2, points: 1 },
      { name: '日志审计与数据安全要求', hours: 2, points: 1 }
    ],
    students: []
  },
  {
    id: 'TRN-06',
    code: 'TRN-2026-06',
    name: '新员工内控合规岗前课程',
    audience: '年度新入职员工',
    instructor: '罗晓梅',
    time: '2027-01-18 14:00',
    enrolled: 0,
    capacity: 60,
    completionRate: 0,
    status: 'PLANNING',
    courses: [{ name: '内控合规基础与行为准则', hours: 2, points: 1 }],
    students: []
  },
  {
    id: 'TRN-07',
    code: 'TRN-2026-07',
    name: '合同与用印合规专题培训',
    audience: '法务、采购与业务对接岗位',
    instructor: '宋佳琪',
    time: '2026-10-26 14:00',
    enrolled: 26,
    capacity: 28,
    completionRate: 90,
    status: 'ENDED',
    courses: [
      { name: '合同审查要点与风险条款', hours: 2.5, points: 2 },
      { name: '用印审批与授权委托', hours: 1.5, points: 1 }
    ],
    students: [
      { name: '宋佳琪', dept: '法务部', score: 95 },
      { name: '何志远', dept: '采购中心', score: 87 }
    ]
  },
  {
    id: 'TRN-08',
    code: 'TRN-2026-08',
    name: '舞弊风险防范与举报渠道培训',
    audience: '关键岗位与廉洁风险岗位',
    instructor: '李静怡',
    time: '2027-02-05 09:30',
    enrolled: 0,
    capacity: 40,
    completionRate: 0,
    status: 'PLANNING',
    courses: [{ name: '舞弊情景识别与举报保护机制', hours: 2, points: 1 }],
    students: []
  }
];

const seedRiskReports = (): RiskReport[] => [
  {
    id: 'RR-01',
    code: 'RR-2026-Q3',
    name: '2026 年第三季度风险报告',
    period: '2026 年第三季度',
    category: '综合风险',
    level: 'HIGH',
    status: 'ISSUED',
    summary: '本季度整体风险水平可控，工程项目分包与资金支付环节需重点关注，重大风险应对措施按计划推进。',
    matrix: [
      [0, 0, 1, 0, 0],
      [0, 2, 1, 1, 0],
      [1, 1, 2, 1, 1],
      [0, 1, 1, 2, 1],
      [0, 0, 1, 1, 2]
    ],
    topRisks: [
      {
        rank: 1,
        name: '工程项目分包商资质与比价风险',
        level: 'HIGH',
        owner: '工程管理部 · 崔国栋',
        measure: '复核分包准入名单与比价记录，限期补全现场签证底稿。'
      },
      {
        rank: 2,
        name: '大额支付审批与对账风险',
        level: 'HIGH',
        owner: '财务部 · 黄丽华',
        measure: '落实大额支付双人复核，强化银企对账与票据保管稽核。'
      },
      {
        rank: 3,
        name: '供应商廉洁与关联交易风险',
        level: 'MEDIUM',
        owner: '采购中心 · 何志远',
        measure: '完善供应商廉洁承诺与关联关系申报记录。'
      },
      {
        rank: 4,
        name: '系统权限回收不及时风险',
        level: 'MEDIUM',
        owner: '信息技术部 · 高建军',
        measure: '按季度复核权限清单，离职账号即时回收。'
      },
      {
        rank: 5,
        name: '子企业内控覆盖不足风险',
        level: 'LOW',
        owner: '内控合规部 · 周明哲',
        measure: '推进子企业制度对照核查与本级自评。'
      }
    ]
  },
  {
    id: 'RR-02',
    code: 'RR-2026-Q4',
    name: '2026 年第四季度风险报告',
    period: '2026 年第四季度',
    category: '综合风险',
    level: 'MEDIUM',
    status: 'REVIEWED',
    summary: '四季度风险整体趋稳，重大风险应对措施落地率持续提升，待复核后印发。',
    matrix: [
      [0, 1, 0, 0, 0],
      [1, 1, 1, 0, 0],
      [0, 2, 1, 1, 0],
      [0, 1, 1, 1, 0],
      [0, 0, 0, 1, 1]
    ],
    topRisks: [
      {
        rank: 1,
        name: '年末资金结算与支付高峰风险',
        level: 'MEDIUM',
        owner: '财务部 · 黄丽华',
        measure: '加强年末支付审核与对账复核。'
      },
      {
        rank: 2,
        name: '分包结算资料不完整风险',
        level: 'MEDIUM',
        owner: '工程管理部 · 崔国栋',
        measure: '补齐计量结算与现场签证支撑材料。'
      },
      {
        rank: 3,
        name: '合同与用印合规风险',
        level: 'MEDIUM',
        owner: '法务部 · 宋佳琪',
        measure: '复核合同会签与用印登记记录。'
      },
      {
        rank: 4,
        name: '关键岗位轮岗交接风险',
        level: 'LOW',
        owner: '人力资源部 · 罗晓梅',
        measure: '核对关键岗位轮岗与交接监交记录。'
      },
      {
        rank: 5,
        name: '数据安全与访问越权风险',
        level: 'LOW',
        owner: '信息技术部 · 高建军',
        measure: '复核系统权限与访问日志。'
      }
    ]
  },
  {
    id: 'RR-03',
    code: 'RR-2026-03',
    name: '工程项目分包风险专项报告',
    period: '2026 年 7 月',
    category: '工程建设风险',
    level: 'HIGH',
    status: 'ISSUED',
    summary: '专项排查分包商准入、合同签订与结算环节风险，识别重要问题两项，已纳入整改专项。',
    matrix: [
      [0, 0, 0, 1, 0],
      [0, 1, 1, 1, 0],
      [0, 1, 2, 1, 1],
      [0, 0, 2, 1, 1],
      [0, 0, 1, 1, 2]
    ],
    topRisks: [
      {
        rank: 1,
        name: '分包商资质审核不到位风险',
        level: 'HIGH',
        owner: '工程管理部 · 崔国栋',
        measure: '重新复核分包商资质与信用档案。'
      },
      {
        rank: 2,
        name: '分包比价与定标依据不足风险',
        level: 'HIGH',
        owner: '采购中心 · 何志远',
        measure: '补全比价记录与定标审批依据。'
      },
      {
        rank: 3,
        name: '计量结算签证滞后风险',
        level: 'MEDIUM',
        owner: '工程管理部 · 段永强',
        measure: '限期补齐现场签证与结算底稿。'
      }
    ]
  },
  {
    id: 'RR-04',
    code: 'RR-2026-04',
    name: '资金与财务风险专项报告',
    period: '2026 年 6 月',
    category: '财务风险',
    level: 'MEDIUM',
    status: 'ISSUED',
    summary: '资金支付、对账与税务环节风险总体可控，一般缺陷已落实整改。',
    matrix: [
      [0, 1, 0, 0, 0],
      [1, 1, 0, 1, 0],
      [0, 1, 1, 1, 0],
      [0, 0, 1, 1, 0],
      [0, 0, 0, 0, 1]
    ],
    topRisks: [
      {
        rank: 1,
        name: '大额支付审批风险',
        level: 'MEDIUM',
        owner: '财务部 · 黄丽华',
        measure: '落实双人复核与支付分级授权。'
      },
      {
        rank: 2,
        name: '银企对账不及时风险',
        level: 'LOW',
        owner: '财务部 · 林国栋',
        measure: '规范对账周期与差异处理记录。'
      }
    ]
  },
  {
    id: 'RR-05',
    code: 'RR-2026-05',
    name: '合规与法律风险专项报告',
    period: '2026 年 5 月',
    category: '合规风险',
    level: 'MEDIUM',
    status: 'ISSUED',
    summary: '合同、关联交易与用工合规风险总体可控，已完成合规要点核对。',
    matrix: [
      [1, 0, 0, 0, 0],
      [0, 1, 1, 0, 0],
      [0, 1, 1, 0, 0],
      [0, 0, 1, 1, 0],
      [0, 0, 0, 0, 0]
    ],
    topRisks: [
      {
        rank: 1,
        name: '关联交易定价依据不足风险',
        level: 'MEDIUM',
        owner: '法务部 · 宋佳琪',
        measure: '补充比价与定价依据后再履行决策程序。'
      },
      {
        rank: 2,
        name: '劳动合同与用工争议风险',
        level: 'LOW',
        owner: '人力资源部 · 罗晓梅',
        measure: '核对劳动合同签署与岗位交接记录。'
      }
    ]
  },
  {
    id: 'RR-06',
    code: 'RR-2026-06',
    name: '信息系统与数据安全风险专项报告',
    period: '2026 年 10 月',
    category: '信息风险',
    level: 'LOW',
    status: 'REVIEWED',
    summary: '系统权限与数据访问风险较低，权限回收不及时问题已列入整改。',
    matrix: [
      [1, 1, 0, 0, 0],
      [1, 1, 0, 0, 0],
      [0, 1, 1, 0, 0],
      [0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0]
    ],
    topRisks: [
      {
        rank: 1,
        name: '离职账号权限残留风险',
        level: 'LOW',
        owner: '信息技术部 · 高建军',
        measure: '即时回收离职账号并复核权限清单。'
      },
      {
        rank: 2,
        name: '系统变更记录不完整风险',
        level: 'LOW',
        owner: '信息技术部 · 高建军',
        measure: '完善变更评审与上线验证记录。'
      }
    ]
  },
  {
    id: 'RR-07',
    code: 'RR-2026-07',
    name: '2026 年上半年综合风险报告',
    period: '2026 年上半年',
    category: '综合风险',
    level: 'MEDIUM',
    status: 'ISSUED',
    summary: '上半年风险辨识与评估按计划完成，重大风险均有缓解控制措施与责任人。',
    matrix: [
      [0, 1, 1, 0, 0],
      [1, 1, 1, 1, 0],
      [0, 2, 1, 1, 0],
      [0, 1, 1, 1, 0],
      [0, 0, 0, 1, 1]
    ],
    topRisks: [
      {
        rank: 1,
        name: '采购招标围标串标风险',
        level: 'MEDIUM',
        owner: '采购中心 · 何志远',
        measure: '强化评标回避与线索识别控制。'
      },
      {
        rank: 2,
        name: '子企业内控执行偏差风险',
        level: 'MEDIUM',
        owner: '内控合规部 · 周明哲',
        measure: '推进子企业制度对照与自评整改。'
      },
      {
        rank: 3,
        name: '存货与生产环节运营风险',
        level: 'LOW',
        owner: '装备制造公司 · 段永强',
        measure: '完善存货盘点与出入库记录。'
      }
    ]
  },
  {
    id: 'RR-08',
    code: 'RR-2027-01',
    name: '2027 年度风险展望报告（初稿）',
    period: '2027 年度展望',
    category: '战略风险',
    level: 'MEDIUM',
    status: 'DRAFT',
    summary: '结合年度规划与外部环境变化梳理次年重点关注风险，报告初稿待补充评估数据。',
    matrix: [
      [0, 0, 1, 0, 0],
      [0, 1, 0, 0, 0],
      [1, 0, 1, 1, 0],
      [0, 0, 1, 0, 0],
      [0, 0, 0, 0, 0]
    ],
    topRisks: [
      {
        rank: 1,
        name: '新业务模式合规适配风险',
        level: 'MEDIUM',
        owner: '内控合规部 · 周明哲',
        measure: '前置评估新业务合规要点与控制需求。'
      },
      {
        rank: 2,
        name: '外部政策与监管变化风险',
        level: 'LOW',
        owner: '法务部 · 宋佳琪',
        measure: '跟踪法规变更影响并及时更新制度。'
      }
    ]
  }
];

const seedActivities = (): CultureActivity[] => [
  {
    id: 'ACT-01',
    code: 'ACT-2026-01',
    name: '内控合规主题宣讲会（上半年）',
    form: 'LECTURE',
    time: '2026-04-12 14:00',
    participants: 86,
    status: 'HELD',
    remark: '面向中层及关键岗位，解读内控基本规范与典型案例。'
  },
  {
    id: 'ACT-02',
    code: 'ACT-2026-02',
    name: '内控知识竞赛（线上答题）',
    form: 'COMPETITION',
    time: '2026-06-20 09:00',
    participants: 214,
    status: 'HELD',
    remark: '覆盖制度、授权、不相容分离等知识点。'
  },
  {
    id: 'ACT-03',
    code: 'ACT-2026-03',
    name: '风险案例警示教育展览',
    form: 'EXHIBITION',
    time: '2026-09-15 10:00',
    participants: 132,
    status: 'HELD',
    remark: '展列采购、资金、用工环节典型警示案例。'
  },
  {
    id: 'ACT-04',
    code: 'ACT-2026-04',
    name: '流程与控制工作坊（采购专题）',
    form: 'WORKSHOP',
    time: '2026-10-28 14:00',
    participants: 24,
    status: 'HELD',
    remark: '共创采购流程风险点与控制改进建议。'
  },
  {
    id: 'ACT-05',
    code: 'ACT-2026-05',
    name: '内控合规文化月启动仪式',
    form: 'LECTURE',
    time: '2026-12-08 10:30',
    participants: 64,
    status: 'HELD',
    remark: '发布年度文化活动安排与合规承诺倡议。'
  },
  {
    id: 'ACT-06',
    code: 'ACT-2026-06',
    name: '廉洁与舞弊防范专题讲座',
    form: 'LECTURE',
    time: '2027-01-12 14:00',
    participants: 0,
    status: 'PLANNED',
    remark: '面向廉洁风险岗位，邀请外部专家授课。'
  },
  {
    id: 'ACT-07',
    code: 'ACT-2026-07',
    name: '内控改进建议征集活动',
    form: 'COMPETITION',
    time: '2027-02-20 09:00',
    participants: 0,
    status: 'PLANNED',
    remark: '面向全员征集流程与控制改进建议并评选奖励。'
  },
  {
    id: 'ACT-08',
    code: 'ACT-2026-08',
    name: '子企业内控文化交流座谈',
    form: 'WORKSHOP',
    time: '2027-03-10 14:00',
    participants: 0,
    status: 'PLANNED',
    remark: '组织子企业内控专员交流实践经验与问题。'
  }
];

const seedMaterials = (): CultureMaterial[] => [
  { id: 'MAT-01', name: '内控合规手册（员工读本）', type: '读本', dept: '内控合规部', views: 486 },
  { id: 'MAT-02', name: '典型风险案例汇编（2026 版）', type: '案例集', dept: '内控合规部', views: 372 },
  { id: 'MAT-03', name: '授权审批与不相容分离图解', type: '图解', dept: '内控合规部', views: 298 },
  { id: 'MAT-04', name: '采购合规要点须知', type: '须知', dept: '采购中心', views: 215 },
  { id: 'MAT-05', name: '资金支付合规操作指引', type: '指引', dept: '财务部', views: 264 },
  { id: 'MAT-06', name: '内控合规承诺函（模板）', type: '模板', dept: '人力资源部', views: 176 },
  { id: 'MAT-07', name: '风险辨识与评估方法微课', type: '微课', dept: '内控合规部', views: 341 },
  { id: 'MAT-08', name: '合同与用印合规提示卡', type: '提示卡', dept: '法务部', views: 198 }
];

const seedAssess = (): CultureAssess[] => [
  { dept: '内控合规部', score: 92 },
  { dept: '财务部', score: 86 },
  { dept: '采购中心', score: 83 },
  { dept: '人力资源部', score: 88 },
  { dept: '信息技术部', score: 81 },
  { dept: '法务部', score: 89 },
  { dept: '工程管理部', score: 78 },
  { dept: '装备制造公司', score: 74 }
];

const seedInspect = (): InspectTask[] => [
  {
    id: 'INS-01',
    code: 'INS-2026-01',
    name: '资金支付环节内控检查',
    target: '财务部及所属单位资金岗位',
    team: '内控合规部 · 检查一组',
    time: '2026-03-10 至 2026-03-25',
    status: 'DONE',
    issues: [
      { id: 'ISS-01', problem: '部分支付凭证缺少复核签字记录', level: 'MEDIUM', status: 'CLOSED' },
      { id: 'ISS-02', problem: '银企对账差异处理留痕不完整', level: 'LOW', status: 'CLOSED' }
    ]
  },
  {
    id: 'INS-02',
    code: 'INS-2026-02',
    name: '采购与招投标专项检查',
    target: '采购中心及工程项目采购岗位',
    team: '内控合规部 · 检查二组',
    time: '2026-05-08 至 2026-05-28',
    status: 'DONE',
    issues: [
      { id: 'ISS-03', problem: '个别供应商准入档案缺少信用评价记录', level: 'MEDIUM', status: 'CLOSED' },
      { id: 'ISS-04', problem: '评标回避声明签署不完整', level: 'LOW', status: 'CLOSED' }
    ]
  },
  {
    id: 'INS-03',
    code: 'INS-2026-03',
    name: '信息系统权限与数据安全检查',
    target: '信息技术部及关键业务系统管理员',
    team: '内控合规部 · 检查三组',
    time: '2026-08-12 至 2026-08-26',
    status: 'DONE',
    issues: [
      { id: 'ISS-05', problem: '离职人员账号权限未及时回收', level: 'MEDIUM', status: 'CLOSED' },
      { id: 'ISS-06', problem: '系统变更上线验证记录不完整', level: 'LOW', status: 'RECTIFYING' }
    ]
  },
  {
    id: 'INS-04',
    code: 'INS-2026-04',
    name: '供应商准入与合同履行检查',
    target: '采购中心、法务部及相关业务部门',
    team: '内控合规部 · 检查二组',
    time: '2026-11-05 至 2026-11-25',
    status: 'ONGOING',
    issues: [
      { id: 'ISS-07', problem: '部分供应商廉洁承诺函未归档', level: 'MEDIUM', status: 'RECTIFYING' },
      { id: 'ISS-08', problem: '合同履约台账更新不及时', level: 'LOW', status: 'OPEN' }
    ]
  },
  {
    id: 'INS-05',
    code: 'INS-2026-05',
    name: '工程项目分包与结算检查',
    target: '工程管理部及装备制造公司',
    team: '内控合规部 · 检查一组',
    time: '2026-11-20 至 2026-12-18',
    status: 'ONGOING',
    issues: [
      { id: 'ISS-09', problem: '分包商比价记录与定标依据不足', level: 'HIGH', status: 'RECTIFYING' },
      { id: 'ISS-10', problem: '现场签证与结算底稿滞后', level: 'MEDIUM', status: 'OPEN' },
      { id: 'ISS-11', problem: '分包准入资质复核记录缺失', level: 'MEDIUM', status: 'OPEN' }
    ]
  },
  {
    id: 'INS-06',
    code: 'INS-2026-06',
    name: '子企业内控体系落地检查',
    target: '三家所属子企业',
    team: '内控合规部 · 检查三组',
    time: '2026-12-01 至 2026-12-20',
    status: 'ONGOING',
    issues: [{ id: 'ISS-12', problem: '子企业本级风险评估记录不完整', level: 'MEDIUM', status: 'OPEN' }]
  },
  {
    id: 'INS-07',
    code: 'INS-2026-07',
    name: '合同与用印管理专项检查',
    target: '法务部及合同对接岗位',
    team: '内控合规部 · 检查二组',
    time: '2027-01-10 至 2027-01-24',
    status: 'PLANNING',
    issues: []
  },
  {
    id: 'INS-08',
    code: 'INS-2026-08',
    name: '关键岗位轮岗与交接检查',
    target: '人力资源部及关键岗位所在部门',
    team: '内控合规部 · 检查三组',
    time: '2027-02-06 至 2027-02-20',
    status: 'PLANNING',
    issues: []
  }
];

// ---------------- 状态与复位 ----------------

export const grcCoreOpsState = reactive({
  evalReports: [] as EvalReport[],
  todos: [] as WorkTodo[],
  announcements: [] as WorkAnnouncement[],
  calendar: [] as WorkCalendarEvent[],
  trainings: [] as TrainingSession[],
  riskReports: [] as RiskReport[],
  activities: [] as CultureActivity[],
  materials: [] as CultureMaterial[],
  assessments: [] as CultureAssess[],
  inspectTasks: [] as InspectTask[]
});

export function resetGrcCoreOpsDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  grcCoreOpsState.evalReports = clone(seedEvalReports());
  grcCoreOpsState.todos = clone(seedTodos());
  grcCoreOpsState.announcements = clone(seedAnnouncements());
  grcCoreOpsState.calendar = clone(seedCalendar());
  grcCoreOpsState.trainings = clone(seedTrainings());
  grcCoreOpsState.riskReports = clone(seedRiskReports());
  grcCoreOpsState.activities = clone(seedActivities());
  grcCoreOpsState.materials = clone(seedMaterials());
  grcCoreOpsState.assessments = clone(seedAssess());
  grcCoreOpsState.inspectTasks = clone(seedInspect());
}

resetGrcCoreOpsDemo();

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

let seq = 3000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

// ---------------- 评价报告 ----------------

export function evalReportPage(query: EvalReportQuery): PageData<EvalReport> {
  const text = kw(query.keyword);
  const scope = grcCoreOpsState.evalReports.filter(r => {
    if (query.year && r.year !== Number(query.year)) return false;
    if (query.status && r.status !== query.status) return false;
    if (text) {
      const hit = [r.code, r.name, r.unit, r.summary].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function evalReportDetail(id: string): EvalReport {
  const r = grcCoreOpsState.evalReports.find(x => x.id === id || x.code === id);
  if (!r) throw new Error('AUD-GRC-404 评价报告不存在');
  return JSON.parse(JSON.stringify(r)) as EvalReport;
}

export function evalReportCreate(cmd: EvalReportCmd): string {
  if (!cmd.name.trim()) throw new Error('请填写报告名称');
  const id = uid('EVR');
  grcCoreOpsState.evalReports.unshift({
    id,
    code: `RPT-EVR-${cmd.year}-${String(grcCoreOpsState.evalReports.length + 1).padStart(2, '0')}`,
    year: Number(cmd.year) || 2026,
    name: cmd.name.trim(),
    unit: cmd.unit.trim() || '内控合规部',
    status: 'DRAFT',
    creatorName: '当前用户',
    createdAt: dayjs().format('YYYY-MM-DD HH:mm'),
    summary: cmd.summary.trim(),
    chapters: [{ title: '评价工作概述', summary: '报告编制中，章节摘要待补充。' }],
    defects: { major: 0, general: 0, minor: 0 }
  });
  return id;
}

export function evalReportSubmitReview(id: string): void {
  const r = grcCoreOpsState.evalReports.find(x => x.id === id || x.code === id);
  if (!r) throw new Error('AUD-GRC-404 评价报告不存在');
  if (r.status !== 'DRAFT') throw new Error('仅草稿状态报告可提交审核');
  r.status = 'REVIEWING';
}

export function evalReportIssue(id: string): void {
  const r = grcCoreOpsState.evalReports.find(x => x.id === id || x.code === id);
  if (!r) throw new Error('AUD-GRC-404 评价报告不存在');
  if (r.status !== 'REVIEWING') throw new Error('仅审核中状态报告可印发');
  r.status = 'ISSUED';
}

// ---------------- 工作台 ----------------

export function workTodos(): WorkTodo[] {
  return JSON.parse(JSON.stringify(grcCoreOpsState.todos)) as WorkTodo[];
}

export function workTaskPage(query: WorkTaskQuery): PageData<WorkTodo> {
  const text = kw(query.keyword);
  const scope = grcCoreOpsState.todos.filter(t => {
    if (query.type && t.type !== query.type) return false;
    if (query.status && t.status !== query.status) return false;
    if (text) {
      const hit = [t.title, t.source].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function workAnnouncements(): WorkAnnouncement[] {
  return JSON.parse(JSON.stringify(grcCoreOpsState.announcements)) as WorkAnnouncement[];
}

export function workCalendar(): WorkCalendarEvent[] {
  return JSON.parse(JSON.stringify(grcCoreOpsState.calendar)) as WorkCalendarEvent[];
}

export function workTodoDone(id: string): void {
  const t = grcCoreOpsState.todos.find(x => x.id === id);
  if (!t) throw new Error('AUD-GRC-404 待办事项不存在');
  t.status = t.status === 'DONE' ? 'TODO' : 'DONE';
}

// ---------------- 培训 ----------------

export function trainingPage(query: TrainingQuery): PageData<TrainingSession> {
  const text = kw(query.keyword);
  const scope = grcCoreOpsState.trainings.filter(t => {
    if (query.status && t.status !== query.status) return false;
    if (query.audience && t.audience !== query.audience) return false;
    if (text) {
      const hit = [t.code, t.name, t.audience, t.instructor].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function trainingDetail(id: string): TrainingSession {
  const t = grcCoreOpsState.trainings.find(x => x.id === id || x.code === id);
  if (!t) throw new Error('AUD-GRC-404 培训班次不存在');
  return JSON.parse(JSON.stringify(t)) as TrainingSession;
}

export function trainingAudienceOptions(): string[] {
  return [...new Set(grcCoreOpsState.trainings.map(t => t.audience))].sort();
}

export function trainingCreate(cmd: TrainingCmd): string {
  if (!cmd.name.trim()) throw new Error('请填写班次名称');
  if (!cmd.time) throw new Error('请选择培训时间');
  const id = uid('TRN');
  grcCoreOpsState.trainings.unshift({
    id,
    code: `TRN-2026-${String(grcCoreOpsState.trainings.length + 1).padStart(2, '0')}`,
    name: cmd.name.trim(),
    audience: cmd.audience.trim() || '未指定对象',
    instructor: cmd.instructor.trim() || '未指定讲师',
    time: cmd.time,
    enrolled: 0,
    capacity: Math.max(1, Number(cmd.capacity) || 30),
    completionRate: 0,
    status: 'OPEN',
    courses: [{ name: '内控合规课程（待定）', hours: 2, points: 1 }],
    students: []
  });
  return id;
}

export function trainingEnroll(id: string): void {
  const t = grcCoreOpsState.trainings.find(x => x.id === id || x.code === id);
  if (!t) throw new Error('AUD-GRC-404 培训班次不存在');
  if (t.status === 'ENDED') throw new Error('班次已结班，无法报名');
  if (t.enrolled >= t.capacity) throw new Error('报名名额已满');
  t.enrolled += 1;
  if (t.status === 'PLANNING') t.status = 'OPEN';
}

export function trainingClose(id: string): void {
  const t = grcCoreOpsState.trainings.find(x => x.id === id || x.code === id);
  if (!t) throw new Error('AUD-GRC-404 培训班次不存在');
  if (t.status === 'ENDED') throw new Error('班次已结班');
  t.status = 'ENDED';
  t.completionRate = Math.min(100, Math.max(t.completionRate, 85));
}

// ---------------- 风险报告 ----------------

export function riskReportPage(query: RiskReportQuery): PageData<RiskReport> {
  const text = kw(query.keyword);
  const scope = grcCoreOpsState.riskReports.filter(r => {
    if (query.category && r.category !== query.category) return false;
    if (query.level && r.level !== query.level) return false;
    if (text) {
      const hit = [r.code, r.name, r.period, r.category].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function riskReportDetail(id: string): RiskReport {
  const r = grcCoreOpsState.riskReports.find(x => x.id === id || x.code === id);
  if (!r) throw new Error('AUD-GRC-404 风险报告不存在');
  return JSON.parse(JSON.stringify(r)) as RiskReport;
}

export function riskReportCategoryOptions(): string[] {
  return [...new Set(grcCoreOpsState.riskReports.map(r => r.category))].sort();
}

export function riskReportCreate(cmd: RiskReportCmd): string {
  if (!cmd.name.trim()) throw new Error('请填写报告名称');
  const id = uid('RR');
  grcCoreOpsState.riskReports.unshift({
    id,
    code: `RR-2026-${String(grcCoreOpsState.riskReports.length + 1).padStart(2, '0')}`,
    name: cmd.name.trim(),
    period: cmd.period.trim() || '2026 年度',
    category: cmd.category.trim() || '综合风险',
    level: cmd.level,
    status: 'DRAFT',
    summary: cmd.summary.trim(),
    matrix: Array.from({ length: 5 }, () => Array(5).fill(0)),
    topRisks: []
  });
  return id;
}

export function riskReportReview(id: string): void {
  const r = grcCoreOpsState.riskReports.find(x => x.id === id || x.code === id);
  if (!r) throw new Error('AUD-GRC-404 风险报告不存在');
  if (r.status === 'ISSUED') throw new Error('报告已印发，无法复核');
  r.status = 'REVIEWED';
}

export function riskReportIssue(id: string): void {
  const r = grcCoreOpsState.riskReports.find(x => x.id === id || x.code === id);
  if (!r) throw new Error('AUD-GRC-404 风险报告不存在');
  if (r.status !== 'REVIEWED') throw new Error('复核通过后才可印发');
  r.status = 'ISSUED';
}

// ---------------- 内控文化 ----------------

export function cultureActivityPage(query: CultureQuery): PageData<CultureActivity> {
  const text = kw(query.keyword);
  const scope = grcCoreOpsState.activities.filter(a => {
    if (query.form && a.form !== query.form) return false;
    if (text) {
      const hit = [a.code, a.name, a.remark].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function cultureActivityDetail(id: string): CultureActivity {
  const a = grcCoreOpsState.activities.find(x => x.id === id || x.code === id);
  if (!a) throw new Error('AUD-GRC-404 文化活动不存在');
  return JSON.parse(JSON.stringify(a)) as CultureActivity;
}

export function cultureMaterials(): CultureMaterial[] {
  return JSON.parse(JSON.stringify(grcCoreOpsState.materials)) as CultureMaterial[];
}

export function cultureAssess(): CultureAssess[] {
  return JSON.parse(JSON.stringify(grcCoreOpsState.assessments)) as CultureAssess[];
}

export function cultureActivityCreate(cmd: CultureActivityCmd): string {
  if (!cmd.name.trim()) throw new Error('请填写活动名称');
  const id = uid('ACT');
  grcCoreOpsState.activities.unshift({
    id,
    code: `ACT-2026-${String(grcCoreOpsState.activities.length + 1).padStart(2, '0')}`,
    name: cmd.name.trim(),
    form: cmd.form,
    time: cmd.time || dayjs().format('YYYY-MM-DD HH:mm'),
    participants: 0,
    status: 'PLANNED',
    remark: cmd.remark.trim()
  });
  return id;
}

// ---------------- 内控检查 ----------------

export function inspectTaskPage(query: InspectQuery): PageData<InspectTask> {
  const text = kw(query.keyword);
  const scope = grcCoreOpsState.inspectTasks.filter(t => {
    if (query.status && t.status !== query.status) return false;
    if (query.year && !t.time.includes(String(query.year))) return false;
    if (text) {
      const hit = [t.code, t.name, t.target, t.team].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(scope, query.pageNum, query.pageSize);
}

export function inspectTaskDetail(id: string): InspectTask {
  const t = grcCoreOpsState.inspectTasks.find(x => x.id === id || x.code === id);
  if (!t) throw new Error('AUD-GRC-404 检查任务不存在');
  return JSON.parse(JSON.stringify(t)) as InspectTask;
}

export function inspectTaskCreate(cmd: InspectTaskCmd): string {
  if (!cmd.name.trim()) throw new Error('请填写检查任务名称');
  const id = uid('INS');
  grcCoreOpsState.inspectTasks.unshift({
    id,
    code: `INS-${dayjs().year()}-${String(grcCoreOpsState.inspectTasks.length + 1).padStart(2, '0')}`,
    name: cmd.name.trim(),
    target: cmd.target.trim() || '未明确检查对象',
    team: cmd.team.trim() || '内控合规部检查一组',
    time: cmd.time || dayjs().format('YYYY-MM-DD'),
    status: 'PLANNING',
    issues: []
  });
  return id;
}

export function inspectRegisterIssue(taskId: string, cmd: InspectIssueCmd): void {
  const t = grcCoreOpsState.inspectTasks.find(x => x.id === taskId || x.code === taskId);
  if (!t) throw new Error('AUD-GRC-404 检查任务不存在');
  if (!cmd.problem.trim()) throw new Error('请填写问题描述');
  t.issues.push({ id: uid('ISS'), problem: cmd.problem.trim(), level: cmd.level, status: 'OPEN' });
}

export function inspectIssueAdvance(taskId: string, issueId: string, status: IssueStatus): void {
  const t = grcCoreOpsState.inspectTasks.find(x => x.id === taskId || x.code === taskId);
  if (!t) throw new Error('AUD-GRC-404 检查任务不存在');
  const issue = t.issues.find(i => i.id === issueId);
  if (!issue) throw new Error('AUD-GRC-404 问题记录不存在');
  issue.status = status;
}

export function inspectTaskAdvance(taskId: string, status: InspectStatus): void {
  const t = grcCoreOpsState.inspectTasks.find(x => x.id === taskId || x.code === taskId);
  if (!t) throw new Error('AUD-GRC-404 检查任务不存在');
  t.status = status;
}
