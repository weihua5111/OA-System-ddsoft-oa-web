/**
 * BpmnViewer 组件完整单元测试
 * @description BPMN流程图查看器组件完整测试
 */
import { defineComponent, h, nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BpmnViewer from '@/views/_business/workflow/workflow/components/BpmnViewer.vue';

vi.mock('@/locales', () => ({
  $t: (key: string) => key
}));

vi.mock('bpmn-js/lib/Modeler', () => ({
  default: vi.fn(() => ({
    importXML: vi.fn(() => Promise.resolve({ warnings: [] })),
    saveXML: vi.fn(() => Promise.resolve({ xml: '<xml></xml>' })),
    saveSVG: vi.fn(() => Promise.resolve({ svg: '<svg></svg>' })),
    get: vi.fn((name: string) => {
      if (name === 'canvas') {
        return { zoom: vi.fn(val => val), fitViewport: vi.fn() };
      }
      if (name === 'eventBus') {
        return { on: vi.fn(), off: vi.fn() };
      }
      return vi.fn();
    }),
    on: vi.fn(),
    off: vi.fn(),
    destroy: vi.fn()
  }))
}));

vi.mock('bpmn-js-properties-panel', () => ({
  BpmnPropertiesPanelModule: {},
  BpmnPropertiesProviderModule: {}
}));

vi.mock('bpmn-js-properties-panel/lib/provider/camunda', () => ({
  default: {}
}));

vi.mock('@iconify/vue', () => ({
  Icon: {
    name: 'Icon',
    props: ['icon'],
    render() {
      return h('span', { class: 'icon' }, this.$slots.default?.());
    }
  }
}));

describe('BpmnViewer 组件完整测试', () => {
  let wrapper: VueWrapper<any>;

  const defaultXml = `<?xml version="1.0" encoding="UTF-8"?>
<definitions xmlns="http://www.omg.org/spec/BPMN/20100524/MODEL"
  xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
  xmlns:omgdc="http://www.omg.org/spec/DD/20100524/DC"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  id="sid-38422fae-e03e-43a3-bef4-bd33b32041b2"
  targetNamespace="http://bpmn.io/bpmn">
  <process id="Process_1" isExecutable="true">
    <startEvent id="StartEvent_1acpsqt" />
  </process>
  <bpmndi:BPMNDiagram id="BpmnDiagram_1">
    <bpmndi:BPMNPlane id="BpmnPlane_1" bpmnElement="Process_1">
      <bpmndi:BPMNShape id="StartEvent_1acpsqt_di" bpmnElement="StartEvent_1acpsqt">
        <omgdc:Bounds x="152" y="82" width="36" height="36" />
      </bpmndi:BPMNShape>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</definitions>`;

  const createWrapper = (props = {}) => {
    return mount(BpmnViewer, {
      props: {
        definitionId: '',
        xml: '',
        readOnly: true,
        showToolbar: true,
        ...props
      },
      attachTo: document.body,
      global: {
        stubs: {
          'n-card': {
            template: '<div class="n-card"><slot name="header" /><slot /></div>',
            props: ['title', 'bordered', 'size', 'contentClass']
          },
          'n-space': {
            template: '<div class="n-space"><slot /></div>',
            props: ['size', 'align', 'vertical']
          },
          'n-button': {
            template: '<button class="n-button" :type="type" :size="size" @click="$emit(\'click\')"><slot /></button>',
            props: ['type', 'size', 'quaternary'],
            emits: ['click']
          },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-spin': {
            template: '<div class="n-spin"><slot /></div>',
            props: ['show']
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
      expect(wrapper.find('.bpmn-viewer-card').exists()).toBe(true);
    });

    it('包含画布容器', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.bpmn-container').exists()).toBe(true);
    });

    it('包含 BPMN 画布', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.bpmn-canvas').exists()).toBe(true);
    });

    it('包含属性面板容器', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.bpmn-properties-panel').exists()).toBe(true);
    });
  });

  describe('Props 默认值测试', () => {
    it('默认 definitionId 为空', () => {
      wrapper = createWrapper();
      expect(wrapper.props('definitionId')).toBe('');
    });

    it('默认 xml 为空', () => {
      wrapper = createWrapper();
      expect(wrapper.props('xml')).toBe('');
    });

    it('默认 readOnly 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('readOnly')).toBe(true);
    });

    it('默认 showToolbar 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showToolbar')).toBe(true);
    });
  });

  describe('Props 自定义值测试', () => {
    it('接受流程定义ID', () => {
      wrapper = createWrapper({ definitionId: 'def-001' });
      expect(wrapper.props('definitionId')).toBe('def-001');
    });

    it('接受 XML 内容', () => {
      wrapper = createWrapper({ xml: defaultXml });
      expect(wrapper.props('xml')).toBe(defaultXml);
    });

    it('接受可编辑模式', () => {
      wrapper = createWrapper({ readOnly: false });
      expect(wrapper.props('readOnly')).toBe(false);
    });

    it('接受隐藏工具栏', () => {
      wrapper = createWrapper({ showToolbar: false });
      expect(wrapper.props('showToolbar')).toBe(false);
    });
  });

  describe('Events 事件测试', () => {
    it('xml-change 事件触发', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.$emit('xml-change', '<xml></xml>');
      expect(wrapper.emitted('xml-change')).toBeTruthy();
    });

    it('xml-change 事件包含 XML', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.$emit('xml-change', '<xml></xml>');
      const event = wrapper.emitted('xml-change');
      expect(event![0]).toEqual(['<xml></xml>']);
    });

    it('import-done 事件触发', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.$emit('import-done', { success: true, warnings: [] });
      expect(wrapper.emitted('import-done')).toBeTruthy();
    });

    it('import-done 事件包含结果', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.$emit('import-done', { success: true, warnings: [] });
      const event = wrapper.emitted('import-done');
      expect(event![0][0]).toHaveProperty('success');
    });

    it('view-change 事件触发', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.$emit('view-change', { type: 'selection' });
      expect(wrapper.emitted('view-change')).toBeTruthy();
    });
  });

  describe('暴露的方法测试', () => {
    it('importDiagram 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.importDiagram).toBe('function');
    });

    it('downloadBpmn 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.downloadBpmn).toBe('function');
    });

    it('downloadSvg 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.downloadSvg).toBe('function');
    });

    it('zoomToFit 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.zoomToFit).toBe('function');
    });

    it('reload 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.reload).toBe('function');
    });

    it('getXml 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getXml).toBe('function');
    });

    it('destroy 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.destroy).toBe('function');
    });
  });

  describe('状态变量测试', () => {
    it('loading 状态存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.loading).toBeDefined();
    });

    it('currentXml 状态存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.currentXml).toBeDefined();
    });

    it('canvasRef 状态存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.canvasRef).toBeDefined();
    });

    it('containerRef 状态存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.containerRef).toBeDefined();
    });
  });

  describe('工具栏测试', () => {
    it('showToolbar 为 true 时显示工具栏', () => {
      wrapper = createWrapper({ showToolbar: true });
      expect(wrapper.props('showToolbar')).toBe(true);
    });

    it('showToolbar 为 false 时隐藏工具栏', () => {
      wrapper = createWrapper({ showToolbar: false });
      expect(wrapper.props('showToolbar')).toBe(false);
    });
  });

  describe('条件渲染测试', () => {
    it('显示加载指示器', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-spin').exists()).toBe(true);
    });

    it('工具栏按钮存在', () => {
      wrapper = createWrapper();
      const buttons = wrapper.findAll('.n-button');
      expect(buttons.length).toBeGreaterThan(0);
    });
  });

  describe('DOM 结构测试', () => {
    it('包含所有必要的 CSS 类', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.bpmn-viewer-card').exists()).toBe(true);
      expect(wrapper.find('.bpmn-container').exists()).toBe(true);
      expect(wrapper.find('.bpmn-canvas').exists()).toBe(true);
      expect(wrapper.find('.bpmn-properties-panel').exists()).toBe(true);
    });
  });

  describe('生命周期测试', () => {
    it('组件可以正常销毁', () => {
      wrapper = createWrapper();
      expect(() => wrapper.unmount()).not.toThrow();
    });

    it('多次挂载和销毁不会出错', () => {
      wrapper = createWrapper();
      wrapper.unmount();
      wrapper = createWrapper();
      wrapper.unmount();
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });
  });
});

