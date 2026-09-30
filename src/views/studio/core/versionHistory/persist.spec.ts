/**
 * 版本历史持久化单测。
 * 20260919-chenweihua / 20260930-chenweihua
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StudioPage } from '../../types';
import { studioVersionHttp } from '../../repository/remote/studioVersionHttp';
import {
  AUTO_VERSION_GAP_MS,
  LS_VERSIONS,
  VERSION_MAX,
  capturePageSlices,
  decodeVersionData,
  deleteVersion,
  encodeVersionData,
  findVersion,
  listVersions,
  pushVersion,
  renameVersion,
  shouldAutoVersion,
  syncLocalVersions
} from './persist';

/**
 * 后台化双写后，pushVersion/syncLocalVersions 会发真实请求。
 * 统一 mock studio_version 接口：断言只关心「是否调用、回填 backendId、幂等跳过」，
 * 网络本身由 HTTP 客户端的单测负责，这里不碰真实请求。20260930-chenweihua
 */
vi.mock('../../repository/remote/studioVersionHttp', () => ({
  studioVersionHttp: {
    listStudioVersions: vi.fn(async () => []),
    createStudioVersion: vi.fn(async () => 'mock-version-id')
  }
}));

/** 等待 fire-and-forget 的上推微任务链落定（create → 回填 backendId → 落盘） */
function flushAsync(): Promise<void> {
  return new Promise(resolve => {
    setTimeout(resolve, 0);
  });
}

function page(id: string, left = 0): StudioPage {
  return {
    id,
    canvasId: 'cv',
    name: id,
    sortOrder: 0,
    components: [
      {
        id: 'n1',
        type: 'rect',
        left,
        top: 0,
        width: 10,
        height: 10,
        rotate: 0,
        name: 'n',
        zIndex: 0,
        locked: false,
        hidden: false,
        groupId: null,
        parentId: null,
        style: {},
        radius: 0,
        opacity: 1,
        props: {}
      }
    ],
    comments: [],
    view: { x: 0, y: 0, zoom: 1 },
    background: null,
    guides: []
  };
}

