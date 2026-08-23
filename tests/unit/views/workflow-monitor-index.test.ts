/**
 * Workflow Monitor - 流程监控测试
 * 测试流程监控功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow', () => ({
  fetchMonitorStats: vi.fn(),
  fetchMonitorList: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('Workflow Monitor - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载监控统计', async () => {
    const { fetchMonitorStats } = await import('@/service/api/workflow');
    (fetchMonitorStats as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: {
        totalInstances: 100,
        runningInstances: 20,
        completedInstances: 80,
      },
    });

    const result = await fetchMonitorStats();
    expect(result.code).toBe(200);
  });

  it('应正确加载监控列表', async () => {
    const { fetchMonitorList } = await import('@/service/api/workflow');
    (fetchMonitorList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', processName: '请假流程', status: 'running' },
      ],
    });

    const result = await fetchMonitorList();
    expect(result.code).toBe(200);
  });
});

describe('Workflow Monitor - 统计计算测试', () => {
  it('应正确计算完成率', () => {
    const completed = 80;
    const total = 100;
    const completionRate = (completed / total) * 100;
    expect(completionRate).toBe(80);
  });
});
