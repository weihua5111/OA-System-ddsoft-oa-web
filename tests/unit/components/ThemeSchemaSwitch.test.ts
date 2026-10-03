/**
 * ThemeSchemaSwitch 主题切换组件 测试
 * @author chenweihua
 */
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import ThemeSchemaSwitch from '@/components/common/theme-schema-switch.vue';

vi.mock('@/locales', () => ({
  $t: vi.fn((key: string) => key)
}));

describe('ThemeSchemaSwitch - 组件挂载', () => {
  it('应该正确挂载组件', () => {
    const wrapper = mount(ThemeSchemaSwitch, {
      props: { themeSchema: 'light' }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('应该包含按钮图标区域', () => {
    const wrapper = mount(ThemeSchemaSwitch, {
      props: { themeSchema: 'light' }
    });
    expect(wrapper.html()).toContain('material-symbols:sunny');
  });
});

describe('ThemeSchemaSwitch - Props 传递', () => {
  it('应该接受 light 主题', () => {
    const wrapper = mount(ThemeSchemaSwitch, {
      props: { themeSchema: 'light' }
    });
    expect(wrapper.props('themeSchema')).toBe('light');
  });

  it('应该接受 dark 主题', () => {
    const wrapper = mount(ThemeSchemaSwitch, {
      props: { themeSchema: 'dark' }
    });
    expect(wrapper.props('themeSchema')).toBe('dark');
  });

  it('应该接受 auto 主题', () => {
    const wrapper = mount(ThemeSchemaSwitch, {
      props: { themeSchema: 'auto' }
    });
    expect(wrapper.props('themeSchema')).toBe('auto');
  });

  it('showTooltip 默认值应为 true', () => {
    const wrapper = mount(ThemeSchemaSwitch, {
      props: { themeSchema: 'light' }
    });
    expect(wrapper.props('showTooltip')).toBe(true);
  });

  it('tooltipPlacement 默认值应为 bottom', () => {
    const wrapper = mount(ThemeSchemaSwitch, {
      props: { themeSchema: 'light' }
    });
    expect(wrapper.props('tooltipPlacement')).toBe('bottom');
  });

  it('应该接受自定义 tooltipPlacement', () => {
    const wrapper = mount(ThemeSchemaSwitch, {
      props: { themeSchema: 'light', tooltipPlacement: 'top' }
    });
    expect(wrapper.props('tooltipPlacement')).toBe('top');
  });

  it('showTooltip: false 时不应显示提示内容', () => {
    const wrapper = mount(ThemeSchemaSwitch, {
      props: { themeSchema: 'light', showTooltip: false }
    });
    expect(wrapper.vm.tooltipContent).toBe('');
  });
});

describe('ThemeSchemaSwitch - 事件触发', () => {
  it('switch 事件应触发 handleSwitch 方法', async () => {
    const wrapper = mount(ThemeSchemaSwitch, {
      props: { themeSchema: 'light' }
    });
    await wrapper.vm.handleSwitch();
    expect(wrapper.emitted('switch')).toBeTruthy();
  });
});

describe('ThemeSchemaSwitch - 插槽内容', () => {
  it('light 主题应包含 sunny 图标', () => {
    const wrapper = mount(ThemeSchemaSwitch, {
      props: { themeSchema: 'light' }
    });
    expect(wrapper.html()).toContain('material-symbols:sunny');
  });

  it('dark 主题应使用 nightlight-rounded 图标', () => {
    const wrapper = mount(ThemeSchemaSwitch, {
      props: { themeSchema: 'dark' }
    });
    expect(wrapper.vm.icon).toBe('material-symbols:nightlight-rounded');
  });

  it('auto 主题应使用 hdr-auto 图标', () => {
    const wrapper = mount(ThemeSchemaSwitch, {
      props: { themeSchema: 'auto' }
    });
    expect(wrapper.vm.icon).toBe('material-symbols:hdr-auto');
  });
});

describe('ThemeSchemaSwitch - 异常与边界场景', () => {
  it('handleSwitch 方法应正确执行', () => {
    const wrapper = mount(ThemeSchemaSwitch, {
      props: { themeSchema: 'light' }
    });
    expect(() => wrapper.vm.handleSwitch()).not.toThrow();
  });

  it('所有主题类型应映射正确的图标', () => {
    const schemes: Array<'light' | 'dark' | 'auto'> = ['light', 'dark', 'auto'];
    const expectedIcons = {
      light: 'material-symbols:sunny',
      dark: 'material-symbols:nightlight-rounded',
      auto: 'material-symbols:hdr-auto'
    };
    schemes.forEach(scheme => {
      const wrapper = mount(ThemeSchemaSwitch, {
        props: { themeSchema: scheme }
      });
      expect(wrapper.vm.icon).toBe(expectedIcons[scheme]);
    });
  });

  it('showTooltip 为 true 时 tooltipContent 应为国际化 key', () => {
    const wrapper = mount(ThemeSchemaSwitch, {
      props: { themeSchema: 'light', showTooltip: true }
    });
    expect(wrapper.vm.tooltipContent).toBe('icon.themeSchema');
  });

  it('组件未抛出错误时应正常渲染', () => {
    const wrapper = mount(ThemeSchemaSwitch, {
      props: { themeSchema: 'light' }
    });
    expect(wrapper.html()).toBeDefined();
    expect(typeof wrapper.html()).toBe('string');
  });
});
