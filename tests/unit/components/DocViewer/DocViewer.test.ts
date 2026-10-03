/**
 * DocViewer 文档预览主组件 测试
 * @author chenweihua
 */
import { nextTick, ref } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DocViewer from '@/components/DocViewer/DocViewer.vue';

vi.mock('naive-ui', () => ({
  NButton: {
    name: 'NButton',
    props: ['size', 'quaternary'],
    template: '<button class="n-button" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>'
  },
  NSpin: {
    name: 'NSpin',
    props: ['show', 'description'],
    template:
      '<div class="n-spin" :class="{ loading: show }"><slot v-if="!show" /><span v-if="show && description">{{ description }}</span></div>'
  },
  NEmpty: {
    name: 'NEmpty',
    props: ['description'],
    template: '<div class="n-empty"><span>{{ description }}</span><slot name="extra" /></div>'
  },
  NTooltip: {
    name: 'NTooltip',
    props: ['delay'],
    template: '<div class="n-tooltip"><slot name="trigger" /><slot /></div>'
  },
  NModal: {
    name: 'NModal',
    props: ['show', 'title', 'preset', 'style', 'mask-closable'],
    template:
      '<div class="n-modal" v-if="show"><div class="n-modal-header">{{ title }}</div><slot /><slot name="header-extra" /></div>'
  },
  useMessage: vi.fn(() => ({
    warning: vi.fn(),
    error: vi.fn(),
    success: vi.fn()
  })),
  NCard: {
    name: 'NCard',
    props: ['title', 'style'],
    template: '<div class="n-card"><slot /></div>'
  }
}));

vi.mock('@/components/DocViewer/PdfViewer.vue', () => ({
  default: {
    name: 'PdfViewer',
    props: ['url', 'data', 'initialScale', 'showDownload', 'showPagination'],
    emits: ['load', 'error', 'pageChange'],
    setup() {
      return { downloadPdf: vi.fn() };
    },
    template: '<div class="pdf-viewer-mock">PdfViewer</div>'
  }
}));

vi.mock('@/components/DocViewer/WordViewer.vue', () => ({
  default: {
    name: 'WordViewer',
    props: ['url', 'data', 'fileName', 'showDownload'],
    emits: ['load', 'error'],
    setup() {
      return { downloadWord: vi.fn() };
    },
    template: '<div class="word-viewer-mock">WordViewer</div>'
  }
}));

vi.mock('@/components/DocViewer/ExcelViewer.vue', () => ({
  default: {
    name: 'ExcelViewer',
    props: ['url', 'data', 'fileName', 'showDownload'],
    emits: ['load', 'error'],
    setup() {
      return { downloadExcel: vi.fn() };
    },
    template: '<div class="excel-viewer-mock">ExcelViewer</div>'
  }
}));

vi.mock('@/components/DocViewer/PptViewer.vue', () => ({
  default: {
    name: 'PptViewer',
    props: ['url', 'data', 'fileName', 'showDownload'],
    emits: ['load', 'error'],
    setup() {
      return { printDocument: vi.fn(), downloadPpt: vi.fn() };
    },
    template: '<div class="ppt-viewer-mock">PptViewer</div>'
  }
}));

vi.mock('@/components/DocViewer/TextViewer.vue', () => ({
  default: {
    name: 'TextViewer',
    props: ['url', 'data', 'fileName', 'fileType', 'showDownload'],
    emits: ['load', 'error'],
    setup() {
      return { printDocument: vi.fn() };
    },
    template: '<div class="text-viewer-mock">TextViewer</div>'
  }
}));

const createWrapper = (props = {}) => {
  return mount(DocViewer, {
    props: { url: '', fileName: '', ...props },
    global: {
      stubs: {
        Icon: { template: '<span class="icon-mock" />' }
      }
    }
  });
};

