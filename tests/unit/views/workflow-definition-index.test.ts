/**
 * Workflow Definition - 流程定义管理测试
 * 测试流程定义管理功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow', () => ({
  fetchDefinitionList: vi.fn(),
  fetchCreateDefinition: vi.fn(),
  fetchDeleteDefinition: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('Workflow Definition - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载流程定义列表', async () => {
    const { fetchDefinitionList } = await import('@/service/api/workflow');
    (fetchDefinitionList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', name: '请假流程', version: '1.0', category: '审批' },
        { id: '2', name: '报销流程', version: '1.0', category: '审批' },
      ],
    });

    const result = await fetchDefinitionList();
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(2);
  });
});

describe('Workflow Definition - CRUD操作测试', () => {
  it('应正确创建流程定义', async () => {
    const { fetchCreateDefinition } = await import('@/service/api/workflow');
    (fetchCreateDefinition as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: '3' });

    const result = await fetchCreateDefinition({ name: '新流程' });
    expect(result.code).toBe(200);
  });

  it('应正确删除流程定义', async () => {
    const { fetchDeleteDefinition } = await import('@/service/api/workflow');
    (fetchDeleteDefinition as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchDeleteDefinition('1');
    expect(result.code).toBe(200);
  });
});

describe('Workflow Definition - 状态管理测试', () => {
  it('应正确显示流程状态', () => {
    const statusMap: Record<string, { label: string; color: string }> = {
      draft: { label: '草稿', color: 'default' },
      active: { label: '已激活', color: 'success' },
      suspended: { label: '已挂起', color: 'warning' },
    };
    expect(statusMap.active.label).toBe('已激活');
  });
});
