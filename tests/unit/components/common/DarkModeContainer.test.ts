/**
 * DarkModeContainer 组件单元测试
 * @description 暗色模式容器组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DarkModeContainer from '@/components/common/dark-mode-container.vue';

describe('DarkModeContainer 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}, slots = {}) => {
    return mount(DarkModeContainer, {
      props: {
        inverted: false,
        ...props
      },
      slots: {
        default: () => '<div class="slot-content"></div>',
        ...slots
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

    it('渲染插槽内容', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.slot-content').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('inverted 默认 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('inverted')).toBe(false);
    });

    it('inverted 为 true 时应用 bg-inverted 类', () => {
      wrapper = createWrapper({ inverted: true });
      expect(wrapper.find('.bg-inverted').exists()).toBe(true);
    });

    it('inverted 为 false 时不应用 bg-inverted 类', () => {
      wrapper = createWrapper({ inverted: false });
      expect(wrapper.find('.bg-inverted').exists()).toBe(false);
    });
  });

  describe('样式类测试', () => {
    it('包含 bg-container 类', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.bg-container').exists()).toBe(true);
    });

    it('包含 text-base-text 类', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.text-base-text').exists()).toBe(true);
    });

    it('包含 transition-300 类', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.transition-300').exists()).toBe(true);
    });
  });
});