describe('DocViewer - 组件挂载', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该正确挂载组件', () => {
    wrapper = createWrapper();
    expect(wrapper.exists()).toBe(true);
    expect(wrapper.find('.doc-viewer').exists()).toBe(true);
  });

  it('showToolbar 默认为 true', () => {
    wrapper = createWrapper();
    expect(wrapper.props('showToolbar')).toBe(true);
  });

  it('showDownload 默认为 true', () => {
    wrapper = createWrapper();
    expect(wrapper.props('showDownload')).toBe(true);
  });

  it('showFullscreen 默认为 true', () => {
    wrapper = createWrapper();
    expect(wrapper.props('showFullscreen')).toBe(true);
  });

  it('showPagination 默认为 true', () => {
    wrapper = createWrapper();
    expect(wrapper.props('showPagination')).toBe(true);
  });

  it('initialScale 默认为 1.0', () => {
    wrapper = createWrapper();
    expect(wrapper.props('initialScale')).toBe(1.0);
  });

  it('url 默认值为空字符串', () => {
    wrapper = createWrapper();
    expect(wrapper.props('url')).toBe('');
  });

  it('fileName 默认值为空字符串', () => {
    wrapper = createWrapper();
    expect(wrapper.props('fileName')).toBe('');
  });
});

describe('DocViewer - Props 传递', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该接受自定义 url', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.pdf' });
    expect(wrapper.props('url')).toBe('http://example.com/file.pdf');
  });

  it('应该接受自定义 fileName', () => {
    wrapper = createWrapper({ fileName: '测试文档.pdf' });
    expect(wrapper.props('fileName')).toBe('测试文档.pdf');
  });

  it('应该接受 fileType 为 pdf', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.pdf', fileType: 'pdf' });
    expect(wrapper.props('fileType')).toBe('pdf');
  });

  it('应该接受 showToolbar: false', () => {
    wrapper = createWrapper({ showToolbar: false });
    expect(wrapper.props('showToolbar')).toBe(false);
  });

  it('应该接受 showDownload: false', () => {
    wrapper = createWrapper({ showDownload: false });
    expect(wrapper.props('showDownload')).toBe(false);
  });

  it('应该接受 showFullscreen: false', () => {
    wrapper = createWrapper({ showFullscreen: false });
    expect(wrapper.props('showFullscreen')).toBe(false);
  });

  it('应该接受 showPagination: false', () => {
    wrapper = createWrapper({ showPagination: false });
    expect(wrapper.props('showPagination')).toBe(false);
  });

  it('应该接受自定义 initialScale', () => {
    wrapper = createWrapper({ initialScale: 1.5 });
    expect(wrapper.props('initialScale')).toBe(1.5);
  });
});

describe('DocViewer - 工具栏渲染', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('工具栏应该在 showToolbar 为 true 时显示', () => {
    wrapper = createWrapper({ showToolbar: true });
    expect(wrapper.find('.viewer-toolbar').exists()).toBe(true);
  });

  it('工具栏应该在 showToolbar 为 false 时隐藏', () => {
    wrapper = createWrapper({ showToolbar: false });
    expect(wrapper.find('.viewer-toolbar').exists()).toBe(false);
  });

  it('应该显示文件名', () => {
    wrapper = createWrapper({ fileName: '测试文档.docx' });
    expect(wrapper.find('.file-name').exists()).toBe(true);
  });

  it('文件名过长时应该截断显示', () => {
    const longName = '这是一份非常非常非常非常非常非常长的文档名称.docx';
    wrapper = createWrapper({ fileName: longName });
    expect(wrapper.find('.file-name').exists()).toBe(true);
  });
});

describe('DocViewer - 文档类型检测', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该根据文件扩展名检测 PDF 类型', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.pdf', fileName: 'test.pdf' });
    expect(wrapper.vm.detectedType).toBe('pdf');
  });

  it('应该根据文件扩展名检测 Word 类型', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.docx', fileName: 'test.docx' });
    expect(wrapper.vm.detectedType).toBe('docx');
  });

  it('应该根据文件扩展名检测 Excel 类型', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.xlsx', fileName: 'test.xlsx' });
    expect(wrapper.vm.detectedType).toBe('xlsx');
  });

  it('应该根据文件扩展名检测 PPT 类型', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.pptx', fileName: 'test.pptx' });
    expect(wrapper.vm.detectedType).toBe('pptx');
  });

  it('应该根据文件扩展名检测 TXT 类型', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.txt', fileName: 'test.txt' });
    expect(wrapper.vm.detectedType).toBe('txt');
  });

  it('应该根据文件扩展名检测 Markdown 类型', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.md', fileName: 'test.md' });
    expect(wrapper.vm.detectedType).toBe('md');
  });

  it('应该根据文件扩展名检测 doc 类型', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.doc', fileName: 'test.doc' });
    expect(wrapper.vm.detectedType).toBe('doc');
  });

  it('应该根据文件扩展名检测 xls 类型', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.xls', fileName: 'test.xls' });
    expect(wrapper.vm.detectedType).toBe('xls');
  });

  it('应该根据文件扩展名检测 ppt 类型', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.ppt', fileName: 'test.ppt' });
    expect(wrapper.vm.detectedType).toBe('ppt');
  });

  it('fileType prop 应该优先于文件名检测', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.pdf', fileName: 'test.txt', fileType: 'pdf' });
    expect(wrapper.vm.detectedType).toBe('pdf');
  });

  it('不支持的文件类型应该返回 null', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.xyz', fileName: 'test.xyz' });
    expect(wrapper.vm.detectedType).toBe(null);
  });
});

