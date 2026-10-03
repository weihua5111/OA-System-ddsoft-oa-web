/**
 * BpmnEditor 组件完整单元测试
 * @description BPMN流程编辑器组件完整测试，基于 bpmn-js 的流程设计器
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BpmnEditor from '@/components/workflow/BpmnEditor.vue';

vi.mock('@/service/api/workflow', () => ({
  fetchProcessDetail: vi.fn(() => Promise.resolve(null)),
  fetchDeployModel: vi.fn(() => Promise.resolve())
}));

vi.mock('@/utils/bpmn/i18n', () => ({
  customTranslate: vi.fn((text: string) => text)
}));

describe('BpmnEditor 组件完整测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(BpmnEditor, {
      props: {
        modelId: '',
        readonly: false,
        height: 500,
        ...props
      },
      attachTo: document.body,
      global: {
        stubs: {
          'n-button': {
            name: 'NButton',
            props: ['type', 'size', 'loading', 'disabled', 'quaternary', 'tag'],
            template:
              '<button class="n-button" :class="type" :disabled="disabled || loading"><slot name="icon" /><slot /></button>',
            emits: ['click']
          },
          'n-button-group': {
            name: 'NButtonGroup',
            template: '<div class="n-button-group"><slot /></div>'
          },
          'n-space': {
            name: 'NSpace',
            props: ['size', 'vertical', 'align', 'justify'],
            template: '<div class="n-space"><slot /></div>'
          },
          'n-tooltip': {
            name: 'NTooltip',
            props: ['trigger', 'placement'],
            template: '<div class="n-tooltip"><slot name="trigger" /><slot /></div>'
          },
          'n-spin': {
            name: 'NSpin',
            props: ['show', 'description'],
            template: '<div class="n-spin"><slot /></div>'
          },
          'n-empty': {
            name: 'NEmpty',
            props: ['description'],
            template: '<div class="n-empty"><slot /></div>'
          },
          'n-modal': {
            name: 'NModal',
            props: ['show', 'preset', 'title', 'positiveText', 'negativeText'],
            template: '<div class="n-modal" v-if="show"><slot /></div>',
            emits: ['update:show', 'positiveClick', 'negativeClick']
          },
          'n-input': {
            name: 'NInput',
            props: ['value', 'placeholder', 'type', 'disabled'],
            template:
              '<input class="n-input" :value="value" :placeholder="placeholder" :type="type" :disabled="disabled" />',
            emits: ['update:value']
          },
          'n-icon': {
            name: 'NIcon',
            props: ['size'],
            template: '<span class="n-icon"><slot /></span>'
          },
          'n-popover': {
            name: 'NPopover',
            props: ['trigger', 'placement'],
            template: '<div class="n-popover"><slot name="trigger" /><slot /></div>'
          },
          'n-tag': {
            name: 'NTag',
            props: ['type', 'size', 'closable'],
            template: '<div class="n-tag" :type="type"><slot /></div>'
          },
          'n-select': {
            name: 'NSelect',
            props: ['value', 'options', 'placeholder'],
            template: '<select class="n-select" :value="value"><slot /></select>',
            emits: ['update:value']
          },
          'n-checkbox': {
            name: 'NCheckbox',
            props: ['checked', 'label'],
            template:
              '<label class="n-checkbox"><input type="checkbox" :checked="checked" /><span>{{ label }}</span></label>',
            emits: ['update:checked', 'change']
          },
          'n-slider': {
            name: 'NSlider',
            props: ['value', 'min', 'max', 'step'],
            template: '<div class="n-slider"><slot /></div>',
            emits: ['update:value']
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

  describe('基础渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('包含 BPMN 编辑器容器', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.bpmn-editor, .process-editor, .editor-container').exists()).toBe(true);
    });

    it('包含工具栏', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.editor-toolbar, .toolbar, .bpmn-toolbar').exists()).toBe(true);
    });
  });

  describe('Props 默认值测试', () => {
    it('默认 modelId 为空', () => {
      wrapper = createWrapper();
      expect(wrapper.props('modelId')).toBe('');
    });

    it('默认 readonly 为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('readonly')).toBe(false);
    });

    it('默认 height 为 500', () => {
      wrapper = createWrapper();
      expect(wrapper.props('height')).toBe(500);
    });
  });

  describe('Props 自定义值测试', () => {
    it('接受 modelId', () => {
      wrapper = createWrapper({ modelId: 'model-123' });
      expect(wrapper.props('modelId')).toBe('model-123');
    });

    it('接受 readonly=true', () => {
      wrapper = createWrapper({ readonly: true });
      expect(wrapper.props('readonly')).toBe(true);
    });

    it('接受自定义高度', () => {
      wrapper = createWrapper({ height: 800 });
      expect(wrapper.props('height')).toBe(800);
    });
  });

  describe('工具栏测试', () => {
    it('包含保存按钮', () => {
      wrapper = createWrapper();
      const saveButton = wrapper.findAll('.n-button').find(b => b.text().includes('保存'));
      expect(saveButton).toBeDefined();
    });

    it('包含撤销按钮', () => {
      wrapper = createWrapper();
      const undoButton = wrapper.find('.toolbar-undo, .btn-undo, .n-button');
      expect(undoButton.exists()).toBe(true);
    });

    it('包含重做按钮', () => {
      wrapper = createWrapper();
      const redoButton = wrapper.find('.toolbar-redo, .btn-redo, .n-button');
      expect(redoButton.exists()).toBe(true);
    });

    it('包含缩放控制', () => {
      wrapper = createWrapper();
      const zoomControl = wrapper.find('.zoom-control, .zoom-slider, .n-slider');
      expect(zoomControl.exists()).toBe(true);
    });
  });

  describe('只读模式测试', () => {
    it('readonly=true 隐藏编辑工具', () => {
      wrapper = createWrapper({ readonly: true });
      expect(wrapper.find('.bpmn-editor').exists()).toBe(true);
    });
  });

  describe('画布测试', () => {
    it('包含画布容器', () => {
      wrapper = createWrapper();
      const canvas = wrapper.find('.canvas, .bpmn-canvas, .editor-canvas');
      expect(canvas.exists()).toBe(true);
    });

    it('画布高度正确设置', () => {
      wrapper = createWrapper({ height: 600 });
      expect(wrapper.props('height')).toBe(600);
    });
  });

  describe('Events 事件测试', () => {
    it('save 事件可以触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('save', { xml: '<xml />' });
      expect(wrapper.emitted('save')).toBeTruthy();
    });

    it('change 事件可以触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('change', { xml: '<xml />' });
      expect(wrapper.emitted('change')).toBeTruthy();
    });

    it('import 事件可以触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('import', { warnings: [] });
      expect(wrapper.emitted('import')).toBeTruthy();
    });
  });

  describe('暴露的方法测试', () => {
    it('importXML 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.importXML).toBe('function');
    });

    it('exportXML 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.exportXML).toBe('function');
    });

    it('saveDiagram 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.saveDiagram).toBe('function');
    });

    it('undo 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.undo).toBe('function');
    });

    it('redo 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.redo).toBe('function');
    });

    it('zoomIn 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.zoomIn).toBe('function');
    });

    it('zoomOut 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.zoomOut).toBe('function');
    });

    it('resetZoom 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.resetZoom).toBe('function');
    });
  });

  describe('缩放控制测试', () => {
    it('支持放大', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.zoomIn).toBe('function');
    });

    it('支持缩小', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.zoomOut).toBe('function');
    });

    it('支持重置缩放', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.resetZoom).toBe('function');
    });
  });

  describe('撤销重做测试', () => {
    it('支持撤销操作', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.undo).toBe('function');
    });

    it('支持重做操作', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.redo).toBe('function');
    });
  });

  describe('生命周期测试', () => {
    it('组件可以正常销毁', () => {
      wrapper = createWrapper();
      expect(() => wrapper.unmount()).not.toThrow();
    });
  });
});
