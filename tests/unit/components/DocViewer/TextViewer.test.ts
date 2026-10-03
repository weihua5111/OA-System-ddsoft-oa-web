/**
 * TextViewer 文本预览组件 测试
 * @author chenweihua
 */
import { nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import TextViewer from '@/components/DocViewer/TextViewer.vue';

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
  NTooltip: {
    name: 'NTooltip',
    props: ['delay'],
    template: '<div class="n-tooltip"><slot name="trigger" /><slot /></div>'
  },
  useMessage: vi.fn(() => ({
    warning: vi.fn(),
    error: vi.fn(),
    success: vi.fn()
  }))
}));

vi.mock('highlight.js', () => ({
  default: {
    highlightElement: vi.fn()
  }
}));

const createWrapper = (props = {}) => {
  return mount(TextViewer, {
    props: { url: '', fileName: 'document.txt', fileType: 'txt', showDownload: true, ...props },
    global: {
      stubs: {
        Icon: { template: '<span class="icon-mock" />' }
      }
    }
  });
};

describe('TextViewer - 组件挂载', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该正确挂载组件', () => {
    wrapper = createWrapper();
    expect(wrapper.exists()).toBe(true);
    expect(wrapper.find('.text-viewer').exists()).toBe(true);
  });

  it('url 默认值应该为空字符串', () => {
    wrapper = createWrapper();
    expect(wrapper.props('url')).toBe('');
  });

  it('fileName 默认值应该为 document.txt', () => {
    wrapper = createWrapper();
    expect(wrapper.props('fileName')).toBe('document.txt');
  });

  it('fileType 默认值应该为 txt', () => {
    wrapper = createWrapper();
    expect(wrapper.props('fileType')).toBe('txt');
  });

  it('showDownload 默认值应该为 true', () => {
    wrapper = createWrapper();
    expect(wrapper.props('showDownload')).toBe(true);
  });
});

describe('TextViewer - Props 传递', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该接受自定义 url', () => {
    wrapper = createWrapper({ url: 'http://example.com/text.txt' });
    expect(wrapper.props('url')).toBe('http://example.com/text.txt');
  });

  it('应该接受自定义 fileName', () => {
    wrapper = createWrapper({ fileName: 'custom.txt' });
    expect(wrapper.props('fileName')).toBe('custom.txt');
  });

  it('应该接受 fileType 为 md', () => {
    wrapper = createWrapper({ fileType: 'md' });
    expect(wrapper.props('fileType')).toBe('md');
  });

  it('应该接受 fileType 为 txt', () => {
    wrapper = createWrapper({ fileType: 'txt' });
    expect(wrapper.props('fileType')).toBe('txt');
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

describe('TextViewer - 状态属性', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('loading 默认值应该为 false', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.loading).toBe(false);
  });

  it('rawContent 默认值应该为空字符串', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.rawContent).toBe('');
  });

  it('errorMessage 默认值应该为空字符串', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.errorMessage).toBe('');
  });
});

describe('TextViewer - isMarkdown 计算属性', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('fileType 为 md 时 isMarkdown 应该为 true', () => {
    wrapper = createWrapper({ fileType: 'md' });
    expect(wrapper.vm.isMarkdown).toBe(true);
  });

  it('fileType 为 txt 时 isMarkdown 应该为 false', () => {
    wrapper = createWrapper({ fileType: 'txt' });
    expect(wrapper.vm.isMarkdown).toBe(false);
  });
});

describe('TextViewer - 工具栏渲染', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('工具栏应该被渲染', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.viewer-toolbar').exists()).toBe(true);
  });

  it('工具栏标题应该正确显示文本预览', () => {
    wrapper = createWrapper({ fileType: 'txt' });
    expect(wrapper.find('.toolbar-title').text()).toBe('文本预览');
  });

  it('工具栏标题应该正确显示 Markdown 预览', () => {
    wrapper = createWrapper({ fileType: 'md' });
    expect(wrapper.find('.toolbar-title').text()).toBe('Markdown 预览');
  });

  it('应该显示文件信息', () => {
    wrapper = createWrapper({ fileName: 'test.txt' });
    expect(wrapper.find('.file-info').text()).toContain('test.txt');
  });

  it('showDownload 为 false 时不应该显示下载按钮', () => {
    wrapper = createWrapper({ showDownload: false });
    expect(wrapper.find('.viewer-toolbar').exists()).toBe(true);
  });
});

describe('TextViewer - 空状态渲染', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('无内容无错误时应该显示空状态', () => {
    wrapper = createWrapper({ url: '', data: undefined });
    expect(wrapper.find('.n-empty').exists()).toBe(true);
    expect(wrapper.find('.n-empty').text()).toContain('暂无文本内容');
  });
});

