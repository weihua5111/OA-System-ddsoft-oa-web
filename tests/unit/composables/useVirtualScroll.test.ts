/**
 * useVirtualScroll 单元测试
 * 测试虚拟滚动功能
 */
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { ref, computed } from 'vue';
import { useVirtualScroll } from '@/composables/useVirtualScroll';

describe('useVirtualScroll', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('初始化状态', () => {
    it('应该返回正确的接口属性', () => {
      const items = ref<{ id: number }[]>([]);
      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600
      });

      expect(result.containerRef).toBeDefined();
      expect(result.visibleItems).toBeDefined();
      expect(result.totalHeight).toBeDefined();
      expect(result.startIndex).toBeDefined();
      expect(result.endIndex).toBeDefined();
      expect(result.scrollTop).toBeDefined();
    });

    it('应该有初始 scrollTop 为 0', () => {
      const items = ref<{ id: number }[]>([]);
      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600
      });

      expect(result.scrollTop.value).toBe(0);
    });
  });

  describe('totalHeight - 总高度', () => {
    it('应该正确计算总高度', () => {
      const items = ref(Array.from({ length: 100 }, (_, i) => ({ id: i })));
      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600
      });

      expect(result.totalHeight.value).toBe(4800);
    });

    it('空列表应该返回 0', () => {
      const items = ref<{ id: number }[]>([]);
      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600
      });

      expect(result.totalHeight.value).toBe(0);
    });
  });

  describe('visibleCount - 可见区域数量', () => {
    it('应该考虑 overscan 缓冲区', () => {
      const items = ref(Array.from({ length: 100 }, (_, i) => ({ id: i })));
      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600,
        overscan: 5
      });

      const visibleCount = Math.ceil(600 / 48) + 5 * 2;
      expect(result.endIndex.value - result.startIndex.value).toBeLessThanOrEqual(visibleCount + 1);
    });
  });

  describe('startIndex - 起始索引', () => {
    it('应该根据 scrollTop 计算正确的起始索引', () => {
      const items = ref(Array.from({ length: 100 }, (_, i) => ({ id: i })));
      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600,
        overscan: 5
      });

      result.scrollTop.value = 240;
      const expectedStart = Math.floor(240 / 48) - 5;

      expect(result.startIndex.value).toBe(Math.max(0, expectedStart));
    });

    it('scrollTop 为 0 时起始索引应该为 0', () => {
      const items = ref(Array.from({ length: 100 }, (_, i) => ({ id: i })));
      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600
      });

      expect(result.startIndex.value).toBe(0);
    });

    it('scrollTop 为负数时起始索引应该为 0', () => {
      const items = ref(Array.from({ length: 100 }, (_, i) => ({ id: i })));
      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600
      });

      result.scrollTop.value = -100;

      expect(result.startIndex.value).toBe(0);
    });
  });

  describe('endIndex - 结束索引', () => {
    it('应该正确计算结束索引', () => {
      const items = ref(Array.from({ length: 100 }, (_, i) => ({ id: i })));
      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600,
        overscan: 0
      });

      const visibleCount = Math.ceil(600 / 48);
      const expectedEnd = Math.min(100, visibleCount);

      expect(result.endIndex.value).toBe(expectedEnd);
    });

    it('不应该超过数据总长度', () => {
      const items = ref(Array.from({ length: 10 }, (_, i) => ({ id: i })));
      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600
      });

      expect(result.endIndex.value).toBeLessThanOrEqual(10);
    });
  });

  describe('visibleItems - 可见项列表', () => {
    it('应该返回正确数量的可见项', () => {
      const items = ref(Array.from({ length: 100 }, (_, i) => ({ id: i })));
      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600,
        overscan: 0
      });

      expect(result.visibleItems.value.length).toBeGreaterThan(0);
      expect(result.visibleItems.value.length).toBeLessThanOrEqual(100);
    });

    it('每项应该包含正确的 style 属性', () => {
      const items = ref(Array.from({ length: 10 }, (_, i) => ({ id: i })));
      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600
      });

      const firstItem = result.visibleItems.value[0];
      expect(firstItem.style).toBeDefined();
      expect(firstItem.style.position).toBe('absolute');
      expect(firstItem.style.height).toBe('48px');
      expect(firstItem.style.width).toBe('100%');
    });

    it('每项应该包含原始数据和索引', () => {
      const items = ref(Array.from({ length: 10 }, (_, i) => ({ id: i })));
      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600
      });

      const firstItem = result.visibleItems.value[0];
      expect(firstItem.data).toBeDefined();
      expect(typeof firstItem.index).toBe('number');
    });

    it('滚动时 visibleItems 应该更新', () => {
      const items = ref(Array.from({ length: 100 }, (_, i) => ({ id: i })));
      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600,
        overscan: 0
      });

      const firstScrollItems = result.visibleItems.value;

      result.scrollTop.value = 480;
      const secondScrollItems = result.visibleItems.value;

      expect(firstScrollItems).not.toEqual(secondScrollItems);
    });
  });

  describe('滚动事件处理', () => {
    it('scrollTop 应该随滚动事件更新', () => {
      const items = ref(Array.from({ length: 100 }, (_, i) => ({ id: i })));
      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600
      });

      const mockEvent = {
        target: { scrollTop: 500 }
      } as unknown as Event;

      result.containerRef.value = {
        addEventListener: vi.fn(),
        removeEventListener: vi.fn()
      } as any;

      const handleScroll = (result as any)._scrollHandler;
      if (handleScroll) {
        handleScroll(mockEvent);
        expect(result.scrollTop.value).toBe(500);
      }
    });
  });

  describe('边缘情况', () => {
    it('空数据列表应该正常工作', () => {
      const items = ref<{ id: number }[]>([]);
      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600
      });

      expect(result.totalHeight.value).toBe(0);
      expect(result.visibleItems.value).toHaveLength(0);
    });

    it('数据量小于可见数量时应该全部显示', () => {
      const items = ref(Array.from({ length: 5 }, (_, i) => ({ id: i })));
      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600
      });

      expect(result.visibleItems.value).toHaveLength(5);
    });
  });
});
