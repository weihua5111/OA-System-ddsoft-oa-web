// 20261115-chenweihua：考试管理系统 DTO（前端唯一类型权威，后端落地后与 /exam/* 出参逐字段对齐）。
// 口径：ID 恒为 string（雪花 ID 防精度丢失）；普通数值为 number；时间戳为 number（毫秒），
//   考试起止时间用 ISO 字符串（与表单 datetime 控件一致）。枚举取值全小写。
// 被依赖：service/api/exam、views/exam/demo 与各页面。

/* ==================== 题库 ==================== */

export type QuestionType = 'single' | 'multiple' | 'judge' | 'blank' | 'essay' | 'material';

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  single: '单选题',
  multiple: '多选题',
  judge: '判断题',
  blank: '填空题',
  essay: '简答题',
  material: '材料题'
};

/** 客观题（可自动判分）；简答/材料题需人工阅卷 */
export const OBJECTIVE_TYPES: QuestionType[] = ['single', 'multiple', 'judge', 'blank'];

export type QuestionStatus = 'draft' | 'pending' | 'approved' | 'disabled';

export const QUESTION_STATUS_LABEL: Record<QuestionStatus, string> = {
  draft: '草稿',
  pending: '待审核',
  approved: '已审核',
  disabled: '已停用'
};

export interface QuestionOption {
  key: string;
  text: string;
}

export interface Question {
  id: string;
  type: QuestionType;
  categoryId: string;
  /** 1–5，1 最易 */
  difficulty: number;
  stem: string;
  options: QuestionOption[];
  /**
   * 统一答案形态：单选 ['A']；多选 ['A','C']；判断 ['true']；
   * 填空每空一项，同空多答案用 | 分隔（如 '北京|北京市'）；简答/材料题为空（参考答案在 referenceAnswer）
   */
  answer: string[];
  /** 简答/材料题参考答案与评分标准 */
  referenceAnswer: string;
  analysis: string;
  /** 默认分值（组卷时可按卷覆盖） */
  score: number;
  tags: string[];
  status: QuestionStatus;
  /** 材料题子题（type 为 material 时有效，子题不再嵌套） */
  children: Question[];
  createdBy: string;
  createdAt: string;
  usageCount: number;
}

export interface QuestionCategory {
  id: string;
  name: string;
  parentId: string;
}

/* ==================== 试卷 ==================== */

export type PaperMode = 'fixed' | 'random' | 'mixed';

export const PAPER_MODE_LABEL: Record<PaperMode, string> = {
  fixed: '固定试卷',
  random: '随机试卷',
  mixed: '混合试卷'
};

export interface RandomRule {
  /** 抽题分类范围（含子分类），'' = 全部 */
  categoryId: string;
  count: number;
  /** 易(难度1-2):中(3):难(4-5) 配额比例，如 [2,2,1] */
  difficultyMix: [number, number, number];
}

export interface PaperSection {
  id: string;
  title: string;
  questionType: QuestionType;
  /** 每题分值 */
  scoreEach: number;
  /** 固定组卷：手工选题（与 rule 互斥） */
  questionIds: string[];
  /** 随机组卷：抽题规则 */
  rule?: RandomRule;
}

export interface Paper {
  id: string;
  name: string;
  mode: PaperMode;
  description: string;
  sections: PaperSection[];
  totalScore: number;
  passScore: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  createdBy: string;
  createdAt: string;
}

/* ==================== 考试 ==================== */

export type ExamStatus = 'draft' | 'published' | 'ongoing' | 'ended' | 'archived' | 'cancelled';

export const EXAM_STATUS_LABEL: Record<ExamStatus, string> = {
  draft: '草稿',
  published: '已发布',
  ongoing: '进行中',
  ended: '已结束',
  archived: '已归档',
  cancelled: '已取消'
};

export type ExamKind = 'formal' | 'mock' | 'practice';

export const EXAM_KIND_LABEL: Record<ExamKind, string> = {
  formal: '正式考试',
  mock: '模拟考试',
  practice: '随堂练习'
};

export interface AntiCheatPolicy {
  /** 切屏次数上限，0 = 不限制 */
  switchLimit: number;
  /** 达上限强制交卷 */
  forceSubmit: boolean;
  disableCopy: boolean;
  /** 退出全屏记录违规 */
  monitorFullscreen: boolean;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
}

export interface ExamScope {
  type: 'all' | 'dept' | 'candidates';
  depts: string[];
  candidateIds: string[];
}

export interface Exam {
  id: string;
  name: string;
  paperId: string;
  kind: ExamKind;
  description: string;
  /** ISO 时间字符串 */
  startTime: string;
  endTime: string;
  /** 作答时长（分钟） */
  duration: number;
  /** 迟到 N 分钟后禁止入场 */
  lateMinutes: number;
  maxAttempts: number;
  antiCheat: AntiCheatPolicy;
  scope: ExamScope;
  passScore: number;
  /** auto = 阅卷完成自动公布；manual = 手动公布 */
  publishMode: 'auto' | 'manual';
  certTemplateId: string;
  status: ExamStatus;
  createdBy: string;
  createdAt: string;
}

/* ==================== 考生与参考 ==================== */

