<script setup lang="ts">
/**
 * 虚拟列表组件
 * @description 基于 useVirtualScroll 实现的高性能虚拟滚动列表，支持大数据量的流畅渲染
 */
import { toRef } from 'vue';
import { useVirtualScroll } from '@/composables/useVirtualScroll';

defineOptions({
  name: 'VirtualList'
});

interface Props {
  /** 数据行列表 */
  items: any[];
  /** 固定行高（px） */
  itemHeight: number;
  /** 容器高度（px） */
  containerHeight: number;
  /** overscan 缓冲数量 - 预渲染额外行数防止闪烁 */
  overscan?: number;
}

const props = withDefaults(defineProps<Props>(), {
  overscan: 5
});

const itemsRef = toRef(props, 'items');

const { containerRef, visibleItems, totalHeight } = useVirtualScroll({
  items: itemsRef,
  itemHeight: props.itemHeight,
  containerHeight: props.containerHeight,
  overscan: props.overscan
});
</script>

<template>
  <div
    ref="containerRef"
    class="virtual-list"
    :style="{ height: `${containerHeight}px`, overflow: 'auto' }"
  >
    <div class="virtual-list__phantom" :style="{ height: `${totalHeight}px`, position: 'relative' }">
      <div
        v-for="item in visibleItems"
        :key="item.index"
        class="virtual-list__item"
        :style="item.style"
      >
        <slot :item="item.data" :index="item.index" />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.virtual-list {
  position: relative;
  overflow: auto;

  &__phantom {
    position: relative;
    width: 100%;
  }

  &__item {
    position: absolute;
    left: 0;
    width: 100%;
    box-sizing: border-box;
  }
}
</style>
