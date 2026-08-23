/**
 * PinToggler - 固定切换器组件测试
 * @author chenweihua
 */
import { describe, it, expect } from 'vitest';
import { mount } from '@vue/test-utils';
import PinToggler from '@/components/common/pin-toggler.vue';

describe('PinToggler - 组件挂载', () => {
  it('应该正确挂载组件', () => {
    const wrapper = mount(PinToggler, {
      global: {
        stubs: {
          ButtonIcon: true,
          SvgIcon: true
        }
      }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('默认 props 应该有正确的初始值', () => {
    const wrapper = mount(PinToggler, {
      global: { stubs: { ButtonIcon: true, SvgIcon: true } }
    });
    expect(wrapper.props('pin')).toBe(false);
  });
});

describe('PinToggler - Props 传递', () => {
  it('应该正确接收 pin prop 为 true', () => {
    const wrapper = mount(PinToggler, {
      props: { pin: true },
      global: { stubs: { ButtonIcon: true, SvgIcon: true } }
    });
    expect(wrapper.props('pin')).toBe(true);
  });

  it('应该正确接收 pin prop 为 false', () => {
    const wrapper = mount(PinToggler, {
      props: { pin: false },
      global: { stubs: { ButtonIcon: true, SvgIcon: true } }
    });
    expect(wrapper.props('pin')).toBe(false);
  });

  it('应该正确接收 pin prop 为 undefined', () => {
    const wrapper = mount(PinToggler, {
      global: { stubs: { ButtonIcon: true, SvgIcon: true } }
    });
    expect(wrapper.props('pin')).toBeUndefined();
  });
});

describe('PinToggler - 状态计算', () => {
  it('pin 为 false 时应该显示 mdi-pin 图标', () => {
    const wrapper = mount(PinToggler, {
      props: { pin: false },
      global: { stubs: { ButtonIcon: true, SvgIcon: true } }
    });
    expect(wrapper.vm.icon).toBe('mdi-pin');
  });

  it('pin 为 true 时应该显示 mdi-pin-off 图标', () => {
    const wrapper = mount(PinToggler, {
      props: { pin: true },
      global: { stubs: { ButtonIcon: true, SvgIcon: true } }
    });
    expect(wrapper.vm.icon).toBe('mdi-pin-off');
  });
});

describe('PinToggler - 边界场景', () => {
  it('pin 为 undefined 时应该默认为 mdi-pin', () => {
    const wrapper = mount(PinToggler, {
      global: { stubs: { ButtonIcon: true, SvgIcon: true } }
    });
    expect(wrapper.vm.icon).toBe('mdi-pin');
  });

  it('组件应该包含 ButtonIcon 子组件', () => {
    const wrapper = mount(PinToggler, {
      global: { stubs: { ButtonIcon: true, SvgIcon: true } }
    });
    expect(wrapper.findComponent({ name: 'ButtonIcon' }).exists()).toBe(true);
  });

  it('组件应该包含 SvgIcon 子组件', () => {
    const wrapper = mount(PinToggler, {
      global: { stubs: { ButtonIcon: true, SvgIcon: true } }
    });
    expect(wrapper.findComponent({ name: 'SvgIcon' }).exists()).toBe(true);
  });
});