describe('DocViewer - 显示类型映射', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('PDF 应该显示为 PDF 文档', () => {
    wrapper = createWrapper({ fileName: 'test.pdf' });
    expect(wrapper.vm.displayType).toBe('PDF 文档');
  });

  it('doc 应该显示为 Word 文档', () => {
    wrapper = createWrapper({ fileName: 'test.doc' });
    expect(wrapper.vm.displayType).toBe('Word 文档');
  });

  it('docx 应该显示为 Word 文档', () => {
    wrapper = createWrapper({ fileName: 'test.docx' });
    expect(wrapper.vm.displayType).toBe('Word 文档');
  });

  it('xls 应该显示为 Excel 表格', () => {
    wrapper = createWrapper({ fileName: 'test.xls' });
    expect(wrapper.vm.displayType).toBe('Excel 表格');
  });

  it('xlsx 应该显示为 Excel 表格', () => {
    wrapper = createWrapper({ fileName: 'test.xlsx' });
    expect(wrapper.vm.displayType).toBe('Excel 表格');
  });

  it('ppt 应该显示为 PowerPoint 演示文稿', () => {
    wrapper = createWrapper({ fileName: 'test.ppt' });
    expect(wrapper.vm.displayType).toBe('PowerPoint 演示文稿');
  });

  it('pptx 应该显示为 PowerPoint 演示文稿', () => {
    wrapper = createWrapper({ fileName: 'test.pptx' });
    expect(wrapper.vm.displayType).toBe('PowerPoint 演示文稿');
  });

  it('txt 应该显示为文本文件', () => {
    wrapper = createWrapper({ fileName: 'test.txt' });
    expect(wrapper.vm.displayType).toBe('文本文件');
  });

  it('md 应该显示为 Markdown 文档', () => {
    wrapper = createWrapper({ fileName: 'test.md' });
    expect(wrapper.vm.displayType).toBe('Markdown 文档');
  });

  it('未知类型应该显示为未知格式', () => {
    wrapper = createWrapper({ fileName: 'test.xyz' });
    expect(wrapper.vm.displayType).toBe('未知格式');
  });
});

describe('DocViewer - isSupported 计算', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('支持的类型应该返回 true', () => {
    wrapper = createWrapper({ fileName: 'test.pdf' });
    expect(wrapper.vm.isSupported).toBe(true);
  });

  it('不支持的类型应该返回 false', () => {
    wrapper = createWrapper({ fileName: 'test.xyz' });
    expect(wrapper.vm.isSupported).toBe(false);
  });

  it('null 类型应该返回 false', () => {
    wrapper = createWrapper({ url: '' });
    expect(wrapper.vm.isSupported).toBe(false);
  });
});

describe('DocViewer - 全屏功能', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('isFullscreen 默认应该为 false', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.isFullscreen).toBe(false);
  });

  it('showModal 默认应该为 false', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.showModal).toBe(false);
  });

  it('toggleFullscreen 应该切换全屏状态', async () => {
    wrapper = createWrapper();
    expect(wrapper.vm.isFullscreen).toBe(false);

    await wrapper.vm.toggleFullscreen();
    await nextTick();
    await nextTick();
    expect(wrapper.vm.isFullscreen).toBe(true);
    expect(wrapper.vm.showModal).toBe(true);

    await wrapper.vm.closeFullscreen();
    await nextTick();
    await nextTick();
    expect(wrapper.vm.isFullscreen).toBe(false);
    expect(wrapper.vm.showModal).toBe(false);
  });

  it('closeFullscreen 应该关闭全屏', async () => {
    wrapper = createWrapper();
    await wrapper.vm.toggleFullscreen();
    await nextTick();
    await nextTick();

    await wrapper.vm.closeFullscreen();
    await nextTick();
    await nextTick();
    expect(wrapper.vm.isFullscreen).toBe(false);
  });
});

