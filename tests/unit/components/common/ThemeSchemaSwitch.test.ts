/**
 * ThemeSchemaSwitch 组件单元测试
 * @description 主题模式切换组件测试，支持亮色/暗色/自动模式切换
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ThemeSchemaSwitch from '@/components/common/theme-schema-switch.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

vi.mock('@/components/common/ButtonIcon/index.vue', () => ({
  default: {
    name: 'ButtonIcon',
    props: ['icon', 'tooltipContent', 'tooltipPlacement'],
    template: '<button class="button-icon" @click="$emit(\'click\')"><slot /></button>',
    emits: ['click']
  }
}));

describe('ThemeSchemaSwitch 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(ThemeSchemaSwitch, {
      props: {
        themeSchema: 'light',
        showTooltip: true,
        tooltipPlacement: 'bottom',
        ...props
      },
      global: {
        stubs: {
          'icon-material-symbols-sunny': {
            name: 'IconMaterialSymbolsSunny',
            template: '<span class="icon-sunny"></span>'
          },
          'icon-material-symbols-nightlight-rounded': {
            name: 'IconMaterialSymbolsNightlightRounded',
            template: '<span class="icon-dark"></span>'
          },
          'icon-material-symbols-hdr-auto': {
            name: 'IconMaterialSymbolsHdrAuto',
            template: '<span class="icon-auto"></span>'
          }
        }
      }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('基础渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('包含按钮图标组件', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.button-icon').exists()).toBe(true);
    });
  });

  describe('Props 默认值测试', () => {
    it('默认 showTooltip 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showTooltip')).toBe(true);
    });

    it('默认 tooltipPlacement 为 bottom', () => {
      wrapper = createWrapper();
      expect(wrapper.props('tooltipPlacement')).toBe('bottom');
    });
  });

  describe('Props 自定义值测试', () => {
    it('接受 themeSchema=light 显示太阳图标', () => {
      wrapper = createWrapper({ themeSchema: 'light' });
      const buttonIcon = wrapper.findComponent({ name: 'ButtonIcon' });
      expect(buttonIcon.props('icon')).toBe('material-symbols:sunny');
    });

    it('接受 themeSchema=dark 显示月亮图标', () => {
      wrapper = createWrapper({ themeSchema: 'dark' });
      const buttonIcon = wrapper.findComponent({ name: 'ButtonIcon' });
      expect(buttonIcon.props('icon')).toBe('material-symbols:nightlight-rounded');
    });

    it('接受 themeSchema=auto 显示自动图标', () => {
      wrapper = createWrapper({ themeSchema: 'auto' });
      const buttonIcon = wrapper.findComponent({ name: 'ButtonIcon' });
      expect(buttonIcon.props('icon')).toBe('material-symbols:hdr-auto');
    });

    it('接受 showTooltip=false 隐藏工具提示', () => {
      wrapper = createWrapper({ showTooltip: false });
      const buttonIcon = wrapper.findComponent({ name: 'ButtonIcon' });
      expect(buttonIcon.props('tooltipContent')).toBe('');
    });

    it('接受 tooltipPlacement 自定义位置', () => {
      wrapper = createWrapper({ tooltipPlacement: 'top' });
      const buttonIcon = wrapper.findComponent({ name: 'ButtonIcon' });
      expect(buttonIcon.props('tooltipPlacement')).toBe('top');
    });
  });

  describe('Events 事件测试', () => {
    it('点击按钮触发 switch 事件', async () => {
      wrapper = createWrapper();
      const buttonIcon = wrapper.findComponent({ name: 'ButtonIcon' });
      await buttonIcon.trigger('click');
      expect(wrapper.emitted('switch')).toBeTruthy();
    });

    it('switch 事件只触发一次', async () => {
      wrapper = createWrapper();
      const buttonIcon = wrapper.findComponent({ name: 'ButtonIcon' });
      await buttonIcon.trigger('click');
      const events = wrapper.emitted('switch');
      expect(events).toHaveLength(1);
    });
  });

  describe('工具提示内容测试', () => {
    it('showTooltip 为 true 时显示国际化提示', () => {
      wrapper = createWrapper({ showTooltip: true });
      const buttonIcon = wrapper.findComponent({ name: 'ButtonIcon' });
      expect(buttonIcon.props('tooltipContent')).toBe('icon.themeSchema');
    });
  });

  describe('生命周期测试', () => {
    it('组件可以正常销毁', () => {
      wrapper = createWrapper();
      expect(() => wrapper.unmount()).not.toThrow();
    });
  });
});
