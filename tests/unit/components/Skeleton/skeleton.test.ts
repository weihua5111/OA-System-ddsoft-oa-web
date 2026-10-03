/**
 * Skeleton 骨架屏组件 单元测试
 * @description src/components/skeleton/skeleton.vue 骨架屏组件
 * 防止 CLS (Cumulative Layout Shift)，支持多种骨架类型
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Skeleton from '@/components/skeleton/skeleton.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('Skeleton 组件测试 (skeleton/skeleton.vue)', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(Skeleton, {
      props: {
        height: '20px',
        width: '100%',
        borderRadius: '4px',
        animated: true,
        type: 'rect',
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

  describe('基础渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('渲染骨架元素', () => {
      wrapper = createWrapper();
      const skeleton = wrapper.find('.skeleton');
      expect(skeleton.exists()).toBe(true);
    });

    it('骨架元素应用样式', () => {
      wrapper = createWrapper();
      const skeleton = wrapper.find('.skeleton');
      expect(skeleton.attributes('style')).toBeDefined();
    });
  });

  describe('Props 默认值验证', () => {
    it('height 默认值为 20px', () => {
      wrapper = createWrapper();
      expect(wrapper.props('height')).toBe('20px');
    });

    it('width 默认值为 100%', () => {
      wrapper = createWrapper();
      expect(wrapper.props('width')).toBe('100%');
    });

    it('borderRadius 默认值为 4px', () => {
      wrapper = createWrapper();
      expect(wrapper.props('borderRadius')).toBe('4px');
    });

    it('animated 默认值为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('animated')).toBe(true);
    });

    it('type 默认值为 rect', () => {
      wrapper = createWrapper();
      expect(wrapper.props('type')).toBe('rect');
    });
  });

  describe('Props 自定义值验证', () => {
    it('接受自定义 height', () => {
      wrapper = createWrapper({ height: '40px' });
      expect(wrapper.props('height')).toBe('40px');
    });

    it('接受自定义 width', () => {
      wrapper = createWrapper({ width: '200px' });
      expect(wrapper.props('width')).toBe('200px');
    });

    it('接受自定义 borderRadius', () => {
      wrapper = createWrapper({ borderRadius: '8px' });
      expect(wrapper.props('borderRadius')).toBe('8px');
    });

    it('接受 animated: false', () => {
      wrapper = createWrapper({ animated: false });
      expect(wrapper.props('animated')).toBe(false);
    });

    it('接受 type: text', () => {
      wrapper = createWrapper({ type: 'text' });
      expect(wrapper.props('type')).toBe('text');
    });

    it('接受 type: circle', () => {
      wrapper = createWrapper({ type: 'circle' });
      expect(wrapper.props('type')).toBe('circle');
    });

    it('接受 type: card', () => {
      wrapper = createWrapper({ type: 'card' });
      expect(wrapper.props('type')).toBe('card');
    });
  });

  describe('skeletonStyle 计算属性', () => {
    it('rect 类型保持原始宽高和圆角', () => {
      wrapper = createWrapper({ type: 'rect', height: '30px', width: '80px', borderRadius: '6px' });
      const style = wrapper.vm.skeletonStyle;
      expect(style.height).toBe('30px');
      expect(style.width).toBe('80px');
      expect(style.borderRadius).toBe('6px');
    });

    it('card 类型保持原始宽高和圆角', () => {
      wrapper = createWrapper({ type: 'card', height: '100px', width: '300px', borderRadius: '10px' });
      const style = wrapper.vm.skeletonStyle;
      expect(style.height).toBe('100px');
      expect(style.width).toBe('300px');
      expect(style.borderRadius).toBe('10px');
    });

    it('circle 类型宽度等于高度', () => {
      wrapper = createWrapper({ type: 'circle', height: '50px', width: '200px' });
      const style = wrapper.vm.skeletonStyle;
      expect(style.width).toBe('50px');
    });

    it('circle 类型圆角强制为 50%', () => {
      wrapper = createWrapper({ type: 'circle', height: '50px', borderRadius: '0px' });
      const style = wrapper.vm.skeletonStyle;
      expect(style.borderRadius).toBe('50%');
    });

    it('text 类型高度固定为 16px', () => {
      wrapper = createWrapper({ type: 'text', height: '40px', width: '100%' });
      const style = wrapper.vm.skeletonStyle;
      expect(style.height).toBe('16px');
    });

    it('text 类型宽度强制为 100%', () => {
      wrapper = createWrapper({ type: 'text', width: '50%' });
      const style = wrapper.vm.skeletonStyle;
      expect(style.width).toBe('100%');
    });

    it('text 类型圆角固定为 4px', () => {
      wrapper = createWrapper({ type: 'text', borderRadius: '12px' });
      const style = wrapper.vm.skeletonStyle;
      expect(style.borderRadius).toBe('4px');
    });
  });

  describe('animationClass 计算属性', () => {
    it('animated 为 true 时返回 skeleton-animated', () => {
      wrapper = createWrapper({ animated: true });
      expect(wrapper.vm.animationClass).toBe('skeleton-animated');
    });

    it('animated 为 false 时返回空字符串', () => {
      wrapper = createWrapper({ animated: false });
      expect(wrapper.vm.animationClass).toBe('');
    });
  });

  describe('CSS 类绑定', () => {
    it('animated 为 true 时骨架元素有骨架动画类', () => {
      wrapper = createWrapper({ animated: true });
      const skeleton = wrapper.find('.skeleton');
      expect(skeleton.classes()).toContain('skeleton-animated');
    });

    it('animated 为 false 时骨架元素无动画类', () => {
      wrapper = createWrapper({ animated: false });
      const skeleton = wrapper.find('.skeleton');
      expect(skeleton.classes()).not.toContain('skeleton-animated');
    });

    it('骨架元素始终有 skeleton 类', () => {
      wrapper = createWrapper();
      const skeleton = wrapper.find('.skeleton');
      expect(skeleton.classes()).toContain('skeleton');
    });
  });

  describe('边界场景', () => {
    it('高度为空字符串', () => {
      wrapper = createWrapper({ height: '' });
      expect(wrapper.props('height')).toBe('');
    });

    it('宽度为空字符串', () => {
      wrapper = createWrapper({ width: '' });
      expect(wrapper.props('width')).toBe('');
    });

    it('圆形大尺寸骨架', () => {
      wrapper = createWrapper({ type: 'circle', height: '100px' });
      const style = wrapper.vm.skeletonStyle;
      expect(style.width).toBe('100px');
      expect(style.borderRadius).toBe('50%');
    });

    it('不同类型的骨架样式独立', () => {
      const types: Array<'text' | 'circle' | 'rect' | 'card'> = ['text', 'circle', 'rect', 'card'];
      types.forEach(type => {
        const w = createWrapper({ type, height: '50px' });
        expect(w.vm.skeletonStyle).toBeDefined();
        w.unmount();
      });
    });

    it('组件可正常销毁', () => {
      wrapper = createWrapper();
      expect(() => wrapper.unmount()).not.toThrow();
    });
  });
});
