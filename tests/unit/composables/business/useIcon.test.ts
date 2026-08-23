/**
 * useSvgIcon Hook 测试
 * 测试 SVG 图标渲染功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock 依赖
vi.mock('@sa/hooks', () => ({
  useSvgIconRender: vi.fn(() => ({
    SvgIconVNode: 'mock-svg-icon'
  }))
}));

describe('useSvgIcon', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化', () => {
    it('应该创建 useSvgIcon hook', async () => {
      const { useSvgIcon } = await import('@/hooks/common/icon');
      const icon = useSvgIcon();

      expect(icon).toBeDefined();
      expect(icon.SvgIconVNode).toBeDefined();
    });

    it('应该返回 SvgIconVNode', async () => {
      const { useSvgIcon } = await import('@/hooks/common/icon');
      const { useSvgIconRender } = await import('@sa/hooks');

      const mockRender = useSvgIconRender();
      const icon = useSvgIcon();

      expect(icon.SvgIconVNode).toBe(mockRender.SvgIconVNode);
    });
  });
});
