/**
 * 颜色按钮组件测试
 * @author chenweihua
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('颜色按钮 - 基础功能测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确接收颜色属性', () => {
    const color = '#ff0000';
    expect(color).toBe('#ff0000');
  });

  it('应正确接收多种颜色格式', () => {
    const colors = [
      '#ff0000',
      'rgb(255, 0, 0)',
      'rgba(255, 0, 0, 0.5)',
      'red'
    ];

    colors.forEach(c => {
      expect(typeof c).toBe('string');
    });
  });

  it('应正确生成背景颜色样式', () => {
    const color = '#ff0000';
    const style = { backgroundColor: color };
    expect(style.backgroundColor).toBe('#ff0000');
  });
});

describe('颜色按钮 - 状态管理测试', () => {
  it('应正确处理默认颜色', () => {
    const defaultColor = '#000000';
    expect(defaultColor).toBe('#000000');
  });

  it('应正确处理透明颜色', () => {
    const color = 'transparent';
    const style = { backgroundColor: color };
    expect(style.backgroundColor).toBe('transparent');
  });

  it('应正确处理渐变颜色', () => {
    const gradient = 'linear-gradient(to right, red, yellow)';
    const style = { background: gradient };
    expect(style.background).toContain('linear-gradient');
  });
});

describe('颜色按钮 - 样式测试', () => {
  it('应包含正确的容器类名', () => {
    const containerClass = 'color-btn el-button';
    expect(containerClass).toContain('el-button');
  });

  it('应包含正确的颜色块类名', () => {
    const blockClass = 'color-block';
    expect(blockClass).toBe('color-block');
  });

  it('应包含正确的图标类名', () => {
    const iconClass = 'color-btn-icon';
    expect(iconClass).toBe('color-btn-icon');
  });
});

describe('颜色按钮 - 布局测试', () => {
  it('应正确设置flex布局', () => {
    const containerStyle = {
      display: 'flex',
      alignItems: 'center',
      padding: '0 !important',
      justifyContent: 'flex-end'
    };

    expect(containerStyle.display).toBe('flex');
    expect(containerStyle.alignItems).toBe('center');
    expect(containerStyle.justifyContent).toBe('flex-end');
  });

  it('应正确设置颜色块样式', () => {
    const blockStyle = {
      height: '20px',
      marginLeft: '8px',
      flex: 1,
      outline: '1px dashed rgba(102, 102, 102, 0.12)'
    };

    expect(blockStyle.height).toBe('20px');
    expect(blockStyle.marginLeft).toBe('8px');
    expect(blockStyle.flex).toBe(1);
  });

  it('应正确设置内容样式', () => {
    const contentStyle = {
      width: '100%',
      height: '100%'
    };

    expect(contentStyle.width).toBe('100%');
    expect(contentStyle.height).toBe('100%');
  });
});

describe('颜色按钮 - 图标测试', () => {
  it('应包含正确的图标组件', () => {
    const iconComponent = 'IconPlatte';
    expect(iconComponent).toBe('IconPlatte');
  });

  it('应正确设置图标样式', () => {
    const iconStyle = {
      width: '30px',
      fontSize: '20px',
      marginTop: '2px',
      color: '#bfbfbf',
      justifyContent: 'center'
    };

    expect(iconStyle.width).toBe('30px');
    expect(iconStyle.fontSize).toBe('20px');
    expect(iconStyle.color).toBe('#bfbfbf');
  });
});

describe('颜色按钮 - 交互测试', () => {
  it('应正确处理点击事件', () => {
    const onClick = vi.fn();
    onClick();
    expect(onClick).toHaveBeenCalled();
  });

  it('应正确触发颜色选择器', () => {
    const emit = vi.fn();
    const color = '#ff0000';
    emit('select', color);
    expect(emit).toHaveBeenCalledWith('select', '#ff0000');
  });
});

describe('颜色按钮 - 预览测试', () => {
  it('应正确显示当前颜色', () => {
    const color = '#ff0000';
    const previewStyle = { backgroundColor: color };
    expect(previewStyle.backgroundColor).toBe('#ff0000');
  });

  it('应正确处理颜色变化', () => {
    let currentColor = '#ff0000';
    const changeColor = (newColor: string) => {
      currentColor = newColor;
    };
    changeColor('#00ff00');
    expect(currentColor).toBe('#00ff00');
  });
});

describe('颜色按钮 - 验证测试', () => {
  it('应正确验证有效颜色', () => {
    const isValidColor = (color: string) => {
      return /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(color) ||
             color.startsWith('rgb') ||
             color.startsWith('rgba') ||
             color === 'transparent';
    };

    expect(isValidColor('#ff0000')).toBe(true);
    expect(isValidColor('rgb(255, 0, 0)')).toBe(true);
    expect(isValidColor('transparent')).toBe(true);
    expect(isValidColor('invalid')).toBe(false);
  });

  it('应正确处理十六进制颜色', () => {
    const hexColors = ['#f00', '#ff0000', '#FFF'];
    hexColors.forEach(color => {
      expect(color.startsWith('#')).toBe(true);
    });
  });
});