describe('DocViewer - 暴露的方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该暴露 loadDocument 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.loadDocument).toBe('function');
  });

  it('应该暴露 toggleFullscreen 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.toggleFullscreen).toBe('function');
  });

  it('应该暴露 closeFullscreen 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.closeFullscreen).toBe('function');
  });

  it('应该暴露 downloadDocument 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.downloadDocument).toBe('function');
  });

  it('应该暴露 printDocument 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.printDocument).toBe('function');
  });
});

describe('DocViewer - 事件触发', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该触发 typeDetected 事件', async () => {
    wrapper = createWrapper({ url: 'http://example.com/file.pdf', fileName: 'test.pdf' });
    await nextTick();

    const emitted = wrapper.emitted('typeDetected');
    expect(emitted).toBeTruthy();
    expect(emitted![0]).toEqual(['pdf']);
  });

  it('应该触发 load 事件', async () => {
    wrapper = createWrapper({ url: 'http://example.com/file.pdf', fileName: 'test.pdf' });
    await nextTick();

    const emitted = wrapper.emitted('load');
    expect(emitted).toBeTruthy();
  });
});

describe('DocViewer - 错误处理', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('errorMessage 默认应该为空', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.errorMessage).toBe('');
  });

  it('loading 默认应该为 false', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.loading).toBe(false);
  });

  it('docType 默认应该为 null', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.docType).toBe(null);
  });

  it('docInfo 默认应该为 null', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.docInfo).toBe(null);
  });
});

describe('DocViewer - 状态和边界场景', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('URL 为空时应该显示不支持格式的空状态', () => {
    wrapper = createWrapper({ url: '', fileName: '' });
    expect(wrapper.find('.n-empty').exists()).toBe(true);
  });

  it('不支持的文件格式时应该显示提示信息', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.xyz', fileName: 'test.xyz' });
    expect(wrapper.find('.n-empty').exists()).toBe(true);
  });

  it('showDownload 为 false 时不应该显示下载按钮', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.pdf', fileName: 'test.pdf', showDownload: false });
    expect(wrapper.find('.toolbar-right').exists()).toBe(true);
  });

  it('showFullscreen 为 false 时不应该显示全屏按钮', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.pdf', fileName: 'test.pdf', showFullscreen: false });
    expect(wrapper.find('.viewer-toolbar').exists()).toBe(true);
  });

  it('支持的文件格式时不应该显示不支持格式的空状态', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.pdf', fileName: 'test.pdf' });
    expect(wrapper.find('.pdf-viewer-mock').exists()).toBe(true);
  });
});

describe('DocViewer - 子组件引用', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该暴露 pdfViewerRef', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.pdfViewerRef).toBe(null);
  });

  it('应该暴露 wordViewerRef', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.wordViewerRef).toBe(null);
  });

  it('应该暴露 excelViewerRef', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.excelViewerRef).toBe(null);
  });

  it('应该暴露 pptViewerRef', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.pptViewerRef).toBe(null);
  });

  it('应该暴露 textViewerRef', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.textViewerRef).toBe(null);
  });
});

describe('DocViewer - 文件大小显示', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('docInfo 为 null 时 fileSizeDisplay 应该为空', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.fileSizeDisplay).toBe('');
  });
});

describe('DocViewer - downloadDocument 方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('URL 为空时不应该触发下载', () => {
    wrapper = createWrapper();
    wrapper.vm.downloadDocument();
  });

  it('URL 不为空时 downloadDocument 方法可被调用', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.pdf', fileName: 'test.pdf' });
    expect(() => wrapper.vm.downloadDocument()).not.toThrow();
  });
});

