/**
 * 20261012-chenweihua：预览宿主管家的单测。
 *
 * 关注点不是「能不能加载组件」，而是三条放行通道的判据与紧急通道的等待语义：
 *  - 路由白名单的边界（/file-admin 不能算文件页）
 *  - 请求开关的置位与幂等
 *  - 宿主未挂载时点击文件必须等到挂载，且不能因为 chunk 拉不到就永久挂起
 *
 * 模块级状态（requested/mounted/readyPromise）跨用例存活，每个用例重新加载模块。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Bootstrap = typeof import('./host-bootstrap');

let mod: Bootstrap;

/** 重新加载模块，拿到全新的 requested/mounted/readyPromise */
async function loadFresh(): Promise<Bootstrap> {
  vi.resetModules();
  const fresh = await import('./host-bootstrap');
  fresh.resetFilePreviewHostBootstrapForTest();
  return fresh;
}

describe('host-bootstrap 预览宿主按需加载', () => {
  beforeEach(async () => {
    // 先真实定时器加载模块，再按需切假定时器：动态 import 在假定时器下可能挂住
    vi.useRealTimers();
    mod = await loadFresh();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('路由白名单 isPreviewLikelyNeededAt', () => {
    it.each([
      ['文件管理', '/file/file/document', true],
      ['文件库', '/file-library/file-library/document', true],
      ['filemanager', '/filemanager/filemanager', true],
      ['合同', '/contract/contract', true],
      ['工作流', '/workflow/model', true],
      ['根目录前缀本身', '/file', true]
    ])('%s 命中白名单', (_label, path, expected) => {
      expect(mod.isPreviewLikelyNeededAt(path)).toBe(expected);
    });

    it.each([
      ['设计器', '/studio/editor/2108179180050853889'],
      ['工作台', '/home'],
      ['系统管理', '/system/user'],
      ['前缀近似但无关', '/file-admin/list']
    ])('%s 不命中白名单', (_label, path) => {
      expect(mod.isPreviewLikelyNeededAt(path)).toBe(false);
    });

    it('不传路径时取当前页面地址', () => {
      Object.defineProperty(window, 'location', {
        value: { ...window.location, pathname: '/file/file/document' },
        writable: true,
        configurable: true
      });
      expect(mod.isPreviewLikelyNeededAt()).toBe(true);
    });
  });

  describe('请求开关', () => {
    it('初始未请求、未挂载', () => {
      expect(mod.useFilePreviewHostRequested().value).toBe(false);
      expect(mod.isFilePreviewHostMounted()).toBe(false);
    });

    it('请求后开关置位，重复请求保持幂等', () => {
      mod.requestFilePreviewHost();
      expect(mod.useFilePreviewHostRequested().value).toBe(true);
      mod.requestFilePreviewHost();
      expect(mod.useFilePreviewHostRequested().value).toBe(true);
    });

    it('挂载回调后 isFilePreviewHostMounted 为真', () => {
      mod.requestFilePreviewHost();
      expect(mod.isFilePreviewHostMounted()).toBe(false);
      mod.markFilePreviewHostMounted();
      expect(mod.isFilePreviewHostMounted()).toBe(true);
    });
  });

  describe('紧急通道 waitForFilePreviewHost', () => {
    it('宿主已挂载：立即放行，且不再重复请求', async () => {
      mod.markFilePreviewHostMounted();
      await expect(mod.waitForFilePreviewHost()).resolves.toBeUndefined();
      expect(mod.useFilePreviewHostRequested().value).toBe(false);
    });

    it('宿主未挂载：顺带请求加载，并在挂载完成后放行', async () => {
      const pending = mod.waitForFilePreviewHost(5000);
      // 未挂载时不能立刻放行，否则 openFilePreview 改了 state 却没人渲染
      expect(mod.useFilePreviewHostRequested().value).toBe(true);

      let settled = false;
      pending.then(
        () => {
          settled = true;
        },
        () => undefined
      );
      await Promise.resolve();
      expect(settled).toBe(false);

      mod.markFilePreviewHostMounted();
      await expect(pending).resolves.toBeUndefined();
      expect(settled).toBe(true);
    });

    it('宿主迟迟不挂载：超时也要放行，绝不把点击永久挂起', async () => {
      vi.useFakeTimers();
      const pending = mod.waitForFilePreviewHost(3000);
      let settled = false;
      pending.then(
        () => {
          settled = true;
        },
        () => undefined
      );

      await vi.advanceTimersByTimeAsync(2999);
      expect(settled).toBe(false);

      await vi.advanceTimersByTimeAsync(2);
      await expect(pending).resolves.toBeUndefined();
      expect(settled).toBe(true);
    });
  });
});
