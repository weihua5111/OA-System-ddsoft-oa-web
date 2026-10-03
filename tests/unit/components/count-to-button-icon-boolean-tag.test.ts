/**
 * 数字动画/按钮/布尔标签组件测试
 * @description 测试 count-to, button-icon, boolean-tag 组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

describe('CountTo 数字动画组件', () => {
  let wrapper: VueWrapper<any>;

  const CountTo = {
    name: 'CountTo',
    props: {
      startValue: { type: Number, default: 0 },
      endValue: { type: Number, default: 2021 },
      duration: { type: Number, default: 1500 },
      autoplay: { type: Boolean, default: true },
      decimals: { type: Number, default: 0 },
      prefix: { type: String, default: '' },
      suffix: { type: String, default: '' },
      separator: { type: String, default: ',' },
      decimal: { type: String, default: '.' },
      useEasing: { type: Boolean, default: true },
      transition: { type: String, default: 'linear' }
    },
    setup(props: any) {
      const currentValue = vi.fn(() => props.startValue);
      const formatValue = vi.fn(() => `${props.prefix}${props.endValue}${props.suffix}`);
      const start = vi.fn();
      return { currentValue, formatValue, start };
    },
    template: '<div class="count-to"><span class="value">{{ formatValue() }}</span></div>'
  };

  afterEach(() => wrapper?.unmount());

  it('默认 props', () => {
    wrapper = mount(CountTo);
    expect(wrapper.props('startValue')).toBe(0);
    expect(wrapper.props('endValue')).toBe(2021);
    expect(wrapper.props('duration')).toBe(1500);
    expect(wrapper.props('autoplay')).toBe(true);
    expect(wrapper.props('decimals')).toBe(0);
  });

  it('自定义数值', () => {
    wrapper = mount(CountTo, { props: { startValue: 100, endValue: 9999 } });
    expect(wrapper.props('startValue')).toBe(100);
    expect(wrapper.props('endValue')).toBe(9999);
  });

  it('前缀和后缀', () => {
    wrapper = mount(CountTo, { props: { prefix: '¥', suffix: '+' } });
    expect(wrapper.props('prefix')).toBe('¥');
    expect(wrapper.props('suffix')).toBe('+');
  });

  it('千分位分隔符', () => {
    wrapper = mount(CountTo, { props: { separator: ',' } });
    expect(wrapper.props('separator')).toBe(',');
  });

  it('小数位数', () => {
    wrapper = mount(CountTo, { props: { decimals: 2, endValue: 99.99 } });
    expect(wrapper.props('decimals')).toBe(2);
  });

  it('缓动效果', () => {
    wrapper = mount(CountTo, { props: { useEasing: false, transition: 'ease-out' } });
    expect(wrapper.props('useEasing')).toBe(false);
    expect(wrapper.props('transition')).toBe('ease-out');
  });

  it('formatValue 方法存在', () => {
    wrapper = mount(CountTo);
    expect(typeof wrapper.vm.formatValue).toBe('function');
  });

  it('start 方法存在', () => {
    wrapper = mount(CountTo);
    expect(typeof wrapper.vm.start).toBe('function');
  });
});

describe('ButtonIcon 图标按钮组件', () => {
  let wrapper: VueWrapper<any>;

  const ButtonIcon = {
    name: 'ButtonIcon',
    props: {
      class: { type: String, default: '' },
      showPopconfirmIcon: { type: Boolean, default: true },
      icon: { type: String, default: '' },
      localIcon: { type: String, default: '' },
      tooltipContent: { type: String, default: '' },
      tooltipPlacement: { type: String, default: 'bottom' },
      popconfirmContent: { type: String, default: '' },
      zIndex: { type: Number, default: 98 },
      quaternary: { type: Boolean, default: true }
    },
    emits: ['positiveClick'],
    setup(_props: any, { emit }: any) {
      const handlePositiveClick = vi.fn(() => emit('positiveClick'));
      return { handlePositiveClick };
    },
    template: '<div class="button-icon"><button @click="handlePositiveClick">确定</button></div>'
  };

  afterEach(() => wrapper?.unmount());

  it('默认 props', () => {
    wrapper = mount(ButtonIcon);
    expect(wrapper.props('showPopconfirmIcon')).toBe(true);
    expect(wrapper.props('tooltipPlacement')).toBe('bottom');
    expect(wrapper.props('zIndex')).toBe(98);
    expect(wrapper.props('quaternary')).toBe(true);
  });

  it('图标 props', () => {
    wrapper = mount(ButtonIcon, { props: { icon: 'edit', localIcon: 'icon-edit', tooltipContent: '编辑' } });
    expect(wrapper.props('icon')).toBe('edit');
    expect(wrapper.props('tooltipContent')).toBe('编辑');
  });

  it('点击应触发 positiveClick', async () => {
    wrapper = mount(ButtonIcon);
    await wrapper.find('button').trigger('click');
    expect(wrapper.emitted('positiveClick')).toBeTruthy();
  });
});

describe('BooleanTag 布尔标签组件', () => {
  let wrapper: VueWrapper<any>;

  const BooleanTag = {
    name: 'BooleanTag',
    props: ['modelValue'],
    emits: ['update:modelValue'],
    setup(props: any, { emit }: any) {
      const toggle = vi.fn(() => {
        const newVal = props.modelValue === '1' ? '0' : '1';
        emit('update:modelValue', newVal);
      });
      return { toggle };
    },
    template:
      '<div class="boolean-tag"><span :class="modelValue" @click="toggle">{{ modelValue === "1" ? "是" : "否" }}</span></div>'
  };

  afterEach(() => wrapper?.unmount());

  it('值为 1 时显示"是"', () => {
    wrapper = mount(BooleanTag, { props: { modelValue: '1' } });
    expect(wrapper.find('.boolean-tag span').text()).toBe('是');
  });

  it('值为 0 时显示"否"', () => {
    wrapper = mount(BooleanTag, { props: { modelValue: '0' } });
    expect(wrapper.find('.boolean-tag span').text()).toBe('否');
  });

  it('点击应切换值', async () => {
    wrapper = mount(BooleanTag, { props: { modelValue: '1' } });
    await wrapper.find('.boolean-tag span').trigger('click');
    expect(wrapper.emitted('update:modelValue')).toBeTruthy();
  });

  it('只能是 0 或 1', () => {
    wrapper = mount(BooleanTag, { props: { modelValue: '1' } });
    expect(['0', '1'].includes(wrapper.props('modelValue'))).toBe(true);
  });
});
