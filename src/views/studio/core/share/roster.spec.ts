/**
 * 分享链接与权限落盘。
 * 20260920-chenweihua（20261001 后台主存：share 记录存项目偏好键 share，
 * localStorage 仅作草稿兜底，见 roster.ts 头部注释）
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ensureShare,
  memberRole,
  refreshShareRecords,
  resetShareBackendForTest,
  setLinkPermission,
  setMemberRole,
  shareLink
} from './roster';

const LS_SHARE = 'studio.share.v1';

/**
 * roster 的读写/防抖上推全走项目偏好接口；单测统一 mock 后台客户端，不碰真实网络。
 * 20261001-chenweihua
 */
const prefHttp = vi.hoisted(() => ({
  listProjectPreferences: vi.fn(async () => ({})),
  batchSaveProjectPreferences: vi.fn(async () => {})
}));

vi.mock('../../repository/remote/studioPreferenceHttp', () => ({
  studioPreferenceHttp: prefHttp
}));

/** 等防抖窗口过期（真实定时器），让待写后台载荷真实落定 */
async function settleDebounce(): Promise<void> {
  await new Promise<void>(resolve => {
    setTimeout(resolve, 550);
  });
}

describe('share/roster', () => {
  beforeEach(() => {
    vi.useRealTimers();
    localStorage.clear();
    resetShareBackendForTest();
    prefHttp.listProjectPreferences.mockReset().mockResolvedValue({});
    prefHttp.batchSaveProjectPreferences.mockReset().mockResolvedValue(undefined);
  });

  it('链接带项目 id 与 token，落点为只读预览', () => {
    expect(shareLink('http://localhost:9527', 'p1', 'abc')).toBe('http://localhost:9527/studio/preview/p1?share=abc');
  });

  it('同一项目 token 稳定', () => {
    const first = ensureShare('p1');
    const second = ensureShare('p1');
    expect(second.token).toBe(first.token);
    expect(ensureShare('p2').token).not.toBe(first.token);
  });

  it('权限可改，未设置时用调用方给出的默认值', () => {
    expect(memberRole('p1', 'peer-a', 'editor')).toBe('editor');
    setMemberRole('p1', 'peer-a', 'viewer');
    expect(memberRole('p1', 'peer-a', 'editor')).toBe('viewer');
  });

  it('后台有记录时 refresh 采用后台 token（跨设备同一链接），冗余草稿清除', async () => {
    prefHttp.listProjectPreferences.mockResolvedValue({
      share: {
        token: 'sh-backend',
        roles: { 'peer-a': 'editor' },
        linkPermission: 'commenter'
      }
    });
    // 离线上次遗留的旧 token 草稿
    localStorage.setItem(
      LS_SHARE,
      JSON.stringify({
        p1: { token: 'sh-stale', roles: {}, linkPermission: 'viewer' }
      })
    );

    await refreshShareRecords('p1');

    const record = ensureShare('p1');
    expect(record.token).toBe('sh-backend');
    expect(record.linkPermission).toBe('commenter');
    expect(record.roles['peer-a']).toBe('editor');
    // 草稿与后台一致转正后清除，不再残留
    expect(JSON.parse(localStorage.getItem(LS_SHARE) ?? '{}')).toEqual({});
  });

  it('后台无记录且本地有草稿（离线首启迁移）时，refresh 整体上推并清草稿', async () => {
    const draft = { token: 'sh-draft', roles: {}, linkPermission: 'viewer' };
    localStorage.setItem(LS_SHARE, JSON.stringify({ p1: draft }));
    prefHttp.listProjectPreferences.mockResolvedValue({});

    await refreshShareRecords('p1');
    await settleDebounce();

    expect(prefHttp.batchSaveProjectPreferences).toHaveBeenCalledWith(
      'p1',
      expect.objectContaining({
        share: expect.objectContaining({ token: 'sh-draft' })
      })
    );
    expect(localStorage.getItem(LS_SHARE)).toBeNull();
  });

  it('后台记录非法（token 缺失）时按无记录处理，保留本地草稿', async () => {
    const draft = { token: 'sh-draft', roles: {}, linkPermission: 'viewer' };
    localStorage.setItem(LS_SHARE, JSON.stringify({ p1: draft }));
    prefHttp.listProjectPreferences.mockResolvedValue({ share: '不是对象' });

    await refreshShareRecords('p1');

    // 后台无有效记录：草稿仍是本机事实源，不丢
    expect(ensureShare('p1').token).toBe('sh-draft');
  });

  it('权限/默认权限修改防抖批量写后台，成功后清草稿', async () => {
    setMemberRole('p1', 'peer-a', 'viewer');
    setLinkPermission('p1', 'commenter');
    await settleDebounce();

    expect(prefHttp.batchSaveProjectPreferences).toHaveBeenCalledWith(
      'p1',
      expect.objectContaining({
        share: expect.objectContaining({
          roles: { 'peer-a': 'viewer' },
          linkPermission: 'commenter'
        })
      })
    );
    // 后台已确认：草稿转正为后台值后清除
    expect(localStorage.getItem(LS_SHARE)).toBeNull();
  });

  it('后台不可达时写路径保留草稿，不丢本机值', async () => {
    prefHttp.batchSaveProjectPreferences.mockRejectedValue(new Error('离线'));
    setMemberRole('p1', 'peer-a', 'editor');
    await settleDebounce();

    // 上推失败：草稿仍在，会话内读回一致
    expect(localStorage.getItem(LS_SHARE)).not.toBeNull();
    expect(memberRole('p1', 'peer-a', 'editor')).toBe('editor');
  });
});
