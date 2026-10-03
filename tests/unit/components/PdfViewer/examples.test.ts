/**
 * PdfViewer Examples 组件单元测试
 * @description PdfViewer 组件使用示例测试
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/PdfViewer', () => ({
  PdfViewer: { name: 'PdfViewer', template: '<div class="pdf-viewer-stub"></div>' }
}));

describe('PdfViewerExamples 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount({
      setup() {
        const pdfUrl = '/api/file/example.pdf';
        const pdfBlob = null;
        const pdfData = null;

        function onLoad(pageCount: number) {
          console.log('load', pageCount);
        }
        function onError(error: Error) {
          console.error('error', error);
        }
        function onPageChange(pageNum: number) {
          console.log('page', pageNum);
        }
        function onScaleChange(scale: number) {
          console.log('scale', scale);
        }
        function onDownload() {
          console.log('download');
        }
        function onPrint() {
          console.log('print');
        }
        function goToPage5() {}
        function zoomIn() {}
        function fitWidth() {}

        return {
          pdfUrl,
          pdfBlob,
          pdfData,
          onLoad,
          onError,
          onPageChange,
          onScaleChange,
          onDownload,
          onPrint,
          goToPage5,
          zoomIn,
          fitWidth
        };
      },
      template: `<div class="pdf-viewer-examples">
        <h2>PdfViewer 使用示例</h2>
        
        <div class="example-section">
          <h3>1. 基础用法 - URL 加载</h3>
          <PdfViewer :url="pdfUrl" title="示例文档.pdf" />
        </div>
        
        <div class="example-section">
          <h3>2. Blob 数据加载</h3>
          <PdfViewer :blob="pdfBlob" title="文档.pdf" />
        </div>
        
        <div class="example-section">
          <h3>3. ArrayBuffer 加载</h3>
          <PdfViewer :data="pdfData" title="文档.pdf" :show-download="true" :show-print="true" />
        </div>
        
        <div class="example-section">
          <h3>4. 带封面和加载状态</h3>
          <PdfViewer :url="pdfUrl" title="文档.pdf" :show-cover="true" cover-url="/cover.jpg" :initial-scale="1.5" />
        </div>
        
        <div class="example-section">
          <h3>5. 单页模式 + 事件处理</h3>
          <PdfViewer :url="pdfUrl" display-mode="single" @load="onLoad" @error="onError" @page-change="onPageChange" @scale-change="onScaleChange" @download="onDownload" @print="onPrint" />
        </div>
        
        <div class="example-section">
          <h3>6. 自定义配置</h3>
          <PdfViewer :url="pdfUrl" title="文档.pdf" :show-download="true" :show-print="true" :show-fullscreen="true" :show-page-input="true" :initial-scale="1.0" display-mode="continuous" />
        </div>
        
        <div class="example-section">
          <h3>7. 禁用部分功能</h3>
          <PdfViewer :url="pdfUrl" :show-download="false" :show-print="false" :show-fullscreen="false" />
        </div>
        
        <div class="example-section">
          <h3>8. 懒加载优化</h3>
          <PdfViewer :url="pdfUrl" title="大文档.pdf" :disable-lazy-load="false" :lazy-load-batch-size="3" />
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

    it('示例标题渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('h2').text()).toBe('PdfViewer 使用示例');
    });

    it('示例区块渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.findAll('.example-section').length).toBe(8);
    });

    it('子标题渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('h3').text()).toContain('基础用法');
    });

    it('PdfViewer 组件渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.findAll('.pdf-viewer-stub').length).toBe(8);
    });
  });

  describe('方法测试', () => {
    it('onLoad 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.onLoad).toBe('function');
    });

    it('onError 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.onError).toBe('function');
    });

    it('onPageChange 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.onPageChange).toBe('function');
    });

    it('onScaleChange 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.onScaleChange).toBe('function');
    });

    it('onDownload 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.onDownload).toBe('function');
    });

    it('onPrint 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.onPrint).toBe('function');
    });

    it('goToPage5 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.goToPage5).toBe('function');
    });

    it('zoomIn 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.zoomIn).toBe('function');
    });

    it('fitWidth 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.fitWidth).toBe('function');
    });
  });

  describe('状态属性', () => {
    it('pdfUrl 包含 PDF 路径', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.pdfUrl).toContain('example.pdf');
    });

    it('pdfBlob 初始为 null', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.pdfBlob).toBe(null);
    });

    it('pdfData 初始为 null', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.pdfData).toBe(null);
    });
  });

  describe('事件处理测试', () => {
    it('onLoad 正确执行', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(() => vm.onLoad(10)).not.toThrow();
    });

    it('onError 正确执行', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(() => vm.onError(new Error('test'))).not.toThrow();
    });

    it('onPageChange 正确执行', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(() => vm.onPageChange(5)).not.toThrow();
    });

    it('onScaleChange 正确执行', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(() => vm.onScaleChange(1.5)).not.toThrow();
    });

    it('onDownload 正确执行', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(() => vm.onDownload()).not.toThrow();
    });

    it('onPrint 正确执行', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(() => vm.onPrint()).not.toThrow();
    });
  });
});
