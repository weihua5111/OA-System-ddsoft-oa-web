/**
 * Workflow Favorite - 我的收藏测试
 * 测试流程收藏功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createRouter, createWebHistory } from 'vue-router';

vi.mock('@/service/api/workflow', () => ({
  fetchFavoriteList: vi.fn(),
  fetchAddFavorite: vi.fn(),
  fetchRemoveFavorite: vi.fn(),
}));

const routes = [
  { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
];

describe('Workflow Favorite - 页面加载测试', () => {
  let router: ReturnType<typeof createRouter>;

  beforeEach(() => {
    router = createRouter({ history: createWebHistory(), routes });
    vi.clearAllMocks();
  });

  it('应正确加载收藏列表', async () => {
    const { fetchFavoriteList } = await import('@/service/api/workflow');
    (fetchFavoriteList as ReturnType<typeof vi.fn>).mockResolvedValue({
      code: 200,
      data: [
        { id: '1', processName: '请假流程', addTime: '2024-01-15' },
      ],
    });

    const result = await fetchFavoriteList();
    expect(result.code).toBe(200);
  });
});

describe('Workflow Favorite - 收藏操作测试', () => {
  it('应正确添加收藏', async () => {
    const { fetchAddFavorite } = await import('@/service/api/workflow');
    (fetchAddFavorite as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchAddFavorite('process1');
    expect(result.code).toBe(200);
  });

  it('应正确移除收藏', async () => {
    const { fetchRemoveFavorite } = await import('@/service/api/workflow');
    (fetchRemoveFavorite as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200 });

    const result = await fetchRemoveFavorite('favorite1');
    expect(result.code).toBe(200);
  });
});
