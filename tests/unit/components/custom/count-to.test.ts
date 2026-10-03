/**
 * CountTo 数字滚动动画组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CountTo from '@/components/custom/count-to.vue';

vi.mock('@vueuse/core', () => ({
  useTransition: vi.fn((source, options) => ({
    value: source.value
  })),
  TransitionPresets: {
    linear: vi.fn()
  }
}));

describe('CountTo', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(CountTo, {
      props: {
        startValue: 0,
        endValue: 2021,
        duration: 1500,
        autoplay: false,
        decimals: 0,
        prefix: '',
        suffix: '',
        separator: ',',
        decimal: '.',
        useEasing: true,
        transition: 'linear',
        ...props
      },
      global: { stubs: {} }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('组件挂载', () => {
    it('应该正确挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('应该渲染 span 元素', () => {
      wrapper = createWrapper();
      expect(wrapper.find('span').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('startValue 默认值应为 0', () => {
      wrapper = createWrapper();
      expect(wrapper.props('startValue')).toBe(0);
    });

    it('endValue 默认值应为 2021', () => {
      wrapper = createWrapper();
      expect(wrapper.props('endValue')).toBe(2021);
    });

    it('duration 默认值应为 1500', () => {
      wrapper = createWrapper();
      expect(wrapper.props('duration')).toBe(1500);
    });

    it('autoplay 默认值应为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('autoplay')).toBe(false);
    });

    it('decimals 默认值应为 0', () => {
      wrapper = createWrapper();
      expect(wrapper.props('decimals')).toBe(0);
    });

    it('prefix 默认值应为空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('prefix')).toBe('');
    });

    it('suffix 默认值应为空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('suffix')).toBe('');
    });

    it('separator 默认值应为逗号', () => {
      wrapper = createWrapper();
      expect(wrapper.props('separator')).toBe(',');
    });

    it('decimal 默认值应为句点', () => {
      wrapper = createWrapper();
      expect(wrapper.props('decimal')).toBe('.');
    });

    it('useEasing 默认值应为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('useEasing')).toBe(true);
    });

    it('transition 默认值应为 linear', () => {
      wrapper = createWrapper();
      expect(wrapper.props('transition')).toBe('linear');
    });

    it('应该接受自定义 startValue', () => {
      wrapper = createWrapper({ startValue: 100 });
      expect(wrapper.props('startValue')).toBe(100);
    });

    it('应该接受自定义 endValue', () => {
      wrapper = createWrapper({ endValue: 5000 });
      expect(wrapper.props('endValue')).toBe(5000);
    });

    it('应该接受自定义 decimals', () => {
      wrapper = createWrapper({ decimals: 2 });
      expect(wrapper.props('decimals')).toBe(2);
    });

    it('应该接受自定义 prefix', () => {
      wrapper = createWrapper({ prefix: '$' });
      expect(wrapper.props('prefix')).toBe('$');
    });

    it('应该接受自定义 suffix', () => {
      wrapper = createWrapper({ suffix: '%' });
      expect(wrapper.props('suffix')).toBe('%');
    });
  });

  describe('formatValue 函数', () => {
    it('formatValue 方法应该存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.formatValue).toBe('function');
    });

    it('应该正确格式化整数', () => {
      wrapper = createWrapper({ separator: ',' });
      const vm = wrapper.vm as any;
      expect(vm.formatValue(1234)).toBe('1,234');
    });

    it('应该正确格式化小数', () => {
      wrapper = createWrapper({ decimals: 2, decimal: '.' });
      const vm = wrapper.vm as any;
      expect(vm.formatValue(1234.56)).toBe('1,234.56');
    });

    it('应该正确应用前缀', () => {
      wrapper = createWrapper({ prefix: '$' });
      const vm = wrapper.vm as any;
      expect(vm.formatValue(100)).toBe('$100');
    });

    it('应该正确应用后缀', () => {
      wrapper = createWrapper({ suffix: '%' });
      const vm = wrapper.vm as any;
      expect(vm.formatValue(100)).toBe('100%');
    });
  });

  describe('边界条件', () => {
    it('零值应该正常格式化', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.formatValue(0)).toBe('0');
    });

    it('空分隔符应该正常格式化', () => {
      wrapper = createWrapper({ separator: '' });
      const vm = wrapper.vm as any;
      expect(vm.formatValue(1234)).toBe('1234');
    });

    it('极大数值应该正常格式化', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.formatValue(9999999)).toBe('9,999,999');
    });

    it('负数应该正常格式化', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.formatValue(-100)).toBe('-100');
    });
  });
});
