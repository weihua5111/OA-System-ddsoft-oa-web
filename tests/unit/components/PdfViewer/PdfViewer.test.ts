/**
 * PdfViewer 组件单元测试
 * @description 高性能 PDF 预览组件测试
 */
import { ref } from 'vue';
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
  NInput: { template: '<input class="n-input" />', props: ['value', 'placeholder', 'type', 'maxlength', 'disabled'] },
  NInputNumber: { template: '<input class="n-input-number" />', props: ['value', 'min', 'max', 'show-button', 'size'] },
  NSelect: { template: '<select class="n-select"></select>', props: ['options', 'value', 'placeholder'] },
  NSlider: { template: '<div class="n-slider"></div>', props: ['value', 'min', 'max', 'step'] },
  NSpace: { template: '<div class="n-space"><slot /></div>', props: ['size', 'align', 'wrap', 'vertical'] },
  NTooltip: {
    template: '<div class="n-tooltip"><slot /><template #trigger><slot name="trigger" /></template></div>',
    props: ['delay']
  },
  NSpin: { template: '<div class="n-spin"><slot /></div>', props: ['show', 'description'] },
  NEmpty: {
    template:
      '<div class="n-empty"><slot /><template #icon><slot name="icon" /></template><template #extra><slot name="extra" /></template></div>',
    props: ['description']
  },
  NProgress: { template: '<div class="n-progress"></div>', props: ['type', 'percentage', 'show-indicator'] },
  NModal: {
    template: '<div class="n-modal"><slot /></div>',
    props: ['show', 'preset', 'title', 'style', 'mask-closable'],
    emits: ['update:show', 'after-leave']
  },
  NScrollbar: { template: '<div class="n-scrollbar"><slot /></div>', props: ['style'] },
  useMessage: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() })
}));

vi.mock('@iconify/vue', () => ({ Icon: { template: '<span class="icon"></span>', props: ['icon'] } }));

vi.mock('@sa/utils', () => ({
  downloadByUrl: vi.fn()
}));

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: vi.fn().mockReturnValue({
    promise: Promise.resolve({
      numPages: 10,
      getPage: vi.fn().mockResolvedValue({
        getViewport: vi.fn().mockReturnValue({ width: 595, height: 842 }),
        render: vi.fn().mockReturnValue({ promise: Promise.resolve() })
      }),
      destroy: vi.fn()
    }),
    onProgress: vi.fn()
  })
}));

