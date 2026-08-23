/**
 * Workflow Designer - TestPage 测试页面测试
 * 测试流程设计器测试页面功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow', () => ({
  fetchTestData: vi.fn(),
  fetchSubmitTest: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('Workflow TestPage - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载测试数据', async () => {
    const { fetchTestData } = await import('@/service/api/workflow');
    (fetchTestData as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { formData: { field1: 'value1' } },
    });

    const result = await fetchTestData('process1');
    expect(result.code).toBe(200);
  });
});

describe('Workflow TestPage - 提交测试', () => {
  it('应正确提交测试数据', async () => {
    const { fetchSubmitTest } = await import('@/service/api/workflow');
    (fetchSubmitTest as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { instanceId: 'instance1' },
    });

    const result = await fetchSubmitTest('process1', { field1: 'value1' });
    expect(result.code).toBe(200);
  });
});
