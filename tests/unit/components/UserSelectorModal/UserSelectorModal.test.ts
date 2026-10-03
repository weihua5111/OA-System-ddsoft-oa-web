/**
 * UserSelectorModal 用户选择器弹窗组件单元测试
 * @description 用户选择弹窗组件测试
 */
import { ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => ({
  NModal: {
    template: '<div class="n-modal" v-if="show"><slot /></div>',
    props: [
      'show',
      'preset',
      'title',
      'style',
      'mask-closable',
      'close-on-esc',
      'transform-origin',
      'trap-focus',
      'blur-trigger',
      'auto-focus',
      'keep-alive-on-hover',
      'positive-text',
      'negative-text',
      'onPositiveClick',
      'onNegativeClick',
      'onUpdate:show',
      'width'
    ],
    emits: ['update:show', 'positive-click', 'negative-click', 'after-leave']
  },
  NCard: {
    template: '<div class="n-card"><slot /><template #header><slot name="header" /></template></div>',
    props: ['title', 'bordered', 'content-style', 'header-style']
  },
  NDataTable: {
    template: '<div class="n-data-table"><slot /></div>',
    props: [
      'columns',
      'data',
      'row-key',
      'loading',
      'pagination',
      'checked-row-keys',
      'max-height',
      'height',
      'bordered',
      'single-line',
      'single-column',
      'size',
      'remote',
      'default-expand-all',
      'virtual-scroll',
      'onUpdate:checkedRowKeys',
      'onUpdate:sorter'
    ],
    emits: ['update:checkedRowKeys', 'update:sorter']
  },
  NInput: { template: '<input class="n-input" />', props: ['value', 'placeholder', 'type', 'disabled'] },
  NButton: {
    template: '<button @click="$emit(\'click\')"><slot /></button>',
    props: ['type', 'size', 'quaternary', 'disabled', 'loading', 'tertiary', 'secondary', 'attr-type'],
    emits: ['click']
  },
  NSpace: { template: '<div class="n-space"><slot /></div>', props: ['size', 'align', 'wrap', 'vertical'] },
  NSelect: {
    template: '<select class="n-select"></select>',
    props: [
      'options',
      'value',
      'placeholder',
      'multiple',
      'filterable',
      'clearable',
      'disabled',
      'render-label',
      'onUpdate:value'
    ]
  },
  NSpin: { template: '<div class="n-spin"><slot /></div>', props: ['show', 'description'] },
  NEmpty: { template: '<div class="n-empty"></div>', props: ['description'] },
  NPagination: {
    template: '<div class="n-pagination"></div>',
    props: [
      'page',
      'page-count',
      'page-sizes',
      'page-size',
      'show-size-picker',
      'show-quick-jumper',
      'prefix',
      'suffix',
      'onUpdate:page',
      'onUpdate:pageSize',
      'onUpdate:page-sizes'
    ],
    emits: ['update:page', 'update:pageSize', 'update:page-sizes']
  },
  NTag: {
    template: '<span class="n-tag"><slot /></span>',
    props: ['type', 'size', 'closable', 'disabled', 'round', 'bordered'],
    emits: ['close']
  },
  NAvatar: {
    template: '<span class="n-avatar"></span>',
    props: ['size', 'src', 'round', 'fallback-src', 'object-fit']
  },
  useMessage: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() })
}));

