<script setup lang="ts">
/**
 * IM 运行时监控面板（产品化入口）
 * 数据源：GET /fe/im/push/stats/all
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { fetchImPushStatsAll } from '@/service/api/im-api';
import { $t } from '@/locales';

const props = defineProps<{ active?: boolean }>();

const loading = ref(false);
const errorText = ref('');
const stats = ref<Record<string, any> | null>(null);
let timer: ReturnType<typeof setInterval> | undefined;

const connections = computed(() => stats.value?.connections || {});
const push = computed(() => stats.value?.push || {});
const backpressure = computed(() => stats.value?.backpressure || {});
const realtime = computed(() => stats.value?.realtime || {});
const wsRegistry = computed(() => stats.value?.wsRegistry || {});
const health = computed(() => {
  const usage = Number(String(backpressure.value.usagePercent || '0').replace('%', ''));
  if (usage > 95) return { label: $t('wecom.healthAbnormal'), tone: 'critical' };
  if (usage > 80) return { label: $t('wecom.healthWarning'), tone: 'warning' };
  return { label: $t('wecom.healthOk'), tone: 'ok' };
});

async function load() {
  loading.value = true;
  errorText.value = '';
  try {
    const res: any = await fetchImPushStatsAll();
    const data = res?.data ?? res;
    stats.value = data && typeof data === 'object' ? data : null;
    if (!stats.value) errorText.value = $t('wecom.noStatsData');
  } catch (e: any) {
    errorText.value = e?.message || $t('common.loadFailed');
  } finally {
    loading.value = false;
  }
}

function startPoll() {
  // 标签页隐藏时不发请求：后台标签每 15s 拉一次监控数据纯属浪费，
  // 回到前台由 visibilitychange 恢复，用户看到的是最新数据。
  if (typeof document !== 'undefined' && document.hidden) return;
  load().catch(() => undefined);
  clearInterval(timer);
  timer = setInterval(() => {
    if (typeof document !== 'undefined' && document.hidden) return;
    load().catch(() => undefined);
  }, 15000);
}

function stopPoll() {
  clearInterval(timer);
  timer = undefined;
}

function onVisibilityChange() {
  if (typeof document !== 'undefined' && document.hidden) stopPoll();
  else if (props.active !== false) startPoll();
}

watch(
  () => props.active,
  active => {
    if (active === false) stopPoll();
    else startPoll();
  },
  { immediate: true }
);

onMounted(() => {
  if (props.active !== false) startPoll();
  document.addEventListener('visibilitychange', onVisibilityChange);
});

onUnmounted(() => {
  stopPoll();
  document.removeEventListener('visibilitychange', onVisibilityChange);
});
</script>

<template>
  <div class="im-stats">
    <div class="card-head">
      <h3 class="card-title">{{ $t('wecom.imStatusTitle') }}</h3>
      <div class="head-right">
        <span class="health" :class="`is-${health.tone}`">{{ health.label }}</span>
        <button class="btn-refresh" :disabled="loading" @click="load">{{ $t('common.refresh') }}</button>
      </div>
    </div>

    <p v-if="errorText" class="error">{{ errorText }}</p>

    <div class="grid">
      <div class="metric">
        <b>{{ connections.websocketActive ?? '—' }}</b>
        <span>WebSocket</span>
      </div>
      <div class="metric">
        <b>{{ connections.sseActive ?? '—' }}</b>
        <span>SSE</span>
      </div>
      <div class="metric">
        <b>{{ wsRegistry.onlineUsers ?? connections.totalActive ?? '—' }}</b>
        <span>{{ $t('wecom.onlineUsers') }}</span>
      </div>
      <div class="metric">
        <b>{{ wsRegistry.activeConnections ?? '—' }}</b>
        <span>{{ $t('wecom.wsConnections') }}</span>
      </div>
      <div class="metric">
        <b>{{ push.currentPending ?? '—' }}</b>
        <span>{{ $t('wecom.pushBacklog') }}</span>
      </div>
      <div class="metric">
        <b>{{ backpressure.usagePercent ?? '—' }}</b>
        <span>{{ $t('wecom.backpressureUsage') }}</span>
      </div>
      <div class="metric">
        <b>{{ backpressure.blockedUsers ?? '—' }}</b>
        <span>{{ $t('wecom.blockedUsers') }}</span>
      </div>
      <div class="metric">
        <b>{{ push.memoryUsedMB ?? '—' }} / {{ push.memoryMaxMB ?? '—' }}</b>
        <span>{{ $t('wecom.memoryMB') }}</span>
      </div>
      <div class="metric">
        <b>{{ realtime.rateLimiterPermits ?? '—' }}</b>
        <span>{{ $t('wecom.rateLimitPermits') }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.im-stats {
  padding: 4px 0;
}

.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.card-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

.head-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.health {
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 999px;
}

.health.is-ok {
  color: #067647;
  background: #ecfdf3;
}

.health.is-warning {
  color: #b54708;
  background: #fffaeb;
}

.health.is-critical {
  color: #b42318;
  background: #fef3f2;
}

.btn-refresh {
  border: 1px solid var(--line-color, #e5e6eb);
  background: transparent;
  border-radius: 6px;
  padding: 4px 10px;
  cursor: pointer;
  font-size: 12px;
}

.btn-refresh:disabled {
  opacity: 0.5;
  cursor: default;
}

.error {
  color: #b42318;
  font-size: 13px;
  margin: 0 0 12px;
}

.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.metric {
  border: 1px solid var(--line-color, #e5e6eb);
  border-radius: 8px;
  padding: 12px;
  background: var(--hover-bg-color, #f7f8fa);
}

.metric b {
  display: block;
  font-size: 18px;
  line-height: 1.2;
  margin-bottom: 4px;
}

.metric span {
  font-size: 12px;
  color: var(--text-3, #86909c);
}
</style>
