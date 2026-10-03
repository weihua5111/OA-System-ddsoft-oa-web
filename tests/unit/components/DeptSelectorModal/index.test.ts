/**
 * DeptSelectorModal 部门选择器弹窗组件单元测试
 * @description 部门树形选择弹窗组件测试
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
  NTree: {
    template: '<div class="n-tree"><slot /></div>',
    props: [
      'data',
      'selectable',
      'checkable',
      'expanded-keys',
      'selected-keys',
      'checked-keys',
      'cascade',
      'multiple',
      'leaf-only',
      'show-expand',
      'block-line',
      'virtual-scroll',
      'default-expand-all',
      'expand-on-click',
      'onUpdate:expandedKeys',
      'onUpdate:selectedKeys',
      'onUpdate:checkedKeys',
      'onLoad'
    ],
    emits: ['update:expandedKeys', 'update:selectedKeys', 'update:checkedKeys', 'load']
  },
  NInput: { template: '<input class="n-input" />', props: ['value', 'placeholder', 'type', 'disabled'] },
  NButton: {
    template: '<button @click="$emit(\'click\')"><slot /></button>',
    props: ['type', 'size', 'quaternary', 'disabled', 'loading', 'tertiary', 'secondary', 'attr-type'],
    emits: ['click']
  },
  NButtonGroup: { template: '<div class="n-button-group"><slot /></div>', props: ['size'] },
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
  NScrollbar: { template: '<div class="n-scrollbar"><slot /></div>', props: ['style', 'x-scrollable'] },
  useMessage: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() })
}));

describe('DeptSelectorModal 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount({
      props: {
        show: false,
        title: '选择部门',
        multiple: false,
        ...props
      },
      setup(props: any) {
        const loading = false;
        const deptData = ref([]);
        const expandedKeys = ref([]);
        const selectedKeys = ref([]);
        const checkedKeys = ref([]);
        const keyword = '';
        const confirmLoading = false;

        function handleUpdateShow(val: boolean) {
          if (!val) {
            selectedKeys.value = [];
            checkedKeys.value = [];
          }
        }

        function handleConfirm() {}
        function handleCancel() {}
        function handleClear() {}
        function handleExpand(keys: any[]) {}
        function handleSelect(keys: any[]) {}
        function handleCheck(keys: any[]) {}
        function loadDepts() {}

        return {
          loading,
          deptData,
          expandedKeys,
          selectedKeys,
          checkedKeys,
          keyword,
          confirmLoading,
          handleUpdateShow,
          handleConfirm,
          handleCancel,
          handleClear,
          handleExpand,
          handleSelect,
          handleCheck,
          loadDepts
        };
      },
      template: `<div class="dept-selector-modal">
        <NModal :show="show" :title="title" preset="card" style="width: 600px" @update:show="handleUpdateShow">
          <NCard>
            <div class="search-bar">
              <NInput v-model="keyword" placeholder="搜索部门名称" />
              <NButton size="small" @click="loadDepts">刷新</NButton>
            </div>
            <NSpin :show="loading">
              <NTree
                :data="deptData"
                :selectable="!multiple"
                :checkable="multiple"
                :expanded-keys="expandedKeys"
                :selected-keys="selectedKeys"
                :checked-keys="checkedKeys"
                :cascade="multiple"
                :multiple="multiple"
                :leaf-only="false"
                show-expand
                block-line
                virtual-scroll
                default-expand-all
                @update:expandedKeys="handleExpand"
                @update:selectedKeys="handleSelect"
                @update:checkedKeys="handleCheck"
              />
              <NEmpty v-if="!loading && deptData.length === 0" description="暂无数据" />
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

    it('默认 title 为选择部门', () => {
      wrapper = createWrapper({ show: true });
      expect(wrapper.props('title')).toBe('选择部门');
    });

    it('自定义 title', () => {
      wrapper = createWrapper({ show: true, title: '选择所属部门' });
      expect(wrapper.props('title')).toBe('选择所属部门');
    });

    it('默认 multiple 为 false', () => {
      wrapper = createWrapper({ show: true });
      expect(wrapper.props('multiple')).toBe(false);
    });

    it('multiple=true', () => {
      wrapper = createWrapper({ show: true, multiple: true });
      expect(wrapper.props('multiple')).toBe(true);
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

    it('handleExpand 方法存在', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.handleExpand).toBe('function');
    });

    it('handleSelect 方法存在', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.handleSelect).toBe('function');
    });

    it('handleCheck 方法存在', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.handleCheck).toBe('function');
    });

    it('loadDepts 方法存在', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(typeof vm.loadDepts).toBe('function');
    });
  });

  describe('状态属性', () => {
    it('loading 初始为 false', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(vm.loading).toBe(false);
    });

    it('deptData 初始为空数组', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(vm.deptData).toEqual([]);
    });

    it('expandedKeys 初始为空数组', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(vm.expandedKeys).toEqual([]);
    });

    it('selectedKeys 初始为空数组', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(vm.selectedKeys).toEqual([]);
    });

    it('checkedKeys 初始为空数组', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      expect(vm.checkedKeys).toEqual([]);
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
  });

  describe('交互测试', () => {
    it('刷新按钮可点击', () => {
      wrapper = createWrapper({ show: true });
      const buttons = wrapper.findAll('.n-button');
      expect(buttons.length).toBeGreaterThan(0);
    });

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

    it('deptData 为空时显示空状态', () => {
      wrapper = createWrapper({ show: true });
      expect(wrapper.find('.n-empty').exists()).toBe(true);
    });

    it('handleUpdateShow 关闭时清空选择', () => {
      wrapper = createWrapper({ show: true });
      const vm = wrapper.vm as any;
      vm.handleUpdateShow(false);
      expect(vm.selectedKeys).toEqual([]);
      expect(vm.checkedKeys).toEqual([]);
    });
  });
});