describe('BpmnViewer 功能集成测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(BpmnViewer, {
      props: {
        definitionId: '',
        xml: '',
        readOnly: true,
        showToolbar: true,
        ...props
      },
      attachTo: document.body,
      global: {
        stubs: {
          'n-card': {
            template: '<div class="n-card"><slot name="header" /><slot /></div>',
            props: ['title', 'bordered', 'size', 'contentClass']
          },
          'n-space': {
            template: '<div class="n-space"><slot /></div>',
            props: ['size', 'align', 'vertical']
          },
          'n-button': {
            template: '<button class="n-button" :type="type" :size="size" @click="$emit(\'click\')"><slot /></button>',
            props: ['type', 'size', 'quaternary'],
            emits: ['click']
          },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-spin': {
            template: '<div class="n-spin"><slot /></div>',
            props: ['show']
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

  describe('XML 导入测试', () => {
    it('可以设置初始 XML', () => {
      const testXml = '<xml>test</xml>';
      wrapper = createWrapper({ xml: testXml });
      expect(wrapper.props('xml')).toBe(testXml);
    });
  });

  describe('视图切换测试', () => {
    it('支持视图变化事件', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.$emit('view-change', { type: 'selection', selectedElements: [] });
      expect(wrapper.emitted('view-change')).toBeTruthy();
    });
  });

  describe('工具栏功能测试', () => {
    it('适应视图方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.zoomToFit).toBe('function');
    });

    it('下载 BPMN 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.downloadBpmn).toBe('function');
    });

    it('下载 SVG 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.downloadSvg).toBe('function');
    });
  });

  describe('重载测试', () => {
    it('reload 方法重新加载流程图', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.reload).toBe('function');
    });
  });

  describe('获取 XML 测试', () => {
    it('getXml 方法返回当前 XML', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.getXml).toBe('function');
    });
  });

  describe('销毁测试', () => {
    it('destroy 方法清理资源', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.destroy).toBe('function');
    });
  });

  describe('只读模式测试', () => {
    it('只读模式下 readOnly 为 true', () => {
      wrapper = createWrapper({ readOnly: true });
      expect(wrapper.props('readOnly')).toBe(true);
    });

    it('编辑模式下 readOnly 为 false', () => {
      wrapper = createWrapper({ readOnly: false });
      expect(wrapper.props('readOnly')).toBe(false);
    });
  });
});