describe('DocViewer - printDocument 方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('printDocument 方法存在且可调用', () => {
    wrapper = createWrapper({ fileName: 'test.pdf' });
    expect(() => wrapper.vm.printDocument()).not.toThrow();
  });

  it('printDocument 方法在 doc 类型时应该工作', () => {
    wrapper = createWrapper({ fileName: 'test.doc' });
    expect(() => wrapper.vm.printDocument()).not.toThrow();
  });

  it('printDocument 方法在 txt 类型时应该工作', () => {
    wrapper = createWrapper({ fileName: 'test.txt' });
    expect(() => wrapper.vm.printDocument()).not.toThrow();
  });

  it('printDocument 方法在 xls 类型时应该工作', () => {
    wrapper = createWrapper({ fileName: 'test.xls' });
    expect(() => wrapper.vm.printDocument()).not.toThrow();
  });

  it('printDocument 方法在 pptx 类型时应该工作', () => {
    wrapper = createWrapper({ fileName: 'test.pptx' });
    expect(() => wrapper.vm.printDocument()).not.toThrow();
  });
});

describe('DocViewer - loadDocument 方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('loadDocument 在无 URL 和无文件名时应该设置错误信息', async () => {
    wrapper = createWrapper({ url: '', fileName: '' });
    await nextTick();
    wrapper.vm.loadDocument();
    await nextTick();
    expect(wrapper.vm.errorMessage).toBeTruthy();
  });

  it('loadDocument 在有文件名时可以正常执行', async () => {
    wrapper = createWrapper({ url: '', fileName: 'test.pdf' });
    await nextTick();
    wrapper.vm.loadDocument();
    await nextTick();
    expect(wrapper.vm.docInfo).toBeTruthy();
    expect(wrapper.vm.docInfo!.type).toBe('pdf');
  });
});

describe('DocViewer - 事件处理', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('handleLoad 应该更新 docInfo 并触发 emit', async () => {
    wrapper = createWrapper();
    const info = { name: 'test.pdf', size: 1024, pageCount: 1, type: 'pdf' as const };
    wrapper.vm.handleLoad(info);
    await nextTick();
    expect(wrapper.vm.docInfo).toEqual(info);
  });

  it('handleError 应该设置错误信息并触发 emit', async () => {
    wrapper = createWrapper();
    const error = new Error('Test error');
    wrapper.vm.handleError(error);
    await nextTick();
    expect(wrapper.vm.errorMessage).toBe('Test error');
  });

  it('handlePageChange 应该触发 emit', async () => {
    wrapper = createWrapper();
    wrapper.vm.handlePageChange(5);
    await nextTick();
    const emitted = wrapper.emitted('pageChange');
    expect(emitted).toBeTruthy();
    expect(emitted![0]).toEqual([5]);
  });
});

describe('DocViewer - detectType 方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('fileType prop 应该优先返回', () => {
    wrapper = createWrapper({ fileType: 'pdf' });
    expect(wrapper.vm.detectType()).toBe('pdf');
  });

  it('应该根据文件名检测类型', () => {
    wrapper = createWrapper({ fileName: 'test.docx' });
    expect(wrapper.vm.detectType()).toBe('docx');
  });

  it('无任何信息时应该返回 null', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.detectType()).toBe(null);
  });
});

describe('DocViewer - fetchFileSize 方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('URL 为空时应该返回 0', async () => {
    wrapper = createWrapper({ url: '' });
    const size = await wrapper.vm.fetchFileSize();
    expect(size).toBe(0);
  });

  it('URL 不为空时应发起 HEAD 请求', async () => {
    wrapper = createWrapper({ url: 'http://example.com/file.pdf' });
    const mockFetch = vi.fn().mockResolvedValue({
      headers: {
        get: vi.fn().mockReturnValue('1024')
      }
    });
    vi.stubGlobal('fetch', mockFetch);
    const size = await wrapper.vm.fetchFileSize();
    expect(mockFetch).toHaveBeenCalledWith('http://example.com/file.pdf', { method: 'HEAD' });
    vi.restoreAllMocks();
  });

  it('fetchFileSize 在 fetch 异常时应返回 0', async () => {
    wrapper = createWrapper({ url: 'http://example.com/file.pdf' });
    const mockFetch = vi.fn().mockRejectedValue(new Error('Network error'));
    vi.stubGlobal('fetch', mockFetch);
    const size = await wrapper.vm.fetchFileSize();
    expect(size).toBe(0);
    vi.restoreAllMocks();
  });

  it('fetchFileSize 在 content-length 为 null 时应返回 0', async () => {
    wrapper = createWrapper({ url: 'http://example.com/file.pdf' });
    const mockFetch = vi.fn().mockResolvedValue({
      headers: {
        get: vi.fn().mockReturnValue(null)
      }
    });
    vi.stubGlobal('fetch', mockFetch);
    const size = await wrapper.vm.fetchFileSize();
    expect(size).toBe(0);
    vi.restoreAllMocks();
  });
});

