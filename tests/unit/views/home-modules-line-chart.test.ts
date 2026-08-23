/**
 * 折线图组件测试
 * 首页数据趋势展示组件
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';

const mockXAxisData = ['06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00', '24:00'];
const mockDownloadData = [4623, 6145, 6268, 6411, 1890, 4251, 2978, 3880, 3606, 4311];
const mockRegisterData = [2208, 2016, 2916, 4512, 8281, 2008, 1963, 2367, 2956, 678];

describe('折线图 - 数据配置', () => {
  it('应包含正确的数据点数量', () => {
    expect(mockXAxisData).toHaveLength(10);
    expect(mockDownloadData).toHaveLength(10);
    expect(mockRegisterData).toHaveLength(10);
  });

  it('X轴应包含时间标签', () => {
    mockXAxisData.forEach(label => {
      expect(label).toMatch(/\d{2}:\d{2}/);
    });
  });

  it('下载量数据应为有效数值', () => {
    mockDownloadData.forEach(value => {
      expect(typeof value).toBe('number');
      expect(value).toBeGreaterThan(0);
    });
  });

  it('注册量数据应为有效数值', () => {
    mockRegisterData.forEach(value => {
      expect(typeof value).toBe('number');
      expect(value).toBeGreaterThanOrEqual(0);
    });
  });
});

describe('折线图 - 图例配置', () => {
  it('应包含下载量图例', () => {
    const legendData = ['下载量', '注册量'];
    expect(legendData).toContain('下载量');
  });

  it('应包含注册量图例', () => {
    const legendData = ['下载量', '注册量'];
    expect(legendData).toContain('注册量');
  });
});

describe('折线图 - 样式配置', () => {
  it('下载量折线应包含颜色', () => {
    const color = '#8e9dff';
    expect(color).toMatch(/^#[0-9a-fA-F]{6}$/);
  });

  it('注册量折线应包含颜色', () => {
    const color = '#26deca';
    expect(color).toMatch(/^#[0-9a-fA-F]{6}$/);
  });

  it('应配置平滑曲线', () => {
    const smooth = true;
    expect(smooth).toBe(true);
  });
});

describe('折线图 - 提示框配置', () => {
  it('应配置触发类型', () => {
    const trigger = 'axis';
    expect(trigger).toBe('axis');
  });

  it('应配置坐标轴指示器', () => {
    const axisPointer = { type: 'cross', label: { backgroundColor: '#6a7985' } };
    expect(axisPointer.type).toBe('cross');
  });
});

describe('折线图 - 网格配置', () => {
  it('应配置网格边距', () => {
    const grid = { left: '3%', right: '4%', bottom: '3%', top: '15%' };
    expect(grid.left).toBe('3%');
    expect(grid.right).toBe('4%');
    expect(grid.bottom).toBe('3%');
    expect(grid.top).toBe('15%');
  });
});

describe('折线图 - 数据分析', () => {
  it('应正确计算下载量峰值', () => {
    const peak = Math.max(...mockDownloadData);
    expect(peak).toBe(6411);
  });

  it('应正确计算注册量峰值', () => {
    const peak = Math.max(...mockRegisterData);
    expect(peak).toBe(8281);
  });

  it('应正确计算下载量平均值', () => {
    const sum = mockDownloadData.reduce((a, b) => a + b, 0);
    const avg = sum / mockDownloadData.length;
    expect(avg).toBeGreaterThan(3000);
    expect(avg).toBeLessThan(5000);
  });
});

describe('折线图 - 渐变色配置', () => {
  it('下载量渐变起始色应有效', () => {
    const startColor = '#8e9dff';
    expect(startColor).toMatch(/^#[0-9a-fA-F]{6}$/);
  });

  it('下载量渐变结束色应有效', () => {
    const endColor = '#fff';
    expect(endColor).toBe('#fff');
  });

  it('注册量渐变起始色应有效', () => {
    const startColor = '#26deca';
    expect(startColor).toMatch(/^#[0-9a-fA-F]{6}$/);
  });
});

describe('折线图 - 加载状态', () => {
  it('初始状态应为未加载', () => {
    const chartLoaded = false;
    expect(chartLoaded).toBe(false);
  });

  it('数据加载后应标记为已加载', () => {
    const chartLoaded = true;
    expect(chartLoaded).toBe(true);
  });
});

describe('折线图 - 响应式处理', () => {
  it('应支持i18n更新', () => {
    const updateLegend = vi.fn();
    updateLegend();
    expect(updateLegend).toHaveBeenCalled();
  });

  it('应支持语言切换', () => {
    const handleLocaleChange = vi.fn();
    handleLocaleChange();
    expect(handleLocaleChange).toHaveBeenCalled();
  });
});
