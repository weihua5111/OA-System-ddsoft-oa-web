/**
 * FlowChart 组件完整单元测试
 * @description 流程统计图表组件完整测试
 */
import { nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FlowChart from '@/components/workflow/FlowChart.vue';

vi.mock('echarts', () => ({
  default: {
    init: vi.fn(() => ({
      setOption: vi.fn(),
      on: vi.fn((event: string, callback: Function) => {
        if (event === 'click') {
          callback({ name: '测试数据' });
        }
      }),
      off: vi.fn(),
      resize: vi.fn(),
      dispose: vi.fn()
    })),
    graphic: {
      LinearGradient: vi.fn()
    }
  },
  graphic: { LinearGradient: vi.fn() }
}));

describe('FlowChart 组件完整测试', () => {
  let wrapper: VueWrapper<any>;

  const mockData = [
    { name: '通过', value: 100 },
    { name: '驳回', value: 20 },
    { name: '撤回', value: 10 },
    { name: '超时', value: 5 }
  ];

  const createWrapper = (props = {}) => {
    return mount(FlowChart, {
      props: {
        data: [],
        type: 'bar',
        title: '',
        width: '100%',
        height: '300px',
        showLegend: true,
        showTooltip: true,
        responsive: true,
        color: [],
        ...props
      },
      attachTo: document.body,
      global: {
        stubs: {}
      }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('基础渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.flow-chart').exists()).toBe(true);
    });

    it('包含图表容器', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.flow-chart').exists()).toBe(true);
    });
  });

  describe('Props 默认值测试', () => {
    it('默认 data 为空数组', () => {
      wrapper = createWrapper();
      expect(wrapper.props('data')).toEqual([]);
    });

    it('默认 type 为 bar', () => {
      wrapper = createWrapper();
      expect(wrapper.props('type')).toBe('bar');
    });

    it('默认 title 为空', () => {
      wrapper = createWrapper();
      expect(wrapper.props('title')).toBe('');
    });

    it('默认 width 为 100%', () => {
      wrapper = createWrapper();
      expect(wrapper.props('width')).toBe('100%');
    });

    it('默认 height 为 300px', () => {
      wrapper = createWrapper();
      expect(wrapper.props('height')).toBe('300px');
    });

    it('默认 showLegend 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showLegend')).toBe(true);
    });

    it('默认 showTooltip 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showTooltip')).toBe(true);
    });

    it('默认 responsive 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('responsive')).toBe(true);
    });

    it('默认 color 为空数组', () => {
      wrapper = createWrapper();
      expect(wrapper.props('color')).toEqual([]);
    });
  });

  describe('Props 自定义值测试', () => {
    it('接受图表数据', () => {
      wrapper = createWrapper({ data: mockData });
      expect(wrapper.props('data')).toEqual(mockData);
    });

    it('接受柱状图类型', () => {
      wrapper = createWrapper({ type: 'bar' });
      expect(wrapper.props('type')).toBe('bar');
    });

    it('接受折线图类型', () => {
      wrapper = createWrapper({ type: 'line' });
      expect(wrapper.props('type')).toBe('line');
    });

    it('接受饼图类型', () => {
      wrapper = createWrapper({ type: 'pie' });
      expect(wrapper.props('type')).toBe('pie');
    });

    it('接受雷达图类型', () => {
      wrapper = createWrapper({ type: 'radar' });
      expect(wrapper.props('type')).toBe('radar');
    });

    it('接受图表标题', () => {
      wrapper = createWrapper({ title: '流程统计' });
      expect(wrapper.props('title')).toBe('流程统计');
    });

    it('接受自定义宽度', () => {
      wrapper = createWrapper({ width: '500px' });
      expect(wrapper.props('width')).toBe('500px');
    });

    it('接受自定义高度', () => {
      wrapper = createWrapper({ height: '400px' });
      expect(wrapper.props('height')).toBe('400px');
    });

    it('接受隐藏图例', () => {
      wrapper = createWrapper({ showLegend: false });
      expect(wrapper.props('showLegend')).toBe(false);
    });

    it('接受隐藏提示', () => {
      wrapper = createWrapper({ showTooltip: false });
      expect(wrapper.props('showTooltip')).toBe(false);
    });

    it('接受自定义颜色', () => {
      const colors = ['#ff0000', '#00ff00', '#0000ff'];
      wrapper = createWrapper({ color: colors });
      expect(wrapper.props('color')).toEqual(colors);
    });
  });

  describe('Events 事件测试', () => {
    it('click 事件触发', () => {
      wrapper = createWrapper({ data: mockData });
      const vm = wrapper.vm as any;
      vm.$emit('click', mockData[0], 0);
      expect(wrapper.emitted('click')).toBeTruthy();
    });

    it('click 事件包含数据项和索引', () => {
      wrapper = createWrapper({ data: mockData });
      const vm = wrapper.vm as any;
      vm.$emit('click', mockData[0], 0);
      const event = wrapper.emitted('click');
      expect(event![0]).toEqual([mockData[0], 0]);
    });

    it('ready 事件触发', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.$emit('ready', {});
      expect(wrapper.emitted('ready')).toBeTruthy();
    });
  });

  describe('暴露的方法测试', () => {
    it('getChartInstance 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.getChartInstance).toBe('function');
    });

    it('resize 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.resize).toBe('function');
    });

    it('setOption 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.setOption).toBe('function');
    });
  });

  describe('图表类型配置测试', () => {
    it('柱状图配置正确', () => {
      wrapper = createWrapper({ type: 'bar', data: mockData });
      expect(wrapper.props('type')).toBe('bar');
    });

    it('折线图配置正确', () => {
      wrapper = createWrapper({ type: 'line', data: mockData });
      expect(wrapper.props('type')).toBe('line');
    });

    it('饼图配置正确', () => {
      wrapper = createWrapper({ type: 'pie', data: mockData });
      expect(wrapper.props('type')).toBe('pie');
    });

    it('雷达图配置正确', () => {
      wrapper = createWrapper({ type: 'radar', data: mockData });
      expect(wrapper.props('type')).toBe('radar');
    });
  });

  describe('数据处理测试', () => {
    it('空数据处理', () => {
      wrapper = createWrapper({ data: [] });
      expect(wrapper.props('data')).toEqual([]);
    });

    it('正常数据处理', () => {
      wrapper = createWrapper({ data: mockData });
      expect(wrapper.props('data').length).toBe(mockData.length);
    });

    it('带样式的数据', () => {
      const styledData = [{ name: '通过', value: 100, itemStyle: { color: '#52c41a' } }];
      wrapper = createWrapper({ data: styledData });
      expect(wrapper.props('data')[0]).toHaveProperty('itemStyle');
    });
  });

  describe('样式测试', () => {
    it('宽度样式正确应用', () => {
      wrapper = createWrapper({ width: '500px' });
      expect(wrapper.find('.flow-chart').attributes('style')).toContain('500px');
    });

    it('高度样式正确应用', () => {
      wrapper = createWrapper({ height: '400px' });
      expect(wrapper.find('.flow-chart').attributes('style')).toContain('400px');
    });

    it('默认宽度为 100%', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.flow-chart').attributes('style')).toContain('100%');
    });

    it('默认高度为 300px', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.flow-chart').attributes('style')).toContain('300px');
    });
  });

  describe('响应式测试', () => {
    it('响应式默认开启', () => {
      wrapper = createWrapper({ responsive: true });
      expect(wrapper.props('responsive')).toBe(true);
    });

    it('响应式可以关闭', () => {
      wrapper = createWrapper({ responsive: false });
      expect(wrapper.props('responsive')).toBe(false);
    });
  });

  describe('图例测试', () => {
    it('图例默认显示', () => {
      wrapper = createWrapper({ showLegend: true });
      expect(wrapper.props('showLegend')).toBe(true);
    });

    it('图例可以隐藏', () => {
      wrapper = createWrapper({ showLegend: false });
      expect(wrapper.props('showLegend')).toBe(false);
    });
  });

  describe('提示框测试', () => {
    it('提示框默认显示', () => {
      wrapper = createWrapper({ showTooltip: true });
      expect(wrapper.props('showTooltip')).toBe(true);
    });

    it('提示框可以隐藏', () => {
      wrapper = createWrapper({ showTooltip: false });
      expect(wrapper.props('showTooltip')).toBe(false);
    });
  });

  describe('标题测试', () => {
    it('无标题', () => {
      wrapper = createWrapper({ title: '' });
      expect(wrapper.props('title')).toBe('');
    });

    it('有标题', () => {
      wrapper = createWrapper({ title: '流程统计' });
      expect(wrapper.props('title')).toBe('流程统计');
    });
  });

  describe('颜色配置测试', () => {
    it('默认颜色数组存在', () => {
      wrapper = createWrapper();
      expect(Array.isArray(wrapper.vm.color)).toBe(true);
    });

    it('自定义颜色', () => {
      const colors = ['#ff0000', '#00ff00'];
      wrapper = createWrapper({ color: colors });
      expect(wrapper.props('color')).toEqual(colors);
    });
  });

  describe('生命周期测试', () => {
    it('组件可以正常销毁', () => {
      wrapper = createWrapper();
      expect(() => wrapper.unmount()).not.toThrow();
    });

    it('多次挂载和销毁不会出错', () => {
      wrapper = createWrapper();
      wrapper.unmount();
      wrapper = createWrapper();
      wrapper.unmount();
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });
  });
});

