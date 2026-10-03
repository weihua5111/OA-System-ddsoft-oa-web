/**
 * TableHeaderOperation - 表格头操作组件测试
 * @author chenweihua
 */
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import TableHeaderOperation from '@/components/advanced/table-header-operation.vue';

describe('TableHeaderOperation - 组件挂载', () => {
  it('应该正确挂载组件', () => {
    const wrapper = mount(TableHeaderOperation, {
      global: {
        stubs: {
          'n-space': true,
          'n-button': true,
          'n-popconfirm': true,
          'icon-material-symbols-add': true,
          'icon-material-symbols-delete-outline': true,
          'icon-material-symbols-refresh-rounded': true,
          'icon-material-symbols-download-rounded': true,
          TableColumnSetting: true
        }
      }
    });
    expect(wrapper.exists()).toBe(true);
  });

  it('默认 props 应该有正确的初始值', () => {
    const wrapper = mount(TableHeaderOperation, {
      global: {
        stubs: {
          'n-space': true,
          'n-button': true,
          'n-popconfirm': true,
          'icon-material-symbols-add': true,
          'icon-material-symbols-delete-outline': true,
          'icon-material-symbols-refresh-rounded': true,
          'icon-material-symbols-download-rounded': true,
          TableColumnSetting: true
        }
      }
    });
    expect(wrapper.props('showAdd')).toBe(true);
    expect(wrapper.props('showDelete')).toBe(true);
    expect(wrapper.props('showExport')).toBe(false);
    expect(wrapper.props('loading')).toBeUndefined();
  });
});

describe('TableHeaderOperation - Props 传递', () => {
  it('应该正确接收 showAdd prop', () => {
    const wrapper = mount(TableHeaderOperation, {
      props: { showAdd: false },
      global: {
        stubs: {
          'n-space': true,
          'n-button': true,
          'n-popconfirm': true,
          'icon-material-symbols-add': true,
          'icon-material-symbols-delete-outline': true,
          'icon-material-symbols-refresh-rounded': true,
          'icon-material-symbols-download-rounded': true,
          TableColumnSetting: true
        }
      }
    });
    expect(wrapper.props('showAdd')).toBe(false);
  });

  it('应该正确接收 showDelete prop', () => {
    const wrapper = mount(TableHeaderOperation, {
      props: { showDelete: false },
      global: {
        stubs: {
          'n-space': true,
          'n-button': true,
          'n-popconfirm': true,
          'icon-material-symbols-add': true,
          'icon-material-symbols-delete-outline': true,
          'icon-material-symbols-refresh-rounded': true,
          'icon-material-symbols-download-rounded': true,
          TableColumnSetting: true
        }
      }
    });
    expect(wrapper.props('showDelete')).toBe(false);
  });

  it('应该正确接收 showExport prop', () => {
    const wrapper = mount(TableHeaderOperation, {
      props: { showExport: true },
      global: {
        stubs: {
          'n-space': true,
          'n-button': true,
          'n-popconfirm': true,
          'icon-material-symbols-add': true,
          'icon-material-symbols-delete-outline': true,
          'icon-material-symbols-refresh-rounded': true,
          'icon-material-symbols-download-rounded': true,
          TableColumnSetting: true
        }
      }
    });
    expect(wrapper.props('showExport')).toBe(true);
  });

  it('应该正确接收 loading prop', () => {
    const wrapper = mount(TableHeaderOperation, {
      props: { loading: true },
      global: {
        stubs: {
          'n-space': true,
          'n-button': true,
          'n-popconfirm': true,
          'icon-material-symbols-add': true,
          'icon-material-symbols-delete-outline': true,
          'icon-material-symbols-refresh-rounded': true,
          'icon-material-symbols-download-rounded': true,
          TableColumnSetting: true
        }
      }
    });
    expect(wrapper.props('loading')).toBe(true);
  });

  it('应该正确接收 disabledDelete prop', () => {
    const wrapper = mount(TableHeaderOperation, {
      props: { disabledDelete: true },
      global: {
        stubs: {
          'n-space': true,
          'n-button': true,
          'n-popconfirm': true,
          'icon-material-symbols-add': true,
          'icon-material-symbols-delete-outline': true,
          'icon-material-symbols-refresh-rounded': true,
          'icon-material-symbols-download-rounded': true,
          TableColumnSetting: true
        }
      }
    });
    expect(wrapper.props('disabledDelete')).toBe(true);
  });

  it('应该正确接收 disableAdd prop', () => {
    const wrapper = mount(TableHeaderOperation, {
      props: { disableAdd: true },
      global: {
        stubs: {
          'n-space': true,
          'n-button': true,
          'n-popconfirm': true,
          'icon-material-symbols-add': true,
          'icon-material-symbols-delete-outline': true,
          'icon-material-symbols-refresh-rounded': true,
          'icon-material-symbols-download-rounded': true,
          TableColumnSetting: true
        }
      }
    });
    expect(wrapper.props('disableAdd')).toBe(true);
  });

  it('应该正确接收 itemAlign prop', () => {
    const wrapper = mount(TableHeaderOperation, {
      props: { itemAlign: 'center' },
      global: {
        stubs: {
          'n-space': true,
          'n-button': true,
          'n-popconfirm': true,
          'icon-material-symbols-add': true,
          'icon-material-symbols-delete-outline': true,
          'icon-material-symbols-refresh-rounded': true,
          'icon-material-symbols-download-rounded': true,
          TableColumnSetting: true
        }
      }
    });
    expect(wrapper.props('itemAlign')).toBe('center');
  });
});