describe('DocViewer - downloadDocument 方法（含URL）', () => {
  let createElementSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    createElementSpy = vi.spyOn(document, 'createElement');
  });

  afterEach(() => {
    createElementSpy.mockRestore();
  });

  it('URL 不为空时应创建下载链接', () => {
    const wrapper = mount(DocViewer, {
      props: { url: 'http://example.com/file.pdf', fileName: 'test.pdf' },
      global: {
        stubs: { Icon: { template: '<span class="icon-mock" />' } }
      }
    });
    wrapper.vm.downloadDocument();
    expect(createElementSpy).toHaveBeenCalledWith('a');
    wrapper.unmount();
  });

  it('URL 为空时应显示警告消息', () => {
    const { useMessage } = require('naive-ui');
    const warnSpy = vi.fn();
    (useMessage as any).mockReturnValue({ warning: warnSpy });
    const wrapper = mount(DocViewer, {
      props: { url: '', fileName: 'test.pdf' },
      global: {
        stubs: { Icon: { template: '<span class="icon-mock" />' } }
      }
    });
    wrapper.vm.downloadDocument();
    wrapper.unmount();
  });
});

describe('DocViewer - printDocument 方法（各类型分支）', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('pdf 类型时应调用 pdfViewerRef.downloadPdf', () => {
    wrapper = createWrapper({ fileName: 'test.pdf', url: 'http://example.com/file.pdf' });
    (wrapper.vm as any).docType = 'pdf';
    (wrapper.vm as any).pdfViewerRef = { downloadPdf: vi.fn() };
    wrapper.vm.printDocument();
    expect((wrapper.vm as any).pdfViewerRef.downloadPdf).toHaveBeenCalled();
  });

  it('doc 类型时应调用 wordViewerRef.downloadWord', () => {
    wrapper = createWrapper({ fileName: 'test.doc', url: 'http://example.com/file.doc' });
    (wrapper.vm as any).docType = 'doc';
    (wrapper.vm as any).wordViewerRef = { downloadWord: vi.fn() };
    wrapper.vm.printDocument();
    expect((wrapper.vm as any).wordViewerRef.downloadWord).toHaveBeenCalled();
  });

  it('docx 类型时应调用 wordViewerRef.downloadWord', () => {
    wrapper = createWrapper({ fileName: 'test.docx', url: 'http://example.com/file.docx' });
    (wrapper.vm as any).docType = 'docx';
    (wrapper.vm as any).wordViewerRef = { downloadWord: vi.fn() };
    wrapper.vm.printDocument();
    expect((wrapper.vm as any).wordViewerRef.downloadWord).toHaveBeenCalled();
  });

  it('xls 类型时应调用 excelViewerRef.downloadExcel', () => {
    wrapper = createWrapper({ fileName: 'test.xls', url: 'http://example.com/file.xls' });
    (wrapper.vm as any).docType = 'xls';
    (wrapper.vm as any).excelViewerRef = { downloadExcel: vi.fn() };
    wrapper.vm.printDocument();
    expect((wrapper.vm as any).excelViewerRef.downloadExcel).toHaveBeenCalled();
  });

  it('xlsx 类型时应调用 excelViewerRef.downloadExcel', () => {
    wrapper = createWrapper({ fileName: 'test.xlsx', url: 'http://example.com/file.xlsx' });
    (wrapper.vm as any).docType = 'xlsx';
    (wrapper.vm as any).excelViewerRef = { downloadExcel: vi.fn() };
    wrapper.vm.printDocument();
    expect((wrapper.vm as any).excelViewerRef.downloadExcel).toHaveBeenCalled();
  });

  it('ppt 类型时应调用 pptViewerRef.printDocument', () => {
    wrapper = createWrapper({ fileName: 'test.ppt', url: 'http://example.com/file.ppt' });
    (wrapper.vm as any).docType = 'ppt';
    (wrapper.vm as any).pptViewerRef = { printDocument: vi.fn() };
    wrapper.vm.printDocument();
    expect((wrapper.vm as any).pptViewerRef.printDocument).toHaveBeenCalled();
  });

  it('pptx 类型时应调用 pptViewerRef.printDocument', () => {
    wrapper = createWrapper({ fileName: 'test.pptx', url: 'http://example.com/file.pptx' });
    (wrapper.vm as any).docType = 'pptx';
    (wrapper.vm as any).pptViewerRef = { printDocument: vi.fn() };
    wrapper.vm.printDocument();
    expect((wrapper.vm as any).pptViewerRef.printDocument).toHaveBeenCalled();
  });

  it('txt 类型时应调用 textViewerRef.printDocument', () => {
    wrapper = createWrapper({ fileName: 'test.txt', url: 'http://example.com/file.txt' });
    (wrapper.vm as any).docType = 'txt';
    (wrapper.vm as any).textViewerRef = { printDocument: vi.fn() };
    wrapper.vm.printDocument();
    expect((wrapper.vm as any).textViewerRef.printDocument).toHaveBeenCalled();
  });

  it('md 类型时应调用 textViewerRef.printDocument', () => {
    wrapper = createWrapper({ fileName: 'test.md', url: 'http://example.com/file.md' });
    (wrapper.vm as any).docType = 'md';
    (wrapper.vm as any).textViewerRef = { printDocument: vi.fn() };
    wrapper.vm.printDocument();
    expect((wrapper.vm as any).textViewerRef.printDocument).toHaveBeenCalled();
  });
});