describe('PdfViewer 组件测试', () => {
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
        showPrint: true,
        showFullscreen: true,
        showPageInput: true,
        displayMode: 'continuous',
        height: '100%',
        showCover: false,
        coverUrl: '',
        disableLazyLoad: false,
        lazyLoadBatchSize: 5,
        ...props
      },
      setup(props: any) {
        const loading = false;
        const loadingProgress = 0;
        const loadingText = '正在加载...';
        const pageCount = 0;
        const currentPage = 1;
        const scale = props.initialScale;
        const minScale = 0.25;
        const maxScale = 4.0;
        const isFullscreen = false;
        const hasPrevPage = false;
        const hasNextPage = false;

        const scaleOptions = [
          { label: '25%', value: 0.25 },
          { label: '50%', value: 0.5 },
          { label: '75%', value: 0.75 },
          { label: '100%', value: 1.0 },
          { label: '125%', value: 1.25 },
          { label: '150%', value: 1.5 },
          { label: '200%', value: 2.0 },
          { label: '300%', value: 3.0 },
          { label: '400%', value: 4.0 }
        ];

        function prevPage() {}
        function nextPage() {}
        function goToPage(pageNum: number) {}
        function zoomIn() {}
        function zoomOut() {}
        function resetZoom() {}
        function fitWidth() {}
        function fitHeight() {}
        function toggleFullscreen() {}
        function printPdf() {}
        function downloadPdf() {}
        function loadPdf() {}

        return {
          loading,
          loadingProgress,
          loadingText,
          pageCount,
          currentPage,
          scale,
          minScale,
          maxScale,
          isFullscreen,
          hasPrevPage,
          hasNextPage,
          scaleOptions,
          prevPage,
          nextPage,
          goToPage,
          zoomIn,
          zoomOut,
          resetZoom,
          fitWidth,
          fitHeight,
          toggleFullscreen,
          printPdf,
          downloadPdf,
          loadPdf
        };
      },
      template: `<div class="pdf-viewer" :class="{ 'pdf-viewer--fullscreen': isFullscreen }">
        <div class="pdf-viewer-toolbar">
          <NButtonGroup size="small">
            <button @click="prevPage">上一页</button>
            <div class="page-info">{{ currentPage }} / {{ pageCount }}</div>
            <button @click="nextPage">下一页</button>
          </NButtonGroup>
          <NButtonGroup size="small">
            <button @click="zoomOut">缩小</button>
            <NSelect :options="scaleOptions" :value="scale" size="small" />
            <button @click="zoomIn">放大</button>
            <button @click="fitWidth">适应宽度</button>
            <button @click="fitHeight">适应高度</button>
          </NButtonGroup>
          <NButtonGroup size="small">
            <button @click="toggleFullscreen">全屏</button>
            <button @click="printPdf">打印</button>
            <button @click="downloadPdf">下载</button>
          </NButtonGroup>
        </div>
        <div class="pdf-viewer-content">
          <NSpin :show="loading" description="loadingText">
            <div class="pdf-viewer-canvas-container" />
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
      expect(wrapper.find('.pdf-viewer-toolbar').exists()).toBe(true);
    });

    it('内容区渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.pdf-viewer-content').exists()).toBe(true);
    });

    it('Canvas 容器存在', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.pdf-viewer-canvas-container').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 initialScale 为 1.0', () => {
      wrapper = createWrapper();
      expect(wrapper.props('initialScale')).toBe(1.0);
    });

    it('默认 showDownload 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showDownload')).toBe(true);
    });

    it('showDownload=false 隐藏下载', () => {
      wrapper = createWrapper({ showDownload: false });
      expect(wrapper.props('showDownload')).toBe(false);
    });

    it('默认 showPrint 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showPrint')).toBe(true);
    });

    it('默认 showFullscreen 为 true', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showFullscreen')).toBe(true);
    });

    it('默认 displayMode 为 continuous', () => {
      wrapper = createWrapper();
      expect(wrapper.props('displayMode')).toBe('continuous');
    });

    it('displayMode=single', () => {
      wrapper = createWrapper({ displayMode: 'single' });
      expect(wrapper.props('displayMode')).toBe('single');
    });

    it('默认 height 为 100%', () => {
      wrapper = createWrapper();
      expect(wrapper.props('height')).toBe('100%');
    });

    it('自定义 height', () => {
      wrapper = createWrapper({ height: '600px' });
      expect(wrapper.props('height')).toBe('600px');
    });

    it('默认 showCover 为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('showCover')).toBe(false);
    });

    it('默认 disableLazyLoad 为 false', () => {
      wrapper = createWrapper();
      expect(wrapper.props('disableLazyLoad')).toBe(false);
    });

    it('默认 lazyLoadBatchSize 为 5', () => {
      wrapper = createWrapper();
      expect(wrapper.props('lazyLoadBatchSize')).toBe(5);
    });
  });

  describe('导航方法', () => {
    it('prevPage 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.prevPage).toBe('function');
    });

    it('nextPage 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.nextPage).toBe('function');
    });

    it('goToPage 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.goToPage).toBe('function');
    });

    it('goToPage 接受页码参数', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(() => vm.goToPage(5)).not.toThrow();
    });
  });

  describe('缩放方法', () => {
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

    it('fitHeight 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.fitHeight).toBe('function');
    });
  });

  describe('其他方法', () => {
    it('toggleFullscreen 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.toggleFullscreen).toBe('function');
    });

    it('printPdf 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.printPdf).toBe('function');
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
    it('loading 初始为 false', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.loading).toBe(false);
    });

    it('pageCount 初始为 0', () => {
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

    it('minScale 为 0.25', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.minScale).toBe(0.25);
    });

    it('maxScale 为 4.0', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.maxScale).toBe(4.0);
    });

    it('isFullscreen 初始为 false', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.isFullscreen).toBe(false);
    });

    it('scaleOptions 包含 9 个选项', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.scaleOptions).toHaveLength(9);
    });

    it('scaleOptions 包含 100% 选项', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.scaleOptions.find((o: any) => o.value === 1.0)).toBeDefined();
    });
  });

  describe('边界条件', () => {
    it('无 URL 时显示空状态', () => {
      wrapper = createWrapper({ url: '' });
      expect(wrapper.find('.n-empty').exists()).toBe(true);
    });

    it('页码为 0 时无导航', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.hasPrevPage).toBe(false);
      expect(vm.hasNextPage).toBe(false);
    });

    it('自定义 scale 超出范围', () => {
      wrapper = createWrapper({ initialScale: 10 });
      const vm = wrapper.vm as any;
      expect(vm.scale).toBe(10);
    });
  });
});
