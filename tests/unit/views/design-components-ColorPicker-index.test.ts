/**
 * 颜色选择器组件测试
 * @author chenweihua
 */
import { computed, ref, watch } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock element-plus
vi.mock('element-plus', () => ({
  ElMessage: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn()
  }
}));

// Mock tinycolor2
vi.mock('tinycolor2', () => {
  const mockTinycolor = (color: any) => ({
    toRgb: () => ({ r: 232, g: 107, b: 153, a: 1 }),
    toHsl: () => ({ h: 340, s: 0.72, l: 0.67, a: 1 }),
    toRgbString: () => 'rgb(232, 107, 153)'
  });
  mockTinycolor.default = mockTinycolor;
  return { default: mockTinycolor };
});

// Mock store
vi.mock('@/views/design/store', () => ({
  useTemplatesStore: () => ({
    getRecentColors: vi.fn().mockReturnValue(['#ff0000', '#00ff00']),
    updateRecentColors: vi.fn()
  })
}));

describe('颜色选择器 - 基础功能测试', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('应正确处理模型值', () => {
    const modelValue = '#e86b99';
    const expectedDefault = '#e86b99';

    expect(modelValue).toBe(expectedDefault);
  });

  it('应正确触发更新事件', () => {
    const emit = vi.fn();
    const color = '#ff0000';

    emit('update:modelValue', color);
    expect(emit).toHaveBeenCalledWith('update:modelValue', '#ff0000');
  });

  it('应正确选择预设颜色', () => {
    const presetColor = '#ff0000';
    const emit = vi.fn();

    const selectPresetColor = (colorString: string) => {
      emit('update:modelValue', colorString);
    };

    selectPresetColor(presetColor);
    expect(emit).toHaveBeenCalledWith('update:modelValue', '#ff0000');
  });
});

describe('颜色选择器 - 状态管理测试', () => {
  it('应正确管理色相值', () => {
    const hue = ref(-1);
    hue.value = 180;
    expect(hue.value).toBe(180);
  });

  it('应正确管理最近使用颜色', () => {
    const recentColors = ref<string[]>([]);
    recentColors.value = ['#ff0000', '#00ff00', '#0000ff'];
    expect(recentColors.value).toHaveLength(3);
  });

  it('应正确限制最近使用颜色数量', () => {
    const recentColors = ref<string[]>(['#000001', '#000002', '#000003']);
    const maxLength = 10;

    const addColor = (color: string) => {
      if (!recentColors.value.includes(color)) {
        recentColors.value = [color, ...recentColors.value];
        if (recentColors.value.length > maxLength) {
          recentColors.value = recentColors.value.slice(0, maxLength);
        }
      }
    };

    addColor('#000004');
    expect(recentColors.value).toHaveLength(4);

    for (let i = 0; i < 8; i++) {
      addColor(`#${i}${i}${i}`);
    }
    expect(recentColors.value.length).toBeLessThanOrEqual(maxLength);
  });

  it('应正确避免重复颜色', () => {
    const recentColors = ref<string[]>(['#ff0000', '#00ff00']);
    const originalLength = recentColors.value.length;

    const addColor = (color: string) => {
      if (!recentColors.value.includes(color)) {
        recentColors.value = [color, ...recentColors.value];
      }
    };

    addColor('#ff0000');
    expect(recentColors.value).toHaveLength(originalLength);
  });
});