describe('versionHistory/persist', () => {
  beforeEach(() => {
    localStorage.removeItem(LS_VERSIONS);
  });

  it('相同内容不重复记版本', () => {
    const p = [page('p1')];
    expect(pushVersion('prj', p, '手动')).toBeTruthy();
    expect(pushVersion('prj', p, '手动')).toBeNull();
    expect(listVersions('prj')).toHaveLength(1);
  });

  it('内容变化后可记，列表新在前', () => {
    pushVersion('prj', [page('p1', 0)], 'a');
    pushVersion('prj', [page('p1', 5)], 'b');
    const list = listVersions('prj');
    expect(list.map(item => item.label)).toEqual(['b', 'a']);
    const found = findVersion('prj', list[0].id);
    expect(decodeVersionData(found!.data)?.[0].components[0].left).toBe(5);
  });

  it('超过上限裁掉最旧', () => {
    for (let i = 0; i < VERSION_MAX + 3; i += 1) {
      pushVersion('prj', [page('p1', i)], `v${i}`);
    }
    expect(listVersions('prj')).toHaveLength(VERSION_MAX);
  });

  it('自动间隔未到则 false', () => {
    pushVersion('prj', [page('p1')], '自动保存');
    expect(shouldAutoVersion('prj')).toBe(false);
    expect(shouldAutoVersion('prj', Date.now() + AUTO_VERSION_GAP_MS + 1)).toBe(true);
  });

  it('capture 与编码往返', () => {
    const slices = capturePageSlices([page('p1', 3)]);
    const again = decodeVersionData(encodeVersionData(slices));
    expect(again?.[0].components[0].left).toBe(3);
  });

  it('命名标签原样落库', () => {
    const entry = pushVersion('prj', [page('p1', 1)], '上线前备份');
    expect(entry?.label).toBe('上线前备份');
    expect(listVersions('prj')[0].label).toBe('上线前备份');
  });

  it('renameVersion 改名；空串失败；删除后列表空', () => {
    const entry = pushVersion('prj', [page('p1', 1)], '旧名');
    expect(entry).toBeTruthy();
    expect(renameVersion('prj', entry!.id, '  新名  ')?.label).toBe('新名');
    expect(renameVersion('prj', entry!.id, '   ')).toBeNull();
    expect(listVersions('prj')[0].label).toBe('新名');
    expect(deleteVersion('prj', entry!.id)).toBe(true);
    expect(listVersions('prj')).toHaveLength(0);
    expect(deleteVersion('prj', entry!.id)).toBe(false);
  });

  describe('后台双写（文档 35 §4.3）', () => {
    beforeEach(() => {
      vi.mocked(studioVersionHttp.createStudioVersion).mockReset();
      vi.mocked(studioVersionHttp.createStudioVersion).mockResolvedValue('mock-version-id');
    });

    it('pushVersion 后异步上推后台并回填 backendId', async () => {
      const entry = pushVersion('prj', [page('p1', 1)], '手动');
      expect(entry).toBeTruthy();
      expect(vi.mocked(studioVersionHttp.createStudioVersion)).toHaveBeenCalledTimes(1);

      await flushAsync();
      expect(listVersions('prj')[0].backendId).toBe('mock-version-id');
      // 上推载荷与本地快照一致
      const payload = vi.mocked(studioVersionHttp.createStudioVersion).mock.calls[0][0];
      expect(payload.projectId).toBe('prj');
      expect(payload.pageId).toBeNull();
      expect(payload.snapshot).toBe(entry!.data);
      expect(payload.versionLabel).toBe('手动');
    });

    it('同一项目全部已有 backendId 时，同步返回 0 且不再上推', async () => {
      pushVersion('prj', [page('p1', 1)], 'a');
      pushVersion('prj', [page('p1', 2)], 'b');
      await flushAsync();
      const callsAfterPush = vi.mocked(studioVersionHttp.createStudioVersion).mock.calls.length;
      expect(callsAfterPush).toBe(2);

      await expect(syncLocalVersions('prj')).resolves.toBe(0);
      expect(vi.mocked(studioVersionHttp.createStudioVersion).mock.calls.length).toBe(callsAfterPush);
    });

    it('上推失败的条目保持无 backendId，下次同步重试', async () => {
      // 第一次上推失败（如离线/快照超限）→ pushVersion 静默不抛
      vi.mocked(studioVersionHttp.createStudioVersion).mockRejectedValueOnce(new Error('offline'));
      const entry = pushVersion('prj', [page('p1', 1)], '积压');
      await flushAsync();
      expect(vi.mocked(studioVersionHttp.createStudioVersion)).toHaveBeenCalledTimes(1);
      expect(listVersions('prj')[0].backendId).toBeUndefined();

      // 恢复联网后 syncLocalVersions 补推成功
      await expect(syncLocalVersions('prj')).resolves.toBe(1);
      expect(listVersions('prj')[0].backendId).toBe('mock-version-id');
      // 补推后再同步为零（幂等）
      await expect(syncLocalVersions('prj')).resolves.toBe(0);
    });

    it('跨项目互不干扰', async () => {
      pushVersion('prjA', [page('p1', 1)], 'a');
      await flushAsync();
      expect(listVersions('prjA')[0].backendId).toBe('mock-version-id');

      // B 上推注入一次失败：静默降级，不丢本地
      vi.mocked(studioVersionHttp.createStudioVersion).mockRejectedValueOnce(new Error('offline'));
      pushVersion('prjB', [page('p1', 2)], 'b');
      await flushAsync();
      expect(listVersions('prjB')[0].backendId).toBeUndefined();

      // 补推只命中 B（1 条），A 已同步不再重推（幂等且隔离）
      const before = vi.mocked(studioVersionHttp.createStudioVersion).mock.calls.length;
      await expect(syncLocalVersions('prjB')).resolves.toBe(1);
      await expect(syncLocalVersions('prjA')).resolves.toBe(0);
      expect(vi.mocked(studioVersionHttp.createStudioVersion).mock.calls.length - before).toBe(1);
    });

    it('空项目 ID 直接返回 0，不请求', async () => {
      await expect(syncLocalVersions('')).resolves.toBe(0);
      expect(vi.mocked(studioVersionHttp.createStudioVersion)).not.toHaveBeenCalled();
    });
  });
});
