/**
 * FullScreen 组件单元测试
 * @description 全屏切换按钮组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FullScreen from '@/components/common/full-screen.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('FullScreen 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(FullScreen, {
      props: {
        full: false,
        ...props
      },
      global: {
        stubs: {
          'button-icon': {
            template: '<div class="button-icon"><slot /></div>',
            props: ['tooltipContent']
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

    it('渲染 ButtonIcon', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.button-icon').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('full 默认 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('full')).toBe(false);
    });

    it('full 为 true', () => {
      wrapper = createWrapper({ full: true });
      expect(wrapper.props('full')).toBe(true);
    });
  });
});
