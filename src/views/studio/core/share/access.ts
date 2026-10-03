/**
 * 分享访问裁决：预览只读 vs 可进编辑器。
 * 20260922-chenweihua（P1-T27-02）
 *
 * 依赖：roster
 * 被依赖：preview/index、editor/index
 * 约束：预览热路径不连协作写；本文件无 DOM / 无网络。
 */

import { type ShareRole, ensureShare } from './roster';

/** viewer / commenter 不得进编辑壳 */
export function isReadOnlyShareRole(role: ShareRole): boolean {
  return role === 'viewer' || role === 'commenter';
}

/** owner / editor 可开编辑器 */
export function canOpenEditor(role: ShareRole | null | undefined): boolean {
  if (!role) return true;
  return role === 'owner' || role === 'editor';
}

/**
 * 本机 token 校验。
 * - 无 token → null（非分享进入）
 * - token 与本机记录一致 → 链接默认权限（缺省 viewer，偏只读）
 * - 不一致 → null（可能是线上 token，由调用方软退化为 viewer）
 */
export function resolveLocalShareRole(projectId: string, token: string): ShareRole | null {
  const trimmed = token.trim();
  if (!projectId || !trimmed) return null;
  const record = ensureShare(projectId);
  if (record.token !== trimmed) return null;
  return record.linkPermission ?? 'viewer';
}

/**
 * 综合本地与在线角色。
 * onlineRole 有值时优先（WS 已裁决）；否则本地；再否则有 token 则 viewer。
 */
export function resolveShareAccess(input: {
  projectId: string;
  token: string;
  onlineRole?: string | null;
  onlineConnected?: boolean;
}): { role: ShareRole | null; allowEditor: boolean; from: 'none' | 'local' | 'online' | 'soft-viewer' } {
  const token = input.token.trim();
  if (!token) {
    return { role: null, allowEditor: true, from: 'none' };
  }
  if (input.onlineConnected && input.onlineRole) {
    const role = normalizeRole(input.onlineRole);
    return { role, allowEditor: canOpenEditor(role), from: 'online' };
  }
  const local = resolveLocalShareRole(input.projectId, token);
  if (local) {
    return { role: local, allowEditor: canOpenEditor(local), from: 'local' };
  }
  // 线上 token 本机无档：预览可进，编辑器拦截
  return { role: 'viewer', allowEditor: false, from: 'soft-viewer' };
}

function normalizeRole(raw: string): ShareRole {
  if (raw === 'owner' || raw === 'editor' || raw === 'commenter' || raw === 'viewer') return raw;
  return 'viewer';
}
