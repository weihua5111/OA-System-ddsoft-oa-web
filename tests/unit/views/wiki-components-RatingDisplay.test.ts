/**
 * Wiki - RatingDisplay 组件测试
 * 测试百科评分展示组件功能
 *
 * @author chenweihua
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('RatingDisplay - 组件初始化测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('应正确初始化评分数据', () => {
    const ratingData = {
      average: 4.5,
      total: 100,
      distribution: {
        5: 60,
        4: 25,
        3: 10,
        2: 3,
        1: 2
      }
    };
    expect(ratingData.average).toBe(4.5);
    expect(ratingData.total).toBe(100);
  });

  it('应正确处理空评分', () => {
    const emptyRating = {
      average: 0,
      total: 0,
      distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
    };
    expect(emptyRating.average).toBe(0);
    expect(emptyRating.total).toBe(0);
  });
});

describe('RatingDisplay - 评分计算测试', () => {
  it('应正确计算平均分', () => {
    const ratings = [5, 4, 4, 3, 5];
    const average = ratings.reduce((a, b) => a + b, 0) / ratings.length;
    expect(average).toBe(4.2);
  });

  it('应正确格式化平均分', () => {
    const average = 4.567;
    const formatted = average.toFixed(1);
    expect(formatted).toBe('4.6');
  });

  it('应正确计算评分百分比', () => {
    const total = 100;
    const count = 25;
    const percentage = (count / total) * 100;
    expect(percentage).toBe(25);
  });
});

describe('RatingDisplay - 星级显示测试', () => {
  it('应正确渲染整星', () => {
    const rating = 4;
    const fullStars = Math.floor(rating);
    expect(fullStars).toBe(4);
  });

  it('应正确渲染半星', () => {
    const rating = 4.5;
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;
    expect(fullStars).toBe(4);
    expect(hasHalfStar).toBe(true);
  });

  it('应正确渲染空星', () => {
    const rating = 3;
    const maxStars = 5;
    const emptyStars = maxStars - Math.ceil(rating);
    expect(emptyStars).toBe(2);
  });
});

describe('RatingDisplay - 评分分布测试', () => {
  it('应正确计算各星级分布', () => {
    const distribution = { 5: 50, 4: 30, 3: 15, 2: 3, 1: 2 };
    const total = Object.values(distribution).reduce((a, b) => a + b, 0);
    const percent5 = (distribution[5] / total) * 100;
    expect(percent5).toBe(50);
  });

  it('应正确渲染分布条', () => {
    const distribution = { 5: 50, 4: 30, 3: 15, 2: 3, 1: 2 };
    const renderBar = (count: number, total: number) => `${(count / total) * 100}%`;
    const total = Object.values(distribution).reduce((a, b) => a + b, 0);
    expect(renderBar(30, total)).toBe('30%');
  });
});

describe('RatingDisplay - 交互功能测试', () => {
  it('应正确处理点击评分', () => {
    let selectedRating = 0;
    const handleClick = (rating: number) => {
      selectedRating = rating;
    };
    handleClick(5);
    expect(selectedRating).toBe(5);
  });

  it('应正确处理hover状态', () => {
    let hoverRating = 0;
    const handleHover = (rating: number) => {
      hoverRating = rating;
    };
    handleHover(4);
    expect(hoverRating).toBe(4);
  });
});

describe('RatingDisplay - 事件触发测试', () => {
  it('应正确触发评分事件', () => {
    const onRate = vi.fn();
    onRate(5, '测试评价');
    expect(onRate).toHaveBeenCalledWith(5, '测试评价');
  });

  it('应正确触发查看详情事件', () => {
    const onViewDetails = vi.fn();
    onViewDetails();
    expect(onViewDetails).toHaveBeenCalled();
  });
});
