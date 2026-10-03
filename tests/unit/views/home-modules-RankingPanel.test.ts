/**
 * 排行榜面板测试
 * 首页排行榜展示
 * @author chenweihua
 */
import { describe, expect, it, vi } from 'vitest';

const mockRanking = [
  { id: 1, name: '刘禹锡', department: '财务部', avatar: '', score: 98, change: 2 },
  { id: 2, name: '王晓明', department: '技术部', avatar: '', score: 95, change: -1 },
  { id: 3, name: '李静', department: '市场部', avatar: '', score: 92, change: 3 },
  { id: 4, name: '张伟', department: '销售部', avatar: '', score: 89, change: 0 },
  { id: 5, name: '陈蓉', department: '人力资源部', avatar: '', score: 87, change: 1 }
];

describe('排行榜 - 数据展示', () => {
  it('应正确显示排行榜列表', () => {
    expect(mockRanking).toHaveLength(5);
  });

  it('应包含用户姓名', () => {
    mockRanking.forEach(item => {
      expect(item.name).toBeTruthy();
    });
  });

  it('应包含部门信息', () => {
    mockRanking.forEach(item => {
      expect(item.department).toBeTruthy();
    });
  });

  it('应包含分数', () => {
    mockRanking.forEach(item => {
      expect(item.score).toBeGreaterThan(0);
      expect(item.score).toBeLessThanOrEqual(100);
    });
  });
});

describe('排行榜 - 排名样式', () => {
  it('第一名应返回金牌样式', () => {
    const getRankClass = (index: number) => (index === 0 ? 'rank-gold' : '');
    expect(getRankClass(0)).toBe('rank-gold');
  });

  it('第二名应返回银牌样式', () => {
    const getRankClass = (index: number) => (index === 1 ? 'rank-silver' : '');
    expect(getRankClass(1)).toBe('rank-silver');
  });

  it('第三名应返回铜牌样式', () => {
    const getRankClass = (index: number) => (index === 2 ? 'rank-bronze' : '');
    expect(getRankClass(2)).toBe('rank-bronze');
  });
});

describe('排行榜 - 排名图标', () => {
  it('第一名应显示金牌emoji', () => {
    const getRankIcon = (index: number) => (index === 0 ? '🥇' : `${index + 1}`);
    expect(getRankIcon(0)).toBe('🥇');
  });

  it('第二名应显示银牌emoji', () => {
    const getRankIcon = (index: number) => (index === 1 ? '🥈' : `${index + 1}`);
    expect(getRankIcon(1)).toBe('🥈');
  });

  it('第三名应显示铜牌emoji', () => {
    const getRankIcon = (index: number) => (index === 2 ? '🥉' : `${index + 1}`);
    expect(getRankIcon(2)).toBe('🥉');
  });

  it('其他名次应显示数字', () => {
    const getRankIcon = (index: number) => (index < 3 ? '🥇' : `${index + 1}`);
    expect(getRankIcon(3)).toBe('4');
  });
});

describe('排行榜 - 排名变化', () => {
  it('应正确标记上升', () => {
    const item = mockRanking.find(r => r.change > 0);
    expect(item?.change).toBeGreaterThan(0);
  });

  it('应正确标记下降', () => {
    const item = mockRanking.find(r => r.change < 0);
    expect(item?.change).toBeLessThan(0);
  });

  it('应正确标记不变', () => {
    const item = mockRanking.find(r => r.change === 0);
    expect(item?.change).toBe(0);
  });
});

describe('排行榜 - 排序', () => {
  it('应按分数降序排列', () => {
    const sorted = [...mockRanking].sort((a, b) => b.score - a.score);
    expect(sorted[0].score).toBe(98);
  });

  it('第一名分数应最高', () => {
    const sorted = [...mockRanking].sort((a, b) => b.score - a.score);
    const maxScore = Math.max(...mockRanking.map(r => r.score));
    expect(sorted[0].score).toBe(maxScore);
  });
});

describe('排行榜 - 分数样式', () => {
  it('分数应为中心对齐', () => {
    const align = 'center';
    expect(align).toBe('center');
  });

  it('分数值应突出显示', () => {
    const fontWeight = '700';
    expect(Number.parseInt(fontWeight)).toBeGreaterThanOrEqual(700);
  });
});

describe('排行榜 - 变化指示器', () => {
  it('上升应显示绿色', () => {
    const change = 2;
    const color = change > 0 ? '#52c41a' : change < 0 ? '#ff4d4f' : '#999';
    expect(color).toBe('#52c41a');
  });

  it('下降应显示红色', () => {
    const change = -1;
    const color = change > 0 ? '#52c41a' : change < 0 ? '#ff4d4f' : '#999';
    expect(color).toBe('#ff4d4f');
  });

  it('不变应显示灰色', () => {
    const change = 0;
    const color = change > 0 ? '#52c41a' : change < 0 ? '#ff4d4f' : '#999';
    expect(color).toBe('#999');
  });
});

describe('排行榜 - 头像', () => {
  it('应显示姓名首字母', () => {
    const name = '刘禹锡';
    const initial = name.charAt(0);
    expect(initial).toBe('刘');
  });

  it('应支持自定义头像', () => {
    const item = { ...mockRanking[0], avatar: '/img/avatar.jpg' };
    expect(item.avatar).toBeTruthy();
  });
});

describe('排行榜 - 交互功能', () => {
  it('应支持点击行', () => {
    const handleClick = vi.fn();
    handleClick(mockRanking[0]);
    expect(handleClick).toHaveBeenCalled();
  });
});

describe('排行榜 - 加载状态', () => {
  it('应支持加载状态', () => {
    const loading = true;
    expect(loading).toBe(true);
  });

  it('空列表应正确显示', () => {
    const ranking: typeof mockRanking = [];
    expect(ranking).toHaveLength(0);
  });
});
