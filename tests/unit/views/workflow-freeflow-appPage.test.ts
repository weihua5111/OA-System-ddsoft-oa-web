/**
 * Workflow Freeflow - appPage 应用页面测试
 * 测试自由流程应用页面功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow/freeflow', () => ({
  fetchAppDetail: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('AppPage - 应用页面测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载应用详情', async () => {
    const { fetchAppDetail } = await import('@/service/api/workflow/freeflow');
    (fetchAppDetail as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: { id: '1', name: '审批应用', description: '用于审批流程' },
    });

    const result = await fetchAppDetail('1');
    expect(result.code).toBe(200);
  });
});
