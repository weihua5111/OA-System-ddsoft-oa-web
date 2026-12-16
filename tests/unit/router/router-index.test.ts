/**
 * 路由模块索引测试
 * @description 测试 src/router/index.ts 的 router 创建、setupRouter、getVueRouter
 */
import { createRouter as createVueRouter, createWebHashHistory } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/router/routes/builtin', () => ({
  createBuiltinVueRoutes: vi.fn(() => [{ name: 'home', path: '/home', component: () => Promise.resolve({}) }])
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

    it('getVueRouter 应该返回同一个实例，且导出的 router 转发到它', async () => {
      // 20261216：router 改为惰性创建，导出的是一个转发到真实例的代理，
      // 因此不能再断言 `getVueRouter() === router`（代理对象与本就不等），
      // 改为校验「实例唯一」+「代理读写落在同一个实例上」这两条真实契约。
      const { router, getVueRouter } = await import('@/router/index');
      expect(getVueRouter()).toBe(getVueRouter());
      expect(router.history).toBe(getVueRouter().history);
      expect(router.push).toBe(getVueRouter().push);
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

    it('setupRouter 应该用真实例调用 app.use', async () => {
      const { setupRouter, getVueRouter } = await import('@/router/index');
      const mockApp = { use: vi.fn() } as any;
      await setupRouter(mockApp);
      expect(mockApp.use).toHaveBeenCalledWith(getVueRouter());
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
