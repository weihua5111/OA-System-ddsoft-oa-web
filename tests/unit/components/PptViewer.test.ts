/**
 * PptViewer 组件单元测试
 * @description PPT演示文稿预览组件测试
 */
import { nextTick } from 'vue';
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import PptViewer from '@/components/DocViewer/PptViewer.vue';

vi.mock('pptxgenjs', () => ({}));

vi.mock('@iconify/vue', () => ({
  Icon: { name: 'Icon', props: ['icon'], template: '<span class="icon">{{ icon }}</span>' }
}));

describe('PptViewer 组件测试', () => {
  let wrapper: VueWrapper<any>;

  const createWrapper = (props = {}) => {
    return mount(PptViewer, {
      props: {
        url: '',
        data: undefined,
        fileName: 'test.pptx',
        showDownload: true,
        ...props
      },
      global: {
        stubs: {
          'n-button': {
            template: '<button class="n-button"><slot /></button>',
            props: ['size', 'quaternary', 'disabled']
          },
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
      expect(wrapper.find('.ppt-viewer').exists()).toBe(true);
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
      expect(wrapper.props('fileName')).toBe('test.pptx');
      expect(wrapper.props('showDownload')).toBe(true);
    });

    it('自定义 props', () => {
      wrapper = createWrapper({
        url: '/custom.pptx',
        fileName: 'custom.pptx',
        showDownload: false
      });
      expect(wrapper.props('url')).toBe('/custom.pptx');
      expect(wrapper.props('fileName')).toBe('custom.pptx');
      expect(wrapper.props('showDownload')).toBe(false);
    });
  });

  describe('事件触发', () => {
    it('load 事件', async () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.emit('load', 1);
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

    it('幻灯片数量边界', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.currentSlide = 1;
      vm.slideCount = 0;
      vm.prevSlide();
      expect(vm.currentSlide).toBe(1);
    });
  });

  describe('条件渲染', () => {
    it('空状态显示', () => {
      wrapper = createWrapper();
      expect(wrapper.find('.n-empty').exists()).toBe(true);
    });
  });

  describe('异步加载/请求', () => {
    it('loadPpt 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.loadPpt).toBe('function');
    });

    it('prevSlide 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.prevSlide).toBe('function');
    });

    it('nextSlide 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.nextSlide).toBe('function');
    });

    it('goToSlide 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.goToSlide).toBe('function');
    });

    it('downloadPpt 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.downloadPpt).toBe('function');
    });

    it('printDocument 方法存在', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      expect(typeof vm.printDocument).toBe('function');
    });
  });

  describe('用户交互', () => {
    it('上一页点击', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.currentSlide = 2;
      vm.slideCount = 10;
      vm.prevSlide();
      expect(vm.currentSlide).toBe(1);
    });

    it('下一页点击', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.currentSlide = 1;
      vm.slideCount = 10;
      vm.nextSlide();
      expect(vm.currentSlide).toBe(2);
    });

    it('跳转到指定页', () => {
      wrapper = createWrapper();
      const vm = wrapper.vm as any;
      vm.slideCount = 10;
      vm.goToSlide(5);
      expect(vm.currentSlide).toBe(5);
    });
  });
});
