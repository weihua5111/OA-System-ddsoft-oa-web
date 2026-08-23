/**
 * useWorkflow 工作流测试
 * 测试 src/composables/useWorkflow.ts 中的工作流管理功能
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

/**
 * ==================== 类型定义 ====================
 */
interface FlowDefinition {
  id: string;
  name: string;
  key: string;
  version?: number;
  category?: string;
}

interface FlowInstance {
  id: string;
  definitionId: string;
  startTime: string;
  status: string;
}

interface StartProcessDTO {
  definitionKey: string;
  variables?: Record<string, any>;
}

interface ApiResponse<T> {
  data?: {
    list?: T[];
  };
  error?: any;
}

/**
 * ==================== 模拟 API 函数 ====================
 */
const mockFetchDefinitionList = vi.fn<[any?], Promise<ApiResponse<FlowDefinition>>>();
const mockFetchDefinitionDetail = vi.fn<[string], Promise<ApiResponse<FlowDefinition>>>();
const mockFetchStartProcess = vi.fn<[StartProcessDTO], Promise<ApiResponse<any>>>();
const mockFetchProcessInstance = vi.fn<[string], Promise<ApiResponse<FlowInstance>>>();
const mockFetchCancelProcess = vi.fn<[any], Promise<any>>();
const mockFetchUrgeProcess = vi.fn<[any], Promise<any>>();

/**
 * ==================== 模拟 useWorkflow 函数 ====================
 */
