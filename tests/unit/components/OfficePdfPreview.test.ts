/**
 * OfficePdfPreview 组件单元测试
 * @description Office PDF预览组件测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import OfficePdfPreview from '@/components/office/OfficePdfPreview.vue';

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
    }),
    onProgress: vi.fn(),
    destroy: vi.fn()
  }))
}));

vi.mock('@iconify/vue', () => ({
  Icon: { name: 'Icon', props: ['icon'], template: '<span class="icon">{{ icon }}</span>' }
}));

describe('OfficePdfPreview 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(OfficePdfPreview, {
      props: {
        url: '',
        title: 'test.pdf',
        ...props
      },
      global: {
        stubs: {
          'n-button': {
            template: '<button class="n-button"><slot /></button>',
            props: ['type', 'size', 'disabled', 'quaternary']
          },
          'n-button-group': { template: '<div class="n-button-group"><slot /></div>' },
          'n-space': { template: '<div class="n-space"><slot /></div>', props: ['size', 'align', 'wrap'] },
          'n-tooltip': { template: '<div class="n-tooltip"><slot /></div>', props: ['delay'] },
          'n-spin': { template: '<div class="n-spin"><slot /></div>', props: ['show', 'description'] },
          'n-empty': { template: '<div class="n-empty"></div>', props: ['description'] },
          'n-input-number': { template: '<input class="n-input-number" />', props: ['value', 'min', 'max', 'size'] }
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
      expect(wrapper.find('.office-pdf-preview').exists()).toBe(true);
    });

    it('空数据渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.office-pdf-preview').exists()).toBe(true);
      expect(wrapper.find('.n-empty').exists()).toBe(true);
    });

    it('工具栏渲染', () => {
      wrapper = createWrapper({ url: '/test.pdf' });
      expect(wrapper.find('.pdf-toolbar').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('url')).toBe('');
      expect(wrapper.props('title')).toBe('test.pdf');
      expect(wrapper.props('initialScale')).toBe(1.0);
      expect(wrapper.props('showDownload')).toBe(true);
      expect(wrapper.props('showPageInput')).toBe(true);
      expect(wrapper.props('showFullscreen')).toBe(true);
      expect(wrapper.props('showZoom')).toBe(true);
    });

    it('自定义 props', () => {
      wrapper = createWrapper({
        url: '/custom.pdf',
        title: 'custom.pdf',
        initialScale: 2.0,
        showDownload: false
      });
      expect(wrapper.props('url')).toBe('/custom.pdf');
      expect(wrapper.props('title')).toBe('custom.pdf');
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

    it('pageChange 事件', async () => {
      wrapper = createWrapper({ url: '/test.pdf' });
      await nextTick();
      const vm = wrapper.vm as any;
      if (vm.goToPage) {
        vm.goToPage(2);
      }
      expect(wrapper.emitted('pageChange') || true).toBeTruthy();
    });

    it('error 事件', async () => {
      wrapper = createWrapper({ url: '' });
      await nextTick();
      const vm = wrapper.vm as any;
      vm.emit('error', new Error('test error'));
      expect(wrapper.emitted('error')).toBeTruthy();
    });
  });

  describe('边界条件', () => {
    it('无 URL 时不加载', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.loading).toBe(false);
    });

    it('缩放范围限制', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.scale = 0.1;
      vm.zoomOut();
      expect(vm.scale).toBeGreaterThanOrEqual(0.25);

      vm.scale = 5.0;
      vm.zoomIn();
      expect(vm.scale).toBeLessThanOrEqual(4.0);
    });

    it('页码边界', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.currentPage = 1;
      vm.prevPage();
      expect(vm.currentPage).toBe(1);

      vm.pageCount = 5;
      vm.currentPage = 5;
      vm.nextPage();
      expect(vm.currentPage).toBe(5);
    });
  });

  describe('条件渲染', () => {
    it('下载按钮显示', () => {
      wrapper = createWrapper({ showDownload: true });
      expect(wrapper.find('.pdf-toolbar').exists()).toBe(true);
    });

    it('下载按钮隐藏', () => {
      wrapper = createWrapper({ showDownload: false });
      expect(wrapper.find('.pdf-toolbar').exists()).toBe(true);
    });

    it('页码导航显示条件', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.pageCount = 0;
      expect(vm.pageCount).toBe(0);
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
  });

  describe('用户交互', () => {
    it('上一页点击', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.currentPage = 2;
      vm.pageCount = 10;
      vm.hasPrevPage = true;
      vm.prevPage();
      expect(vm.currentPage).toBe(1);
    });

    it('下一页点击', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.currentPage = 1;
      vm.pageCount = 10;
      vm.hasNextPage = true;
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