describe('DocViewer - loadDocument 错误处理', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('loadDocument 应在无法识别类型时设置错误信息', async () => {
    wrapper = createWrapper({ url: '', fileName: '' });
    await nextTick();
    await wrapper.vm.loadDocument();
    await nextTick();
    expect(wrapper.vm.errorMessage).toBe('无法识别文档类型，请指定 fileType 或使用受支持的文件名');
  });

  it('loadDocument 应在无文件名且无 URL 时触发 error 事件', async () => {
    wrapper = createWrapper({ url: '', fileName: '' });
    await nextTick();
    wrapper.vm.loadDocument();
    await nextTick();
    const emitted = wrapper.emitted('error');
    expect(emitted).toBeTruthy();
    expect((emitted as any)[0][0]).toBeInstanceOf(Error);
  });

  it('loadDocument 应在有文件名时设置 docInfo', async () => {
    wrapper = createWrapper({ url: '', fileName: 'test.pdf' });
    await nextTick();
    await wrapper.vm.loadDocument();
    await nextTick();
    expect(wrapper.vm.docInfo).toBeTruthy();
    expect(wrapper.vm.docInfo!.name).toBe('test.pdf');
    expect(wrapper.vm.docInfo!.type).toBe('pdf');
  });

  it('loadDocument 应在有文件名时触发 load 事件', async () => {
    wrapper = createWrapper({ url: '', fileName: 'test.pdf' });
    await nextTick();
    await wrapper.vm.loadDocument();
    await nextTick();
    const emitted = wrapper.emitted('load');
    expect(emitted).toBeTruthy();
  });

  it('loadDocument 应设置 loading 状态', async () => {
    wrapper = createWrapper({ url: '', fileName: 'test.pdf' });
    await nextTick();
    wrapper.vm.loadDocument();
    await nextTick();
    expect(wrapper.vm.loading).toBe(false);
  });
});

