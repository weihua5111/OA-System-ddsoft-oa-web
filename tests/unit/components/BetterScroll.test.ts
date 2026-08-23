/**
 * BetterScroll 滚动条组件 测试
 * @author chenweihua
 */
import { describe, it, expect, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import BetterScroll from '@/components/custom/better-scroll.vue';

vi.mock('@vueuse/core', () => ({
  useElementSize: vi.fn(() => ({ width: { value: 100 }, height: { value: 200 } }))
}));

vi.mock('@better-scroll/core', () => ({
  default: vi.fn().mockImplementation(() => ({
    refresh: vi.fn(),
    destroy: vi.fn()
  }))
}));

describe('BetterScroll - 组件挂载', () => {
  it('应该正确挂载组件', () => {
    const wrapper = mount(BetterScroll, {
      props: { options: { scrollY: true } }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('默认插槽内容应该被渲染', () => {
    const wrapper = mount(BetterScroll, {
      props: { options: { scrollY: true } },
      slots: { default: '<div class="slot-content">Scroll Content</div>' }
    });
    expect(wrapper.find('.slot-content').exists()).toBe(true);
  });

  it('组件应该包含正确的类名', () => {
    const wrapper = mount(BetterScroll, {
      props: { options: { scrollY: false } }
    });
    const container = wrapper.find('.h-full.text-left');
    expect(container.exists()).toBe(true);
  });
});

describe('BetterScroll - Props 传递', () => {
  it('应该接受 scrollY: true 选项', () => {
    const wrapper = mount(BetterScroll, {
      props: { options: { scrollY: true } }
    });
    expect(wrapper.props('options').scrollY).toBe(true);
  });

  it('应该接受 scrollY: false 选项', () => {
    const wrapper = mount(BetterScroll, {
      props: { options: { scrollY: false } }
    });
    expect(wrapper.props('options').scrollY).toBe(false);
  });

  it('应该接受其他滚动选项', () => {
    const options = { scrollY: true, scrollX: false, probeType: 3 };
    const wrapper = mount(BetterScroll, {
      props: { options }
    });
    expect(wrapper.props('options').probeType).toBe(3);
  });

  it('options 为空对象时组件应正常挂载', () => {
    const wrapper = mount(BetterScroll, {
      props: { options: {} }
    });
    expect(wrapper.exists()).toBe(true);
    expect(wrapper.props('options')).toEqual({});
  });
});

describe('BetterScroll - 插槽内容', () => {
  it('应该正确渲染默认插槽中的多个子元素', () => {
    const wrapper = mount(BetterScroll, {
      props: { options: { scrollY: true } },
      slots: {
        default: [
          '<div class="item">Item 1</div>',
          '<div class="item">Item 2</div>',
          '<div class="item">Item 3</div>'
        ]
      }
    });
    const items = wrapper.findAll('.item');
    expect(items.length).toBe(3);
  });

  it('应该正确渲染嵌套插槽内容', () => {
    const wrapper = mount(BetterScroll, {
      props: { options: { scrollY: true } },
      slots: {
        default: '<div class="nested"><span>Nested Content</span></div>'
      }
    });
    expect(wrapper.find('.nested span').text()).toBe('Nested Content');
  });
});

describe('BetterScroll - 边界场景', () => {
  it('多次渲染时应保持稳定', () => {
    const wrapper1 = mount(BetterScroll, {
      props: { options: { scrollY: true } }
    });
    const wrapper2 = mount(BetterScroll, {
      props: { options: { scrollY: false } }
    });
    expect(wrapper1.exists()).toBe(true);
    expect(wrapper2.exists()).toBe(true);
    expect(wrapper1.props('options').scrollY).not.toBe(wrapper2.props('options').scrollY);
  });
});
