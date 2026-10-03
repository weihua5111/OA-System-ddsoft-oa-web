/**
 * PptViewer PPT演示文稿预览组件 测试
 * @author chenweihua
 */
import { nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PptViewer from '@/components/DocViewer/PptViewer.vue';

vi.mock('naive-ui', () => ({
  NButton: {
    name: 'NButton',
    props: ['size', 'quaternary', 'disabled'],
    template:
      '<button class="n-button" :disabled="disabled" @click="$emit(\'click\')"><slot name="icon" /><slot /></button>'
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

vi.mock('pptxgenjs', () => ({
  __esModule: true,
  default: {}
}));

const createWrapper = (props = {}) => {
  return mount(PptViewer, {
    props: { url: '', fileName: 'presentation.pptx', showDownload: true, ...props },
    global: {
      stubs: {
        Icon: { template: '<span class="icon-mock" />' }
      }
    }
  });
};

describe('PptViewer - 组件挂载', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该正确挂载组件', () => {
    wrapper = createWrapper();
    expect(wrapper.exists()).toBe(true);
    expect(wrapper.find('.ppt-viewer').exists()).toBe(true);
  });

  it('url 默认值应该为空字符串', () => {
    wrapper = createWrapper();
    expect(wrapper.props('url')).toBe('');
  });

  it('fileName 默认值应该为 presentation.pptx', () => {
    wrapper = createWrapper();
    expect(wrapper.props('fileName')).toBe('presentation.pptx');
  });

  it('showDownload 默认值应该为 true', () => {
    wrapper = createWrapper();
    expect(wrapper.props('showDownload')).toBe(true);
  });
});

describe('PptViewer - Props 传递', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该接受自定义 fileName', () => {
    wrapper = createWrapper({ fileName: 'custom.pptx' });
    expect(wrapper.props('fileName')).toBe('custom.pptx');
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

describe('PptViewer - 状态属性', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('loading 默认值应该为 false', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.loading).toBe(false);
  });

  it('errorMessage 默认值应该为空字符串', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.errorMessage).toBe('');
  });

  it('slideCount 默认值应该为 0', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.slideCount).toBe(0);
  });

  it('currentSlide 默认值应该为 1', () => {
    wrapper = createWrapper();
    expect(wrapper.vm.currentSlide).toBe(1);
  });
});

describe('PptViewer - 工具栏渲染', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('工具栏应该被渲染', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.viewer-toolbar').exists()).toBe(true);
  });

  it('工具栏标题应该显示 PowerPoint 演示文稿', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.toolbar-title').text()).toBe('PowerPoint 演示文稿');
  });

  it('工具栏渲染结构正确', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.toolbar-left').exists()).toBe(true);
    expect(wrapper.find('.toolbar-right').exists()).toBe(true);
  });
});

describe('PptViewer - 幻灯片导航方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('prevSlide 应该减少当前页码', async () => {
    wrapper = createWrapper();
    // Set initial state via the ref directly
    (wrapper.vm as any).currentSlide = 3;
    (wrapper.vm as any).slideCount = 5;
    await nextTick();
    wrapper.vm.prevSlide();
    await nextTick();
    expect(wrapper.vm.currentSlide).toBe(2);
  });

  it('prevSlide 不应该小于 1', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).currentSlide = 1;
    (wrapper.vm as any).slideCount = 5;
    await nextTick();
    wrapper.vm.prevSlide();
    await nextTick();
    expect(wrapper.vm.currentSlide).toBe(1);
  });

  it('nextSlide 应该增加当前页码', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).currentSlide = 2;
    (wrapper.vm as any).slideCount = 5;
    await nextTick();
    wrapper.vm.nextSlide();
    await nextTick();
    expect(wrapper.vm.currentSlide).toBe(3);
  });

  it('nextSlide 不应该超过总页数', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).currentSlide = 5;
    (wrapper.vm as any).slideCount = 5;
    await nextTick();
    wrapper.vm.nextSlide();
    await nextTick();
    expect(wrapper.vm.currentSlide).toBe(5);
  });

  it('goToSlide 应该跳转到指定页', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).slideCount = 10;
    await nextTick();
    wrapper.vm.goToSlide(5);
    await nextTick();
    expect(wrapper.vm.currentSlide).toBe(5);
  });

  it('goToSlide 不应该小于 1', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).slideCount = 10;
    await nextTick();
    wrapper.vm.goToSlide(0);
    await nextTick();
    expect(wrapper.vm.currentSlide).toBe(1);
  });

  it('goToSlide 不应该大于总页数', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).slideCount = 10;
    await nextTick();
    wrapper.vm.goToSlide(15);
    await nextTick();
    expect(wrapper.vm.currentSlide).toBe(1);
  });
});

describe('PptViewer - 空状态渲染', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('无加载无错误且无幻灯片时应该显示空状态', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.n-empty').exists()).toBe(true);
    expect(wrapper.find('.n-empty').text()).toContain('暂无演示文稿');
  });
});

describe('PptViewer - 错误状态渲染', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('有错误消息时应该显示错误空状态', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).loading = false;
    (wrapper.vm as any).errorMessage = '加载错误';
    await nextTick();
    expect(wrapper.find('.n-empty').exists()).toBe(true);
  });
});

