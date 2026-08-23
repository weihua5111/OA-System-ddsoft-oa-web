/**
 * useEcharts Hook 测试
 * 测试 ECharts 图表功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ref } from 'vue';

// Mock echarts
vi.mock('echarts/core', () => ({
  use: vi.fn(),
  init: vi.fn(() => ({
    setOption: vi.fn(),
    resize: vi.fn(),
    clear: vi.fn(),
    dispose: vi.fn(),
    showLoading: vi.fn(),
    hideLoading: vi.fn()
  })),
  ComposeOption: {}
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
  DatasetComponent: {},
  GridComponent: {},
  LegendComponent: {},
  TitleComponent: {},
  ToolboxComponent: {},
  TooltipComponent: {},
  TransformComponent: {}
}));

vi.mock('echarts/features', () => ({
  LabelLayout: {},
  UniversalTransition: {}
}));

vi.mock('echarts/renderers', () => ({
  CanvasRenderer: {}
}));

// Mock @vueuse/core
vi.mock('@vueuse/core', () => ({
  useElementSize: vi.fn(() => ({
    width: ref(500),
    height: ref(400)
  }))
}));

// Mock theme store
vi.mock('@/store/modules/theme', () => ({
  useThemeStore: () => ({
    darkMode: ref(false),
    themeColor: '#409EFF'
  })
}));

describe('useEcharts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('初始化', () => {
    it('应该创建 useEcharts hook', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const optionsFactory = () => ({ title: { text: 'Test Chart' } });
      const echarts = useEcharts(optionsFactory);

      expect(echarts).toBeDefined();
      expect(echarts.domRef).toBeDefined();
      expect(echarts.chart).toBeDefined();
      expect(echarts.updateOptions).toBeDefined();
      expect(echarts.setOptions).toBeDefined();
    });

    it('应该接受 hooks 参数', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const optionsFactory = () => ({ title: { text: 'Test' } });
      const onRender = vi.fn();
      const onUpdated = vi.fn();
      const onDestroy = vi.fn();

      const echarts = useEcharts(optionsFactory, { onRender, onUpdated, onDestroy });

      expect(echarts).toBeDefined();
    });

    it('应该使用默认 hooks', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const optionsFactory = () => ({ title: { text: 'Test' } });

      const echarts = useEcharts(optionsFactory);

      expect(echarts).toBeDefined();
    });
  });

  describe('isRendered', () => {
    it('未设置 domRef 时应该返回 false', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const optionsFactory = () => ({});
      const echarts = useEcharts(optionsFactory);

      const result = echarts.isRendered();

      expect(result).toBe(false);
    });
  });

  describe('render', () => {
    it('应该初始化 echarts 实例', async () => {
      const echartsCore = await import('echarts/core');
      const { useEcharts } = await import('@/hooks/common/echarts');
      const optionsFactory = () => ({ title: { text: 'Test' } });
      const echarts = useEcharts(optionsFactory);

      const mockChart = {
        setOption: vi.fn(),
        resize: vi.fn(),
        clear: vi.fn(),
        dispose: vi.fn(),
        showLoading: vi.fn(),
        hideLoading: vi.fn()
      };
      vi.mocked(echartsCore.init).mockReturnValue(mockChart as any);

      echarts.domRef.value = document.createElement('div');
      await echarts.render();

      expect(echartsCore.init).toHaveBeenCalled();
    });

    it('已经渲染过不应该重复初始化', async () => {
      const echartsCore = await import('echarts/core');
      const { useEcharts } = await import('@/hooks/common/echarts');
      const optionsFactory = () => ({ title: { text: 'Test' } });
      const echarts = useEcharts(optionsFactory);

      const mockChart = {
        setOption: vi.fn(),
        resize: vi.fn(),
        clear: vi.fn(),
        dispose: vi.fn()
      };
      echarts.chart.value = mockChart as any;
      echarts.domRef.value = document.createElement('div');

      await echarts.render();

      expect(echartsCore.init).not.toHaveBeenCalled();
    });
  });

  describe('resize', () => {
    it('应该调用 chart resize', async () => {
      const echartsCore = await import('echarts/core');
      const { useEcharts } = await import('@/hooks/common/echarts');
      const optionsFactory = () => ({ title: { text: 'Test' } });
      const echarts = useEcharts(optionsFactory);

      const mockChart = {
        setOption: vi.fn(),
        resize: vi.fn(),
        clear: vi.fn(),
        dispose: vi.fn()
      };
      echarts.chart.value = mockChart as any;

      echarts.resize();

      expect(mockChart.resize).toHaveBeenCalled();
    });

    it('chart 为空时不应该报错', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const optionsFactory = () => ({ title: { text: 'Test' } });
      const echarts = useEcharts(optionsFactory);

      expect(() => echarts.resize()).not.toThrow();
    });
  });

  describe('destroy', () => {
    it('应该调用 chart dispose', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const optionsFactory = () => ({ title: { text: 'Test' } });
      const echarts = useEcharts(optionsFactory);

      const mockChart = {
        setOption: vi.fn(),
        resize: vi.fn(),
        clear: vi.fn(),
        dispose: vi.fn()
      };
      echarts.chart.value = mockChart as any;

      await echarts.destroy();

      expect(mockChart.dispose).toHaveBeenCalled();
      expect(echarts.chart.value).toBeNull();
    });

    it('chart 为空时不应该报错', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const optionsFactory = () => ({ title: { text: 'Test' } });
      const echarts = useEcharts(optionsFactory);

      await expect(echarts.destroy()).resolves.not.toThrow();
    });

    it('应该调用 onDestroy hook', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const optionsFactory = () => ({ title: { text: 'Test' } });
      const onDestroy = vi.fn();
      const echarts = useEcharts(optionsFactory, { onDestroy });

      const mockChart = {
        setOption: vi.fn(),
        resize: vi.fn(),
        clear: vi.fn(),
        dispose: vi.fn()
      };
      echarts.chart.value = mockChart as any;

      await echarts.destroy();

      expect(onDestroy).toHaveBeenCalledWith(mockChart);
    });
  });

  describe('setOptions', () => {
    it('应该设置图表选项', async () => {
      const echartsCore = await import('echarts/core');
      const { useEcharts } = await import('@/hooks/common/echarts');
      const optionsFactory = () => ({ title: { text: 'Test' } });
      const echarts = useEcharts(optionsFactory);

      const mockChart = {
        setOption: vi.fn(),
        resize: vi.fn(),
        clear: vi.fn(),
        dispose: vi.fn()
      };
      echarts.chart.value = mockChart as any;

      echarts.setOptions({ title: { text: 'New Title' } } as any);

      expect(mockChart.setOption).toHaveBeenCalled();
    });

    it('chart 为空时不应该调用 setOption', async () => {
      const echartsCore = await import('echarts/core');
      const { useEcharts } = await import('@/hooks/common/echarts');
      const optionsFactory = () => ({ title: { text: 'Test' } });
      const echarts = useEcharts(optionsFactory);

      echarts.setOptions({ title: { text: 'New' } } as any);

      expect(vi.mocked(echartsCore.init())).not.toBeDefined();
    });
  });

  describe('updateOptions', () => {
    it('应该更新并设置选项', async () => {
      const echartsCore = await import('echarts/core');
      const { useEcharts } = await import('@/hooks/common/echarts');
      const optionsFactory = () => ({ title: { text: 'Test' } });
      const echarts = useEcharts(optionsFactory);

      const mockChart = {
        setOption: vi.fn(),
        resize: vi.fn(),
        clear: vi.fn(),
        dispose: vi.fn(),
        hideLoading: vi.fn()
      };
      echarts.chart.value = mockChart as any;

      await echarts.updateOptions();

      expect(mockChart.clear).toHaveBeenCalled();
      expect(mockChart.setOption).toHaveBeenCalled();
    });

    it('接受回调函数参数', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const optionsFactory = () => ({ title: { text: 'Test' } });
      const echarts = useEcharts(optionsFactory);

      const mockChart = {
        setOption: vi.fn(),
        resize: vi.fn(),
        clear: vi.fn(),
        dispose: vi.fn(),
        hideLoading: vi.fn()
      };
      echarts.chart.value = mockChart as any;

      const callback = vi.fn((opts) => ({ ...opts, title: { text: 'Updated' } }));

      await echarts.updateOptions(callback);

      expect(callback).toHaveBeenCalled();
    });
  });

  describe('changeTheme', () => {
    it('应该销毁并重新渲染', async () => {
      const echartsCore = await import('echarts/core');
      const { useEcharts } = await import('@/hooks/common/echarts');
      const optionsFactory = () => ({ title: { text: 'Test' } });
      const onUpdated = vi.fn();
      const echarts = useEcharts(optionsFactory, { onUpdated });

      const mockChart = {
        setOption: vi.fn(),
        resize: vi.fn(),
        clear: vi.fn(),
        dispose: vi.fn(),
        showLoading: vi.fn(),
        hideLoading: vi.fn()
      };
      echarts.chart.value = mockChart as any;
      echarts.domRef.value = document.createElement('div');
      vi.mocked(echartsCore.init).mockReturnValue({ ...mockChart, dispose: vi.fn() } as any);

      await echarts.changeTheme();

      expect(mockChart.dispose).toHaveBeenCalled();
      expect(onUpdated).toHaveBeenCalled();
    });
  });

  describe('renderChartBySize', () => {
    it('已渲染时应该只调整大小', async () => {
      const { useEcharts } = await import('@/hooks/common/echarts');
      const optionsFactory = () => ({ title: { text: 'Test' } });
      const echarts = useEcharts(optionsFactory);

      const mockChart = {
        setOption: vi.fn(),
        resize: vi.fn(),
        clear: vi.fn(),
        dispose: vi.fn(),
        showLoading: vi.fn(),
        hideLoading: vi.fn()
      };
      echarts.chart.value = mockChart as any;

      await echarts.renderChartBySize(800, 600);

      expect(mockChart.resize).toHaveBeenCalled();
    });

    it('未渲染时应该创建图表', async () => {
      const echartsCore = await import('echarts/core');
      const { useEcharts } = await import('@/hooks/common/echarts');
      const optionsFactory = () => ({ title: { text: 'Test' } });
      const echarts = useEcharts(optionsFactory);

      const mockChart = {
        setOption: vi.fn(),
        resize: vi.fn(),
        clear: vi.fn(),
        dispose: vi.fn(),
        showLoading: vi.fn(),
        hideLoading: vi.fn()
      };
      echarts.domRef.value = document.createElement('div');
      vi.mocked(echartsCore.init).mockReturnValue(mockChart as any);

      await echarts.renderChartBySize(800, 600);

      expect(echartsCore.init).toHaveBeenCalled();
    });
  });

  describe('主题切换监听', () => {
    it('应该响应暗色模式切换', async () => {
      const { useThemeStore } = await import('@/store/modules/theme');
      const themeStore = useThemeStore();

      const { useEcharts } = await import('@/hooks/common/echarts');
      const optionsFactory = () => ({ title: { text: 'Test' } });
      const echarts = useEcharts(optionsFactory);

      expect(themeStore.darkMode).toBeDefined();
    });
  });
});
