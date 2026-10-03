/**
 * CreateFlowGroupModal 组件单元测试
 * @description 新建/编辑流程分类弹窗组件
 */
import { nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CreateFlowGroupModal from '@/views/workflow/settings/components/CreateFlowGroupModal.vue';

vi.mock('@/service/api/workflow', () => ({
  fetchSaveProcate: vi.fn(() => Promise.resolve({}))
}));

// Mock naive-ui 组件
const mockNModal = {
  template: '<div class="n-modal"><slot /></div>',
  props: ['show', 'preset', 'title', 'style', 'loading', 'positiveText', 'negativeText'],
  emits: ['update:show', 'positive-click', 'negative-click', 'close']
};

describe('CreateFlowGroupModal 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(CreateFlowGroupModal, {
      props: {
        visible: false,
        mode: 'create',
        data: null,
        treeData: [],
        ...props
      },
      global: {
        stubs: {
          'n-modal': mockNModal,
          'n-spin': { template: '<div class="n-spin"><slot /></div>', props: ['show'] },
          'n-form': {
            template: '<form class="n-form"><slot /></form>',
            props: ['model', 'rules', 'labelPlacement', 'labelWidth']
          },
          'n-form-item': { template: '<div class="n-form-item"><slot /></div>', props: ['label', 'path', 'required'] },
          'n-input': { template: '<input class="n-input" />', props: ['value', 'placeholder', 'maxlength'] },
          'n-input-number': { template: '<input class="n-input-number" />', props: ['value', 'min', 'max'] },
          'n-button': { template: '<button class="n-button"><slot /></button>', props: ['type', 'size', 'loading'] },
          'n-space': { template: '<div class="n-space"><slot /></div>', props: ['justify'] },
          'n-select': { template: '<select class="n-select"></select>', props: ['value', 'options', 'placeholder'] },
          'n-upload': {
            template: '<div class="n-upload"><slot /></div>',
            props: ['action', 'headers', 'max', 'accept']
          },
          'n-image': { template: '<img class="n-image" />', props: ['src', 'width', 'height', 'objectFit'] }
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
    it('正常数据渲染', () => {
      wrapper = createWrapper({ visible: true, treeData: [{ id: '1', name: '分类1' }] });
      expect(wrapper.exists()).toBe(true);
    });

    it('空数据渲染', () => {
      wrapper = createWrapper({ visible: true, treeData: [] });
      expect(wrapper.html()).toBeTruthy();
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper({ visible: true });
      expect(wrapper.props('visible')).toBe(false);
      expect(wrapper.props('mode')).toBe('create');
      expect(wrapper.props('treeData')).toEqual([]);
    });

    it('edit 模式 props', () => {
      wrapper = createWrapper({ visible: true, mode: 'edit', data: { id: '1', name: '测试分类' } });
      expect(wrapper.props('mode')).toBe('edit');
    });

    it('addChild 模式 props', () => {
      wrapper = createWrapper({ visible: true, mode: 'addChild', data: { id: '1', name: '父分类' } });
      expect(wrapper.props('mode')).toBe('addChild');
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
      // handleSubmit 成功后触发 success 事件
    });
  });

  describe('边界条件', () => {
    it('空表单数据初始化', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.initFormData();
      expect(vm.formData.name).toBe('');
      expect(vm.formData.sort).toBe(1);
    });

    it('编辑模式表单数据', () => {
      wrapper = createWrapper({
        visible: true,
        mode: 'edit',
        data: { id: '1', name: '测试', sort: 5, icon: '/icon.png' }
      });
      const vm = wrapper.vm as any;
      vm.initFormData();
      expect(vm.formData.name).toBe('测试');
      expect(vm.formData.sort).toBe(5);
    });

    it('添加子分类模式', () => {
      wrapper = createWrapper({
        visible: true,
        mode: 'addChild',
        data: { id: '1', pid: null, name: '父分类', sort: 1 }
      });
      const vm = wrapper.vm as any;
      vm.initFormData();
      expect(vm.formData.pid).toBe('1');
    });
  });

  describe('条件渲染', () => {
    it('新建模式标题', () => {
      wrapper = createWrapper({ visible: true, mode: 'create' });
      const vm = wrapper.vm as any;
      expect(vm.modalTitle).toBe('新建业务分类');
    });

    it('编辑模式标题', () => {
      wrapper = createWrapper({ visible: true, mode: 'edit' });
      const vm = wrapper.vm as any;
      expect(vm.modalTitle).toBe('编辑业务分类');
    });

    it('添加子分类标题', () => {
      wrapper = createWrapper({ visible: true, mode: 'addChild' });
      const vm = wrapper.vm as any;
      expect(vm.modalTitle).toBe('新增子分类');
    });
  });

  describe('异步加载/请求', () => {
    it('加载上级分类选项', () => {
      wrapper = createWrapper({ visible: true, treeData: [] });
      const vm = wrapper.vm as any;
      const loadParentOptions = vm.loadParentOptions;
      expect(typeof loadParentOptions).toBe('function');
    });

    it('提交表单方法', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      const handleSubmit = vm.handleSubmit;
      expect(typeof handleSubmit).toBe('function');
    });
  });

  describe('表单操作', () => {
    it('上传前校验 - 正确格式', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      const mockFile = { type: 'image/jpeg', file: { size: 1024 * 1024 } };
      const result = vm.handleBeforeUpload(mockFile);
      expect(result).toBe(true);
    });

    it('上传前校验 - 格式错误', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      const mockFile = { type: 'image/bmp', file: { size: 1024 } };
      const result = vm.handleBeforeUpload(mockFile);
      expect(result).toBe(false);
    });

    it('上传前校验 - 文件过大', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      const mockFile = { type: 'image/jpeg', file: { size: 5 * 1024 * 1024 } };
      const result = vm.handleBeforeUpload(mockFile);
      expect(result).toBe(false);
    });

    it('清除图标', () => {
      wrapper = createWrapper({ visible: true });
      const vm = wrapper.vm as any;
      vm.fileList = [{ id: '1', name: 'icon.png' }];
      vm.formData.icon = '/icon.png';
      vm.clearIcon();
      expect(vm.formData.icon).toBe('');
    });
  });
});
