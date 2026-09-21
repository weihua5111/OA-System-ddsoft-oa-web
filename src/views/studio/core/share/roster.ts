/**
 * 分享链接与成员权限：只留在本机，不走服务器。
 * 20260920-chenweihua
 */

import { nextId } from '../id';
import { STUDIO_LS_PREFIX } from '../../route';

const LS_SHARE = `${STUDIO_LS_PREFIX}share.v1`;

export type ShareRole = 'owner' | 'editor' | 'commenter' | 'viewer';

export const SHARE_ROLES: readonly { value: Exclude<ShareRole, 'owner'>; label: string }[] = [
  { value: 'editor', label: '可编辑' },
  { value: 'commenter', label: '可评论' },
  { value: 'viewer', label: '仅查看' }
];

interface ShareRecord {
  token: string;
  roles: Record<string, ShareRole>;
}

type ShareStore = Record<string, ShareRecord>;

function readStore(): ShareStore {
  try {
    const raw = localStorage.getItem(LS_SHARE);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as ShareStore;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStore(store: ShareStore) {
  try {
    localStorage.setItem(LS_SHARE, JSON.stringify(store));
  } catch {
    // 配额满时链接仍可当场生成，只是刷新后会换新 token
  }
}

export function shareLink(origin: string, projectId: string, token: string): string {
  const base = origin.replace(/\/$/, '');
  return `${base}/studio/editor/${encodeURIComponent(projectId)}?share=${encodeURIComponent(token)}`;
}

/** 同一项目重复打开得到同一个 token。 */
export function ensureShare(projectId: string): ShareRecord {
  const store = readStore();
  const existing = store[projectId];
  if (existing?.token) return existing;
  const created: ShareRecord = { token: nextId('sh'), roles: {} };
  store[projectId] = created;
  writeStore(store);
  return created;
}

export function memberRole(projectId: string, memberId: string, fallback: ShareRole): ShareRole {
  const stored = ensureShare(projectId).roles[memberId];
  return stored ?? fallback;
}

export function setMemberRole(projectId: string, memberId: string, role: ShareRole) {
  if (role === 'owner') return;
  const store = readStore();
  const record = store[projectId] ?? { token: nextId('sh'), roles: {} };
  record.roles[memberId] = role;
  store[projectId] = record;
  writeStore(store);
}
