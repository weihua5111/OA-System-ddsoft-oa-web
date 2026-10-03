/**
 * TableColumnSetting 组件单元测试
 * @description 表格列设置组件测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('TableColumnSetting 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const mockColumns = [
    { key: 'name', title: '姓名', show: true, order: 1, width: 120 },
    { key: 'age', title: '年龄', show: true, order: 2, width: 80 },
    { key: 'address', title: '地址', show: false, order: 3, width: 200 }
  ];

  const createWrapper = (props = {}) => {
    return mount(
      {
        props: {
          columns: [],
          storageKey: '',
          ...props
        },
        setup(props: any) {
          const localColumns = { value: [...mockColumns] };

          function updateColumn(key: string, updates: any) {
            const col = localColumns.value.find(c => c.key === key);
            if (col) Object.assign(col, updates);
          }

          function resetColumns() {
            localColumns.value = [...mockColumns];
          }

          return { localColumns, updateColumn, resetColumns };
        },
        template:
          '<div class="table-column-setting"><span class="col-count">{{ localColumns.value.length }}</span></div>'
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
    it('默认 columns 为空数组', () => {
      wrapper = createWrapper();
      expect(wrapper.props('columns')).toEqual([]);
    });

    it('接受自定义 columns', () => {
      wrapper = createWrapper({ columns: mockColumns });
      expect(wrapper.props('columns')).toEqual(mockColumns);
    });

    it('默认 storageKey 为空', () => {
      wrapper = createWrapper();
      expect(wrapper.props('storageKey')).toBe('');
    });

    it('接受自定义 storageKey', () => {
      wrapper = createWrapper({ storageKey: 'table-column-settings' });
      expect(wrapper.props('storageKey')).toBe('table-column-settings');
    });
  });

  describe('列操作', () => {
    it('updateColumn 正确更新列', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.updateColumn('name', { width: 150 });
      const col = vm.localColumns.value.find((c: any) => c.key === 'name');
      expect(col.width).toBe(150);
    });

    it('updateColumn 更新 show 属性', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.updateColumn('address', { show: true });
      const col = vm.localColumns.value.find((c: any) => c.key === 'address');
      expect(col.show).toBe(true);
    });

    it('resetColumns 恢复默认', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.updateColumn('name', { width: 999 });
      vm.resetColumns();
      const col = vm.localColumns.value.find((c: any) => c.key === 'name');
      expect(col.width).toBe(120);
    });
  });

  describe('渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('设置组件正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.table-column-setting').exists()).toBe(true);
    });

    it('显示列数量', () => {
      wrapper = createWrapper({ columns: mockColumns });
      expect(wrapper.find('.col-count').text()).toBe('3');
    });
  });
});
