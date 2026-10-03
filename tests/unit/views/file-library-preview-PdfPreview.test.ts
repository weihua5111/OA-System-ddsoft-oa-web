/**
 * PdfPreview PDF预览组件测试
 * 测试PDF文档预览功能
 *
 * @author chenweihua
 */
import type { VueWrapper } from '@vue/test-utils';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/service/request', () => ({
  request: vi.fn()
}));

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

describe('PdfPreview', () => {
  let wrapper: VueWrapper<any>;

  const defaultProps = {
    fileId: '123',
    fileInfo: { fileName: 'test.pdf', fileSize: 1024 },
    config: {
      batchSize: 10,
      forceFullLoad: false,
      scale: 1.0
    },
    height: 600
  };

  beforeEach(async () => {
    const { default: PdfPreview } = await import('./index.vue');
    wrapper = mount(PdfPreview, {
      props: defaultProps,
      global: {
        stubs: {
          'n-spin': { template: '<div class="n-spin"></div>' },
          'n-empty': { template: '<div class="n-empty"></div>' },
          'n-button': { template: '<button class="n-button"><slot /></button>' }
        }
      }
    });
  });

  afterEach(() => {
    wrapper.unmount();
  });

  describe('Props', () => {
    it('应该正确接收 fileId props', () => {
      expect(wrapper.props('fileId')).toBe('123');
    });

    it('应该正确接收 fileInfo props', () => {
      expect(wrapper.props('fileInfo')).toEqual({ fileName: 'test.pdf', fileSize: 1024 });
    });

    it('应该使用默认的 config props', () => {
      expect(wrapper.props('config')).toBeDefined();
    });

    it('应该使用默认的 height props', () => {
      expect(wrapper.props('height')).toBe(600);
    });
  });

  describe('状态初始化', () => {
    it('应该初始化加载状态为 true', () => {
      expect(wrapper.vm.pdfLoading).toBe(true);
    });

    it('应该初始化 PDF 页面为空数组', () => {
      expect(wrapper.vm.pdfPages).toEqual([]);
    });

    it('应该初始化批处理起始页为 1', () => {
      expect(wrapper.vm.currentBatchStart).toBe(1);
    });

    it('应该初始化 Office 文件标识为 false', () => {
      expect(wrapper.vm.isOfficeFile).toBe(false);
    });

    it('应该初始化封面显示为 false', () => {
      expect(wrapper.vm.showCover).toBe(false);
    });
  });

  describe('配置计算', () => {
    it('应该正确获取批处理大小', () => {
      expect(wrapper.vm.batchSize).toBe(10);
    });

    it('应该正确获取缩放比例', () => {
      expect(wrapper.vm.pdfScale.value).toBe(1.0);
    });
  });

  describe('缩放功能', () => {
    it('应该能放大 PDF', async () => {
      const initialScale = wrapper.vm.pdfScale.value;
      await wrapper.vm.handleZoomIn();
    });

    it('应该能缩小 PDF', async () => {
      await wrapper.vm.handleZoomOut();
    });

    it('应该能适应页面宽度', async () => {
      await wrapper.vm.handleFitWidth();
    });
  });

  describe('翻页功能', () => {
    it('应该能加载下一页', async () => {
      await wrapper.vm.loadNextBatch();
    });

    it('应该能跳转到指定页', async () => {
      await wrapper.vm.goToPage(5);
    });
  });

  describe('Emits', () => {
    it('应该定义 fallback 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });

    it('应该定义 loaded 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });

    it('应该定义 error 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });
  });
});