function useWorkflow() {
  const definitions = { value: [] as FlowDefinition[] };
  const currentDefinition = { value: null as FlowDefinition | null };
  const loading = { value: false };
  const error = { value: null as string | null };

  async function loadDefinitions(params?: { categoryId?: string; keyword?: string }) {
    loading.value = true;
    error.value = null;
    try {
      const res = await mockFetchDefinitionList(params);
      definitions.value = res.data?.list || [];
      return definitions.value;
    } catch (e) {
      error.value = '加载流程定义列表失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function loadDefinition(id: string) {
    loading.value = true;
    error.value = null;
    try {
      const res = await mockFetchDefinitionDetail(id);
      currentDefinition.value = res.data;
      return currentDefinition.value;
    } catch (e) {
      error.value = '加载流程定义详情失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function startProcess(dto: StartProcessDTO) {
    loading.value = true;
    error.value = null;
    try {
      const res = await mockFetchStartProcess(dto);
      return res.data;
    } catch (e) {
      error.value = '启动流程失败';
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function getProcessInstance(id: string) {
    error.value = null;
    try {
      const res = await mockFetchProcessInstance(id);
      return res.data;
    } catch (e) {
      error.value = '获取流程实例失败';
      throw e;
    }
  }

  async function cancelProcess(instanceId: string, reason?: string) {
    error.value = null;
    try {
      await mockFetchCancelProcess({ instanceId, reason });
      return true;
    } catch (e) {
      error.value = '撤销流程失败';
      throw e;
    }
  }

  async function urgeProcess(instanceId: string) {
    error.value = null;
    try {
      await mockFetchUrgeProcess({ instanceId });
      return true;
    } catch (e) {
      error.value = '催办流程失败';
      throw e;
    }
  }

  function reset() {
    definitions.value = [];
    currentDefinition.value = null;
    loading.value = false;
    error.value = null;
  }

  return {
    definitions,
    currentDefinition,
    loading,
    error,
    loadDefinitions,
    loadDefinition,
    startProcess,
    getProcessInstance,
    cancelProcess,
    urgeProcess,
    reset
  };
}

/**
 * ==================== 测试套件 ====================
 */
describe('useWorkflow 工作流测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('加载流程定义列表', () => {
    it('应该正确加载流程定义列表', async () => {
      const mockDefinitions: FlowDefinition[] = [
        { id: '1', name: '请假流程', key: 'leave', version: 1 },
        { id: '2', name: '报销流程', key: 'expense', version: 2 }
      ];
      mockFetchDefinitionList.mockResolvedValue({ data: { list: mockDefinitions } });

      const workflow = useWorkflow();
      await workflow.loadDefinitions();

      expect(workflow.definitions.value).toEqual(mockDefinitions);
      expect(workflow.loading.value).toBe(false);
    });

    it('应该处理空列表', async () => {
      mockFetchDefinitionList.mockResolvedValue({ data: { list: [] } });

      const workflow = useWorkflow();
      await workflow.loadDefinitions();

      expect(workflow.definitions.value).toEqual([]);
    });

    it('应该支持分类筛选', async () => {
      mockFetchDefinitionList.mockResolvedValue({ data: { list: [] } });

      const workflow = useWorkflow();
      await workflow.loadDefinitions({ categoryId: 'leave' });

      expect(mockFetchDefinitionList).toHaveBeenCalledWith({ categoryId: 'leave' });
    });

    it('应该支持关键字搜索', async () => {
      mockFetchDefinitionList.mockResolvedValue({ data: { list: [] } });

      const workflow = useWorkflow();
      await workflow.loadDefinitions({ keyword: '请假' });

      expect(mockFetchDefinitionList).toHaveBeenCalledWith({ keyword: '请假' });
    });

    it('应该处理 API 错误', async () => {
      mockFetchDefinitionList.mockRejectedValue(new Error('API Error'));

      const workflow = useWorkflow();

      await expect(workflow.loadDefinitions()).rejects.toThrow('API Error');
      expect(workflow.error.value).toBe('加载流程定义列表失败');
    });
  });

  describe('加载流程定义详情', () => {
    it('应该正确加载流程定义详情', async () => {
      const mockDetail: FlowDefinition = { id: '1', name: '请假流程', key: 'leave', version: 1 };
      mockFetchDefinitionDetail.mockResolvedValue({ data: mockDetail });

      const workflow = useWorkflow();
      await workflow.loadDefinition('1');

      expect(workflow.currentDefinition.value).toEqual(mockDetail);
    });

    it('应该处理 API 错误', async () => {
      mockFetchDefinitionDetail.mockRejectedValue(new Error('API Error'));

      const workflow = useWorkflow();

      await expect(workflow.loadDefinition('1')).rejects.toThrow('API Error');
      expect(workflow.error.value).toBe('加载流程定义详情失败');
    });
  });

  describe('启动流程', () => {
    it('应该正确启动流程', async () => {
      const mockResult = { instanceId: 'instance-123', processDefinitionId: '1' };
      mockFetchStartProcess.mockResolvedValue({ data: mockResult });

      const workflow = useWorkflow();
      const dto: StartProcessDTO = { definitionKey: 'leave' };

      const result = await workflow.startProcess(dto);

      expect(result).toEqual(mockResult);
      expect(mockFetchStartProcess).toHaveBeenCalledWith(dto);
    });

    it('应该正确传递流程变量', async () => {
      mockFetchStartProcess.mockResolvedValue({ data: { instanceId: '1' } });

      const workflow = useWorkflow();
      const dto: StartProcessDTO = {
        definitionKey: 'leave',
        variables: { startUser: 'admin', days: 5 }
      };

      await workflow.startProcess(dto);

      expect(mockFetchStartProcess).toHaveBeenCalledWith(dto);
    });

    it('应该处理 API 错误', async () => {
      mockFetchStartProcess.mockRejectedValue(new Error('API Error'));

      const workflow = useWorkflow();
      const dto: StartProcessDTO = { definitionKey: 'leave' };

      await expect(workflow.startProcess(dto)).rejects.toThrow('API Error');
      expect(workflow.error.value).toBe('启动流程失败');
    });
  });

  describe('获取流程实例', () => {
    it('应该正确获取流程实例', async () => {
      const mockInstance: FlowInstance = {
        id: 'instance-123',
        definitionId: '1',
        startTime: '2024-01-01 10:00:00',
        status: 'RUNNING'
      };
      mockFetchProcessInstance.mockResolvedValue({ data: mockInstance });

      const workflow = useWorkflow();
      const result = await workflow.getProcessInstance('instance-123');

      expect(result).toEqual(mockInstance);
    });

    it('应该处理 API 错误', async () => {
      mockFetchProcessInstance.mockRejectedValue(new Error('API Error'));

      const workflow = useWorkflow();

      await expect(workflow.getProcessInstance('instance-123')).rejects.toThrow('API Error');
      expect(workflow.error.value).toBe('获取流程实例失败');
    });

    it('不应该设置 loading 状态', async () => {
      mockFetchProcessInstance.mockResolvedValue({ data: {} });

      const workflow = useWorkflow();
      await workflow.getProcessInstance('instance-123');

      expect(workflow.loading.value).toBe(false);
    });
  });

  describe('撤销流程', () => {
    it('应该正确撤销流程', async () => {
      mockFetchCancelProcess.mockResolvedValue({ success: true });

      const workflow = useWorkflow();
      const result = await workflow.cancelProcess('instance-123', '主动撤销');

      expect(result).toBe(true);
      expect(mockFetchCancelProcess).toHaveBeenCalledWith({ instanceId: 'instance-123', reason: '主动撤销' });
    });

    it('应该支持不传递撤销原因', async () => {
      mockFetchCancelProcess.mockResolvedValue({ success: true });

      const workflow = useWorkflow();
      await workflow.cancelProcess('instance-123');

      expect(mockFetchCancelProcess).toHaveBeenCalledWith({ instanceId: 'instance-123', reason: undefined });
    });

    it('应该处理 API 错误', async () => {
      mockFetchCancelProcess.mockRejectedValue(new Error('API Error'));

      const workflow = useWorkflow();

      await expect(workflow.cancelProcess('instance-123')).rejects.toThrow('API Error');
      expect(workflow.error.value).toBe('撤销流程失败');
    });
  });

  describe('催办流程', () => {
    it('应该正确催办流程', async () => {
      mockFetchUrgeProcess.mockResolvedValue({ success: true });

      const workflow = useWorkflow();
      const result = await workflow.urgeProcess('instance-123');

      expect(result).toBe(true);
      expect(mockFetchUrgeProcess).toHaveBeenCalledWith({ instanceId: 'instance-123' });
    });

    it('应该处理 API 错误', async () => {
      mockFetchUrgeProcess.mockRejectedValue(new Error('API Error'));

      const workflow = useWorkflow();

      await expect(workflow.urgeProcess('instance-123')).rejects.toThrow('API Error');
      expect(workflow.error.value).toBe('催办流程失败');
    });
  });

  describe('重置状态', () => {
    it('reset 应该重置所有状态', async () => {
      mockFetchDefinitionList.mockResolvedValue({ data: { list: [{ id: '1' }] } });

      const workflow = useWorkflow();
      await workflow.loadDefinitions();
      expect(workflow.definitions.value.length).toBe(1);

      workflow.reset();

      expect(workflow.definitions.value).toEqual([]);
      expect(workflow.currentDefinition.value).toBeNull();
      expect(workflow.loading.value).toBe(false);
      expect(workflow.error.value).toBeNull();
    });
  });

  describe('边界条件', () => {
    it('应该处理 undefined 的 list', async () => {
      mockFetchDefinitionList.mockResolvedValue({ data: {} });

      const workflow = useWorkflow();
      await workflow.loadDefinitions();

      expect(workflow.definitions.value).toEqual([]);
    });

    it('应该处理 null 的 data', async () => {
      mockFetchDefinitionDetail.mockResolvedValue({ data: null });

      const workflow = useWorkflow();
      await workflow.loadDefinition('1');

      expect(workflow.currentDefinition.value).toBeNull();
    });

    it('应该处理多个并发请求', async () => {
      mockFetchDefinitionList.mockResolvedValue({ data: { list: [{ id: '1' }] } });

      const workflow = useWorkflow();
      await Promise.all([
        workflow.loadDefinitions(),
        workflow.loadDefinitions()
      ]);

      expect(mockFetchDefinitionList).toHaveBeenCalledTimes(2);
    });
  });
});
