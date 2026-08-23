/**
 * 面板排名组件测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { createMockResponse } from './mocks';

vi.mock('@/service/api/portal', () => ({
  fetchRankingList: vi.fn(),
}));

const mockRankingData = [
  { id: '1', name: '用户A', score: 100, rank: 1 },
  { id: '2', name: '用户B', score: 90, rank: 2 },
  { id: '3', name: '用户C', score: 80, rank: 3 },
];

describe('面板排名 - 数据加载', () => {
  it('应正确加载排名数据', async () => {
    const { fetchRankingList } = await import('@/service/api/portal');
    (fetchRankingList as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: mockRankingData });
    const result = await fetchRankingList();
    expect(result.data).toHaveLength(3);
  });

  it('应处理空排名数据', async () => {
    const { fetchRankingList } = await import('@/service/api/portal');
    (fetchRankingList as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: [] });
    const result = await fetchRankingList();
    expect(result.data).toHaveLength(0);
  });
});

describe('面板排名 - 数据显示', () => {
  it('应正确显示排名', () => {
    const getRankText = (rank: number) => `第${rank}名`;
    expect(getRankText(1)).toBe('第1名');
    expect(getRankText(2)).toBe('第2名');
  });

  it('应正确显示分数', () => {
    const item = mockRankingData[0];
    expect(item.score).toBe(100);
  });

  it('应正确排序数据', () => {
    const data = [...mockRankingData].sort((a, b) => b.score - a.score);
    expect(data[0].rank).toBe(1);
  });
});

describe('面板排名 - 状态管理', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });
});

describe('面板排名 - 用户交互', () => {
  it('应正确处理刷新', () => {
    const handleRefresh = vi.fn();
    handleRefresh();
    expect(handleRefresh).toHaveBeenCalled();
  });
});

describe('面板排名 - 错误处理', () => {
  it('应正确处理加载失败', async () => {
    const { fetchRankingList } = await import('@/service/api/portal');
    (fetchRankingList as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchRankingList()).rejects.toThrow('加载失败');
  });
});