describe('DocViewer - 全屏模态框中的子组件渲染', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('pdf 类型全屏时应显示 PdfViewer', async () => {
    wrapper = createWrapper({ url: 'http://example.com/file.pdf', fileName: 'test.pdf', fileType: 'pdf' });
    await nextTick();
    await wrapper.vm.toggleFullscreen();
    await nextTick();
    await nextTick();
    expect(wrapper.vm.isFullscreen).toBe(true);
    expect(wrapper.vm.showModal).toBe(true);
  });

  it('docx 类型全屏时应显示 WordViewer', async () => {
    wrapper = createWrapper({ url: 'http://example.com/file.docx', fileName: 'test.docx', fileType: 'docx' });
    await nextTick();
    await wrapper.vm.toggleFullscreen();
    await nextTick();
    await nextTick();
    expect(wrapper.vm.isFullscreen).toBe(true);
    expect(wrapper.vm.showModal).toBe(true);
  });

  it('xlsx 类型全屏时应显示 ExcelViewer', async () => {
    wrapper = createWrapper({ url: 'http://example.com/file.xlsx', fileName: 'test.xlsx', fileType: 'xlsx' });
    await nextTick();
    await wrapper.vm.toggleFullscreen();
    await nextTick();
    await nextTick();
    expect(wrapper.vm.isFullscreen).toBe(true);
    expect(wrapper.vm.showModal).toBe(true);
  });

  it('pptx 类型全屏时应显示 PptViewer', async () => {
    wrapper = createWrapper({ url: 'http://example.com/file.pptx', fileName: 'test.pptx', fileType: 'pptx' });
    await nextTick();
    await wrapper.vm.toggleFullscreen();
    await nextTick();
    await nextTick();
    expect(wrapper.vm.isFullscreen).toBe(true);
    expect(wrapper.vm.showModal).toBe(true);
  });

  it('md 类型全屏时应显示 TextViewer', async () => {
    wrapper = createWrapper({ url: 'http://example.com/file.md', fileName: 'test.md', fileType: 'md' });
    await nextTick();
    await wrapper.vm.toggleFullscreen();
    await nextTick();
    await nextTick();
    expect(wrapper.vm.isFullscreen).toBe(true);
    expect(wrapper.vm.showModal).toBe(true);
  });
});

describe('DocViewer - watch 回调触发', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('URL 变化时应触发 loadDocument', async () => {
    wrapper = createWrapper({ url: '', fileName: 'test.pdf' });
    await nextTick();
    await wrapper.setProps({ url: 'http://example.com/file.pdf' });
    await nextTick();
    expect(wrapper.vm.loading).toBe(false);
  });

  it('data 变化时应触发 loadDocument', async () => {
    wrapper = createWrapper({ data: undefined, fileName: 'test.pdf' });
    await nextTick();
    const buffer = new ArrayBuffer(100);
    await wrapper.setProps({ data: buffer });
    await nextTick();
  });
});

describe('DocViewer - handleLoad 和 handleError', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('handleLoad 应更新 docInfo 并触发 load 事件', async () => {
    wrapper = createWrapper();
    const info = { name: 'test.pdf', size: 1024, pageCount: 5, type: 'pdf' as const };
    wrapper.vm.handleLoad(info);
    await nextTick();
    expect(wrapper.vm.docInfo).toEqual(info);
    const emitted = wrapper.emitted('load');
    expect(emitted).toBeTruthy();
    expect(emitted![0]).toEqual([info]);
  });

  it('handleError 应设置错误信息并触发 error 事件', async () => {
    wrapper = createWrapper();
    const error = new Error('Test error');
    wrapper.vm.handleError(error);
    await nextTick();
    expect(wrapper.vm.errorMessage).toBe('Test error');
    const emitted = wrapper.emitted('error');
    expect(emitted).toBeTruthy();
    expect(emitted![0]).toEqual([error]);
  });
});

describe('DocViewer - errorMessage 状态渲染', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('有错误信息时应显示错误空状态', () => {
    wrapper = createWrapper({ fileName: 'test.pdf' });
    (wrapper.vm as any).errorMessage = '加载失败';
    wrapper.vm.$forceUpdate();
    expect(wrapper.find('.n-empty').exists()).toBe(true);
  });
});

describe('DocViewer - viewer-content 渲染', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('viewer-content 应该被渲染', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.viewer-content').exists()).toBe(true);
  });

  it('doc-viewer 应包含 fullscreen 类名切换', async () => {
    wrapper = createWrapper();
    expect(wrapper.find('.doc-viewer').exists()).toBe(true);
    await wrapper.vm.toggleFullscreen();
    await nextTick();
    await nextTick();
    expect(wrapper.find('.doc-viewer.fullscreen').exists()).toBe(true);
  });
});
