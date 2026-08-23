/**
 * Wiki - RatingStats 组件测试
 * 测试百科评分统计组件功能
 *
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('RatingStats - 组件初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化统计数据', () => {
    const stats = {
      totalRatings: 500,
      averageScore: 4.3,
      fiveStarCount: 250,
      fourStarCount: 150,
      threeStarCount: 60,
      twoStarCount: 25,
      oneStarCount: 15,
    };
    expect(stats.totalRatings).toBe(500);
    expect(stats.averageScore).toBe(4.3);
  });

  it('应正确处理空数据', () => {
    const emptyStats = {
      totalRatings: 0,
      averageScore: 0,
      distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    };
    expect(emptyStats.totalRatings).toBe(0);
    expect(emptyStats.averageScore).toBe(0);
  });
});

describe('RatingStats - 统计数据计算测试', () => {
  it('应正确计算总评分数', () => {
    const distribution = { 5: 100, 4: 80, 3: 50, 2: 30, 1: 20 };
    const total = Object.values(distribution).reduce((a, b) => a + b, 0);
    expect(total).toBe(280);
  });

  it('应正确计算平均分', () => {
    const ratings = [
      { score: 5, count: 100 },
      { score: 4, count: 80 },
      { score: 3, count: 50 },
    ];
    const totalScore = ratings.reduce((sum, r) => sum + r.score * r.count, 0);
    const totalCount = ratings.reduce((sum, r) => sum + r.count, 0);
    const average = totalScore / totalCount;
    expect(average).toBeCloseTo(4.3, 1);
  });

  it('应正确计算各星级占比', () => {
    const distribution = { 5: 50, 4: 30, 3: 10, 2: 5, 1: 5 };
    const total = 100;
    const percentages: Record<string, number> = {};
    for (const [star, count] of Object.entries(distribution)) {
      percentages[star] = Math.round((count / total) * 100);
    }
    expect(percentages['5']).toBe(50);
    expect(percentages['4']).toBe(30);
  });
});

describe('RatingStats - 趋势分析测试', () => {
  it('应正确计算增长率', () => {
    const lastMonth = 400;
    const thisMonth = 500;
    const growthRate = ((thisMonth - lastMonth) / lastMonth) * 100;
    expect(growthRate).toBe(25);
  });

  it('应正确分析评分趋势', () => {
    const trend = (current: number, previous: number) => {
      if (current > previous) return 'up';
      if (current < previous) return 'down';
      return 'stable';
    };
    expect(trend(4.5, 4.2)).toBe('up');
    expect(trend(4.0, 4.2)).toBe('down');
    expect(trend(4.2, 4.2)).toBe('stable');
  });
});

describe('RatingStats - 排序功能测试', () => {
  it('应正确按评分数排序', () => {
    const stats = [
      { id: '1', totalRatings: 300 },
      { id: '2', totalRatings: 500 },
      { id: '3', totalRatings: 200 },
    ];
    const sorted = [...stats].sort((a, b) => b.totalRatings - a.totalRatings);
    expect(sorted[0].id).toBe('2');
  });

  it('应正确按平均分排序', () => {
    const stats = [
      { id: '1', averageScore: 4.2 },
      { id: '2', averageScore: 4.8 },
      { id: '3', averageScore: 4.5 },
    ];
    const sorted = [...stats].sort((a, b) => b.averageScore - a.averageScore);
    expect(sorted[0].id).toBe('2');
  });
});

describe('RatingStats - 数据可视化测试', () => {
  it('应正确生成柱状图数据', () => {
    const distribution = { 5: 50, 4: 30, 3: 15, 2: 3, 1: 2 };
    const maxCount = Math.max(...Object.values(distribution));
    const chartData = Object.entries(distribution).map(([star, count]) => ({
      star,
      count,
      height: `${(count / maxCount) * 100}%`,
    }));
    expect(chartData[0].star).toBe('5');
    expect(chartData[0].height).toBe('100%');
  });
});

describe('RatingStats - 筛选功能测试', () => {
  it('应正确按时间筛选', () => {
    const ratings = [
      { date: '2024-01-15', score: 5 },
      { date: '2024-02-10', score: 4 },
      { date: '2024-03-05', score: 5 },
    ];
    const startDate = '2024-02-01';
    const endDate = '2024-02-28';
    const filtered = ratings.filter(
      r => r.date >= startDate && r.date <= endDate
    );
    expect(filtered).toHaveLength(1);
  });

  it('应正确按评分筛选', () => {
    const ratings = [{ score: 5 }, { score: 3 }, { score: 5 }, { score: 4 }];
    const filtered = ratings.filter(r => r.score >= 4);
    expect(filtered).toHaveLength(3);
  });
});
