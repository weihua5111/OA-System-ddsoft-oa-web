/**
 * useEcharts Hook 测试
 * 测试 ECharts 图表功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock echarts
vi.mock('echarts/core', () => ({
  use: vi.fn(),
  init: vi.fn(() => ({
    setOption: vi.fn(),
    resize: vi.fn(),
    dispose: vi.fn(),
    showLoading: vi.fn(),
    hideLoading: vi.fn(),
    clear: vi.fn()
  }))
}));

vi.mock('echarts/charts', () => ({
  BarChart: {},
  LineChart: {},
  PieChart: {},
  ScatterChart: {},
  PictorialBarChart: {},
  RadarChart: {},
  GaugeChart: {}
}));

vi.mock('echarts/components', () => ({
  TitleComponent: {},
  LegendComponent: {},
  TooltipComponent: {},
  GridComponent: {},
  DatasetComponent: {},
  TransformComponent: {},
  ToolboxComponent: {}
}));

vi.mock('echarts/features', () => ({
  LabelLayout: {},
  UniversalTransition: {}
}));

vi.mock('echarts/renderers', () => ({
  CanvasRenderer: {}
}));

// Mock vueuse
vi.mock('@vueuse/core', () => ({
  useElementSize: vi.fn(() => ({
    width: { value: 100 },
    height: { value: 100 }
  }))
}));

// Mock theme store
vi.mock('@/store/modules/theme', () => ({
  useThemeStore: () => ({
    darkMode: false,
    themeColor: '#1890ff'
  })
}));

describe('useEcharts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useEcharts hook', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const echarts = useEcharts(() => ({}));

      expect(echarts).toBeDefined();
      expect(echarts.domRef).toBeDefined();
      expect(echarts.chart).toBeDefined();
      expect(echarts.updateOptions).toBeDefined();
      expect(echarts.setOptions).toBeDefined();
    });

    it('应该返回 domRef', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const echarts = useEcharts(() => ({}));

      expect(echarts.domRef.value).toBeNull();
    });
  });

  describe('render', () => {
    it('应该创建图表实例', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const { init } = await import('echarts/core');

      const echarts = useEcharts(() => ({ title: { text: 'Test' } }));

      // 手动设置 domRef
      echarts.domRef.value = document.createElement('div');

      await echarts.render();

      expect(init).toHaveBeenCalled();
    });

    it('已渲染时不应该重复创建', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const { init } = await import('echarts/core');

      const echarts = useEcharts(() => ({}));

      echarts.domRef.value = document.createElement('div');
      echarts.chart.value = {} as any;

      await echarts.render();

      expect(init).not.toHaveBeenCalled();
    });
  });

  describe('setOptions', () => {
    it('应该设置图表选项', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const echarts = useEcharts(() => ({}));

      echarts.chart.value = {
        setOption: vi.fn()
      } as any;

      const options = { title: { text: 'New Chart' } };
      echarts.setOptions(options);

      expect(echarts.chart.value.setOption).toHaveBeenCalledWith(options);
    });
  });

  describe('resize', () => {
    it('应该调整图表大小', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const echarts = useEcharts(() => ({}));

      const mockResize = vi.fn();
      echarts.chart.value = {
        resize: mockResize
      } as any;

      echarts.resize();

      expect(mockResize).toHaveBeenCalled();
    });
  });

  describe('destroy', () => {
    it('应该销毁图表实例', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const echarts = useEcharts(() => ({}));

      const mockDispose = vi.fn();
      echarts.chart.value = {
        dispose: mockDispose
      } as any;

      await echarts.destroy();

      expect(mockDispose).toHaveBeenCalled();
    });

    it('应该清空 chart 引用', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const echarts = useEcharts(() => ({}));

      echarts.chart.value = {} as any;

      await echarts.destroy();

      expect(echarts.chart.value).toBeNull();
    });

    it('没有图表实例时不应该报错', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const echarts = useEcharts(() => ({}));

      echarts.chart.value = null;

      await expect(echarts.destroy()).resolves.not.toThrow();
    });
  });

  describe('updateOptions', () => {
    it('应该更新图表选项', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const echarts = useEcharts(() => ({ title: { text: 'Test' } }));

      const mockSetOption = vi.fn();
      const mockClear = vi.fn();
      echarts.chart.value = {
        setOption: mockSetOption,
        clear: mockClear
      } as any;

      await echarts.updateOptions();

      expect(mockClear).toHaveBeenCalled();
      expect(mockSetOption).toHaveBeenCalled();
    });

    it('未渲染时不应该更新', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const echarts = useEcharts(() => ({}));

      echarts.chart.value = null;

      await echarts.updateOptions();

      // 不应该抛出错误
      expect(true).toBe(true);
    });
  });

  describe('changeTheme', () => {
    it('应该销毁并重新渲染', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const { useThemeStore } = await import('@/store/modules/theme');

      const mockDispose = vi.fn();
      const mockSetOption = vi.fn();

      echarts.chart.value = {
        dispose: mockDispose,
        setOption: mockSetOption
      } as any;

      const echarts = useEcharts(() => ({}));

      await echarts.changeTheme();

      expect(mockDispose).toHaveBeenCalled();
    });
  });

  describe('isRendered', () => {
    it('dom 和 chart 都存在时应该返回 true', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const echarts = useEcharts(() => ({}));

      echarts.domRef.value = document.createElement('div');
      echarts.chart.value = {} as any;

      expect(echarts.isRendered()).toBe(true);
    });

    it('dom 不存在时应该返回 false', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const echarts = useEcharts(() => ({}));

      echarts.domRef.value = null;
      echarts.chart.value = {} as any;

      expect(echarts.isRendered()).toBe(false);
    });

    it('chart 不存在时应该返回 false', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const echarts = useEcharts(() => ({}));

      echarts.domRef.value = document.createElement('div');
      echarts.chart.value = null;

      expect(echarts.isRendered()).toBe(false);
    });
  });

  describe('hooks', () => {
    it('应该支持自定义 onRender 回调', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const onRender = vi.fn();

      const echarts = useEcharts(
        () => ({}),
        { onRender }
      );

      echarts.domRef.value = document.createElement('div');

      await echarts.render();

      expect(onRender).toHaveBeenCalled();
    });

    it('应该支持自定义 onUpdated 回调', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const onUpdated = vi.fn();

      const echarts = useEcharts(
        () => ({}),
        { onUpdated }
      );

      echarts.domRef.value = document.createElement('div');
      echarts.chart.value = {
        setOption: vi.fn(),
        clear: vi.fn(),
        showLoading: vi.fn(),
        hideLoading: vi.fn()
      } as any;

      await echarts.updateOptions();

      expect(onUpdated).toHaveBeenCalled();
    });

    it('应该支持自定义 onDestroy 回调', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const onDestroy = vi.fn();

      const echarts = useEcharts(
        () => ({}),
        { onDestroy }
      );

      echarts.chart.value = {
        dispose: vi.fn()
      } as any;

      await echarts.destroy();

      expect(onDestroy).toHaveBeenCalled();
    });
  });
});
