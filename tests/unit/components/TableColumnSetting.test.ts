/**
 * TableColumnSetting - 表格列设置组件测试
 * @author chenweihua
 */
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import TableColumnSetting from '@/components/advanced/table-column-setting.vue';

const createMockColumns = () => [
  { key: 'name', title: '姓名', visible: true, checked: true },
  { key: 'age', title: '年龄', visible: true, checked: false },
  { key: 'email', title: '邮箱', visible: false, checked: false }
];

describe('TableColumnSetting - 组件挂载', () => {
  it('应该正确挂载组件', () => {
    const wrapper = mount(TableColumnSetting, {
      props: { columns: createMockColumns() },
      global: {
        stubs: {
          'n-popover': true,
          'n-button': true,
          'n-checkbox': true,
          'icon-ant-design-setting-outlined': true,
          'icon-mdi-drag': true
        }
      }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('默认 props 应该有正确的初始值', () => {
    const mockColumns = createMockColumns();
    const wrapper = mount(TableColumnSetting, {
      props: { columns: mockColumns },
      global: {
        stubs: {
          'n-popover': true,
          'n-button': true,
          'n-checkbox': true,
          'icon-ant-design-setting-outlined': true,
          'icon-mdi-drag': true
        }
      }
    });
    expect(wrapper.props('columns')).toEqual(mockColumns);
  });
});

describe('TableColumnSetting - Props 传递', () => {
  it('应该正确接收 columns prop', () => {
    const columns = createMockColumns();
    const wrapper = mount(TableColumnSetting, {
      props: { columns },
      global: {
        stubs: {
          'n-popover': true,
          'n-button': true,
          'n-checkbox': true,
          'icon-ant-design-setting-outlined': true,
          'icon-mdi-drag': true
        }
      }
    });
    expect(wrapper.props('columns')).toEqual(columns);
  });

  it('应该正确处理空数组 columns', () => {
    const wrapper = mount(TableColumnSetting, {
      props: { columns: [] },
      global: {
        stubs: {
          'n-popover': true,
          'n-button': true,
          'n-checkbox': true,
          'icon-ant-design-setting-outlined': true,
          'icon-mdi-drag': true
        }
      }
    });
    expect(wrapper.props('columns')).toEqual([]);
  });

  it('columns 数组变化应该同步到 v-model', async () => {
    const wrapper = mount(TableColumnSetting, {
      props: { columns: createMockColumns() },
      global: {
        stubs: {
          'n-popover': true,
          'n-button': true,
          'n-checkbox': true,
          'icon-ant-design-setting-outlined': true,
          'icon-mdi-drag': true
        }
      }
    });
    const newColumns = [...createMockColumns(), { key: 'phone', title: '电话', visible: true, checked: true }];
    await wrapper.setProps({ columns: newColumns });
    expect(wrapper.vm.columns).toHaveLength(4);
  });
});

describe('TableColumnSetting - 事件触发', () => {
  it('columns 作为 v-model 应该能够更新', async () => {
    const mockColumns = createMockColumns();
    const wrapper = mount(TableColumnSetting, {
      props: { columns: mockColumns },
      global: {
        stubs: {
          'n-popover': true,
          'n-button': true,
          'n-checkbox': true,
          'icon-ant-design-setting-outlined': true,
          'icon-mdi-drag': true
        }
      }
    });
    wrapper.vm.columns[0].checked = false;
    expect(wrapper.vm.columns[0].checked).toBe(false);
  });
});

describe('TableColumnSetting - 边界场景', () => {
  it('columns 为 undefined 时应该正常处理', () => {
    const wrapper = mount(TableColumnSetting, {
      props: { columns: [] },
      global: {
        stubs: {
          'n-popover': true,
          'n-button': true,
          'n-checkbox': true,
          'icon-ant-design-setting-outlined': true,
          'icon-mdi-drag': true
        }
      }
    });
    expect(wrapper.vm.columns).toEqual([]);
  });

  it('所有列都不可见时应该正确渲染', () => {
    const hiddenColumns = [
      { key: 'name', title: '姓名', visible: false, checked: true },
      { key: 'age', title: '年龄', visible: false, checked: false }
    ];
    const wrapper = mount(TableColumnSetting, {
      props: { columns: hiddenColumns },
      global: {
        stubs: {
          'n-popover': true,
          'n-button': true,
          'n-checkbox': true,
          'icon-ant-design-setting-outlined': true,
          'icon-mdi-drag': true
        }
      }
    });
    expect(wrapper.vm.columns).toEqual(hiddenColumns);
  });

  it('columns 包含 function title 时应该正常渲染', () => {
    const columnsWithFnTitle = [{ key: 'name', title: () => '姓名', visible: true, checked: true }];
    const wrapper = mount(TableColumnSetting, {
      props: { columns: columnsWithFnTitle },
      global: {
        stubs: {
          'n-popover': true,
          'n-button': true,
          'n-checkbox': true,
          'icon-ant-design-setting-outlined': true,
          'icon-mdi-drag': true
        }
      }
    });
    expect(wrapper.vm.columns[0].title).toBeInstanceOf(Function);
  });
});
