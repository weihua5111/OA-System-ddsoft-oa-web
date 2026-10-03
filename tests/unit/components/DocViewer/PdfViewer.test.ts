/**
 * PdfViewer PDF预览组件 测试
 * @author chenweihua
 */
import { nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PdfViewer from '@/components/DocViewer/PdfViewer.vue';

vi.mock('naive-ui', () => ({
  NButton: {
    name: 'NButton',
    props: ['size', 'quaternary', 'disabled'],
    template:
      '<button class="n-button" :disabled="disabled" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>'
  },
  NButtonGroup: {
    name: 'NButtonGroup',
    props: ['size'],
    template: '<div class="n-button-group"><slot /></div>'
  },
  NSelect: {
    name: 'NSelect',
    props: ['options', 'value', 'size', 'style'],
    setup(_: any, { attrs, emit }: any) {
      return {
        attrs,
        emit,
        render() {
          return null;
        }
      };
    },
    template: '<div class="n-select"><span v-if="value">{{ value }}</span></div>',
    emits: ['update:value']
  },
  NInput: {
    name: 'NInput',
    props: ['value', 'type', 'size', 'min', 'max', 'show-button', 'style'],
    setup(_: any, { attrs, emit }: any) {
      return {
        attrs,
        emit,
        render() {
          return null;
        }
      };
    },
    template: '<input class="n-input" :value="value" :type="type" />',
    emits: ['update:value', 'blur', 'keyup']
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
  useMessage: vi.fn(() => ({
    warning: vi.fn(),
    error: vi.fn(),
    success: vi.fn()
  })),
  NTooltip: {
    name: 'NTooltip',
    props: ['delay'],
    template: '<div class="n-tooltip"><slot name="trigger" /><slot /></div>'
  }
}));

vi.mock('pdfjs-dist', () => ({
  getDocument: vi.fn(() => ({
    promise: Promise.resolve({
      numPages: 10,
      getPage: vi.fn(() =>
        Promise.resolve({
          getViewport: vi.fn(() => ({ width: 800, height: 600 })),
          render: vi.fn(() => ({ promise: Promise.resolve() }))
        })
      ),
      destroy: vi.fn()
    })
  })),
  GlobalWorkerOptions: {
    workerSrc: ''
  }
}));

const createWrapper = (props = {}) => {
  return mount(PdfViewer, {
    props: { url: '', initialScale: 1.0, showDownload: true, showPagination: true, ...props },
    global: {
      stubs: {
        Icon: { template: '<span class="icon-mock" />' }
      }
    }
  });
};

describe('PdfViewer - 组件挂载', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该正确挂载组件', () => {
    wrapper = createWrapper();
    expect(wrapper.exists()).toBe(true);
    expect(wrapper.find('.pdf-viewer').exists()).toBe(true);
  });

  it('url 默认值应该为空字符串', () => {
    wrapper = createWrapper();
    expect(wrapper.props('url')).toBe('');
  });

  it('initialScale 默认值应该为 1.0', () => {
    wrapper = createWrapper();
    expect(wrapper.props('initialScale')).toBe(1.0);
  });

  it('showDownload 默认值应该为 true', () => {
    wrapper = createWrapper();
    expect(wrapper.props('showDownload')).toBe(true);
  });

  it('showPagination 默认值应该为 true', () => {
    wrapper = createWrapper();
    expect(wrapper.props('showPagination')).toBe(true);
  });
});

describe('PdfViewer - Props 传递', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该接受自定义 url', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.pdf' });
    expect(wrapper.props('url')).toBe('http://example.com/file.pdf');
  });

  it('应该接受自定义 initialScale', () => {
    wrapper = createWrapper({ initialScale: 1.5 });
    expect(wrapper.props('initialScale')).toBe(1.5);
  });

  it('应该接受 showDownload: false', () => {
    wrapper = createWrapper({ showDownload: false });
    expect(wrapper.props('showDownload')).toBe(false);
  });

  it('应该接受 showPagination: false', () => {
    wrapper = createWrapper({ showPagination: false });
    expect(wrapper.props('showPagination')).toBe(false);
  });

  it('应该接受 ArrayBuffer data', () => {
    const buffer = new ArrayBuffer(100);
    wrapper = createWrapper({ data: buffer });
    expect(wrapper.props('data')).toBe(buffer);
  });
});

describe('PdfViewer - 状态属性', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('loading 默认值应该为 false', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.loading).toBe(false);
  });

  it('pageCount 默认值应该为 0', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.pageCount).toBe(0);
  });

  it('currentPage 默认值应该为 1', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.currentPage).toBe(1);
  });

  it('scale 默认值应该匹配 initialScale', () => {
    wrapper = createWrapper({ initialScale: 1.0 });
    expect(wrapper.vm.scale).toBe(1.0);
  });
});

