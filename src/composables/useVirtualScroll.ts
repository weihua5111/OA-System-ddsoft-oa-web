/**
 * 虚拟滚动组合式函数
 * @description 支持固定高度的虚拟滚动，用于10000+数据的高性能渲染
 * @see {@link https://github.com/flowengine-reborn/docs/blob/main/vue3-best-practices.md A.3 10000并发组件优化}
 */
import { type CSSProperties, type ComputedRef, type Ref, computed, onMounted, onUnmounted, ref } from 'vue';

/**
 * 虚拟滚动配置选项
 */
export interface VirtualScrollOptions<T> {
  /** 数据源（响应式） */
  items: Ref<T[]> | ComputedRef<T[]>;
  /** 固定行高（px），固定高度性能最优 */
  itemHeight: number;
  /** 容器高度（px） */
  containerHeight: number;
  /** overscan 缓冲区数量 - 预渲染额外行数防止闪烁 */
  overscan?: number;
}

/**
 * 可见项数据结构
 */
export interface VisibleItem<T> {
  /** 原始数据 */
  data: T;
  /** 在原数组中的索引 */
  index: number;
  /** 定位样式 */
  style: CSSProperties;
}

/**
 * 虚拟滚动返回值
 */
export interface VirtualScrollReturn<T> {
  /** 容器 DOM 引用 */
  containerRef: Ref<HTMLElement | null>;
  /** 可见项列表（包含定位样式） */
  visibleItems: ComputedRef<VisibleItem<T>[]>;
  /** 总高度（用于撑开滚动容器，形成滚动条） */
  totalHeight: ComputedRef<number>;
  /** 当前可见区域起始索引 */
  startIndex: ComputedRef<number>;
  /** 当前可见区域结束索引 */
  endIndex: ComputedRef<number>;
  /** 滚动位置 */
  scrollTop: Ref<number>;
}

/**
 * 虚拟滚动组合式函数
 * @description 用于处理大量数据的虚拟滚动渲染，通过只渲染可见区域的数据，大幅提升性能
 * @example
 * ```vue
 * <script setup lang="ts">
 * const { containerRef, visibleItems, totalHeight } = useVirtualScroll({
 *   items: dataList,
 *   itemHeight: 48,
 *   containerHeight: 600,
 *   overscan: 5,
 * })
 * </script>
 *
 * <template>
 *   <div ref="containerRef" class="virtual-list">
 *     <div :style="{ height: `${totalHeight}px`, position: 'relative' }">
 *       <div
 *         v-for="item in visibleItems"
 *         :key="item.data.id"
 *         :style="item.style"
 *       >
 *         {{ item.data.name }}
 *       </div>
 *     </div>
 *   </div>
 * </template>
 * ```
 */
export function useVirtualScroll<T>(options: VirtualScrollOptions<T>): VirtualScrollReturn<T> {
  const { items, itemHeight, containerHeight, overscan = 5 } = options;

  /** 滚动位置 */
  const scrollTop = ref(0);

  /** 容器 DOM 引用 */
  const containerRef = ref<HTMLElement | null>(null);

  /** 可见区域可渲染的总数（包含 overscan） */
  const visibleCount = computed(() => Math.ceil(containerHeight / itemHeight) + overscan * 2);

  /** 可见区域起始索引 */
  const startIndex = computed(() => {
    const start = Math.floor(scrollTop.value / itemHeight) - overscan;
    return Math.max(0, start);
  });

  /** 可见区域结束索引 */
  const endIndex = computed(() => Math.min(items.value.length, startIndex.value + visibleCount.value));

  /** 虚拟列表渲染数据 */
  const visibleItems = computed<VisibleItem<T>[]>(() => {
    const start = startIndex.value;
    const sliced = items.value.slice(start, endIndex.value);

    return sliced.map((item, index) => {
      const actualIndex = start + index;
      return {
        data: item,
        index: actualIndex,
        style: {
          position: 'absolute' as const,
          top: `${actualIndex * itemHeight}px`,
          height: `${itemHeight}px`,
          width: '100%'
        }
      };
    });
  });

  /** 总高度（用于撑开滚动容器形成滚动条） */
  const totalHeight = computed(() => items.value.length * itemHeight);

  /** 滚动事件处理 */
  function handleScroll(e: Event): void {
    const target = e.target as HTMLElement;
    scrollTop.value = target.scrollTop;
  }

  /** 注册滚动监听 */
  onMounted(() => {
    containerRef.value?.addEventListener('scroll', handleScroll, { passive: true });
  });

  /** 清理滚动监听 */
  onUnmounted(() => {
    containerRef.value?.removeEventListener('scroll', handleScroll);
  });

  return {
    containerRef,
    visibleItems,
    totalHeight,
    startIndex,
    endIndex,
    scrollTop
  };
}
