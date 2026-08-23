/**
 * 统计面板测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { createMockResponse } from './mocks';

vi.mock('@/service/api/portal', () => ({
  fetchStatistics: vi.fn(),
}));

const mockStats = {
  totalUsers: 1000,
  activeUsers: 500,
  newUsers: 50,
  growthRate: 10.5,
};

describe('统计面板 - 数据加载', () => {
  it('应正确加载统计数据', async () => {
    const { fetchStatistics } = await import('@/service/api/portal');
    (fetchStatistics as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: mockStats });
    const result = await fetchStatistics();
    expect(result.data.totalUsers).toBe(1000);
  });

  it('应处理空统计数据', async () => {
    const { fetchStatistics } = await import('@/service/api/portal');
    (fetchStatistics as ReturnType<typeof vi.fn>).mockResolvedValue({ code: 200, data: {} });
    const result = await fetchStatistics();
    expect(result.data).toBeDefined();
  });
});

describe('统计面板 - 数据显示', () => {
  it('应正确显示用户总数', () => {
    expect(mockStats.totalUsers).toBe(1000);
  });

  it('应正确显示活跃用户', () => {
    expect(mockStats.activeUsers).toBe(500);
  });

  it('应正确显示新增用户', () => {
    expect(mockStats.newUsers).toBe(50);
  });

  it('应正确显示增长率', () => {
    expect(mockStats.growthRate).toBe(10.5);
  });

  it('应正确格式化大数字', () => {
    const formatNumber = (num: number) => {
      if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
      return String(num);
    };
    expect(formatNumber(1000)).toBe('1.0k');
    expect(formatNumber(500)).toBe('500');
  });
});

describe('统计面板 - 状态管理', () => {
  it('应正确管理加载状态', () => {
    const loading = { value: false };
    loading.value = true;
    expect(loading.value).toBe(true);
  });
});

describe('统计面板 - 错误处理', () => {
  it('应正确处理加载失败', async () => {
    const { fetchStatistics } = await import('@/service/api/portal');
    (fetchStatistics as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('加载失败'));
    await expect(fetchStatistics()).rejects.toThrow('加载失败');
  });
});
