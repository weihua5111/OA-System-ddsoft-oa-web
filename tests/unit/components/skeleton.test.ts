/**
 * Skeleton 组件单元测试
 * @description 骨架屏组件测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Skeleton from '@/components/Skeleton/skeleton.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('Skeleton 组件测试', () => {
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

  describe('渲染测试', () => {
    it('正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('骨架元素渲染', () => {
      wrapper = createWrapper();
      const skeleton = wrapper.find('.skeleton');
      expect(skeleton.exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('height')).toBe('20px');
      expect(wrapper.props('width')).toBe('100%');
      expect(wrapper.props('type')).toBe('rect');
    });

    it('自定义 props', () => {
      wrapper = createWrapper({
        height: '40px',
        width: '50%',
        type: 'circle'
      });
      expect(wrapper.props('height')).toBe('40px');
      expect(wrapper.props('width')).toBe('50%');
      expect(wrapper.props('type')).toBe('circle');
    });
  });

  describe('样式生成', () => {
    it('圆形骨架宽度等于高度', () => {
      wrapper = createWrapper({ type: 'circle', height: '50px' });
      const vm = wrapper.vm as any;
      expect(vm.skeletonStyle.width).toBe('50px');
    });

    it('圆形骨架圆角为50%', () => {
      wrapper = createWrapper({ type: 'circle', height: '50px' });
      const vm = wrapper.vm as any;
      expect(vm.skeletonStyle.borderRadius).toBe('50%');
    });

    it('文本骨架高度固定', () => {
      wrapper = createWrapper({ type: 'text', height: '50px' });
      const vm = wrapper.vm as any;
      expect(vm.skeletonStyle.height).toBe('16px');
    });
  });

  describe('边界条件', () => {
    it('rect 类型保持原始样式', () => {
      wrapper = createWrapper({ type: 'rect', height: '30px', width: '80px' });
      const vm = wrapper.vm as any;
      expect(vm.skeletonStyle.height).toBe('30px');
      expect(vm.skeletonStyle.width).toBe('80px');
    });
  });

  describe('条件渲染', () => {
    it('动画样式启用', () => {
      wrapper = createWrapper({ animated: true });
      const vm = wrapper.vm as any;
      expect(vm.animationClass).toBe('skeleton-animated');
    });

    it('动画样式禁用', () => {
      wrapper = createWrapper({ animated: false });
      const vm = wrapper.vm as any;
      expect(vm.animationClass).toBe('');
    });
  });

  describe('异步加载/请求', () => {
    it('skeletonStyle 计算属性', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.skeletonStyle).toBe('object');
    });
  });
});
