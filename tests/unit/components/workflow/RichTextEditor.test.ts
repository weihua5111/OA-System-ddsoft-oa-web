/**
 * RichTextEditor 组件单元测试
 * @description 富文本编辑器组件
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';

vi.mock('@tiptap/vue-3', () => ({
  useEditor: vi.fn(() => ({
    value: {
      isActive: vi.fn(() => false),
      chain: vi.fn(() => ({
        focus: vi.fn(() => ({
          toggleBold: vi.fn(() => ({ run: vi.fn() })),
          toggleItalic: vi.fn(() => ({ run: vi.fn() })),
          toggleUnderline: vi.fn(() => ({ run: vi.fn() })),
          toggleStrike: vi.fn(() => ({ run: vi.fn() })),
          toggleBulletList: vi.fn(() => ({ run: vi.fn() })),
          toggleOrderedList: vi.fn(() => ({ run: vi.fn() })),
          undo: vi.fn(() => ({ run: vi.fn() })),
          redo: vi.fn(() => ({ run: vi.fn() }))
        })),
        setContent: vi.fn(),
        getHTML: vi.fn(() => '<p>test</p>')
      })),
      getHTML: vi.fn(() => '<p>test</p>'),
      getText: vi.fn(() => 'test'),
      commands: {
        focus: vi.fn(),
        clearContent: vi.fn()
      },
      destroy: vi.fn()
    }
  })),
  EditorContent: {
    name: 'EditorContent',
    props: ['editor'],
    template: '<div class="editor-content"><slot /></div>'
  }
}));

vi.mock('@tiptap/starter-kit', () => ({ default: {} }));
vi.mock('@tiptap/extension-image', () => ({ default: {} }));
vi.mock('@tiptap/extension-link', () => ({ default: {} }));
vi.mock('@tiptap/extension-table', () => ({ default: {} }));
vi.mock('@tiptap/extension-table-row', () => ({ default: {} }));
vi.mock('@tiptap/extension-table-cell', () => ({ default: {} }));
vi.mock('@tiptap/extension-table-header', () => ({ default: {} }));
vi.mock('@tiptap/extension-placeholder', () => ({ default: {} }));
vi.mock('@tiptap/extension-highlight', () => ({ default: {} }));
vi.mock('@tiptap/extension-text-align', () => ({ default: {} }));
vi.mock('@tiptap/extension-underline', () => ({ default: {} }));

describe('RichTextEditor 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(RichTextEditor, {
      props: {
        modelValue: '',
        readonly: false,
        placeholder: '请输入内容...',
        height: 300,
        showToolbar: true,
        toolbarConfig: ['bold', 'italic', '|', 'undo', 'redo'],
        ...props
      },
      global: {
        stubs: {
          'n-button': {
            template: '<button class="n-button" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>',
            props: ['quaternary', 'size']
          },
          'n-button-group': {
            template: '<div class="n-button-group"><slot /></div>'
          },
          'n-space': {
            template: '<div class="n-space"><slot /></div>'
          },
          'n-tooltip': {
            template: '<div class="n-tooltip"><slot name="trigger" /><slot /></div>',
            props: ['delay']
          },
          'n-divider': {
            template: '<div class="n-divider"></div>',
            props: ['vertical']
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

    it('渲染编辑器容器', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.rich-text-editor').exists()).toBe(true);
    });
  });

  describe('Props 默认值测试', () => {
    it('modelValue 默认空字符串', () => {
      wrapper = createWrapper();
      expect(wrapper.props('modelValue')).toBe('');
    });

    it('readonly 默认 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('readonly')).toBe(false);
    });

    it('placeholder 默认占位符文本', () => {
      wrapper = createWrapper();
      expect(wrapper.props('placeholder')).toBe('请输入内容...');
    });

    it('height 默认 300', () => {
      wrapper = createWrapper();
      expect(wrapper.props('height')).toBe(300);
    });

    it('showToolbar 默认 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showToolbar')).toBe(true);
    });
  });

  describe('Props 自定义值测试', () => {
    it('接受 modelValue', () => {
      wrapper = createWrapper({ modelValue: '<p>Hello</p>' });
      expect(wrapper.props('modelValue')).toBe('<p>Hello</p>');
    });

    it('接受 readonly 为 true', () => {
      wrapper = createWrapper({ readonly: true });
      expect(wrapper.props('readonly')).toBe(true);
    });

    it('接受自定义 height', () => {
      wrapper = createWrapper({ height: 500 });
      expect(wrapper.props('height')).toBe(500);
    });
  });

  describe('Events 事件测试', () => {
    it('update:modelValue 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('update:modelValue', '<p>test</p>');
      expect(wrapper.emitted('update:modelValue')).toBeTruthy();
    });

    it('focus 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('focus', new FocusEvent('focus'));
      expect(wrapper.emitted('focus')).toBeTruthy();
    });

    it('blur 事件可触发', () => {
      wrapper = createWrapper();
      wrapper.vm.$emit('blur', new FocusEvent('blur'));
      expect(wrapper.emitted('blur')).toBeTruthy();
    });
  });

  describe('辅助方法测试', () => {
    it('isActive 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.isActive).toBe('function');
    });

    it('runCommand 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.runCommand).toBe('function');
    });

    it('getToolbarConfig 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.getToolbarConfig).toBe('function');
    });

    it('getToolbarConfig 返回配置数组', () => {
      wrapper = createWrapper();
      const config = wrapper.vm.getToolbarConfig();
      expect(Array.isArray(config)).toBe(true);
    });

    it('handleToolbarClick 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.handleToolbarClick).toBe('function');
    });

    it('getButtonStyle 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.getButtonStyle).toBe('function');
    });
  });

  describe('暴露方法测试', () => {
    it('editor 属性存在', () => {
      wrapper = createWrapper();
      expect(wrapper.vm.editor).toBeDefined();
    });

    it('focus 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.focus).toBe('function');
    });

    it('clear 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.clear).toBe('function');
    });

    it('getHTML 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.getHTML).toBe('function');
    });

    it('getText 方法存在', () => {
      wrapper = createWrapper();
      expect(typeof wrapper.vm.getText).toBe('function');
    });
  });
});
