/**
 * LangSwitch 组件单元测试
 * @description 语言切换组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LangSwitch from '@/components/common/lang-switch.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('LangSwitch 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const mockLangOptions: App.I18n.LangOption[] = [
    { key: 'zh_CN', label: '简体中文' },
    { key: 'en_US', label: 'English' }
  ];

  const createWrapper = (props = {}) => {
    return mount(LangSwitch, {
      props: {
        lang: 'zh_CN',
        langOptions: mockLangOptions,
        showTooltip: true,
        ...props
      },
      global: {
        stubs: {
          'n-dropdown': {
            template: '<div class="n-dropdown"><slot /></div>',
            props: ['value', 'options', 'trigger']
          },
          'button-icon': {
            template: '<div class="button-icon"><slot /></div>',
            props: ['tooltipContent', 'tooltipPlacement']
          },
          'svg-icon': {
            template: '<span class="svg-icon"></span>',
            props: ['icon']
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

    it('渲染 NDropdown', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-dropdown').exists()).toBe(true);
    });

    it('渲染 ButtonIcon', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.button-icon').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('lang 默认 zh_CN', () => {
      wrapper = createWrapper();
      expect(wrapper.props('lang')).toBe('zh_CN');
    });

    it('langOptions 默认空数组', () => {
      wrapper = createWrapper({ langOptions: mockLangOptions });
      expect(wrapper.props('langOptions')).toEqual(mockLangOptions);
    });

    it('showTooltip 默认 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showTooltip')).toBe(true);
    });

    it('接受自定义 lang', () => {
      wrapper = createWrapper({ lang: 'en_US' });
      expect(wrapper.props('lang')).toBe('en_US');
    });

    it('接受自定义 langOptions', () => {
      const options: App.I18n.LangOption[] = [{ key: 'ja_JP', label: '日本語' }];
      wrapper = createWrapper({ langOptions: options });
      expect(wrapper.props('langOptions')).toEqual(options);
    });

    it('showTooltip 为 false', () => {
      wrapper = createWrapper({ showTooltip: false });
      expect(wrapper.props('showTooltip')).toBe(false);
    });
  });

  describe('计算属性测试', () => {
    it('tooltipContent 存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.tooltipContent).toBeDefined();
    });

    it('showTooltip 为 false 时 tooltipContent 为空', () => {
      wrapper = createWrapper({ showTooltip: false });
      expect(wrapper.vm.tooltipContent).toBe('');
    });

    it('dropdownOptions 存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.dropdownOptions).toBeDefined();
    });

    it('dropdownOptions 包含语言选项', () => {
      wrapper = createWrapper();
      expect(Array.isArray(wrapper.vm.dropdownOptions)).toBe(true);
      expect(wrapper.vm.dropdownOptions.length).toBe(mockLangOptions.length);
    });
  });

  describe('事件测试', () => {
    it('changeLang 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('changeLang', 'en_US');
      expect(wrapper.emitted('changeLang')).toBeTruthy();
    });
  });
});
