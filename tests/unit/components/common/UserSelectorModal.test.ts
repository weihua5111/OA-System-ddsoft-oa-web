/**
 * common/UserSelectorModal 组件单元测试
 * @description common/UserSelectorModal.vue 重导出包装组件测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import UserSelectorModal from '@/components/common/UserSelectorModal.vue';

vi.mock('@/service/api/system/user', () => ({
  fetchGetUserList: vi.fn().mockResolvedValue({
    error: null,
    data: { list: [], total: 0 }
  }),
  fetchGetDeptUserList: vi.fn().mockResolvedValue({
    error: null,
    data: []
  })
}));

vi.mock('naive-ui', () => ({
  NModal: { template: '<div class="n-modal"><slot /></div>' },
  NCard: { template: '<div class="n-card"><slot /></div>' },
  NInput: { template: '<input />' },
  NButton: { template: '<button><slot /></button>' },
  NTable: { template: '<div class="n-table"></div>' },
  NTag: { template: '<span class="n-tag"></span>' },
  NEmpty: { template: '<div class="n-empty"></div>' },
  NGrid: { template: '<div class="n-grid"><slot /></div>' },
  NGridItem: { template: '<div class="n-grid-item"><slot /></div>' },
  NTabs: { template: '<div class="n-tabs"><slot /></div>' },
  NTabPane: { template: '<div class="n-tab-pane"><slot /></div>' },
  NCheckbox: { template: '<input type="checkbox" />' },
  NSpin: { template: '<div class="n-spin"></div>' },
  useMessage: () => ({
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    info: vi.fn()
  })
}));

vi.mock('@/hooks/common/router', () => ({
  useRouterPush: vi.fn().mockReturnValue({
    routerPushByKey: vi.fn()
  })
}));

describe('common/UserSelectorModal 组件测试（重导出包装）', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(UserSelectorModal, {
      props: {
        visible: false,
        modelValue: [],
        single: false,
        limit: 0,
        zIndex: 4000,
        ...props
      },
      global: {
        stubs: {
          'n-modal': true,
          'n-card': true,
          'n-input': true,
          'n-button': true,
          'n-table': true,
          'n-tag': true,
          'n-empty': true,
          'n-grid': true,
          'n-grid-item': true,
          'n-tabs': true,
          'n-tab-pane': true,
          'n-checkbox': true,
          'n-spin': true
        }
      }
    });
  };

  afterEach(() => {
    wrapper?.unmount();
  });

  describe('渲染测试', () => {
    it('组件正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('visible')).toBe(false);
      expect(wrapper.props('single')).toBe(false);
      expect(wrapper.props('limit')).toBe(0);
      expect(wrapper.props('zIndex')).toBe(4000);
    });

    it('单选模式', () => {
      wrapper = createWrapper({ single: true });
      expect(wrapper.props('single')).toBe(true);
    });

    it('限制选择数量', () => {
      wrapper = createWrapper({ limit: 5 });
      expect(wrapper.props('limit')).toBe(5);
    });

    it('弹窗层级', () => {
      wrapper = createWrapper({ zIndex: 5000 });
      expect(wrapper.props('zIndex')).toBe(5000);
    });
  });

  describe('v-model 绑定', () => {
    it('visible v-model', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(vm.visible).toBe(true);
    });

    it('modelValue v-model', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(Array.isArray(vm.modelValue)).toBe(true);
    });
  });

  describe('状态初始化', () => {
    it('activeTab 初始为 often', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.activeTab).toBe('often');
    });

    it('searchText 初始为空', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.searchText).toBe('');
    });

    it('selectedUsers 初始为空', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(Array.isArray(vm.selectedUsers)).toBe(true);
    });

    it('tableLoading 初始为 false', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.tableLoading).toBe(false);
    });

    it('selectAll 初始为 false', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.selectAll).toBe(false);
    });
  });

  describe('分页配置', () => {
    it('默认分页参数', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.pagination.page).toBe(1);
      expect(vm.pagination.pageSize).toBe(8);
      expect(vm.pagination.total).toBe(0);
    });
  });

  describe('方法测试', () => {
    it('handleSearchInput 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleSearchInput).toBe('function');
    });

    it('handleTabChange 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleTabChange).toBe('function');
    });

    it('handlePageChange 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handlePageChange).toBe('function');
    });

    it('handlePageSizeChange 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handlePageSizeChange).toBe('function');
    });

    it('handleRowSelect 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleRowSelect).toBe('function');
    });

    it('handleSelectAll 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleSelectAll).toBe('function');
    });

    it('handleRemoveUser 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleRemoveUser).toBe('function');
    });

    it('handleConfirm 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleConfirm).toBe('function');
    });

    it('handleClose 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleClose).toBe('function');
    });

    it('handleCancel 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleCancel).toBe('function');
    });

    it('initSelectedUsers 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.initSelectedUsers).toBe('function');
    });

    it('loadUserList 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.loadUserList).toBe('function');
    });
  });

  describe('事件触发', () => {
    it('handleClose 触发 update:visible', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.handleClose();
      expect(wrapper.emitted('update:visible')).toBeTruthy();
    });

    it('handleCancel 触发 cancel 事件', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.handleCancel();
      expect(wrapper.emitted('cancel')).toBeTruthy();
    });
  });

  describe('边界条件', () => {
    it('空 modelValue', () => {
      wrapper = createWrapper({ modelValue: [] });
      expect(wrapper.props('modelValue')).toEqual([]);
    });

    it('带初始值的 modelValue', () => {
      const initialUsers = [{ id: 1, name: '张三' }];
      wrapper = createWrapper({ modelValue: initialUsers });
      const vm = wrapper.vm as any;
      expect(vm.selectedUsers).toHaveLength(1);
    });
  });
});
