<script setup lang="ts">
/**
 * FlowEngine IM 消息列表虚拟滚动组件
 * 高性能虚拟滚动，支持10000+消息渲染
 * @author chenweihua
 */
import {
  ref,
  computed,
  watch,
  onMounted,
  onUnmounted,
  nextTick,
  type VNode,
} from 'vue';
import type { Message } from '../types/im';

interface Props {
  /** 消息列表 */
  messages: Message[];
  /** 容器高度 */
  height: string;
  /** 每项预估高度 */
  estimatedItemHeight?: number;
  /** 是否自动滚动到底部 */
  autoScroll?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  estimatedItemHeight: 80,
  autoScroll: true,
});

const emit = defineEmits<{
  (e: 'loadMore'): void;
  (e: 'scroll'): void;
}>();

// DOM refs
const containerRef = ref<HTMLElement | null>(null);
const scrollTop = ref(0);

// 配置
const BUFFER_SIZE = 5; // 缓冲区大小
const ITEM_HEIGHT = 80; // 预估每项高度

// 滚动状态
const containerHeight = ref(0);
const isAtBottom = ref(true);
const hasMore = ref(true);
const isLoadingMore = ref(false);

// 计算属性
const totalHeight = computed(() => props.messages.length * ITEM_HEIGHT);

const visibleRange = computed(() => {
  const start = Math.max(0, Math.floor(scrollTop.value / ITEM_HEIGHT) - BUFFER_SIZE);
  const visibleCount = Math.ceil(containerHeight.value / ITEM_HEIGHT) + BUFFER_SIZE * 2;
  const end = Math.min(props.messages.length, start + visibleCount);
  return { start, end };
});

const visibleMessages = computed(() => {
  const { start, end } = visibleRange.value;
  return props.messages.slice(start, end).map((msg, index) => ({
    ...msg,
    _index: start + index,
    _top: (start + index) * ITEM_HEIGHT,
  }));
});

const offsetY = computed(() => visibleRange.value.start * ITEM_HEIGHT);

// 滚动处理
let scrollThrottleTimer: ReturnType<typeof setTimeout> | null = null;

function handleScroll(e: Event) {
  if (scrollThrottleTimer) return;

  scrollThrottleTimer = setTimeout(() => {
    scrollThrottleTimer = null;

    const target = e.target as HTMLElement;
    const { scrollTop: st, scrollHeight, clientHeight } = target;

    scrollTop.value = st;
    isAtBottom.value = scrollHeight - st - clientHeight < 50;

    emit('scroll', { scrollTop: st, isAtBottom: isAtBottom.value });

    // 加载更多
    if (st === 0 && hasMore.value && !isLoadingMore.value) {
      loadMore();
    }
  }, 100);
}

// 加载更多
async function loadMore() {
  if (isLoadingMore.value) return;

  isLoadingMore.value = true;
  emit('loadMore');

  // 模拟加载延迟
  await new Promise((resolve) => setTimeout(resolve, 300));
  isLoadingMore.value = false;
}

// 滚动到底部
function scrollToBottom(smooth = true) {
  if (!containerRef.value) return;

  nextTick(() => {
    if (containerRef.value) {
      containerRef.value.scrollTo({
        top: containerRef.value.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto',
      });
    }
  });
}

// 滚动到指定消息
function scrollToMessage(msgId: string) {
  const index = props.messages.findIndex((m) => m.msgId === msgId);
  if (index !== -1 && containerRef.value) {
    const top = index * ITEM_HEIGHT;
    containerRef.value.scrollTo({
      top,
      behavior: 'smooth',
    });
  }
}

// 监听消息变化
watch(
  () => props.messages.length,
  () => {
    if (props.autoScroll && isAtBottom.value) {
      scrollToBottom();
    }
  }
);

// 初始化
onMounted(() => {
  if (containerRef.value) {
    containerHeight.value = containerRef.value.clientHeight;
  }

  // 初始滚动到底部
  nextTick(() => {
    scrollToBottom(false);
  });
});

// 暴露方法
defineExpose({
  scrollToBottom,
  scrollToMessage,
  loadMore,
});

// 窗口大小变化
function handleResize() {
  if (containerRef.value) {
    containerHeight.value = containerRef.value.clientHeight;
  }
}

onMounted(() => {
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
  if (scrollThrottleTimer) {
    clearTimeout(scrollThrottleTimer);
  }
});
</script>

<template>
  <div
    ref="containerRef"
    class="virtual-message-list"
    :style="{ height }"
    @scroll="handleScroll"
  >
    <!-- 加载更多提示 -->
    <div v-if="isLoadingMore" class="loading-more">
      <span class="loading-text">加载中...</span>
    </div>

    <!-- 无更多消息提示 -->
    <div v-if="!hasMore && messages.length > 0" class="no-more">
      <span class="no-more-text">没有更多消息了</span>
    </div>

    <!-- 虚拟滚动容器 -->
    <div
      class="virtual-scroll-container"
      :style="{ height: `${totalHeight}px`, position: 'relative' }"
    >
      <div
        class="virtual-scroll-content"
        :style="{ transform: `translateY(${offsetY}px)` }"
      >
        <div
          v-for="msg in visibleMessages"
          :key="msg.msgId || msg._index"
          class="message-item"
          :data-id="msg.msgId"
          :style="{ position: 'absolute', top: `${msg._top}px`, left: 0, right: 0 }"
        >
          <slot :message="msg" :index="msg._index" />
        </div>
      </div>
    </div>

    <!-- 回到底部按钮 -->
    <div
      v-show="!isAtBottom && messages.length > 0"
      class="scroll-bottom-btn fade-toggle"
      @click="scrollToBottom()"
    >
      <i class="i-carbon-arrow-down" />
      <span>回到底部</span>
    </div>
  </div>
</template>

<style scoped>
.virtual-message-list {
  overflow-y: auto;
  overflow-x: hidden;
  position: relative;
  -webkit-overflow-scrolling: touch;
}

.loading-more,
.no-more {
  text-align: center;
  padding: 12px;
  color: var(--text-3);
  font-size: 12px;
}

.virtual-scroll-container {
  width: 100%;
}

.virtual-scroll-content {
  width: 100%;
}

.message-item {
  box-sizing: border-box;
}

.scroll-bottom-btn {
  position: absolute;
  bottom: 16px;
  right: 16px;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 12px;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  cursor: pointer;
  font-size: 12px;
  color: var(--text-2);
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
  z-index: 10;
}

.fade-toggle {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.fade-toggle[style*='display: none'] {
  opacity: 0;
  transform: translateY(8px);
  pointer-events: none;
}

.fade-toggle:not([style*='display: none']) {
  opacity: 1;
  transform: translateY(0);
}

.scroll-bottom-btn:hover {
  background: var(--hover-bg-color);
  transform: translateY(-2px);
}
</style>
