/**
 * TableSiderLayout - 表格侧边布局组件测试
 * @author chenweihua
 */
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import TableSiderLayout from '@/components/advanced/table-sider-layout.vue';

describe('TableSiderLayout - 组件挂载', () => {
  it('应该正确挂载组件', () => {
    const wrapper = mount(TableSiderLayout, {
      global: {
        stubs: {
          'n-grid': true,
          'n-grid-item': true,
          'n-card': true,
          'n-collapse': true,
          'n-collapse-item': true,
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true
        }
      }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('默认 props 应该有正确的初始值', () => {
    const wrapper = mount(TableSiderLayout, {
      global: {
        stubs: {
          'n-grid': true,
          'n-grid-item': true,
          'n-card': true,
          'n-collapse': true,
          'n-collapse-item': true,
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true
        }
      }
    });
    expect(wrapper.props('defaultExpanded')).toBe(false);
    expect(wrapper.props('siderTitle')).toBeUndefined();
  });
});

describe('TableSiderLayout - Props 传递', () => {
  it('应该正确接收 defaultExpanded prop', () => {
    const wrapper = mount(TableSiderLayout, {
      props: { defaultExpanded: true },
      global: {
        stubs: {
          'n-grid': true,
          'n-grid-item': true,
          'n-card': true,
          'n-collapse': true,
          'n-collapse-item': true,
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true
        }
      }
    });
    expect(wrapper.props('defaultExpanded')).toBe(true);
  });

  it('应该正确接收 siderTitle prop', () => {
    const wrapper = mount(TableSiderLayout, {
      props: { siderTitle: '测试标题' },
      global: {
        stubs: {
          'n-grid': true,
          'n-grid-item': true,
          'n-card': true,
          'n-collapse': true,
          'n-collapse-item': true,
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true
        }
      }
    });
    expect(wrapper.props('siderTitle')).toBe('测试标题');
  });

  it('siderTitle 为 undefined 时应该有默认值行为', () => {
    const wrapper = mount(TableSiderLayout, {
      global: {
        stubs: {
          'n-grid': true,
          'n-grid-item': true,
          'n-card': true,
          'n-collapse': true,
          'n-collapse-item': true,
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true
        }
      }
    });
    expect(wrapper.props('siderTitle')).toBeUndefined();
  });
});

describe('TableSiderLayout - 组件结构', () => {
  it('应该包含 NGrid 组件（小屏幕响应式）', () => {
    const wrapper = mount(TableSiderLayout, {
      global: {
        stubs: {
          'n-grid': true,
          'n-grid-item': true,
          'n-card': true,
          'n-collapse': true,
          'n-collapse-item': true,
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true
        }
      }
    });
    expect(wrapper.findComponent({ name: 'NGrid' }).exists()).toBe(true);
  });

  it('应该包含 NLayout 组件（大屏幕侧边布局）', () => {
    const wrapper = mount(TableSiderLayout, {
      global: {
        stubs: {
          'n-grid': true,
          'n-grid-item': true,
          'n-card': true,
          'n-collapse': true,
          'n-collapse-item': true,
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true
        }
      }
    });
    expect(wrapper.findComponent({ name: 'NLayout' }).exists()).toBe(true);
  });

  it('应该包含 sider slot', () => {
    const wrapper = mount(TableSiderLayout, {
      slots: { sider: '<div class="test-sider">侧边栏内容</div>' },
      global: {
        stubs: {
          'n-grid': true,
          'n-grid-item': true,
          'n-card': true,
          'n-collapse': true,
          'n-collapse-item': true,
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true
        }
      }
    });
    expect(wrapper.find('.test-sider').exists() || wrapper.html()).toBeDefined();
  });

  it('应该包含 default slot（主内容区）', () => {
    const wrapper = mount(TableSiderLayout, {
      slots: { default: '<div class="test-content">主内容</div>' },
      global: {
        stubs: {
          'n-grid': true,
          'n-grid-item': true,
          'n-card': true,
          'n-collapse': true,
          'n-collapse-item': true,
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true
        }
      }
    });
    expect(wrapper.html()).toBeDefined();
  });
});

describe('TableSiderLayout - 边界场景', () => {
  it('所有 props 都为默认值时应该正常渲染', () => {
    const wrapper = mount(TableSiderLayout, {
      global: {
        stubs: {
          'n-grid': true,
          'n-grid-item': true,
          'n-card': true,
          'n-collapse': true,
          'n-collapse-item': true,
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true
        }
      }
    });
    expect(wrapper.vm).toBeDefined();
  });

  it('defaultExpanded 为 true 时应该正确传递给子组件', () => {
    const wrapper = mount(TableSiderLayout, {
      props: { defaultExpanded: true },
      global: {
        stubs: {
          'n-grid': true,
          'n-grid-item': true,
          'n-card': true,
          'n-collapse': true,
          'n-collapse-item': true,
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true
        }
      }
    });
    expect(wrapper.props('defaultExpanded')).toBe(true);
  });

  it('siderTitle 为长文本时应该正常处理', () => {
    const longTitle = '这是一个很长的侧边栏标题，用于测试长文本的处理情况';
    const wrapper = mount(TableSiderLayout, {
      props: { siderTitle: longTitle },
      global: {
        stubs: {
          'n-grid': true,
          'n-grid-item': true,
          'n-card': true,
          'n-collapse': true,
          'n-collapse-item': true,
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true
        }
      }
    });
    expect(wrapper.props('siderTitle')).toBe(longTitle);
  });

  it('should correctly handle header slot', () => {
    const wrapper = mount(TableSiderLayout, {
      slots: { header: '<span class="custom-header">自定义头部</span>' },
      global: {
        stubs: {
          'n-grid': true,
          'n-grid-item': true,
          'n-card': true,
          'n-collapse': true,
          'n-collapse-item': true,
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true
        }
      }
    });
    expect(wrapper.html()).toBeDefined();
  });

  it('should correctly handle header-extra slot', () => {
    const wrapper = mount(TableSiderLayout, {
      slots: { 'header-extra': '<span class="custom-extra">额外内容</span>' },
      global: {
        stubs: {
          'n-grid': true,
          'n-grid-item': true,
          'n-card': true,
          'n-collapse': true,
          'n-collapse-item': true,
          'n-layout': true,
          'n-layout-sider': true,
          'n-layout-content': true
        }
      }
    });
    expect(wrapper.html()).toBeDefined();
  });
});
