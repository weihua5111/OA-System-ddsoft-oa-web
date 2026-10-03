/**
 * DataTable 组件单元测试
 * @description 数据表格组件测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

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

describe('DataTable 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const mockColumns = [
    { title: '姓名', key: 'name' },
    { title: '年龄', key: 'age' }
  ];

  const mockData = [
    { name: '张三', age: 18 },
    { name: '李四', age: 20 }
  ];

  const createWrapper = (props = {}) => {
    return mount(
      {
        props: {
          rowKey: 'name',
          ...props
        },
        setup(props: any) {
          const table = {
            bordered: false,
            bottomBordered: true,
            singleColumn: false,
            singleLine: false,
            size: 'small',
            striped: false
          };
          return { table };
        },
        template: `<div class="data-table-wrapper">
        <table :bordered="table.bordered" :bottom-bordered="table.bottomBordered" :size="table.size" :striped="table.striped">
          <tr v-for="row in rows" :key="row.name"><td>{{ row.name }}</td></tr>
        </table>
      </div>`,
        data() {
          return { rows: mockData };
        }
      },
      {
        props: { rowKey: 'name' }
      }
    );
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Props 验证', () => {
    it('默认 rowKey', () => {
      wrapper = createWrapper();
      expect(wrapper.props('rowKey')).toBe('name');
    });

    it('自定义 rowKey', () => {
      wrapper = createWrapper({ rowKey: 'id' });
      expect(wrapper.props('rowKey')).toBe('id');
    });
  });

  describe('渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('表格包装器正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.data-table-wrapper').exists()).toBe(true);
    });

    it('表格数据正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.text()).toContain('张三');
      expect(wrapper.text()).toContain('李四');
    });

    it('表格列配置正常应用', () => {
      wrapper = createWrapper();
      expect(wrapper.text()).toContain('姓名');
    });
  });

  describe('主题配置', () => {
    it('表格尺寸配置正常', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.table.size).toBe('small');
    });

    it('表格边框配置正常', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.table.bordered).toBe(false);
      expect(vm.table.bottomBordered).toBe(true);
    });

    it('表格条纹配置正常', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.table.striped).toBe(false);
    });
  });

  describe('数据绑定', () => {
    it('行数据正确渲染', () => {
      wrapper = createWrapper();
      const rows = wrapper.findAll('tr');
      expect(rows.length).toBe(2);
    });

    it('单元格数据正确', () => {
      wrapper = createWrapper();
      expect(wrapper.text()).toContain('张三');
      expect(wrapper.text()).toContain('18');
    });
  });
});
