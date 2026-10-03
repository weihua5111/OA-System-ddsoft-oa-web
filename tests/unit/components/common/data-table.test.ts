/**
 * DataTable 数据表格组件 单元测试
 * @description 基于 NDataTable 的封装组件，继承主题配置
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
      singleLine: false,
      size: 'small',
      striped: false
    }
  })
}));

const stubComponents = {
  'n-data-table': {
    name: 'NDataTable',
    props: [
      'bordered',
      'bottomBordered',
      'singleColumn',
      'singleLine',
      'size',
      'striped',
      'rowKey',
      'data',
      'columns',
      'pagination'
    ],
    template: '<div class="n-data-table"></div>'
  }
};

describe('DataTable 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(DataTable, {
      props: {
        ...props
      },
      global: {
        stubs: stubComponents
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

    it('渲染 NDataTable 组件', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-data-table').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('接受 rowKey prop 字符串', () => {
      wrapper = createWrapper({ rowKey: 'id' });
      expect(wrapper.props('rowKey')).toBe('id');
    });

    it('接受函数类型的 rowKey', () => {
      const fn = (row: any) => row.uuid;
      wrapper = createWrapper({ rowKey: fn });
      expect(wrapper.props('rowKey')).toBe(fn);
    });

    it('rowKey 未传时为 undefined', () => {
      wrapper = createWrapper();
      expect(wrapper.props('rowKey')).toBeUndefined();
    });
  });

  describe('主题配置集成', () => {
    it('NDataTable 渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-data-table').exists()).toBe(true);
    });

    it('组件使用 useThemeStore 获取配置', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.table).toBeDefined();
    });

    it('table 配置包含所有必要字段', () => {
      wrapper = createWrapper();
      const { table } = wrapper.vm;
      expect(table).toHaveProperty('bordered');
      expect(table).toHaveProperty('bottomBordered');
      expect(table).toHaveProperty('singleColumn');
      expect(table).toHaveProperty('singleLine');
      expect(table).toHaveProperty('size');
      expect(table).toHaveProperty('striped');
    });

    it('attrs 正确获取', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.attrs).toBeDefined();
    });
  });

  describe('inheritAttrs 行为', () => {
    it('组件设置 inheritAttrs: false', () => {
      wrapper = createWrapper();
      expect((wrapper.vm.$options as any).inheritAttrs).toBe(false);
    });
  });

  describe('边界场景', () => {
    it('不传 rowKey 时正常渲染', () => {
      wrapper = createWrapper({});
      expect(wrapper.exists()).toBe(true);
    });

    it('传入额外 attrs 不报错', () => {
      wrapper = createWrapper({ columns: [], data: [] });
      expect(wrapper.exists()).toBe(true);
    });

    it('多次挂载正常', () => {
      wrapper = createWrapper({ rowKey: 'id' });
      wrapper.unmount();
      wrapper = createWrapper({ rowKey: 'uuid' });
      expect(wrapper.exists()).toBe(true);
    });

    it('组件可正常销毁', () => {
      wrapper = createWrapper();
      expect(() => wrapper.unmount()).not.toThrow();
    });
  });
});
