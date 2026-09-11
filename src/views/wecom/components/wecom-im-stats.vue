<script setup lang="ts">
/**
 * IM 运行时监控面板（产品化入口）
 * 数据源：GET /fe/im/push/stats/all
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { fetchImPushStatsAll } from '@/service/api/im-api';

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
  if (usage > 95) return { label: '异常', tone: 'critical' };
  if (usage > 80) return { label: '告警', tone: 'warning' };
  return { label: '正常', tone: 'ok' };
});

async function load() {
  loading.value = true;
  errorText.value = '';
  try {
    const res: any = await fetchImPushStatsAll();
    const data = res?.data ?? res;
    stats.value = data && typeof data === 'object' ? data : null;
    if (!stats.value) errorText.value = '暂无统计数据';
  } catch (e: any) {
    errorText.value = e?.message || '加载失败';
  } finally {
    loading.value = false;
  }
}

function startPoll() {
  void load();
  clearInterval(timer);
  timer = setInterval(() => void load(), 15000);
}

function stopPoll() {
  clearInterval(timer);
  timer = undefined;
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
});

onUnmounted(stopPoll);
</script>

<template>
  <div class="im-stats">
    <div class="card-head">
      <h3 class="card-title">IM 运行状态</h3>
      <div class="head-right">
        <span class="health" :class="`is-${health.tone}`">{{ health.label }}</span>
        <button class="btn-refresh" :disabled="loading" @click="load">刷新</button>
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
        <span>在线用户</span>
      </div>
      <div class="metric">
        <b>{{ wsRegistry.activeConnections ?? '—' }}</b>
        <span>WS 连接数</span>
      </div>
      <div class="metric">
        <b>{{ push.currentPending ?? '—' }}</b>
        <span>推送积压</span>
      </div>
      <div class="metric">
        <b>{{ backpressure.usagePercent ?? '—' }}</b>
        <span>背压占用</span>
      </div>
      <div class="metric">
        <b>{{ backpressure.blockedUsers ?? '—' }}</b>
        <span>阻塞用户</span>
      </div>
      <div class="metric">
        <b>{{ push.memoryUsedMB ?? '—' }} / {{ push.memoryMaxMB ?? '—' }}</b>
        <span>内存 MB</span>
      </div>
      <div class="metric">
        <b>{{ realtime.rateLimiterPermits ?? '—' }}</b>
        <span>限流许可</span>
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
