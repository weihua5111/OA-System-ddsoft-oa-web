<script setup lang="ts">
/**
 * FlowEngine IM 消息列表虚拟滚动（动态高度）
 * 用 ResizeObserver 实测行高，适合文本/图片/文件混排气泡。
 * 20261206-chenweihua：MessageArea 已默认走本组件（imVirtualList=0 可回退 DOM 窗口）。
 */
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import type { Message } from '../types/im';
import { messageFromId, messageKey } from '../utils/im-ids';

interface Props {
  messages: Message[];
  height: string;
  /** 未实测前的预估行高 */
  estimatedItemHeight?: number;
  autoScroll?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  estimatedItemHeight: 96,
  autoScroll: true
});

const emit = defineEmits<{
  (e: 'loadMore'): void;
  (e: 'scroll', payload: { scrollTop: number; isAtBottom: boolean }): void;
}>();

const BUFFER_SIZE = 6;
const containerRef = ref<HTMLElement | null>(null);
const scrollTop = ref(0);
const containerHeight = ref(0);
const isAtBottom = ref(true);
const isLoadingMore = ref(false);

/** 每条消息实测高度；缺省用 estimated */
const heightMap = ref<Record<string, number>>({});

function msgKey(msg: Message, index: number): string {
  return messageKey(msg) || String(index);
}

function heightOf(index: number): number {
  const msg = props.messages[index];
  if (!msg) return props.estimatedItemHeight;
  const key = msgKey(msg, index);
  return heightMap.value[key] || props.estimatedItemHeight;
}

const prefixHeights = computed(() => {
  const prefixes: number[] = [0];
  let sum = 0;
  for (let i = 0; i < props.messages.length; i += 1) {
    sum += heightOf(i);
    prefixes.push(sum);
  }
  return prefixes;
});

const totalHeight = computed(() => prefixHeights.value[props.messages.length] || 0);

function findStartIndex(offset: number): number {
  const prefixes = prefixHeights.value;
  let lo = 0;
  let hi = props.messages.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (prefixes[mid] < offset) lo = mid + 1;
    else hi = mid;
  }
  return Math.max(0, lo - 1);
}

const visibleRange = computed(() => {
  const start = Math.max(0, findStartIndex(scrollTop.value) - BUFFER_SIZE);
  let end = start;
  let acc = prefixHeights.value[start] || 0;
  const limit = scrollTop.value + containerHeight.value;
  while (end < props.messages.length && acc < limit + props.estimatedItemHeight * BUFFER_SIZE) {
    acc += heightOf(end);
    end += 1;
  }
  end = Math.min(props.messages.length, end + BUFFER_SIZE);
  return { start, end };
});

const visibleMessages = computed(() => {
  const { start, end } = visibleRange.value;
  const prefixes = prefixHeights.value;
  return props.messages.slice(start, end).map((msg, i) => {
    const index = start + i;
    return {
      ...msg,
      _index: index,
      _top: prefixes[index] || 0,
      _key: msgKey(msg, index)
    };
  });
});

const offsetY = computed(() => prefixHeights.value[visibleRange.value.start] || 0);
void offsetY.value; // 保留区间起点计算，便于后续 translate 优化

let scrollThrottleTimer: ReturnType<typeof setTimeout> | null = null;
let resizeObserver: ResizeObserver | null = null;

function handleScroll(e: Event) {
  if (scrollThrottleTimer) return;
  scrollThrottleTimer = setTimeout(() => {
    scrollThrottleTimer = null;
    const target = e.target as HTMLElement;
    const { scrollTop: st, scrollHeight, clientHeight } = target;
    scrollTop.value = st;
    isAtBottom.value = scrollHeight - st - clientHeight < 50;
    emit('scroll', { scrollTop: st, isAtBottom: isAtBottom.value });
    if (st <= 2 && !isLoadingMore.value) {
      void loadMore();
    }
  }, 80);
}

async function loadMore() {
  if (isLoadingMore.value) return;
  isLoadingMore.value = true;
  emit('loadMore');
  await new Promise(resolve => setTimeout(resolve, 200));
  isLoadingMore.value = false;
}

