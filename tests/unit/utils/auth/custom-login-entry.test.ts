/**
 * 自定义登录入口（customLoginEntry）单元测试
 *
 * 覆盖三件最容易出错、且出错后果最严重的事：
 *  1) 路由归一化/校验：非法输入必须被拒（否则会把用户锁在系统外）
 *  2) 解析的同步优先 / 回源兜底 / 缓存语义
 *  3) pickCustomLoginEntry 的 router.resolve 校验 —— 防「跳过去 → 又被踢回来」死循环
 */
import type { Router } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const STORAGE_KEY = 'login_page_settings_v1';

/** 构造一份可被 customLoginEntry 解析的设置对象 */
function makeSettings(activeTemplate: string, customRoute = '') {
  return {
    activeTemplate,
    templates: {
      system: { templateId: 'system' },
      custom: { templateId: 'custom', customRoute }
    }
  };
}

/** 造一个最小可用的 router.resolve 桩 */
function makeRouter(match: 'ok' | 'not-found' | 'throw') {
  return {
    resolve: vi.fn(() => {
      if (match === 'throw') throw new Error('boom');
      if (match === 'not-found') return { name: 'not-found', path: '/x', matched: [] };
      return { name: 'studio_preview', path: '/x', matched: [{ name: 'studio_preview' }] };
    })
  } as unknown as Router;
}

async function loadModule() {
  vi.resetModules();
  const mod = await import('@/utils/auth/customLoginEntry');
  mod.resetCustomLoginEntryCache();
  return mod;
}

