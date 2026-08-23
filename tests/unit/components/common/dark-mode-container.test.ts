/**
 * DarkModeContainer 组件单元测试
 * @description 暗黑模式容器组件
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mount, VueWrapper } from '@vue/test-utils';

import DarkModeContainer from '@/components/common/dark-mode-container.vue';

describe('DarkModeContainer 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(DarkModeContainer, {
      props: {
        inverted: false,
        ...props
      }
    });
  };

  beforeEach(() => {
    // No mocks needed
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('渲染测试', () => {
    it('组件正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('渲染 div 元素', () => {
      wrapper = createWrapper();
      expect(wrapper.find('div').exists()).toBe(true);
    });

    it('渲染插槽内容', () => {
      wrapper = mount(
        DarkModeContainer,
        {
          slots: {
            default: '<span>测试内容</span>'
          }
        }
      );
      expect(wrapper.text()).toContain('测试内容');
    });
  });

  describe('Props 验证', () => {
    it('inverted 默认 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('inverted')).toBe(false);
    });

    it('inverted 设置为 true', () => {
      wrapper = createWrapper({ inverted: true });
      expect(wrapper.props('inverted')).toBe(true);
    });
  });

  describe('样式类', () => {
    it('基础样式类存在', () => {
      wrapper = createWrapper();
      const el = wrapper.find('.bg-container');
      expect(el.exists()).toBe(true);
    });

    it('inverted 为 false 时无反转样式', () => {
      wrapper = createWrapper({ inverted: false });
      expect(wrapper.find('.bg-inverted').exists()).toBe(false);
    });

    it('inverted 为 true 时有反转样式', () => {
      wrapper = createWrapper({ inverted: true });
      expect(wrapper.find('.bg-inverted').exists()).toBe(true);
    });
  });

  describe('插槽测试', () => {
    it('默认插槽渲染', () => {
      wrapper = mount(
        DarkModeContainer,
        {
          slots: {
            default: '<p>插槽内容</p>'
          }
        }
      );
      expect(wrapper.find('p').exists()).toBe(true);
    });
  });

  describe('边界条件', () => {
    it('无 props 时正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });
  });
});
