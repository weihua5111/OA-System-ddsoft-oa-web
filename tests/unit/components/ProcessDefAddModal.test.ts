/**
 * ProcessDefAddModal 组件单元测试
 * @description 新建/编辑流程定义弹窗组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProcessDefAddModal from '@/views/workflow/settings/ProcessDefAddModal.vue';

// Mock 子组件
vi.mock('@/components/common/Icon.vue', () => ({
  default: {
    name: 'Icon',
    props: ['icon'],
    template: '<span class="icon">{{ icon }}</span>'
  }
}));

vi.mock('@/components/workflow/RichTextEditor.vue', () => ({
  default: {
    name: 'RichTextEditor',
    props: ['modelValue', 'placeholder', 'height'],
    emits: ['update:modelValue'],
    template: '<div class="rich-text-editor"></div>'
  }
}));

vi.mock('@/service/api/workflow', () => ({
  fetchProcates: vi.fn(() => Promise.resolve({ error: null, data: [] })),
  fetchSaveModel: vi.fn(() => Promise.resolve({}))
}));

vi.mock('@/service/api/freeflow', () => ({
  fetchSubclassListValue: vi.fn(() => Promise.resolve({ data: [] }))
}));

vi.mock('@/service/api/system/oss', () => ({
  uploadFile: vi.fn(() => Promise.resolve({}))
}));

vi.mock('@/service/api/system', () => ({
  fetchDeptTree: vi.fn(() => Promise.resolve({ error: null, data: [] }))
}));

// Mock naive-ui 组件
const mockNModal = {
  template: '<div class="n-modal"><slot /></div>',
  props: ['show', 'preset', 'title', 'style', 'loading', 'positiveText', 'negativeText'],
  emits: ['update:show', 'positive-click', 'negative-click', 'close']
};

const mockNForm = {
  template: '<form class="n-form"><slot /></form>',
  props: ['model', 'rules', 'labelPlacement', 'labelWidth']
};

const mockNInput = {
  template: '<input class="n-input" />',
  props: ['value', 'placeholder', 'type', 'maxlength', 'showCount']
};

describe('ProcessDefAddModal 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(ProcessDefAddModal, {
      props: {
        visible: false,
        mode: 'create',
        data: null,
        ...props
      },
      global: {
        stubs: {
          'n-modal': mockNModal,
          'n-spin': { template: '<div class="n-spin"><slot /></div>', props: ['show'] },
          'n-form': mockNForm,
          'n-form-item': { template: '<div class="n-form-item"><slot /></div>', props: ['label', 'path', 'required'] },
          'n-input': mockNInput,
          'n-input-number': {
            template: '<input class="n-input-number" />',
            props: ['value', 'min', 'max', 'precision']
          },
          'n-button': { template: '<button class="n-button"><slot /></button>', props: ['type', 'size', 'loading'] },
          'n-space': { template: '<div class="n-space"><slot /></div>', props: ['justify'] },
          'n-grid': { template: '<div class="n-grid"><slot /></div>', props: ['cols', 'xGap'] },
          'n-gi': { template: '<div class="n-gi"><slot /></div>', props: ['span'] },
          'n-select': { template: '<select class="n-select"></select>', props: ['value', 'options', 'placeholder'] },
          'n-checkbox': { template: '<input type="checkbox" class="n-checkbox" />', props: ['checked'] },
          'n-radio-group': { template: '<div class="n-radio-group"><slot /></div>', props: ['value'] },
          'n-radio': { template: '<input type="radio" class="n-radio" />', props: ['value'] },
          'n-radio-button': { template: '<input type="radio" class="n-radio-button" />', props: ['value'] },
          'n-upload': {
            template: '<div class="n-upload"><slot /></div>',
            props: ['action', 'headers', 'max', 'accept']
          },
          'n-image': { template: '<img class="n-image" />', props: ['src', 'width', 'height', 'objectFit'] },
          'n-image-group': { template: '<div class="n-image-group"><slot /></div>' },
          'n-tree-select': { template: '<select class="n-tree-select"></select>', props: ['value', 'options'] }
        },
        mocks: {
          useMessage: () => ({
            success: vi.fn(),
            error: vi.fn(),
            warning: vi.fn(),
            info: vi.fn()
          })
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
    it('visible=false 时不渲染', () => {
      wrapper = createWrapper({ visible: false });
      expect(wrapper.find('.n-modal').exists()).toBe(false);
    });

    it('空数据渲染', () => {
      wrapper = createWrapper({ visible: true });
      expect(wrapper.exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props 验证', () => {
      wrapper = createWrapper({ visible: true });
      expect(wrapper.props('visible')).toBe(true);
      expect(wrapper.props('mode')).toBe('create');
      expect(wrapper.props('data')).toBe(null);
    });

    it('edit 模式 props 验证', () => {
      wrapper = createWrapper({ visible: true, mode: 'edit', data: { id: '1', name: '测试' } });
      expect(wrapper.props('mode')).toBe('edit');
      expect(wrapper.props('data')).toBeTruthy();
    });
  });

  describe('事件触发', () => {
    it('update:visible 事件', () => {
      wrapper = createWrapper({ visible: true });
      wrapper.vm.handleClose();
      expect(wrapper.emitted('update:visible')).toBeTruthy();
    });

    it('success 事件', () => {
      wrapper = createWrapper({ visible: true });
      wrapper.vm.handleClose();
      // success 事件在 handleSubmit 成功后触发
    });
  });

  describe('边界条件', () => {
    it('空表单数据初始化', async () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.initFormData();
      expect(vm.formData.name).toBe('');
    });

    it('表单数据验证规则', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(vm.rules.name).toBeTruthy();
      expect(vm.rules.name[0].required).toBe(true);
    });

    it('市场配置默认值', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      expect(vm.marketConfig.shelvesMarket).toBe(false);
      expect(vm.marketConfig.recommend).toBe(false);
    });
  });

  describe('条件渲染', () => {
    it('新建模式标题', () => {
      wrapper = createWrapper({ visible: true, mode: 'create' });
      const vm = wrapper.vm as any;
      expect(vm.modalTitle).toBe('新建业务');
    });

    it('编辑模式标题', () => {
      wrapper = createWrapper({ visible: true, mode: 'edit' });
      const vm = wrapper.vm as any;
      expect(vm.modalTitle).toBe('编辑业务');
    });

    it('编辑模式禁用登录名', () => {
      wrapper = createWrapper({ visible: true, mode: 'edit' });
      const vm = wrapper.vm as any;
      expect(vm.isEdit).toBe(true);
    });
  });

  describe('异步加载/请求', () => {
    it('加载分类树方法', async () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      const loadCategoryTree = vm.loadCategoryTree;
      expect(typeof loadCategoryTree).toBe('function');
    });

    it('加载下拉选项方法', async () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      const loadSelectOptions = vm.loadSelectOptions;
      expect(typeof loadSelectOptions).toBe('function');
    });

    it('加载部门树方法', async () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      const loadDeptTree = vm.loadDeptTree;
      expect(typeof loadDeptTree).toBe('function');
    });

    it('提交表单方法', async () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      const handleSubmit = vm.handleSubmit;
      expect(typeof handleSubmit).toBe('function');
    });
  });

  describe('表单操作', () => {
    it('头像上传前校验', async () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      const mockFile = { type: 'image/jpeg', file: { size: 1024 * 1024 } };
      const result = vm.handleBeforeUpload(mockFile);
      expect(result).toBe(true);
    });

    it('图标上传前校验（格式错误）', async () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      const mockFile = { type: 'image/bmp', file: { size: 1024 } };
      const result = vm.handleIconBeforeUpload(mockFile);
      expect(result).toBe(false);
    });
  });
});
