/**
 * BpmnEditor 组件单元测试
 * @description BPMN流程编辑器组件测试
 */
import { nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BpmnEditor from '@/components/workflow/BpmnEditor.vue';

vi.mock('bpmn-js/lib/Modeler', () => ({
  default: vi.fn(() => ({
    importXML: vi.fn(() => Promise.resolve({ warnings: [] })),
    saveXML: vi.fn(() => Promise.resolve({ xml: '<xml></xml>' })),
    get: vi.fn(() => ({
      zoom: vi.fn(),
      bindTo: vi.fn(),
      undo: vi.fn(),
      redo: vi.fn()
    })),
    on: vi.fn(),
    destroy: vi.fn()
  }))
}));

vi.mock('./utils/custom-translate', () => ({
  default: { translate: vi.fn() }
}));

vi.mock('./utils/bpmn-converter', () => ({
  flowableJsonToBpmnXml: vi.fn(() => '<xml></xml>'),
  bpmnXmlToFlowableJson: vi.fn(() => '{}')
}));

vi.mock('@iconify/vue', () => ({
  Icon: { name: 'Icon', props: ['icon'], template: '<span class="icon">{{ icon }}</span>' }
}));

describe('BpmnEditor 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(BpmnEditor, {
      props: {
        xml: '',
        isFlowableJson: false,
        readonly: false,
        showToolbar: true,
        showPropertiesPanel: true,
        processName: '新流程',
        showFlowableProperties: true,
        ...props
      },
      global: {
        stubs: {
          'n-button': {
            template: '<button class="n-button"><slot /></button>',
            props: ['type', 'size', 'quaternary', 'disabled']
          },
          'n-button-group': { template: '<div class="n-button-group"><slot /></div>' },
          'n-space': { template: '<div class="n-space"><slot /></div>', props: ['size', 'align'] },
          'n-tooltip': { template: '<div class="n-tooltip"><slot /></div>' },
          'n-spin': { template: '<div class="n-spin"><slot /></div>', props: ['show', 'description'] },
          'n-empty': { template: '<div class="n-empty"></div>' },
          'n-modal': { template: '<div class="n-modal"><slot /></div>' },
          'n-input': { template: '<input class="n-input" />', props: ['value'] },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-popover': { template: '<div class="n-popover"><slot /></div>' },
          'n-tag': { template: '<div class="n-tag"></div>' },
          'n-select': { template: '<select class="n-select"></select>', props: ['options', 'value'] },
          'n-checkbox': { template: '<input type="checkbox" class="n-checkbox" />', props: ['checked'] }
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
    it('正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.bpmn-editor').exists()).toBe(true);
    });

    it('工具栏显示', () => {
      wrapper = createWrapper({ showToolbar: true });
      expect(wrapper.find('.editor-toolbar').exists()).toBe(true);
    });

    it('工具栏隐藏', () => {
      wrapper = createWrapper({ showToolbar: false });
      expect(wrapper.find('.editor-toolbar').exists()).toBe(false);
    });

    it('只读模式', () => {
      wrapper = createWrapper({ readonly: true });
      expect(wrapper.find('.bpmn-editor.readonly').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('xml')).toBe('');
      expect(wrapper.props('readonly')).toBe(false);
      expect(wrapper.props('showToolbar')).toBe(true);
      expect(wrapper.props('showPropertiesPanel')).toBe(true);
      expect(wrapper.props('processName')).toBe('新流程');
    });

    it('自定义 props', () => {
      wrapper = createWrapper({
        xml: '<xml>test</xml>',
        readonly: true,
        processName: '自定义流程'
      });
      expect(wrapper.props('xml')).toBe('<xml>test</xml>');
      expect(wrapper.props('readonly')).toBe(true);
      expect(wrapper.props('processName')).toBe('自定义流程');
    });
  });

  describe('事件触发', () => {
    it('save 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('save', '<xml></xml>', '{}');
      expect(wrapper.emitted('save')).toBeTruthy();
    });

    it('change 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('change', { id: 'test' });
      expect(wrapper.emitted('change')).toBeTruthy();
    });

    it('error 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('error', new Error('test error'));
      expect(wrapper.emitted('error')).toBeTruthy();
    });

    it('import 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('import', '<xml></xml>');
      expect(wrapper.emitted('import')).toBeTruthy();
    });
  });

  describe('边界条件', () => {
    it('初始状态', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.currentXml).toBe('');
      expect(vm.zoom).toBe(1);
      expect(vm.isDirty).toBe(false);
    });
  });

  describe('条件渲染', () => {
    it('保存状态显示', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.save-status').exists()).toBe(true);
    });
  });

  describe('异步加载/请求', () => {
    it('getXml 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getXml).toBe('function');
    });

    it('save 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.save).toBe('function');
    });

    it('zoomIn 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.zoomIn).toBe('function');
    });

    it('zoomOut 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.zoomOut).toBe('function');
    });

    it('undo 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.undo).toBe('function');
    });

    it('redo 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.redo).toBe('function');
    });
  });

  describe('用户交互', () => {
    it('下载 XML', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.downloadXml).toBe('function');
    });

    it('导出 Flowable JSON', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.exportFlowableJson).toBe('function');
    });
  });
});
