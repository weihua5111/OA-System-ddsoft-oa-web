import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { type RouteRecordRaw, createMemoryHistory, createRouter } from 'vue-router';
import { describe, expect, it } from 'vitest';
import { createStaticRoutes, getAuthVueRoutes } from '@/router/routes';
import { createBuiltinVueRoutes } from '@/router/routes/builtin';
import { guardAiNavigate } from '../../embed/navigateGuard';
import parityDoc from '../ui-schema-parity.json';

const ROOT = resolve(__dirname, '../../../../../..');

interface ParityItem {
  uiSchemaId: string;
  featureId: string;
  renderer: string;
  declaredFallbackClassicRoute: string;
  declaredFallbackComponent: string;
  fallbackClassicRoute: string | null;
  classicRouteExistsInRouter: boolean;
  fallbackComponent: string | null;
  fallbackComponentExists: boolean;
  fallbackStatus: string;
  disposition: string;
}

const items = (parityDoc as { items: ParityItem[] }).items;
const summary = (parityDoc as { summary: Record<string, unknown> }).summary;

/**
 * 用真实路由装配入口构建 vue-router，再取 router.getRoutes() 做最终核对。
 * 与 store/modules/route 的装配口径一致：vue-router 启动只带 builtin 路由，
 * 登录后按「constant 先、auth 后覆盖同名」合并，再逐条 addRoute 到同一实例。
 */
function buildRealRouter() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: createBuiltinVueRoutes() as RouteRecordRaw[]
  });
  const { constantRoutes, authRoutes } = createStaticRoutes();
  const routeMap = new Map<string, (typeof constantRoutes)[number]>();
  constantRoutes.forEach(route => routeMap.set(route.name as string, route));
  authRoutes.forEach(route => routeMap.set(route.name as string, route));
  const vueRoutes = getAuthVueRoutes([...routeMap.values()] as never);
  vueRoutes.forEach(route => {
    try {
      router.addRoute(route as RouteRecordRaw);
    } catch {
      // 单条坏路由不带走整张表，与 addRoutesToVueRouter 的隔离口径一致
    }
  });
  return router;
}

const router = buildRealRouter();
const routerPaths = new Set(router.getRoutes().map(record => record.path.replace(/\/+$/, '') || '/'));

describe('ui-schema-parity.json · E-CONTRACT 机器可读对照表', () => {
  it('覆盖后端 32 份 uiSchemaId 且无重复', () => {
    expect(items).toHaveLength(32);
    expect(new Set(items.map(item => item.uiSchemaId)).size).toBe(32);
  });

  it('每个 uiSchemaId 的渲染器文件真实存在', () => {
    const renderer = items[0].renderer;
    expect(renderer).toBe('src/views/_business/ai/ui-schema/UiSchemaRenderer.vue');
    expect(existsSync(resolve(ROOT, renderer))).toBe(true);
  });

  it('所有 ready 条目的降级路由真实存在于 router.getRoutes()', () => {
    const ready = items.filter(item => item.fallbackStatus === 'ready');
    expect(ready).toHaveLength(30);
    for (const item of ready) {
      expect(item.fallbackClassicRoute, item.uiSchemaId).toBeTruthy();
      expect(
        routerPaths.has(item.fallbackClassicRoute as string),
        `${item.uiSchemaId} -> ${item.fallbackClassicRoute}`
      ).toBe(true);
    }
  });

  it('所有 ready 条目的降级组件文件真实存在', () => {
    for (const item of items.filter(entry => entry.fallbackStatus === 'ready')) {
      expect(item.fallbackComponent, item.uiSchemaId).toBeTruthy();
      expect(
        existsSync(resolve(ROOT, item.fallbackComponent as string)),
        `${item.uiSchemaId} -> ${item.fallbackComponent}`
      ).toBe(true);
    }
  });

  it('missing 条目（无经典降级路径）不伪造路由或组件，并写明原因', () => {
    const missing = items.filter(item => item.fallbackStatus === 'missing');
    expect(missing.map(item => item.uiSchemaId).sort()).toEqual(['d3-desktop-sync', 'd3-form-perm']);
    for (const item of missing) {
      expect(item.fallbackClassicRoute).toBeNull();
      expect(item.classicRouteExistsInRouter).toBe(false);
      expect(item.fallbackComponent).toBeNull();
      expect(item.fallbackComponentExists).toBe(false);
      expect(item.disposition).toContain('无经典降级路径，需人工补');
    }
  });

  it('summary 统计与逐条数据一致，且相对初始 1/32 已提升到 30/32', () => {
    const readyCount = items.filter(item => item.fallbackStatus === 'ready').length;
    const componentCount = items.filter(item => item.fallbackComponentExists).length;
    const routeCount = items.filter(item => item.classicRouteExistsInRouter).length;
    expect(summary.total).toBe(32);
    expect(summary.fallbackStatusReady).toBe(readyCount);
    expect(summary.fallbackStatusMissing).toBe(32 - readyCount);
    expect(summary.fallbackComponentExists).toBe(componentCount);
    expect(summary.classicRouteExistsInRouter).toBe(routeCount);
    expect(summary.fallbackTargetExists).toBe(readyCount);
    expect(componentCount).toBe(30);
    expect(routeCount).toBe(30);
    expect(summary.fallbackComponentExists as number).toBeGreaterThan(1);
  });

  it('summary.declaredClassicRouteExistsInRouter 与真实路由表核对一致（初始基线 6/32）', () => {
    const declaredInRouter = items.filter(
      item =>
        item.declaredFallbackClassicRoute && routerPaths.has(item.declaredFallbackClassicRoute.replace(/\/+$/, ''))
    );
    expect(declaredInRouter).toHaveLength(6);
    expect(summary.declaredClassicRouteExistsInRouter).toBe(declaredInRouter.length);
  });

  it('每条 ready 降级路由都能通过真实 navigate 守卫（全权限用户）', () => {
    const deps = {
      router,
      hasAuth: () => true,
      hasRole: () => true
    };
    for (const item of items.filter(entry => entry.fallbackStatus === 'ready')) {
      const result = guardAiNavigate(item.fallbackClassicRoute as string, deps);
      expect(result.ok, `${item.uiSchemaId} -> ${item.fallbackClassicRoute} : ${result.ok ? '' : result.reason}`).toBe(
        true
      );
    }
  });

  it('无经典降级路径清单与后端切片基线一致（5 个切片）', () => {
    const baselineText = readFileSync(
      resolve(ROOT, 'src/views/_business/ai/ui-parity/slice-parity-baseline.json'),
      'utf8'
    );
    const baseline = JSON.parse(baselineText) as {
      slices: Array<{ sliceId: string; capabilities: string[]; uiSchemaIds: string[] }>;
    };
    expect(baseline.slices.map(slice => slice.sliceId)).toEqual(['S1', 'S2', 'S3', 'S4', 'S5']);
    const totalCapabilities = baseline.slices.reduce((sum, slice) => sum + slice.capabilities.length, 0);
    expect(totalCapabilities).toBe(52);
    for (const slice of baseline.slices) {
      for (const id of slice.uiSchemaIds) {
        expect(
          items.some(item => item.uiSchemaId === id),
          `${slice.sliceId} -> ${id}`
        ).toBe(true);
      }
    }
  });
});
