/**
 * 20261225-chenweihua：W22 审计人才与胜任力演示内存库（reactive）。
 * 覆盖：审计人才档案、胜任力评估、培训班次、外部专家库；演示态新增 / 报名 / 开班 / 结班 /
 * 邀请 / 启停均实时改写本内存库，resetTalentCoreDemo() 复位。
 * 口径：超大型中央企业审计条线，部门、人名、职称、专业方向、日期与学时均为真实感中文数据。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import type { PageData } from '../../types';

// ---------------- 枚举与映射 ----------------

export type StaffTitle = 'SENIOR' | 'AUDITOR' | 'ASSISTANT' | 'CPA';
export type PerfGrade = 'A' | 'B' | 'C';
export type TrainStatus = 'BACKBONE' | 'GROWING' | 'EXPERT' | 'TO_IMPROVE';
export type CompetencyLevel = 'EXCELLENT' | 'MATCHED' | 'GAP' | 'LARGE_GAP';
export type TrainingType = 'ONBOARD' | 'PROFESSIONAL' | 'COMPLIANCE' | 'DIGITAL';
export type TrainingStatus = 'OPEN' | 'RUNNING' | 'FINISHED' | 'CANCELED';
export type ExpertStatus = 'AVAILABLE' | 'PAUSED';

export const STAFF_TITLE_MAP: Record<StaffTitle, string> = {
  SENIOR: '高级审计师',
  AUDITOR: '审计师',
  ASSISTANT: '助理审计师',
  CPA: '注册会计师'
};
export const STAFF_TITLE_OPTIONS = Object.entries(STAFF_TITLE_MAP).map(([value, label]) => ({
  label,
  value
}));

export const PERF_GRADE_MAP: Record<PerfGrade, string> = { A: 'A 优秀', B: 'B 良好', C: 'C 待改进' };

export const TRAIN_STATUS_MAP: Record<TrainStatus, string> = {
  BACKBONE: '骨干培养',
  GROWING: '在岗成长',
  EXPERT: '专家储备',
  TO_IMPROVE: '待提升'
};
export const TRAIN_STATUS_OPTIONS = Object.entries(TRAIN_STATUS_MAP).map(([value, label]) => ({
  label,
  value
}));

export const COMPETENCY_LEVEL_MAP: Record<CompetencyLevel, string> = {
  EXCELLENT: '优秀匹配',
  MATCHED: '匹配',
  GAP: '存在差距',
  LARGE_GAP: '差距较大'
};
export const COMPETENCY_LEVEL_OPTIONS = Object.entries(COMPETENCY_LEVEL_MAP).map(([value, label]) => ({
  label,
  value
}));

export const TRAINING_TYPE_MAP: Record<TrainingType, string> = {
  ONBOARD: '入职培训',
  PROFESSIONAL: '专业培训',
  COMPLIANCE: '合规培训',
  DIGITAL: '数字化培训'
};
export const TRAINING_TYPE_OPTIONS = Object.entries(TRAINING_TYPE_MAP).map(([value, label]) => ({
  label,
  value
}));

export const TRAINING_STATUS_MAP: Record<TrainingStatus, string> = {
  OPEN: '报名中',
  RUNNING: '进行中',
  FINISHED: '已结束',
  CANCELED: '已取消'
};

export const EXPERT_STATUS_MAP: Record<ExpertStatus, string> = {
  AVAILABLE: '可邀约',
  PAUSED: '已暂停'
};

// ---------------- 实体类型 ----------------

export interface StaffCert {
  name: string;
  issuer: string;
  issuedAt: string;
  validUntil: string;
}

export interface StaffCareer {
  date: string;
  event: string;
}

export interface StaffTraining {
  date: string;
  course: string;
  hours: number;
}

export interface AuditStaff {
  id: string;
  code: string;
  name: string;
  dept: string;
  position: string;
  title: StaffTitle;
  major: string;
  perfGrade: PerfGrade;
  trainStatus: TrainStatus;
  trainHours: number;
  years: number;
  certs: StaffCert[];
  career: StaffCareer[];
  training: StaffTraining[];
}

export interface CompetencyDim {
  name: string;
  weight: number;
  score: number;
}

export interface CompetencyAssess {
  id: string;
  staffId: string;
  staffName: string;
  dept: string;
  position: string;
  dims: CompetencyDim[];
  overall: number;
  matchDegree: number;
  matchLevel: CompetencyLevel;
  gapItems: string[];
}

export interface TrainingCourse {
  time: string;
  topic: string;
  teacher: string;
}

export interface TrainingStudent {
  name: string;
  dept: string;
  status: 'ENROLLED' | 'ATTENDED' | 'ABSENT';
}

export interface TrainingClass {
  id: string;
  code: string;
  name: string;
  type: TrainingType;
  instructor: string;
  orgDate: string;
  enrolled: number;
  capacity: number;
  status: TrainingStatus;
  summary: string;
  courses: TrainingCourse[];
  students: TrainingStudent[];
}

export interface ExpertReview {
  person: string;
  text: string;
  score: number;
}

export interface Expert {
  id: string;
  code: string;
  name: string;
  field: string;
  org: string;
  title: string;
  available: ExpertStatus;
  projects: number;
  resume: string;
  skills: string[];
  reviews: ExpertReview[];
}

// ---------------- 状态与播种 ----------------

export const talentCoreState = reactive({
  staff: [] as AuditStaff[],
  assessments: [] as CompetencyAssess[],
  classes: [] as TrainingClass[],
  experts: [] as Expert[]
});

function seedStaff(): AuditStaff[] {
  return [
    {
      id: 'TAL-2026-01',
      code: 'TAL-2026-01',
      name: '陈静怡',
      dept: '审计一部',
      position: '资深审计经理',
      title: 'SENIOR',
      major: '财务审计',
      perfGrade: 'A',
      trainStatus: 'BACKBONE',
      trainHours: 42,
      years: 14,
      certs: [
        { name: '高级审计师', issuer: '中国内部审计协会', issuedAt: '2019-08-12', validUntil: '长期有效' },
        { name: '国际注册内部审计师（CIA）', issuer: 'IIA', issuedAt: '2016-05-20', validUntil: '长期有效' }
      ],
      career: [
        { date: '2012-07-01', event: '入职集团审计部，任助理审计师' },
        { date: '2016-09-01', event: '晋升审计师，负责财务收支审计项目' },
        { date: '2021-03-01', event: '调任审计一部资深审计经理，牵头资金专项审计' },
        { date: '2026-01-15', event: '纳入集团审计骨干培养计划' }
      ],
      training: [
        { date: '2026-03-12', course: '财务报告舞弊识别专题', hours: 8 },
        { date: '2026-07-08', course: '数字化审计数据分析方法', hours: 16 },
        { date: '2026-11-19', course: '审计报告质量与问题定性', hours: 10 }
      ]
    },
    {
      id: 'TAL-2026-02',
      code: 'TAL-2026-02',
      name: '王雅琴',
      dept: '审计二部',
      position: '审计主管',
      title: 'SENIOR',
      major: '采购与供应链审计',
      perfGrade: 'A',
      trainStatus: 'EXPERT',
      trainHours: 38,
      years: 11,
      certs: [{ name: '高级审计师', issuer: '中国内部审计协会', issuedAt: '2021-11-05', validUntil: '长期有效' }],
      career: [
        { date: '2015-08-10', event: '入职集团审计部，参与采购循环审计' },
        { date: '2020-06-01', event: '晋升审计主管，牵头供应商准入与招标合规审计' },
        { date: '2026-02-20', event: '列入专家储备方向：采购与供应链风险' }
      ],
      training: [
        { date: '2026-04-16', course: '采购招标合规要点', hours: 12 },
        { date: '2026-09-23', course: '合同履约与付款控制复核', hours: 14 }
      ]
    },
    {
      id: 'TAL-2026-03',
      code: 'TAL-2026-03',
      name: '黄子涵',
      dept: '审计一部',
      position: '数字化审计专员',
      title: 'AUDITOR',
      major: '数据分析审计',
      perfGrade: 'A',
      trainStatus: 'BACKBONE',
      trainHours: 46,
      years: 6,
      certs: [
        { name: '审计师', issuer: '中国内部审计协会', issuedAt: '2022-09-18', validUntil: '长期有效' },
        {
          name: '数据分析师（中级）',
          issuer: '工业和信息化部教育与考试中心',
          issuedAt: '2023-06-30',
          validUntil: '长期有效'
        }
      ],
      career: [
        { date: '2020-07-15', event: '入职集团审计部，负责审计底稿与数据整理' },
        { date: '2023-04-01', event: '转岗数字化审计方向，建设费用报销异常识别模型' },
        { date: '2026-03-08', event: '承担审计数据分析规则迭代与培训支持' }
      ],
      training: [
        { date: '2026-02-26', course: 'SQL 审计取数实战', hours: 16 },
        { date: '2026-06-11', course: '异常检测规则设计与验证', hours: 18 },
        { date: '2026-10-29', course: '审计可视化报表制作', hours: 12 }
      ]
    },
    {
      id: 'TAL-2026-04',
      code: 'TAL-2026-04',
      name: '赵鹏飞',
      dept: '审计二部',
      position: 'IT 审计专员',
      title: 'AUDITOR',
      major: '信息系统审计',
      perfGrade: 'B',
      trainStatus: 'GROWING',
      trainHours: 30,
      years: 5,
      certs: [
        { name: '审计师', issuer: '中国内部审计协会', issuedAt: '2023-10-22', validUntil: '长期有效' },
        { name: 'CISA 备考在读', issuer: 'ISACA', issuedAt: '2025-04-10', validUntil: '考试中' }
      ],
      career: [
        { date: '2021-09-01', event: '入职集团信息化部，后转审计条线' },
        { date: '2024-03-01', event: '专职 IT 审计，承担系统权限与接口数据核查' },
        { date: '2026-04-12', event: '在岗成长：补充信息系统审计方法论' }
      ],
      training: [
        { date: '2026-05-20', course: '信息系统穿行测试操作指引', hours: 10 },
        { date: '2026-09-04', course: '账号权限生命周期核查', hours: 12 }
      ]
    },
    {
      id: 'TAL-2026-05',
      code: 'TAL-2026-05',
      name: '刘思远',
      dept: '审计三部',
      position: '投资审计主管',
      title: 'SENIOR',
      major: '投资与工程审计',
      perfGrade: 'B',
      trainStatus: 'EXPERT',
      trainHours: 33,
      years: 12,
      certs: [
        { name: '高级审计师', issuer: '中国内部审计协会', issuedAt: '2020-12-08', validUntil: '长期有效' },
        { name: '一级造价工程师', issuer: '住房和城乡建设部', issuedAt: '2018-03-16', validUntil: '长期有效' }
      ],
      career: [
        { date: '2014-07-20', event: '入职集团工程审计岗' },
        { date: '2019-05-01', event: '牵头工程结算造价复核项目' },
        { date: '2025-11-01', event: '转向重大对外投资投后管理审计' }
      ],
      training: [
        { date: '2026-03-27', course: '投后评估与经营跟踪审计', hours: 14 },
        { date: '2026-08-14', course: '工程变更与现场签证核查要点', hours: 12 }
      ]
    },
    {
      id: 'TAL-2026-06',
      code: 'TAL-2026-06',
      name: '李建国',
      dept: '审计一部',
      position: '工程审计经理',
      title: 'SENIOR',
      major: '工程审计',
      perfGrade: 'B',
      trainStatus: 'BACKBONE',
      trainHours: 28,
      years: 16,
      certs: [
        { name: '高级审计师', issuer: '中国内部审计协会', issuedAt: '2017-07-19', validUntil: '长期有效' },
        { name: '注册造价工程师', issuer: '住房和城乡建设部', issuedAt: '2014-10-25', validUntil: '长期有效' }
      ],
      career: [
        { date: '2010-04-12', event: '入职集团审计部，从事工程结算复核' },
        { date: '2018-08-01', event: '晋升工程审计经理，负责基建项目全过程审计' },
        { date: '2026-01-30', event: '骨干培养：工程审计经验沉淀与案例输出' }
      ],
      training: [{ date: '2026-06-25', course: '造价定额争议与定额套用复核', hours: 10 }]
    },
    {
      id: 'TAL-2026-07',
      code: 'TAL-2026-07',
      name: '郑丽华',
      dept: '审计二部',
      position: '审计师',
      title: 'AUDITOR',
      major: '财务审计',
      perfGrade: 'B',
      trainStatus: 'GROWING',
      trainHours: 26,
      years: 4,
      certs: [{ name: '审计师', issuer: '中国内部审计协会', issuedAt: '2024-11-15', validUntil: '长期有效' }],
      career: [
        { date: '2022-07-25', event: '入职集团审计部，任助理审计师' },
        { date: '2025-08-01', event: '晋升审计师，参与区域收入与回款专项审计' }
      ],
      training: [
        { date: '2026-04-30', course: '收入确认与函证程序实务', hours: 12 },
        { date: '2026-10-16', course: '应收款账龄分析与减值核查', hours: 10 }
      ]
    },
    {
      id: 'TAL-2026-08',
      code: 'TAL-2026-08',
      name: '孙浩宇',
      dept: '审计三部',
      position: '合规审计专员',
      title: 'ASSISTANT',
      major: '合规审计',
      perfGrade: 'C',
      trainStatus: 'TO_IMPROVE',
      trainHours: 18,
      years: 2,
      certs: [],
      career: [
        { date: '2024-09-10', event: '校招入职集团审计部，任助理审计师' },
        { date: '2026-05-20', event: '纳入待提升名单：加强合规与法规研读' }
      ],
      training: [{ date: '2026-07-17', course: '合规义务识别与法规跟踪基础', hours: 10 }]
    },
    {
      id: 'TAL-2026-09',
      code: 'TAL-2026-09',
      name: '周晓梅',
      dept: '审计三部',
      position: '审计主管',
      title: 'AUDITOR',
      major: '内控与制度审计',
      perfGrade: 'B',
      trainStatus: 'GROWING',
      trainHours: 29,
      years: 7,
      certs: [{ name: '审计师', issuer: '中国内部审计协会', issuedAt: '2021-05-28', validUntil: '长期有效' }],
      career: [
        { date: '2019-06-03', event: '入职集团审计部，参与内控评价项目' },
        { date: '2024-10-01', event: '晋升审计主管，负责制度梳理与控制缺陷复核' }
      ],
      training: [
        { date: '2026-05-22', course: '内控缺陷认定与整改跟踪', hours: 12 },
        { date: '2026-11-05', course: '审计档案与保密管理规范', hours: 8 }
      ]
    },
    {
      id: 'TAL-2026-10',
      code: 'TAL-2026-10',
      name: '吴国栋',
      dept: '审计一部',
      position: '审计师',
      title: 'CPA',
      major: '财务审计',
      perfGrade: 'B',
      trainStatus: 'GROWING',
      trainHours: 24,
      years: 8,
      certs: [
        { name: '注册会计师（CPA）', issuer: '中国注册会计师协会', issuedAt: '2020-12-30', validUntil: '长期有效' }
      ],
      career: [
        { date: '2018-03-19', event: '入职集团审计部，负责财务报表审计配合工作' },
        { date: '2023-09-01', event: '承担银行对账与资金循环复核模块' }
      ],
      training: [
        { date: '2026-08-27', course: '资金循环控制测试案例复盘', hours: 8 },
        { date: '2026-12-03', course: '审计证据充分性与底稿规范', hours: 10 }
      ]
    }
  ];
}

const MODEL_DIMS = [
  { name: '专业知识', weight: 25 },
  { name: '审计技能', weight: 25 },
  { name: '数据分析', weight: 20 },
  { name: '沟通协调', weight: 15 },
  { name: '职业道德', weight: 15 }
];

function dimsFromScores(scores: number[]): CompetencyDim[] {
  return MODEL_DIMS.map((d, i) => ({ name: d.name, weight: d.weight, score: scores[i] }));
}

function levelFromMatch(match: number): CompetencyLevel {
  if (match >= 85) return 'EXCELLENT';
  if (match >= 70) return 'MATCHED';
  if (match >= 55) return 'GAP';
  return 'LARGE_GAP';
}

function seedAssessments(): CompetencyAssess[] {
  const raw: Array<[string, string, string, string, number[], string[]]> = [
    ['TAL-2026-01', '陈静怡', '审计一部', '资深审计经理', [92, 90, 78, 88, 95], ['数据分析工具运用可进一步深化']],
    ['TAL-2026-02', '王雅琴', '审计二部', '审计主管', [88, 85, 72, 86, 90], ['数据分析维度偏弱，建议补充取数训练']],
    ['TAL-2026-03', '黄子涵', '审计一部', '数字化审计专员', [80, 78, 92, 76, 84], ['审计专业经验与项目统筹有待积累']],
    ['TAL-2026-04', '赵鹏飞', '审计二部', 'IT 审计专员', [72, 74, 82, 70, 80], ['财务审计基础与沟通表达需加强']],
    ['TAL-2026-05', '刘思远', '审计三部', '投资审计主管', [85, 84, 68, 82, 88], ['数据分析方法应用不足']],
    ['TAL-2026-06', '李建国', '审计一部', '工程审计经理', [86, 84, 60, 78, 90], ['数字化工具使用与年轻团队协作待提升']],
    ['TAL-2026-07', '郑丽华', '审计二部', '审计师', [74, 72, 66, 75, 82], ['审计技能与数据分析存在明显差距']],
    [
      'TAL-2026-08',
      '孙浩宇',
      '审计三部',
      '合规审计专员',
      [58, 55, 52, 60, 70],
      ['专业知识、审计技能与数据分析均需系统补强']
    ],
    ['TAL-2026-09', '周晓梅', '审计三部', '审计主管', [78, 76, 64, 80, 85], ['数据分析维度偏弱']],
    ['TAL-2026-10', '吴国栋', '审计一部', '审计师', [76, 74, 62, 72, 82], ['数据分析与沟通协调存在差距']]
  ];
  return raw.map(([staffId, name, dept, position, scores, gaps], idx) => {
    const dims = dimsFromScores(scores);
    const overall = Math.round(dims.reduce((s, d) => s + (d.score * d.weight) / 100, 0) * 10) / 10;
    const matchDegree = Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
    return {
      id: `CMP-2026-${String(idx + 1).padStart(2, '0')}`,
      staffId,
      staffName: name,
      dept,
      position,
      dims,
      overall,
      matchDegree,
      matchLevel: levelFromMatch(matchDegree),
      gapItems: gaps
    };
  });
}

function seedClasses(): TrainingClass[] {
  return [
    {
      id: 'TRN-2026-01',
      code: 'TRN-2026-01',
      name: '2026 年新入职审计人员岗位胜任力集训',
      type: 'ONBOARD',
      instructor: '陈静怡',
      orgDate: '2026-01-12 09:00',
      enrolled: 18,
      capacity: 25,
      status: 'FINISHED',
      summary: '面向新入职审计人员，覆盖审计流程、底稿规范、保密纪律与常用工具入门。',
      courses: [
        { time: '09:00-10:30', topic: '审计条线职责与作业流程总览', teacher: '陈静怡' },
        { time: '10:45-12:00', topic: '审计底稿编制与索引规范', teacher: '郑丽华' },
        { time: '14:00-16:00', topic: '审计保密纪律与行为规范', teacher: '周晓梅' }
      ],
      students: [
        { name: '孙浩宇', dept: '审计三部', status: 'ATTENDED' },
        { name: '郑丽华', dept: '审计二部', status: 'ATTENDED' }
      ]
    },
    {
      id: 'TRN-2026-02',
      code: 'TRN-2026-02',
      name: '财务报告舞弊识别专题研修班',
      type: 'PROFESSIONAL',
      instructor: '外部专家 顾明远',
      orgDate: '2026-03-12 09:30',
      enrolled: 22,
      capacity: 30,
      status: 'FINISHED',
      summary: '围绕收入确认、成本费用、存货与资金循环中的舞弊信号与核查方法展开。',
      courses: [
        { time: '09:30-11:30', topic: '财务舞弊常见手法与红旗信号', teacher: '顾明远' },
        { time: '14:00-16:30', topic: '典型舞弊案例剖析与核查程序', teacher: '顾明远' }
      ],
      students: [
        { name: '陈静怡', dept: '审计一部', status: 'ATTENDED' },
        { name: '吴国栋', dept: '审计一部', status: 'ATTENDED' }
      ]
    },
    {
      id: 'TRN-2026-03',
      code: 'TRN-2026-03',
      name: '数字化审计数据分析方法与规则建模',
      type: 'DIGITAL',
      instructor: '黄子涵',
      orgDate: '2026-07-08 09:00',
      enrolled: 26,
      capacity: 30,
      status: 'FINISHED',
      summary: '讲解审计取数口径、异常识别规则设计、样本验证与结果复核流程。',
      courses: [
        { time: '09:00-11:00', topic: '审计取数与数据清洗基础', teacher: '黄子涵' },
        { time: '13:30-15:30', topic: '异常识别规则设计与验证', teacher: '黄子涵' },
        { time: '15:45-17:00', topic: '规则结果复核与线索转化', teacher: '赵鹏飞' }
      ],
      students: [
        { name: '王雅琴', dept: '审计二部', status: 'ATTENDED' },
        { name: '孙浩宇', dept: '审计三部', status: 'ABSENT' }
      ]
    },
    {
      id: 'TRN-2026-04',
      code: 'TRN-2026-04',
      name: '采购招标与合同合规培训',
      type: 'COMPLIANCE',
      instructor: '王雅琴',
      orgDate: '2026-04-16 14:00',
      enrolled: 20,
      capacity: 28,
      status: 'FINISHED',
      summary: '对照采购与招标管理办法，梳理供应商选择、比价留痕与合同条款合规要点。',
      courses: [
        { time: '14:00-15:30', topic: '采购方式选择与招标限额标准', teacher: '王雅琴' },
        { time: '15:45-17:00', topic: '合同条款与履约验收合规核查', teacher: '周晓梅' }
      ],
      students: [{ name: '刘思远', dept: '审计三部', status: 'ATTENDED' }]
    },
    {
      id: 'TRN-2026-05',
      code: 'TRN-2026-05',
      name: '信息系统审计穿行测试实操班',
      type: 'DIGITAL',
      instructor: '赵鹏飞',
      orgDate: '2026-05-20 09:30',
      enrolled: 16,
      capacity: 20,
      status: 'FINISHED',
      summary: '以典型业务系统为例，练习权限核查、流程穿越与接口数据核对程序。',
      courses: [
        { time: '09:30-11:30', topic: '系统权限与角色矩阵核查', teacher: '赵鹏飞' },
        { time: '14:00-16:00', topic: '接口数据一致性核对实操', teacher: '赵鹏飞' }
      ],
      students: [{ name: '黄子涵', dept: '审计一部', status: 'ATTENDED' }]
    },
    {
      id: 'TRN-2026-06',
      code: 'TRN-2026-06',
      name: '工程结算造价复核与定额套用培训',
      type: 'PROFESSIONAL',
      instructor: '李建国',
      orgDate: '2026-06-25 13:30',
      enrolled: 14,
      capacity: 20,
      status: 'FINISHED',
      summary: '围绕定额套用、工程量复核、现场签证与结算争议处理展开案例教学。',
      courses: [
        { time: '13:30-15:00', topic: '工程量计算与现场测量复核', teacher: '李建国' },
        { time: '15:15-17:00', topic: '定额争议与结算核减要点', teacher: '李建国' }
      ],
      students: [{ name: '刘思远', dept: '审计三部', status: 'ATTENDED' }]
    },
    {
      id: 'TRN-2026-07',
      code: 'TRN-2026-07',
      name: '2026 年下半年合规义务与法规更新解读',
      type: 'COMPLIANCE',
      instructor: '周晓梅',
      orgDate: '2026-12-08 14:00',
      enrolled: 24,
      capacity: 35,
      status: 'RUNNING',
      summary: '梳理年内发布的与集团经营相关的法规、监管要求及内部制度更新要点。',
      courses: [
        { time: '14:00-15:30', topic: '年内法规变更与合规义务对照', teacher: '周晓梅' },
        { time: '15:45-17:00', topic: '内部制度修订与执行衔接要求', teacher: '王雅琴' }
      ],
      students: [
        { name: '孙浩宇', dept: '审计三部', status: 'ENROLLED' },
        { name: '郑丽华', dept: '审计二部', status: 'ENROLLED' }
      ]
    },
    {
      id: 'TRN-2026-08',
      code: 'TRN-2026-08',
      name: '审计报告质量与问题定性专题',
      type: 'PROFESSIONAL',
      instructor: '陈静怡',
      orgDate: '2026-12-18 09:30',
      enrolled: 21,
      capacity: 30,
      status: 'OPEN',
      summary: '讲解问题分级定性、表述口径、证据链支撑与报告反馈意见处理。',
      courses: [
        { time: '09:30-11:30', topic: '问题定性口径与表述规范', teacher: '陈静怡' },
        { time: '14:00-16:00', topic: '审计建议与整改意见撰写', teacher: '郑丽华' }
      ],
      students: [{ name: '吴国栋', dept: '审计一部', status: 'ENROLLED' }]
    },
    {
      id: 'TRN-2026-09',
      code: 'TRN-2026-09',
      name: '审计可视化报表与数据呈现训练营',
      type: 'DIGITAL',
      instructor: '黄子涵',
      orgDate: '2026-12-26 13:30',
      enrolled: 12,
      capacity: 24,
      status: 'OPEN',
      summary: '练习审计看板、异常分布与项目进度的数据呈现方式，输出可复用报表模板。',
      courses: [
        { time: '13:30-15:00', topic: '审计指标口径与图表选择', teacher: '黄子涵' },
        { time: '15:15-17:00', topic: '看板搭建与可视化案例复盘', teacher: '黄子涵' }
      ],
      students: []
    },
    {
      id: 'TRN-2026-10',
      code: 'TRN-2026-10',
      name: '内控评价流程与控制测试实操轮训',
      type: 'PROFESSIONAL',
      instructor: '周晓梅',
      orgDate: '2026-11-20 09:00',
      enrolled: 19,
      capacity: 25,
      status: 'CANCELED',
      summary: '原计划开展内控评价流程轮训，因年度计划调整暂缓，后续顺延至 2027 年一季度。',
      courses: [{ time: '09:00-11:00', topic: '内控了解与控制测试程序', teacher: '周晓梅' }],
      students: []
    }
  ];
}

function seedExperts(): Expert[] {
  return [
    {
      id: 'EXP-2026-01',
      code: 'EXP-2026-01',
      name: '顾明远',
      field: '财务审计与舞弊调查',
      org: '外部会计师事务所',
      title: '合伙人 / 注册会计师',
      available: 'AVAILABLE',
      projects: 12,
      resume: '从事财务审计与舞弊调查 22 年，服务大型集团上市公司年报审计与专项调查，擅长收入循环与资金舞弊核查。',
      skills: ['舞弊调查', '收入确认核查', '资金循环审计', '审计培训授课'],
      reviews: [
        { person: '陈静怡', text: '案例剖析深入，能结合现场实际给出可落地的核查思路。', score: 5 },
        { person: '郑丽华', text: '讲解条理清晰，对报表项目舞弊信号归纳到位。', score: 5 }
      ]
    },
    {
      id: 'EXP-2026-02',
      code: 'EXP-2026-02',
      name: '林兆丰',
      field: '工程造价与工程审计',
      org: '工程咨询研究院',
      title: '教授级高级工程师',
      available: 'AVAILABLE',
      projects: 9,
      resume: '长期从事工程造价咨询与工程结算审计，熟悉定额套用、现场签证与索赔争议处理，主持多项大型基建项目复核。',
      skills: ['造价复核', '定额套用', '现场签证核查', '工程索赔'],
      reviews: [{ person: '李建国', text: '定额争议把握准确，复核意见专业权威。', score: 5 }]
    },
    {
      id: 'EXP-2026-03',
      code: 'EXP-2026-03',
      name: '许文清',
      field: '信息系统与数据审计',
      org: '信息化技术研究中心',
      title: '高级研究员',
      available: 'AVAILABLE',
      projects: 8,
      resume: '专注信息系统审计、数据质量评估与异常检测建模，参与多家大型企业 IT 审计体系建设。',
      skills: ['IT 审计', '权限核查', '数据建模', '接口核对'],
      reviews: [{ person: '赵鹏飞', text: '对系统控制薄弱点识别精准，技术沟通能力强。', score: 4 }]
    },
    {
      id: 'EXP-2026-04',
      code: 'EXP-2026-04',
      name: '宋培坚',
      field: '采购与供应链合规',
      org: '行业合规咨询机构',
      title: '合规总监',
      available: 'PAUSED',
      projects: 6,
      resume:
        '供应链合规与招投标风控从业 15 年，熟悉供应商准入、招标流程合规与关联交易识别，现承担外部咨询项目暂不能受邀。',
      skills: ['采购合规', '供应商评价', '招投标风控', '关联交易识别'],
      reviews: [{ person: '王雅琴', text: '供应商准入体系建议贴合实际，可操作性强。', score: 4 }]
    },
    {
      id: 'EXP-2026-05',
      code: 'EXP-2026-05',
      name: '唐雨桐',
      field: '内控与风险管理',
      org: '管理咨询公司',
      title: '资深咨询顾问',
      available: 'AVAILABLE',
      projects: 10,
      resume: '服务中央企业内控体系建设、风险评估与内控评价项目，熟悉 COSO 框架与配套指引落地方法。',
      skills: ['内控评价', '风险评估', '控制缺陷认定', '制度梳理'],
      reviews: [{ person: '周晓梅', text: '内控缺陷分级把握稳健，培训材料体系完整。', score: 5 }]
    },
    {
      id: 'EXP-2026-06',
      code: 'EXP-2026-06',
      name: '韩振邦',
      field: '投资与并购审计',
      org: '证券投资咨询机构',
      title: '董事总经理',
      available: 'AVAILABLE',
      projects: 7,
      resume: '长期从事并购投后管理与投资项目审计，熟悉被投企业经营跟踪、业绩对赌与投后风险识别。',
      skills: ['投后管理', '并购整合', '业绩对赌', '投资风险评估'],
      reviews: [{ person: '刘思远', text: '对投后跟踪指标理解深刻，能提示前瞻性风险。', score: 5 }]
    },
    {
      id: 'EXP-2026-07',
      code: 'EXP-2026-07',
      name: '冯淑华',
      field: '合规与法规解读',
      org: '律师事务所',
      title: '高级合伙人',
      available: 'PAUSED',
      projects: 5,
      resume: '专注企业合规、合同与劳动法律事务，擅长法规条文适用分析与合规风险定性，近期律所项目排期已满。',
      skills: ['合规解读', '合同法律风险', '劳动用工', '法规适用'],
      reviews: [{ person: '孙浩宇', text: '法规条文讲解清晰，定性依据引用规范。', score: 4 }]
    },
    {
      id: 'EXP-2026-08',
      code: 'EXP-2026-08',
      name: '梁守正',
      field: '税务审计与稽查应对',
      org: '税务师事务所',
      title: '首席税务师',
      available: 'AVAILABLE',
      projects: 11,
      resume: '从事税务审计与税务风险咨询 18 年，覆盖流转税、企业所得税、发票合规与稽查事项应对。',
      skills: ['税务审计', '发票合规', '税收优惠核查', '稽查应对'],
      reviews: [{ person: '吴国栋', text: '发票异常线索识别经验丰富，复核结论可靠。', score: 5 }]
    },
    {
      id: 'EXP-2026-09',
      code: 'EXP-2026-09',
      name: '苏婉仪',
      field: '工程与采购造价经济',
      org: '高校管理学院',
      title: '副教授',
      available: 'AVAILABLE',
      projects: 4,
      resume: '研究供应链成本与采购经济评价，参与采购经济性后评估与成本对标分析课题。',
      skills: ['成本对标', '采购经济性评价', '成本分析'],
      reviews: []
    },
    {
      id: 'EXP-2026-10',
      code: 'EXP-2026-10',
      name: '董其昌',
      field: '反腐败与廉洁从业调查',
      org: '廉政研究机构',
      title: '研究员',
      available: 'PAUSED',
      projects: 6,
      resume: '专注廉洁风险防控与职务舞弊线索调查，熟悉谈话访谈、证据固定与廉洁从业教育，当前课题在研暂不参与项目。',
      skills: ['廉洁调查', '访谈谈话', '线索梳理', '廉洁教育'],
      reviews: [{ person: '陈静怡', text: '访谈提纲设计专业，线索梳理逻辑严密。', score: 4 }]
    }
  ];
}

export function resetTalentCoreDemo(): void {
  talentCoreState.staff = seedStaff();
  talentCoreState.assessments = seedAssessments();
  talentCoreState.classes = seedClasses();
  talentCoreState.experts = seedExperts();
}

resetTalentCoreDemo();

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

let seq = 6000;
function uid(prefix: string): string {
  seq += 1;
  return `${prefix}-d${seq}`;
}

// ---------------- 人才档案 ----------------

export function staffStats(): { total: number; senior: number; majorCount: number; trainHours: number } {
  const list = talentCoreState.staff;
  return {
    total: list.length,
    senior: list.filter(s => s.title === 'SENIOR').length,
    majorCount: new Set(list.map(s => s.major)).size,
    trainHours: list.reduce((sum, s) => sum + s.trainHours, 0)
  };
}

export function staffPage(query: {
  title?: StaffTitle | null;
  major?: string | null;
  trainStatus?: TrainStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<AuditStaff> {
  const text = kw(query.keyword);
  const list = talentCoreState.staff.filter(s => {
    if (query.title && s.title !== query.title) return false;
    if (query.major && s.major !== query.major) return false;
    if (query.trainStatus && s.trainStatus !== query.trainStatus) return false;
    if (text) {
      const hit = [s.name, s.code, s.dept, s.position, s.major, s.title].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function staffMajors(): string[] {
  return [...new Set(talentCoreState.staff.map(s => s.major))];
}

export function staffGet(id: string): AuditStaff {
  const s = talentCoreState.staff.find(x => x.id === id);
  if (!s) throw new Error('AUD-TAL-404 人才档案不存在');
  return JSON.parse(JSON.stringify(s)) as AuditStaff;
}

export function staffCreate(cmd: {
  name: string;
  dept: string;
  position: string;
  title: StaffTitle;
  major: string;
  trainHours: number;
}): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-TAL-400 姓名不能为空');
  if (!cmd.dept?.trim()) throw new Error('AUD-TAL-400 部门不能为空');
  const id = uid('TAL-2026');
  const code = `TAL-2026-${String(talentCoreState.staff.length + 1).padStart(2, '0')}`;
  talentCoreState.staff.unshift({
    id,
    code,
    name,
    dept: cmd.dept.trim(),
    position: cmd.position?.trim() || '审计专员',
    title: cmd.title || 'ASSISTANT',
    major: cmd.major?.trim() || '财务审计',
    perfGrade: 'B',
    trainStatus: 'GROWING',
    trainHours: Number(cmd.trainHours) || 0,
    years: 1,
    certs: [],
    career: [{ date: dayjs().format('YYYY-MM-DD'), event: '新入职，建立人才档案' }],
    training: []
  });
  return id;
}

export function staffUpdate(
  id: string,
  cmd: { name: string; dept: string; position: string; title: StaffTitle; major: string; trainHours: number }
): void {
  const s = talentCoreState.staff.find(x => x.id === id);
  if (!s) throw new Error('AUD-TAL-404 人才档案不存在');
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-TAL-400 姓名不能为空');
  if (!cmd.dept?.trim()) throw new Error('AUD-TAL-400 部门不能为空');
  const hours = Number(cmd.trainHours);
  if (Number.isNaN(hours) || hours < 0) throw new Error('AUD-TAL-400 年度培训学时须为不小于 0 的数字');
  s.name = name;
  s.dept = cmd.dept.trim();
  s.position = cmd.position?.trim() || s.position;
  s.title = cmd.title || s.title;
  s.major = cmd.major?.trim() || s.major;
  s.trainHours = hours;
}

export function staffRemove(id: string): void {
  const idx = talentCoreState.staff.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-TAL-404 人才档案不存在');
  talentCoreState.staff.splice(idx, 1);
}

export function staffSetTrainStatus(id: string, status: TrainStatus): void {
  const s = talentCoreState.staff.find(x => x.id === id);
  if (!s) throw new Error('AUD-TAL-404 人才档案不存在');
  if (!['BACKBONE', 'GROWING', 'EXPERT', 'TO_IMPROVE'].includes(status)) {
    throw new Error('AUD-TAL-400 非法培养状态');
  }
  s.trainStatus = status;
  s.career.unshift({ date: dayjs().format('YYYY-MM-DD'), event: `培养状态调整为「${TRAIN_STATUS_MAP[status]}」` });
}

export function staffTrainingSave(id: string, record: StaffTraining, index?: number): void {
  const s = talentCoreState.staff.find(x => x.id === id);
  if (!s) throw new Error('AUD-TAL-404 人才档案不存在');
  if (!record.date || !record.course.trim()) throw new Error('AUD-TAL-400 培训日期与课程名称不能为空');
  const hours = Number(record.hours);
  if (Number.isNaN(hours) || hours < 0) throw new Error('AUD-TAL-400 培训学时须为不小于 0 的数字');
  const row = { date: record.date, course: record.course.trim(), hours };
  if (typeof index === 'number' && index >= 0 && index < s.training.length) {
    s.training[index] = row;
  } else {
    s.training.unshift(row);
    s.trainHours += hours;
  }
}

export function staffTrainingRemove(id: string, index: number): void {
  const s = talentCoreState.staff.find(x => x.id === id);
  if (!s) throw new Error('AUD-TAL-404 人才档案不存在');
  if (index < 0 || index >= s.training.length) throw new Error('AUD-TAL-404 培训记录不存在');
  const [removed] = s.training.splice(index, 1);
  s.trainHours = Math.max(0, s.trainHours - removed.hours);
}

export function staffCertSave(id: string, cert: StaffCert, index?: number): void {
  const s = talentCoreState.staff.find(x => x.id === id);
  if (!s) throw new Error('AUD-TAL-404 人才档案不存在');
  if (!cert.name.trim() || !cert.issuedAt) throw new Error('AUD-TAL-400 证书名称与取得日期不能为空');
  const row: StaffCert = {
    name: cert.name.trim(),
    issuer: cert.issuer.trim() || '未知发证机构',
    issuedAt: cert.issuedAt,
    validUntil: cert.validUntil || '长期有效'
  };
  if (typeof index === 'number' && index >= 0 && index < s.certs.length) s.certs[index] = row;
  else s.certs.unshift(row);
}

export function staffCertRemove(id: string, index: number): void {
  const s = talentCoreState.staff.find(x => x.id === id);
  if (!s) throw new Error('AUD-TAL-404 人才档案不存在');
  if (index < 0 || index >= s.certs.length) throw new Error('AUD-TAL-404 证书不存在');
  s.certs.splice(index, 1);
}

export function staffCareerAdd(id: string, event: string, date?: string): void {
  const s = talentCoreState.staff.find(x => x.id === id);
  if (!s) throw new Error('AUD-TAL-404 人才档案不存在');
  const text = (event || '').trim();
  if (!text) throw new Error('AUD-TAL-400 轨迹事件不能为空');
  s.career.unshift({ date: date || dayjs().format('YYYY-MM-DD'), event: text });
}

export function staffCareerRemove(id: string, index: number): void {
  const s = talentCoreState.staff.find(x => x.id === id);
  if (!s) throw new Error('AUD-TAL-404 人才档案不存在');
  if (index < 0 || index >= s.career.length) throw new Error('AUD-TAL-404 轨迹记录不存在');
  s.career.splice(index, 1);
}

// ---------------- 胜任力模型 ----------------

export function competencyModel(): CompetencyDim[] {
  return MODEL_DIMS.map(d => ({ name: d.name, weight: d.weight, score: 0 }));
}

export function competencyPage(query: {
  position?: string | null;
  level?: CompetencyLevel | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<CompetencyAssess> {
  const text = kw(query.keyword);
  const list = talentCoreState.assessments.filter(a => {
    if (query.level && a.matchLevel !== query.level) return false;
    if (query.position && a.position !== query.position) return false;
    if (text) {
      const hit = [a.staffName, a.dept, a.position, a.id].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function competencyPositions(): string[] {
  return [...new Set(talentCoreState.assessments.map(a => a.position))];
}

export function competencyGet(id: string): CompetencyAssess {
  const a = talentCoreState.assessments.find(x => x.id === id);
  if (!a) throw new Error('AUD-CMP-404 评估记录不存在');
  return JSON.parse(JSON.stringify(a)) as CompetencyAssess;
}

export function competencyLaunch(staffId: string): string {
  const staff = talentCoreState.staff.find(s => s.id === staffId);
  if (!staff) throw new Error('AUD-CMP-400 请选择待评估人员');
  const latest = talentCoreState.assessments.find(a => a.staffId === staffId);
  const base = latest ? latest.dims.map(d => d.score) : [70, 70, 70, 70, 70];
  const dims = dimsFromScores(base);
  const overall = Math.round(dims.reduce((s, d) => s + (d.score * d.weight) / 100, 0) * 10) / 10;
  const matchDegree = Math.round((dims.reduce((s, d) => s + d.score, 0) / dims.length) * 10) / 10;
  const id = uid('CMP-2026');
  talentCoreState.assessments.unshift({
    id,
    staffId: staff.id,
    staffName: staff.name,
    dept: staff.dept,
    position: staff.position,
    dims,
    overall,
    matchDegree,
    matchLevel: levelFromMatch(matchDegree),
    gapItems: dims.filter(d => d.score < 70).map(d => `${d.name}维度得分偏低，建议重点补强`)
  });
  return id;
}

export function competencySaveScores(id: string, scores: number[]): void {
  const a = talentCoreState.assessments.find(x => x.id === id);
  if (!a) throw new Error('AUD-CMP-404 评估记录不存在');
  if (!Array.isArray(scores) || scores.length !== MODEL_DIMS.length) {
    throw new Error('AUD-CMP-400 维度得分数量与模型不一致');
  }
  const normalized = scores.map(v => Number(v));
  if (normalized.some(v => Number.isNaN(v) || v < 0 || v > 100)) {
    throw new Error('AUD-CMP-400 各维度得分须为 0-100 的数字');
  }
  a.dims = dimsFromScores(normalized);
  a.overall = Math.round(a.dims.reduce((s, d) => s + (d.score * d.weight) / 100, 0) * 10) / 10;
  a.matchDegree = Math.round((a.dims.reduce((s, d) => s + d.score, 0) / a.dims.length) * 10) / 10;
  a.matchLevel = levelFromMatch(a.matchDegree);
  a.gapItems = a.dims.filter(d => d.score < 70).map(d => `${d.name}维度得分偏低，建议重点补强`);
}

export function competencyRemove(id: string): void {
  const idx = talentCoreState.assessments.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-CMP-404 评估记录不存在');
  talentCoreState.assessments.splice(idx, 1);
}

export function competencyModelSave(weights: number[]): void {
  if (!Array.isArray(weights) || weights.length !== MODEL_DIMS.length) {
    throw new Error('AUD-CMP-400 权重数量与维度不一致');
  }
  const nums = weights.map(w => Number(w));
  if (nums.some(w => Number.isNaN(w) || w < 0 || w > 100)) throw new Error('AUD-CMP-400 权重须为 0-100 的数字');
  const sum = nums.reduce((a, b) => a + b, 0);
  if (Math.abs(sum - 100) > 0.01) throw new Error(`AUD-CMP-400 权重合计须为 100%，当前为 ${sum}%`);
  MODEL_DIMS.forEach((d, i) => {
    d.weight = nums[i];
  });
  // 权重调整后按新权重重算存量评估综合得分
  talentCoreState.assessments.forEach(a => {
    a.overall = Math.round(a.dims.reduce((s, d) => s + (d.score * d.weight) / 100, 0) * 10) / 10;
  });
}

// ---------------- 培训班次 ----------------

export function trainingPage(query: {
  type?: TrainingType | null;
  status?: TrainingStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<TrainingClass> {
  const text = kw(query.keyword);
  const list = talentCoreState.classes.filter(c => {
    if (query.type && c.type !== query.type) return false;
    if (query.status && c.status !== query.status) return false;
    if (text) {
      const hit = [c.name, c.code, c.instructor, c.summary].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function trainingGet(id: string): TrainingClass {
  const c = talentCoreState.classes.find(x => x.id === id);
  if (!c) throw new Error('AUD-TRN-404 培训班次不存在');
  return JSON.parse(JSON.stringify(c)) as TrainingClass;
}

export function trainingCreate(cmd: {
  name: string;
  type: TrainingType;
  instructor: string;
  orgDate: string;
  capacity: number;
  summary: string;
}): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-TRN-400 班次名称不能为空');
  if (!cmd.orgDate?.trim()) throw new Error('AUD-TRN-400 开班时间不能为空');
  const id = uid('TRN-2026');
  const code = `TRN-2026-${String(talentCoreState.classes.length + 1).padStart(2, '0')}`;
  talentCoreState.classes.unshift({
    id,
    code,
    name,
    type: cmd.type || 'PROFESSIONAL',
    instructor: cmd.instructor?.trim() || '待定',
    orgDate: cmd.orgDate.trim(),
    enrolled: 0,
    capacity: Number(cmd.capacity) || 30,
    status: 'OPEN',
    summary: cmd.summary?.trim() || '',
    courses: [],
    students: []
  });
  return id;
}

export function trainingRegister(id: string): void {
  const c = talentCoreState.classes.find(x => x.id === id);
  if (!c) throw new Error('AUD-TRN-404 培训班次不存在');
  if (c.status !== 'OPEN') throw new Error('AUD-TRN-409 仅报名中的班次可报名');
  if (c.enrolled >= c.capacity) throw new Error('AUD-TRN-409 班次报名名额已满');
  c.enrolled += 1;
  c.students.push({ name: '当前登录用户', dept: '审计部（演示）', status: 'ENROLLED' });
}

export function trainingStart(id: string): void {
  const c = talentCoreState.classes.find(x => x.id === id);
  if (!c) throw new Error('AUD-TRN-404 培训班次不存在');
  if (c.status !== 'OPEN') throw new Error('AUD-TRN-409 仅报名中的班次可开班');
  c.status = 'RUNNING';
}

export function trainingFinish(id: string): void {
  const c = talentCoreState.classes.find(x => x.id === id);
  if (!c) throw new Error('AUD-TRN-404 培训班次不存在');
  if (c.status !== 'RUNNING') throw new Error('AUD-TRN-409 仅进行中的班次可结班');
  c.status = 'FINISHED';
}

export function trainingCancel(id: string): void {
  const c = talentCoreState.classes.find(x => x.id === id);
  if (!c) throw new Error('AUD-TRN-404 培训班次不存在');
  if (c.status !== 'OPEN') throw new Error('AUD-TRN-409 仅报名中的班次可取消');
  c.status = 'CANCELED';
}

export function trainingUpdate(
  id: string,
  cmd: { name: string; type: TrainingType; instructor: string; orgDate: string; capacity: number; summary: string }
): void {
  const c = talentCoreState.classes.find(x => x.id === id);
  if (!c) throw new Error('AUD-TRN-404 培训班次不存在');
  if (c.status !== 'OPEN') throw new Error('AUD-TRN-409 仅报名中的班次可编辑，开班后请走变更流程');
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-TRN-400 班次名称不能为空');
  if (!cmd.orgDate?.trim()) throw new Error('AUD-TRN-400 开班时间不能为空');
  const capacity = Number(cmd.capacity);
  if (!Number.isInteger(capacity) || capacity <= 0) throw new Error('AUD-TRN-400 名额必须为大于 0 的整数');
  if (capacity < c.enrolled) throw new Error(`AUD-TRN-400 名额不能小于已报名人数（${c.enrolled}）`);
  c.name = name;
  c.type = cmd.type;
  c.instructor = cmd.instructor?.trim() || '待定';
  c.orgDate = cmd.orgDate.trim();
  c.capacity = capacity;
  c.summary = cmd.summary?.trim() || '';
}

export function trainingRemove(id: string): void {
  const idx = talentCoreState.classes.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-TRN-404 培训班次不存在');
  const c = talentCoreState.classes[idx];
  if (c.status === 'RUNNING') throw new Error('AUD-TRN-409 进行中的班次不可删除，请先结班或取消');
  talentCoreState.classes.splice(idx, 1);
}

export function courseSave(classId: string, course: TrainingCourse, index?: number): void {
  const c = talentCoreState.classes.find(x => x.id === classId);
  if (!c) throw new Error('AUD-TRN-404 培训班次不存在');
  if (!course.time?.trim() || !course.topic?.trim()) throw new Error('AUD-TRN-400 课程时间与主题不能为空');
  if (typeof index === 'number' && index >= 0 && index < c.courses.length) {
    c.courses[index] = {
      time: course.time.trim(),
      topic: course.topic.trim(),
      teacher: course.teacher?.trim() || '待定'
    };
  } else {
    c.courses.push({ time: course.time.trim(), topic: course.topic.trim(), teacher: course.teacher?.trim() || '待定' });
  }
}

export function courseRemove(classId: string, index: number): void {
  const c = talentCoreState.classes.find(x => x.id === classId);
  if (!c) throw new Error('AUD-TRN-404 培训班次不存在');
  if (index < 0 || index >= c.courses.length) throw new Error('AUD-TRN-404 课程不存在');
  c.courses.splice(index, 1);
}

export function studentSave(classId: string, student: TrainingStudent, index?: number): void {
  const c = talentCoreState.classes.find(x => x.id === classId);
  if (!c) throw new Error('AUD-TRN-404 培训班次不存在');
  if (!student.name?.trim() || !student.dept?.trim()) throw new Error('AUD-TRN-400 学员姓名与部门不能为空');
  if (typeof index === 'number' && index >= 0 && index < c.students.length) {
    c.students[index] = { name: student.name.trim(), dept: student.dept.trim(), status: student.status };
    return;
  }
  if (c.status === 'CANCELED' || c.status === 'FINISHED') throw new Error('AUD-TRN-409 已结束/取消的班次不可登记学员');
  if (c.enrolled >= c.capacity) throw new Error('AUD-TRN-409 班次报名名额已满');
  c.students.push({ name: student.name.trim(), dept: student.dept.trim(), status: student.status || 'ENROLLED' });
  c.enrolled += 1;
}

export function studentRemove(classId: string, index: number): void {
  const c = talentCoreState.classes.find(x => x.id === classId);
  if (!c) throw new Error('AUD-TRN-404 培训班次不存在');
  if (index < 0 || index >= c.students.length) throw new Error('AUD-TRN-404 学员记录不存在');
  c.students.splice(index, 1);
  c.enrolled = Math.max(0, c.enrolled - 1);
}

export function studentSetStatus(classId: string, index: number, status: TrainingStudent['status']): void {
  const c = talentCoreState.classes.find(x => x.id === classId);
  if (!c) throw new Error('AUD-TRN-404 培训班次不存在');
  const s = c.students[index];
  if (!s) throw new Error('AUD-TRN-404 学员记录不存在');
  if (!['ENROLLED', 'ATTENDED', 'ABSENT'].includes(status)) throw new Error('AUD-TRN-400 非法出勤状态');
  s.status = status;
}

// ---------------- 专家库 ----------------

export function expertFields(): string[] {
  return [...new Set(talentCoreState.experts.map(e => e.field))];
}

export function expertPage(query: {
  field?: string | null;
  available?: ExpertStatus | null;
  keyword?: string;
  pageNum?: number;
  pageSize?: number;
}): PageData<Expert> {
  const text = kw(query.keyword);
  const list = talentCoreState.experts.filter(e => {
    if (query.field && e.field !== query.field) return false;
    if (query.available && e.available !== query.available) return false;
    if (text) {
      const hit = [e.name, e.code, e.org, e.title, e.field, ...e.skills].some(v => kw(v).includes(text));
      if (!hit) return false;
    }
    return true;
  });
  return paginate(list, query.pageNum, query.pageSize);
}

export function expertGet(id: string): Expert {
  const e = talentCoreState.experts.find(x => x.id === id);
  if (!e) throw new Error('AUD-EXP-404 专家不存在');
  return JSON.parse(JSON.stringify(e)) as Expert;
}

export function expertInvite(cmd: { name: string; field: string; org: string; title: string }): string {
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-EXP-400 专家姓名不能为空');
  if (!cmd.field?.trim()) throw new Error('AUD-EXP-400 专业领域不能为空');
  const id = uid('EXP-2026');
  const code = `EXP-2026-${String(talentCoreState.experts.length + 1).padStart(2, '0')}`;
  talentCoreState.experts.unshift({
    id,
    code,
    name,
    field: cmd.field.trim(),
    org: cmd.org?.trim() || '外部机构',
    title: cmd.title?.trim() || '专家',
    available: 'AVAILABLE',
    projects: 0,
    resume: '新登记专家，履历信息待补充完善。',
    skills: [],
    reviews: []
  });
  return id;
}

export function expertToggle(id: string): void {
  const e = talentCoreState.experts.find(x => x.id === id);
  if (!e) throw new Error('AUD-EXP-404 专家不存在');
  e.available = e.available === 'AVAILABLE' ? 'PAUSED' : 'AVAILABLE';
}

export function expertUpdate(
  id: string,
  cmd: { name: string; field: string; org: string; title: string; resume: string }
): void {
  const e = talentCoreState.experts.find(x => x.id === id);
  if (!e) throw new Error('AUD-EXP-404 专家不存在');
  const name = (cmd.name || '').trim();
  if (!name) throw new Error('AUD-EXP-400 专家姓名不能为空');
  if (!cmd.field?.trim()) throw new Error('AUD-EXP-400 专业领域不能为空');
  e.name = name;
  e.field = cmd.field.trim();
  e.org = cmd.org?.trim() || '外部机构';
  e.title = cmd.title?.trim() || '专家';
  e.resume = cmd.resume?.trim() || e.resume;
}

export function expertRemove(id: string): void {
  const idx = talentCoreState.experts.findIndex(x => x.id === id);
  if (idx < 0) throw new Error('AUD-EXP-404 专家不存在');
  talentCoreState.experts.splice(idx, 1);
}

export function expertSkillSave(id: string, skill: string, index?: number): void {
  const e = talentCoreState.experts.find(x => x.id === id);
  if (!e) throw new Error('AUD-EXP-404 专家不存在');
  const value = (skill || '').trim();
  if (!value) throw new Error('AUD-EXP-400 擅长方向不能为空');
  if (typeof index === 'number' && index >= 0 && index < e.skills.length) {
    e.skills[index] = value;
  } else if (!e.skills.includes(value)) {
    e.skills.push(value);
  }
}

export function expertSkillRemove(id: string, index: number): void {
  const e = talentCoreState.experts.find(x => x.id === id);
  if (!e) throw new Error('AUD-EXP-404 专家不存在');
  if (index < 0 || index >= e.skills.length) throw new Error('AUD-EXP-404 擅长方向不存在');
  e.skills.splice(index, 1);
}

export function expertReviewSave(id: string, review: ExpertReview, index?: number): void {
  const e = talentCoreState.experts.find(x => x.id === id);
  if (!e) throw new Error('AUD-EXP-404 专家不存在');
  if (!review.person?.trim() || !review.text?.trim()) throw new Error('AUD-EXP-400 评价人与评价内容不能为空');
  const score = Number(review.score);
  if (!Number.isInteger(score) || score < 1 || score > 5) throw new Error('AUD-EXP-400 评分须为 1-5 的整数');
  const payload: ExpertReview = { person: review.person.trim(), text: review.text.trim(), score };
  if (typeof index === 'number' && index >= 0 && index < e.reviews.length) {
    e.reviews[index] = payload;
  } else {
    e.reviews.unshift(payload);
  }
}

export function expertReviewRemove(id: string, index: number): void {
  const e = talentCoreState.experts.find(x => x.id === id);
  if (!e) throw new Error('AUD-EXP-404 专家不存在');
  if (index < 0 || index >= e.reviews.length) throw new Error('AUD-EXP-404 评价不存在');
  e.reviews.splice(index, 1);
}

export function expertProjectAdd(id: string): void {
  const e = talentCoreState.experts.find(x => x.id === id);
  if (!e) throw new Error('AUD-EXP-404 专家不存在');
  e.projects += 1;
}
