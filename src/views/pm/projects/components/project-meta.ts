/**
 * 20261127-chenweihua：项目列表/卡片/向导共用的状态与选项口径。
 * 状态机真源：需求分析 §2.1（draft→pending_review→reviewing→approved，另有 rejected/cancelled/archived）。
 */
import { pmMetaApi } from '@/service/api/pm';
import type { PmUserOption } from '@/types/api/pm';
import { pmData } from './pm-data';

export type PmTagType = 'default' | 'info' | 'success' | 'warning' | 'error';

export const PROJECT_STATUS_META: Record<string, { label: string; type: PmTagType }> = {
  draft: { label: '草稿', type: 'default' },
  pending_review: { label: '待评审', type: 'warning' },
  reviewing: { label: '评审中', type: 'warning' },
  approved: { label: '已立项', type: 'info' },
  rejected: { label: '已驳回', type: 'error' },
  active: { label: '进行中', type: 'success' },
  paused: { label: '已暂停', type: 'warning' },
  completed: { label: '已完成', type: 'success' },
  cancelled: { label: '已取消', type: 'default' },
  archived: { label: '已归档', type: 'default' }
};

export const PROJECT_STATUS_OPTIONS = Object.entries(PROJECT_STATUS_META).map(([value, m]) => ({
  label: m.label,
  value
}));

/** 健康度只对已启动过的项目有意义；草稿/待评审/已驳回不展示 RAG */
const HEALTH_VISIBLE_STATUS = new Set(['active', 'paused', 'completed', 'archived']);

export function showsHealth(status?: string | null): boolean {
  return typeof status === 'string' && HEALTH_VISIBLE_STATUS.has(status);
}

export const VISIBILITY_OPTIONS = [
  { label: '私有', value: 'private' },
  { label: '公开', value: 'public' },
  { label: '保密', value: 'secret' }
];

export const VISIBILITY_HINT: Record<string, string> = {
  private: '列表可见摘要，内容仅成员可见',
  public: '全员可读',
  secret: '非成员在列表/搜索/导出零出现'
};

export const PRIORITY_OPTIONS = ['P0', 'P1', 'P2', 'P3'].map(p => ({ label: p, value: p }));

export function statusMeta(status?: string): { label: string; type: PmTagType } {
  return PROJECT_STATUS_META[status || ''] || { label: status || '未知', type: 'default' };
}

export function fmtMoney(v?: number | null): string {
  if (v === null || v === undefined) return '—';
  return `¥${Number(v).toLocaleString('zh-CN')}`;
}

export function fmtRange(start?: string | null, end?: string | null): string {
  if (!start && !end) return '—';
  return `${start || '—'} ~ ${end || '—'}`;
}

/** 用户 id→姓名 反查（PmUserPicker 只回传 userId，后端建项不回填姓名，需前端带上） */
export async function resolveUserNames(ids: (string | null | undefined)[]): Promise<Record<string, string>> {
  const need = ids.filter((x): x is string => Boolean(x));
  if (!need.length) return {};
  const users = await pmData<PmUserOption[]>(pmMetaApi.users(''));
  const map: Record<string, string> = {};
  for (const u of users || []) {
    const id = String(u.userId);
    if (need.includes(id)) map[id] = u.nickName;
  }
  return map;
}
