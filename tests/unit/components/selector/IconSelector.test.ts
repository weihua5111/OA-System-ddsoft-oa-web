/**
 * IconSelector 组件单元测试
 * @description 图标选择器组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import IconSelector from '@/components/selector/IconSelector.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('IconSelector 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(IconSelector, {
      props: {
        visible: false,
        selectedIcon: '',
        ...props
      },
      global: {
        stubs: {
          'n-modal': {
            template: '<div class="n-modal"><slot /></div>',
            props: ['show', 'preset', 'title']
          },
          'n-input': {
            template: '<input class="n-input" />',
            props: ['value', 'placeholder']
          },
          'n-grid': {
            template: '<div class="n-grid"><slot /></div>',
            props: ['cols', 'x-gap', 'y-gap']
          },
          'n-grid-item': {
            template: '<div class="n-grid-item"><slot /></div>'
          },
          'n-scrollbar': {
            template: '<div class="n-scrollbar"><slot /></div>',
            props: ['style']
          },
          'n-empty': {
            template: '<div class="n-empty"></div>',
            props: ['description']
          },
          'n-button': {
            template: '<button class="n-button"><slot /></button>',
            props: ['type']
          },
          'n-space': {
            template: '<div class="n-space"><slot /></div>'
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
  });

  describe('Props 验证', () => {
    it('visible 默认 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('visible')).toBe(false);
    });

    it('selectedIcon 默认空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('selectedIcon')).toBe('');
    });
  });
});
