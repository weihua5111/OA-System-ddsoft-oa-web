/**
 * 20261127-chenweihua：F1 三页共用的数据收窄与文案映射。
 * pmMyApi.dashboard/approvals 契约返回 Map（Q = Record<string, unknown>），
 * 字段口径以后端 PmMyApplicationService 实测为准（taskTotal/doing/dueToday/overdue/
 * unreadNotifications；worklogs/changes），在这里统一收窄，页面不再各自 any。
 */
import dayjs from 'dayjs';
import type { PmChange, PmNotification, PmProject, PmTask, PmWorklog } from '@/types/api/pm';

export interface PmMyDashboard {
  taskTotal: number;
  doing: number;
  dueToday: number;
  overdue: number;
  unreadNotifications: number;
}

export interface PmApprovals {
  worklogs: PmWorklog[];
  changes: PmChange[];
}

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

export function parseDashboard(raw: unknown): PmMyDashboard | null {
  if (!raw || typeof raw !== 'object') return null;
  const q = raw as Record<string, unknown>;
  return {
    taskTotal: num(q.taskTotal),
    doing: num(q.doing),
    dueToday: num(q.dueToday),
    overdue: num(q.overdue),
    unreadNotifications: num(q.unreadNotifications)
  };
}

export function parseApprovals(raw: unknown): PmApprovals {
  const q = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    worklogs: Array.isArray(q.worklogs) ? (q.worklogs as PmWorklog[]) : [],
    changes: Array.isArray(q.changes) ? (q.changes as PmChange[]) : []
  };
}

/** 状态/类别 → 中文（禁止把枚举值直接渲染到界面，Arco 规范 §10-23） */
export const PROJECT_STATUS_LABEL: Record<string, string> = {
  draft: '草稿',
  pending_review: '待评审',
  reviewing: '评审中',
  approved: '已批准',
  active: '进行中',
  paused: '已暂停',
  completed: '已完成',
  archived: '已归档',
  cancelled: '已取消',
  rejected: '已驳回'
};

export const TASK_CATEGORY_LABEL: Record<string, string> = {
  todo: '待处理',
  doing: '进行中',
  done: '已完成',
  closed: '已关闭',
  review: '评审中'
};

export const RISK_STATUS_LABEL: Record<string, string> = {
  open: '待应对',
  mitigating: '应对中',
  closed: '已关闭'
};

export const ISSUE_STATUS_LABEL: Record<string, string> = {
  open: '待处理',
  in_progress: '处理中',
  resolved: '已解决',
  closed: '已关闭'
};

export const MILESTONE_STATUS_LABEL: Record<string, string> = {
  pending: '未开始',
  doing: '进行中',
  done: '已达成',
  delayed: '已延期'
};

export const WORKLOG_STATUS_LABEL: Record<string, string> = {
  draft: '草稿',
  submitted: '待审批',
  approved: '已通过',
  rejected: '已驳回'
};

export const CHANGE_STATUS_LABEL: Record<string, string> = {
  pending: '待决议',
  approved: '已通过',
  rejected: '已驳回',
  deferred: '暂缓'
};

/** 工时类型字典（契约 04 数据库设计：dev/test/meeting/travel/other） */
export const WORK_TYPE_LABEL: Record<string, string> = {
  dev: '开发',
  test: '测试',
  meeting: '会议',
  travel: '出差',
  other: '其他'
};

export function todayStr(): string {
  return dayjs().format('YYYY-MM-DD');
}

/** 总览/列表展示顺序：进行中优先，其次评审/批准，草稿与已终结沉底 */
const STATUS_ORDER: Record<string, number> = {
  active: 0,
  approved: 1,
  reviewing: 2,
  pending_review: 3,
  paused: 4,
  draft: 5,
  completed: 6,
  cancelled: 7,
  rejected: 8,
  archived: 9
};

export function sortProjectsForOverview(list: PmProject[]): PmProject[] {
  return [...list].sort((a, b) => {
    const sa = STATUS_ORDER[a.status || ''] ?? 99;
    const sb = STATUS_ORDER[b.status || ''] ?? 99;
    if (sa !== sb) return sa - sb;
    return Number(b.progress ?? 0) - Number(a.progress ?? 0);
  });
}

/** 未完成任务：done/closed 之外都算 open（与后端 dashboard 口径一致） */
export function isOpenTask(t: PmTask): boolean {
  return t.statusCategory !== 'done' && t.statusCategory !== 'closed';
}

/** 到期（今天或已逾期）且未完成的任务，按截止日升序 */
export function dueTasksOf(rows: PmTask[]): PmTask[] {
  const today = todayStr();
  return rows
    .filter(t => isOpenTask(t) && t.plannedEnd && t.plannedEnd <= today)
    .sort((a, b) => String(a.plannedEnd).localeCompare(String(b.plannedEnd)));
}

export function fmtTime(iso?: string): string {
  if (!iso) return '';
  const d = dayjs(iso);
  if (!d.isValid()) return iso;
  return d.year() === dayjs().year() ? d.format('MM-DD HH:mm') : d.format('YYYY-MM-DD HH:mm');
}

const TARGET_LABEL: Record<string, string> = {
  task: '任务',
  worklog: '工时',
  change: '变更',
  risk: '风险',
  issue: '问题',
  milestone: '里程碑',
  baseline: '基线',
  iteration: '迭代',
  stage: '阶段',
  doc: '文档',
  document: '文档',
  attachment: '附件',
  comment: '评论',
  project: '项目'
};

export function notificationTargetLabel(targetType?: string): string {
  return targetType ? TARGET_LABEL[targetType] || targetType : '通知';
}

/**
 * 通知点击跳转：task → 项目详情 tasks tab；worklog → 我的工作审批 tab；
 * 其余按 targetType 落到项目详情对应 tab；无 projectId 且无落点时返回 null（原地标已读）。
 */
export function notificationRoute(n: PmNotification): string | null {
  const detail = (tab: string) => (n.projectId ? `/pm/projects/detail/${n.projectId}?tab=${tab}` : null);
  switch (n.targetType) {
    case 'task':
      return detail('tasks');
    case 'worklog':
      return '/pm/my?tab=approvals';
    case 'change':
      return detail('changes');
    case 'risk':
      return detail('risks');
    case 'issue':
      return detail('issues');
    case 'milestone':
      return detail('milestones');
    case 'doc':
    case 'document':
      return detail('docs');
    case 'project':
      return detail('overview');
    default:
      return detail('overview');
  }
}
