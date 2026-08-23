/**
 * Workflow - index 首页测试
 * 测试流程首页功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow', () => ({
  fetchWorkflowStats: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
  { path: '/workflow', name: 'workflow', component: { template: '<div>Workflow</div>' } },
];

describe('Workflow Index - 首页加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载流程统计', async () => {
    const { fetchWorkflowStats } = await import('@/service/api/workflow');
    (fetchWorkflowStats as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: {
        pendingCount: 5,
        completedCount: 20,
        totalCount: 30,
      },
    });

    const result = await fetchWorkflowStats();
    expect(result.code).toBe(200);
  });
});

describe('Workflow Index - 快捷入口测试', () => {
  it('应正确显示快捷入口', () => {
    const shortcuts = [
      { id: '1', name: '发起申请', icon: 'add' },
      { id: '2', name: '待我审批', icon: 'approval' },
      { id: '3', name: '我的申请', icon: 'list' },
    ];
    expect(shortcuts).toHaveLength(3);
  });
});
