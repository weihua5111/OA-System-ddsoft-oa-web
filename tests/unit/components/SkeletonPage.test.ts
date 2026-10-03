/**
 * SkeletonPage 组件单元测试
 * @description 骨架屏页面组件测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SkeletonPage from '@/components/Skeleton/SkeletonPage.vue';

vi.mock('@/components/Skeleton/skeleton.vue', () => ({
  default: {
    name: 'Skeleton',
    template: '<div class="skeleton-mock"></div>',
    props: ['type', 'height', 'width', 'borderRadius', 'animated']
  }
}));

describe('SkeletonPage 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(SkeletonPage, {
      props: {
        loading: false,
        rows: 4,
        showAvatar: false,
        showActions: false,
        skeletonHeight: '16px',
        ...props
      },
      global: { stubs: {} }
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
      wrapper = createWrapper({ loading: false });
      expect(wrapper.exists()).toBe(true);
    });
    it('加载状态渲染骨架屏', () => {
      wrapper = createWrapper({ loading: true });
      expect(wrapper.find('.skeleton-page').exists()).toBe(true);
    });
    it('非加载状态渲染插槽内容', () => {
      wrapper = createWrapper({ loading: false });
      expect(wrapper.find('.skeleton-page').exists()).toBe(false);
    });
  });

  describe('Props 验证', () => {
    it('默认 Props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('loading')).toBe(false);
      expect(wrapper.props('rows')).toBe(4);
      expect(wrapper.props('showAvatar')).toBe(false);
      expect(wrapper.props('showActions')).toBe(false);
    });
    it('自定义 Props', () => {
      wrapper = createWrapper({ loading: true, rows: 6, showAvatar: true, showActions: true });
      expect(wrapper.props('loading')).toBe(true);
      expect(wrapper.props('rows')).toBe(6);
      expect(wrapper.props('showAvatar')).toBe(true);
      expect(wrapper.props('showActions')).toBe(true);
    });
  });

  describe('行骨架生成', () => {
    it('默认生成4行', () => {
      wrapper = createWrapper({ loading: true });
      const vm = wrapper.vm as any;
      expect(vm.rowList.length).toBe(4);
    });
    it('自定义行数', () => {
      wrapper = createWrapper({ loading: true, rows: 8 });
      const vm = wrapper.vm as any;
      expect(vm.rowList.length).toBe(8);
    });
    it('行数从0开始', () => {
      wrapper = createWrapper({ loading: true, rows: 3 });
      const vm = wrapper.vm as any;
      expect(vm.rowList[0]).toBe(0);
    });
  });

  describe('条件渲染', () => {
    it('showAvatar 为 true 时渲染头像骨架', () => {
      wrapper = createWrapper({ loading: true, showAvatar: true });
      expect(wrapper.find('.skeleton-card__header').exists()).toBe(true);
    });
    it('showAvatar 为 false 时不渲染头像骨架', () => {
      wrapper = createWrapper({ loading: true, showAvatar: false });
      expect(wrapper.find('.skeleton-card__header').exists()).toBe(false);
    });
    it('showActions 为 true 时渲染操作按钮骨架', () => {
      wrapper = createWrapper({ loading: true, showActions: true });
      expect(wrapper.find('.skeleton-card__footer').exists()).toBe(true);
    });
    it('showActions 为 false 时不渲染操作按钮骨架', () => {
      wrapper = createWrapper({ loading: true, showActions: false });
      expect(wrapper.find('.skeleton-card__footer').exists()).toBe(false);
    });
  });

  describe('边界条件', () => {
    it('rows 为 0 时不渲染行', () => {
      wrapper = createWrapper({ loading: true, rows: 0 });
      const vm = wrapper.vm as any;
      expect(vm.rowList.length).toBe(0);
    });
    it('rows 为 1 时渲染一行', () => {
      wrapper = createWrapper({ loading: true, rows: 1 });
      const vm = wrapper.vm as any;
      expect(vm.rowList.length).toBe(1);
    });
  });
});