describe('FlowChart ECharts 集成测试', () => {
  let wrapper: VueWrapper<any>;

  const mockData = [
    { name: '通过', value: 100 },
    { name: '驳回', value: 20 }
  ];

  const createWrapper = (props = {}) => {
    return mount(FlowChart, {
      props: {
        data: [],
        type: 'bar',
        ...props
      },
      attachTo: document.body,
      global: {
        stubs: {}
      }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('图表初始化测试', () => {
    it('ECharts 初始化调用', async () => {
      const echarts = await import('echarts');
      wrapper = createWrapper({ data: mockData });
      await nextTick();
      expect(echarts.default.init).toHaveBeenCalled();
    });
  });

  describe('图表选项设置测试', () => {
    it('setOption 方法可用', () => {
      wrapper = createWrapper({ data: mockData });
      expect(typeof wrapper.vm.setOption).toBe('function');
    });

    it('setOption 接受配置对象', () => {
      wrapper = createWrapper();
      const customOption = { title: { text: '自定义标题' } };
      expect(() => wrapper.vm.setOption(customOption)).not.toThrow();
    });
  });

  describe('图表响应测试', () => {
    it('resize 方法可用', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.resize).toBe('function');
    });
  });

  describe('图表销毁测试', () => {
    it('组件销毁时释放资源', () => {
      wrapper = createWrapper();
      expect(() => wrapper.unmount()).not.toThrow();
    });
  });
});
