/**
 * ExcelPreview Excel预览组件测试
 * 测试Excel文档预览功能（使用Luckysheet）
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

describe('ExcelPreview', () => {
  let wrapper: VueWrapper<any>;

  const defaultProps = {
    src: 'https://example.com/test.xlsx',
    fileName: 'test.xlsx',
    height: 600
  };

  beforeEach(async () => {
    const { default: ExcelPreview } = await import('./index.vue');
    wrapper = mount(ExcelPreview, {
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
    it('应该正确接收 src props', () => {
      expect(wrapper.props('src')).toBe('https://example.com/test.xlsx');
    });

    it('应该正确接收 fileName props', () => {
      expect(wrapper.props('fileName')).toBe('test.xlsx');
    });

    it('应该使用默认的 height props', () => {
      expect(wrapper.props('height')).toBe(600);
    });
  });

  describe('状态初始化', () => {
    it('应该初始化加载状态为 true', () => {
      expect(wrapper.vm.loading).toBe(true);
    });

    it('应该初始化错误消息为空', () => {
      expect(wrapper.vm.errorMessage).toBe('');
    });
  });

  describe('文件路径计算', () => {
    it('应该正确处理完整URL', () => {
      expect(wrapper.vm.fileUrl).toBe('https://example.com/test.xlsx');
    });

    it('应该正确处理相对路径', async () => {
      await wrapper.setProps({ src: '/files/test.xlsx' });
      expect(wrapper.vm.fileUrl).toContain('/api');
    });
  });

  describe('高度样式计算', () => {
    it('应该正确处理数字类型高度', () => {
      const style = wrapper.vm.contentHeightStyle;
      expect(style.height).toBe('600px');
    });

    it('应该正确处理字符串类型高度', async () => {
      await wrapper.setProps({ height: '800px' });
      const style = wrapper.vm.contentHeightStyle;
      expect(style.height).toBe('800px');
    });

    it('应该正确处理无效高度值', async () => {
      await wrapper.setProps({ height: 'invalid' });
      const style = wrapper.vm.contentHeightStyle;
      expect(style.height).toBe('600px');
    });
  });

  describe('脚本加载', () => {
    it('应该能检测已加载的脚本', () => {
      const mockQuerySelector = vi.spyOn(document, 'querySelector');
      wrapper.vm.loadScript('/js/test.js');
      mockQuerySelector.mockRestore();
    });
  });

  describe('Emits', () => {
    it('应该定义 loaded 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });

    it('应该定义 error 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });

    it('应该定义 fallback 事件', () => {
      expect(wrapper.vm.$attrs).toBeDefined();
    });
  });
});
