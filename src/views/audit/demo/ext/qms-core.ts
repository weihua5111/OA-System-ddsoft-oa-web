/**
 * 20261225-chenweihua：W21 质量管理体系（核心域）演示内存库（reactive）。
 * 覆盖：审计章程版本与正文、质量保证与改进程序（年度计划 / 活动 / 改进项）、质量控制手册与复核记录、
 * 内部质量评估、复盘回检任务与问题明细。演示态新增 / 流转 / 闭环均实时改写本内存库，resetQmsCoreDemo() 复位。
 * 口径对齐超大型中央企业：多部门、多板块、2026 年度日期、中文状态与等级。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

// ---------------- 枚举与映射 ----------------

export type CharterStatus = 'ACTIVE' | 'REVIEWING' | 'HISTORY';
export const CHARTER_STATUS_MAP: Record<CharterStatus, string> = {
  ACTIVE: '现行有效',
  REVIEWING: '修订中',
  HISTORY: '已废止'
};
export const CHARTER_STATUS_OPTIONS = [
  { label: '现行有效', value: 'ACTIVE' },
  { label: '修订中', value: 'REVIEWING' },
  { label: '已废止', value: 'HISTORY' }
];

export type QaipActivityType = 'INTERNAL' | 'EXTERNAL' | 'CONTINUOUS';
export const QAIP_ACTIVITY_TYPE_MAP: Record<QaipActivityType, string> = {
  INTERNAL: '内部评估',
  EXTERNAL: '外部评估',
  CONTINUOUS: '持续改进'
};
export const QAIP_ACTIVITY_TYPE_OPTIONS = [
  { label: '内部评估', value: 'INTERNAL' },
  { label: '外部评估', value: 'EXTERNAL' },
  { label: '持续改进', value: 'CONTINUOUS' }
];

export type QaipActivityStatus = 'PLANNED' | 'IN_PROGRESS' | 'DONE';
export const QAIP_ACTIVITY_STATUS_MAP: Record<QaipActivityStatus, string> = {
  PLANNED: '计划中',
  IN_PROGRESS: '进行中',
  DONE: '已完成'
};
export const QAIP_ACTIVITY_STATUS_OPTIONS = [
  { label: '计划中', value: 'PLANNED' },
  { label: '进行中', value: 'IN_PROGRESS' },
  { label: '已完成', value: 'DONE' }
];

export type ImprovementStatus = 'OPEN' | 'IN_PROGRESS' | 'CLOSED';
export const IMPROVEMENT_STATUS_MAP: Record<ImprovementStatus, string> = {
  OPEN: '待改进',
  IN_PROGRESS: '整改中',
  CLOSED: '已闭环'
};
export const IMPROVEMENT_STATUS_OPTIONS = [
  { label: '待改进', value: 'OPEN' },
  { label: '整改中', value: 'IN_PROGRESS' },
  { label: '已闭环', value: 'CLOSED' }
];

export type CqmReviewStatus = 'PASS' | 'NEEDS_FIX' | 'REVIEWING';
export const CQM_REVIEW_STATUS_MAP: Record<CqmReviewStatus, string> = {
  PASS: '通过',
  NEEDS_FIX: '需修订',
  REVIEWING: '复核中'
};
export const CQM_REVIEW_STATUS_OPTIONS = [
  { label: '通过', value: 'PASS' },
  { label: '需修订', value: 'NEEDS_FIX' },
  { label: '复核中', value: 'REVIEWING' }
];

export type IaqGrade = 'A' | 'B' | 'C';
export const IAQ_GRADE_MAP: Record<IaqGrade, string> = { A: '优秀', B: '合格', C: '待改进' };
export const IAQ_GRADE_OPTIONS = [
  { label: '优秀（A）', value: 'A' },
  { label: '合格（B）', value: 'B' },
  { label: '待改进（C）', value: 'C' }
];

export type IaqStatus = 'PLANNED' | 'IN_PROGRESS' | 'DONE';
export const IAQ_STATUS_MAP: Record<IaqStatus, string> = {
  PLANNED: '待评估',
  IN_PROGRESS: '评估中',
  DONE: '已完成'
};

export type BackcheckType = 'WP_SAMPLE' | 'REPORT_REVIEW' | 'FOLLOWUP';
export const BACKCHECK_TYPE_MAP: Record<BackcheckType, string> = {
  WP_SAMPLE: '底稿抽检',
  REPORT_REVIEW: '报告复核',
  FOLLOWUP: '整改回访'
};
export const BACKCHECK_TYPE_OPTIONS = [
  { label: '底稿抽检', value: 'WP_SAMPLE' },
  { label: '报告复核', value: 'REPORT_REVIEW' },
  { label: '整改回访', value: 'FOLLOWUP' }
];

export type BackcheckStatus = 'PENDING' | 'DONE' | 'CLOSED';
export const BACKCHECK_STATUS_MAP: Record<BackcheckStatus, string> = {
  PENDING: '待回检',
  DONE: '已回检',
  CLOSED: '已归档'
};
export const BACKCHECK_STATUS_OPTIONS = [
  { label: '待回检', value: 'PENDING' },
  { label: '已回检', value: 'DONE' },
  { label: '已归档', value: 'CLOSED' }
];

export type ProblemLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export const PROBLEM_LEVEL_MAP: Record<ProblemLevel, string> = {
  HIGH: '严重',
  MEDIUM: '一般',
  LOW: '提示'
};
export const PROBLEM_LEVEL_OPTIONS = [
  { label: '严重', value: 'HIGH' },
  { label: '一般', value: 'MEDIUM' },
  { label: '提示', value: 'LOW' }
];

export type ProblemStatus = 'OPEN' | 'IN_PROGRESS' | 'CLOSED';
export const PROBLEM_STATUS_MAP: Record<ProblemStatus, string> = {
  OPEN: '待处理',
  IN_PROGRESS: '整改中',
  CLOSED: '已闭环'
};

// ---------------- 实体类型 ----------------

export interface CharterClause {
  id: string;
  title: string;
  text: string;
}

export interface CharterChapter {
  id: string;
  title: string;
  clauses: CharterClause[];
}

export interface CharterRevision {
  id: string;
  date: string;
  version: string;
  author: string;
  summary: string;
}

export interface QmsCharter {
  id: string;
  code: string;
  version: string;
  title: string;
  effectiveDate: string;
  approver: string;
  status: CharterStatus;
  scope: string;
  owner: string;
  chapters: CharterChapter[];
  revisions: CharterRevision[];
  createdAt: string;
}

export interface QmsQaipPlan {
  id: string;
  year: number;
  objective: string;
  scope: string;
  owner: string;
  activityTotal: number;
  activityDone: number;
  completionRate: number;
  status: 'ACTIVE' | 'ARCHIVED';
}

export interface QaipActivity {
  id: string;
  code: string;
  name: string;
  type: QaipActivityType;
  owner: string;
  dept: string;
  plannedDate: string;
  status: QaipActivityStatus;
  progress: number;
  conclusion: string;
  linkedProject: string;
}

export interface QaipImprovement {
  id: string;
  code: string;
  sourceActivity: string;
  description: string;
  owner: string;
  dueDate: string;
  status: ImprovementStatus;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  opinion: string;
}

export interface CqmClause {
  id: string;
  title: string;
  text: string;
}

export interface CqmChapter {
  id: string;
  title: string;
  clauses: CqmClause[];
}

export interface QmsCqmManual {
  id: string;
  code: string;
  title: string;
  version: string;
  effectiveDate: string;
  owner: string;
  status: 'PUBLISHED' | 'DRAFT';
  chapters: CqmChapter[];
}

export interface QmsCqmReview {
  id: string;
  code: string;
  manualId: string;
  manualTitle: string;
  reviewer: string;
  reviewDate: string;
  problemCount: number;
  status: CqmReviewStatus;
  summary: string;
  conclusion: string;
}

export interface IaqDimension {
  scheme: number;
  workpaper: number;
  report: number;
  tracking: number;
}

export interface QmsIaqAssessment {
  id: string;
  code: string;
  projectName: string;
  dept: string;
  evaluator: string;
  year: number;
  score: number;
  grade: IaqGrade;
  status: IaqStatus;
  dimensions: IaqDimension;
  assessedAt: string;
  conclusion: string;
}

export interface BackcheckProblem {
  id: string;
  code: string;
  description: string;
  level: ProblemLevel;
  owner: string;
  status: ProblemStatus;
}

export interface QmsBackcheckTask {
  id: string;
  code: string;
  projectCode: string;
  projectName: string;
  type: BackcheckType;
  backchecker: string;
  checkDate: string;
  problemCount: number;
  status: BackcheckStatus;
  summary: string;
  problems: BackcheckProblem[];
}

// ---------------- 内存状态 ----------------

export const qmsCoreState = reactive({
  charters: [] as QmsCharter[],
  qaipPlans: [] as QmsQaipPlan[],
  qaipActivities: [] as QaipActivity[],
  qaipImprovements: [] as QaipImprovement[],
  cqmManuals: [] as QmsCqmManual[],
  cqmReviews: [] as QmsCqmReview[],
  iaqAssessments: [] as QmsIaqAssessment[],
  backcheckTasks: [] as QmsBackcheckTask[]
});

// ---------------- 播种 ----------------

function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss');
}

let seq = 5000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

function seedCharters(): QmsCharter[] {
  const chapters = (names: Array<[string, Array<[string, string]>]>): CharterChapter[] =>
    names.map(([title, clauses], ci) => ({
      id: `CHT-C-${ci + 1}`,
      title,
      clauses: clauses.map(([t, x], xi) => ({ id: `CHT-C-${ci + 1}-${xi + 1}`, title: t, text: x }))
    }));
  return [
    {
      id: 'CHT-2026-01',
      code: 'CHARTER-2026-01',
      version: 'V4.0',
      title: '内部审计章程（2026 版）',
      effectiveDate: '2026-01-15',
      approver: '董事会审计与风险委员会',
      status: 'ACTIVE',
      scope: '总部机关及所属全资、控股子公司各业务板块',
      owner: '审计部',
      createdAt: '2026-01-10 09:30:00',
      chapters: chapters([
        [
          '第一章 总则',
          [
            [
              '第一条 目的与依据',
              '为强化内部审计监督、完善治理机制，依据《审计法》《中央企业内部审计管理暂行办法》及集团章程制定本章程。'
            ],
            ['第二条 适用范围', '本章程适用于集团内部审计机构、审计人员及纳入审计监督范围的各单位。'],
            ['第三条 独立性', '内部审计机构在董事会领导下独立履行监督评价职责，不受其他部门或个人干预。']
          ]
        ],
        [
          '第二章 审计职责与权限',
          [
            ['第四条 审计职责', '对财务收支、经济责任、内部控制、风险管理及整改跟踪开展独立监督与评价。'],
            ['第五条 审计权限', '审计人员有权查阅资料、访谈相关人员、参加会议、提出整改建议并跟踪落实情况。']
          ]
        ],
        [
          '第三章 审计质量与报告',
          [
            ['第六条 质量保证', '审计部按质量保证与改进程序开展内部评估、外部评估和持续改进。'],
            ['第七条 报告路径', '审计结果按程序向审计与风险委员会、总经理及相关管理层报告。']
          ]
        ]
      ]),
      revisions: [
        {
          id: 'CHT-R-01',
          date: '2026-01-12',
          version: 'V4.0',
          author: '林淑芬',
          summary: '结合最新监管要求更新独立性与报告路径条款。'
        },
        {
          id: 'CHT-R-02',
          date: '2025-03-18',
          version: 'V3.2',
          author: '周文斌',
          summary: '补充数字化审计与数据访问权限表述。'
        }
      ]
    },
    {
      id: 'CHT-2026-02',
      code: 'CHARTER-2026-02',
      version: 'V4.1',
      title: '内部审计章程（修订征求意见稿）',
      effectiveDate: '2026-12-20',
      approver: '审计部经理办公会',
      status: 'REVIEWING',
      scope: '总部机关及所属全资、控股子公司各业务板块',
      owner: '审计部',
      createdAt: '2026-12-05 14:10:00',
      chapters: chapters([
        [
          '第一章 总则',
          [
            ['第一条 目的与依据', '依据最新内部审计准则及集团治理要求修订本章程。'],
            ['第二条 适用范围', '覆盖各业务板块及境外机构的内部审计监督活动。']
          ]
        ],
        ['第二章 数字化审计', [['第三条 数据获取', '审计机构有权在合规授权范围内获取业务系统数据并开展持续分析。']]]
      ]),
      revisions: [
        {
          id: 'CHT-R-11',
          date: '2026-12-05',
          version: 'V4.1',
          author: '陈静怡',
          summary: '新增数字化审计与数据安全条款。'
        }
      ]
    },
    {
      id: 'CHT-2025-03',
      code: 'CHARTER-2025-03',
      version: 'V3.2',
      title: '内部审计章程（2025 版）',
      effectiveDate: '2025-03-20',
      approver: '董事会审计与风险委员会',
      status: 'HISTORY',
      scope: '总部机关及所属全资、控股子公司',
      owner: '审计部',
      createdAt: '2025-03-15 10:00:00',
      chapters: chapters([
        [
          '第一章 总则',
          [
            ['第一条 目的', '规范内部审计行为，维护资产安全与经营合规。'],
            ['第二条 职责', '开展财务、经济责任与内部控制审计。']
          ]
        ]
      ]),
      revisions: [{ id: 'CHT-R-21', date: '2025-03-15', version: 'V3.2', author: '周文斌', summary: '年度例行修订。' }]
    },
    {
      id: 'CHT-2024-04',
      code: 'CHARTER-2024-04',
      version: 'V3.0',
      title: '内部审计章程（2024 版）',
      effectiveDate: '2024-04-01',
      approver: '董事会',
      status: 'HISTORY',
      scope: '总部机关及所属全资子公司',
      owner: '审计部',
      createdAt: '2024-03-25 09:00:00',
      chapters: chapters([['第一章 总则', [['第一条 目的', '建立内部审计监督制度。']]]]),
      revisions: [{ id: 'CHT-R-31', date: '2024-03-25', version: 'V3.0', author: '吴国栋', summary: '章程整体换版。' }]
    },
    {
      id: 'CHT-2026-05',
      code: 'CHARTER-2026-05',
      version: 'V2.8',
      title: '境外机构审计监督补充章程',
      effectiveDate: '2026-06-01',
      approver: '董事会审计与风险委员会',
      status: 'ACTIVE',
      scope: '境外子公司及驻外机构',
      owner: '国际业务审计组',
      createdAt: '2026-05-20 11:20:00',
      chapters: chapters([
        [
          '第一章 境外监督',
          [
            ['第一条 监督范围', '境外机构财务合规、资产安全与内控执行情况纳入年度审计计划。'],
            ['第二条 协同机制', '与境外审计师、法务部门建立信息互通与结果互认机制。']
          ]
        ]
      ]),
      revisions: [
        { id: 'CHT-R-41', date: '2026-05-20', version: 'V2.8', author: '马海燕', summary: '首次发布境外机构补充章程。' }
      ]
    },
    {
      id: 'CHT-2026-06',
      code: 'CHARTER-2026-06',
      version: 'V1.5',
      title: '舞弊举报与调查工作细则',
      effectiveDate: '2026-08-10',
      approver: '审计与合规委员会',
      status: 'ACTIVE',
      scope: '总部及所属单位舞弊线索受理与调查',
      owner: '审计部舞弊调查岗',
      createdAt: '2026-07-28 16:45:00',
      chapters: chapters([
        [
          '第一章 线索受理',
          [
            ['第一条 受理渠道', '设立举报信箱、热线与线上通道，对举报人信息严格保密。'],
            ['第二条 调查程序', '线索登记后分级研判，经审批后开展独立调查并形成结论。']
          ]
        ]
      ]),
      revisions: [
        { id: 'CHT-R-51', date: '2026-07-28', version: 'V1.5', author: '许志强', summary: '发布举报调查细则。' }
      ]
    },
    {
      id: 'CHT-2025-07',
      code: 'CHARTER-2025-07',
      version: 'V2.1',
      title: '经济责任审计实施办法',
      effectiveDate: '2025-09-01',
      approver: '董事会审计与风险委员会',
      status: 'HISTORY',
      scope: '各级负责人任期及离任经济责任审计',
      owner: '审计二部',
      createdAt: '2025-08-20 13:10:00',
      chapters: chapters([
        ['第一章 审计内容', [['第一条 责任界定', '围绕经营决策、财务收支、内控执行与廉洁从业界定经济责任。']]]
      ]),
      revisions: [
        {
          id: 'CHT-R-61',
          date: '2025-08-20',
          version: 'V2.1',
          author: '刘思远',
          summary: '对接新经济责任审计规定修订。'
        }
      ]
    },
    {
      id: 'CHT-2026-08',
      code: 'CHARTER-2026-08',
      version: 'V1.0',
      title: '审计整改与结果运用办法',
      effectiveDate: '2026-10-12',
      approver: '总经理办公会',
      status: 'ACTIVE',
      scope: '审计问题整改、跟踪督办与考核问责',
      owner: '审计部整改督办岗',
      createdAt: '2026-09-26 10:40:00',
      chapters: chapters([
        [
          '第一章 整改责任',
          [
            ['第一条 主体责任', '被审计单位主要负责人为整改第一责任人，逐项制定措施与时限。'],
            ['第二条 结果运用', '审计整改情况纳入绩效考核、干部任免与评优评先参考。']
          ]
        ]
      ]),
      revisions: [
        { id: 'CHT-R-71', date: '2026-09-26', version: 'V1.0', author: '王雅琴', summary: '首次发布整改结果运用办法。' }
      ]
    }
  ];
}

function seedPlans(): QmsQaipPlan[] {
  return [
    {
      id: 'QAIP-PLAN-2026',
      year: 2026,
      objective: '对照国际内部审计专业实务框架，持续提升审计项目质量与成果转化效率',
      scope: '全部审计项目及审计职能本身',
      owner: '审计部 林淑芬',
      activityTotal: 10,
      activityDone: 6,
      completionRate: 60,
      status: 'ACTIVE'
    },
    {
      id: 'QAIP-PLAN-2025',
      year: 2025,
      objective: '完成上一轮外部质量评估建议整改闭环，完善底稿与报告标准化',
      scope: '审计一部、审计二部、审计三部',
      owner: '审计部 周文斌',
      activityTotal: 8,
      activityDone: 8,
      completionRate: 100,
      status: 'ARCHIVED'
    }
  ];
}

function seedActivities(): QaipActivity[] {
  const base: Array<[string, QaipActivityType, string, string, string, QaipActivityStatus, number, string, string]> = [
    [
      '2026 年度内部质量评估（审计一部项目）',
      'INTERNAL',
      '陈静怡',
      '审计一部',
      '2026-03-18',
      'DONE',
      100,
      '评估结论为合格，底稿规范性较好。',
      'PRJ-2026-01'
    ],
    [
      '2026 年度内部质量评估（审计二部项目）',
      'INTERNAL',
      '李建国',
      '审计二部',
      '2026-04-22',
      'DONE',
      100,
      '报告意见表述需进一步统一口径。',
      'PRJ-2026-03'
    ],
    [
      '外部同行质量评估筹备与对接',
      'EXTERNAL',
      '林淑芬',
      '审计部',
      '2026-07-15',
      'IN_PROGRESS',
      55,
      '外部机构已进场，正在抽查近三年项目档案。',
      'PRJ-2026-04'
    ],
    [
      '底稿模板与索引规则持续优化',
      'CONTINUOUS',
      '王雅琴',
      '审计一部',
      '2026-05-30',
      'DONE',
      100,
      '新版底稿模板已下发并完成培训。',
      'PRJ-2026-02'
    ],
    [
      '审计报告复核要点清单更新',
      'CONTINUOUS',
      '赵鹏飞',
      '审计二部',
      '2026-06-28',
      'DONE',
      100,
      '复核要点覆盖事实依据、定性依据与建议表述。',
      'PRJ-2026-05'
    ],
    [
      '2026 年上半年复盘回检专项',
      'INTERNAL',
      '刘思远',
      '审计三部',
      '2026-08-12',
      'DONE',
      100,
      '回检发现 3 项底稿归档不及时问题，已整改。',
      'PRJ-2026-06'
    ],
    [
      '整改跟踪闭环率月度监控',
      'CONTINUOUS',
      '吴国栋',
      '审计部',
      '2026-09-30',
      'IN_PROGRESS',
      70,
      '按月统计整改闭环率并通报各被审计单位。',
      'PRJ-2026-07'
    ],
    [
      '审计人员专业能力测评与培训',
      'INTERNAL',
      '郑丽华',
      '人力资源部',
      '2026-10-20',
      'PLANNED',
      0,
      '计划结合年度能力测评安排专题培训。',
      ''
    ],
    [
      '外部评估建议整改项落地验证',
      'EXTERNAL',
      '许志强',
      '审计部',
      '2026-11-25',
      'IN_PROGRESS',
      40,
      '上轮外部评估 5 项建议中 3 项已落地。',
      'PRJ-2026-08'
    ],
    [
      '跨板块项目质量交叉互检',
      'INTERNAL',
      '马海燕',
      '审计二部',
      '2026-12-18',
      'PLANNED',
      10,
      '安排审计一部与二部互检项目底稿与报告。',
      'PRJ-2026-02'
    ]
  ];
  return base.map((a, i) => ({
    id: `QAIP-2026-${String(i + 1).padStart(3, '0')}`,
    code: `QAIP-2026-${String(i + 1).padStart(3, '0')}`,
    name: a[0],
    type: a[1],
    owner: a[2],
    dept: a[3],
    plannedDate: a[4],
    status: a[5],
    progress: a[6],
    conclusion: a[7],
    linkedProject: a[8]
  }));
}

function seedImprovements(): QaipImprovement[] {
  const base: Array<[string, string, string, string, ImprovementStatus, 'HIGH' | 'MEDIUM' | 'LOW', string]> = [
    [
      'QAIP-2026-02',
      '部分审计报告问题定性依据引用不统一，需建立标准定性口径库。',
      '王雅琴',
      '2026-07-10',
      'CLOSED',
      'MEDIUM',
      '已形成定性依据对照表并纳入报告模板。'
    ],
    [
      'QAIP-2026-01',
      '个别项目底稿索引与证据编号衔接不清晰，需补全索引规则。',
      '陈静怡',
      '2026-05-20',
      'CLOSED',
      'MEDIUM',
      '底稿索引规则已补充并完成项目复核。'
    ],
    [
      'QAIP-2026-06',
      '3 个项目底稿归档不及时，需明确归档时限与责任岗位。',
      '刘思远',
      '2026-09-15',
      'CLOSED',
      'LOW',
      '已在项目台账中增加归档时限预警。'
    ],
    [
      'QAIP-2026-03',
      '外部抽查发现历史项目访谈记录要素不全，需规范访谈提纲。',
      '林淑芬',
      '2026-09-30',
      'IN_PROGRESS',
      'HIGH',
      '访谈提纲模板已修订，正在补充历史记录。'
    ],
    [
      'QAIP-2026-07',
      '整改跟踪缺少逾期升级机制，需完善督办流程。',
      '吴国栋',
      '2026-10-28',
      'IN_PROGRESS',
      'MEDIUM',
      '逾期升级规则已起草，待审批后发布。'
    ],
    ['QAIP-2026-09', '上轮外部评估建议：持续审计分析场景覆盖不足。', '许志强', '2026-12-15', 'OPEN', 'HIGH', ''],
    ['QAIP-2026-04', '新人项目参与缺乏带教记录，需完善导师带教机制。', '郑丽华', '2026-11-30', 'OPEN', 'LOW', ''],
    [
      'QAIP-2026-05',
      '报告复核中事实核对环节留痕不足，需增加复核签署记录。',
      '赵鹏飞',
      '2026-08-20',
      'CLOSED',
      'MEDIUM',
      '复核签署记录已纳入报告审批流程。'
    ],
    ['QAIP-2026-10', '跨板块互检标准未统一，需制定互检评分表。', '马海燕', '2027-01-20', 'OPEN', 'MEDIUM', ''],
    [
      'QAIP-2026-08',
      '审计人员风险评估工具使用熟练度参差不齐。',
      '郑丽华',
      '2026-12-05',
      'IN_PROGRESS',
      'LOW',
      '已安排专项实操培训，进行中。'
    ]
  ];
  return base.map((b, i) => ({
    id: `QIM-2026-${String(i + 1).padStart(3, '0')}`,
    code: `QIM-2026-${String(i + 1).padStart(3, '0')}`,
    sourceActivity: b[0],
    description: b[1],
    owner: b[2],
    dueDate: b[3],
    status: b[4],
    priority: b[5],
    opinion: b[6]
  }));
}

function seedManuals(): QmsCqmManual[] {
  const chapters = (names: Array<[string, Array<[string, string]>]>): CqmChapter[] =>
    names.map(([title, clauses], ci) => ({
      id: `CQM-C-${ci + 1}`,
      title,
      clauses: clauses.map(([t, x], xi) => ({ id: `CQM-C-${ci + 1}-${xi + 1}`, title: t, text: x }))
    }));
  return [
    {
      id: 'CQM-2026-01',
      code: 'CQM-2026-01',
      title: '内部审计质量控制手册',
      version: 'V2.3',
      effectiveDate: '2026-02-10',
      owner: '审计部',
      status: 'PUBLISHED',
      chapters: chapters([
        [
          '第一章 质量控制组织',
          [
            ['第一条 控制目标', '覆盖审计计划、现场实施、报告出具与整改跟踪全过程质量控制。'],
            ['第二条 岗位责任', '审计项目负责人、复核人、审计部门负责人按层级承担质量责任。']
          ]
        ],
        [
          '第二章 项目过程控制',
          [
            ['第三条 方案复核', '审计方案经部门负责人复核后方可实施，重点关注风险识别与程序安排。'],
            ['第四条 底稿复核', '工作底稿实行分级复核，核对事实、证据与结论的对应关系。']
          ]
        ],
        [
          '第三章 报告与归档',
          [
            ['第五条 报告复核', '报告出具前履行事实核对、定性复核与意见征求程序。'],
            ['第六条 归档要求', '项目结束后按档案管理要求完成底稿、证据与报告归档。']
          ]
        ]
      ])
    },
    {
      id: 'CQM-2026-02',
      code: 'CQM-2026-02',
      title: '数字化审计作业控制细则',
      version: 'V1.2',
      effectiveDate: '2026-09-01',
      owner: '审计部数字化组',
      status: 'PUBLISHED',
      chapters: chapters([
        [
          '第一章 数据质量控制',
          [
            ['第一条 数据校验', '审计取数须核对口径、期间与完整性，保留取数与校验记录。'],
            ['第二条 分析留痕', '分析脚本、规则参数与结果版本须可追溯、可复算。']
          ]
        ]
      ])
    }
  ];
}

function seedReviews(): QmsCqmReview[] {
  const base: Array<[string, string, string, number, CqmReviewStatus, string, string]> = [
    [
      'CQM-2026-01',
      '审计一部',
      '2026-03-05',
      1,
      'PASS',
      '手册条款与现行准则一致，过程控制要求完整。',
      '同意通过，按现行版本执行。'
    ],
    [
      'CQM-2026-01',
      '审计二部',
      '2026-04-11',
      2,
      'NEEDS_FIX',
      '底稿分级复核条款未明确复核时限，需补充。',
      '修订后再次提交复核。'
    ],
    ['CQM-2026-01', '审计三部', '2026-05-16', 0, 'PASS', '归档要求与档案管理办法衔接清晰。', '同意通过。'],
    [
      'CQM-2026-02',
      '审计部数字化组',
      '2026-09-08',
      1,
      'REVIEWING',
      '数据校验记录模板尚在完善中。',
      '待补充模板后复核。'
    ],
    ['CQM-2026-01', '法务合规部', '2026-06-20', 0, 'PASS', '合规义务条款引用准确。', '同意通过。'],
    [
      'CQM-2026-01',
      '审计一部',
      '2026-08-25',
      1,
      'NEEDS_FIX',
      '报告复核程序缺少征求意见时限说明。',
      '补充时限条款后通过。'
    ],
    ['CQM-2026-02', '审计二部', '2026-10-14', 0, 'PASS', '分析留痕要求可追溯性强。', '同意通过。'],
    ['CQM-2026-01', '人力资源部', '2026-11-02', 0, 'PASS', '岗位质量责任划分清晰。', '同意通过。'],
    ['CQM-2026-01', '审计三部', '2026-11-28', 2, 'REVIEWING', '章节编排与最新 QAIP 要求对齐中。', '待手册修订后复核。'],
    [
      'CQM-2026-02',
      '审计部数字化组',
      '2026-12-16',
      1,
      'NEEDS_FIX',
      '取数权限审批流程表述需细化。',
      '补充审批节点后复核。'
    ]
  ];
  return base.map((b, i) => {
    const manual = qmsCoreState.cqmManuals[i % qmsCoreState.cqmManuals.length] || seedManuals()[0];
    return {
      id: `CQMR-2026-${String(i + 1).padStart(3, '0')}`,
      code: `CQMR-2026-${String(i + 1).padStart(3, '0')}`,
      manualId: manual.id,
      manualTitle: manual.title,
      reviewer: b[1],
      reviewDate: b[2],
      problemCount: b[3],
      status: b[4],
      summary: b[5],
      conclusion: b[6]
    };
  });
}

function seedIaq(): QmsIaqAssessment[] {
  const base: Array<
    // 20261226：元组类型漏了 score(number) 一列，导致数据列整体错位 4×N 条 TS2322；仅补类型声明，运行时不变
    [string, string, string, number, number, IaqGrade, IaqStatus, [number, number, number, number], string]
  > = [
    [
      '本部综合审计',
      '总部机关',
      '陈静怡',
      2026,
      92,
      'A',
      'DONE',
      [93, 94, 91, 90],
      '方案周密、底稿规范、报告意见明确，整改跟踪到位。'
    ],
    [
      '资金管理专项审计',
      '财务部',
      '李建国',
      2026,
      86,
      'B',
      'DONE',
      [85, 88, 84, 87],
      '整体合格，银行流水核对程序可进一步细化。'
    ],
    [
      '采购与招标合规专项',
      '采购管理部',
      '王雅琴',
      2026,
      89,
      'B',
      'DONE',
      [90, 87, 89, 88],
      '供应商资质复核充分，报告定性口径需统一。'
    ],
    [
      '信息化项目专项审计',
      '信息化部',
      '赵鹏飞',
      2026,
      81,
      'B',
      'IN_PROGRESS',
      [82, 80, 81, 81],
      '系统穿行测试已完成，报告与整改跟踪待评估。'
    ],
    [
      '经济责任审计（工程建设部）',
      '工程建设部',
      '刘思远',
      2026,
      78,
      'C',
      'DONE',
      [76, 79, 77, 80],
      '责任界定依据部分支撑不足，需补充取证。'
    ],
    [
      '重大对外投资投后审计',
      '投资发展部',
      '吴国栋',
      2026,
      84,
      'B',
      'DONE',
      [83, 85, 84, 84],
      '投后跟踪分析较完整，建议完善风险预警表述。'
    ],
    [
      '区域收入与回款专项审计',
      '华南区域公司',
      '郑丽华',
      2026,
      90,
      'A',
      'DONE',
      [91, 89, 90, 90],
      '账龄分析与函证程序规范，结论客观。'
    ],
    [
      '基建技改资金专项审计',
      '工程建设部',
      '孙浩宇',
      2026,
      74,
      'C',
      'PLANNED',
      [72, 75, 74, 75],
      '待现场复核与底稿检查后形成评估结论。'
    ],
    [
      '审计模型优化项目',
      '审计部数字化组',
      '黄子涵',
      2026,
      87,
      'B',
      'DONE',
      [86, 88, 87, 87],
      '模型规则校验留痕完整，结果可复算。'
    ],
    [
      '合规与法律意见支持专项',
      '法务合规部',
      '周晓梅',
      2026,
      88,
      'B',
      'IN_PROGRESS',
      [89, 87, 88, 88],
      '制度条款比对已完成，整改跟踪待复核。'
    ]
  ];
  return base.map((b, i) => ({
    id: `IAQ-2026-${String(i + 1).padStart(3, '0')}`,
    code: `IAQ-2026-${String(i + 1).padStart(3, '0')}`,
    projectName: b[0],
    dept: b[1],
    evaluator: b[2],
    year: b[3],
    score: b[4],
    grade: b[5],
    status: b[6],
    dimensions: { scheme: b[7][0], workpaper: b[7][1], report: b[7][2], tracking: b[7][3] },
    assessedAt: [
      '2026-03-28',
      '2026-04-30',
      '2026-06-12',
      '2026-07-25',
      '2026-08-18',
      '2026-09-09',
      '2026-10-16',
      '2026-11-20',
      '2026-11-27',
      '2026-12-15'
    ][i],
    conclusion: b[8]
  }));
}

function seedBackcheck(): QmsBackcheckTask[] {
  const base: Array<
    [
      string,
      string,
      BackcheckType,
      string,
      string,
      number,
      BackcheckStatus,
      string,
      Array<[string, ProblemLevel, string, ProblemStatus]>
    ]
  > = [
    [
      'PRJ-2026-01',
      '本部综合审计',
      'WP_SAMPLE',
      '陈静怡',
      '2026-03-28',
      2,
      'CLOSED',
      '底稿抽检 15 份，证据与结论对应关系基本完整。',
      [
        ['WP-2026-01 底稿索引缺证据编号链接', 'MEDIUM', '吴国栋', 'CLOSED'],
        ['个别访谈记录要素不全', 'LOW', '陈静怡', 'CLOSED']
      ]
    ],
    [
      'PRJ-2026-02',
      '资金管理专项审计',
      'REPORT_REVIEW',
      '李建国',
      '2026-05-06',
      1,
      'CLOSED',
      '复核报告事实表述与底稿一致，定性依据引用准确。',
      [['报告中金额口径未注明单位', 'MEDIUM', '李建国', 'CLOSED']]
    ],
    [
      'PRJ-2026-03',
      '采购与招标合规专项',
      'FOLLOWUP',
      '王雅琴',
      '2026-06-20',
      2,
      'DONE',
      '回访整改落实情况，供应商资质问题已完成补录。',
      [
        ['整改佐证材料归档不完整', 'MEDIUM', '采购管理部', 'IN_PROGRESS'],
        ['合同复核记录缺少签署意见', 'LOW', '王雅琴', 'OPEN']
      ]
    ],
    [
      'PRJ-2026-04',
      '信息化项目专项审计',
      'WP_SAMPLE',
      '赵鹏飞',
      '2026-07-15',
      1,
      'DONE',
      '抽查权限与穿行测试底稿，测试记录留痕可追溯。',
      [['系统截图缺少时间戳说明', 'LOW', '赵鹏飞', 'CLOSED']]
    ],
    [
      'PRJ-2026-05',
      '经济责任审计（工程建设部）',
      'REPORT_REVIEW',
      '刘思远',
      '2026-08-22',
      3,
      'DONE',
      '复核责任界定部分，发现决策程序支撑材料不足。',
      [
        ['重大决策事项取证不充分', 'HIGH', '工程建设部', 'IN_PROGRESS'],
        ['审计事项与责任界定对应不清', 'MEDIUM', '刘思远', 'OPEN'],
        ['会议纪要引用版本不一致', 'LOW', '刘思远', 'OPEN']
      ]
    ],
    [
      'PRJ-2026-06',
      '重大对外投资投后审计',
      'FOLLOWUP',
      '吴国栋',
      '2026-09-18',
      1,
      'CLOSED',
      '回访投后风险事项整改，风险预警机制已完善。',
      [['投后跟踪台账更新滞后', 'LOW', '投资发展部', 'CLOSED']]
    ],
    [
      'PRJ-2026-07',
      '区域收入与回款专项审计',
      'WP_SAMPLE',
      '郑丽华',
      '2026-10-24',
      0,
      'CLOSED',
      '抽检函证与账龄分析底稿，未发现质量问题。',
      []
    ],
    [
      'PRJ-2026-08',
      '基建技改资金专项审计',
      'WP_SAMPLE',
      '孙浩宇',
      '2026-11-26',
      2,
      'PENDING',
      '回检任务已派发，待现场底稿与结算复核。',
      [
        ['结算复核底稿待补充', 'MEDIUM', '工程建设部', 'OPEN'],
        ['现场测量记录归档待核实', 'LOW', '孙浩宇', 'OPEN']
      ]
    ],
    [
      'PRJ-2026-02',
      '资金管理专项审计',
      'FOLLOWUP',
      '吴国栋',
      '2026-11-30',
      1,
      'PENDING',
      '回访银行账户整改事项落实情况。',
      [['长期未达账项说明材料待补充', 'MEDIUM', '财务部', 'OPEN']]
    ],
    [
      'PRJ-2026-03',
      '采购与招标合规专项',
      'REPORT_REVIEW',
      '马海燕',
      '2026-12-18',
      1,
      'PENDING',
      '复核招标合规报告结论与建议表述。',
      [['采购建议可操作性表述待完善', 'LOW', '采购管理部', 'OPEN']]
    ]
  ];
  return base.map((b, i) => ({
    id: `BC-2026-${String(i + 1).padStart(3, '0')}`,
    code: `BC-2026-${String(i + 1).padStart(3, '0')}`,
    projectCode: b[0],
    projectName: b[1],
    type: b[2],
    backchecker: b[3],
    checkDate: b[4],
    problemCount: b[5],
    status: b[6],
    summary: b[7],
    problems: b[8].map((p, pi) => ({
      id: `BC-2026-${String(i + 1).padStart(3, '0')}-P${pi + 1}`,
      code: `BCP-2026-${String(i * 3 + pi + 1).padStart(3, '0')}`,
      description: p[0],
      level: p[1],
      owner: p[2],
      status: p[3]
    }))
  }));
}

export function resetQmsCoreDemo(): void {
  const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  qmsCoreState.charters = clone(seedCharters());
  qmsCoreState.qaipPlans = clone(seedPlans());
  qmsCoreState.qaipActivities = clone(seedActivities());
  qmsCoreState.qaipImprovements = clone(seedImprovements());
  qmsCoreState.cqmManuals = clone(seedManuals());
  qmsCoreState.cqmReviews = clone(seedReviews());
  qmsCoreState.iaqAssessments = clone(seedIaq());
  qmsCoreState.backcheckTasks = clone(seedBackcheck());
}

resetQmsCoreDemo();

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

function deepClone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

// ---------------- 审计章程 ----------------

export function charterList(query: {
  keyword?: string;
  status?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<QmsCharter> {
  const text = kw(query.keyword);
  const list = qmsCoreState.charters.filter(c => {
    if (query.status && c.status !== query.status) return false;
    if (text && ![c.title, c.code, c.version, c.approver, c.owner].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function charterGet(id: string): QmsCharter {
  const c = qmsCoreState.charters.find(x => x.id === id);
  if (!c) throw new Error('AUD-QMS-404 审计章程版本不存在');
  return deepClone(c);
}

export function charterCreateRevision(baseId: string, cmd: { title: string; scope: string; note: string }): string {
  const base = qmsCoreState.charters.find(x => x.id === baseId);
  if (!base) throw new Error('AUD-QMS-404 基准章程版本不存在');
  if (!cmd.title.trim()) throw new Error('AUD-QMS-400 章程标题不能为空');
  const seqNo = qmsCoreState.charters.length + 1;
  const id = uid('CHT');
  const nextVer = base.version.replace(/V(\d+)/, (_, n: string) => `V${Number(n) + 1}`);
  const copy: QmsCharter = {
    ...deepClone(base),
    id,
    code: `CHARTER-2026-${String(seqNo).padStart(2, '0')}`,
    version: nextVer,
    title: cmd.title.trim(),
    scope: cmd.scope.trim() || base.scope,
    status: 'REVIEWING',
    approver: '审计部经理办公会',
    createdAt: now(),
    revisions: [
      {
        id: uid('CHT-R'),
        date: dayjs().format('YYYY-MM-DD'),
        version: nextVer,
        author: '当前用户',
        summary: cmd.note.trim() || '基于现行版本发起修订'
      },
      ...deepClone(base.revisions)
    ]
  };
  qmsCoreState.charters.unshift(copy);
  return id;
}

export function charterApprove(id: string): void {
  const c = qmsCoreState.charters.find(x => x.id === id);
  if (!c) throw new Error('AUD-QMS-404 审计章程版本不存在');
  if (c.status !== 'REVIEWING') throw new Error('AUD-QMS-409 仅修订中版本可提交审批通过');
  qmsCoreState.charters.forEach(x => {
    if (x.status === 'ACTIVE' && x.id !== id) x.status = 'HISTORY';
  });
  c.status = 'ACTIVE';
  c.effectiveDate = dayjs().format('YYYY-MM-DD');
}

// ---------------- QAIP ----------------

export function qaipPlanList(): QmsQaipPlan[] {
  return deepClone(qmsCoreState.qaipPlans);
}

export function qaipActivityList(query: {
  keyword?: string;
  type?: string | null;
  status?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<QaipActivity> {
  const text = kw(query.keyword);
  const list = qmsCoreState.qaipActivities.filter(a => {
    if (query.type && a.type !== query.type) return false;
    if (query.status && a.status !== query.status) return false;
    if (text && ![a.name, a.owner, a.dept, a.code].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function qaipActivityGet(id: string): QaipActivity {
  const a = qmsCoreState.qaipActivities.find(x => x.id === id);
  if (!a) throw new Error('AUD-QMS-404 质量改进活动不存在');
  return deepClone(a);
}

export function qaipActivityCreate(cmd: {
  name: string;
  type: QaipActivityType;
  owner: string;
  dept: string;
  plannedDate: string;
  linkedProject: string;
}): string {
  if (!cmd.name.trim()) throw new Error('AUD-QMS-400 活动名称不能为空');
  if (!cmd.owner.trim()) throw new Error('AUD-QMS-400 责任人不能为空');
  const id = uid('QAIP');
  qmsCoreState.qaipActivities.unshift({
    id,
    code: `QAIP-2026-${String(qmsCoreState.qaipActivities.length + 1).padStart(3, '0')}`,
    name: cmd.name.trim(),
    type: cmd.type,
    owner: cmd.owner.trim(),
    dept: cmd.dept.trim() || '审计部',
    plannedDate: cmd.plannedDate || dayjs().format('YYYY-MM-DD'),
    status: 'PLANNED',
    progress: 0,
    conclusion: '',
    linkedProject: cmd.linkedProject || ''
  });
  return id;
}

export function qaipImprovementList(query: {
  keyword?: string;
  status?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<QaipImprovement> {
  const text = kw(query.keyword);
  const list = qmsCoreState.qaipImprovements.filter(i => {
    if (query.status && i.status !== query.status) return false;
    if (text && ![i.description, i.owner, i.code, i.sourceActivity].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function qaipImprovementGet(id: string): QaipImprovement {
  const i = qmsCoreState.qaipImprovements.find(x => x.id === id);
  if (!i) throw new Error('AUD-QMS-404 改进项不存在');
  return deepClone(i);
}

export function qaipImprovementCreate(cmd: {
  description: string;
  owner: string;
  dueDate: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  sourceActivity: string;
}): string {
  if (!cmd.description.trim()) throw new Error('AUD-QMS-400 改进事项不能为空');
  if (!cmd.owner.trim()) throw new Error('AUD-QMS-400 责任人不能为空');
  const id = uid('QIM');
  qmsCoreState.qaipImprovements.unshift({
    id,
    code: `QIM-2026-${String(qmsCoreState.qaipImprovements.length + 1).padStart(3, '0')}`,
    sourceActivity: cmd.sourceActivity || 'QAIP-2026-01',
    description: cmd.description.trim(),
    owner: cmd.owner.trim(),
    dueDate: cmd.dueDate || dayjs().add(30, 'day').format('YYYY-MM-DD'),
    status: 'OPEN',
    priority: cmd.priority || 'MEDIUM',
    opinion: ''
  });
  return id;
}

export function qaipImprovementClose(id: string, opinion: string): void {
  const i = qmsCoreState.qaipImprovements.find(x => x.id === id);
  if (!i) throw new Error('AUD-QMS-404 改进项不存在');
  if (!opinion.trim()) throw new Error('AUD-QMS-400 闭环意见不能为空');
  i.status = 'CLOSED';
  i.opinion = opinion.trim();
}

// ---------------- 质量控制手册 ----------------

export function cqmManualList(): QmsCqmManual[] {
  return deepClone(qmsCoreState.cqmManuals);
}

export function cqmGet(id: string): QmsCqmManual {
  const m = qmsCoreState.cqmManuals.find(x => x.id === id);
  if (!m) throw new Error('AUD-QMS-404 质量控制手册不存在');
  return deepClone(m);
}

export function cqmReviewList(query: {
  keyword?: string;
  status?: string | null;
  manualId?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<QmsCqmReview> {
  const text = kw(query.keyword);
  const list = qmsCoreState.cqmReviews.filter(r => {
    if (query.status && r.status !== query.status) return false;
    if (query.manualId && r.manualId !== query.manualId) return false;
    if (text && ![r.reviewer, r.manualTitle, r.code, r.summary].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function cqmReviewGet(id: string): QmsCqmReview {
  const r = qmsCoreState.cqmReviews.find(x => x.id === id);
  if (!r) throw new Error('AUD-QMS-404 复核记录不存在');
  return deepClone(r);
}

// ---------------- 内部质量评估 ----------------

export function iaqList(query: {
  keyword?: string;
  year?: number | null;
  grade?: string | null;
  status?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<QmsIaqAssessment> {
  const text = kw(query.keyword);
  const list = qmsCoreState.iaqAssessments.filter(a => {
    if (query.year && a.year !== Number(query.year)) return false;
    if (query.grade && a.grade !== query.grade) return false;
    if (query.status && a.status !== query.status) return false;
    if (text && ![a.projectName, a.dept, a.evaluator, a.code].some(v => kw(v).includes(text))) return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function iaqGet(id: string): QmsIaqAssessment {
  const a = qmsCoreState.iaqAssessments.find(x => x.id === id);
  if (!a) throw new Error('AUD-QMS-404 内部评估项目不存在');
  return deepClone(a);
}

export function iaqCreate(cmd: { projectName: string; dept: string; evaluator: string; year: number }): string {
  if (!cmd.projectName.trim()) throw new Error('AUD-QMS-400 项目名称不能为空');
  if (!cmd.dept.trim()) throw new Error('AUD-QMS-400 被评估部门不能为空');
  if (!cmd.evaluator.trim()) throw new Error('AUD-QMS-400 评估人不能为空');
  const id = uid('IAQ');
  qmsCoreState.iaqAssessments.unshift({
    id,
    code: `IAQ-2026-${String(qmsCoreState.iaqAssessments.length + 1).padStart(3, '0')}`,
    projectName: cmd.projectName.trim(),
    dept: cmd.dept.trim(),
    evaluator: cmd.evaluator.trim(),
    year: Number(cmd.year) || dayjs().year(),
    score: 0,
    grade: 'B',
    status: 'PLANNED',
    dimensions: { scheme: 0, workpaper: 0, report: 0, tracking: 0 },
    assessedAt: dayjs().format('YYYY-MM-DD'),
    conclusion: '待评估。'
  });
  return id;
}

export function iaqComplete(id: string, dimensions: IaqDimension, conclusion: string): void {
  const a = qmsCoreState.iaqAssessments.find(x => x.id === id);
  if (!a) throw new Error('AUD-QMS-404 内部评估项目不存在');
  if (a.status === 'DONE') throw new Error('AUD-QMS-409 已完成评估不可重复提交');
  const avg = Math.round((dimensions.scheme + dimensions.workpaper + dimensions.report + dimensions.tracking) / 4);
  a.dimensions = { ...dimensions };
  a.score = avg;
  let grade: IaqGrade = 'C';
  if (avg >= 90) grade = 'A';
  else if (avg >= 80) grade = 'B';
  a.grade = grade;
  a.status = 'DONE';
  a.conclusion = conclusion.trim() || '评估完成，结论见维度得分。';
  a.assessedAt = dayjs().format('YYYY-MM-DD');
}

// ---------------- 复盘回检 ----------------

export function backcheckList(query: {
  keyword?: string;
  type?: string | null;
  status?: string | null;
  pageNum?: number;
  pageSize?: number;
}): PageData<QmsBackcheckTask> {
  const text = kw(query.keyword);
  const list = qmsCoreState.backcheckTasks.filter(t => {
    if (query.type && t.type !== query.type) return false;
    if (query.status && t.status !== query.status) return false;
    if (text && ![t.projectName, t.projectCode, t.backchecker, t.code, t.summary].some(v => kw(v).includes(text)))
      return false;
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function backcheckGet(id: string): QmsBackcheckTask {
  const t = qmsCoreState.backcheckTasks.find(x => x.id === id);
  if (!t) throw new Error('AUD-QMS-404 回检任务不存在');
  return deepClone(t);
}

export function backcheckCreate(cmd: {
  projectCode: string;
  projectName: string;
  type: BackcheckType;
  backchecker: string;
  summary: string;
}): string {
  if (!cmd.projectCode.trim()) throw new Error('AUD-QMS-400 项目编号不能为空');
  if (!cmd.projectName.trim()) throw new Error('AUD-QMS-400 项目名称不能为空');
  if (!cmd.backchecker.trim()) throw new Error('AUD-QMS-400 回检人不能为空');
  const id = uid('BC');
  qmsCoreState.backcheckTasks.unshift({
    id,
    code: `BC-2026-${String(qmsCoreState.backcheckTasks.length + 1).padStart(3, '0')}`,
    projectCode: cmd.projectCode.trim(),
    projectName: cmd.projectName.trim(),
    type: cmd.type,
    backchecker: cmd.backchecker.trim(),
    checkDate: dayjs().format('YYYY-MM-DD'),
    problemCount: 0,
    status: 'PENDING',
    summary: cmd.summary.trim() || '待现场回检。',
    problems: []
  });
  return id;
}

export function backcheckClose(id: string, problemCount: number, summary: string): void {
  const t = qmsCoreState.backcheckTasks.find(x => x.id === id);
  if (!t) throw new Error('AUD-QMS-404 回检任务不存在');
  if (t.status === 'CLOSED') throw new Error('AUD-QMS-409 已归档任务不可重复办理');
  t.problemCount = Math.max(0, Number(problemCount) || 0);
  t.summary = summary.trim() || t.summary;
  t.status = 'DONE';
  t.checkDate = dayjs().format('YYYY-MM-DD');
}
