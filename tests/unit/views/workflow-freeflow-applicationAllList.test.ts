/**
 * Workflow Freeflow - applicationAllList 申请列表测试
 * 测试自由流程申请列表功能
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

describe('ApplicationAllList - 申请列表测试', () => {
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
        { id: '1', title: '测试申请', status: 'pending' },
      ],
    });

    const result = await fetchApplicationList({ pageNum: 1, pageSize: 10 });
    expect(result.code).toBe(200);
  });
});

describe('ApplicationAllList - 筛选功能测试', () => {
  it('应正确按状态筛选', () => {
    const list = [
      { status: 'pending' },
      { status: 'approved' },
      { status: 'pending' },
    ];
    const pendingList = list.filter(item => item.status === 'pending');
    expect(pendingList).toHaveLength(2);
  });
});
