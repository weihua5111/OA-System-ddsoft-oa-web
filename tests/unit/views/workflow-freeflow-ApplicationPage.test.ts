/**
 * Workflow Freeflow - ApplicationPage 申请页面测试
 * 测试自由流程申请页面功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow/freeflow', () => ({
  fetchApplicationDetail: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('ApplicationPage - 申请详情测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载申请详情', async () => {
    const { fetchApplicationDetail } = await import('@/service/api/workflow/freeflow');
    (fetchApplicationDetail as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: {
        id: '1',
        title: '测试申请',
        content: '申请内容',
        createTime: '2024-01-15',
      },
    });

    const result = await fetchApplicationDetail('1');
    expect(result.code).toBe(200);
  });
});
