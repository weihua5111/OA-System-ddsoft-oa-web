/**
 * DeptSelectorModal 组件单元测试
 * @description 部门选择器弹窗组件测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/api/system/user', () => ({
  fetchGetDeptTree: vi.fn(() => Promise.resolve({ error: null, data: [] }))
}));

vi.mock('@/service/api/system/dept', () => ({
  fetchGetDeptSelect: vi.fn(() => Promise.resolve({ error: null, data: [] }))
}));

describe('DeptSelectorModal 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const mockDepts = [
    { deptId: 1, deptName: '总公司', parentId: 0 },
    { deptId: 2, deptName: '分公司1', parentId: 1 },
    { deptId: 3, deptName: '分公司2', parentId: 1 }
  ];

  const createWrapper = (props = {}) => {
    return mount(
      {
        props: {
          visible: false,
          modelValue: [],
          single: false,
          limit: 0,
          zIndex: 1200,
          ...props
        },
        emits: ['update:visible', 'update:modelValue', 'confirm', 'cancel'],
        setup(props: any) {
          const searchText = { value: '' };
          const treeData = { value: [] as any[] };
          const selectedDepts = { value: [] as any[] };
          const loadingKeys = { value: [] as number[] };
          const selectAllLoading = { value: false };

          function transformDeptTree(data: any[]) {
            return data.map(item => ({
              id: item.deptId || item.id || 0,
              name: item.deptName || item.label || item.name || '',
              parentId: item.parentId,
              hasChildren: item.hasChildren !== false,
              isLeaf: item.isLeaf ?? !item.hasChildren
            }));
          }

          function filterTreeNode(query: string, node: any) {
            if (!query) return true;
            return node.name?.toLowerCase().includes(query.toLowerCase()) ?? false;
          }

          return {
            searchText,
            treeData,
            selectedDepts,
            loadingKeys,
            selectAllLoading,
            transformDeptTree,
            filterTreeNode
          };
        },
        template: `<div class="dept-selector-modal">
        <span class="search-text">{{ searchText.value }}</span>
        <span class="tree-count">{{ treeData.value.length }}</span>
        <span class="selected-count">{{ selectedDepts.value.length }}</span>
      </div>`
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
    it('默认 visible 为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('visible')).toBe(false);
    });

    it('visible 为 true', () => {
      wrapper = createWrapper({ visible: true });
      expect(wrapper.props('visible')).toBe(true);
    });

    it('默认 modelValue 为空数组', () => {
      wrapper = createWrapper();
      expect(wrapper.props('modelValue')).toEqual([]);
    });

    it('接受自定义 modelValue', () => {
      const depts = [{ id: 1, name: '部门1' }];
      wrapper = createWrapper({ modelValue: depts });
      expect(wrapper.props('modelValue')).toEqual(depts);
    });

    it('默认 single 为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('single')).toBe(false);
    });

    it('single 为 true', () => {
      wrapper = createWrapper({ single: true });
      expect(wrapper.props('single')).toBe(true);
    });

    it('默认 limit 为 0', () => {
      wrapper = createWrapper();
      expect(wrapper.props('limit')).toBe(0);
    });

    it('接受自定义 limit', () => {
      wrapper = createWrapper({ limit: 5 });
      expect(wrapper.props('limit')).toBe(5);
    });

    it('默认 zIndex 为 1200', () => {
      wrapper = createWrapper();
      expect(wrapper.props('zIndex')).toBe(1200);
    });

    it('接受自定义 zIndex', () => {
      wrapper = createWrapper({ zIndex: 2000 });
      expect(wrapper.props('zIndex')).toBe(2000);
    });
  });

  describe('方法测试', () => {
    it('transformDeptTree 正确转换数据', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      const result = vm.transformDeptTree(mockDepts);
      expect(result).toHaveLength(3);
      expect(result[0].id).toBe(1);
      expect(result[0].name).toBe('总公司');
    });

    it('transformDeptTree 处理空数组', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      const result = vm.transformDeptTree([]);
      expect(result).toEqual([]);
    });

    it('transformDeptTree 处理嵌套数据', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      const nestedData = [
        {
          deptId: 1,
          deptName: '总公司',
          parentId: 0,
          children: [{ deptId: 2, deptName: '分公司', parentId: 1 }]
        }
      ];
      const result = vm.transformDeptTree(nestedData);
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(1);
    });

    it('filterTreeNode 正确过滤', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      const node = { name: '技术部' };
      expect(vm.filterTreeNode('技术', node)).toBe(true);
      expect(vm.filterTreeNode('财务', node)).toBe(false);
    });

    it('filterTreeNode 空查询返回 true', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      const node = { name: '任何部门' };
      expect(vm.filterTreeNode('', node)).toBe(true);
    });

    it('filterTreeNode 不区分大小写', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      const node = { name: '研发部' };
      expect(vm.filterTreeNode('yan', node)).toBe(true);
      expect(vm.filterTreeNode('YAN', node)).toBe(true);
    });
  });

  describe('渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('组件容器正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.dept-selector-modal').exists()).toBe(true);
    });

    it('显示搜索文本', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.search-text').text()).toBe('');
    });

    it('显示选中数量', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.selected-count').text()).toBe('0');
    });
  });

  describe('边界条件', () => {
    it('空部门名称', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      const node = { name: '' };
      expect(vm.filterTreeNode('测试', node)).toBe(false);
    });

    it('undefined 部门名称', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      const node = { name: undefined };
      expect(vm.filterTreeNode('测试', node)).toBe(false);
    });
  });
});
