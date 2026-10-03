/**
 * MenuTree 组件单元测试
 * @description 菜单树组件测试
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MenuTree from '@/components/custom/menu-tree.vue';

vi.mock('@/service/api/system', () => ({
  fetchGetMenuTreeSelect: vi.fn(() => Promise.resolve({ error: null, data: [] }))
}));

vi.mock('@/components/custom/svg-icon.vue', () => ({
  default: { name: 'SvgIcon', template: '<span class="svg-icon"></span>' }
}));

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

vi.mock('@sa/hooks', () => ({
  useBoolean: () => ({
    bool: ref(false),
    setTrue: vi.fn(),
    setFalse: vi.fn()
  })
}));

describe('MenuTree 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const mockMenuData = [{ id: 1, label: '菜单1', children: [{ id: 2, label: '菜单2' }] }];

  const createWrapper = (props = {}) => {
    return mount(MenuTree, {
      props: {
        immediate: false,
        showHeader: true,
        checkedKeys: [],
        options: [],
        cascade: true,
        loading: false,
        ...props
      },
      global: {
        stubs: {
          'n-tree': { template: '<div class="n-tree"></div>', props: ['data', 'checkedKeys', 'expandedKeys'] },
          'n-checkbox': {
            template: '<input type="checkbox" class="n-checkbox" />',
            props: ['checked', 'checkedValue', 'uncheckedValue']
          },
          'n-spin': { template: '<div class="n-spin"></div>', props: ['show', 'loading'] },
          'svg-icon': { template: '<span class="svg-icon"></span>', props: ['icon', 'localIcon'] }
        }
      }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('渲染测试', () => {
    it('正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('树形结构渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-tree').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('immediate')).toBe(false);
      expect(wrapper.props('showHeader')).toBe(true);
      expect(wrapper.props('cascade')).toBe(true);
    });

    it('自定义 props', () => {
      wrapper = createWrapper({
        immediate: true,
        showHeader: false,
        checkedKeys: [1, 2]
      });
      expect(wrapper.props('immediate')).toBe(true);
      expect(wrapper.props('showHeader')).toBe(false);
      expect(wrapper.props('checkedKeys')).toEqual([1, 2]);
    });
  });

  describe('事件触发', () => {
    it('refresh 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('refresh');
      expect(wrapper.emitted('refresh')).toBeTruthy();
    });
  });

  describe('边界条件', () => {
    it('空菜单数据', () => {
      wrapper = createWrapper({ options: [] });
      const vm = wrapper.vm as any;
      expect(vm.options).toEqual([]);
    });

    it('展开/折叠控制', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.expandedKeys).toEqual([0]);
    });
  });

  describe('条件渲染', () => {
    it('表头显示', () => {
      wrapper = createWrapper({ showHeader: true });
      expect(wrapper.find('.n-checkbox').exists()).toBe(true);
    });

    it('表头隐藏', () => {
      wrapper = createWrapper({ showHeader: false });
      expect(wrapper.find('.n-checkbox').exists()).toBe(false);
    });
  });

  describe('异步加载/请求', () => {
    it('getMenuList 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getMenuList).toBe('function');
    });

    it('getCheckedMenuIds 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getCheckedMenuIds).toBe('function');
    });
  });

  describe('用户交互', () => {
    it('全选/反选', () => {
      wrapper = createWrapper({ options: mockMenuData });
      const vm = wrapper.vm as any;
      vm.handleCheckedTreeNodeAll(true);
      expect(vm.checkedKeys).toBeTruthy();
    });
  });
});
