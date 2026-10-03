/**
 * 路由守卫索引测试
 * @description 测试路由守卫入口文件
 */
import type { Router } from 'vue-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockRouter, setupAllMocks } from './mocks';

setupAllMocks();

describe('路由守卫索引测试', () => {
  beforeEach(() => {
    // Only restore mocks, don't clear - clearAllMocks would destroy mockRouter spy state
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('createRouterGuard', () => {
    it('应该创建路由守卫函数', async () => {
      const { createRouterGuard } = await import('@/router/guard');

      expect(createRouterGuard).toBeInstanceOf(Function);
    });

    it('应该接收 router 参数', async () => {
      const { createRouterGuard } = await import('@/router/guard');

      expect(() => createRouterGuard(mockRouter as unknown as Router)).not.toThrow();
    });

    it('应该注册 beforeEach 守卫', async () => {
      const { createRouterGuard } = await import('@/router/guard');

      createRouterGuard(mockRouter as unknown as Router);

      expect(mockRouter.beforeEach).toHaveBeenCalled();
    });

    it('应该注册 afterEach 守卫', async () => {
      const { createRouterGuard } = await import('@/router/guard');

      createRouterGuard(mockRouter as unknown as Router);

      expect(mockRouter.afterEach).toHaveBeenCalled();
    });
  });

  describe('守卫注册顺序', () => {
    it('beforeEach 调用次数应该 >= 1', async () => {
      const { createRouterGuard } = await import('@/router/guard');

      createRouterGuard(mockRouter as unknown as Router);

      const beforeEachCalls = mockRouter.beforeEach.mock.calls;
      expect(beforeEachCalls.length).toBeGreaterThanOrEqual(1);
    });

    it('afterEach 调用次数应该 >= 1', async () => {
      const { createRouterGuard } = await import('@/router/guard');

      createRouterGuard(mockRouter as unknown as Router);

      const afterEachCalls = mockRouter.afterEach.mock.calls;
      expect(afterEachCalls.length).toBeGreaterThanOrEqual(1);
    });
  });
});