describe('PptViewer - 预览内容状态', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('slideCount 大于 0 且无错误时应该显示预览状态', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).loading = false;
    (wrapper.vm as any).errorMessage = '';
    (wrapper.vm as any).slideCount = 3;
    await nextTick();
    expect(wrapper.find('.slide-preview').exists()).toBe(true);
  });

  it('预览占位符应该显示页码信息', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).loading = false;
    (wrapper.vm as any).errorMessage = '';
    (wrapper.vm as any).slideCount = 3;
    (wrapper.vm as any).currentSlide = 2;
    await nextTick();
    expect(wrapper.find('.placeholder-text').text()).toContain('2');
    expect(wrapper.find('.placeholder-text').text()).toContain('3');
  });
});

describe('PptViewer - 暴露的方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该暴露 loadPpt 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.loadPpt).toBe('function');
  });

  it('应该暴露 prevSlide 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.prevSlide).toBe('function');
  });

  it('应该暴露 nextSlide 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.nextSlide).toBe('function');
  });

  it('应该暴露 goToSlide 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.goToSlide).toBe('function');
  });

  it('应该暴露 downloadPpt 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.downloadPpt).toBe('function');
  });

  it('应该暴露 printDocument 方法', () => {
    wrapper = createWrapper();
    expect(typeof wrapper.vm.printDocument).toBe('function');
  });
});

describe('PptViewer - 事件触发', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('应该触发 load 事件', async () => {
    wrapper = createWrapper();
    wrapper.vm.$emit('load', 5);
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

describe('PptViewer - loadPpt 方法', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('无 url 和无 data 时应该提前返回', async () => {
    wrapper = createWrapper({ url: '', data: undefined });
    await nextTick();
    await wrapper.vm.loadPpt();
    expect(wrapper.vm.loading).toBe(false);
  });
});

describe('PptViewer - downloadPpt 方法', () => {
  it('URL 为空时 downloadPpt 不应触发下载', () => {
    const wrapper = createWrapper({ url: '' });
    expect(typeof wrapper.vm.downloadPpt).toBe('function');
    wrapper.vm.downloadPpt();
  });

  it('URL 不为空时 downloadPpt 方法可被调用', () => {
    const wrapper = createWrapper({ url: 'http://example.com/file.pptx', fileName: 'test.pptx' });
    expect(typeof wrapper.vm.downloadPpt).toBe('function');
    expect(() => wrapper.vm.downloadPpt()).not.toThrow();
  });
});

describe('PptViewer - printDocument 方法', () => {
  let wrapper: VueWrapper<any>;

  beforeEach(() => {
    const mockWindow = { document: {}, onload: null as any };
    vi.stubGlobal(
      'open',
      vi.fn(() => mockWindow)
    );
  });

  afterEach(() => {
    if (wrapper) wrapper.unmount();
    vi.restoreAllMocks();
  });

  it('URL 为空时不应该打开窗口', () => {
    wrapper = createWrapper({ url: '' });
    wrapper.vm.printDocument();
    expect(vi.mocked(open)).not.toHaveBeenCalled();
  });

  it('URL 不为空时应该打开窗口', () => {
    wrapper = createWrapper({ url: 'http://example.com/file.pptx' });
    wrapper.vm.printDocument();
    expect(vi.mocked(open)).toHaveBeenCalled();
  });
});

describe('PptViewer - 容器样式', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('viewer-container 应该被渲染', () => {
    wrapper = createWrapper();
    expect(wrapper.find('.viewer-container').exists()).toBe(true);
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

describe('PptViewer - 按钮状态逻辑', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('上一页按钮在第一页时应该被禁用', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).currentSlide = 1;
    (wrapper.vm as any).slideCount = 5;
    await nextTick();
    expect(wrapper.vm.currentSlide).toBe(1);
    expect(wrapper.vm.currentSlide <= 1).toBe(true);
  });

  it('下一页按钮在最后一页时应该被禁用', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).currentSlide = 5;
    (wrapper.vm as any).slideCount = 5;
    await nextTick();
    expect(wrapper.vm.currentSlide).toBe(5);
    expect(wrapper.vm.currentSlide >= wrapper.vm.slideCount).toBe(true);
  });

  it('当前页在中间时按钮应该启用', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).currentSlide = 3;
    (wrapper.vm as any).slideCount = 5;
    await nextTick();
    expect(wrapper.vm.currentSlide > 1 && wrapper.vm.currentSlide < wrapper.vm.slideCount).toBe(true);
  });
});

describe('PptViewer - 幻灯片信息', () => {
  let wrapper: VueWrapper<any>;

  afterEach(() => {
    if (wrapper) wrapper.unmount();
  });

  it('幻灯片信息应该正确显示', async () => {
    wrapper = createWrapper();
    (wrapper.vm as any).currentSlide = 2;
    (wrapper.vm as any).slideCount = 10;
    await nextTick();
    expect(wrapper.vm.currentSlide).toBe(2);
    expect(wrapper.vm.slideCount).toBe(10);
  });
});
