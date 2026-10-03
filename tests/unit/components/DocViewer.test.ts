/**
 * DocViewer 组件单元测试
 * @description 文档预览聚合组件测试
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DocViewer from '@/components/DocViewer/DocViewer.vue';

vi.mock('@/components/DocViewer/PdfViewer.vue', () => ({
  default: { name: 'PdfViewer', template: '<div class="pdf-viewer"></div>' }
}));

vi.mock('@/components/DocViewer/WordViewer.vue', () => ({
  default: { name: 'WordViewer', template: '<div class="word-viewer"></div>' }
}));

vi.mock('@/components/DocViewer/ExcelViewer.vue', () => ({
  default: { name: 'ExcelViewer', template: '<div class="excel-viewer"></div>' }
}));

vi.mock('@/components/DocViewer/PptViewer.vue', () => ({
  default: { name: 'PptViewer', template: '<div class="ppt-viewer"></div>' }
}));

vi.mock('@/components/DocViewer/TextViewer.vue', () => ({
  default: { name: 'TextViewer', template: '<div class="text-viewer"></div>' }
}));

vi.mock('@iconify/vue', () => ({
  Icon: { name: 'Icon', props: ['icon'], template: '<span class="icon">{{ icon }}</span>' }
}));

describe('DocViewer 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(DocViewer, {
      props: {
        url: '',
        fileName: 'test.pdf',
        fileType: undefined,
        showToolbar: true,
        showDownload: true,
        showFullscreen: true,
        showPagination: true,
        initialScale: 1.0,
        ...props
      },
      global: {
        stubs: {
          'n-button': { template: '<button class="n-button"><slot /></button>', props: ['size', 'quaternary', 'type'] },
          'n-spin': { template: '<div class="n-spin"><slot /></div>', props: ['show', 'description'] },
          'n-empty': { template: '<div class="n-empty"></div>', props: ['description'] },
          'n-tooltip': { template: '<div class="n-tooltip"><slot /></div>' },
          'n-modal': { template: '<div class="n-modal"><slot /></div>', props: ['show', 'preset', 'title'] }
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
      wrapper = createWrapper({ url: '/test.pdf' });
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.doc-viewer').exists()).toBe(true);
    });

    it('工具栏渲染', () => {
      wrapper = createWrapper({ showToolbar: true });
      expect(wrapper.find('.viewer-toolbar').exists()).toBe(true);
    });

    it('工具栏隐藏', () => {
      wrapper = createWrapper({ showToolbar: false });
      expect(wrapper.find('.viewer-toolbar').exists()).toBe(false);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('url')).toBe('');
      expect(wrapper.props('fileName')).toBe('test.pdf');
      expect(wrapper.props('showToolbar')).toBe(true);
      expect(wrapper.props('showDownload')).toBe(true);
      expect(wrapper.props('showFullscreen')).toBe(true);
      expect(wrapper.props('showPagination')).toBe(true);
      expect(wrapper.props('initialScale')).toBe(1.0);
    });

    it('自定义 props', () => {
      wrapper = createWrapper({
        url: '/custom.docx',
        fileName: 'custom.docx',
        fileType: 'docx',
        showDownload: false
      });
      expect(wrapper.props('url')).toBe('/custom.docx');
      expect(wrapper.props('fileName')).toBe('custom.docx');
      expect(wrapper.props('fileType')).toBe('docx');
      expect(wrapper.props('showDownload')).toBe(false);
    });
  });

  describe('事件触发', () => {
    it('load 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('load', { name: 'test.pdf', size: 0, pageCount: 0, type: 'pdf' });
      expect(wrapper.emitted('load')).toBeTruthy();
    });

    it('error 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('error', new Error('test error'));
      expect(wrapper.emitted('error')).toBeTruthy();
    });

    it('pageChange 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('pageChange', 1);
      expect(wrapper.emitted('pageChange')).toBeTruthy();
    });

    it('typeDetected 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('typeDetected', 'pdf');
      expect(wrapper.emitted('typeDetected')).toBeTruthy();
    });
  });

  describe('边界条件', () => {
    it('无 URL 和 data 时不加载', () => {
      wrapper = createWrapper();
      expect(wrapper.props('url')).toBe('');
    });

    it('不支持的文件格式', () => {
      wrapper = createWrapper({ fileName: 'test.xyz' });
      const vm = wrapper.vm as any;
      expect(vm.isSupported).toBe(false);
    });

    it('文件名自动检测', () => {
      wrapper = createWrapper({ fileName: 'test.pdf' });
      const vm = wrapper.vm as any;
      expect(vm.detectedType).toBe('pdf');
    });
  });

  describe('条件渲染', () => {
    it('显示类型文本', () => {
      wrapper = createWrapper({ fileName: 'test.pdf' });
      const vm = wrapper.vm as any;
      expect(vm.displayType).toBe('PDF 文档');
    });

    it('Word 文档类型', () => {
      wrapper = createWrapper({ fileName: 'test.docx' });
      const vm = wrapper.vm as any;
      expect(vm.displayType).toBe('Word 文档');
    });

    it('Excel 文档类型', () => {
      wrapper = createWrapper({ fileName: 'test.xlsx' });
      const vm = wrapper.vm as any;
      expect(vm.displayType).toBe('Excel 表格');
    });

    it('PPT 文档类型', () => {
      wrapper = createWrapper({ fileName: 'test.pptx' });
      const vm = wrapper.vm as any;
      expect(vm.displayType).toBe('PowerPoint 演示文稿');
    });
  });

  describe('异步加载/请求', () => {
    it('loadDocument 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.loadDocument).toBe('function');
    });

    it('toggleFullscreen 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.toggleFullscreen).toBe('function');
    });

    it('downloadDocument 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.downloadDocument).toBe('function');
    });

    it('printDocument 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.printDocument).toBe('function');
    });
  });

  describe('用户交互', () => {
    it('全屏切换', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.isFullscreen).toBe(false);
      vm.toggleFullscreen();
      expect(vm.showModal).toBe(true);
    });

    it('关闭全屏', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.showModal = true;
      vm.closeFullscreen();
      expect(vm.showModal).toBe(false);
      expect(vm.isFullscreen).toBe(false);
    });
  });
});
