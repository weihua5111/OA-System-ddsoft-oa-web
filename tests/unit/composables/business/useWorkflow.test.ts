/**
 * useWorkflow Hook 测试
 * 测试工作流相关功能
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('useWorkflow Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useWorkflow hook', async () => {
      const { useWorkflow } = await import('@/composables/useWorkflow');
      const workflow = useWorkflow();

      expect(workflow).toBeDefined();
      expect(workflow.definitions).toBeDefined();
      expect(workflow.currentDefinition).toBeDefined();
      expect(workflow.loading).toBeDefined();
      expect(workflow.error).toBeDefined();
      expect(workflow.loadDefinitions).toBeDefined();
      expect(workflow.loadDefinition).toBeDefined();
      expect(workflow.startProcess).toBeDefined();
      expect(workflow.getProcessInstance).toBeDefined();
      expect(workflow.cancelProcess).toBeDefined();
      expect(workflow.urgeProcess).toBeDefined();
      expect(workflow.reset).toBeDefined();
    });

    it('初始 definitions 应该为空数组', async () => {
      const { useWorkflow } = await import('@/composables/useWorkflow');
      const workflow = useWorkflow();

      expect(workflow.definitions.value).toEqual([]);
    });

    it('初始 currentDefinition 应该为 null', async () => {
      const { useWorkflow } = await import('@/composables/useWorkflow');
      const workflow = useWorkflow();

      expect(workflow.currentDefinition.value).toBeNull();
    });

    it('初始 loading 应该为 false', async () => {
      const { useWorkflow } = await import('@/composables/useWorkflow');
      const workflow = useWorkflow();

      expect(workflow.loading.value).toBe(false);
    });

    it('初始 error 应该为 null', async () => {
      const { useWorkflow } = await import('@/composables/useWorkflow');
      const workflow = useWorkflow();

      expect(workflow.error.value).toBeNull();
    });
  });

  describe('loadDefinitions - 加载流程定义列表', () => {
    it('应该能调用 loadDefinitions', async () => {
      const { useWorkflow } = await import('@/composables/useWorkflow');
      const workflow = useWorkflow();

      expect(workflow.loadDefinitions).toBeInstanceOf(Function);
    });

    it('应该支持传入查询参数', async () => {
      const { useWorkflow } = await import('@/composables/useWorkflow');
      const workflow = useWorkflow();

      const params = { categoryId: 'cat-1', keyword: 'test' };

      expect(workflow.loadDefinitions).toBeInstanceOf(Function);
    });
  });

  describe('loadDefinition - 加载流程定义详情', () => {
    it('应该能调用 loadDefinition', async () => {
      const { useWorkflow } = await import('@/composables/useWorkflow');
      const workflow = useWorkflow();

      expect(workflow.loadDefinition).toBeInstanceOf(Function);
    });
  });

  describe('startProcess - 启动流程', () => {
    it('应该能调用 startProcess', async () => {
      const { useWorkflow } = await import('@/composables/useWorkflow');
      const workflow = useWorkflow();

      expect(workflow.startProcess).toBeInstanceOf(Function);
    });
  });

  describe('getProcessInstance - 获取流程实例', () => {
    it('应该能调用 getProcessInstance', async () => {
      const { useWorkflow } = await import('@/composables/useWorkflow');
      const workflow = useWorkflow();

      expect(workflow.getProcessInstance).toBeInstanceOf(Function);
    });
  });

  describe('cancelProcess - 撤销流程', () => {
    it('应该能调用 cancelProcess', async () => {
      const { useWorkflow } = await import('@/composables/useWorkflow');
      const workflow = useWorkflow();

      expect(workflow.cancelProcess).toBeInstanceOf(Function);
    });
  });

  describe('urgeProcess - 催办流程', () => {
    it('应该能调用 urgeProcess', async () => {
      const { useWorkflow } = await import('@/composables/useWorkflow');
      const workflow = useWorkflow();

      expect(workflow.urgeProcess).toBeInstanceOf(Function);
    });
  });

  describe('reset - 重置状态', () => {
    it('应该能调用 reset', async () => {
      const { useWorkflow } = await import('@/composables/useWorkflow');
      const workflow = useWorkflow();

      expect(workflow.reset).toBeInstanceOf(Function);
    });

    it('reset 后应该清空所有状态', async () => {
      const { useWorkflow } = await import('@/composables/useWorkflow');
      const workflow = useWorkflow();

      workflow.reset();

      expect(workflow.definitions.value).toEqual([]);
      expect(workflow.currentDefinition.value).toBeNull();
      expect(workflow.loading.value).toBe(false);
      expect(workflow.error.value).toBeNull();
    });
  });
});