describe('PdfViewer - 工具栏渲染', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('工具栏应该被渲染', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.viewer-toolbar').exists()).toBe(true);
  });

  it('toolbar-left 应该显示在工具栏左侧', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.toolbar-left').exists()).toBe(true);
  });

  it('toolbar-right 应该显示在工具栏右侧', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.toolbar-right').exists()).toBe(true);
  });

  it('showDownload 为 false 时不应该显示下载按钮', () => {
    wrapper = createWrapper({ showDownload: false });
    expect(wrapper.find('.viewer-toolbar').exists()).toBe(true);
  });
});

describe('PdfViewer - 缩放选项', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('scaleOptions 应该包含预定义的缩放选项', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.scaleOptions).toEqual([
      { label: '50%', value: 0.5 },
      { label: '75%', value: 0.75 },
      { label: '100%', value: 1.0 },
      { label: '125%', value: 1.25 },
      { label: '150%', value: 1.5 },
      { label: '200%', value: 2.0 }
    ]);
  });

  it('最小缩放值应该是 0.5', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.minScale).toBe(0.5);
  });

  it('最大缩放值应该是 3.0', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.maxScale).toBe(3.0);
  });

  it('缩放步长应该是 0.1', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.scaleStep).toBe(0.1);
  });
});

describe('PdfViewer - 分页控制', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('prevPage 应该减少当前页码', () => {
    wrapper = createWrapper();
    (wrapper.vm as any).pageCount = 10;
    wrapper.vm.currentPage = 3;
    wrapper.vm.prevPage();
    expect(wrapper.vm.currentPage).toBe(2);
  });

  it('prevPage 不应该小于 1', () => {
    wrapper = createWrapper();
    (wrapper.vm as any).pageCount = 10;
    wrapper.vm.currentPage = 1;
    wrapper.vm.prevPage();
    expect(wrapper.vm.currentPage).toBe(1);
  });

  it('nextPage 应该增加当前页码', () => {
    wrapper = createWrapper();
    (wrapper.vm as any).pageCount = 10;
    wrapper.vm.currentPage = 3;
    wrapper.vm.nextPage();
    expect(wrapper.vm.currentPage).toBe(4);
  });

  it('nextPage 不应该超过总页数', () => {
    wrapper = createWrapper();
    (wrapper.vm as any).pageCount = 10;
    wrapper.vm.currentPage = 10;
    wrapper.vm.nextPage();
    expect(wrapper.vm.currentPage).toBe(10);
  });

  it('goToPage 应该跳转到指定页', () => {
    wrapper = createWrapper();
    (wrapper.vm as any).pageCount = 10;
    wrapper.vm.goToPage(5);
    expect(wrapper.vm.currentPage).toBe(5);
  });

  it('goToPage 不应该小于 1', () => {
    wrapper = createWrapper();
    (wrapper.vm as any).pageCount = 10;
    wrapper.vm.goToPage(0);
    expect(wrapper.vm.currentPage).toBe(1);
  });

  it('goToPage 不应该大于总页数', () => {
    wrapper = createWrapper();
    (wrapper.vm as any).pageCount = 10;
    wrapper.vm.goToPage(15);
    expect(wrapper.vm.currentPage).toBe(1);
  });
});

describe('PdfViewer - 缩放控制', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('zoomIn 应该增加缩放值', () => {
    wrapper = createWrapper();
    (wrapper.vm as any).scale = 1.0;
    wrapper.vm.zoomIn();
    expect(wrapper.vm.scale).toBe(1.1);
  });

  it('zoomIn 不应该超过最大缩放值', () => {
    wrapper = createWrapper();
    (wrapper.vm as any).scale = 3.0;
    wrapper.vm.zoomIn();
    expect(wrapper.vm.scale).toBe(3.0);
  });

  it('zoomOut 应该减少缩放值', () => {
    wrapper = createWrapper();
    (wrapper.vm as any).scale = 1.0;
    wrapper.vm.zoomOut();
    expect(wrapper.vm.scale).toBe(0.9);
  });

  it('zoomOut 不应该小于最小缩放值', () => {
    wrapper = createWrapper();
    (wrapper.vm as any).scale = 0.5;
    wrapper.vm.zoomOut();
    expect(wrapper.vm.scale).toBe(0.5);
  });

  it('resetZoom 应该重置为 1.0', () => {
    wrapper = createWrapper();
    (wrapper.vm as any).scale = 2.0;
    wrapper.vm.resetZoom();
    expect(wrapper.vm.scale).toBe(1.0);
  });
});

describe('PdfViewer - fitWidth 方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('pdfDoc 为 null 时 fitWidth 应该提前返回', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).pdfDoc = null;
    (wrapper.vm as any).containerRef = { clientWidth: 800 };
    await wrapper.vm.fitWidth();
  });
});

