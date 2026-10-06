/**
 * 会话位置（项目偏好 lastLocation）：读取容错 + 防抖写后台。
 *
 * 依赖 studioPreferenceHttp，整模块 mock；用例只验证本模块契约：
 * 非法数据一律当「无记录」、连续切页合并成一次请求、失败静默。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadLastLocation, resetLastLocationForTest, saveLastLocation } from './lastLocation';

const { listProjectPreferences, batchSaveProjectPreferences } = vi.hoisted(() => ({
  listProjectPreferences: vi.fn(),
  batchSaveProjectPreferences: vi.fn()
}));

vi.mock('../repository/remote/studioPreferenceHttp', () => ({
  studioPreferenceHttp: { listProjectPreferences, batchSaveProjectPreferences }
}));

describe('loadLastLocation', () => {
  beforeEach(() => {
    listProjectPreferences.mockReset();
    batchSaveProjectPreferences.mockReset();
    resetLastLocationForTest();
  });

  it('projectId 为空时不发请求，直接返回 null', async () => {
    expect(await loadLastLocation('')).toBeNull();
    expect(listProjectPreferences).not.toHaveBeenCalled();
  });

  it('读到合法记录时原样返回', async () => {
    listProjectPreferences.mockResolvedValue({ lastLocation: { canvasId: 'c1', pageId: 'p2' } });
    expect(await loadLastLocation('proj-1')).toEqual({ canvasId: 'c1', pageId: 'p2' });
  });

  it('无记录 / 字段缺失 / 类型不对一律当无记录', async () => {
    listProjectPreferences.mockResolvedValue({});
    expect(await loadLastLocation('proj-1')).toBeNull();

    listProjectPreferences.mockResolvedValue({ lastLocation: { canvasId: 'c1' } });
    expect(await loadLastLocation('proj-1')).toBeNull();

    listProjectPreferences.mockResolvedValue({ lastLocation: { canvasId: '', pageId: 'p2' } });
    expect(await loadLastLocation('proj-1')).toBeNull();

    listProjectPreferences.mockResolvedValue({ lastLocation: ['c1', 'p2'] });
    expect(await loadLastLocation('proj-1')).toBeNull();
  });

  it('后台不可达时静默返回 null（不影响编辑器打开）', async () => {
    listProjectPreferences.mockRejectedValue(new Error('network'));
    expect(await loadLastLocation('proj-1')).toBeNull();
  });
});

describe('saveLastLocation', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    listProjectPreferences.mockReset();
    batchSaveProjectPreferences.mockReset();
    batchSaveProjectPreferences.mockResolvedValue(undefined);
    resetLastLocationForTest();
  });

  afterEach(() => {
    resetLastLocationForTest();
    vi.useRealTimers();
  });

  it('防抖：500ms 内连续切页只发一次请求，且发最后一次的值', async () => {
    saveLastLocation('proj-1', { canvasId: 'c1', pageId: 'p1' });
    saveLastLocation('proj-1', { canvasId: 'c1', pageId: 'p2' });
    saveLastLocation('proj-1', { canvasId: 'c1', pageId: 'p3' });

    expect(batchSaveProjectPreferences).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(500);

    expect(batchSaveProjectPreferences).toHaveBeenCalledTimes(1);
    expect(batchSaveProjectPreferences).toHaveBeenCalledWith('proj-1', {
      lastLocation: { canvasId: 'c1', pageId: 'p3' }
    });
  });

  it('projectId 或位置字段为空时不排队', async () => {
    saveLastLocation('', { canvasId: 'c1', pageId: 'p1' });
    saveLastLocation('proj-1', { canvasId: '', pageId: 'p1' });
    saveLastLocation('proj-1', { canvasId: 'c1', pageId: '' });

    await vi.advanceTimersByTimeAsync(600);

    expect(batchSaveProjectPreferences).not.toHaveBeenCalled();
  });

  it('幂等：回读后立刻回写同一个位置不发请求（避免每次打开编辑器一次冗余 POST）', async () => {
    listProjectPreferences.mockResolvedValue({ lastLocation: { canvasId: 'c1', pageId: 'p2' } });
    await loadLastLocation('proj-1');

    // 编辑器 load 完会把恢复出来的位置写回 store，触发监听回写 —— 值相同，必须被拦下
    saveLastLocation('proj-1', { canvasId: 'c1', pageId: 'p2' });
    await vi.advanceTimersByTimeAsync(600);

    expect(batchSaveProjectPreferences).not.toHaveBeenCalled();
  });

  it('幂等：切走又切回原位时撤销排队中的旧值，最终不发请求', async () => {
    listProjectPreferences.mockResolvedValue({ lastLocation: { canvasId: 'c1', pageId: 'p1' } });
    await loadLastLocation('proj-1');

    saveLastLocation('proj-1', { canvasId: 'c1', pageId: 'p9' }); // 切走
    saveLastLocation('proj-1', { canvasId: 'c1', pageId: 'p1' }); // 切回原位
    await vi.advanceTimersByTimeAsync(600);

    // 最终态等于已同步态，不该落库；若把「切走」那条发出去反而是错的
    expect(batchSaveProjectPreferences).not.toHaveBeenCalled();
  });

  it('与后台已知值不同时照常落库', async () => {
    listProjectPreferences.mockResolvedValue({ lastLocation: { canvasId: 'c1', pageId: 'p1' } });
    await loadLastLocation('proj-1');

    saveLastLocation('proj-1', { canvasId: 'c2', pageId: 'p7' });
    await vi.advanceTimersByTimeAsync(600);

    expect(batchSaveProjectPreferences).toHaveBeenCalledWith('proj-1', {
      lastLocation: { canvasId: 'c2', pageId: 'p7' }
    });
  });

  it('写失败静默吞掉（位置是易失信息，不重试、不抛）', async () => {
    batchSaveProjectPreferences.mockRejectedValue(new Error('network'));
    saveLastLocation('proj-1', { canvasId: 'c1', pageId: 'p1' });

    // 不 reject 即通过：模块内部已 catch，未处理的 rejection 会让用例失败
    await vi.advanceTimersByTimeAsync(500);
    expect(batchSaveProjectPreferences).toHaveBeenCalledTimes(1);
  });
});
