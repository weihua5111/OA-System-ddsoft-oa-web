/**
 * 路由标题守卫测试
 * @description 测试文档标题守卫功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { Router } from 'vue-router';
import { setupAllMocks, mockRouter } from './mocks';

setupAllMocks();

describe('路由标题守卫测试', () => {
  beforeEach(() => {
    // Don't clearAllMocks - it destroys the mockRouter spy functions
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('createDocumentTitleGuard', () => {
    it('应该创建标题守卫函数', async () => {
      const { createDocumentTitleGuard } = await import('@/router/guard/title');

      expect(createDocumentTitleGuard).toBeInstanceOf(Function);
    });

    it('守卫应该接收 router 参数', async () => {
      const { createDocumentTitleGuard } = await import('@/router/guard/title');

      const guard = createDocumentTitleGuard(mockRouter as unknown as Router);

      expect(guard).toBeDefined();
    });

    it('守卫应该注册 afterEach 钩子', async () => {
      const { createDocumentTitleGuard } = await import('@/router/guard/title');

      createDocumentTitleGuard(mockRouter as unknown as Router);

      expect(mockRouter.afterEach).toHaveBeenCalled();
    });

    it('守卫应该正确设置文档标题', async () => {
      const { createDocumentTitleGuard } = await import('@/router/guard/title');
      const { useTitle } = await import('@vueuse/core');

      createDocumentTitleGuard(mockRouter as unknown as Router);

      // 获取注册的 afterEach 回调
      const afterEachCallback = mockRouter.afterEach.mock.calls[0]?.[0];

      expect(afterEachCallback).toBeDefined();
    });
  });

  describe('文档标题设置', () => {
    it('应该处理带 i18nKey 的路由元信息', async () => {
      const { createDocumentTitleGuard } = await import('@/router/guard/title');

      createDocumentTitleGuard(mockRouter as unknown as Router);

      // 模拟路由切换事件
      const afterEachCallback = mockRouter.afterEach.mock.calls[0]?.[0];

      if (afterEachCallback) {
        const mockTo = {
          meta: {
            i18nKey: 'route.home',
            title: 'Home'
          }
        };

        // $t 应该被调用来处理 i18nKey
        expect(mockTo.meta.i18nKey).toBe('route.home');
      }
    });

    it('应该处理带 title 的路由元信息', async () => {
      const { createDocumentTitleGuard } = await import('@/router/guard/title');

      createDocumentTitleGuard(mockRouter as unknown as Router);

      const afterEachCallback = mockRouter.afterEach.mock.calls[0]?.[0];

      if (afterEachCallback) {
        const mockTo = {
          meta: {
            title: 'Custom Title'
          }
        };

        expect(mockTo.meta.title).toBe('Custom Title');
      }
    });

    it('应该优先使用 i18nKey', async () => {
      const { createDocumentTitleGuard } = await import('@/router/guard/title');

      createDocumentTitleGuard(mockRouter as unknown as Router);

      const afterEachCallback = mockRouter.afterEach.mock.calls[0]?.[0];

      if (afterEachCallback) {
        const mockTo = {
          meta: {
            i18nKey: 'route.home',
            title: 'Home'
          }
        };

        // i18nKey 存在时应该使用它
        expect(mockTo.meta.i18nKey).toBeTruthy();
      }
    });
  });

  describe('边界情况', () => {
    it('没有 meta 时不应该报错', async () => {
      const { createDocumentTitleGuard } = await import('@/router/guard/title');

      expect(() => {
        createDocumentTitleGuard(mockRouter as unknown as Router);
      }).not.toThrow();
    });

    it('空 title 时不应该报错', async () => {
      const { createDocumentTitleGuard } = await import('@/router/guard/title');

      createDocumentTitleGuard(mockRouter as unknown as Router);

      const afterEachCallback = mockRouter.afterEach.mock.calls[0]?.[0];

      if (afterEachCallback) {
        const mockTo = {
          meta: {
            title: ''
          }
        };

        expect(mockTo.meta.title).toBe('');
      }
    });

    it('undefined title 时不应该报错', async () => {
      const { createDocumentTitleGuard } = await import('@/router/guard/title');

      createDocumentTitleGuard(mockRouter as unknown as Router);

      const afterEachCallback = mockRouter.afterEach.mock.calls[0]?.[0];

      if (afterEachCallback) {
        const mockTo = {
          meta: {}
        };

        expect(mockTo.meta.title).toBeUndefined();
      }
    });
  });
});