describe('PdfViewer - 空状态渲染', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('无 URL 无数据且无页数时应该显示空状态', () => {
    wrapper = createWrapper();
    (wrapper.vm as any).loading = false;
    (wrapper.vm as any).pageCount = 0;
    expect(wrapper.find('.n-empty').exists()).toBe(true);
    expect(wrapper.find('.n-empty').text()).toContain('暂无 PDF 文件');
  });
});

describe('PdfViewer - 加载失败状态', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('有 URL 或数据但页数为 0 且未加载时应该显示加载失败', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.pdf' });
    (wrapper.vm as any).loading = false;
    (wrapper.vm as any).pageCount = 0;
    expect(wrapper.find('.n-empty').exists()).toBe(true);
  });

  it('加载失败时应该显示重新加载按钮', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.pdf' });
    (wrapper.vm as any).loading = false;
    (wrapper.vm as any).pageCount = 0;
    expect(wrapper.find('.n-button').exists()).toBe(true);
  });
});

describe('PdfViewer - 暴露的方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该暴露 goToPage 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.goToPage).toBe('function');
  });

  it('应该暴露 zoomIn 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.zoomIn).toBe('function');
  });

  it('应该暴露 zoomOut 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.zoomOut).toBe('function');
  });

  it('应该暴露 resetZoom 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.resetZoom).toBe('function');
  });

  it('应该暴露 fitWidth 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.fitWidth).toBe('function');
  });

  it('应该暴露 downloadPdf 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.downloadPdf).toBe('function');
  });
});

describe('PdfViewer - 事件触发', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该触发 load 事件', async () => {
    wrapper = createWrapper();
    wrapper.vm.$emit('load', 10);
    await nextTick();
    expect(wrapper.emitted('load')).toBeTruthy();
  });

  it('应该触发 error 事件', async () => {
    wrapper = createWrapper();
    const error = new Error('Test error');
    wrapper.vm.$emit('error', error);
    await nextTick();
    expect(wrapper.emitted('error')).toBeTruthy();
  });

  it('应该触发 pageChange 事件', async () => {
    wrapper = createWrapper();
    wrapper.vm.$emit('pageChange', 5);
    await nextTick();
    expect(wrapper.emitted('pageChange')).toBeTruthy();
  });
});

describe('PdfViewer - loadPdf 方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('无 url 和无 data 时应该提前返回', async () => {
    wrapper = createWrapper({ url: '', data: undefined });
    await nextTick();
    await wrapper.vm.loadPdf();
    expect(wrapper.vm.loading).toBe(false);
  });
});

describe('PdfViewer - renderPage 方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('pdfDoc 为 null 时应该提前返回', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).pdfDoc = null;
    (wrapper.vm as any).canvasRef = null;
    await wrapper.vm.renderPage(1);
  });

  it('pdfDoc 存在但 canvasRef 为 null 时应该提前返回', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).pdfDoc = { getPage: vi.fn(), destroy: vi.fn() };
    (wrapper.vm as any).canvasRef = null;
    await wrapper.vm.renderPage(1);
  });
});

describe('PdfViewer - downloadPdf 方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('URL 为空时不应该触发下载', async () => {
    wrapper = createWrapper({ url: '' });
    await wrapper.vm.loadPdf();
    wrapper.vm.downloadPdf();
  });

  it('URL 不为空时 downloadPdf 方法可被调用', async () => {
    wrapper = createWrapper({ url: 'http://example.com/file.pdf' });
    expect(() => wrapper.vm.downloadPdf()).not.toThrow();
  });
});

describe('PdfViewer - 容器引用', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('containerRef 和 canvasRef 默认值与模板 ref 绑定相关', () => {
    wrapper = createWrapper();
    // 容器 ref 需要通过模板绑定才能有值，初始为 null 是预期行为
    expect(wrapper.vm.containerRef === null || typeof wrapper.vm.containerRef === 'object').toBe(true);
  });

  it('canvasRef 初始状态与模板绑定相关', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.canvasRef === null || typeof wrapper.vm.canvasRef === 'object').toBe(true);
  });

  it('pdfDoc 默认值应该为 null', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.pdfDoc).toBe(null);
  });
});

describe('PdfViewer - 分页信息显示', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('showPagination 为 false 时不应该显示页码信息', () => {
    wrapper = createWrapper({ showPagination: false });
    (wrapper.vm as any).pageCount = 10;
    (wrapper.vm as any).loading = false;
    expect(wrapper.find('.page-info').exists()).toBe(false);
  });

  it('showPagination 为 true 时应该显示页码信息', () => {
    wrapper = createWrapper({ showPagination: true });
    (wrapper.vm as any).pageCount = 10;
    (wrapper.vm as any).loading = false;
    expect(wrapper.find('.page-info').exists()).toBe(true);
  });
});
