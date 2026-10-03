/**
 * DataTable 通用数据表格组件单元测试
 * @description 测试基于 NDataTable 的数据表格封装组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DataTable from '@/components/common/data-table.vue';

vi.mock('@/store/modules/theme', () => ({
  useThemeStore: () => ({
    table: {
      bordered: false,
      bottomBordered: true,
      singleColumn: false,
      singleLine: true,
      size: 'medium',
      striped: false
    }
  })
}));

describe('DataTable 通用数据表格组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}, options = {}) => {
    return mount(DataTable, {
      props: {
        rowKey: (row: any) => row.id,
        ...props
      },
      global: {
        stubs: {
          'n-data-table': {
            template: '<div class="n-data-table"><slot /></div>',
            props: ['bordered', 'bottomBordered', 'singleColumn', 'singleLine', 'size', 'striped', 'rowKey']
          }
        }
      },
      ...options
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

    it('渲染 NDataTable 组件', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-data-table').exists()).toBe(true);
    });

    it('组件名称正确', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.$options.name).toBe('DataTable');
    });
  });

  describe('Props 验证', () => {
    it('默认 rowKey', () => {
      wrapper = createWrapper();
      const row = { id: 1, name: 'test' };
      expect(typeof wrapper.props('rowKey')).toBe('function');
    });

    it('自定义 rowKey', () => {
      const customKey = (row: any) => row.uuid;
      wrapper = createWrapper({ rowKey: customKey });
      expect(wrapper.props('rowKey')).toBe(customKey);
    });

    it('接受其他 props 属性（透传）', () => {
      wrapper = createWrapper(
        { rowKey: (row: any) => row.id },
        {
          attrs: {
            columns: [],
            data: [],
            loading: false
          }
        }
      );
      const dataTable = wrapper.find('.n-data-table');
      expect(dataTable.exists()).toBe(true);
    });
  });

  describe('事件触发', () => {
    it('组件可正常挂载而不触发事件', () => {
      wrapper = createWrapper();
      expect(wrapper.emitted()).toEqual({});
    });
  });

  describe('边界场景', () => {
    it('inheritAttrs: false 生效（attrs 不作为根元素属性）', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.$options.inheritAttrs).toBe(false);
    });

    it('rowKey 为 undefined 时组件仍可渲染', () => {
      expect(() => {
        wrapper = mount(DataTable, {
          global: {
            stubs: {
              'n-data-table': { template: '<div class="n-data-table"></div>' }
            }
          }
        });
      }).not.toThrow();
    });

    it('空 rowKey prop 不报错', () => {
      expect(() => {
        wrapper = createWrapper({ rowKey: undefined });
      }).not.toThrow();
    });
  });
});