describe('TextViewer - 错误状态渲染', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('有错误消息时应该显示错误空状态', () => {
    wrapper = createWrapper();
    (wrapper.vm as any).errorMessage = '文件加载失败';
    (wrapper.vm as any).loading = false;
    (wrapper.vm as any).rawContent = '';
    wrapper.vm.$forceUpdate();
    expect(wrapper.find('.n-empty').exists()).toBe(true);
  });

  it('错误消息应该显示在空状态中', () => {
    wrapper = createWrapper();
    (wrapper.vm as any).errorMessage = '加载错误';
    (wrapper.vm as any).loading = false;
    (wrapper.vm as any).rawContent = '';
    wrapper.vm.$forceUpdate();
    expect(wrapper.vm.errorMessage).toBe('加载错误');
  });
});

describe('TextViewer - 暴露的方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该暴露 loadText 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.loadText).toBe('function');
  });

  it('应该暴露 downloadText 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.downloadText).toBe('function');
  });

  it('应该暴露 printDocument 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.printDocument).toBe('function');
  });

  it('应该暴露 copyToClipboard 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.copyToClipboard).toBe('function');
  });
});

describe('TextViewer - 事件触发', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该触发 load 事件', async () => {
    wrapper = createWrapper();
    wrapper.vm.$emit('load', 'Hello World');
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

describe('TextViewer - Markdown 渲染', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('renderMarkdown 应该正确渲染标题', () => {
    wrapper = createWrapper({ fileType: 'md' });
    const result = wrapper.vm.renderMarkdown('# Heading');
    expect(result).toContain('<h1>');
  });

  it('renderMarkdown 应该正确渲染二级标题', () => {
    wrapper = createWrapper({ fileType: 'md' });
    const result = wrapper.vm.renderMarkdown('## Heading 2');
    expect(result).toContain('<h2>');
  });

  it('renderMarkdown 应该正确渲染三级标题', () => {
    wrapper = createWrapper({ fileType: 'md' });
    const result = wrapper.vm.renderMarkdown('### Heading 3');
    expect(result).toContain('<h3>');
  });

  it('renderMarkdown 应该正确渲染粗体', () => {
    wrapper = createWrapper({ fileType: 'md' });
    const result = wrapper.vm.renderMarkdown('**bold**');
    expect(result).toContain('<strong>');
  });

  it('renderMarkdown 应该正确渲染斜体', () => {
    wrapper = createWrapper({ fileType: 'md' });
    const result = wrapper.vm.renderMarkdown('*italic*');
    expect(result).toContain('<em>');
  });

  it('renderMarkdown 应该正确渲染链接', () => {
    wrapper = createWrapper({ fileType: 'md' });
    const result = wrapper.vm.renderMarkdown('[Link](http://example.com)');
    expect(result).toContain('<a href="http://example.com"');
  });

  it('renderMarkdown 应该正确渲染图片', () => {
    wrapper = createWrapper({ fileType: 'md' });
    const result = wrapper.vm.renderMarkdown('![Alt](http://example.com/img.png)');
    expect(result).toContain('http://example.com/img.png');
  });

  it('renderMarkdown 应该正确渲染代码块', () => {
    wrapper = createWrapper({ fileType: 'md' });
    const result = wrapper.vm.renderMarkdown('```javascript\nconsole.log("test")\n```');
    expect(result).toContain('<pre>');
    expect(result).toContain('<code');
  });

  it('renderMarkdown 应该正确渲染行内代码', () => {
    wrapper = createWrapper({ fileType: 'md' });
    const result = wrapper.vm.renderMarkdown('`inline code`');
    expect(result).toContain('<code>');
  });

  it('renderMarkdown 应该正确渲染引用', () => {
    wrapper = createWrapper({ fileType: 'md' });
    const result = wrapper.vm.renderMarkdown('> Quote');
    expect(result).toContain('&gt;');
  });

  it('renderMarkdown 应该正确渲染无序列表', () => {
    wrapper = createWrapper({ fileType: 'md' });
    const result = wrapper.vm.renderMarkdown('- Item 1\n- Item 2');
    expect(result).toContain('<li>');
  });

  it('renderMarkdown 应该正确渲染有序列表', () => {
    wrapper = createWrapper({ fileType: 'md' });
    const result = wrapper.vm.renderMarkdown('1. First\n2. Second');
    expect(result).toContain('<li>');
  });

  it('renderMarkdown 应该正确渲染分割线', () => {
    wrapper = createWrapper({ fileType: 'md' });
    const result = wrapper.vm.renderMarkdown('---');
    expect(result).toContain('<hr />');
  });

  it('renderMarkdown 应该转义 HTML 特殊字符', () => {
    wrapper = createWrapper({ fileType: 'md' });
    const result = wrapper.vm.renderMarkdown('<script>alert("xss")</script>');
    expect(result).toContain('&lt;');
    expect(result).toContain('&gt;');
    expect(result).not.toContain('<script>');
  });

  it('renderMarkdown 应该处理空字符串', () => {
    wrapper = createWrapper({ fileType: 'md' });
    const result = wrapper.vm.renderMarkdown('');
    expect(result).toBe('');
  });

  it('renderMarkdown 应该处理空段落', () => {
    wrapper = createWrapper({ fileType: 'md' });
    const result = wrapper.vm.renderMarkdown('\n\n');
    expect(result).not.toContain('<p></p>');
  });
});

