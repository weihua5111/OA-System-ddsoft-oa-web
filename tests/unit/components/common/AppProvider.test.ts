/**
 * AppProvider 组件单元测试
 * @description 应用全局上下文提供者
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AppProvider from '@/components/common/app-provider.vue';

vi.mock('@/hooks/common/loading', () => ({
  default: () => ({
    loading: { value: false },
    description: { value: '' }
  })
}));

describe('AppProvider 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}, slots = {}) => {
    return mount(AppProvider, {
      props,
      slots: {
        default: () => '<div class="slot-content"></div>',
        ...slots
      },
      global: {
        stubs: {
          'n-spin': {
            template: '<div class="n-spin"><slot /></div>',
            props: ['show', 'size', 'description']
          },
          'n-loading-bar-provider': {
            template: '<div class="n-loading-bar-provider"><slot /></div>'
          },
          'n-dialog-provider': {
            template: '<div class="n-dialog-provider"><slot /></div>'
          },
          'n-notification-provider': {
            template: '<div class="n-notification-provider"><slot /></div>'
          },
          'n-message-provider': {
            template: '<div class="n-message-provider"><slot /></div>'
          }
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

  describe('基础渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('渲染 NSpin', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-spin').exists()).toBe(true);
    });

    it('渲染 Provider 层级', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-loading-bar-provider').exists()).toBe(true);
      expect(wrapper.find('.n-dialog-provider').exists()).toBe(true);
      expect(wrapper.find('.n-notification-provider').exists()).toBe(true);
      expect(wrapper.find('.n-message-provider').exists()).toBe(true);
    });

    it('渲染默认插槽内容', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.slot-content').exists()).toBe(true);
    });
  });

  describe('样式测试', () => {
    it('包含 h-full 类', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.h-full').exists()).toBe(true);
    });
  });
});
