/**
 * useSvgIcon Hook 测试
 * 测试 SVG 图标渲染功能
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock @sa/hooks
vi.mock('@sa/hooks', () => ({
  useSvgIconRender: vi.fn(() => ({
    SvgIconVNode: vi.fn()
  }))
}));

// Mock SvgIcon component
vi.mock('@/components/custom/svg-icon.vue', () => ({
  default: {
    name: 'SvgIcon',
    render: vi.fn()
  }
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
      const svgIcon = useSvgIcon();

      expect(svgIcon).toBeDefined();
      expect(svgIcon.SvgIconVNode).toBeDefined();
    });

    it('应该使用 useSvgIconRender', async () => {
      const { useSvgIconRender } = await import('@sa/hooks');

      await import('@/hooks/common/icon');

      expect(useSvgIconRender).toHaveBeenCalled();
    });

    it('应该使用 SvgIcon 组件', async () => {
      const { useSvgIconRender } = await import('@sa/hooks');

      await import('@/hooks/common/icon');

      expect(useSvgIconRender).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'SvgIcon'
        })
      );
    });
  });

  describe('SvgIconVNode', () => {
    it('应该返回 SvgIconVNode 函数', async () => {
      const { useSvgIconRender } = await import('@sa/hooks');
      const mockRenderFn = vi.fn();
      vi.mocked(useSvgIconRender).mockReturnValue({
        SvgIconVNode: mockRenderFn
      } as any);

      const { useSvgIcon } = await import('@/hooks/common/icon');
      const svgIcon = useSvgIcon();

      expect(typeof svgIcon.SvgIconVNode).toBe('function');
    });

    it('应该返回 render 函数的结果', async () => {
      const { useSvgIconRender } = await import('@sa/hooks');
      const mockResult = { type: 'svg', props: {} };
      const mockRenderFn = vi.fn(() => mockResult);
      vi.mocked(useSvgIconRender).mockReturnValue({
        SvgIconVNode: mockRenderFn
      } as any);

      const { useSvgIcon } = await import('@/hooks/common/icon');
      const svgIcon = useSvgIcon();

      const result = svgIcon.SvgIconVNode({ name: 'test-icon' });

      expect(mockRenderFn).toHaveBeenCalledWith({ name: 'test-icon' });
      expect(result).toBe(mockResult);
    });
  });

  describe('组件参数传递', () => {
    it('应该传递图标名称', async () => {
      const { useSvgIconRender } = await import('@sa/hooks');
      const mockRenderFn = vi.fn();
      vi.mocked(useSvgIconRender).mockReturnValue({
        SvgIconVNode: mockRenderFn
      } as any);

      const { useSvgIcon } = await import('@/hooks/common/icon');
      const svgIcon = useSvgIcon();

      svgIcon.SvgIconVNode({ name: 'user', prefix: 'icon' });

      expect(mockRenderFn).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'user',
          prefix: 'icon'
        })
      );
    });

    it('应该支持自定义样式', async () => {
      const { useSvgIconRender } = await import('@sa/hooks');
      const mockRenderFn = vi.fn();
      vi.mocked(useSvgIconRender).mockReturnValue({
        SvgIconVNode: mockRenderFn
      } as any);

      const { useSvgIcon } = await import('@/hooks/common/icon');
      const svgIcon = useSvgIcon();

      svgIcon.SvgIconVNode({ name: 'user', style: { color: 'red' } });

      expect(mockRenderFn).toHaveBeenCalledWith(
        expect.objectContaining({
          style: { color: 'red' }
        })
      );
    });

    it('应该支持自定义类名', async () => {
      const { useSvgIconRender } = await import('@sa/hooks');
      const mockRenderFn = vi.fn();
      vi.mocked(useSvgIconRender).mockReturnValue({
        SvgIconVNode: mockRenderFn
      } as any);

      const { useSvgIcon } = await import('@/hooks/common/icon');
      const svgIcon = useSvgIcon();

      svgIcon.SvgIconVNode({ name: 'user', class: 'custom-icon' });

      expect(mockRenderFn).toHaveBeenCalledWith(
        expect.objectContaining({
          class: 'custom-icon'
        })
      );
    });
  });

  describe('多次调用', () => {
    it('应该正常工作', async () => {
      const { useSvgIconRender } = await import('@sa/hooks');
      const mockRenderFn = vi.fn();
      vi.mocked(useSvgIconRender).mockReturnValue({
        SvgIconVNode: mockRenderFn
      } as any);

      const { useSvgIcon } = await import('@/hooks/common/icon');
      const svgIcon = useSvgIcon();

      svgIcon.SvgIconVNode({ name: 'icon1' });
      svgIcon.SvgIconVNode({ name: 'icon2' });
      svgIcon.SvgIconVNode({ name: 'icon3' });

      expect(mockRenderFn).toHaveBeenCalledTimes(3);
    });
  });
});