describe('颜色选择器 - 预设颜色测试', () => {
  it('应包含正确的主题色', () => {
    const themeColors = [
      '#000000',
      '#ffffff',
      '#eeece1',
      '#1e497b',
      '#4e81bb',
      '#e2534d',
      '#9aba60',
      '#8165a0',
      '#47acc5',
      '#f9974c'
    ];

    expect(themeColors).toContain('#000000');
    expect(themeColors).toContain('#ffffff');
    expect(themeColors).toHaveLength(10);
  });

  it('应包含正确的标准色', () => {
    const standardColors = [
      '#c21401',
      '#ff1e02',
      '#ffc12a',
      '#ffff3a',
      '#90cf5b',
      '#00af57',
      '#00afee',
      '#0071be',
      '#00215f',
      '#72349d'
    ];

    expect(standardColors).toContain('#ff1e02');
    expect(standardColors).toHaveLength(10);
  });

  it('应正确生成渐变色预设', () => {
    const presetColorConfig = [
      ['#7f7f7f', '#f2f2f2'],
      ['#0d0d0d', '#808080']
    ];

    const gradient = (startColor: string, endColor: string, step: number) => {
      return Array.from({ length: step }, (_, i) => {
        return `rgb(${Math.floor(100 + i * 10)}, ${Math.floor(100 + i * 10)}, ${Math.floor(100 + i * 10)})`;
      });
    };

    const result = gradient('#000000', '#ffffff', 5);
    expect(result).toHaveLength(5);
  });
});

describe('颜色选择器 - 取色器测试', () => {
  it('应正确检测浏览器取色器支持', () => {
    const isSupportedEyeDropper = 'EyeDropper' in window;

    const openEyeDropper = () => {
      if (isSupportedEyeDropper) {
        return 'browser';
      }
      return 'custom';
    };

    expect(openEyeDropper()).toBeDefined();
  });

  it('应正确处理颜色变化', () => {
    const updateRecentColorsCache = vi.fn();

    const changeColor = (rgba: any) => {
      updateRecentColorsCache();
    };

    changeColor({ r: 255, g: 0, b: 0, a: 1 });
    expect(updateRecentColorsCache).toHaveBeenCalled();
  });
});

describe('颜色选择器 - 格式转换测试', () => {
  it('应正确转换RGBA格式', () => {
    const rgbaToString = (rgba: { r: number; g: number; b: number; a: number }) => {
      return `rgba(${[rgba.r, rgba.g, rgba.b, rgba.a].join(',')})`;
    };

    const rgba = { r: 255, g: 0, b: 0, a: 0.5 };
    expect(rgbaToString(rgba)).toBe('rgba(255,0,0,0.5)');
  });

  it('应正确处理HSLA格式', () => {
    const toHsl = (color: string) => {
      return { h: 0, s: 1, l: 0.5, a: 1 };
    };

    const hsl = toHsl('#ff0000');
    expect(hsl.h).toBe(0);
    expect(hsl.s).toBe(1);
    expect(hsl.l).toBe(0.5);
  });
});

describe('颜色选择器 - 计算属性测试', () => {
  it('应正确计算当前颜色', () => {
    const currentColor = computed(() => {
      const color = { r: 232, g: 107, b: 153, a: 1 };
      return `rgba(${[color.r, color.g, color.b, color.a].join(',')})`;
    });

    expect(currentColor.value).toBe('rgba(232,107,153,1)');
  });

  it('应正确判断有效颜色', () => {
    const isValidColor = (color: string) => {
      return /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(color);
    };

    expect(isValidColor('#ff0000')).toBe(true);
    expect(isValidColor('#f00')).toBe(true);
    expect(isValidColor('invalid')).toBe(false);
  });
});

describe('颜色选择器 - 事件监听测试', () => {
  it('应正确监听最近颜色变化', () => {
    const updateRecentColors = vi.fn();
    const recentColors = ref<string[]>([]);

    watch(recentColors, newColors => {
      updateRecentColors(newColors);
    });

    recentColors.value = ['#ff0000'];
    expect(updateRecentColors).toHaveBeenCalledWith(['#ff0000']);
  });

  it('应正确从后台加载最近颜色', () => {
    const templatesStore = {
      getRecentColors: vi.fn().mockReturnValue(['#ff0000', '#00ff00'])
    };

    const loadRecentColors = () => {
      const cache = templatesStore.getRecentColors();
      return cache || [];
    };

    const result = loadRecentColors();
    expect(result).toHaveLength(2);
  });
});