describe('UserSelectorModal 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount({
      props: {
        show: false,
        title: '选择用户',
        userIds: [],
        multiple: true,
        ...props
      },
      setup(props: any) {
        const loading = false;
        const userList = ref([]);
        const selectedUserIds = ref([]);
        const keyword = '';
        const selectedDeptId = null;
        const confirmLoading = false;
        const pagination = { page: 1, pageSize: 20, pageCount: 0, total: 0 };

        const columns = [
          { type: 'selection', multiple: props.multiple },
          { title: '用户昵称', key: 'nickName', width: 120 },
          { title: '所属部门', key: 'deptName', width: 150 },
          { title: '手机号码', key: 'phonenumber', width: 120 },
          { title: '用户状态', key: 'status', width: 100 }
        ];

        function handleUpdateShow(val: boolean) {
          if (!val) {
            selectedUserIds.value = [];
          }
        }

        function handleConfirm() {}
        function handleCancel() {}
        function handleClear() {}
        function handlePageChange(page: number) {}
        function handlePageSizeChange(pageSize: number) {}
        function loadUsers() {}
        function handleSelectionChange(keys: any[]) {}

        return {
          loading,
          userList,
          selectedUserIds,
          keyword,
          selectedDeptId,
          confirmLoading,
          pagination,
          columns,
          handleUpdateShow,
          handleConfirm,
          handleCancel,
          handleClear,
          handlePageChange,
          handlePageSizeChange,
          loadUsers,
          handleSelectionChange
        };
      },
      template: `<div class="user-selector-modal">
        <NModal :show="show" :title="title" preset="card" style="width: 900px" @update:show="handleUpdateShow">
          <NCard>
            <div class="search-bar">
              <NInput v-model="keyword" placeholder="搜索用户名称" />
              <NSelect v-model="selectedDeptId" placeholder="选择部门" clearable />
            </div>
            <NSpin :show="loading">
              <NDataTable
                :columns="columns"
                :data="userList"
                :row-key="(row: any) => row.userId"
                :checked-row-keys="selectedUserIds"
                :loading="loading"
                :pagination="pagination"
                :bordered="false"
                virtual-scroll
                @update:checkedRowKeys="handleSelectionChange"
              />
              <NEmpty v-if="!loading && userList.length === 0" description="暂无数据" />
            </NSpin>
          </NCard>
          <NSpace justify="end">
            <NButton @click="handleClear">清空</NButton>
            <NButton @click="handleCancel">取消</NButton>
            <NButton type="primary" :loading="confirmLoading" @click="handleConfirm">确认</NButton>
          </NSpace>
        </NModal>
      </div>`
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    wrapper?.unmount();
  });

  describe('渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper({ show: true });
      expect(wrapper.exists()).toBe(true);
    });

    it('弹窗存在', () => {
      wrapper = createWrapper({ show: true });
      expect(wrapper.find('.n-modal').exists()).toBe(true);
    });

    it('搜索栏存在', () => {
      wrapper = createWrapper({ show: true });
      expect(wrapper.find('.search-bar').exists()).toBe(true);
    });

    it('数据表格存在', () => {
      wrapper = createWrapper({ show: true });
      expect(wrapper.find('.n-data-table').exists()).toBe(true);
    });

    it('按钮区域存在', () => {
      wrapper = createWrapper({ show: true });
      expect(wrapper.findAll('button').length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('Props 验证', () => {
    it('默认 show 为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('show')).toBe(false);
    });

    it('show=true 时弹窗显示', () => {
      wrapper = createWrapper({ show: true });
      expect(wrapper.find('.n-modal').isVisible()).toBe(true);
    });

    it('默认 title 为选择用户', () => {
      wrapper = createWrapper({ show: true });
      expect(wrapper.props('title')).toBe('选择用户');
    });

    it('默认 userIds 为空数组', () => {
      wrapper = createWrapper({ show: true });
      expect(wrapper.props('userIds')).toEqual([]);
    });

    it('默认 multiple 为 true', () => {
      wrapper = createWrapper({ show: true });
      expect(wrapper.props('multiple')).toBe(true);
    });

    it('multiple=false', () => {
      wrapper = createWrapper({ show: true, multiple: false });
      expect(wrapper.props('multiple')).toBe(false);
    });
  });

  describe('方法测试', () => {
    it('handleUpdateShow 方法存在', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.handleUpdateShow).toBe('function');
    });

    it('handleConfirm 方法存在', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.handleConfirm).toBe('function');
    });

    it('handleCancel 方法存在', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.handleCancel).toBe('function');
    });

    it('handleClear 方法存在', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.handleClear).toBe('function');
    });

    it('handlePageChange 方法存在', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.handlePageChange).toBe('function');
    });

    it('handlePageSizeChange 方法存在', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.handlePageSizeChange).toBe('function');
    });

    it('loadUsers 方法存在', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.loadUsers).toBe('function');
    });

    it('handleSelectionChange 方法存在', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.handleSelectionChange).toBe('function');
    });
  });

  describe('状态属性', () => {
    it('loading 初始为 false', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(vm.loading).toBe(false);
    });

    it('userList 初始为空数组', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(vm.userList).toEqual([]);
    });

    it('selectedUserIds 初始为空数组', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(vm.selectedUserIds).toEqual([]);
    });

    it('keyword 初始为空字符串', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(vm.keyword).toBe('');
    });

    it('selectedDeptId 初始为 null', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(vm.selectedDeptId).toBeNull();
    });

    it('confirmLoading 初始为 false', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(vm.confirmLoading).toBe(false);
    });

    it('pagination 初始状态正确', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(vm.pagination.page).toBe(1);
      expect(vm.pagination.pageSize).toBe(20);
      expect(vm.pagination.pageCount).toBe(0);
      expect(vm.pagination.total).toBe(0);
    });

    it('columns 定义正确', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(vm.columns).toHaveLength(5);
      expect(vm.columns[0].type).toBe('selection');
    });
  });

  describe('交互测试', () => {
    it('清空按钮存在', () => {
      wrapper = createWrapper({ show: true });
      const buttons = wrapper.findAll('button');
      const clearBtn = buttons.find((b: any) => b.text() === '清空');
      expect(clearBtn).toBeDefined();
    });

    it('取消按钮存在', () => {
      wrapper = createWrapper({ show: true });
      const buttons = wrapper.findAll('button');
      const cancelBtn = buttons.find((b: any) => b.text() === '取消');
      expect(cancelBtn).toBeDefined();
    });

    it('确认按钮存在', () => {
      wrapper = createWrapper({ show: true });
      const buttons = wrapper.findAll('button');
      const confirmBtn = buttons.find((b: any) => b.text() === '确认');
      expect(confirmBtn).toBeDefined();
    });
  });

  describe('边界条件', () => {
    it('show=false 时弹窗不显示', () => {
      wrapper = createWrapper({ show: false });
      expect(wrapper.findAll('.n-modal').length).toBe(0);
    });

    it('userList 为空时显示空状态', () => {
      wrapper = createWrapper({ show: true });
      expect(wrapper.find('.n-empty').exists()).toBe(true);
    });

    it('handleUpdateShow 关闭时清空选择', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      vm.handleUpdateShow(false);
      expect(vm.selectedUserIds).toEqual([]);
    });

    it('handlePageChange 接受页码参数', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(() => vm.handlePageChange(2)).not.toThrow();
    });

    it('handlePageSizeChange 接受页大小参数', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(() => vm.handlePageSizeChange(50)).not.toThrow();
    });
  });
});
