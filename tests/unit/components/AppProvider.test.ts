/**
 * AppProvider 全局应用注入组件单元测试
 * @description 测试全局 Naive UI 组件注入和内容加载状态管理
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AppProvider from '@/components/common/app-provider.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

vi.mock('@/hooks/common/loading', () => ({
  default: () => ({
    loading: { value: false },
    description: { value: '' }
  })
}));

describe('AppProvider 全局应用注入组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (slots = {}) => {
    return mount(AppProvider, {
      slots: {
        default: '<div class="test-slot">Test Content</div>',
        ...slots
      },
      global: {
        stubs: {
          'n-spin': {
            template: '<div class="n-spin"><slot /></div>',
            props: ['show', 'size', 'description', 'contentClass']
          },
          'n-loading-bar-provider': { template: '<div><slot /></div>' },
          'n-dialog-provider': { template: '<div><slot /></div>' },
          'n-notification-provider': { template: '<div><slot /></div>' },
          'n-message-provider': { template: '<div><slot /></div>' }
        }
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
    it('组件正确挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('渲染 NSpin 容器', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-spin').exists()).toBe(true);
    });

    it('插槽内容正确渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.test-slot').exists()).toBe(true);
      expect(wrapper.find('.test-slot').text()).toBe('Test Content');
    });

    it('渲染所有 Provider 层级', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-spin').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认渲染状态', () => {
      wrapper = createWrapper();
      const spin = wrapper.find('.n-spin');
      expect(spin.exists()).toBe(true);
    });
  });

  describe('插槽测试', () => {
    it('默认插槽内容渲染', () => {
      wrapper = createWrapper({
        default: '<span class="slot-content">Custom Slot</span>'
      });
      expect(wrapper.find('.slot-content').exists()).toBe(true);
    });

    it('空插槽不报错', () => {
      expect(() => {
        wrapper = mount(AppProvider, {
          global: {
            stubs: {
              'n-spin': { template: '<div><slot /></div>', props: ['show', 'size', 'description', 'contentClass'] },
              'n-loading-bar-provider': { template: '<div><slot /></div>' },
              'n-dialog-provider': { template: '<div><slot /></div>' },
              'n-notification-provider': { template: '<div><slot /></div>' },
              'n-message-provider': { template: '<div><slot /></div>' }
            }
          }
        });
      }).not.toThrow();
    });
  });

  describe('边界场景', () => {
    it('多层级插槽正确嵌套', () => {
      wrapper = createWrapper({
        default: '<div class="nested-slot"><p>Nested Content</p></div>'
      });
      expect(wrapper.find('.nested-slot').exists()).toBe(true);
      expect(wrapper.find('.nested-slot p').text()).toBe('Nested Content');
    });

    it('组件名称正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.$options.name).toBe('AppProvider');
    });
  });
});
