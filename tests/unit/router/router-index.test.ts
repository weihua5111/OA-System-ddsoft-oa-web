/**
 * 路由模块索引测试
 * @description 测试 src/router/index.ts 的 router 创建、setupRouter、getVueRouter
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRouter as createVueRouter, createWebHashHistory } from 'vue-router';

vi.mock('@/router/routes/builtin', () => ({
  createBuiltinVueRoutes: vi.fn(() => [
    { name: 'home', path: '/home', component: () => Promise.resolve({}) }
  ])
}));

vi.mock('@/router/guard', () => ({
  createRouterGuard: vi.fn()
}));

describe('router/index', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('router 导出', () => {
    it('应该导出 router 实例', async () => {
      const mod = await import('@/router/index');
      expect(mod.router).toBeDefined();
    });

    it('应该导出 getVueRouter 函数', async () => {
      const mod = await import('@/router/index');
      expect(typeof mod.getVueRouter).toBe('function');
    });

    it('getVueRouter 应该返回同一个 router 实例', async () => {
      const { router, getVueRouter } = await import('@/router/index');
      expect(getVueRouter()).toBe(router);
    });
  });

  describe('setupRouter', () => {
    it('应该导出 setupRouter 函数', async () => {
      const mod = await import('@/router/index');
      expect(typeof mod.setupRouter).toBe('function');
    });

    it('setupRouter 应该接受 App 参数并返回 Promise', async () => {
      const { setupRouter } = await import('@/router/index');
      const mockApp = { use: vi.fn() } as any;
      const result = setupRouter(mockApp);
      expect(result).toBeInstanceOf(Promise);
    });

    it('setupRouter 应该调用 app.use(router)', async () => {
      const { setupRouter, router } = await import('@/router/index');
      const mockApp = { use: vi.fn() } as any;
      await setupRouter(mockApp);
      expect(mockApp.use).toHaveBeenCalledWith(router);
    });

    it('setupRouter 应该调用 createRouterGuard', async () => {
      const { setupRouter } = await import('@/router/index');
      const mockApp = { use: vi.fn() } as any;
      const { createRouterGuard } = await import('@/router/guard');
      await setupRouter(mockApp);
      expect(createRouterGuard).toHaveBeenCalled();
    });
  });

  describe('historyCreatorMap', () => {
    it('应该支持 hash 模式', async () => {
      const { createWebHashHistory } = await import('vue-router');
      const creator = createWebHashHistory();
      expect(typeof creator).toBe('object');
    });

    it('应该支持 memory 模式', async () => {
      const { createMemoryHistory } = await import('vue-router');
      const creator = createMemoryHistory();
      expect(typeof creator).toBe('object');
    });
  });

  describe('router 实例配置', () => {
    it('router 应该配置 history', async () => {
      const { router } = await import('@/router/index');
      expect(router).toBeDefined();
      expect(router.history).toBeDefined();
    });

    it('router 应该有 routes 配置', async () => {
      const { router } = await import('@/router/index');
      expect(router.getRoutes()).toBeDefined();
    });
  });
});
