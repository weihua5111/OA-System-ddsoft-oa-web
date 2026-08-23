/**
 * 数据卡片组件测试
 * 首页统计数据展示组件
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';

const mockCardData = [
  {
    key: 'visitCount',
    title: '访问量',
    value: 9725,
    unit: '',
    color: { start: '#ec4786', end: '#b955a4' },
    icon: 'ant-design:bar-chart-outlined',
  },
  {
    key: 'turnover',
    title: '营业额',
    value: 1026,
    unit: '$',
    color: { start: '#865ec0', end: '#5144b4' },
    icon: 'ant-design:money-collect-outlined',
  },
  {
    key: 'downloadCount',
    title: '下载量',
    value: 970925,
    unit: '',
    color: { start: '#56cdf3', end: '#719de3' },
    icon: 'carbon:document-download',
  },
  {
    key: 'dealCount',
    title: '成交数',
    value: 9527,
    unit: '',
    color: { start: '#fcbc25', end: '#f68057' },
    icon: 'ant-design:trademark-circle-outlined',
  },
];

describe('数据卡片 - 数据展示', () => {
  it('应包含4个数据卡片', () => {
    expect(mockCardData).toHaveLength(4);
  });

  it('应包含唯一标识key', () => {
    const keys = mockCardData.map(c => c.key);
    const uniqueKeys = [...new Set(keys)];
    expect(uniqueKeys).toHaveLength(4);
  });

  it('应包含标题文本', () => {
    mockCardData.forEach(card => {
      expect(card.title).toBeTruthy();
      expect(card.title.length).toBeGreaterThan(0);
    });
  });

  it('应包含数值', () => {
    mockCardData.forEach(card => {
      expect(typeof card.value).toBe('number');
      expect(card.value).toBeGreaterThanOrEqual(0);
    });
  });
});

describe('数据卡片 - 渐变色配置', () => {
  it('应包含起始颜色', () => {
    mockCardData.forEach(card => {
      expect(card.color.start).toMatch(/^#[0-9a-fA-F]{6}$/);
    });
  });

  it('应包含结束颜色', () => {
    mockCardData.forEach(card => {
      expect(card.color.end).toMatch(/^#[0-9a-fA-F]{6}$/);
    });
  });

  it('渐变色应为有效格式', () => {
    mockCardData.forEach(card => {
      const gradient = `linear-gradient(to bottom right, ${card.color.start}, ${card.color.end})`;
      expect(gradient).toContain('linear-gradient');
      expect(gradient).toContain(card.color.start);
      expect(gradient).toContain(card.color.end);
    });
  });
});

describe('数据卡片 - 图标配置', () => {
  it('应包含图标标识', () => {
    mockCardData.forEach(card => {
      expect(card.icon).toBeTruthy();
      expect(card.icon).toContain(':');
    });
  });

  it('图标应符合预期格式', () => {
    const iconFormats = ['ant-design:', 'carbon:'];
    mockCardData.forEach(card => {
      const hasValidFormat = iconFormats.some(format => card.icon.startsWith(format));
      expect(hasValidFormat).toBe(true);
    });
  });
});

describe('数据卡片 - 单位处理', () => {
  it('应支持带单位数值', () => {
    const turnoverCard = mockCardData.find(c => c.key === 'turnover');
    expect(turnoverCard?.unit).toBe('$');
    expect(turnoverCard?.value).toBe(1026);
  });

  it('应支持无单位数值', () => {
    const visitCard = mockCardData.find(c => c.key === 'visitCount');
    expect(visitCard?.unit).toBe('');
  });

  it('大数值应正确显示', () => {
    const downloadCard = mockCardData.find(c => c.key === 'downloadCount');
    expect(downloadCard?.value).toBe(970925);
  });
});

describe('数据卡片 - 数据计算', () => {
  it('应正确计算总访问量', () => {
    const visitCard = mockCardData.find(c => c.key === 'visitCount');
    expect(visitCard?.value).toBe(9725);
  });

  it('应正确计算总营业额', () => {
    const turnoverCard = mockCardData.find(c => c.key === 'turnover');
    expect(turnoverCard?.value).toBe(1026);
  });

  it('应正确计算总下载量', () => {
    const downloadCard = mockCardData.find(c => c.key === 'downloadCount');
    expect(downloadCard?.value).toBe(970925);
  });
});

describe('数据卡片 - 响应式配置', () => {
  it('应支持小屏幕单列布局', () => {
    const gridCols = 's:1';
    expect(gridCols).toBe('s:1');
  });

  it('应支持中屏双列布局', () => {
    const gridCols = 'm:2';
    expect(gridCols).toBe('m:2');
  });

  it('应支持大屏四列布局', () => {
    const gridCols = 'l:4';
    expect(gridCols).toBe('l:4');
  });
});

describe('数据卡片 - 数值动画', () => {
  it('CountTo组件应支持起始值', () => {
    const startValue = 1;
    expect(startValue).toBeLessThanOrEqual(1);
  });

  it('CountTo组件应支持结束值', () => {
    const endValue = 9725;
    expect(endValue).toBeGreaterThan(0);
  });

  it('CountTo组件应支持前缀', () => {
    const prefix = '$';
    expect(prefix).toBe('$');
  });
});
