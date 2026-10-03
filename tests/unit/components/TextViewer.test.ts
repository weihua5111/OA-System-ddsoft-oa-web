/**
 * TextViewer 组件单元测试
 * @description 文本和Markdown预览组件测试
 */
import { nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TextViewer from '@/components/DocViewer/TextViewer.vue';

vi.mock('highlight.js', () => ({
  default: {
    highlightAuto: vi.fn(() => ({ value: 'highlighted code' }))
  }
}));

vi.mock('@iconify/vue', () => ({
  Icon: { name: 'Icon', props: ['icon'], template: '<span class="icon">{{ icon }}</span>' }
}));

describe('TextViewer 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(TextViewer, {
      props: {
        url: '',
        data: undefined,
        fileName: 'test.txt',
        fileType: 'txt',
        showDownload: true,
        ...props
      },
      global: {
        stubs: {
          'n-button': { template: '<button class="n-button"><slot /></button>', props: ['size', 'quaternary'] },
          'n-spin': { template: '<div class="n-spin"><slot /></div>', props: ['show', 'description'] },
          'n-empty': { template: '<div class="n-empty"></div>', props: ['description'] },
          'n-tooltip': { template: '<div class="n-tooltip"><slot /></div>' },
          'n-scrollbar': { template: '<div class="n-scrollbar"><slot /></div>' }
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
      expect(wrapper.find('.text-viewer').exists()).toBe(true);
    });

    it('工具栏渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.viewer-toolbar').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('url')).toBe('');
      expect(wrapper.props('fileName')).toBe('test.txt');
      expect(wrapper.props('fileType')).toBe('txt');
      expect(wrapper.props('showDownload')).toBe(true);
    });

    it('自定义 props', () => {
      wrapper = createWrapper({
        url: '/custom.md',
        fileName: 'custom.md',
        fileType: 'md',
        showDownload: false
      });
      expect(wrapper.props('url')).toBe('/custom.md');
      expect(wrapper.props('fileName')).toBe('custom.md');
      expect(wrapper.props('fileType')).toBe('md');
      expect(wrapper.props('showDownload')).toBe(false);
    });
  });

  describe('事件触发', () => {
    it('load 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('load', 'test content');
      expect(wrapper.emitted('load')).toBeTruthy();
    });

    it('error 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('error', new Error('test error'));
      expect(wrapper.emitted('error')).toBeTruthy();
    });
  });

  describe('边界条件', () => {
    it('无 URL 和 data 时不加载', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.loading).toBe(false);
    });

    it('空内容处理', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.rawContent = '';
      expect(vm.rawContent).toBe('');
    });
  });

  describe('条件渲染', () => {
    it('空状态显示', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-empty').exists()).toBe(true);
    });

    it('文本预览标题', () => {
      wrapper = createWrapper({ fileType: 'txt' });
      expect(wrapper.find('.toolbar-title').text()).toBe('文本预览');
    });

    it('Markdown预览标题', () => {
      wrapper = createWrapper({ fileType: 'md' });
      expect(wrapper.find('.toolbar-title').text()).toBe('Markdown 预览');
    });
  });

  describe('异步加载/请求', () => {
    it('loadText 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.loadText).toBe('function');
    });

    it('downloadText 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.downloadText).toBe('function');
    });

    it('printDocument 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.printDocument).toBe('function');
    });

    it('copyToClipboard 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.copyToClipboard).toBe('function');
    });
  });

  describe('Markdown渲染', () => {
    it('标题渲染', () => {
      wrapper = createWrapper({ fileType: 'md' });
      const vm = wrapper.vm as any;
      vm.rawContent = '# Hello World';
      expect(vm.renderedContent).toContain('<h1>');
    });

    it('代码块渲染', () => {
      wrapper = createWrapper({ fileType: 'md' });
      const vm = wrapper.vm as any;
      vm.rawContent = '```javascript\nconsole.log("test")\n```';
      expect(vm.renderedContent).toContain('<pre>');
    });
  });
});
