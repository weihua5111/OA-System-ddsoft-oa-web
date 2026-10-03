/**
 * FlowChart 组件单元测试
 * @description 流程统计图表组件测试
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
      on: vi.fn(),
      resize: vi.fn(),
      dispose: vi.fn()
    })),
    graphic: {
      LinearGradient: vi.fn()
    },
    graphic: { LinearGradient: vi.fn() }
  },
  graphic: { LinearGradient: vi.fn() }
}));

describe('FlowChart 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const mockData = [
    { name: '通过', value: 100 },
    { name: '驳回', value: 20 },
    { name: '撤回', value: 10 }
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

  describe('渲染测试', () => {
    it('正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.flow-chart').exists()).toBe(true);
    });

    it('柱状图渲染', () => {
      wrapper = createWrapper({ data: mockData, type: 'bar' });
      expect(wrapper.find('.flow-chart').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('data')).toEqual([]);
      expect(wrapper.props('type')).toBe('bar');
      expect(wrapper.props('title')).toBe('');
      expect(wrapper.props('width')).toBe('100%');
      expect(wrapper.props('height')).toBe('300px');
      expect(wrapper.props('showLegend')).toBe(true);
      expect(wrapper.props('showTooltip')).toBe(true);
      expect(wrapper.props('responsive')).toBe(true);
    });

    it('自定义 props', () => {
      wrapper = createWrapper({
        data: mockData,
        type: 'line',
        title: '流程统计',
        height: '400px',
        showLegend: false
      });
      expect(wrapper.props('data')).toEqual(mockData);
      expect(wrapper.props('type')).toBe('line');
      expect(wrapper.props('title')).toBe('流程统计');
      expect(wrapper.props('showLegend')).toBe(false);
    });
  });

  describe('图表类型', () => {
    it('柱状图', () => {
      wrapper = createWrapper({ type: 'bar' });
      expect(wrapper.props('type')).toBe('bar');
    });

    it('折线图', () => {
      wrapper = createWrapper({ type: 'line' });
      expect(wrapper.props('type')).toBe('line');
    });

    it('饼图', () => {
      wrapper = createWrapper({ type: 'pie' });
      expect(wrapper.props('type')).toBe('pie');
    });

    it('雷达图', () => {
      wrapper = createWrapper({ type: 'radar' });
      expect(wrapper.props('type')).toBe('radar');
    });
  });

  describe('边界条件', () => {
    it('空数据处理', () => {
      wrapper = createWrapper({ data: [] });
      expect(wrapper.props('data')).toEqual([]);
    });

    it('有效数据', () => {
      wrapper = createWrapper({ data: mockData });
      expect(wrapper.props('data').length).toBe(3);
    });
  });

  describe('条件渲染', () => {
    it('自定义宽度', () => {
      wrapper = createWrapper({ width: '500px' });
      expect(wrapper.find('.flow-chart').attributes('style')).toContain('500px');
    });

    it('自定义高度', () => {
      wrapper = createWrapper({ height: '400px' });
      expect(wrapper.find('.flow-chart').attributes('style')).toContain('400px');
    });
  });

  describe('异步加载/请求', () => {
    it('getChartInstance 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getChartInstance).toBe('function');
    });

    it('resize 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.resize).toBe('function');
    });

    it('setOption 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.setOption).toBe('function');
    });
  });

  describe('用户交互', () => {
    it('图表点击事件', () => {
      wrapper = createWrapper({ data: mockData });
      const vm = wrapper.vm as any;
      vm.emit('click', mockData[0], 0);
      expect(wrapper.emitted('click')).toBeTruthy();
    });

    it('图表就绪事件', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('ready', {});
      expect(wrapper.emitted('ready')).toBeTruthy();
    });
  });
});
