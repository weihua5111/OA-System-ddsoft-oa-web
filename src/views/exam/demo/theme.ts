// 20261115-chenweihua：考试模块徽章/图表分类色（仅用于徽章与图表，主界面 UI 走主题变量）。
// 色板与伙伴模块一致（UI 规范 §3.5 分类数据色）。
import type {
  AppealStatus,
  ExamCandidateStatus,
  ExamKind,
  ExamStatus,
  QuestionStatus,
  QuestionType,
  ScoreStatus,
  ViolationType
} from '@/types/api/exam';

export const C = {
  teal: '#1F7A6D',
  amber: '#E0A030',
  blue: '#2F6BFF',
  green: '#2FA36B',
  red: '#D64545',
  magenta: '#B8418F',
  gold: '#C8912A',
  gray: '#6B7A78'
} as const;

export const CHART_COLORS = [C.blue, C.green, C.amber, C.magenta, C.teal, C.gold, C.red, C.gray];

type BadgeConf = [label: string, color: string];

export const examStatusBadge: Record<ExamStatus, BadgeConf> = {
  draft: ['草稿', C.gray],
  published: ['已发布', C.blue],
  ongoing: ['进行中', C.green],
  ended: ['已结束', C.gold],
  archived: ['已归档', C.gray],
  cancelled: ['已取消', C.red]
};

export const examKindBadge: Record<ExamKind, BadgeConf> = {
  formal: ['正式考试', C.blue],
  mock: ['模拟考试', C.teal],
  practice: ['随堂练习', C.magenta]
};

export const questionTypeBadge: Record<QuestionType, BadgeConf> = {
  single: ['单选', C.blue],
  multiple: ['多选', C.magenta],
  judge: ['判断', C.teal],
  blank: ['填空', C.gold],
  essay: ['简答', C.amber],
  material: ['材料', C.green]
};

export const questionStatusBadge: Record<QuestionStatus, BadgeConf> = {
  draft: ['草稿', C.gray],
  pending: ['待审核', C.amber],
  approved: ['已审核', C.green],
  disabled: ['已停用', C.red]
};

export const examCandidateStatusBadge: Record<ExamCandidateStatus, BadgeConf> = {
  pending: ['未参加', C.gray],
  ongoing: ['正考中', C.blue],
  submitted: ['已交卷', C.teal],
  graded: ['已阅卷', C.green],
  absent: ['缺考', C.amber],
  disqualified: ['已取消资格', C.red]
};

export const scoreStatusBadge: Record<ScoreStatus, BadgeConf> = {
  unpublished: ['待公布', C.amber],
  published: ['已公布', C.green],
  appealing: ['申诉中', C.magenta],
  adjusted: ['已改判', C.blue]
};

export const appealStatusBadge: Record<AppealStatus, BadgeConf> = {
  pending: ['待处理', C.amber],
  reviewing: ['复核中', C.blue],
  upheld: ['维持原分', C.gray],
  adjusted: ['已改判', C.green]
};

export const violationTypeBadge: Record<ViolationType, BadgeConf> = {
  switch_screen: ['切屏', C.amber],
  copy: ['复制', C.magenta],
  paste: ['粘贴', C.magenta],
  fullscreen_exit: ['退出全屏', C.red]
};

export const DIFFICULTY_LABEL: Record<number, string> = {
  1: '很简单',
  2: '简单',
  3: '中等',
  4: '较难',
  5: '很难'
};

/** 及格结果中文（违纪优先），避免各处嵌套三元 */
export function passLabel(disqualified: boolean, passed: boolean): string {
  if (disqualified) return '违纪';
  return passed ? '及格' : '不及格';
}

export const SESSION_STATUS_LABEL: Record<string, string> = {
  ongoing: '正考中',
  submitted: '已交卷',
  forced: '强制交卷'
};
