/**
 * DebounceButton (index) 组件单元测试
 * @description 防抖按钮组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DebounceButton from '@/components/common/DebounceButton/index.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('DebounceButton (index) 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(DebounceButton, {
      props: {
        loading: false,
        disabled: false,
        ...props
      },
      global: {
        stubs: {
          'n-button': {
            template: '<button class="n-button"><slot /></button>',
            props: ['loading', 'disabled', 'type']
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

    it('渲染 NButton', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-button').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('loading 默认 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('loading')).toBe(false);
    });

    it('disabled 默认 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('disabled')).toBe(false);
    });

    it('接受 loading 为 true', () => {
      wrapper = createWrapper({ loading: true });
      expect(wrapper.props('loading')).toBe(true);
    });

    it('接受 disabled 为 true', () => {
      wrapper = createWrapper({ disabled: true });
      expect(wrapper.props('disabled')).toBe(true);
    });
  });
});
