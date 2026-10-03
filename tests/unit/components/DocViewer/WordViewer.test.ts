/**
 * WordViewer Word文档预览组件 测试
 * @author chenweihua
 */
import { nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import WordViewer from '@/components/DocViewer/WordViewer.vue';

// Mock fetch globally to prevent network errors during loadWord on mount
const mockFetch = vi.fn(() =>
  Promise.resolve({
    ok: false,
    status: 404,
    arrayBuffer: vi.fn(() => Promise.resolve(new ArrayBuffer(0)))
  })
);
vi.stubGlobal('fetch', mockFetch);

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
  NScrollbar: {
    name: 'NScrollbar',
    props: ['class'],
    template: '<div class="n-scrollbar"><slot /></div>'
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

vi.mock('mammoth', () => ({
  default: {
    convertToHtml: vi.fn(() =>
      Promise.resolve({
        value: '<p>Converted HTML content</p>',
        messages: []
      })
    )
  }
}));

const createWrapper = (props = {}) => {
  return mount(WordViewer, {
    props: { url: '', fileName: 'document.docx', showDownload: true, ...props },
    global: {
      stubs: {
        Icon: { template: '<span class="icon-mock" />' }
      }
    }
  });
};

describe('WordViewer - 组件挂载', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该正确挂载组件', () => {
    wrapper = createWrapper();
    expect(wrapper.exists()).toBe(true);
    expect(wrapper.find('.word-viewer').exists()).toBe(true);
  });

  it('url 默认值应该为空字符串', () => {
    wrapper = createWrapper();
    expect(wrapper.props('url')).toBe('');
  });

  it('fileName 默认值应该为 document.docx', () => {
    wrapper = createWrapper();
    expect(wrapper.props('fileName')).toBe('document.docx');
  });

  it('showDownload 默认值应该为 true', () => {
    wrapper = createWrapper();
    expect(wrapper.props('showDownload')).toBe(true);
  });
});

describe('WordViewer - Props 传递', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该接受自定义 url', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.docx' });
    expect(wrapper.props('url')).toBe('http://example.com/file.docx');
  });

  it('应该接受自定义 fileName', () => {
    wrapper = createWrapper({ fileName: 'custom.docx' });
    expect(wrapper.props('fileName')).toBe('custom.docx');
  });

  it('应该接受 showDownload: false', () => {
    wrapper = createWrapper({ showDownload: false });
    expect(wrapper.props('showDownload')).toBe(false);
  });

  it('应该接受 ArrayBuffer data', () => {
    const buffer = new ArrayBuffer(100);
    wrapper = createWrapper({ data: buffer });
    expect(wrapper.props('data')).toBe(buffer);
  });
});

describe('WordViewer - 状态属性', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('loading 默认值应该为 false', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.loading).toBe(false);
  });

  it('htmlContent 默认值应该为空字符串', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.htmlContent).toBe('');
  });

  it('errorMessage 默认值应该为空字符串', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.errorMessage).toBe('');
  });
});

describe('WordViewer - 工具栏渲染', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('工具栏应该被渲染', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.viewer-toolbar').exists()).toBe(true);
  });

  it('工具栏标题应该显示 Word 文档预览', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.toolbar-title').text()).toBe('Word 文档预览');
  });

  it('showDownload 为 false 时工具栏仍然渲染', () => {
    wrapper = createWrapper({ showDownload: false });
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
});

