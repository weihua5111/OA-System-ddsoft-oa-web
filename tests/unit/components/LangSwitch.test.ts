/**
 * LangSwitch 语言切换组件单元测试
 * @description 测试语言切换下拉组件的选项渲染和切换事件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LangSwitch from '@/components/common/lang-switch.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('LangSwitch 语言切换组件测试', () => {
  let wrapper: VueWrapper<any>;

  const mockLangOptions: App.I18n.LangOption[] = [
    { key: 'zh-CN', label: '简体中文' },
    { key: 'en-US', label: 'English' }
  ];

  const createWrapper = (props = {}) => {
    return mount(LangSwitch, {
      props: {
        lang: 'zh-CN',
        langOptions: mockLangOptions,
        showTooltip: true,
        ...props
      },
      global: {
        stubs: {
          'button-icon': {
            template: '<div class="button-icon"><slot /></div>',
            props: ['tooltipContent', 'tooltipPlacement']
          },
          'svg-icon': { template: '<span class="svg-icon">{{ icon }}</span>', props: ['icon'] },
          'n-dropdown': {
            template: '<div class="n-dropdown"><slot /></div>',
            props: ['value', 'options', 'trigger'],
            emits: ['select']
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

    it('渲染 NDropdown 组件', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-dropdown').exists()).toBe(true);
    });

    it('渲染语言图标', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.svg-icon').exists()).toBe(true);
    });

    it('组件名称正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.$options.name).toBe('LangSwitch');
    });
  });

  describe('Props 验证', () => {
    it('默认 lang', () => {
      wrapper = createWrapper({ lang: 'zh-CN' });
      expect(wrapper.props('lang')).toBe('zh-CN');
    });

    it('默认 langOptions', () => {
      wrapper = createWrapper();
      expect(wrapper.props('langOptions')).toEqual(mockLangOptions);
    });

    it('默认 showTooltip 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showTooltip')).toBe(true);
    });

    it('showTooltip=false 正确接收', () => {
      wrapper = createWrapper({ showTooltip: false });
      expect(wrapper.props('showTooltip')).toBe(false);
    });

    it('自定义语言选项', () => {
      const customOptions: App.I18n.LangOption[] = [{ key: 'ja-JP', label: '日本語' }];
      wrapper = createWrapper({ langOptions: customOptions });
      expect(wrapper.props('langOptions')).toEqual(customOptions);
    });
  });

  describe('dropdownOptions 计算属性', () => {
    it('添加底部边距到非末项', () => {
      wrapper = createWrapper();
      const options = wrapper.vm.dropdownOptions;
      expect(options[0].props?.class).toBe('mb-1');
    });

    it('最后一项无额外边距', () => {
      wrapper = createWrapper();
      const options = wrapper.vm.dropdownOptions;
      expect(options[options.length - 1].props?.class).toBeUndefined();
    });

    it('单项选项无样式类', () => {
      const singleOption: App.I18n.LangOption[] = [{ key: 'zh-CN', label: '简体中文' }];
      wrapper = createWrapper({ langOptions: singleOption });
      const options = wrapper.vm.dropdownOptions;
      expect(options[0].props?.class).toBeUndefined();
    });
  });

  describe('tooltipContent 计算属性', () => {
    it('showTooltip=true 返回翻译文本', () => {
      wrapper = createWrapper({ showTooltip: true });
      expect(wrapper.vm.tooltipContent).toBe('icon.lang');
    });

    it('showTooltip=false 返回空字符串', () => {
      wrapper = createWrapper({ showTooltip: false });
      expect(wrapper.vm.tooltipContent).toBe('');
    });
  });

  describe('事件触发', () => {
    it('changeLang 事件正确触发', () => {
      wrapper = createWrapper();
      wrapper.vm.changeLang('en-US');
      expect(wrapper.emitted('changeLang')).toBeTruthy();
    });

    it('changeLang 事件携带正确的语言值', () => {
      wrapper = createWrapper();
      wrapper.vm.changeLang('en-US');
      const events = wrapper.emitted('changeLang');
      expect(events![0]).toContain('en-US');
    });

    it('切换到不同语言', () => {
      wrapper = createWrapper({ lang: 'zh-CN' });
      wrapper.vm.changeLang('en-US');
      const events = wrapper.emitted('changeLang');
      expect(events![0]).toContain('en-US');
    });
  });

  describe('边界场景', () => {
    it('空 langOptions 不报错', () => {
      expect(() => {
        wrapper = createWrapper({ langOptions: [] });
      }).not.toThrow();
    });

    it('未知语言值仍能渲染', () => {
      wrapper = createWrapper({ lang: 'unknown' });
      expect(wrapper.props('lang')).toBe('unknown');
    });

    it('语言切换保持当前语言不变（组件内部不修改 prop）', () => {
      wrapper = createWrapper({ lang: 'zh-CN' });
      wrapper.vm.changeLang('en-US');
      expect(wrapper.props('lang')).toBe('zh-CN');
    });

    it('三语言选项场景', () => {
      const tripleOptions: App.I18n.LangOption[] = [
        { key: 'zh-CN', label: '简体中文' },
        { key: 'en-US', label: 'English' },
        { key: 'ja-JP', label: '日本語' }
      ];
      wrapper = createWrapper({ langOptions: tripleOptions });
      const options = wrapper.vm.dropdownOptions;
      expect(options.length).toBe(3);
      expect(options[0].props?.class).toBe('mb-1');
      expect(options[1].props?.class).toBe('mb-1');
      expect(options[2].props?.class).toBeUndefined();
    });
  });
});
