/**
 * 分享访问裁决单测（P1-T27-02）。
 * 20260922-chenweihua
 */

import { beforeEach, describe, expect, it } from 'vitest';
import {
  canOpenEditor,
  isReadOnlyShareRole,
  resolveLocalShareRole,
  resolveShareAccess
} from './access';
import { ensureShare, setLinkPermission } from './roster';

describe('share/access', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('isReadOnlyShareRole / canOpenEditor', () => {
    expect(isReadOnlyShareRole('viewer')).toBe(true);
    expect(isReadOnlyShareRole('commenter')).toBe(true);
    expect(isReadOnlyShareRole('editor')).toBe(false);
    expect(canOpenEditor(null)).toBe(true);
    expect(canOpenEditor('viewer')).toBe(false);
    expect(canOpenEditor('editor')).toBe(true);
  });

  it('本机 token 匹配 → 默认 viewer', () => {
    const { token } = ensureShare('p1');
    expect(resolveLocalShareRole('p1', token)).toBe('viewer');
    setLinkPermission('p1', 'editor');
    expect(resolveLocalShareRole('p1', token)).toBe('editor');
  });

  it('token 不匹配 → null；综合裁决软退化为 viewer 且禁编辑器', () => {
    ensureShare('p1');
    expect(resolveLocalShareRole('p1', 'wrong')).toBeNull();
    const soft = resolveShareAccess({ projectId: 'p1', token: 'wrong' });
    expect(soft.role).toBe('viewer');
    expect(soft.allowEditor).toBe(false);
    expect(soft.from).toBe('soft-viewer');
  });

  it('无 token → 允许进编辑器', () => {
    const none = resolveShareAccess({ projectId: 'p1', token: '' });
    expect(none.allowEditor).toBe(true);
    expect(none.from).toBe('none');
  });

  it('在线角色优先', () => {
    const { token } = ensureShare('p1');
    setLinkPermission('p1', 'viewer');
    const online = resolveShareAccess({
      projectId: 'p1',
      token,
      onlineConnected: true,
      onlineRole: 'editor'
    });
    expect(online.from).toBe('online');
    expect(online.allowEditor).toBe(true);
  });
});
