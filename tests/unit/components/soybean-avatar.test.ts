/**
 * SoybeanAvatar 组件单元测试
 * @description 大豆头像组件测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SoybeanAvatar from '@/components/custom/soybean-avatar.vue';

describe('SoybeanAvatar 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = () => {
    return mount(SoybeanAvatar, {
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

    it('头像容器渲染', () => {
      wrapper = createWrapper();
      const container = wrapper.find('.size-72px');
      expect(container.exists()).toBe(true);
    });

    it('图片元素渲染', () => {
      wrapper = createWrapper();
      const img = wrapper.find('img');
      expect(img.exists()).toBe(true);
    });

    it('图片路径正确', () => {
      wrapper = createWrapper();
      const img = wrapper.find('img');
      expect(img.attributes('src')).toContain('soybean.jpg');
    });
  });

  describe('样式验证', () => {
    it('圆形样式', () => {
      wrapper = createWrapper();
      const container = wrapper.find('.rd-1\\/2');
      expect(container.exists()).toBe(true);
    });
  });

  describe('边界条件', () => {
    it('无 props 默认渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('img').exists()).toBe(true);
    });
  });

  describe('异步加载/请求', () => {
    it('组件名称正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.$options.name).toBe('SoybeanAvatar');
    });
  });
});
