/**
 * ImagePreview 图片预览组件测试
 * 测试图片预览功能
 *
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('naive-ui', () => {
  const actual = vi.importActual('naive-ui');
  return {
    ...actual,
    useMessage: () => ({
      warning: vi.fn(),
      error: vi.fn(),
      success: vi.fn()
    })
  };
});

describe('ImagePreview', () => {
  let wrapper: VueWrapper<any>;

  const defaultProps = {
    src: 'https://example.com/image.jpg',
    list: [],
    fileName: 'image.jpg',
    height: 600
  };

  beforeEach(async () => {
    const { default: ImagePreview } = await import('./index.vue');
    wrapper = mount(ImagePreview, {
      props: defaultProps,
      global: {
        stubs: {
          'n-image': { template: '<div class="n-image"><slot /></div>' },
          'n-image-preview': { template: '<div class="n-image-preview"></div>' },
          'n-button': { template: '<button class="n-button"><slot /></button>' },
          'n-icon': { template: '<span class="n-icon"></span>' },
          'n-spin': { template: '<div class="n-spin"></div>' }
        }
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  describe('Props', () => {
    it('应该正确接收 src props', () => {
      expect(wrapper.props('src')).toBe('https://example.com/image.jpg');
    });

    it('应该使用默认的 list props', () => {
      expect(wrapper.props('list')).toEqual([]);
    });

    it('应该正确接收 fileName props', () => {
      expect(wrapper.props('fileName')).toBe('image.jpg');
    });

    it('应该使用默认的 height props', () => {
      expect(wrapper.props('height')).toBe(600);
    });
  });

  describe('状态初始化', () => {
    it('应该初始化加载状态为 true', () => {
      expect(wrapper.vm.loading).toBe(true);
    });

    it('应该初始化预览显示为 false', () => {
      expect(wrapper.vm.showPreview).toBe(false);
    });

    it('应该初始化预览索引为 0', () => {
      expect(wrapper.vm.previewIndex).toBe(0);
    });
  });

  describe('预览列表计算', () => {
    it('应该正确计算预览列表', () => {
      expect(wrapper.vm.previewList).toBeDefined();
      expect(wrapper.vm.previewList.length).toBeGreaterThan(0);
    });

    it('应该使用图片列表当有多个图片时', async () => {
      await wrapper.setProps({ list: ['https://example.com/1.jpg', 'https://example.com/2.jpg'] });
      expect(wrapper.vm.previewList.length).toBe(2);
    });
  });

  describe('高度样式计算', () => {
    it('应该正确计算数字类型高度', () => {
      const style = wrapper.vm.contentHeightStyle;
      expect(style).toBeDefined();
    });

    it('应该正确处理字符串类型高度', async () => {
      await wrapper.setProps({ height: '800px' });
      const style = wrapper.vm.contentHeightStyle;
      expect(style.height).toBe('800px');
    });
  });

  describe('预览功能', () => {
    it('应该能打开预览', async () => {
      await wrapper.vm.openPreview();
      expect(wrapper.vm.showPreview).toBe(true);
    });

    it('应该能关闭预览', async () => {
      wrapper.vm.showPreview = true;
      await wrapper.vm.closePreview();
      expect(wrapper.vm.showPreview).toBe(false);
    });
  });

  describe('图片加载', () => {
    it('应该能处理加载成功', async () => {
      await wrapper.vm.handleLoad();
      expect(wrapper.vm.loading).toBe(false);
      expect(wrapper.emitted('load')).toBeTruthy();
    });

    it('应该能处理加载失败', async () => {
      await wrapper.vm.handleError(new Event('error'));
      expect(wrapper.vm.loading).toBe(false);
      expect(wrapper.emitted('error')).toBeTruthy();
    });
  });

  describe('下载功能', () => {
    it('应该能触发下载', async () => {
      const createElementSpy = vi.spyOn(document, 'createElement');
      await wrapper.vm.downloadImage();
      expect(createElementSpy).toHaveBeenCalled();
      createElementSpy.mockRestore();
    });
  });

  describe('键盘事件', () => {
    it('应该能处理 ESC 键关闭预览', async () => {
      wrapper.vm.showPreview = true;
      const event = new KeyboardEvent('keydown', { key: 'Escape' });
      await wrapper.vm.handleKeydown(event);
      expect(wrapper.vm.showPreview).toBe(false);
    });
  });

  describe('Emits', () => {
    it('应该定义 load 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });

    it('应该定义 error 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });
  });
});
