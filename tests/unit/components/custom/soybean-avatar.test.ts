/**
 * SoybeanAvatar 大豆头像组件 测试
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SoybeanAvatar from '@/components/custom/soybean-avatar.vue';

describe('SoybeanAvatar', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(SoybeanAvatar, { props });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('组件挂载', () => {
    it('应该正确挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('应该包含头像容器', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.size-72px').exists()).toBe(true);
    });

    it('应该包含 img 元素', () => {
      wrapper = createWrapper();
      expect(wrapper.find('img').exists()).toBe(true);
    });
  });

  describe('img 元素属性', () => {
    it('img 应使用正确的类', () => {
      wrapper = createWrapper();
      const img = wrapper.find('img');
      expect(img.classes()).toContain('size-full');
    });
  });

  describe('边界条件', () => {
    it('无 props 时正常渲染', () => {
      wrapper = createWrapper({});
      expect(wrapper.exists()).toBe(true);
    });
  });
});
