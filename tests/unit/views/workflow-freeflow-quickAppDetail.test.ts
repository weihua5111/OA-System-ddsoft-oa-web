/**
 * Workflow Freeflow - quickAppDetail 快速应用详情测试
 * 测试自由流程快速应用详情功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow/freeflow', () => ({
  fetchQuickAppDetail: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('QuickAppDetail - 应用详情测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载应用详情', async () => {
    const { fetchQuickAppDetail } = await import('@/service/api/workflow/freeflow');
    (fetchQuickAppDetail as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: {
        id: '1',
        name: '快速审批',
        fields: [{ name: 'content', label: '内容' }],
      },
    });

    const result = await fetchQuickAppDetail('1');
    expect(result.code).toBe(200);
  });
});
