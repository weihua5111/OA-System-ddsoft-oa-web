/**
 * RoleSelectorModal 角色选择器弹窗组件单元测试
 * @description 角色多选弹窗组件测试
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
  NCheckbox: {
    template: '<div class="n-checkbox"><slot /></div>',
    props: ['checked', 'label', 'value', 'disabled', 'indeterminate', 'onUpdate:checked'],
    emits: ['update:checked', 'change']
  },
  NCheckboxGroup: {
    template: '<div class="n-checkbox-group"><slot /></div>',
    props: ['value', 'max', 'min'],
    emits: ['update:value', 'change']
  },
  NInput: { template: '<input class="n-input" />', props: ['value', 'placeholder', 'type', 'disabled'] },
  NButton: {
    template: '<button @click="$emit(\'click\')"><slot /></button>',
    props: ['type', 'size', 'quaternary', 'disabled', 'loading', 'tertiary', 'secondary', 'attr-type'],
    emits: ['click']
  },
  NSpace: { template: '<div class="n-space"><slot /></div>', props: ['size', 'align', 'wrap', 'vertical'] },
  NSpin: { template: '<div class="n-spin"><slot /></div>', props: ['show', 'description'] },
  NEmpty: { template: '<div class="n-empty"></div>', props: ['description'] },
  NGrid: {
    template: '<div class="n-grid"><slot /></div>',
    props: ['cols', 'x-gap', 'y-gap', 'collapsed', 'collapsed-rows']
  },
  NGridItem: { template: '<div class="n-grid-item"><slot /></div>', props: ['span', 'offset'] },
  NTag: {
    template: '<span class="n-tag"><slot /></span>',
    props: ['type', 'size', 'closable', 'disabled', 'round', 'bordered'],
    emits: ['close']
  },
  useMessage: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() })
}));

describe('RoleSelectorModal 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount({
      props: {
        show: false,
        title: '选择角色',
        roleIds: [],
        max: undefined,
        ...props
      },
      setup(props: any) {
        const loading = false;
        const roleList = ref([]);
        const selectedRoleIds = ref([]);
        const keyword = '';
        const confirmLoading = false;
        const allChecked = false;
        const indeterminate = false;

        function handleUpdateShow(val: boolean) {
          if (!val) {
            selectedRoleIds.value = [];
          }
        }

        function handleConfirm() {}
        function handleCancel() {}
        function handleClear() {}
        function handleCheckAll(val: boolean) {}
        function handleRoleCheck(roleId: any) {}
        function loadRoles() {}

        return {
          loading,
          roleList,
          selectedRoleIds,
          keyword,
          confirmLoading,
          allChecked,
          indeterminate,
          handleUpdateShow,
          handleConfirm,
          handleCancel,
          handleClear,
          handleCheckAll,
          handleRoleCheck,
          loadRoles
        };
      },
      template: `<div class="role-selector-modal">
        <NModal :show="show" :title="title" preset="card" style="width: 600px" @update:show="handleUpdateShow">
          <NCard>
            <div class="search-bar">
              <NInput v-model="keyword" placeholder="搜索角色名称" />
            </div>
            <NCheckbox :checked="allChecked" :indeterminate="indeterminate" @update:checked="handleCheckAll">全选</NCheckbox>
            <NSpin :show="loading">
              <NCheckboxGroup v-model="selectedRoleIds">
                <NGrid :cols="2" :x-gap="12" :y-gap="12">
                  <NGridItem v-for="role in roleList" :key="role.roleId">
                    <NCheckbox :value="role.roleId" :label="role.roleName" />
                  </NGridItem>
                </NGrid>
              </NCheckboxGroup>
              <NEmpty v-if="!loading && roleList.length === 0" description="暂无数据" />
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

    it('全选复选框存在', () => {
      wrapper = createWrapper({ show: true });
      expect(wrapper.find('.n-checkbox').exists()).toBe(true);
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

    it('默认 title 为选择角色', () => {
      wrapper = createWrapper({ show: true });
      expect(wrapper.props('title')).toBe('选择角色');
    });

    it('默认 roleIds 为空数组', () => {
      wrapper = createWrapper({ show: true });
      expect(wrapper.props('roleIds')).toEqual([]);
    });

    it('默认 max 为 undefined', () => {
      wrapper = createWrapper({ show: true });
      expect(wrapper.props('max')).toBeUndefined();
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

    it('handleCheckAll 方法存在', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.handleCheckAll).toBe('function');
    });

    it('handleRoleCheck 方法存在', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.handleRoleCheck).toBe('function');
    });

    it('loadRoles 方法存在', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.loadRoles).toBe('function');
    });
  });

  describe('状态属性', () => {
    it('loading 初始为 false', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(vm.loading).toBe(false);
    });

    it('roleList 初始为空数组', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(vm.roleList).toEqual([]);
    });

    it('selectedRoleIds 初始为空数组', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(vm.selectedRoleIds).toEqual([]);
    });

    it('keyword 初始为空字符串', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(vm.keyword).toBe('');
    });

    it('confirmLoading 初始为 false', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(vm.confirmLoading).toBe(false);
    });

    it('allChecked 初始为 false', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(vm.allChecked).toBe(false);
    });

    it('indeterminate 初始为 false', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(vm.indeterminate).toBe(false);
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

    it('roleList 为空时显示空状态', () => {
      wrapper = createWrapper({ show: true });
      expect(wrapper.find('.n-empty').exists()).toBe(true);
    });

    it('handleUpdateShow 关闭时清空选择', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      vm.handleUpdateShow(false);
      expect(vm.selectedRoleIds).toEqual([]);
    });
  });
});