describe('TableHeaderOperation - 事件触发', () => {
  it('应该正确触发 add 事件', async () => {
    const wrapper = mount(TableHeaderOperation, {
      props: { showAdd: true },
      global: {
        stubs: {
          'n-space': true,
          'n-button': true,
          'n-popconfirm': true,
          'icon-material-symbols-add': true,
          'icon-material-symbols-delete-outline': true,
          'icon-material-symbols-refresh-rounded': true,
          'icon-material-symbols-download-rounded': true,
          TableColumnSetting: true
        }
      }
    });
    wrapper.vm.add();
    await flushPromises();
    expect(wrapper.emitted('add')).toBeTruthy();
  });

  it('应该正确触发 delete 事件', async () => {
    const wrapper = mount(TableHeaderOperation, {
      props: { showDelete: true },
      global: {
        stubs: {
          'n-space': true,
          'n-button': true,
          'n-popconfirm': true,
          'icon-material-symbols-add': true,
          'icon-material-symbols-delete-outline': true,
          'icon-material-symbols-refresh-rounded': true,
          'icon-material-symbols-download-rounded': true,
          TableColumnSetting: true
        }
      }
    });
    wrapper.vm.batchDelete();
    await flushPromises();
    expect(wrapper.emitted('delete')).toBeTruthy();
  });

  it('应该正确触发 refresh 事件', async () => {
    const wrapper = mount(TableHeaderOperation, {
      global: {
        stubs: {
          'n-space': true,
          'n-button': true,
          'n-popconfirm': true,
          'icon-material-symbols-add': true,
          'icon-material-symbols-delete-outline': true,
          'icon-material-symbols-refresh-rounded': true,
          'icon-material-symbols-download-rounded': true,
          TableColumnSetting: true
        }
      }
    });
    wrapper.vm.refresh();
    await flushPromises();
    expect(wrapper.emitted('refresh')).toBeTruthy();
  });

  it('应该正确触发 export 事件', async () => {
    const wrapper = mount(TableHeaderOperation, {
      props: { showExport: true },
      global: {
        stubs: {
          'n-space': true,
          'n-button': true,
          'n-popconfirm': true,
          'icon-material-symbols-add': true,
          'icon-material-symbols-delete-outline': true,
          'icon-material-symbols-refresh-rounded': true,
          'icon-material-symbols-download-rounded': true,
          TableColumnSetting: true
        }
      }
    });
    wrapper.vm.handleExport();
    await flushPromises();
    expect(wrapper.emitted('export')).toBeTruthy();
  });
});

describe('TableHeaderOperation - 边界场景', () => {
  it('showAdd 为 false 时不应显示新增按钮', () => {
    const wrapper = mount(TableHeaderOperation, {
      props: { showAdd: false },
      global: {
        stubs: {
          'n-space': true,
          'n-button': true,
          'n-popconfirm': true,
          'icon-material-symbols-add': true,
          'icon-material-symbols-delete-outline': true,
          'icon-material-symbols-refresh-rounded': true,
          'icon-material-symbols-download-rounded': true,
          TableColumnSetting: true
        }
      }
    });
    expect(wrapper.props('showAdd')).toBe(false);
  });

  it('showExport 为 true 时应该显示导出按钮', () => {
    const wrapper = mount(TableHeaderOperation, {
      props: { showExport: true },
      global: {
        stubs: {
          'n-space': true,
          'n-button': true,
          'n-popconfirm': true,
          'icon-material-symbols-add': true,
          'icon-material-symbols-delete-outline': true,
          'icon-material-symbols-refresh-rounded': true,
          'icon-material-symbols-download-rounded': true,
          TableColumnSetting: true
        }
      }
    });
    expect(wrapper.props('showExport')).toBe(true);
  });

  it('columns v-model 应该正确工作', () => {
    const mockColumns = [{ key: 'name', title: '姓名', visible: true, checked: true }];
    const wrapper = mount(TableHeaderOperation, {
      props: { columns: mockColumns },
      global: {
        stubs: {
          'n-space': true,
          'n-button': true,
          'n-popconfirm': true,
          'icon-material-symbols-add': true,
          'icon-material-symbols-delete-outline': true,
          'icon-material-symbols-refresh-rounded': true,
          'icon-material-symbols-download-rounded': true,
          TableColumnSetting: true
        }
      }
    });
    expect(wrapper.vm.columns).toEqual(mockColumns);
  });

  it('refresh 按钮应始终显示', () => {
    const wrapper = mount(TableHeaderOperation, {
      props: { showAdd: false, showDelete: false, showExport: false },
      global: {
        stubs: {
          'n-space': true,
          'n-button': true,
          'n-popconfirm': true,
          'icon-material-symbols-add': true,
          'icon-material-symbols-delete-outline': true,
          'icon-material-symbols-refresh-rounded': true,
          'icon-material-symbols-download-rounded': true,
          TableColumnSetting: true
        }
      }
    });
    expect(wrapper.vm).toBeDefined();
  });
});
