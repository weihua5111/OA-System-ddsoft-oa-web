<script setup lang="ts">
import { computed, onMounted, onUnmounted, shallowRef, watch } from 'vue';
import { fetchRefreshBadge } from '@/service/api/system/menu-badge';

interface Props {
  /** 菜单ID */
  menuId: number;
  /** 徽标格式：number-数字 dot-红点 custom-自定义 */
  format?: 'number' | 'dot' | 'custom';
  /** 自定义显示文案 */
  customText?: string;
  /** 最大显示数量 */
  maxCount?: number;
  /** 刷新间隔（秒），0表示不自动刷新 */
  refreshInterval?: number;
  /** 是否显示 */
  visible?: boolean;
  /** 徽标颜色 */
  color?: string;
}

const props = withDefaults(defineProps<Props>(), {
  format: 'number',
  maxCount: 99,
  refreshInterval: 30,
  visible: true,
  color: '#ee0a24'
});

const emit = defineEmits<{
  /** 徽标数量变化 */
  'update:count': [count: number];
  /** 点击徽标 */
  click: [];
  /** 刷新完成 */
  refresh: [data: { count: number; hasNew: boolean }];
}>();

/** 使用 shallowRef 优化大数据对象响应式 */
const badgeData = shallowRef<{
  count: number;
  hasNew: boolean;
  lastUpdate: string;
}>({
  count: 0,
  hasNew: false,
  lastUpdate: ''
});

/** 内部计数 */
const internalCount = shallowRef(0);

/** 是否正在加载 */
const loading = shallowRef(false);

/** 定时器 */
let refreshTimer: ReturnType<typeof setInterval> | null = null;

/** 防抖标识 */
let refreshDebounceTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * 计算显示文案
 */
const displayText = computed(() => {
  if (props.format === 'dot') {
    return '';
  }
  if (props.format === 'custom' && props.customText) {
    return props.customText;
  }
  const count = internalCount.value;
  if (count > props.maxCount) {
    return `${props.maxCount}+`;
  }
  return String(count);
});

/**
 * 是否显示徽标
 */
const showBadge = computed(() => {
  if (!props.visible) return false;
  if (props.format === 'dot') {
    return badgeData.value.hasNew || internalCount.value > 0;
  }
  return internalCount.value > 0;
});

/**
 * 获取徽标数量
 */
async function fetchBadgeCount() {
  if (!props.menuId || props.refreshInterval === 0) return;

  loading.value = true;
  try {
    const { data } = await fetchRefreshBadge(props.menuId);
    if (data) {
      badgeData.value = {
        count: data.count,
        hasNew: data.hasNew,
        lastUpdate: data.lastUpdate
      };
      internalCount.value = data.count;
      emit('update:count', data.count);
      emit('refresh', { count: data.count, hasNew: data.hasNew });
    }
  } finally {
    loading.value = false;
  }
}

/**
 * 防抖刷新
 */
function debouncedRefresh() {
  if (refreshDebounceTimer) {
    clearTimeout(refreshDebounceTimer);
  }
  refreshDebounceTimer = setTimeout(() => {
    fetchBadgeCount();
  }, 300);
}

/**
 * 手动刷新
 */
function refresh() {
  debouncedRefresh();
}

/**
 * 设置徽标数量
 */
function setCount(count: number) {
  internalCount.value = count;
  badgeData.value = {
    ...badgeData.value,
    count
  };
}

/**
 * 设置有新数据
 */
function setHasNew(hasNew: boolean) {
  badgeData.value = {
    ...badgeData.value,
    hasNew
  };
}

/**
 * 清空徽标
 */
function clear() {
  internalCount.value = 0;
  badgeData.value = {
    count: 0,
    hasNew: false,
    lastUpdate: badgeData.value.lastUpdate
  };
  emit('update:count', 0);
}

/**
 * 启动自动刷新
 */
function startAutoRefresh() {
  if (refreshTimer) {
    clearInterval(refreshTimer);
  }
  if (props.refreshInterval > 0) {
    fetchBadgeCount();
    refreshTimer = setInterval(() => {
      if (document.hidden) return;
      fetchBadgeCount();
    }, props.refreshInterval * 1000);
  }
}

/**
 * 停止自动刷新
 */
function stopAutoRefresh() {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
  if (refreshDebounceTimer) {
    clearTimeout(refreshDebounceTimer);
    refreshDebounceTimer = null;
  }
}

/**
 * 处理点击
 */
function handleClick() {
  emit('click');
}

/**
 * 监听刷新间隔变化
 */
watch(
  () => props.refreshInterval,
  () => {
    stopAutoRefresh();
    startAutoRefresh();
  }
);

/**
 * 监听菜单ID变化
 */
watch(
  () => props.menuId,
  () => {
    if (props.menuId) {
      debouncedRefresh();
    }
  }
);

onMounted(() => {
  startAutoRefresh();
});

onUnmounted(() => {
  stopAutoRefresh();
});

defineExpose({
  refresh,
  setCount,
  setHasNew,
  clear,
  getCount: () => internalCount.value
});
</script>

<template>
  <div
    class="menu-badge"
    :class="{ 'menu-badge--dot': format === 'dot' }"
    role="button"
    tabindex="0"
    @click="handleClick"
    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
  >
    <slot></slot>
    <span
      v-if="showBadge"
      class="badge"
      :class="{ 'badge--dot': format === 'dot' }"
      :style="{ backgroundColor: color }"
    >
      <template v-if="format !== 'dot'">{{ displayText }}</template>
    </span>
    <span v-if="loading" class="badge-loading">
      <span class="badge-loading-dot"></span>
    </span>
  </div>
</template>

<style scoped lang="scss">
.menu-badge {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;

  &--dot {
    cursor: pointer;
  }
}

.badge {
  position: absolute;
  top: -4px;
  right: -8px;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  font-size: 10px;
  font-weight: 500;
  line-height: 18px;
  color: #fff;
  text-align: center;
  white-space: nowrap;
  background-color: #ee0a24;
  border-radius: 9px;
  transform: translateX(50%);
  box-shadow: 0 0 0 1px #fff;

  &--dot {
    top: -2px;
    right: -2px;
    min-width: 8px;
    width: 8px;
    height: 8px;
    padding: 0;
    border-radius: 50%;
    transform: none;
  }
}

.badge-loading {
  position: absolute;
  top: -4px;
  right: -8px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  transform: translateX(50%);

  .badge-loading-dot {
    width: 6px;
    height: 6px;
    background-color: rgba(238, 10, 36, 0.6);
    border-radius: 50%;
    animation: badge-pulse 1s ease-in-out infinite;
  }
}

@keyframes badge-pulse {
  0%,
  100% {
    transform: scale(0.8);
    opacity: 0.5;
  }

  50% {
    transform: scale(1.2);
    opacity: 1;
  }
}
</style>
