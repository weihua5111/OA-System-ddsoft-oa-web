/**
 * 20261012-chenweihua：预览引擎预热的调度策略单测。
 *
 * 覆盖：非紧急预热的路由白名单（非文件页不预热，避免抢首屏带宽）、
 * 延时到空闲窗口、urgent 通道不受路由与延时限制。
 * 三个引擎组件与 kk 状态由 vi.mock 替换，不产生真实下载与网络请求。
 *
 * 注意：prefetch-engines 用模块级 statusSynced/warmed 做一次性去重，用例间必须
 * resetModules 重新加载，否则前一个用例跑过的预热会让后一个用例永远不再发请求。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./OpenFileViewerAdapter.vue', () => ({ default: { name: 'OpenFileViewerAdapter' } }));
vi.mock('./DeptFileViewer.vue', () => ({ default: { name: 'DeptFileViewer' } }));
vi.mock('./KkFileViewPreview.vue', () => ({ default: { name: 'KkFileViewPreview' } }));
vi.mock('./kk-availability', () => ({
  syncKkStatusFromBackend: vi.fn().mockResolvedValue(undefined),
  isKkLikelyAvailable: vi.fn().mockReturnValue(false),
  preconnectKkServer: vi.fn()
}));

/** 预热等待时长，需与 prefetch-engines.ts 的 IDLE_WARMUP_DELAY_MS 一致 */
const DELAY = 12_000;

type Prefetch = typeof import('./prefetch-engines').prefetchFilePreviewEngines;
type WarmIntent = typeof import('./prefetch-engines').warmPreviewOnIntent;
type Kk = typeof import('./kk-availability');

let prefetchFilePreviewEngines: Prefetch;
let warmPreviewOnIntent: WarmIntent;
let kk: Kk;

/** 重新加载模块，拿到全新的 statusSynced/warmed 状态 */
async function loadFresh(): Promise<void> {
  vi.resetModules();
  const mod = await import('./prefetch-engines');
  const kkMod = await import('./kk-availability');
  prefetchFilePreviewEngines = mod.prefetchFilePreviewEngines;
  warmPreviewOnIntent = mod.warmPreviewOnIntent;
  kk = kkMod;
  // vi.mock 的 factory 实例跨用例共享，调用计数会累积，必须清；
  // clearAllMocks 只清记录不清实现，故下面重设返回值仍有必要
  vi.clearAllMocks();
  vi.mocked(kk.isKkLikelyAvailable).mockReturnValue(false);
  // 用例刻意让该方法 resolve undefined（调用方不消费返回值），断言处保留运行时原值
  vi.mocked(kk.syncKkStatusFromBackend).mockResolvedValue(undefined as unknown as boolean);
}

/** jsdom 的 location 不可整体赋值，只替换 pathname 一项 */
function setPath(pathname: string): void {
  Object.defineProperty(window, 'location', {
    value: { ...window.location, pathname },
    writable: true,
    configurable: true
  });
}

describe('prefetchFilePreviewEngines 调度策略', () => {
  beforeEach(async () => {
    // 先真实定时器加载模块，再切假定时器：动态 import 在假定时器下可能挂住
    vi.useRealTimers();
    await loadFresh();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('非文件页（设计器）不预热：等满窗口也不拉引擎', () => {
    setPath('/studio/editor/2108179180050853889');
    prefetchFilePreviewEngines();
    vi.advanceTimersByTime(DELAY + 1000);
    expect(kk.syncKkStatusFromBackend).not.toHaveBeenCalled();
  });

  it('非文件页（工作台 / 系统管理）同样不预热', () => {
    setPath('/home');
    prefetchFilePreviewEngines();
    vi.advanceTimersByTime(DELAY + 1000);
    expect(kk.syncKkStatusFromBackend).not.toHaveBeenCalled();
  });

  it('前缀不被无关路由误配（/file-admin 不算文件页）', () => {
    setPath('/file-admin/list');
    prefetchFilePreviewEngines();
    vi.advanceTimersByTime(DELAY + 1000);
    expect(kk.syncKkStatusFromBackend).not.toHaveBeenCalled();
  });

  it('文件页才预热，且必须等满空闲窗口', async () => {
    setPath('/file/file/document');
    prefetchFilePreviewEngines();
    // 未到窗口：不提前开跑（这正是原实现 200ms 抢跑要修的点）
    vi.advanceTimersByTime(DELAY - 1000);
    expect(kk.syncKkStatusFromBackend).not.toHaveBeenCalled();

    vi.advanceTimersByTime(2000);
    await vi.runAllTimersAsync();
    expect(kk.syncKkStatusFromBackend).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['文件管理', '/file/file/document'],
    ['文件库', '/file-library/file-library/document'],
    ['filemanager', '/filemanager/filemanager'],
    ['合同', '/contract/contract'],
    ['工作流', '/workflow/model']
  ])('%s 路由纳入预热白名单', async (_label, path) => {
    setPath(path);
    prefetchFilePreviewEngines();
    vi.advanceTimersByTime(DELAY + 1000);
    await vi.runAllTimersAsync();
    expect(kk.syncKkStatusFromBackend).toHaveBeenCalledTimes(1);
  });

  it('urgent 通道不受路由限制：非文件页也立刻发起', async () => {
    setPath('/studio/editor/1');
    prefetchFilePreviewEngines({ urgent: true });
    await vi.runAllTimersAsync();
    expect(kk.syncKkStatusFromBackend).toHaveBeenCalledTimes(1);
  });

  it('悬停文件的意图预热走 urgent 通道', async () => {
    setPath('/studio/editor/1');
    warmPreviewOnIntent();
    await vi.runAllTimersAsync();
    expect(kk.syncKkStatusFromBackend).toHaveBeenCalledTimes(1);
  });
});
