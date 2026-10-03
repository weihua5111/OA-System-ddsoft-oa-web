/**
 * Store Setup 单元测试
 * 测试 src/store/index.ts 中的 setupStore、setupDesignStore、setupImStore
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setupDesignStore, setupImStore, setupStore } from '@/store/index';

// vi.hoisted 确保工厂函数中定义的变量可以在 vi.mock 之前使用
const {
  mockUseFabricStore,
  mockUseMainStore,
  mockUseTemplatesStore,
  mockUseSnapshotStore,
  mockUseKeyboardStore,
  mockUseUserStore,
  mockUsePageVersionStore,
  mockUseImStore
} = vi.hoisted(() => ({
  mockUseFabricStore: vi.fn(() => ({ id: 'fabric-store' })),
  mockUseMainStore: vi.fn(() => ({ id: 'main-store' })),
  mockUseTemplatesStore: vi.fn(() => ({ id: 'templates-store' })),
  mockUseSnapshotStore: vi.fn(() => ({ id: 'snapshot-store' })),
  mockUseKeyboardStore: vi.fn(() => ({ id: 'keyboard-store' })),
  mockUseUserStore: vi.fn(() => ({ id: 'user-store' })),
  mockUsePageVersionStore: vi.fn(() => ({ id: 'page-version-store' })),
  mockUseImStore: vi.fn(() => ({ id: 'im-store' }))
}));

vi.mock('@/views/design/store', () => ({
  useFabricStore: mockUseFabricStore,
  useMainStore: mockUseMainStore,
  useTemplatesStore: mockUseTemplatesStore,
  useSnapshotStore: mockUseSnapshotStore,
  useKeyboardStore: mockUseKeyboardStore,
  useUserStore: mockUseUserStore,
  usePageVersionStore: mockUsePageVersionStore
}));

vi.mock('@/store/modules/im', () => ({
  useImStore: mockUseImStore
}));

describe('Store Setup Functions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('setupStore', () => {
    it('应将 pinia 实例注册到 app', () => {
      const mockUse = vi.fn();
      const app = { use: mockUse };

      setupStore(app as any);

      // 验证 app.use 被调用 1 次（传入 pinia 实例）
      expect(mockUse).toHaveBeenCalledTimes(1);
    });

    it('多次调用应正常工作', () => {
      const mockUse1 = vi.fn();
      const mockUse2 = vi.fn();

      expect(() => setupStore({ use: mockUse1 } as any)).not.toThrow();
      expect(() => setupStore({ use: mockUse2 } as any)).not.toThrow();
    });

    it('应传入一个 pinia 实例（拥有 install 方法）', () => {
      const mockUse = vi.fn();
      const app = { use: mockUse };

      setupStore(app as any);

      const piniaArg = mockUse.mock.calls[0][0];
      expect(piniaArg).toHaveProperty('install');
    });
  });

  describe('setupDesignStore', () => {
    it('应调用所有设计器 store 的 defineStore', () => {
      setupDesignStore();

      expect(mockUseFabricStore).toHaveBeenCalled();
      expect(mockUseMainStore).toHaveBeenCalled();
      expect(mockUseTemplatesStore).toHaveBeenCalled();
      expect(mockUseSnapshotStore).toHaveBeenCalled();
      expect(mockUseKeyboardStore).toHaveBeenCalled();
      expect(mockUseUserStore).toHaveBeenCalled();
      expect(mockUsePageVersionStore).toHaveBeenCalled();
    });

    it('应只调用一次各设计器 store', () => {
      setupDesignStore();

      expect(mockUseFabricStore).toHaveBeenCalledTimes(1);
      expect(mockUseMainStore).toHaveBeenCalledTimes(1);
      expect(mockUseTemplatesStore).toHaveBeenCalledTimes(1);
      expect(mockUseSnapshotStore).toHaveBeenCalledTimes(1);
      expect(mockUseKeyboardStore).toHaveBeenCalledTimes(1);
      expect(mockUseUserStore).toHaveBeenCalledTimes(1);
      expect(mockUsePageVersionStore).toHaveBeenCalledTimes(1);
    });

    it('调用不应抛出错误', () => {
      expect(() => setupDesignStore()).not.toThrow();
    });

    it('应调用全部 7 个设计器 store', () => {
      setupDesignStore();

      expect(mockUseFabricStore).toHaveBeenCalledTimes(1);
      expect(mockUseMainStore).toHaveBeenCalledTimes(1);
      expect(mockUseTemplatesStore).toHaveBeenCalledTimes(1);
      expect(mockUseSnapshotStore).toHaveBeenCalledTimes(1);
      expect(mockUseKeyboardStore).toHaveBeenCalledTimes(1);
      expect(mockUseUserStore).toHaveBeenCalledTimes(1);
      expect(mockUsePageVersionStore).toHaveBeenCalledTimes(1);
    });
  });

  describe('setupImStore', () => {
    it('应调用 useImStore', () => {
      setupImStore();

      expect(mockUseImStore).toHaveBeenCalled();
    });

    it('应只调用一次 useImStore', () => {
      setupImStore();

      expect(mockUseImStore).toHaveBeenCalledTimes(1);
    });

    it('调用不应抛出错误', () => {
      expect(() => setupImStore()).not.toThrow();
    });
  });

  describe('集成场景', () => {
    it('完整初始化流程应依次调用所有子模块 store', () => {
      const mockUse = vi.fn();
      setupStore({ use: mockUse } as any);
      setupDesignStore();
      setupImStore();

      // setupStore 注册 pinia
      expect(mockUse).toHaveBeenCalledTimes(1);
      // setupDesignStore 调用 7 个设计器 store
      expect(mockUseFabricStore).toHaveBeenCalledTimes(1);
      expect(mockUseMainStore).toHaveBeenCalledTimes(1);
      expect(mockUseTemplatesStore).toHaveBeenCalledTimes(1);
      expect(mockUseSnapshotStore).toHaveBeenCalledTimes(1);
      expect(mockUseKeyboardStore).toHaveBeenCalledTimes(1);
      expect(mockUseUserStore).toHaveBeenCalledTimes(1);
      expect(mockUsePageVersionStore).toHaveBeenCalledTimes(1);
      // setupImStore 调用 IM store
      expect(mockUseImStore).toHaveBeenCalledTimes(1);
    });

    it('多次调用各 setup 函数应正常', () => {
      const mockUse = vi.fn();
      setupStore({ use: mockUse } as any);

      setupDesignStore();
      setupImStore();
      setupDesignStore();
      setupImStore();

      expect(mockUseFabricStore).toHaveBeenCalled();
      expect(mockUseImStore).toHaveBeenCalled();
    });
  });
});
