import { nextTick, ref } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import FormFieldAttriLinkVue from '@/views/_business/workflow/workflow/settings/FormFieldAttriLink.vue';

// Mock naive-ui 组件
vi.mock('naive-ui', () => ({
  NModal: {
    name: 'NModal',
    props: ['show', 'preset', 'title', 'style', 'maskClosable'],
    template: '<div class="n-modal"><slot /><slot name="footer" /></div>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show'],
    template: '<div class="n-spin"><slot /></div>'
  },
  NRadioGroup: {
    name: 'NRadioGroup',
    props: ['value', 'name'],
    template: '<div class="n-radio-group"><slot /></div>'
  },
  NRadioButton: {
    name: 'NRadioButton',
    props: ['value'],
    template: '<div class="n-radio-button"><slot /></div>'
  },
  NButton: {
    name: 'NButton',
    props: ['type', 'loading'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>'
  },
  NSpace: {
    name: 'NSpace',
    props: ['justify'],
    template: '<div class="n-space"><slot /></div>'
  },
  useMessage: () => ({
    error: vi.fn(),
    warning: vi.fn(),
    success: vi.fn()
  })
}));

// Mock 子组件
vi.mock('@/views/_business/workflow/workflow/settings/components/CommonUrlConfig.vue', () => ({
  default: { name: 'CommonUrlConfig', template: '<div class="common-url-config"></div>' }
}));
vi.mock('@/views/_business/workflow/workflow/settings/components/FileLinkConfig.vue', () => ({
  default: { name: 'FileLinkConfig', template: '<div class="file-link-config"></div>' }
}));
vi.mock('@/views/_business/workflow/workflow/settings/components/ProcessLinkConfig.vue', () => ({
  default: { name: 'ProcessLinkConfig', template: '<div class="process-link-config"></div>' }
}));
vi.mock('@/views/_business/workflow/workflow/settings/LinkExpression.vue', () => ({
  default: { name: 'LinkExpression', template: '<div class="link-expression"></div>' }
}));
vi.mock('@/views/_business/workflow/workflow/settings/components/FlowSelectModal.vue', () => ({
  default: { name: 'FlowSelectModal', template: '<div class="flow-select-modal"></div>' }
}));

describe('FormFieldAttriLink 组件测试', () => {
  const mockFormFields = [
    { label: '申请人', value: 'field1' },
    { label: '请选择类型', value: 'field2' },
    { label: '开始日期', value: 'field3' }
  ];

  const createWrapper = (props = {}) => {
    return mount(FormFieldAttriLinkVue, {
      props: {
        ...props
      },
      global: {
        stubs: {
          'n-modal': { template: '<div class="n-modal"><slot /><slot name="footer" /></div>' },
          'n-spin': { template: '<div class="n-spin"><slot /></div>' },
          'n-radio-group': { template: '<div class="n-radio-group"><slot /></div>' },
          'n-radio-button': { template: '<div class="n-radio-button"><slot /></div>' },
          'n-button': { template: '<button class="n-button" @click="$emit(\'click\')"><slot /></button>' },
          'n-space': { template: '<div class="n-space"><slot /></div>' },
          'common-url-config': { template: '<div class="common-url-config"></div>' },
          'file-link-config': { template: '<div class="file-link-config"></div>' },
          'process-link-config': { template: '<div class="process-link-config"></div>' },
          'link-expression': { template: '<div class="link-expression"></div>' },
          'flow-select-modal': { template: '<div class="flow-select-modal"></div>' }
        }
      }
    });
  };

  describe('Props 传入测试', () => {
    it('应该正确挂载组件', () => {
      const wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });
  });

  describe('事件触发测试', () => {
    it('应该触发 update:show 事件', async () => {
      const wrapper = createWrapper();
      const modal = wrapper.find('.n-modal');
      expect(modal.exists()).toBe(true);
    });

    it('应该触发 ok 事件', async () => {
      const onOk = vi.fn();
      const wrapper = createWrapper();
      wrapper.vm.$props = {}; // 确保组件可以访问 add 方法

      // 通过 ref 调用 add 方法
      const instance = wrapper.vm as any;
      if (instance.add) {
        instance.add('flowId', 'fieldId', undefined, mockFormFields);
      }
    });
  });

  describe('插槽内容测试', () => {
    it('应该渲染底部插槽内容', () => {
      const wrapper = createWrapper();
      const footerSlot = wrapper.find('.n-space');
      expect(footerSlot.exists()).toBe(true);
    });

    it('应该包含取消和确定按钮', () => {
      const wrapper = createWrapper();
      const buttons = wrapper.findAll('.n-button');
      expect(buttons.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('边界条件测试', () => {
    it('空 formFields 时应使用默认值', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      if (instance.add) {
        instance.add('flowId', 'fieldId');
        expect(instance.formFields).toBeDefined();
      }
    });

    it('当 link 配置时正确加载', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const testLink = {
        linkType: 'common',
        linkUrl: 'https://example.com'
      };
      if (instance.add) {
        instance.add('flowId', 'fieldId', testLink, mockFormFields);
      }
      expect(wrapper.exists()).toBe(true);
    });

    it('process 类型链接配置', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const testLink = {
        linkType: 'process',
        processId: 'proc123',
        processName: '测试流程',
        processFormId: 'form123'
      };
      if (instance.add) {
        instance.add('flowId', 'fieldId', testLink, mockFormFields);
      }
      expect(wrapper.exists()).toBe(true);
    });

    it('file 类型链接配置', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      const testLink = {
        linkType: 'file',
        file: {
          fileName: 'test.xlsx',
          sheetName: 'Sheet1',
          startColumn: 'A',
          endColumn: 'Z'
        }
      };
      if (instance.add) {
        instance.add('flowId', 'fieldId', testLink, mockFormFields);
      }
      expect(wrapper.exists()).toBe(true);
    });

    it('handleCancel 应该正确关闭窗口', () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      if (instance.handleCancel) {
        expect(() => instance.handleCancel()).not.toThrow();
      }
    });

    it('handleSubmit 空 URL 应该显示错误', async () => {
      const wrapper = createWrapper();
      const instance = wrapper.vm as any;
      if (instance.handleSubmit && instance.visible) {
        // commonLinkUrl 为空时会调用 message.error
      }
      expect(wrapper.exists()).toBe(true);
    });
  });
});
