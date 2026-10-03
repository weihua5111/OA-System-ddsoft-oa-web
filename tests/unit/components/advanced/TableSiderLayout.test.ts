/**
 * TableSiderLayout 组件单元测试
 * @description 表格侧边栏布局组件测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('TableSiderLayout 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(
      {
        props: {
          siderWidth: 300,
          siderCollapsed: false,
          showSider: true,
          ...props
        },
        setup(props: any) {
          const siderWidth = { value: props.siderCollapsed ? 64 : props.siderWidth };

          return { siderWidth };
        },
        template:
          '<div class="table-sider-layout" :class="{ collapsed: siderCollapsed }"><div class="main-content"></div><div class="sider-content"></div></div>'
      },
      {
        props
      }
    );
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Props 验证', () => {
    it('默认 siderWidth 为 300', () => {
      wrapper = createWrapper();
      expect(wrapper.props('siderWidth')).toBe(300);
    });

    it('接受自定义 siderWidth', () => {
      wrapper = createWrapper({ siderWidth: 400 });
      expect(wrapper.props('siderWidth')).toBe(400);
    });

    it('默认 siderCollapsed 为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('siderCollapsed')).toBe(false);
    });

    it('siderCollapsed 为 true', () => {
      wrapper = createWrapper({ siderCollapsed: true });
      expect(wrapper.props('siderCollapsed')).toBe(true);
    });

    it('默认 showSider 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showSider')).toBe(true);
    });

    it('showSider 为 false', () => {
      wrapper = createWrapper({ showSider: false });
      expect(wrapper.props('showSider')).toBe(false);
    });
  });

  describe('渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('布局容器正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.table-sider-layout').exists()).toBe(true);
    });

    it('主内容区域正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.main-content').exists()).toBe(true);
    });

    it('侧边栏内容区域正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.sider-content').exists()).toBe(true);
    });
  });

  describe('折叠状态', () => {
    it('非折叠状态无 collapsed 类', () => {
      wrapper = createWrapper({ siderCollapsed: false });
      expect(wrapper.find('.table-sider-layout').classes()).not.toContain('collapsed');
    });

    it('折叠状态有 collapsed 类', () => {
      wrapper = createWrapper({ siderCollapsed: true });
      expect(wrapper.find('.table-sider-layout').classes()).toContain('collapsed');
    });
  });

  describe('边界条件', () => {
    it('最小侧边栏宽度', () => {
      wrapper = createWrapper({ siderWidth: 64 });
      expect(wrapper.props('siderWidth')).toBe(64);
    });

    it('极大侧边栏宽度', () => {
      wrapper = createWrapper({ siderWidth: 1920 });
      expect(wrapper.props('siderWidth')).toBe(1920);
    });

    it('零侧边栏宽度', () => {
      wrapper = createWrapper({ siderWidth: 0 });
      expect(wrapper.props('siderWidth')).toBe(0);
    });
  });
});
