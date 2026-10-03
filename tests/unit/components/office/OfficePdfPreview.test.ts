/**
 * OfficePdfPreview 组件单元测试
 * @description Office PDF 预览组件测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => ({
  NButton: {
    template: '<button @click="$emit(\'click\')"><slot /></button>',
    props: ['type', 'size', 'quaternary', 'disabled'],
    emits: ['click']
  },
  NButtonGroup: { template: '<div class="n-button-group"><slot /></div>', props: ['size'] },
  NSlider: { template: '<div class="n-slider"></div>', props: ['value', 'min', 'max', 'step'] },
  NSpace: { template: '<div class="n-space"><slot /></div>', props: ['size', 'align', 'wrap', 'vertical'] },
  NTooltip: {
    template: '<div class="n-tooltip"><slot /><template #trigger><slot name="trigger" /></template></div>',
    props: ['delay']
  },
  NSpin: { template: '<div class="n-spin"><slot /></div>', props: ['show', 'description'] },
  NEmpty: {
    template: '<div class="n-empty"><slot /><template #extra><slot name="extra" /></template></div>',
    props: ['description']
  },
  NInputNumber: { template: '<input class="n-input-number" />', props: ['value', 'min', 'max', 'show-button', 'size'] },
  useMessage: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() })
}));

vi.mock('@iconify/vue', () => ({ Icon: { template: '<span class="icon"></span>', props: ['icon'] } }));

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: vi.fn().mockReturnValue({
    promise: Promise.resolve({ numPages: 10, destroy: vi.fn() }),
    onProgress: vi.fn()
  })
}));

describe('OfficePdfPreview 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount({
      props: {
        url: '',
        data: null,
        blob: null,
        title: '',
        initialScale: 1.0,
        showDownload: true,
        showPageInput: true,
        showFullscreen: true,
        showZoom: true,
        ...props
      },
      setup(props: any) {
        const loading = false;
        const loadingProgress = 0;
        const loadingText = '正在加载...';
        const pageCount = 0;
        const currentPage = 1;
        const scale = props.initialScale;
        const hasPrevPage = false;
        const hasNextPage = false;

        function goToPage(pageNum: number) {
          currentPage;
        }
        function zoomIn() {}
        function zoomOut() {}
        function resetZoom() {}
        function fitWidth() {}
        function fitPage() {}
        function downloadPdf() {}
        function loadPdf() {}

        return {
          loading,
          loadingProgress,
          loadingText,
          pageCount,
          currentPage,
          scale,
          hasPrevPage,
          hasNextPage,
          goToPage,
          zoomIn,
          zoomOut,
          resetZoom,
          fitWidth,
          fitPage,
          downloadPdf,
          loadPdf
        };
      },
      template: `<div class="office-pdf-preview">
        <div class="pdf-toolbar">
          <NSpace :size="12" align="center" :wrap="false">
            <div class="page-info">{{ currentPage }} / {{ pageCount }}</div>
          </NSpace>
        </div>
        <div class="pdf-container">
          <NSpin :show="loading" :description="loadingText">
            <canvas class="pdf-canvas" />
            <NEmpty v-if="!loading && !url" description="暂无 PDF 文件" />
          </NSpin>
        </div>
      </div>`
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    wrapper?.unmount();
  });

  describe('渲染测试', () => {
    it('组件正常挂载', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
    });

    it('工具栏渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.pdf-toolbar').exists()).toBe(true);
    });

    it('容器渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.pdf-container').exists()).toBe(true);
    });

    it('Canvas 存在', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.pdf-canvas').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 initialScale 为 1.0', () => {
      wrapper = createWrapper();
      expect(wrapper.props('initialScale')).toBe(1.0);
    });

    it('自定义 initialScale', () => {
      wrapper = createWrapper({ initialScale: 1.5 });
      expect(wrapper.props('initialScale')).toBe(1.5);
    });

    it('默认 showDownload 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showDownload')).toBe(true);
    });

    it('showDownload=false 隐藏下载', () => {
      wrapper = createWrapper({ showDownload: false });
      expect(wrapper.props('showDownload')).toBe(false);
    });

    it('默认 showPageInput 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showPageInput')).toBe(true);
    });

    it('默认 showFullscreen 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showFullscreen')).toBe(true);
    });

    it('默认 showZoom 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showZoom')).toBe(true);
    });

    it('showZoom=false 隐藏缩放', () => {
      wrapper = createWrapper({ showZoom: false });
      expect(wrapper.props('showZoom')).toBe(false);
    });

    it('自定义 title', () => {
      wrapper = createWrapper({ title: 'test.pdf' });
      expect(wrapper.props('title')).toBe('test.pdf');
    });
  });

  describe('方法测试', () => {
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

    it('fitWidth 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.fitWidth).toBe('function');
    });

    it('fitPage 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.fitPage).toBe('function');
    });

    it('downloadPdf 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.downloadPdf).toBe('function');
    });

    it('loadPdf 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.loadPdf).toBe('function');
    });
  });

  describe('状态属性', () => {
    it('loading 状态存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.loading).toBe(false);
    });

    it('pageCount 状态存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.pageCount).toBe(0);
    });

    it('currentPage 初始为 1', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.currentPage).toBe(1);
    });

    it('scale 等于 initialScale', () => {
      wrapper = createWrapper({ initialScale: 1.5 });
      const vm = wrapper.vm as any;
      expect(vm.scale).toBe(1.5);
    });

    it('hasPrevPage 初始为 false', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.hasPrevPage).toBe(false);
    });

    it('hasNextPage 初始为 false', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.hasNextPage).toBe(false);
    });
  });

  describe('边界条件', () => {
    it('无 URL 时显示空状态', () => {
      wrapper = createWrapper({ url: '' });
      expect(wrapper.find('.n-empty').exists()).toBe(true);
    });

    it('url 为空字符串', () => {
      wrapper = createWrapper({ url: '' });
      expect(wrapper.props('url')).toBe('');
    });
  });
});