function scrollToBottom(smooth = true) {
  if (!containerRef.value) return;
  nextTick(() => {
    if (!containerRef.value) return;
    containerRef.value.scrollTo({
      top: containerRef.value.scrollHeight,
      behavior: smooth ? 'smooth' : 'auto'
    });
  });
}

function scrollToMessage(msgId: string) {
  const index = props.messages.findIndex(m => messageKey(m) === String(msgId));
  if (index < 0 || !containerRef.value) return;
  containerRef.value.scrollTo({
    top: prefixHeights.value[index] || 0,
    behavior: 'smooth'
  });
}

function measureItem(el: Element | null, key: string) {
  if (!el || !(el instanceof HTMLElement) || !key) return;
  const h = el.getBoundingClientRect().height;
  if (h > 0 && heightMap.value[key] !== h) {
    heightMap.value = { ...heightMap.value, [key]: h };
  }
}

function bindItemRef(el: Element | null, key: string) {
  measureItem(el, key);
  if (el && resizeObserver) {
    resizeObserver.observe(el);
  }
}

watch(
  () => props.messages.length,
  () => {
    if (props.autoScroll && isAtBottom.value) {
      scrollToBottom();
    }
  }
);

function handleResize() {
  if (containerRef.value) {
    containerHeight.value = containerRef.value.clientHeight;
  }
}

onMounted(() => {
  if (containerRef.value) {
    containerHeight.value = containerRef.value.clientHeight;
  }
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(entries => {
      let changed = false;
      const next = { ...heightMap.value };
      for (const entry of entries) {
        const el = entry.target as HTMLElement;
        const key = el.dataset.key || '';
        const h = entry.contentRect.height;
        if (key && h > 0 && next[key] !== h) {
          next[key] = h;
          changed = true;
        }
      }
      if (changed) heightMap.value = next;
    });
  }
  window.addEventListener('resize', handleResize);
  nextTick(() => scrollToBottom(false));
});

onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
  if (scrollThrottleTimer) clearTimeout(scrollThrottleTimer);
  resizeObserver?.disconnect();
  resizeObserver = null;
});

defineExpose({
  scrollToBottom,
  scrollToMessage,
  loadMore
});
</script>

<template>
  <div ref="containerRef" class="virtual-message-list" :style="{ height }" @scroll="handleScroll">
    <!-- 空会话占位：没有消息时由调用方提供与 DOM 路径一致的「暂无消息」 -->
    <slot v-if="messages.length === 0" name="empty" />

    <div v-if="isLoadingMore" class="loading-more">
      <span class="loading-text">加载中...</span>
    </div>

    <div class="virtual-scroll-container" :style="{ height: `${totalHeight}px`, position: 'relative' }">
      <div
        v-for="msg in visibleMessages"
        :key="msg._key"
        :ref="el => bindItemRef(el as Element | null, msg._key)"
        class="message-item"
        :data-id="msg.msgId"
        :data-key="msg._key"
        :style="{ position: 'absolute', top: `${msg._top}px`, left: 0, right: 0 }"
      >
        <slot :message="msg" :index="msg._index" />
      </div>
    </div>

    <div
      v-show="!isAtBottom && messages.length > 0"
      class="scroll-bottom-btn"
      role="button"
      tabindex="0"
      @click="scrollToBottom()"
      @keydown.enter.prevent="scrollToBottom()"
    >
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

.loading-more {
  text-align: center;
  padding: 12px;
  color: var(--text-3);
  font-size: 12px;
}

.virtual-scroll-container,
.virtual-scroll-content {
  width: 100%;
}

.message-item {
  box-sizing: border-box;
  /*
   * flow-root 建立 BFC：让气泡行 .message-row 自带的 margin-bottom 计入
   * getBoundingClientRect 的实测高度。否则逐条绝对定位时该外边距会塌陷出父节点，
   * 测量值比真实占位少 10px，相邻气泡会互相压住。
   */
  display: flow-root;
  /* 与 DOM 路径 .message-list 的 16px 内边距对齐，虚拟模式下气泡不贴左右边缘 */
  padding-left: 16px;
  padding-right: 16px;
}

.scroll-bottom-btn {
  position: absolute;
  bottom: 16px;
  right: 16px;
  padding: 8px 12px;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  cursor: pointer;
  font-size: 12px;
  color: var(--text-2);
  z-index: 10;
}
</style>
