import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AppSpecialVue from '@/views/app-special/index.vue';

// Mock naive-ui
vi.mock('naive-ui', () => ({
  NCard: {
    name: 'NCard',
    props: ['bordered', 'hoverable'],
    template: '<div class="n-card"><slot /><slot name="header" /><slot name="footer" /></div>'
  },
  NTabs: {
    name: 'NTabs',
    props: ['value', 'type'],
    template: '<div class="n-tabs"><slot /></div>'
  },
  NTabPane: {
    name: 'NTabPane',
    props: ['name', 'tab'],
    template: '<div class="n-tab-pane"><slot /></div>'
  },
  NGrid: {
    name: 'NGrid',
    props: ['cols', 'x-gap', 'y-gap'],
    template: '<div class="n-grid"><slot /></div>'
  },
  NGi: {
    name: 'NGi',
    props: ['span'],
    template: '<div class="n-gi"><slot /></div>'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'size'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>'
  },
  NAvatar: {
    name: 'NAvatar',
    props: ['size', 'src', 'round'],
    template: '<img class="n-avatar" />'
  },
  NBadge: {
    name: 'NBadge',
    props: ['value', 'type'],
    template: '<div class="n-badge"></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty"></div>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show'],
    template: '<div class="n-spin"><slot /></div>'
  },
  NInput: {
    name: 'NInput',
    props: ['value', 'type', 'placeholder', 'readonly'],
    template: '<input class="n-input" />'
  },
  NModal: {
    name: 'NModal',
    props: ['preset', 'title', 'show', 'mask-closable', 'style', 'bordered'],
    template: '<div class="n-modal"><slot /><slot name="footer" /></div>'
  },
  NForm: {
    name: 'NForm',
    props: ['label-placement', 'label-width'],
    template: '<div class="n-form"><slot /></div>'
  },
  NFormItem: {
    name: 'NFormItem',
    props: ['label', 'required'],
    template: '<div class="n-form-item"><slot /></div>'
  },
  NSelect: {
    name: 'NSelect',
    props: ['value', 'options', 'placeholder', 'multiple'],
    template: '<div class="n-select"></div>'
  },
  NUpload: {
    name: 'NUpload',
    props: ['action', 'headers', 'data', 'file-list', 'max', 'accept'],
    template: '<div class="n-upload"><slot /></div>'
  },
  NSwitch: {
    name: 'NSwitch',
    props: ['value'],
    template: '<div class="n-switch"></div>'
  },
  useMessage: () => ({
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn(),
    info: vi.fn()
  })
}));

// Mock API
vi.mock('@/service/api/modules/businessSpecial', () => ({
  fetchAppSpecialList: vi.fn().mockResolvedValue({ data: [] }),
  fetchAppSpecial: vi.fn().mockResolvedValue({ data: null }),
  saveAppSpecial: vi.fn().mockResolvedValue({ code: 0, msg: '操作成功' }),
  deleteAppSpecial: vi.fn().mockResolvedValue({ code: 0, msg: '操作成功' })
}));

vi.mock('@/service/api/module', () => ({
  fetchGetColumnList: vi.fn().mockResolvedValue({ data: [] }),
  fetchGetClassList: vi.fn().mockResolvedValue({ data: [] })
}));

describe('AppSpecial 组件测试', () => {
  const createWrapper = () => {
    return mount(AppSpecialVue, {
      global: {
        stubs: {
          'n-card': { template: '<div class="n-card"><slot /><slot name="header" /><slot name="footer" /></div>' },
          'n-tabs': { template: '<div class="n-tabs"><slot /></div>' },
          'n-tab-pane': { template: '<div class="n-tab-pane"><slot /></div>' },
          'n-grid': { template: '<div class="n-grid"><slot /></div>' },
          'n-gi': { template: '<div class="n-gi"><slot /></div>' },
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-avatar': { template: '<img class="n-avatar" />' },
          'n-badge': { template: '<div class="n-badge"></div>' },
          'n-empty': { template: '<div class="n-empty"></div>' },
          'n-spin': { template: '<div class="n-spin"><slot /></div>' },
          'n-input': { template: '<input class="n-input" />' },
          'n-modal': { template: '<div class="n-modal"><slot /><slot name="footer" /></div>' },
          'n-form': { template: '<div class="n-form"><slot /></div>' },
          'n-form-item': { template: '<div class="n-form-item"><slot /></div>' },
          'n-select': { template: '<div class="n-select"></div>' },
          'n-upload': { template: '<div class="n-upload"></div>' },
          'n-switch': { template: '<div class="n-switch"></div>' }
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
      expect(wrapper.find('.special-list').exists()).toBe(true);
    });

    it('应该渲染页面头部', () => {
      const wrapper = createWrapper();
      expect(wrapper.find('.n-card').exists()).toBe(true);
    });
  });

  describe('组件名称测试', () => {
    it('组件应该有正确的名称', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.$options.name).toBe('SpecialList');
    });
  });

  describe('状态初始化测试', () => {
    it('loading 初始为 false', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.loading).toBe(false);
    });

    it('modalVisible 初始为 false', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.modalVisible).toBe(false);
    });

    it('editingId 初始为 null', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.editingId).toBeNull();
    });

    it('specialList 初始为空数组', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(Array.isArray(instance.specialList)).toBe(true);
    });

    it('columnList 初始为空数组', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(Array.isArray(instance.columnList)).toBe(true);
    });
  });

  describe('表单数据测试', () => {
    it('formData 应该有默认值', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.formData.name).toBe('');
      expect(instance.formData.title).toBe('');
      expect(instance.formData.columnId).toBe('');
    });

    it('formData.backgroundType 初始为 0', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      expect(instance.formData.backgroundType).toBe('0');
    });
  });

  describe('方法测试', () => {
    it('handleAdd 应该打开弹窗并重置表单', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.handleAdd();
      expect(instance.modalVisible).toBe(true);
      expect(instance.editingId).toBeNull();
    });

    it('addClassification 应该添加分类项', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      const initialLength = instance.formData.classificationName.length;
      instance.addClassification();
      expect(instance.formData.classificationName.length).toBe(initialLength + 1);
    });

    it('removeClassification 应该删除分类项', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.formData.classificationName = [{ className: 'test1' }, { className: 'test2' }];
      instance.removeClassification(0);
      expect(instance.formData.classificationName.length).toBe(1);
    });
  });

  describe('事件处理测试', () => {
    it('handleColumnChange 应该更新分类列表', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      instance.handleColumnChange('col1');
      expect(instance.formData.columnId).toBe('col1');
    });

    it('handleCoverChange 应该更新封面', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      const fileList = [{ status: 'done', response: { data: { relativeUrl: '/test.png' } } }];
      instance.handleCoverChange({ fileList: fileList as any });
      expect(instance.formData.coverImage).toBe('/test.png');
    });

    it('handleImageChange 应该更新背景图片', async () => {
      const wrapper = createWrapper();
      await flushPromises();
      const instance = wrapper.vm as any;
      const fileList = [{ status: 'done', response: { data: { relativeUrl: '/bg.png' } } }];
      instance.handleImageChange({ fileList: fileList as any });
      expect(instance.formData.image).toBe('/bg.png');
    });
  });
});
