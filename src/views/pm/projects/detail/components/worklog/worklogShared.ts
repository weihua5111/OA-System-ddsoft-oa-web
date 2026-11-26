/**
 * 工时簇共享口径（20261127-chenweihua）
 * 状态/类型字典与后端 PmMetaApplicationService.enums 对齐；
 * 任务名映射统一走这里，记录表与审批队列不得各写一套。
 */
import type { PmTask } from '@/types/api/pm';

export const WORK_TYPE_OPTIONS = [
  { label: '开发', value: 'dev' },
  { label: '测试', value: 'test' },
  { label: '会议', value: 'meeting' },
  { label: '差旅', value: 'travel' },
  { label: '其他', value: 'other' }
];

export function workTypeName(v?: string | null): string {
  return WORK_TYPE_OPTIONS.find(o => o.value === v)?.label || v || '其他';
}

export const WORKLOG_STATUS_OPTIONS = [
  { label: '草稿', value: 'draft' },
  { label: '待审批', value: 'submitted' },
  { label: '已通过', value: 'approved' },
  { label: '已驳回', value: 'rejected' }
];

export function worklogStatusName(v?: string | null): string {
  return WORKLOG_STATUS_OPTIONS.find(o => o.value === v)?.label || v || '草稿';
}

export function worklogStatusTagType(v?: string | null): 'default' | 'warning' | 'success' | 'error' {
  switch (v) {
    case 'submitted':
      return 'warning';
    case 'approved':
      return 'success';
    case 'rejected':
      return 'error';
    default:
      return 'default';
  }
}

/** 仅草稿/已驳回可编辑、删除、提交（FR-9.2：已通过只能红冲） */
export function worklogEditable(row: { status?: string | null }): boolean {
  return row.status === 'draft' || row.status === 'rejected';
}

/** 已通过的正数工时才可红冲；红冲单本身（负数/有 redFlushOf）不再二次红冲 */
export function canRedFlush(row: {
  status?: string | null;
  hours?: number | null;
  redFlushOf?: string | null;
}): boolean {
  return row.status === 'approved' && Number(row.hours ?? 0) > 0 && !row.redFlushOf;
}

export function taskLabel(t: PmTask): string {
  return `${t.taskCode ? `${t.taskCode} ` : ''}${t.title}`;
}

export function taskSelectOptions(tasks: PmTask[]): { label: string; value: string }[] {
  return tasks.map(t => ({ label: taskLabel(t), value: String(t.id) }));
}

export function taskNameOf(tasks: PmTask[], taskId?: string | null): string {
  if (!taskId) return '—';
  const hit = tasks.find(t => String(t.id) === String(taskId));
  return hit ? taskLabel(hit) : `#${taskId}`;
}

/** /pm/worklog/stats 出参（契约 WorklogStatsVO，前端 types 未定义，防御性收窄用） */
export interface WorklogStats {
  totalHours: number;
  byUser: { userId: string; userName: string; hours: number }[];
  byType: { workType: string; hours: number }[];
}

export function parseWorklogStats(raw: unknown): WorklogStats {
  const d = (raw ?? {}) as { totalHours?: unknown; byUser?: unknown; byType?: unknown };
  const users = Array.isArray(d.byUser) ? d.byUser : [];
  const types = Array.isArray(d.byType) ? d.byType : [];
  return {
    totalHours: Number(d.totalHours ?? 0),
    byUser: users.map(u => {
      const m = (u ?? {}) as { userId?: unknown; userName?: unknown; hours?: unknown };
      return {
        userId: String(m.userId ?? ''),
        userName: String(m.userName ?? m.userId ?? '未知'),
        hours: Number(m.hours ?? 0)
      };
    }),
    byType: types.map(t => {
      const m = (t ?? {}) as { workType?: unknown; hours?: unknown };
      return { workType: String(m.workType ?? 'other'), hours: Number(m.hours ?? 0) };
    })
  };
}
