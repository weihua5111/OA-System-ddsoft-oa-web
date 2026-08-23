/**
 * resetSetupStore Plugin 单元测试
 * 测试 Pinia 插件：自动为 setup 语法 store 添加 $reset 功能
 */
import { describe, it, expect, vi } from 'vitest';
import type { PiniaPluginContext } from 'pinia';
import { resetSetupStore } from '@/store/plugins';
import { SetupStoreId } from '@/enum';

vi.mock('@/enum', () => ({
  SetupStoreId: {
    Auth: 'auth',
    Route: 'route',
    Tab: 'tab',
    Theme: 'theme',
    App: 'app',
    Dict: 'dict',
    Notice: 'notice',
    Workflow: 'workflow',
    File: 'file',
    Im: 'im',
  },
}));

vi.mock('@sa/utils', () => ({
  jsonClone: vi.fn((obj: unknown) => JSON.parse(JSON.stringify(obj))),
}));

describe('resetSetupStore Pinia Plugin', () => {
  describe('基础功能', () => {
    it('应对非 setup 语法的 store 不做处理', () => {
      const mockContext = {
        store: {
          $id: 'regular-store',
          $state: { name: 'test' },
          $reset: undefined as (() => void) | undefined,
        },
      } as unknown as PiniaPluginContext;

      resetSetupStore(mockContext);

      expect(mockContext.store.$reset).toBeUndefined();
    });

    it('应对 setup 语法但不在白名单的 store 不添加 $reset', () => {
      const mockContext = {
        store: {
          $id: 'unknown-store',
          $state: { value: 'test' },
          $reset: undefined as (() => void) | undefined,
        },
      } as unknown as PiniaPluginContext;

      resetSetupStore(mockContext);

      expect(mockContext.store.$reset).toBeUndefined();
    });
  });

  describe('setup 语法 Store 的 $reset 支持', () => {
    it('应对 auth store 添加 $reset 方法', () => {
      const mockContext = {
        store: {
          $id: SetupStoreId.Auth,
          $state: { token: 'initial-token', user: null },
          $reset: undefined as (() => void) | undefined,
        },
      } as unknown as PiniaPluginContext;

      resetSetupStore(mockContext);

      expect(mockContext.store.$reset).toBeDefined();
      expect(typeof mockContext.store.$reset).toBe('function');
    });

    it('应对 route store 添加 $reset 方法', () => {
      const mockContext = {
        store: {
          $id: SetupStoreId.Route,
          $state: { menus: [], routes: [] },
          $reset: undefined as (() => void) | undefined,
        },
      } as unknown as PiniaPluginContext;

      resetSetupStore(mockContext);

      expect(mockContext.store.$reset).toBeDefined();
      expect(typeof mockContext.store.$reset).toBe('function');
    });

    it('应对 tab store 添加 $reset 方法', () => {
      const mockContext = {
        store: {
          $id: SetupStoreId.Tab,
          $state: { tabs: [], activeTab: null },
          $reset: undefined as (() => void) | undefined,
        },
      } as unknown as PiniaPluginContext;

      resetSetupStore(mockContext);

      expect(mockContext.store.$reset).toBeDefined();
      expect(typeof mockContext.store.$reset).toBe('function');
    });

    it('应对 theme store 添加 $reset 方法', () => {
      const mockContext = {
        store: {
          $id: SetupStoreId.Theme,
          $state: { themeScheme: 'light', themeColor: '#3B82F6' },
          $reset: undefined as (() => void) | undefined,
        },
      } as unknown as PiniaPluginContext;

      resetSetupStore(mockContext);

      expect(mockContext.store.$reset).toBeDefined();
      expect(typeof mockContext.store.$reset).toBe('function');
    });

    it('应对 app store 添加 $reset 方法', () => {
      const mockContext = {
        store: {
          $id: SetupStoreId.App,
          $state: { locale: 'zh-CN', siderCollapse: false },
          $reset: undefined as (() => void) | undefined,
        },
      } as unknown as PiniaPluginContext;

      resetSetupStore(mockContext);

      expect(mockContext.store.$reset).toBeDefined();
      expect(typeof mockContext.store.$reset).toBe('function');
    });

    it('应对 dict store 添加 $reset 方法', () => {
      const mockContext = {
        store: {
          $id: SetupStoreId.Dict,
          $state: { dictData: { test: [] } },
          $reset: undefined as (() => void) | undefined,
        },
      } as unknown as PiniaPluginContext;

      resetSetupStore(mockContext);

      expect(mockContext.store.$reset).toBeDefined();
      expect(typeof mockContext.store.$reset).toBe('function');
    });

    it('应对 notice store 添加 $reset 方法', () => {
      const mockContext = {
        store: {
          $id: SetupStoreId.Notice,
          $state: { notices: [{ title: 'Notice' }] },
          $reset: undefined as (() => void) | undefined,
        },
      } as unknown as PiniaPluginContext;

      resetSetupStore(mockContext);

      expect(mockContext.store.$reset).toBeDefined();
      expect(typeof mockContext.store.$reset).toBe('function');
    });

    it('应对 workflow store 添加 $reset 方法', () => {
      const mockContext = {
        store: {
          $id: SetupStoreId.Workflow,
          $state: { definitions: [], todoTasks: [] },
          $reset: undefined as (() => void) | undefined,
        },
      } as unknown as PiniaPluginContext;

      resetSetupStore(mockContext);

      expect(mockContext.store.$reset).toBeDefined();
      expect(typeof mockContext.store.$reset).toBe('function');
    });

    it('应对 file store 添加 $reset 方法', () => {
      const mockContext = {
        store: {
          $id: SetupStoreId.File,
          $state: { currentShowPath: [], checkedList: [] },
          $reset: undefined as (() => void) | undefined,
        },
      } as unknown as PiniaPluginContext;

      resetSetupStore(mockContext);

      expect(mockContext.store.$reset).toBeDefined();
      expect(typeof mockContext.store.$reset).toBe('function');
    });

    it('应对 im store 添加 $reset 方法', () => {
      const mockContext = {
        store: {
          $id: SetupStoreId.Im,
          $state: { sessionList: [], messageList: [] },
          $reset: undefined as (() => void) | undefined,
        },
      } as unknown as PiniaPluginContext;

      resetSetupStore(mockContext);

      expect(mockContext.store.$reset).toBeDefined();
      expect(typeof mockContext.store.$reset).toBe('function');
    });
  });

  describe('$reset 方法行为验证', () => {
    it('$reset 应调用 $patch 恢复初始状态', () => {
      const mockPatch = vi.fn();

      const mockContext = {
        store: {
          $id: SetupStoreId.Auth,
          $state: { count: 0, name: 'initial' },
          $reset: undefined as (() => void) | undefined,
          $patch: mockPatch,
        },
      } as unknown as PiniaPluginContext;

      resetSetupStore(mockContext);

      mockContext.store.$reset!();

      expect(mockPatch).toHaveBeenCalled();
    });

    it('$reset 应正确恢复嵌套对象状态', () => {
      const mockPatch = vi.fn();

      const mockContext = {
        store: {
          $id: SetupStoreId.Auth,
          $state: {
            user: { name: 'John', profile: { age: 25 } },
            roles: ['admin', 'user'],
          },
          $reset: undefined as (() => void) | undefined,
          $patch: mockPatch,
        },
      } as unknown as PiniaPluginContext;

      resetSetupStore(mockContext);

      mockContext.store.$reset!();

      expect(mockPatch).toHaveBeenCalled();
      const patchedState = mockPatch.mock.calls[0][0];
      expect(patchedState.user.name).toBe('John');
    });

    it('$reset 多次调用应始终正常工作', () => {
      const mockPatch = vi.fn();

      const mockContext = {
        store: {
          $id: SetupStoreId.Auth,
          $state: { value: 'initial' },
          $reset: undefined as (() => void) | undefined,
          $patch: mockPatch,
        },
      } as unknown as PiniaPluginContext;

      resetSetupStore(mockContext);

      mockContext.store.$reset!();
      mockContext.store.$reset!();

      expect(mockPatch).toHaveBeenCalledTimes(2);
    });
  });

  describe('边界情况', () => {
    it('store.$state 为 null 时不应抛出错误', () => {
      const mockContext = {
        store: {
          $id: SetupStoreId.Auth,
          $state: null,
          $reset: undefined as (() => void) | undefined,
        },
      } as unknown as PiniaPluginContext;

      expect(() => resetSetupStore(mockContext)).not.toThrow();
    });

    it('store.$state 为 undefined 时应捕获 JSON.parse 错误（jsonClone 内部处理）', () => {
      const mockContext = {
        store: {
          $id: SetupStoreId.Auth,
          $state: undefined,
          $reset: undefined as (() => void) | undefined,
        },
      } as unknown as PiniaPluginContext;

      // jsonClone 内部调用 JSON.parse(JSON.stringify(undefined)) 会抛出错误
      expect(() => resetSetupStore(mockContext)).toThrow();
    });

    it('store.$state 为空对象时应正常工作', () => {
      const mockContext = {
        store: {
          $id: SetupStoreId.Auth,
          $state: {},
          $reset: undefined as (() => void) | undefined,
          $patch: vi.fn(),
        },
      } as unknown as PiniaPluginContext;

      resetSetupStore(mockContext);

      expect(mockContext.store.$reset).toBeDefined();
      expect(() => mockContext.store.$reset!()).not.toThrow();
    });

    it('store.$state 包含数组时应正确恢复', () => {
      const mockPatch = vi.fn();

      const mockContext = {
        store: {
          $id: SetupStoreId.Workflow,
          $state: {
            list: [1, 2, 3],
            nested: { arr: ['a', 'b'] },
          },
          $reset: undefined as (() => void) | undefined,
          $patch: mockPatch,
        },
      } as unknown as PiniaPluginContext;

      resetSetupStore(mockContext);

      mockContext.store.$reset!();

      expect(mockPatch).toHaveBeenCalled();
      const patchedState = mockPatch.mock.calls[0][0];
      expect(patchedState.list).toEqual([1, 2, 3]);
    });

    it('应覆盖已存在的 $reset 方法', () => {
      const originalReset = vi.fn();
      const mockPatch = vi.fn();

      const mockContext = {
        store: {
          $id: SetupStoreId.Auth,
          $state: { value: 'test' },
          $reset: originalReset,
          $patch: mockPatch,
        },
      } as unknown as PiniaPluginContext;

      resetSetupStore(mockContext);

      const newReset = mockContext.store.$reset!;
      expect(newReset).not.toBe(originalReset);
    });
  });
});
