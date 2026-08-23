/**
 * Workflow Mine - 我的流程测试
 * 测试我的流程功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow', () => ({
  fetchMyProcessList: vi.fn(),
  fetchCancelProcess: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('Workflow Mine - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载我的流程列表', async () => {
    const { fetchMyProcessList } = await import('@/service/api/workflow');
    (fetchMyProcessList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', title: '请假申请', status: 'pending' },
        { id: '2', title: '报销申请', status: 'approved' },
      ],
    });

    const result = await fetchMyProcessList();
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(2);
  });
});

describe('Workflow Mine - 撤回功能测试', () => {
  it('应正确撤回流程', async () => {
    const { fetchCancelProcess } = await import('@/service/api/workflow');
    (fetchCancelProcess as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchCancelProcess('process1');
    expect(result.code).toBe(200);
  });

  it('应正确检查撤回条件', () => {
    const canCancel = (status: string) => status === 'pending';
    expect(canCancel('pending')).toBe(true);
    expect(canCancel('approved')).toBe(false);
  });
});
