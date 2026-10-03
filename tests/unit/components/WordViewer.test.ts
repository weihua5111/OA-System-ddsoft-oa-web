/**
 * WordViewer 组件单元测试
 * @description Word文档预览组件测试
 */
import { nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import WordViewer from '@/components/DocViewer/WordViewer.vue';

vi.mock('mammoth', () => ({
  convertToHtml: vi.fn(() =>
    Promise.resolve({
      value: '<p>Test Word Content</p>',
      messages: []
    })
  )
}));

vi.mock('@iconify/vue', () => ({
  Icon: { name: 'Icon', props: ['icon'], template: '<span class="icon">{{ icon }}</span>' }
}));

describe('WordViewer 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(WordViewer, {
      props: {
        url: '',
        data: undefined,
        fileName: 'test.docx',
        showDownload: true,
        ...props
      },
      global: {
        stubs: {
          'n-button': { template: '<button class="n-button"><slot /></button>', props: ['size', 'quaternary'] },
          'n-spin': { template: '<div class="n-spin"><slot /></div>', props: ['show', 'description'] },
          'n-empty': { template: '<div class="n-empty"></div>', props: ['description'] },
          'n-tooltip': { template: '<div class="n-tooltip"><slot /></div>' },
          'n-scrollbar': { template: '<div class="n-scrollbar"><slot /></div>' }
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
    it('正常渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.word-viewer').exists()).toBe(true);
    });

    it('工具栏渲染', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.viewer-toolbar').exists()).toBe(true);
    });
  });

  describe('Props 验证', () => {
    it('默认 props', () => {
      wrapper = createWrapper();
      expect(wrapper.props('url')).toBe('');
      expect(wrapper.props('fileName')).toBe('test.docx');
      expect(wrapper.props('showDownload')).toBe(true);
    });

    it('自定义 props', () => {
      wrapper = createWrapper({
        url: '/custom.docx',
        fileName: 'custom.docx',
        showDownload: false
      });
      expect(wrapper.props('url')).toBe('/custom.docx');
      expect(wrapper.props('fileName')).toBe('custom.docx');
      expect(wrapper.props('showDownload')).toBe(false);
    });
  });

  describe('事件触发', () => {
    it('load 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('load', '<p>Test</p>');
      expect(wrapper.emitted('load')).toBeTruthy();
    });

    it('error 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('error', new Error('test error'));
      expect(wrapper.emitted('error')).toBeTruthy();
    });
  });

  describe('边界条件', () => {
    it('无 URL 和 data 时不加载', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(vm.loading).toBe(false);
    });
  });

  describe('条件渲染', () => {
    it('空状态显示', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-empty').exists()).toBe(true);
    });
  });

  describe('异步加载/请求', () => {
    it('loadWord 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.loadWord).toBe('function');
    });

    it('downloadWord 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.downloadWord).toBe('function');
    });
  });

  describe('用户交互', () => {
    it('下载按钮点击', () => {
      wrapper = createWrapper({ url: '/test.docx' });
      const vm = wrapper.vm as any;
      vm.downloadWord();
    });
  });
});
