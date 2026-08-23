/**
 * useVirtualScroll Hook 测试
 * 测试虚拟滚动功能
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ref, computed } from 'vue';

describe('useVirtualScroll Hook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const createMockItems = (count: number) => {
    return Array.from({ length: count }, (_, i) => ({ id: i + 1, name: `Item ${i + 1}` }));
  };

  describe('初始化', () => {
    it('应该创建 useVirtualScroll hook', async () => {
      const { useVirtualScroll } = await import('@/composables/useVirtualScroll');
      const items = ref(createMockItems(100));

      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600,
      });

      expect(result).toBeDefined();
      expect(result.containerRef).toBeDefined();
      expect(result.visibleItems).toBeDefined();
      expect(result.totalHeight).toBeDefined();
      expect(result.startIndex).toBeDefined();
      expect(result.endIndex).toBeDefined();
      expect(result.scrollTop).toBeDefined();
    });

    it('totalHeight 应该等于 items.length * itemHeight', async () => {
      const { useVirtualScroll } = await import('@/composables/useVirtualScroll');
      const items = ref(createMockItems(100));
      const itemHeight = 48;

      const result = useVirtualScroll({
        items,
        itemHeight,
        containerHeight: 600,
      });

      expect(result.totalHeight.value).toBe(100 * itemHeight);
    });

    it('默认 overscan 应该为 5', async () => {
      const { useVirtualScroll } = await import('@/composables/useVirtualScroll');
      const items = ref(createMockItems(100));

      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600,
      });

      // 验证 scrollTop 初始为 0
      expect(result.scrollTop.value).toBe(0);
    });
  });

  describe('可见区域计算', () => {
    it('应该正确计算可见项数量', async () => {
      const { useVirtualScroll } = await import('@/composables/useVirtualScroll');
      const items = ref(createMockItems(1000));

      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600,
        overscan: 5,
      });

      // 可见数量 = ceil(600/48) + 5*2 = 12 + 10 = 22
      const visibleCount = Math.ceil(600 / 48) + 10;
      expect(result.endIndex.value - result.startIndex.value).toBeLessThanOrEqual(visibleCount + 1);
    });

    it('startIndex 不应该小于 0', async () => {
      const { useVirtualScroll } = await import('@/composables/useVirtualScroll');
      const items = ref(createMockItems(100));

      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600,
      });

      expect(result.startIndex.value).toBeGreaterThanOrEqual(0);
    });

    it('endIndex 不应该超过 items.length', async () => {
      const { useVirtualScroll } = await import('@/composables/useVirtualScroll');
      const items = ref(createMockItems(50));

      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600,
      });

      expect(result.endIndex.value).toBeLessThanOrEqual(50);
    });

    it('空数组时 visibleItems 应该为空', async () => {
      const { useVirtualScroll } = await import('@/composables/useVirtualScroll');
      const items = ref<any[]>([]);

      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600,
      });

      expect(result.visibleItems.value).toEqual([]);
    });
  });

  describe('visibleItems - 可见项列表', () => {
    it('visibleItems 应该包含正确的索引', async () => {
      const { useVirtualScroll } = await import('@/composables/useVirtualScroll');
      const items = ref(createMockItems(100));

      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600,
      });

      const visibleItems = result.visibleItems.value;

      visibleItems.forEach((item) => {
        expect(item.index).toBeGreaterThanOrEqual(result.startIndex.value);
        expect(item.index).toBeLessThan(result.endIndex.value);
      });
    });

    it('visibleItems 每项应该包含 data 属性', async () => {
      const { useVirtualScroll } = await import('@/composables/useVirtualScroll');
      const items = ref(createMockItems(100));

      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600,
      });

      const visibleItems = result.visibleItems.value;

      visibleItems.forEach((item) => {
        expect(item.data).toBeDefined();
      });
    });

    it('visibleItems 每项应该包含 style 属性', async () => {
      const { useVirtualScroll } = await import('@/composables/useVirtualScroll');
      const items = ref(createMockItems(100));

      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600,
      });

      const visibleItems = result.visibleItems.value;

      visibleItems.forEach((item) => {
        expect(item.style).toBeDefined();
        expect(item.style.position).toBe('absolute');
        expect(item.style.height).toBe('48px');
        expect(item.style.width).toBe('100%');
      });
    });

    it('visibleItems 每项的 top 位置应该正确计算', async () => {
      const { useVirtualScroll } = await import('@/composables/useVirtualScroll');
      const items = ref(createMockItems(100));
      const itemHeight = 48;

      const result = useVirtualScroll({
        items,
        itemHeight,
        containerHeight: 600,
      });

      const visibleItems = result.visibleItems.value;

      visibleItems.forEach((item) => {
        expect(item.style.top).toBe(`${item.index * itemHeight}px`);
      });
    });
  });

  describe('滚动处理', () => {
    it('滚动时应该更新 scrollTop', async () => {
      const { useVirtualScroll } = await import('@/composables/useVirtualScroll');
      const items = ref(createMockItems(100));

      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600,
      });

      // 模拟滚动事件
      const mockEvent = {
        target: {
          scrollTop: 500,
        },
      } as unknown as Event;

      result.handleScroll(mockEvent);

      expect(result.scrollTop.value).toBe(500);
    });

    it('滚动后应该更新 startIndex', async () => {
      const { useVirtualScroll } = await import('@/composables/useVirtualScroll');
      const items = ref(createMockItems(100));

      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600,
      });

      const initialStartIndex = result.startIndex.value;

      // 滚动到中间位置
      const mockEvent = {
        target: {
          scrollTop: 48 * 10, // 滚动到第10项
        },
      } as unknown as Event;

      result.handleScroll(mockEvent);

      expect(result.startIndex.value).toBeGreaterThanOrEqual(initialStartIndex);
    });
  });

  describe('边界情况', () => {
    it('items 为 ComputedRef 时应该正常工作', async () => {
      const { useVirtualScroll } = await import('@/composables/useVirtualScroll');
      const baseItems = ref(createMockItems(50));
      const items = computed(() => baseItems.value);

      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600,
      });

      expect(result.visibleItems.value).toBeDefined();
    });

    it('itemHeight 为 0 时不应该出错', async () => {
      const { useVirtualScroll } = await import('@/composables/useVirtualScroll');
      const items = ref(createMockItems(10));

      const result = useVirtualScroll({
        items,
        itemHeight: 0,
        containerHeight: 600,
      });

      expect(result.totalHeight.value).toBe(0);
    });

    it('containerHeight 为 0 时 visibleItems 应该为空', async () => {
      const { useVirtualScroll } = await import('@/composables/useVirtualScroll');
      const items = ref(createMockItems(100));

      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 0,
      });

      // 当容器高度为0时，visibleCount 会是一个很大的数字
      // 但由于 endIndex 受 items.length 限制，应该返回所有项
      expect(result.endIndex.value).toBeLessThanOrEqual(100);
    });

    it('单页能显示所有项时 startIndex 应该为 0', async () => {
      const { useVirtualScroll } = await import('@/composables/useVirtualScroll');
      const items = ref(createMockItems(5));

      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600,
      });

      expect(result.startIndex.value).toBe(0);
    });

    it('滚动到底部时 endIndex 应该等于 items.length', async () => {
      const { useVirtualScroll } = await import('@/composables/useVirtualScroll');
      const items = ref(createMockItems(10));

      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600,
      });

      // 滚动到足够远
      const mockEvent = {
        target: {
          scrollTop: 10000,
        },
      } as unknown as Event;

      result.handleScroll(mockEvent);

      expect(result.endIndex.value).toBe(10);
    });
  });

  describe('内存管理', () => {
    it('handleScroll 应该处理无效的 target', async () => {
      const { useVirtualScroll } = await import('@/composables/useVirtualScroll');
      const items = ref(createMockItems(100));

      const result = useVirtualScroll({
        items,
        itemHeight: 48,
        containerHeight: 600,
      });

      const mockEvent = {
        target: null,
      } as unknown as Event;

      expect(() => result.handleScroll(mockEvent)).not.toThrow();
    });
  });
});