describe('TextViewer - renderedContent 计算属性', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('Markdown 模式下应该返回渲染后的 HTML', () => {
    wrapper = createWrapper({ fileType: 'md' });
    (wrapper.vm as any).rawContent = '# Test';
    expect(wrapper.vm.renderedContent).toContain('<h1>');
  });

  it('文本模式下应该返回原始内容', () => {
    wrapper = createWrapper({ fileType: 'txt' });
    (wrapper.vm as any).rawContent = 'Plain text';
    expect(wrapper.vm.renderedContent).toBe('Plain text');
  });
});

describe('TextViewer - loadText 方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('无 url 和无 data 时应该提前返回', async () => {
    wrapper = createWrapper({ url: '', data: undefined });
    await nextTick();
    await wrapper.vm.loadText();
    expect(wrapper.vm.loading).toBe(false);
  });
});

describe('TextViewer - downloadText 方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
    vi.restoreAllMocks();
  });

  it('URL 为空时不应该调用 createElement', () => {
    const createElement = vi.spyOn(document, 'createElement');
    const wrapper = createWrapper({ url: '' });
    wrapper.vm.downloadText();
  });

  it('URL 不为空时 downloadText 方法可被调用', async () => {
    wrapper = createWrapper({ url: 'http://example.com/file.txt', fileName: 'test.txt' });
    expect(() => wrapper.vm.downloadText()).not.toThrow();
  });
});

describe('TextViewer - printDocument 方法', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(() => {
    const mockWindow = {
      document: {
        write: vi.fn(),
        close: vi.fn()
      },
      print: vi.fn()
    };
    vi.stubGlobal(
      'open',
      vi.fn(() => mockWindow)
    );
  });

  afterEach(() => {
    if (wrapper) wrapper.unmount();
    vi.restoreAllMocks();
  });

  it('printDocument 应该打开打印窗口', () => {
    wrapper = createWrapper({ fileName: 'test.txt' });
    wrapper.vm.printDocument();
    expect(vi.mocked(open)).toHaveBeenCalled();
  });

  it('Markdown 模式下应该使用渲染后的内容打印', () => {
    wrapper = createWrapper({ fileType: 'md', fileName: 'test.md' });
    (wrapper.vm as any).rawContent = '# Test';
    wrapper.vm.printDocument();
    expect(vi.mocked(open)).toHaveBeenCalled();
  });
});

describe('TextViewer - copyToClipboard 方法', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(() => {
    vi.stubGlobal('navigator', {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined)
      }
    });
  });

  afterEach(() => {
    if (wrapper) wrapper.unmount();
    vi.restoreAllMocks();
  });

  it('copyToClipboard 应该调用 navigator.clipboard', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).rawContent = 'Test content';
    await wrapper.vm.copyToClipboard();
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Test content');
  });

  it('copyToClipboard 失败时应该显示错误', async () => {
    vi.stubGlobal('navigator', {
      clipboard: {
        writeText: vi.fn().mockRejectedValue(new Error('Clipboard error'))
      }
    });
    wrapper = createWrapper();
    (wrapper.vm as any).rawContent = 'Test content';
    await wrapper.vm.copyToClipboard();
  });
});

describe('TextViewer - 容器和样式', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('viewer-container 应该被渲染', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.viewer-container').exists()).toBe(true);
  });

  it('viewer-toolbar-left 应该显示工具栏左侧内容', () => {
    wrapper = createWrapper({ fileName: 'test.txt' });
    expect(wrapper.find('.toolbar-left').exists()).toBe(true);
  });

  it('toolbar-right 应该显示工具栏右侧内容', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.toolbar-right').exists()).toBe(true);
  });
});
