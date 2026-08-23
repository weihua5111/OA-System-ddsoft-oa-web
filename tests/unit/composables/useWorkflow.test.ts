/**
 * useWorkflow 单元测试
 * 测试工作流相关 API 封装功能
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useWorkflow } from '@/composables/useWorkflow';

vi.mock('@/service/api/workflow', () => ({
  fetchDefinitionList: vi.fn(),
  fetchDefinitionDetail: vi.fn(),
  fetchStartProcess: vi.fn(),
  fetchProcessInstance: vi.fn(),
  fetchCancelProcess: vi.fn(),
  fetchUrgeProcess: vi.fn(),
}));

import {
  fetchDefinitionList,
  fetchDefinitionDetail,
  fetchStartProcess,
  fetchProcessInstance,
  fetchCancelProcess,
  fetchUrgeProcess,
} from '@/service/api/workflow';

describe('useWorkflow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('初始化状态', () => {
    it('应该有初始空状态', () => {
      const workflow = useWorkflow();

      expect(workflow.definitions.value).toEqual([]);
      expect(workflow.currentDefinition.value).toBeNull();
      expect(workflow.loading.value).toBe(false);
      expect(workflow.error.value).toBeNull();
    });

    it('应该有正确的方法', () => {
      const workflow = useWorkflow();

      expect(typeof workflow.loadDefinitions).toBe('function');
      expect(typeof workflow.loadDefinition).toBe('function');
      expect(typeof workflow.startProcess).toBe('function');
      expect(typeof workflow.getProcessInstance).toBe('function');
      expect(typeof workflow.cancelProcess).toBe('function');
      expect(typeof workflow.urgeProcess).toBe('function');
      expect(typeof workflow.reset).toBe('function');
    });
  });

  describe('loadDefinitions - 加载流程定义列表', () => {
    it('应该正确加载流程定义列表', async () => {
      const mockDefinitions = [{ id: '1', name: '流程A' }];
      (fetchDefinitionList as any).mockResolvedValue({
        data: { list: mockDefinitions }
      });

      const workflow = useWorkflow();
      const result = await workflow.loadDefinitions();

      expect(fetchDefinitionList).toHaveBeenCalled();
      expect(workflow.definitions.value).toEqual(mockDefinitions);
      expect(result).toEqual(mockDefinitions);
    });

    it('无数据时应该返回空数组', async () => {
      (fetchDefinitionList as any).mockResolvedValue({ data: null });

      const workflow = useWorkflow();
      const result = await workflow.loadDefinitions();

      expect(workflow.definitions.value).toEqual([]);
    });

    it('加载失败时应该设置错误信息', async () => {
      const error = new Error('网络错误');
      (fetchDefinitionList as any).mockRejectedValue(error);

      const workflow = useWorkflow();
      await expect(workflow.loadDefinitions()).rejects.toThrow();
      expect(workflow.error.value).toBe('加载流程定义列表失败');
    });

    it('加载中应该设置 loading 为 true', async () => {
      let resolveFn: () => void;
      (fetchDefinitionList as any).mockImplementation(
        () => new Promise(r => resolveFn = r)
      );

      const workflow = useWorkflow();
      const promise = workflow.loadDefinitions();

      expect(workflow.loading.value).toBe(true);

      resolveFn!();
      await promise;
      expect(workflow.loading.value).toBe(false);
    });

    it('应该支持传入查询参数', async () => {
      (fetchDefinitionList as any).mockResolvedValue({ data: { list: [] } });

      const workflow = useWorkflow();
      await workflow.loadDefinitions({ categoryId: 'cat1', keyword: 'test' });

      expect(fetchDefinitionList).toHaveBeenCalledWith({ categoryId: 'cat1', keyword: 'test' });
    });
  });

  describe('loadDefinition - 加载流程定义详情', () => {
    it('应该正确加载流程定义详情', async () => {
      const mockDetail = { id: 'def1', name: '流程详情' };
      (fetchDefinitionDetail as any).mockResolvedValue({ data: mockDetail });

      const workflow = useWorkflow();
      const result = await workflow.loadDefinition('def1');

      expect(fetchDefinitionDetail).toHaveBeenCalledWith('def1');
      expect(workflow.currentDefinition.value).toEqual(mockDetail);
      expect(result).toEqual(mockDetail);
    });

    it('加载失败时应该设置错误信息', async () => {
      (fetchDefinitionDetail as any).mockRejectedValue(new Error('加载失败'));

      const workflow = useWorkflow();
      await expect(workflow.loadDefinition('def1')).rejects.toThrow();
      expect(workflow.error.value).toBe('加载流程定义详情失败');
    });
  });

  describe('startProcess - 启动流程', () => {
    it('应该正确启动流程', async () => {
      const dto = { definitionId: 'def1' };
      (fetchStartProcess as any).mockResolvedValue({ data: { instanceId: 'inst1' } });

      const workflow = useWorkflow();
      const result = await workflow.startProcess(dto);

      expect(fetchStartProcess).toHaveBeenCalledWith(dto);
      expect(result).toEqual({ instanceId: 'inst1' });
    });

    it('启动失败时应该设置错误信息', async () => {
      (fetchStartProcess as any).mockRejectedValue(new Error('启动失败'));

      const workflow = useWorkflow();
      await expect(workflow.startProcess({})).rejects.toThrow();
      expect(workflow.error.value).toBe('启动流程失败');
    });
  });

  describe('getProcessInstance - 获取流程实例', () => {
    it('应该正确获取流程实例', async () => {
      const mockInstance = { id: 'inst1', status: 'RUNNING' };
      (fetchProcessInstance as any).mockResolvedValue({ data: mockInstance });

      const workflow = useWorkflow();
      const result = await workflow.getProcessInstance('inst1');

      expect(fetchProcessInstance).toHaveBeenCalledWith('inst1');
      expect(result).toEqual(mockInstance);
    });

    it('获取失败时应该设置错误信息', async () => {
      (fetchProcessInstance as any).mockRejectedValue(new Error('获取失败'));

      const workflow = useWorkflow();
      await expect(workflow.getProcessInstance('inst1')).rejects.toThrow();
      expect(workflow.error.value).toBe('获取流程实例失败');
    });
  });

  describe('cancelProcess - 撤销流程', () => {
    it('应该正确撤销流程', async () => {
      (fetchCancelProcess as any).mockResolvedValue({});

      const workflow = useWorkflow();
      const result = await workflow.cancelProcess('inst1', '不想继续了');

      expect(fetchCancelProcess).toHaveBeenCalledWith({ instanceId: 'inst1', reason: '不想继续了' });
      expect(result).toBe(true);
    });

    it('撤销失败时应该设置错误信息', async () => {
      (fetchCancelProcess as any).mockRejectedValue(new Error('撤销失败'));

      const workflow = useWorkflow();
      await expect(workflow.cancelProcess('inst1')).rejects.toThrow();
      expect(workflow.error.value).toBe('撤销流程失败');
    });
  });

  describe('urgeProcess - 催办流程', () => {
    it('应该正确催办流程', async () => {
      (fetchUrgeProcess as any).mockResolvedValue({});

      const workflow = useWorkflow();
      const result = await workflow.urgeProcess('inst1');

      expect(fetchUrgeProcess).toHaveBeenCalledWith({ instanceId: 'inst1' });
      expect(result).toBe(true);
    });

    it('催办失败时应该设置错误信息', async () => {
      (fetchUrgeProcess as any).mockRejectedValue(new Error('催办失败'));

      const workflow = useWorkflow();
      await expect(workflow.urgeProcess('inst1')).rejects.toThrow();
      expect(workflow.error.value).toBe('催办流程失败');
    });
  });

  describe('reset - 重置状态', () => {
    it('应该重置所有状态', () => {
      const workflow = useWorkflow();

      workflow.definitions.value = [{ id: '1' }] as any;
      workflow.currentDefinition.value = { id: '1' } as any;
      workflow.loading.value = true;
      workflow.error.value = 'some error';

      workflow.reset();

      expect(workflow.definitions.value).toEqual([]);
      expect(workflow.currentDefinition.value).toBeNull();
      expect(workflow.loading.value).toBe(false);
      expect(workflow.error.value).toBeNull();
    });
  });
});
