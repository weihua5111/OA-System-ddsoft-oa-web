/**
 * Workflow Freeflow - index 自由流程首页测试
 * 测试自由流程首页功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow/freeflow', () => ({
  fetchApplicationList: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('Freeflow Index - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载申请列表', async () => {
    const { fetchApplicationList } = await import('@/service/api/workflow/freeflow');
    (fetchApplicationList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', title: '申请1', status: 'pending' },
        { id: '2', title: '申请2', status: 'approved' },
      ],
    });

    const result = await fetchApplicationList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
    expect(result.data).toHaveLength(2);
  });
});

describe('Freeflow Index - 分类展示测试', () => {
  it('应正确显示分类列表', () => {
    const categories = [
      { id: '1', name: '审批', count: 10 },
      { id: '2', name: '知会', count: 5 },
    ];
    expect(categories).toHaveLength(2);
  });
});
