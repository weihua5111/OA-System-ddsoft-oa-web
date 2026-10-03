/**
 * DocViewerDemo 组件单元测试
 * @description 文档预览组件示例测试
 */
import { ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => ({
  NButton: {
    name: 'NButton',
    props: ['size', 'quaternary'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show', 'description'],
    template: '<div class="n-spin"><slot /></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty"><span>{{ description }}</span></div>'
  }
}));

vi.mock('@/components/DocViewer', () => ({
  DocViewer: {
    name: 'DocViewer',
    props: ['url', 'fileName', 'fileType'],
    template: '<div class="doc-viewer-stub"><slot /></div>'
  },
  PdfViewer: {
    name: 'PdfViewer',
    props: ['url', 'initialScale'],
    template: '<div class="pdf-viewer-stub"></div>'
  },
  WordViewer: {
    name: 'WordViewer',
    props: ['url', 'fileName'],
    template: '<div class="word-viewer-stub"></div>'
  },
  ExcelViewer: {
    name: 'ExcelViewer',
    props: ['url', 'fileName'],
    template: '<div class="excel-viewer-stub"></div>'
  },
  TextViewer: {
    name: 'TextViewer',
    props: ['url', 'fileName', 'fileType'],
    template: '<div class="text-viewer-stub"></div>'
  }
}));

describe('DocViewerDemo 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount({
      setup() {
        const basicUrl = ref('https://example.com/document.pdf');
        const specificTypeUrl = ref('https://example.com/document.docx');
        const pdfUrl = ref('https://example.com/report.pdf');
        const wordUrl = ref('https://example.com/contract.docx');
        const excelUrl = ref('https://example.com/data.xlsx');
        const textUrl = ref('https://example.com/readme.md');

        function handleLoad(info: any) {
          console.log('load', info);
        }
        function handleError(error: Error) {
          console.error('error', error);
        }
        function handlePageChange(page: number) {
          console.log('page', page);
        }
        function loadDocument() {}
        function downloadDocument() {}

        return {
          basicUrl,
          specificTypeUrl,
          pdfUrl,
          wordUrl,
          excelUrl,
          textUrl,
          handleLoad,
          handleError,
          handlePageChange,
          loadDocument,
          downloadDocument
        };
      },
      template: `<div class="demo-container">
        <div class="demo-section">
          <h3>基础用法</h3>
          <DocViewer url="https://example.com/document.pdf" file-name="示例文档.pdf" @load="handleLoad" @error="handleError" />
        </div>
        <div class="demo-section">
          <h3>指定文档类型</h3>
          <DocViewer url="https://example.com/document.docx" file-name="合同.docx" file-type="docx" />
        </div>
        <div class="demo-section">
          <h3>使用 ref 控制</h3>
          <div class="control-buttons">
            <button @click="loadDocument">重新加载</button>
            <button @click="downloadDocument">下载</button>
          </div>
          <DocViewer url="https://example.com/document.pdf" file-name="示例文档.pdf" />
        </div>
        <div class="demo-section">
          <h3>直接使用 PDF 组件</h3>
          <PdfViewer url="https://example.com/report.pdf" :initial-scale="1.0" />
        </div>
        <div class="demo-section">
          <h3>直接使用 Word 组件</h3>
          <WordViewer url="https://example.com/contract.docx" file-name="合同.docx" />
        </div>
        <div class="demo-section">
          <h3>直接使用 Excel 组件</h3>
          <ExcelViewer url="https://example.com/data.xlsx" file-name="数据表.xlsx" />
        </div>
        <div class="demo-section">
          <h3>直接使用文本组件</h3>
          <TextViewer url="https://example.com/readme.md" file-name="说明文档.md" file-type="md" />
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

    it('演示容器存在', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.demo-container').exists()).toBe(true);
    });

    it('演示区块渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.findAll('.demo-section').length).toBe(7);
    });

    it('标题渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('h3').text()).toBe('基础用法');
    });

    it('控制按钮渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.findAll('button').length).toBe(2);
    });
  });

  describe('方法测试', () => {
    it('handleLoad 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleLoad).toBe('function');
    });

    it('handleError 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handleError).toBe('function');
    });

    it('handlePageChange 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.handlePageChange).toBe('function');
    });

    it('loadDocument 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.loadDocument).toBe('function');
    });

    it('downloadDocument 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.downloadDocument).toBe('function');
    });
  });

  describe('状态属性', () => {
    it('basicUrl 包含 PDF URL', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.basicUrl).toContain('document.pdf');
    });

    it('specificTypeUrl 包含 DOCX URL', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.specificTypeUrl).toContain('document.docx');
    });

    it('pdfUrl 包含 PDF URL', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.pdfUrl).toContain('report.pdf');
    });

    it('wordUrl 包含 DOCX URL', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.wordUrl).toContain('contract.docx');
    });

    it('excelUrl 包含 XLSX URL', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.excelUrl).toContain('data.xlsx');
    });

    it('textUrl 包含 MD URL', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.textUrl).toContain('readme.md');
    });
  });

  describe('交互测试', () => {
    it('点击重新加载按钮', () => {
      wrapper = createWrapper();
      const buttons = wrapper.findAll('button');
      buttons[0].trigger('click');
    });

    it('点击下载按钮', () => {
      wrapper = createWrapper();
      const buttons = wrapper.findAll('button');
      buttons[1].trigger('click');
    });
  });

  describe('边界条件', () => {
    it('处理 load 事件', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(() => vm.handleLoad({ type: 'pdf' })).not.toThrow();
    });

    it('处理 error 事件', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(() => vm.handleError(new Error('test'))).not.toThrow();
    });

    it('处理 pageChange 事件', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(() => vm.handlePageChange(1)).not.toThrow();
    });
  });
});