export interface Candidate {
  id: string;
  name: string;
  empNo: string;
  dept: string;
  email: string;
  tags: string[];
  status: 'active' | 'disabled';
}

export type ExamCandidateStatus = 'pending' | 'ongoing' | 'submitted' | 'graded' | 'absent' | 'disqualified';

export const EXAM_CANDIDATE_STATUS_LABEL: Record<ExamCandidateStatus, string> = {
  pending: '未参加',
  ongoing: '正考中',
  submitted: '已交卷',
  graded: '已阅卷',
  absent: '缺考',
  disqualified: '已取消资格'
};

export interface ExamCandidate {
  id: string;
  examId: string;
  candidateId: string;
  ticketNo: string;
  attempts: number;
  status: ExamCandidateStatus;
}

/* ==================== 作答会话 ==================== */

export type ViolationType = 'switch_screen' | 'copy' | 'paste' | 'fullscreen_exit';

export const VIOLATION_TYPE_LABEL: Record<ViolationType, string> = {
  switch_screen: '切屏',
  copy: '复制',
  paste: '粘贴',
  fullscreen_exit: '退出全屏'
};

export interface Violation {
  id: string;
  type: ViolationType;
  time: number;
  detail: string;
}

/** 会话内题目快照（含乱序后的选项与该卷分值，交卷判分以此为准） */
export interface SessionQuestion extends Question {
  paperScore: number;
}

export type SessionStatus = 'ongoing' | 'submitted' | 'forced';

export interface ExamSession {
  id: string;
  examId: string;
  candidateId: string;
  questions: SessionQuestion[];
  /** questionId → 答案数组（填空按空序；简答为 [文本]） */
  answers: Record<string, string[]>;
  marked: string[];
  startedAt: number;
  deadline: number;
  submitTime?: number;
  switchCount: number;
  violations: Violation[];
  /** 监考员发送的警告（考生端可见） */
  warnings: string[];
  status: SessionStatus;
}

/* ==================== 阅卷 ==================== */

export type GradingStatus = 'pending' | 'graded' | 'reviewed';

export interface GradingTask {
  id: string;
  examId: string;
  sessionId: string;
  questionId: string;
  candidateId: string;
  answer: string[];
  maxScore: number;
  score?: number;
  comment: string;
  grader: string;
  status: GradingStatus;
  gradedAt?: number;
}

/* ==================== 成绩 ==================== */

export type ScoreStatus = 'unpublished' | 'published' | 'appealing' | 'adjusted';

export const SCORE_STATUS_LABEL: Record<ScoreStatus, string> = {
  unpublished: '待公布',
  published: '已公布',
  appealing: '申诉中',
  adjusted: '已改判'
};

export type AppealStatus = 'pending' | 'reviewing' | 'upheld' | 'adjusted';

export const APPEAL_STATUS_LABEL: Record<AppealStatus, string> = {
  pending: '待处理',
  reviewing: '复核中',
  upheld: '维持原分',
  adjusted: '已改判'
};

export interface AppealChange {
  from: number;
  to: number;
  by: string;
  reason: string;
  time: number;
}

export interface Appeal {
  reason: string;
  status: AppealStatus;
  submittedAt: number;
  handler: string;
  result: string;
  history: AppealChange[];
}

export interface ScoreRecord {
  id: string;
  examId: string;
  candidateId: string;
  sessionId: string;
  objectiveScore: number;
  subjectiveScore: number;
  totalScore: number;
  passed: boolean;
  rank: number;
  status: ScoreStatus;
  publishedAt?: number;
  appeal?: Appeal;
  /** 违纪取消资格：记 0 分且不可申诉 */
  disqualified: boolean;
}

/* ==================== 证书 ==================== */

export interface CertTemplate {
  id: string;
  name: string;
  title: string;
  /** 占位符 {name} {exam} {score} {date} */
  body: string;
  issuer: string;
}

export interface Certificate {
  id: string;
  certNo: string;
  templateId: string;
  scoreId: string;
  examId: string;
  candidateId: string;
  issuedAt: number;
  status: 'valid' | 'revoked';
}

/* ==================== 设置与审计 ==================== */

export type ExamRole = 'admin' | 'author' | 'proctor' | 'grader' | 'candidate';

export const EXAM_ROLE_LABEL: Record<ExamRole, string> = {
  admin: '考试管理员',
  author: '出题人',
  proctor: '监考员',
  grader: '阅卷员',
  candidate: '考生'
};

export interface ExamSettings {
  defaultDuration: number;
  defaultSwitchLimit: number;
  /** 多选判分：strict = 漏选零分；partial = 漏选半分（错选始终零分） */
  multipleStrategy: 'strict' | 'partial';
  /** 填空匹配：exact = 精确；ignoreCase = 忽略大小写与首尾空白 */
  blankMatch: 'exact' | 'ignoreCase';
  /** 角色 → 可访问功能域（菜单 key） */
  roleMatrix: Record<ExamRole, string[]>;
}

export interface AuditLog {
  id: string;
  actor: string;
  role: ExamRole;
  action: string;
  target: string;
  detail: string;
  time: number;
}

/* ==================== 通用分页 ==================== */

export interface ExamPageResult<T> {
  total: number;
  rows: T[];
}