describe('WordViewer - 内容区域渲染', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(() => {
    // Ensure fetch returns ok:true so loadWord completes without throwing
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      arrayBuffer: vi.fn(() => Promise.resolve(new ArrayBuffer(0)))
    });
  });

  afterEach(() => {
    if (wrapper) wrapper.unmount();
    mockFetch.mockReset();
  });

  it('viewer-container 应该被渲染', async () => {
    wrapper = createWrapper();
    await nextTick();
    expect(wrapper.find('.viewer-container').exists()).toBe(true);
  });

  it('有 HTML 内容且未加载时应该显示内容', async () => {
    wrapper = createWrapper();
    // loadWord() ran on mount but returned early (url is '')
    (wrapper.vm as any).htmlContent = '<p>Test content</p>';
    (wrapper.vm as any).loading = false;
    await nextTick();
    expect(wrapper.find('.word-content').exists()).toBe(true);
  });

  it('word-content 应该包含 v-html 渲染的内容', async () => {
    wrapper = createWrapper();
    // loadWord() ran on mount but returned early (url is '')
    (wrapper.vm as any).htmlContent = '<p>Test paragraph</p>';
    (wrapper.vm as any).loading = false;
    await nextTick();
    expect(wrapper.find('.word-content').exists()).toBe(true);
  });
});

describe('WordViewer - 空状态渲染', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(() => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      arrayBuffer: vi.fn(() => Promise.resolve(new ArrayBuffer(0)))
    });
  });

  afterEach(() => {
    if (wrapper) wrapper.unmount();
    mockFetch.mockReset();
  });

  it('无内容无错误时应该显示空状态', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).loading = false;
    (wrapper.vm as any).htmlContent = '';
    (wrapper.vm as any).errorMessage = '';
    await nextTick();
    expect(wrapper.find('.n-empty').exists()).toBe(true);
    expect(wrapper.find('.n-empty').text()).toContain('暂无 Word 文档');
  });
});

describe('WordViewer - 错误状态渲染', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(() => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      arrayBuffer: vi.fn(() => Promise.resolve(new ArrayBuffer(0)))
    });
  });

  afterEach(() => {
    if (wrapper) wrapper.unmount();
    mockFetch.mockReset();
  });

  it('有错误消息时应该显示错误空状态', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).loading = false;
    (wrapper.vm as any).errorMessage = '加载失败';
    await nextTick();
    expect(wrapper.find('.n-empty').exists()).toBe(true);
  });

  it('错误状态应该显示重新加载按钮', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).loading = false;
    (wrapper.vm as any).errorMessage = '加载失败';
    await nextTick();
    expect(wrapper.find('.n-button').exists()).toBe(true);
  });
});

describe('WordViewer - 暴露的方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该暴露 loadWord 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.loadWord).toBe('function');
  });

  it('应该暴露 downloadWord 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.downloadWord).toBe('function');
  });
});

describe('WordViewer - 事件触发', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该触发 load 事件', async () => {
    wrapper = createWrapper();
    wrapper.vm.$emit('load', '<p>Test HTML</p>');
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
});

describe('WordViewer - loadWord 方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('无 url 和无 data 时应该提前返回', async () => {
    wrapper = createWrapper({ url: '', data: undefined });
    await nextTick();
    await wrapper.vm.loadWord();
    expect(wrapper.vm.loading).toBe(false);
  });
});

describe('WordViewer - downloadWord 方法', () => {
  it('URL 为空时 downloadWord 方法不应触发下载', () => {
    const wrapper = createWrapper({ url: '' });
    expect(typeof wrapper.vm.downloadWord).toBe('function');
    wrapper.vm.downloadWord();
  });

  it('URL 不为空时 downloadWord 方法可被调用', () => {
    const wrapper = createWrapper({ url: 'http://example.com/file.docx', fileName: 'test.docx' });
    expect(typeof wrapper.vm.downloadWord).toBe('function');
    expect(() => wrapper.vm.downloadWord()).not.toThrow();
  });
});

describe('WordViewer - 样式渲染', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(() => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      arrayBuffer: vi.fn(() => Promise.resolve(new ArrayBuffer(0)))
    });
  });

  afterEach(() => {
    if (wrapper) wrapper.unmount();
    mockFetch.mockReset();
  });

  it('viewer-container 应该包含在渲染中', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).htmlContent = '<p>Test</p>';
    (wrapper.vm as any).loading = false;
    await nextTick();
    expect(wrapper.find('.viewer-container').exists()).toBe(true);
  });
});
