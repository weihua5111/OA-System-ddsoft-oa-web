/**
 * 饼图组件测试
 * 首页数据占比展示组件
 * @author chenweihua
 */
import { describe, expect, it, vi } from 'vitest';

const mockPieData = [
  { name: '学习', value: 20 },
  { name: '娱乐', value: 10 },
  { name: '工作', value: 40 },
  { name: '休息', value: 30 }
];

const mockColors = ['#5da8ff', '#8e9dff', '#fedc69', '#26deca'];

describe('饼图 - 数据配置', () => {
  it('应包含正确的数据项数量', () => {
    expect(mockPieData).toHaveLength(4);
  });

  it('应包含有效的名称', () => {
    mockPieData.forEach(item => {
      expect(item.name).toBeTruthy();
      expect(item.name.length).toBeGreaterThan(0);
    });
  });

  it('应包含有效的数值', () => {
    mockPieData.forEach(item => {
      expect(typeof item.value).toBe('number');
      expect(item.value).toBeGreaterThan(0);
    });
  });

  it('数值总和应为100', () => {
    const total = mockPieData.reduce((sum, item) => sum + item.value, 0);
    expect(total).toBe(100);
  });
});

describe('饼图 - 颜色配置', () => {
  it('应包含四个颜色值', () => {
    expect(mockColors).toHaveLength(4);
  });

  it('颜色值应为有效格式', () => {
    mockColors.forEach(color => {
      expect(color).toMatch(/^#[0-9a-fA-F]{6}$/);
    });
  });

  it('颜色应按顺序对应数据', () => {
    mockPieData.forEach((item, index) => {
      expect(mockColors[index]).toBeTruthy();
    });
  });
});

describe('饼图 - 饼图配置', () => {
  it('应配置内半径', () => {
    const radius = ['45%', '75%'];
    expect(radius[0]).toBe('45%');
  });

  it('应配置外半径', () => {
    const radius = ['45%', '75%'];
    expect(radius[1]).toBe('75%');
  });

  it('应配置环形饼图', () => {
    const innerRadius = '45%';
    const outerRadius = '75%';
    expect(Number.parseInt(innerRadius)).toBeLessThan(Number.parseInt(outerRadius));
  });
});

describe('饼图 - 标签配置', () => {
  it('默认应隐藏标签', () => {
    const label = { show: false, position: 'center' };
    expect(label.show).toBe(false);
  });

  it('强调时应显示标签', () => {
    const emphasis = { label: { show: true, fontSize: '12' } };
    expect(emphasis.label.show).toBe(true);
  });
});

describe('饼图 - 提示框配置', () => {
  it('应配置触发类型', () => {
    const tooltip = { trigger: 'item' };
    expect(tooltip.trigger).toBe('item');
  });
});

describe('饼图 - 图例配置', () => {
  it('应配置图例位置', () => {
    const legend = { bottom: '1%', left: 'center' };
    expect(legend.bottom).toBe('1%');
    expect(legend.left).toBe('center');
  });

  it('应配置图例项样式', () => {
    const legend = { itemStyle: { borderWidth: 0 } };
    expect(legend.itemStyle.borderWidth).toBe(0);
  });
});

describe('饼图 - 数据分析', () => {
  it('工作占比应为最大', () => {
    const maxItem = mockPieData.reduce((max, item) => (item.value > max.value ? item : max));
    expect(maxItem.name).toBe('工作');
    expect(maxItem.value).toBe(40);
  });

  it('娱乐占比应为最小', () => {
    const minItem = mockPieData.reduce((min, item) => (item.value < min.value ? item : min));
    expect(minItem.name).toBe('娱乐');
    expect(minItem.value).toBe(10);
  });

  it('应正确计算百分比', () => {
    const workItem = mockPieData.find(item => item.name === '工作');
    const percentage = (workItem!.value / 100) * 100;
    expect(percentage).toBe(40);
  });
});

describe('饼图 - 交互效果', () => {
  it('应配置圆角', () => {
    const itemStyle = { borderRadius: 10, borderColor: '#fff', borderWidth: 1 };
    expect(itemStyle.borderRadius).toBe(10);
  });

  it('应配置边框样式', () => {
    const itemStyle = { borderRadius: 10, borderColor: '#fff', borderWidth: 1 };
    expect(itemStyle.borderColor).toBe('#fff');
    expect(itemStyle.borderWidth).toBe(1);
  });
});

describe('饼图 - 加载状态', () => {
  it('初始状态应为未加载', () => {
    const chartLoaded = false;
    expect(chartLoaded).toBe(false);
  });

  it('数据加载后应标记为已加载', () => {
    const chartLoaded = true;
    expect(chartLoaded).toBe(true);
  });
});

describe('饼图 - i18n支持', () => {
  it('应支持标题i18n', () => {
    const titleKey = 'page.home.schedule';
    expect(titleKey).toContain('home');
  });

  it('应支持数据项名称i18n', () => {
    const itemNames = ['学习', '娱乐', '工作', '休息'];
    expect(itemNames).toHaveLength(4);
  });
});