describe('utils/auth/customLoginEntry', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    window.localStorage.clear();
    vi.resetModules();
  });

  describe('normalizeCustomLoginRoute', () => {
    it('接受站内绝对路径', async () => {
      const { normalizeCustomLoginRoute } = await loadModule();
      expect(normalizeCustomLoginRoute('/studio/preview/2100402580249108482/2100402580249108483')).toBe(
        '/studio/preview/2100402580249108482/2100402580249108483'
      );
    });

    it('去掉首尾空白', async () => {
      const { normalizeCustomLoginRoute } = await loadModule();
      expect(normalizeCustomLoginRoute('  /studio/preview/abc  ')).toBe('/studio/preview/abc');
    });

    it('去掉结尾多余的斜杠，但保留根路径', async () => {
      const { normalizeCustomLoginRoute } = await loadModule();
      expect(normalizeCustomLoginRoute('/studio/preview/abc//')).toBe('/studio/preview/abc');
      expect(normalizeCustomLoginRoute('/')).toBe('/');
    });

    it('保留查询串与 hash（归一化只作用于 pathname）', async () => {
      const { normalizeCustomLoginRoute, customLoginPathname } = await loadModule();
      const raw = '/login-page?from=guard#top';
      expect(normalizeCustomLoginRoute(raw)).toBe(raw);
      expect(customLoginPathname(raw)).toBe('/login-page');
    });

    // ↓ 以下每一条都是「配错就把所有人锁在门外」的场景，必须拒绝
    it.each([
      ['空串', ''],
      ['纯空白', '   '],
      ['非字符串', 123],
      ['null', null],
      ['undefined', undefined],
      ['缺少开头斜杠', 'studio/preview/abc'],
      ['外链 http', 'http://evil.com/login'],
      ['外链 https', 'https://evil.com/login'],
      ['协议相对地址', '//evil.com/login'],
      ['路径穿越', '/studio/../admin'],
      ['指向内置登录页', '/login'],
      ['指向内置登录页子路径', '/login/reset-pwd'],
      ['超过 512 字符', `/${'a'.repeat(600)}`]
    ])('拒绝非法输入：%s', async (_label, input) => {
      const { normalizeCustomLoginRoute } = await loadModule();
      expect(normalizeCustomLoginRoute(input)).toBe('');
    });
  });

  describe('peekCustomLoginRoute', () => {
    it('本地有 custom 配置时同步返回路由', async () => {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(makeSettings('custom', '/studio/preview/a/b')));
      const { peekCustomLoginRoute } = await loadModule();
      expect(peekCustomLoginRoute()).toBe('/studio/preview/a/b');
    });

    it('本地是其它风格时返回空串（已确认未启用）', async () => {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(makeSettings('gradient')));
      const { peekCustomLoginRoute } = await loadModule();
      expect(peekCustomLoginRoute()).toBe('');
    });

    it('本地无记录时返回 null（未知，需回源）', async () => {
      const { peekCustomLoginRoute } = await loadModule();
      expect(peekCustomLoginRoute()).toBeNull();
    });

    it('本地记录损坏时返回 null 而不是抛错', async () => {
      window.localStorage.setItem(STORAGE_KEY, '{ not json');
      const { peekCustomLoginRoute } = await loadModule();
      expect(peekCustomLoginRoute()).toBeNull();
    });

    it('本地记录缺 templates 字段时返回 null', async () => {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ activeTemplate: 'custom' }));
      const { peekCustomLoginRoute } = await loadModule();
      expect(peekCustomLoginRoute()).toBeNull();
    });

    it('custom 已选中但路由非法时返回空串（不会拿非法值去跳）', async () => {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(makeSettings('custom', 'http://evil.com')));
      const { peekCustomLoginRoute } = await loadModule();
      expect(peekCustomLoginRoute()).toBe('');
    });
  });

  describe('resolveCustomLoginRoute', () => {
    it('本地命中时零网络直接返回', async () => {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(makeSettings('custom', '/studio/preview/a/b')));
      const fetchSpy = vi.fn();
      vi.doMock('@/service/api/system/login-settings', () => ({
        fetchGetLoginSettings: fetchSpy
      }));
      const { resolveCustomLoginRoute } = await loadModule();
      await expect(resolveCustomLoginRoute()).resolves.toBe('/studio/preview/a/b');
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('本地无记录时回源一次并写回本地', async () => {
      const fetchGetLoginSettings = vi.fn().mockResolvedValue({
        data: makeSettings('custom', '/studio/preview/x/y'),
        error: null
      });
      vi.doMock('@/service/api/system/login-settings', () => ({ fetchGetLoginSettings }));
      const { resolveCustomLoginRoute } = await loadModule();
      await expect(resolveCustomLoginRoute()).resolves.toBe('/studio/preview/x/y');
      expect(fetchGetLoginSettings).toHaveBeenCalledTimes(1);
      // 回写后下一次冷启动可以零请求命中
      expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)!).activeTemplate).toBe('custom');
    });

    it('并发调用只回源一次（inflight 合并）', async () => {
      const fetchGetLoginSettings = vi.fn().mockResolvedValue({
        data: makeSettings('custom', '/studio/preview/x/y'),
        error: null
      });
      vi.doMock('@/service/api/system/login-settings', () => ({ fetchGetLoginSettings }));
      const { resolveCustomLoginRoute } = await loadModule();
      const results = await Promise.all([
        resolveCustomLoginRoute(),
        resolveCustomLoginRoute(),
        resolveCustomLoginRoute()
      ]);
      expect(results).toEqual(['/studio/preview/x/y', '/studio/preview/x/y', '/studio/preview/x/y']);
      expect(fetchGetLoginSettings).toHaveBeenCalledTimes(1);
    });

    it('回源报错时按未启用处理（回退内置登录页，不阻断导航）', async () => {
      const fetchGetLoginSettings = vi.fn().mockRejectedValue(new Error('network down'));
      vi.doMock('@/service/api/system/login-settings', () => ({ fetchGetLoginSettings }));
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { resolveCustomLoginRoute } = await loadModule();
      await expect(resolveCustomLoginRoute()).resolves.toBe('');
    });

    it('回源返回 error 时按未启用处理', async () => {
      const fetchGetLoginSettings = vi.fn().mockResolvedValue({ data: null, error: new Error('x') });
      vi.doMock('@/service/api/system/login-settings', () => ({ fetchGetLoginSettings }));
      const { resolveCustomLoginRoute } = await loadModule();
      await expect(resolveCustomLoginRoute()).resolves.toBe('');
    });
  });

  describe('isCustomLoginPathname', () => {
    it('pathname 相同即命中', async () => {
      const { isCustomLoginPathname } = await loadModule();
      expect(isCustomLoginPathname('/studio/preview/a/b', '/studio/preview/a/b')).toBe(true);
    });

    it('忽略结尾斜杠差异', async () => {
      const { isCustomLoginPathname } = await loadModule();
      expect(isCustomLoginPathname('/studio/preview/a', '/studio/preview/a/')).toBe(true);
      expect(isCustomLoginPathname('/studio/preview/a/', '/studio/preview/a')).toBe(true);
    });

    it('带查询串的配置按 pathname 比较', async () => {
      const { isCustomLoginPathname } = await loadModule();
      expect(isCustomLoginPathname('/login-page?from=guard', '/login-page')).toBe(true);
    });

    it('只认精确相等，不放行子路径（避免整个模块变免登录）', async () => {
      const { isCustomLoginPathname } = await loadModule();
      expect(isCustomLoginPathname('/studio', '/studio/preview/a/b')).toBe(false);
      expect(isCustomLoginPathname('/studio/preview/a', '/studio/preview/a/b')).toBe(false);
    });

    it('配置为空或 pathname 为空时返回 false', async () => {
      const { isCustomLoginPathname } = await loadModule();
      expect(isCustomLoginPathname('', '/x')).toBe(false);
      expect(isCustomLoginPathname('/x', '')).toBe(false);
    });
  });

  describe('pickCustomLoginEntry', () => {
    it('尚未解析时返回空串（不猜）', async () => {
      const { pickCustomLoginEntry } = await loadModule();
      expect(pickCustomLoginEntry(makeRouter('ok'))).toBe('');
    });

    it('路由可解析时返回该路由', async () => {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(makeSettings('custom', '/studio/preview/a/b')));
      const { resolveCustomLoginRoute, pickCustomLoginEntry } = await loadModule();
      await resolveCustomLoginRoute();
      expect(pickCustomLoginEntry(makeRouter('ok'))).toBe('/studio/preview/a/b');
    });

    // ↓ 这三条就是「刚跳过去 → 又被守卫踢回来」死循环的来源，必须返回空串回退内置登录页
    it('路由解析为 not-found 时回退（页面已被删除）', async () => {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(makeSettings('custom', '/gone/forever')));
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { resolveCustomLoginRoute, pickCustomLoginEntry } = await loadModule();
      await resolveCustomLoginRoute();
      expect(pickCustomLoginEntry(makeRouter('not-found'))).toBe('');
    });

    it('路由解析抛错时回退', async () => {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(makeSettings('custom', '/x')));
      const { resolveCustomLoginRoute, pickCustomLoginEntry } = await loadModule();
      await resolveCustomLoginRoute();
      expect(pickCustomLoginEntry(makeRouter('throw'))).toBe('');
    });

    it('未启用 custom 时返回空串', async () => {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(makeSettings('system')));
      const { resolveCustomLoginRoute, pickCustomLoginEntry } = await loadModule();
      await resolveCustomLoginRoute();
      expect(pickCustomLoginEntry(makeRouter('ok'))).toBe('');
    });
  });

  describe('applyCustomLoginRoute', () => {
    it('保存后立即生效（无需等下一次冷启动）', async () => {
      const { applyCustomLoginRoute, pickCustomLoginEntry } = await loadModule();
      applyCustomLoginRoute('/studio/preview/a/b');
      expect(pickCustomLoginEntry(makeRouter('ok'))).toBe('/studio/preview/a/b');
    });

    it('传入非法值等价于关闭 custom', async () => {
      const { applyCustomLoginRoute, pickCustomLoginEntry } = await loadModule();
      applyCustomLoginRoute('http://evil.com');
      expect(pickCustomLoginEntry(makeRouter('ok'))).toBe('');
    });
  });
});
