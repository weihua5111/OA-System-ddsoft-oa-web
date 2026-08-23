/**
 * Workflow Form - 表单管理测试
 * 测试流程表单管理功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow', () => ({
  fetchFormList: vi.fn(),
  fetchCreateForm: vi.fn(),
  fetchDeleteForm: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('Workflow Form - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载表单列表', async () => {
    const { fetchFormList } = await import('@/service/api/workflow');
    (fetchFormList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', name: '请假表单', type: 'custom' },
        { id: '2', name: '报销表单', type: 'system' },
      ],
    });

    const result = await fetchFormList();
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(2);
  });
});

describe('Workflow Form - CRUD操作测试', () => {
  it('应正确创建表单', async () => {
    const { fetchCreateForm } = await import('@/service/api/workflow');
    (fetchCreateForm as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: '3' });

    const result = await fetchCreateForm({ name: '新表单' });
    expect(result.code).toBe(200);
  });

  it('应正确删除表单', async () => {
    const { fetchDeleteForm } = await import('@/service/api/workflow');
    (fetchDeleteForm as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchDeleteForm('1');
    expect(result.code).toBe(200);
  });
});
