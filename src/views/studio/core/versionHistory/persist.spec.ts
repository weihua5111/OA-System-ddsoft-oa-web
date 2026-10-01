/**
 * 版本历史持久化单测。
 * 20260919-chenweihua / 20260930-chenweihua / 20261001-chenweihua
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { StudioPage } from '../../types';
import type { StudioVersionMeta } from '../../repository/remote/studioVersionHttp';
import { enterLocalDraftMode, resetLocalDraftModeForTest } from '../localDraftMode';
import { studioVersionHttp } from '../../repository/remote/studioVersionHttp';
import {
  AUTO_VERSION_GAP_MS,
  LS_VERSIONS,
  VERSION_MAX,
  VERSION_SYNC_DEBOUNCE_MS,
  type VersionEntry,
  capturePageSlices,
  decodeVersionData,
  deleteVersion,
  encodeVersionData,
  findVersion,
  flushVersionSync,
  listMergedVersionEntries,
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
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    /** 推进 2s 防抖窗口并等待上推/回填的微任务链落定 */
    async function flushAsync(): Promise<void> {
      await vi.advanceTimersByTimeAsync(VERSION_SYNC_DEBOUNCE_MS);
      await vi.advanceTimersByTimeAsync(0);
    }

    it('pushVersion 后 2s 防抖窗口内不立即上推，到点才补推并回填 backendId', async () => {
      const entry = pushVersion('prj', [page('p1', 1)], '手动');
      expect(entry).toBeTruthy();
      // 防抖窗口内：调度但未发出请求
      expect(vi.mocked(studioVersionHttp.createStudioVersion)).not.toHaveBeenCalled();

      await flushAsync();
      expect(vi.mocked(studioVersionHttp.createStudioVersion)).toHaveBeenCalledTimes(1);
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

    it('断网期间连续编辑产生多条积压，恢复后整体补推且载荷与本地逐条一致（文档 35 §7 4.4）', async () => {
      // 断网阶段：连续保存 3 条版本，全部上推失败，本地快照完整保留
      vi.mocked(studioVersionHttp.createStudioVersion)
        .mockRejectedValueOnce(new Error('offline'))
        .mockRejectedValueOnce(new Error('offline'))
        .mockRejectedValueOnce(new Error('offline'));
      pushVersion('prj', [page('p1', 1)], '断网点 1');
      pushVersion('prj', [page('p1', 2)], '断网点 2');
      pushVersion('prj', [page('p1', 3)], '断网点 3');
      await flushAsync();
      const offlineBatches = vi.mocked(studioVersionHttp.createStudioVersion).mock.calls.length;
      expect(offlineBatches).toBe(3);
      expect(listVersions('prj').every(item => item.backendId === undefined)).toBe(true);
      // 本地按新→旧展示，3 条一条不少
      expect(listVersions('prj').map(item => item.label)).toEqual(['断网点 3', '断网点 2', '断网点 1']);

      // 恢复联网：一次 syncLocalVersions 把 3 条积压全部补推
      await expect(syncLocalVersions('prj')).resolves.toBe(3);
      expect(listVersions('prj').every(item => item.backendId === 'mock-version-id')).toBe(true);

      // 载荷与本地数据逐条一致：版本显示名、快照一一对应（旧→新顺序上传）
      const localByLabel = new Map(listVersions('prj').map(item => [item.label, item]));
      const pushed = vi.mocked(studioVersionHttp.createStudioVersion).mock.calls.slice(offlineBatches);
      expect(pushed).toHaveLength(3);
      for (const [payload] of pushed) {
        expect(payload.projectId).toBe('prj');
        const local = localByLabel.get(payload.versionLabel)!;
        expect(local).toBeDefined();
        expect(payload.snapshot).toBe(local.data);
      }
    });

    it('flushVersionSync 立即冲刷防抖窗口并补齐窗口内全部条目', async () => {
      pushVersion('prj', [page('p1', 1)], 'a');
      pushVersion('prj', [page('p1', 2)], 'b');
      // 不推进 2s，调 flushVersionSync 手动落盘（语义 = 到点）
      const synced = await flushVersionSync('prj');
      expect(synced).toBe(2);
      expect(listVersions('prj').every(item => item.backendId === 'mock-version-id')).toBe(true);
      // 冲刷后再推为零（幂等）
      await expect(flushVersionSync('prj')).resolves.toBe(0);
    });

    it('nodeCount 为全部页组件数真实统计（20261001）', async () => {
      vi.mocked(studioVersionHttp.createStudioVersion).mockClear();
      pushVersion('prj', [page('p1', 1), page('p2', 2)], '双页');
      await flushAsync();
      const payload = vi.mocked(studioVersionHttp.createStudioVersion).mock.calls[0][0];
      expect(payload.nodeCount).toBe(2);
      expect(payload.snapshot).toBe(listVersions('prj')[0].data);
    });

    it('旧数据无 nodeCount 字段时上推按快照解码回退统计（20261001）', async () => {
      const legacy: VersionEntry = {
        id: 'ver-legacy',
        at: Date.now(),
        label: '升级前旧版',
        data: encodeVersionData(capturePageSlices([page('p1', 1), page('p2', 2)])),
        by: '我'
      };
      localStorage.setItem(LS_VERSIONS, JSON.stringify({ prj: [legacy] }));
      await expect(syncLocalVersions('prj')).resolves.toBe(1);
      const payload = vi.mocked(studioVersionHttp.createStudioVersion).mock.calls[0][0];
      expect(payload.nodeCount).toBe(2);
    });

    it('syncLocalVersions 并发上限 2，3 条积压一次性补推完成（20261001）', async () => {
      let inFlight = 0;
      let peak = 0;
      /** 手动闸门替代真实 setTimeout：fake timers 下定时器不推进，无法用它观测并发 */
      const releases: Array<() => void> = [];
      vi.mocked(studioVersionHttp.createStudioVersion).mockImplementation(
        () =>
          new Promise<string>(resolve => {
            inFlight += 1;
            peak = Math.max(peak, inFlight);
            releases.push(() => {
              inFlight -= 1;
              resolve('mock-version-id');
            });
          })
      );
      vi.mocked(studioVersionHttp.createStudioVersion).mockClear();
      pushVersion('prj', [page('p1', 1)], '断网 1');
      pushVersion('prj', [page('p1', 2)], '断网 2');
      pushVersion('prj', [page('p1', 3)], '断网 3');
      // 直接调同步（绕过防抖）：3 条积压由固定 2 个 worker 竞争推进
      const settled = syncLocalVersions('prj');
      await vi.advanceTimersByTimeAsync(0);
      expect(vi.mocked(studioVersionHttp.createStudioVersion).mock.calls.length).toBe(2);
      expect(peak).toBe(2);
      // 释放前两条 → 空闲 worker 继续取第三条，全程并发不超过 2
      releases.splice(0).forEach(release => release());
      await vi.advanceTimersByTimeAsync(0);
      expect(vi.mocked(studioVersionHttp.createStudioVersion).mock.calls.length).toBe(3);
      expect(peak).toBeLessThanOrEqual(2);
      releases.splice(0).forEach(release => release());
      await expect(settled).resolves.toBe(3);
      expect(listVersions('prj').every(item => item.backendId === 'mock-version-id')).toBe(true);
      // 已全部同步，再次同步为零（幂等）
      await expect(syncLocalVersions('prj')).resolves.toBe(0);
    });
  });

  describe('listMergedVersionEntries 后台主合并（20261001 跨设备全量）', () => {
    beforeEach(() => {
      // 各用例独立：清空上层用例的 mock 调用残留，避免污染断言
      vi.mocked(studioVersionHttp.listStudioVersions).mockClear();
      vi.mocked(studioVersionHttp.createStudioVersion).mockClear();
      localStorage.removeItem(LS_VERSIONS);
    });

    /** 后端列表返回的元信息（无 snapshot 大字段） */
    function meta(id: string, time: string, label: string, by: string, nodeCount = 1): StudioVersionMeta {
      return {
        id,
        projectId: 'prj',
        pageId: null,
        versionLabel: label,
        nodeCount,
        createBy: by,
        createTime: time
      };
    }

    it('后台全量 + 本地草稿合并，新→旧排序；后台独有条目无快照数据', async () => {
      vi.mocked(studioVersionHttp.listStudioVersions).mockResolvedValue([
        meta('b-1', '2026-09-30T10:00:00.000Z', '远端 1', '同事'),
        meta('b-2', '2026-09-30T11:00:00.000Z', '远端 2', '同事', 5)
      ]);
      // 本地草稿：防抖窗口内尚未上推，无 backendId
      pushVersion('prj', [page('p1', 1)], '本地草稿');
      const merged = await listMergedVersionEntries('prj');
      expect(merged).toHaveLength(3);
      expect(merged.map(item => item.label)).toEqual(['本地草稿', '远端 2', '远端 1']);
      // 跨设备条目：data 为空（列表不含快照），仅元信息可见
      expect(merged[1].id).toBe('b-2');
      expect(merged[1].data).toBe('');
      expect(merged[1].backendId).toBe('b-2');
      expect(merged[1].nodeCount).toBe(5);
      expect(merged[2].by).toBe('同事');
    });

    it('本地已同步条目按 backendId 对齐后台，保留完整快照', async () => {
      vi.mocked(studioVersionHttp.listStudioVersions).mockResolvedValue([
        meta('b-9', '2026-09-30T09:00:00.000Z', '后台名', '同事', 2)
      ]);
      const local: VersionEntry = {
        id: 'ver-local',
        at: Date.parse('2026-09-30T09:30:00.000Z'),
        label: '本地名',
        data: encodeVersionData(capturePageSlices([page('p1', 9)])),
        by: '我',
        backendId: 'b-9',
        nodeCount: 1
      };
      localStorage.setItem(LS_VERSIONS, JSON.stringify({ prj: [local] }));
      const merged = await listMergedVersionEntries('prj');
      expect(merged).toHaveLength(1);
      // 本地对齐条目不重复出现后台元信息条目，且快照完整
      expect(merged[0].id).toBe('ver-local');
      expect(merged[0].data).toBe(local.data);
      expect(merged[0].label).toBe('本地名');
    });

    it('后台不可达时静默回退本地快照', async () => {
      vi.mocked(studioVersionHttp.listStudioVersions).mockRejectedValue(new Error('network down'));
      pushVersion('prj', [page('p1', 1)], '本地');
      const merged = await listMergedVersionEntries('prj');
      expect(merged.map(item => item.label)).toEqual(['本地']);
    });

    it('草稿模式不请求后台，纯本地列表', async () => {
      enterLocalDraftMode();
      try {
        pushVersion('prj', [page('p1', 1)], '草稿版');
        const merged = await listMergedVersionEntries('prj');
        expect(vi.mocked(studioVersionHttp.listStudioVersions)).not.toHaveBeenCalled();
        expect(merged.map(item => item.label)).toEqual(['草稿版']);
      } finally {
        resetLocalDraftModeForTest();
      }
    });

    it('空项目 ID 直接返回空列表，不请求', async () => {
      await expect(listMergedVersionEntries('')).resolves.toEqual([]);
      expect(vi.mocked(studioVersionHttp.listStudioVersions)).not.toHaveBeenCalled();
    });
  });
});
