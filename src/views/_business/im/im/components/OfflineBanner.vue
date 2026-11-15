<script setup lang="ts">
/**
 * P0-3: 离线状态 UI 提示条
 * - 浏览器 offline：明确离线文案
 * - 仅 WS 断开但仍有网络：显示「消息收取中…」+ 可选重连
 */
import { computed } from 'vue';
import { NButton } from 'naive-ui';
import { useImNetworkStatus } from '../composables/useImNetworkStatus';

const props = withDefaults(
  defineProps<{
    /** WebSocket / 实时通道是否已连接（未传则只关心浏览器 offline） */
    wsConnected?: boolean | null;
    /** 是否展示 WS 重连按钮 */
    showReconnect?: boolean;
  }>(),
  {
    wsConnected: null,
    showReconnect: false
  }
);

const emit = defineEmits<{
  (e: 'reconnect'): void;
}>();

const { isOffline } = useImNetworkStatus();

const visible = computed(() => {
  if (isOffline.value) return true;
  if (props.wsConnected === null || props.wsConnected === undefined) return false;
  return props.wsConnected !== true;
});

const bannerText = computed(() => {
  if (isOffline.value) {
    return '当前网络不可用，已进入离线模式，可继续浏览本地消息';
  }
  return '消息收取中…';
});

const bannerClass = computed(() => ({
  'im-offline-banner': true,
  'is-offline': isOffline.value,
  'is-reconnecting': !isOffline.value
}));
</script>

<template>
  <div v-if="visible" :class="bannerClass" role="status" aria-live="polite">
    <span>{{ bannerText }}</span>
    <NButton v-if="showReconnect && !isOffline" size="tiny" quaternary title="点击重连" @click="emit('reconnect')">
      <i class="i-carbon-renew" />
    </NButton>
  </div>
</template>

<style scoped>
.im-offline-banner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 12px;
  padding: 6px 12px;
  text-align: center;
  border-bottom: 1px solid transparent;
  flex-shrink: 0;
  z-index: 5;
}

.im-offline-banner.is-offline {
  background: var(--hover-bg-color);
  color: var(--text-3);
  border-bottom-color: var(--line-color);
}

.im-offline-banner.is-reconnecting {
  background: #fff7e6;
  color: #fa8c16;
  border-bottom-color: #ffe7ba;
}

html.dark .im-offline-banner.is-offline {
  background: #2a2a2c;
  color: #a0a0a0;
  border-bottom-color: #3a3a3c;
}

html.dark .im-offline-banner.is-reconnecting {
  background: #3a2e1a;
  color: #ffa940;
  border-bottom-color: #5c4018;
}
</style>
