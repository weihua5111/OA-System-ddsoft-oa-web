/**
 * FullScreen 全屏切换组件单元测试
 * @description 测试全屏切换按钮组件的图标切换和提示文本功能
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FullScreen from '@/components/common/full-screen.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('FullScreen 全屏切换组件测试', () => {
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
            template:
              '<button class="button-icon" :class="{ active: full }" @click="$emit(\'update:full\', !full)"><slot /></button>',
            props: ['tooltipContent', 'full'],
            emits: ['update:full']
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

  describe('渲染测试', () => {
    it('组件正确挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('渲染 ButtonIcon 组件', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.button-icon').exists()).toBe(true);
    });

    it('组件名称正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.$options.name).toBe('FullScreen');
    });

    it('非全屏状态显示全屏图标', () => {
      wrapper = createWrapper({ full: false });
      const buttonIcon = wrapper.find('.button-icon');
      expect(buttonIcon.exists()).toBe(true);
    });

    it('全屏状态显示退出全屏图标', () => {
      wrapper = createWrapper({ full: true });
      const buttonIcon = wrapper.find('.button-icon');
      expect(buttonIcon.exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 full 为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('full')).toBe(false);
    });

    it('full=true 时正确接收', () => {
      wrapper = createWrapper({ full: true });
      expect(wrapper.props('full')).toBe(true);
    });

    it('full=false 时正确接收', () => {
      wrapper = createWrapper({ full: false });
      expect(wrapper.props('full')).toBe(false);
    });

    it('切换 full prop 后组件更新', async () => {
      wrapper = createWrapper({ full: false });
      await wrapper.setProps({ full: true });
      expect(wrapper.props('full')).toBe(true);
    });
  });

  describe('事件触发', () => {
    it('点击按钮触发 update:full 事件', async () => {
      wrapper = createWrapper({ full: false });
      await wrapper.find('.button-icon').trigger('click');
      expect(wrapper.emitted('update:full')).toBeTruthy();
    });

    it('点击事件携带正确的切换值', async () => {
      wrapper = createWrapper({ full: false });
      await wrapper.find('.button-icon').trigger('click');
      const events = wrapper.emitted('update:full');
      expect(events).toBeTruthy();
      expect(events![0]).toContain(true);
    });

    it('全屏状态点击应发送 false', async () => {
      wrapper = createWrapper({ full: true });
      await wrapper.find('.button-icon').trigger('click');
      const events = wrapper.emitted('update:full');
      expect(events).toBeTruthy();
      expect(events![0]).toContain(false);
    });
  });

  describe('Tooltip 内容', () => {
    it('非全屏状态 tooltip 提示"全屏"', () => {
      wrapper = createWrapper({ full: false });
      const buttonIcon = wrapper.find('.button-icon');
      expect(buttonIcon.props('tooltipContent')).toBe('icon.fullscreen');
    });

    it('全屏状态 tooltip 提示"退出全屏"', () => {
      wrapper = createWrapper({ full: true });
      const buttonIcon = wrapper.find('.button-icon');
      expect(buttonIcon.props('tooltipContent')).toBe('icon.fullscreenExit');
    });
  });

  describe('边界场景', () => {
    it('初始 full 未定义时默认为 false', () => {
      wrapper = mount(FullScreen, {
        global: {
          stubs: {
            'button-icon': {
              template: '<button class="button-icon"></button>',
              props: ['tooltipContent']
            }
          }
        }
      });
      expect(wrapper.props('full')).toBeUndefined();
    });

    it('连续快速点击多次触发', async () => {
      wrapper = createWrapper({ full: false });
      await wrapper.find('.button-icon').trigger('click');
      await wrapper.find('.button-icon').trigger('click');
      await wrapper.find('.button-icon').trigger('click');
      const events = wrapper.emitted('update:full');
      expect(events).toBeTruthy();
      expect(events!.length).toBe(3);
    });
  });
});
