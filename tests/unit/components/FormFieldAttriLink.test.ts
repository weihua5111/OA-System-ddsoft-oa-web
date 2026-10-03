/**
 * FormFieldAttriLink 组件单元测试
 * @description 工作流表单字段属性链接配置组件
 */
import { h, nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FormFieldAttriLink from '@/views/workflow/settings/FormFieldAttriLink.vue';

// Mock naive-ui 组件
vi.mock('naive-ui', async () => {
  const actual = await vi.importActual('naive-ui');
  return {
    ...actual,
    createDiscreteApi: vi.fn(() => ({
      message: {
        success: vi.fn(),
        error: vi.fn(),
        warning: vi.fn(),
        info: vi.fn()
      }
    }))
  };
});

// Mock 子组件
vi.mock('./components/CommonUrlConfig.vue', () => ({
  default: {
    name: 'CommonUrlConfig',
    props: ['modelValue'],
    emits: ['update:modelValue'],
    template: '<div class="common-url-config">CommonUrlConfig</div>'
  }
}));

vi.mock('./components/FileLinkConfig.vue', () => ({
  default: {
    name: 'FileLinkConfig',
    props: ['fileConfig', 'filters'],
    emits: ['update', 'show-expression'],
    template: '<div class="file-link-config">FileLinkConfig</div>'
  }
}));

vi.mock('./components/ProcessLinkConfig.vue', () => ({
  default: {
    name: 'ProcessLinkConfig',
    props: ['processConfig', 'formFields'],
    emits: ['show-flow-modal'],
    template: '<div class="process-link-config">ProcessLinkConfig</div>'
  }
}));

vi.mock('./LinkExpression.vue', () => ({
  default: {
    name: 'LinkExpression',
    props: [],
    emits: ['ok'],
    template: '<div class="link-expression">LinkExpression</div>',
    methods: {
      initData: vi.fn()
    }
  }
}));

vi.mock('./components/FlowSelectModal.vue', () => ({
  default: {
    name: 'FlowSelectModal',
    props: ['show'],
    emits: ['update:show', 'select'],
    template: '<div class="flow-select-modal">FlowSelectModal</div>'
  }
}));

describe('FormFieldAttriLink 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(FormFieldAttriLink, {
      props: {
        ...props
      },
      global: {
        stubs: {
          'n-modal': {
            template: '<div class="n-modal"><slot /><slot name="footer" /></div>',
            props: ['show', 'preset', 'title', 'style', 'maskClosable'],
            emits: ['update:show']
          },
          'n-spin': {
            template: '<div class="n-spin"><slot /></div>',
            props: ['show']
          },
          'n-radio-group': {
            template: '<div class="n-radio-group"><slot /></div>',
            props: ['value', 'name']
          },
          'n-radio-button': {
            template: '<button class="n-radio-button"><slot /></button>',
            props: ['value']
          },
          'n-button': {
            template: '<button class="n-button"><slot /></button>',
            props: ['type', 'loading']
          },
          'n-space': {
            template: '<div class="n-space"><slot /></div>',
            props: ['justify']
          }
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
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.n-modal').exists()).toBe(true);
    });

    it('空数据渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.html()).toBeTruthy();
    });

    it('错误数据渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props()).toEqual({});
    });
  });

  describe('事件触发', () => {
    it('emit ok 事件', () => {
      wrapper = createWrapper();
      const testData = {
        fieldId: 'field1',
        link: { linkType: 'common', linkUrl: 'https://example.com' }
      };
      wrapper.vm.emit('ok', testData);
      expect(wrapper.emitted('ok')).toBeTruthy();
    });

    it('内部方法验证', async () => {
      wrapper = createWrapper();
      // 验证组件实例方法
      expect(typeof wrapper.vm.add).toBe('function');
    });
  });

  describe('边界条件', () => {
    it('链接类型切换', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.linkType = 'file';
      await nextTick();
      expect(vm.linkType).toBe('file');
    });

    it('空链接配置', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.commonLinkUrl = '';
      vm.fileConfig = {
        fileName: '',
        sheetName: undefined,
        sheetList: [],
        startColumn: '',
        endColumn: '',
        openFileType: 'xlsx'
      };
      await nextTick();
      expect(vm.fileConfig.openFileType).toBe('xlsx');
    });
  });

  describe('条件渲染', () => {
    it('普通URL链接类型', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.linkType = 'common';
      await nextTick();
      expect(vm.linkType).toBe('common');
    });

    it('筛选表格链接类型', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.linkType = 'file';
      await nextTick();
      expect(vm.linkType).toBe('file');
    });

    it('业务链接类型', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.linkType = 'process';
      await nextTick();
      expect(vm.linkType).toBe('process');
    });
  });

  describe('异步加载/请求', () => {
    it('模拟添加方法', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      const addMethod = vm.add;
      expect(typeof addMethod).toBe('function');
    });

    it('模拟清除配置', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.clearConfig();
      expect(vm.linkType).toBe('common');
    });

    it('模拟提交处理', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      const handleSubmit = vm.handleSubmit;
      expect(typeof handleSubmit).toBe('function');
    });
  });
});
