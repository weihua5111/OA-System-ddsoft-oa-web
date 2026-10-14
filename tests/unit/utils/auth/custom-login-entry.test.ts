/**
 * 自定义登录入口（customLoginEntry）单元测试
 *
 * 覆盖三件最容易出错、且出错后果最严重的事：
 *  1) 路由归一化/校验：非法输入必须被拒（否则会把用户锁在系统外）
 *  2) 解析的同步优先 / 回源兜底 / 缓存语义
 *  3) pickCustomLoginEntry 的 router.resolve 校验 —— 防「跳过去 → 又被踢回来」死循环
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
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

  /**
   * 对拍：路由守卫 src/router/guard/route.ts 为了避开本仓的 ESM 环，
   * 把「读 localStorage + pathname 比对」内联了一份（readCustomLoginEntryFromStorage
   * / isCustomLoginPathnameMatch）。这里对同一批输入断言两者结论一致，
   * 防止后续只改一处导致「设置页显示已启用、守卫却不认」的诡异状态。
   */
  describe('与路由守卫内联实现的一致性（对拍）', () => {
    /** 守卫内联逻辑的等价实现，逐字复制自 route.ts，改动时两处必须同步 */
    function guardReadFromStorage(): string {
      try {
        const raw = window.localStorage.getItem('login_page_settings_v1');
        if (!raw) return '';
        const settings = JSON.parse(raw) as {
          activeTemplate?: string;
          templates?: Record<string, { customRoute?: string }>;
        };
        if (!settings || settings.activeTemplate !== 'custom') return '';
        return settings.templates?.custom?.customRoute || '';
      } catch {
        return '';
      }
    }

    function guardPathnameMatch(configured: string, pathname: string): boolean {
      if (!configured || !pathname) return false;
      const cut = configured.search(/[?#]/);
      const target = (cut >= 0 ? configured.slice(0, cut) : configured).replace(/\/+$/, '');
      const actual = pathname.replace(/\/+$/, '');
      return Boolean(target) && target === actual;
    }

    it.each([
      ['正常配置', 'custom', '/studio/preview/a/b', true],
      ['未启用 custom', 'system', '/studio/preview/a/b', false],
      ['custom 但路由为空', 'custom', '', false]
    ])('%s：两边都认为 pathname 是否命中', async (_label, active, route, expectHit) => {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(makeSettings(active as string, route as string)));
      const { peekCustomLoginRoute, isCustomLoginPathname } = await loadModule();
      const fromModule = peekCustomLoginRoute() ?? '';

      const fromGuard = guardReadFromStorage();
      // 判定结论必须一致（字符串本身可以不同：core 会归一化，守卫内联版不会）
      expect(isCustomLoginPathname(fromModule, '/studio/preview/a/b')).toBe(expectHit);
      expect(guardPathnameMatch(fromGuard, '/studio/preview/a/b')).toBe(expectHit);
    });

    it('结尾多余斜杠：两边都判为命中（字符串可不同）', async () => {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(makeSettings('custom', '/studio/preview/a/b/')));
      const { peekCustomLoginRoute, isCustomLoginPathname } = await loadModule();
      const fromModule = peekCustomLoginRoute() ?? '';
      const fromGuard = guardReadFromStorage();
      expect(isCustomLoginPathname(fromModule, '/studio/preview/a/b')).toBe(true);
      expect(guardPathnameMatch(fromGuard, '/studio/preview/a/b')).toBe(true);
    });

    it('localStorage 内容损坏时两边都按「未启用」处理', async () => {
      window.localStorage.setItem(STORAGE_KEY, '{ broken json');
      const { peekCustomLoginRoute } = await loadModule();
      expect(guardReadFromStorage()).toBe('');
      expect(peekCustomLoginRoute()).toBeNull();
    });

    it('localStorage 完全没有记录时两边都按「未启用」处理', async () => {
      const { peekCustomLoginRoute } = await loadModule();
      expect(guardReadFromStorage()).toBe('');
      expect(peekCustomLoginRoute()).toBeNull();
    });

    it('prefix 不命中：/studio 不应放行 /studio/preview/x', async () => {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(makeSettings('custom', '/studio')));
      const { isCustomLoginPathname } = await loadModule();
      const fromGuard = guardReadFromStorage();
      expect(isCustomLoginPathname(fromGuard, '/studio/preview/x')).toBe(false);
      expect(guardPathnameMatch(fromGuard, '/studio/preview/x')).toBe(false);
    });
    /**
     * 20261014-chenweihua：`isLoginLandingPathname`（请求层用它决定要不要静默续期）
     * 与守卫内联的 `isUnauthedLandingPath`（守卫用它决定要不要静默续期）必须同结论。
     *
     * 这两处只要漂移，就会出现「守卫不续期了、axios 还在续期」的跨层不一致：
     * 20261014 实际就踩到了 —— 报错栈里连 route.ts 都没有，却每次拉 preview-bundle
     * 都刷一次「换发请求异常：凭据已失效」。判据收敛后由本用例锁定。
     */
    describe('登录落地页判据（守卫内联 vs isLoginLandingPathname）', () => {
      /** 守卫内联 isUnauthedLandingPath 的 pathname 等价形式，逐字复制自 route.ts，改动时两处必须同步 */
      function guardIsLoginLandingPathname(pathname: string): boolean {
        const isLoginPage = pathname === '/login' || pathname.startsWith('/login/');
        if (isLoginPage) return true;
        return guardPathnameMatch(guardReadFromStorage(), pathname);
      }

      it.each([
        // 说明 / activeTemplate / customRoute / 探测的 pathname / 期望
        { label: '内置登录根路径', active: 'system', route: '', pathname: '/login', expected: true },
        { label: '内置登录模块', active: 'system', route: '', pathname: '/login/pwd-login', expected: true },
        { label: '人工逃生通道', active: 'custom', route: '/studio/preview/a/b', pathname: '/login/fallback', expected: true },
        { label: '显式内置样式', active: 'custom', route: '/studio/preview/a/b', pathname: '/login/darktech', expected: true },
        { label: '自定义入口本身', active: 'custom', route: '/studio/preview/a/b', pathname: '/studio/preview/a/b', expected: true },
        { label: '自定义入口 + 尾斜杠', active: 'custom', route: '/studio/preview/a/b', pathname: '/studio/preview/a/b/', expected: true },
        { label: '同前缀的其他页（不得命中）', active: 'custom', route: '/studio/preview/a/b', pathname: '/studio/preview/a', expected: false },
        { label: '同项目其他页（不得命中）', active: 'custom', route: '/studio/preview/a/b', pathname: '/studio/preview/a/c', expected: false },
        { label: '配了自定义但未启用', active: 'system', route: '/studio/preview/a/b', pathname: '/studio/preview/a/b', expected: false },
        { label: '普通业务页面', active: 'custom', route: '/studio/preview/a/b', pathname: '/wecom/workbench', expected: false },
        { label: '根路径', active: 'custom', route: '/studio/preview/a/b', pathname: '/', expected: false }
      ])('$label：两边结论一致', async ({ active, route, pathname, expected }) => {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(makeSettings(active, route)));
        const { isLoginLandingPathname } = await import('@/utils/auth/customLoginEntryCore');
        expect(isLoginLandingPathname(pathname)).toBe(expected);
        expect(guardIsLoginLandingPathname(pathname)).toBe(expected);
      });

      it('查询串 / hash 由 core 自行剥离（守卫的输入 to.path 不含它们，故不参与对拍）', async () => {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(makeSettings('custom', '/studio/preview/a/b')));
        const { isLoginLandingPathname } = await import('@/utils/auth/customLoginEntryCore');
        expect(isLoginLandingPathname('/studio/preview/a/b?x=1')).toBe(true);
        expect(isLoginLandingPathname('/studio/preview/a/b#h')).toBe(true);
      });

      it('localStorage 内容损坏时两边都按「不在登录落地页」处理', async () => {
        window.localStorage.setItem(STORAGE_KEY, '{ broken json');
        const { isLoginLandingPathname } = await import('@/utils/auth/customLoginEntryCore');
        expect(isLoginLandingPathname('/studio/preview/a/b')).toBe(false);
        expect(guardIsLoginLandingPathname('/studio/preview/a/b')).toBe(false);
      });

      /**
       * 静态契约：判据本身有 60 条用例覆盖，但「请求层真的调了它」不会被上面的用例发现 ——
       * 有人删掉那一行调用，测试依旧全绿，而线上又会回到「axios 在登录页上刷换发失败」。
       * 本仓对这类「结构与视觉/行为脱节」的契约一贯用回读源码断言（先例见
       * tests/unit/layout/global-content.test.ts）。
       */
      it('静态契约：请求层发出前与响应侧续期都接入了登录落地页判据', () => {
        const root = process.cwd();
        const indexSrc = readFileSync(resolve(root, 'src/service/request/index.ts'), 'utf8');
        const sharedSrc = readFileSync(resolve(root, 'src/service/request/shared.ts'), 'utf8');

        // 发出前（ensureTokenBeforeSend）与响应侧（handleRefreshToken）各一处
        expect(indexSrc).toMatch(/isLoginLandingPathname\(window\.location\.pathname\)/);
        expect(sharedSrc).toMatch(/isLoginLandingPathname\(window\.location\.pathname\)/);
        // 且必须来自零依赖模块（否则请求层会拖进 store / 路由表）
        expect(indexSrc).toContain("from '@/utils/auth/customLoginEntryCore'");
      });

    });
  });
});
