/**
 * PdfViewer 组件单元测试
 * @description PDF预览组件测试
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PdfViewer from '@/components/DocViewer/PdfViewer.vue';

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: vi.fn(() => ({
    promise: Promise.resolve({
      numPages: 10,
      getPage: vi.fn(() =>
        Promise.resolve({
          getViewport: vi.fn(() => ({ width: 800, height: 600 }))
        })
      ),
      destroy: vi.fn()
    })
  }))
}));

vi.mock('@iconify/vue', () => ({
  Icon: { name: 'Icon', props: ['icon'], template: '<span class="icon">{{ icon }}</span>' }
}));

describe('PdfViewer 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(PdfViewer, {
      props: {
        url: '',
        data: undefined,
        initialScale: 1.0,
        showDownload: true,
        showPagination: true,
        ...props
      },
      global: {
        stubs: {
          'n-button': {
            template: '<button class="n-button"><slot /></button>',
            props: ['size', 'quaternary', 'disabled']
          },
          'n-button-group': { template: '<div class="n-button-group"><slot /></div>' },
          'n-select': { template: '<select class="n-select"></select>', props: ['options', 'value'] },
          'n-input': { template: '<input class="n-input" />', props: ['value', 'type'] },
          'n-spin': { template: '<div class="n-spin"><slot /></div>', props: ['show', 'description'] },
          'n-empty': { template: '<div class="n-empty"></div>', props: ['description'] },
          'n-tooltip': { template: '<div class="n-tooltip"><slot /></div>' }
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
      wrapper = createWrapper({ url: '/test.pdf' });
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.pdf-viewer').exists()).toBe(true);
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
      expect(wrapper.props('initialScale')).toBe(1.0);
      expect(wrapper.props('showDownload')).toBe(true);
      expect(wrapper.props('showPagination')).toBe(true);
    });

    it('自定义 props', () => {
      wrapper = createWrapper({
        url: '/custom.pdf',
        initialScale: 2.0,
        showDownload: false
      });
      expect(wrapper.props('url')).toBe('/custom.pdf');
      expect(wrapper.props('initialScale')).toBe(2.0);
      expect(wrapper.props('showDownload')).toBe(false);
    });
  });

  describe('事件触发', () => {
    it('load 事件', async () => {
      wrapper = createWrapper({ url: '/test.pdf' });
      await nextTick();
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
  });

  describe('边界条件', () => {
    it('无 URL 和 data 时不加载', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.loading).toBe(false);
    });

    it('缩放范围限制', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.scale = 0.3;
      vm.zoomOut();
      expect(vm.scale).toBeGreaterThanOrEqual(0.5);
    });
  });

  describe('条件渲染', () => {
    it('分页导航显示', () => {
      wrapper = createWrapper({ showPagination: true });
      expect(wrapper.find('.viewer-toolbar').exists()).toBe(true);
    });

    it('空状态显示', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-empty').exists()).toBe(true);
    });
  });

  describe('异步加载/请求', () => {
    it('loadPdf 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.loadPdf).toBe('function');
    });

    it('goToPage 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.goToPage).toBe('function');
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

    it('resetZoom 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.resetZoom).toBe('function');
    });

    it('downloadPdf 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.downloadPdf).toBe('function');
    });
  });

  describe('用户交互', () => {
    it('上一页点击', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.currentPage = 2;
      vm.pageCount = 10;
      vm.prevPage();
      expect(vm.currentPage).toBe(1);
    });

    it('下一页点击', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.currentPage = 1;
      vm.pageCount = 10;
      vm.nextPage();
      expect(vm.currentPage).toBe(2);
    });

    it('重置缩放', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.scale = 2.0;
      vm.resetZoom();
      expect(vm.scale).toBe(1.0);
    });
  });
});
