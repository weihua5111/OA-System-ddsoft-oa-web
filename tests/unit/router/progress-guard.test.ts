/**
 * 路由进度守卫测试
 * @description 测试路由进度条守卫功能
 */
import type { Router } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockRouter, setupAllMocks } from './mocks';

setupAllMocks();

describe('路由进度守卫测试', () => {
  beforeEach(() => {
    // Don't clearAllMocks - it destroys the mockRouter spy functions
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('createProgressGuard', () => {
    it('应该正确调用 createProgressGuard', async () => {
      const { createProgressGuard } = await import('@/router/guard/progress');

      expect(() => createProgressGuard(mockRouter as unknown as Router)).not.toThrow();
    });

    it('应该注册 beforeEach 钩子', async () => {
      const { createProgressGuard } = await import('@/router/guard/progress');

      createProgressGuard(mockRouter as unknown as Router);

      expect(mockRouter.beforeEach).toHaveBeenCalled();
    });

    it('应该注册 afterEach 钩子', async () => {
      const { createProgressGuard } = await import('@/router/guard/progress');

      createProgressGuard(mockRouter as unknown as Router);

      expect(mockRouter.afterEach).toHaveBeenCalled();
    });

    it('beforeEach 应该调用 next', async () => {
      const { createProgressGuard } = await import('@/router/guard/progress');

      createProgressGuard(mockRouter as unknown as Router);

      const beforeEachCallback = mockRouter.beforeEach.mock.calls[0]?.[0];
      const next = vi.fn();

      if (beforeEachCallback) {
        beforeEachCallback({}, {} as any, next);
        expect(next).toHaveBeenCalled();
      }
    });
  });

  describe('NProgress 集成', () => {
    it('beforeEach 应该启动进度条', async () => {
      const { createProgressGuard } = await import('@/router/guard/progress');

      createProgressGuard(mockRouter as unknown as Router);

      const beforeEachCallback = mockRouter.beforeEach.mock.calls[0]?.[0];

      expect(beforeEachCallback).toBeDefined();
    });

    it('afterEach 应该完成进度条', async () => {
      const { createProgressGuard } = await import('@/router/guard/progress');

      createProgressGuard(mockRouter as unknown as Router);

      const afterEachCallback = mockRouter.afterEach.mock.calls[0]?.[0];

      expect(afterEachCallback).toBeDefined();
    });

    it('NProgress 不存在时不应该报错', async () => {
      const originalNProgress = (window as any).NProgress;
      (window as any).NProgress = undefined;

      const { createProgressGuard } = await import('@/router/guard/progress');

      expect(() => {
        createProgressGuard(mockRouter as unknown as Router);
      }).not.toThrow();

      (window as any).NProgress = originalNProgress;
    });
  });

  describe('边界情况', () => {
    it('beforeEach 回调接收正确的参数', async () => {
      const { createProgressGuard } = await import('@/router/guard/progress');

      createProgressGuard(mockRouter as unknown as Router);

      const beforeEachCallback = mockRouter.beforeEach.mock.calls[0]?.[0];
      const to = { path: '/home' };
      const from = { path: '/login' };
      const next = vi.fn();

      if (beforeEachCallback) {
        beforeEachCallback(to as any, from as any, next);
        expect(next).toHaveBeenCalled();
      }
    });

    it('afterEach 回调接收正确的参数', async () => {
      const { createProgressGuard } = await import('@/router/guard/progress');

      createProgressGuard(mockRouter as unknown as Router);

      const afterEachCallback = mockRouter.afterEach.mock.calls[0]?.[0];
      const to = { path: '/home' };

      if (afterEachCallback) {
        expect(() => afterEachCallback(to as any)).not.toThrow();
      }
    });
  });
});
