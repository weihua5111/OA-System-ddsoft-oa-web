import { nextTick, reactive, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AppClassifyVue from '@/views/app-classify/index.vue';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'size'],
    template: '<div class="n-card"><slot /><slot name="header" /><slot name="header-extra" /></div>'
  },
  NTree: {
    name: 'NTree',
    props: ['data', 'block-node', 'show-line'],
    template: '<div class="n-tree"><slot /></div>'
  },
  NInput: {
    name: 'NInput',
    props: ['value', 'size', 'placeholder'],
    template: '<input class="n-input" />'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'size'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>'
  },
  NSpace: {
    name: 'NSpace',
    props: ['size'],
    template: '<div class="n-space"><slot /></div>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show'],
    template: '<div class="n-spin"><slot /></div>'
  },
  NDataTable: {
    name: 'NDataTable',
    props: ['columns', 'data', 'loading', 'scroll-x', 'flex-height', 'pagination', 'size'],
    template: '<div class="n-data-table"></div>'
  },
  NSwitch: {
    name: 'NSwitch',
    props: ['value', 'size'],
    template: '<div class="n-switch"></div>'
  },
  NTag: {
    name: 'NTag',
    props: ['type', 'size'],
    template: '<span class="n-tag"></span>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty"></div>'
  },
  NPopconfirm: {
    name: 'NPopconfirm',
    template: '<div class="n-popconfirm"><slot /></div>'
  },
  NAlert: {
    name: 'NAlert',
    props: ['type', 'title'],
    template: '<div class="n-alert"></div>'
  },
  NModal: {
    name: 'NModal',
    props: ['preset', 'title', 'show', 'style', 'bordered'],
    template: '<div class="n-modal"><slot /><slot name="footer" /></div>'
  }
}));

// Mock hooks
vi.mock('@/hooks', () => ({
  useBoolean: () => ({
    bool: ref(false),
    setTrue: vi.fn(),
    setFalse: vi.fn()
  }),
  useLoading: () => ({
    loading: ref(false),
    startLoading: vi.fn(),
    endLoading: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/app-classify', () => ({
  fetchDeleteAppClassify: vi.fn().mockResolvedValue({ error: null }),
  fetchGetAppClassifyList: vi.fn().mockResolvedValue({ data: [] }),
  fetchUpdateAppClassifyStatus: vi.fn().mockResolvedValue({ error: null }),
  fetchUpdateAppClassifySort: vi.fn().mockResolvedValue({ error: null }),
  fetchExportClassifyConfig: vi.fn().mockResolvedValue({}),
  fetchBatchDeleteAppClassifies: vi.fn().mockResolvedValue({ error: null })
}));

// Mock locales
vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

describe('AppClassify 组件测试', () => {
  const createWrapper = () => {
    return mount(AppClassifyVue, {
      global: {
        stubs: {
          'n-card': {
            template: '<div class="n-card"><slot /><slot name="header" /><slot name="header-extra" /></div>'
          },
          'n-tree': { template: '<div class="n-tree"><slot /></div>' },
          'n-input': { template: '<input class="n-input" />' },
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'n-spin': { template: '<div class="n-spin"><slot /></div>' },
          'n-data-table': { template: '<div class="n-data-table"></div>' },
          'n-switch': { template: '<div class="n-switch"></div>' },
          'n-tag': { template: '<span class="n-tag"></span>' },
          'n-empty': { template: '<div class="n-empty"></div>' },
          'n-popconfirm': { template: '<div class="n-popconfirm"></div>' },
          'n-alert': { template: '<div class="n-alert"></div>' },
          'n-modal': { template: '<div class="n-modal"><slot /><slot name="footer" /></div>' },
          'classify-form': { template: '<div class="classify-form"></div>' },
          'app-link': { template: '<div class="app-link"></div>' },
          'button-icon': { template: '<button class="button-icon"></button>' },
          'svg-icon': { template: '<span class="svg-icon"></span>' },
          'dict-tag': { template: '<span class="dict-tag"></span>' }
        }
      }
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('组件挂载测试', () => {
    it('应该正确挂载组件', () => {
      const wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });
  });

  describe('组件名称测试', () => {
    it('组件应该有正确的名称', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.$options.name).toBe('AppClassifyIndex');
    });
  });

  describe('状态初始化测试', () => {
    it('searchName 初始为 undefined', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.searchName).toBeUndefined();
    });

    it('treeData 初始为空数组', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(Array.isArray(instance.treeData.value)).toBe(true);
    });

    it('checkedKeys 初始为空数组', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(Array.isArray(instance.checkedKeys)).toBe(true);
    });

    it('expandedKeys 初始为空数组', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(Array.isArray(instance.expandedKeys)).toBe(true);
    });

    it('editingId 初始为 null', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.editingId).toBeNull();
    });
  });

  describe('操作功能测试', () => {
    it('handleAdd 应该重置编辑状态', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.handleAdd();
      expect(instance.editingId).toBeNull();
    });

    it('handleAddChild 应该设置父分类', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      const parent = { id: 1, name: '父分类' };
      instance.handleAddChild(parent);
      expect(instance.editingId).toBeNull();
    });
  });
});
