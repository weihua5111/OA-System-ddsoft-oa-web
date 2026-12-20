<script setup lang="ts">
/**
 * IM 实时通信监控
 * 数据来源：本项目后端 /fe/im/push/stats/all 与 /fe/im/push/stats/health（ImPushStatsController）
 */
import { computed, defineOptions, onMounted, onUnmounted, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NGi,
  NGrid,
  NIcon,
  NProgress,
  NSpin,
  NStatistic,
  NTag
} from 'naive-ui';
import { RefreshOutline } from '@vicons/ionicons5';
import { request } from '@/service/request';

defineOptions({ name: 'ImMonitor' });

function num(value: unknown, def = 0): number {
  if (value === null || value === undefined || value === '') return def;
  const n = typeof value === 'number' ? value : Number(String(value).replace('%', '').trim());
  return Number.isFinite(n) ? n : def;
}

const loading = ref(false);
const loadError = ref<string | null>(null);
const lastUpdate = ref('');
const autoRefresh = ref(true);
const REFRESH_MS = 5000;
let timer: ReturnType<typeof setInterval> | null = null;

const allStats = ref<any>({});
const health = ref<any>({});
/** 实时通道/注册表统计（键值对） */
const extraRows = ref<{ group: string; key: string; value: string }[]>([]);

function flatten(obj: any, group: string): { group: string; key: string; value: string }[] {
  if (!obj || typeof obj !== 'object') return [];
  if (Array.isArray(obj)) {
    return obj.map((v, i) => ({ group, key: `[${i}]`, value: typeof v === 'object' ? JSON.stringify(v) : String(v) }));
  }
  const rows: { group: string; key: string; value: string }[] = [];
  Object.entries(obj).forEach(([k, v]) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      rows.push(...flatten(v, `${group}.${k}`));
    } else {
      rows.push({ group, key: k, value: v === null || v === undefined ? '-' : String(v) });
    }
  });
  return rows;
}

const connections = computed(() => allStats.value?.connections || {});
const push = computed(() => allStats.value?.push || {});
const backpressure = computed(() => allStats.value?.backpressure || {});
const pushMemoryUsage = computed(() => {
  const used = num(push.value.memoryUsedMB);
  const max = num(push.value.memoryMaxMB);
  if (max <= 0) return null;
  return Math.min(100, (used / max) * 100);
});
const bpUsage = computed(() => Math.min(100, num(backpressure.value.usagePercent)));
const bpUsagePercent = computed(() => Math.max(0, num(backpressure.value.usagePercent)));

const healthStatus = computed(() => String(health.value?.status || 'unknown'));
const healthType = computed<'success' | 'warning' | 'error' | 'default'>(() => {
  const s = healthStatus.value;
  if (s === 'healthy') return 'success';
  if (s === 'warning') return 'warning';
  if (s === 'critical') return 'error';
  return 'default';
});
const healthLabel = computed(() => {
  const map: Record<string, string> = { healthy: '健康', warning: '告警', critical: '严重' };
  return map[healthStatus.value] || healthStatus.value;
});

const extraColumns = [
  { title: '分组', key: 'group', width: 220, ellipsis: { tooltip: true } },
  { title: '指标', key: 'key', width: 260, ellipsis: { tooltip: true } },
  { title: '值', key: 'value', ellipsis: { tooltip: true } }
];

async function loadData() {
  loading.value = true;
  loadError.value = null;
  try {
    const [allRes, healthRes] = await Promise.all([
      request<any>({ url: '/fe/im/push/stats/all', method: 'get' }),
      request<any>({ url: '/fe/im/push/stats/health', method: 'get' })
    ]);
    if (allRes?.data) {
      allStats.value = allRes.data;
      const realtime = flatten(allRes.data.realtime, 'realtime');
      const registry = flatten(allRes.data.wsRegistry, 'wsRegistry');
      extraRows.value = [...realtime, ...registry];
    } else {
      allStats.value = {};
      extraRows.value = [];
      loadError.value = String(
        (allRes as any)?.error?.message ||
          '获取 IM 推送统计失败（请确认账号具备 monitor:im:stats 或 monitor:websocket:list 权限）'
      );
    }
    if (healthRes?.data) {
      health.value = healthRes.data;
    } else {
      health.value = {};
    }
    lastUpdate.value = new Date().toLocaleTimeString();
  } catch (e: any) {
    loadError.value = String(e?.message || '获取 IM 监控数据失败');
  } finally {
    loading.value = false;
  }
}

function toggleAutoRefresh() {
  autoRefresh.value = !autoRefresh.value;
  if (autoRefresh.value) startTimer();
  else stopTimer();
}

function startTimer() {
  stopTimer();
  timer = setInterval(() => {
    if (document.hidden) return;
    loadData();
  }, REFRESH_MS);
}

function stopTimer() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

onMounted(() => {
  loadData();
  startTimer();
});

onUnmounted(() => {
  stopTimer();
});
</script>

<template>
  <div class="im-monitor-page">
    <NSpin :show="loading">
      <NAlert v-if="loadError" type="warning" class="mb-4" :title="loadError" />

      <NCard title="IM 实时通信监控" size="small" class="mb-4">
        <template #header-extra>
          <div class="flex items-center gap-3">
            <NTag :type="healthType" size="small">服务状态：{{ healthLabel }}</NTag>
            <span class="text-xs text-gray-500">最后更新：{{ lastUpdate || '-' }}</span>
            <NButton size="tiny" :type="autoRefresh ? 'primary' : 'default'" @click="toggleAutoRefresh">
              {{ autoRefresh ? '自动刷新中' : '已暂停' }}
            </NButton>
            <NButton size="tiny" type="primary" :loading="loading" @click="loadData">
              <template #icon>
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
              </template>
              刷新
            </NButton>
          </div>
        </template>

        <NGrid :cols="4" :x-gap="16" :y-gap="16">
          <NGi>
            <NStatistic label="WebSocket 连接" :value="num(connections.websocketActive)" />
          </NGi>
          <NGi>
            <NStatistic label="SSE 连接" :value="num(connections.sseActive)" />
          </NGi>
          <NGi>
            <NStatistic label="总活跃连接" :value="num(connections.totalActive)" />
          </NGi>
          <NGi>
            <NStatistic label="被背压阻塞用户" :value="num(health.blockedUsers ?? backpressure.blockedUsers)" />
          </NGi>
        </NGrid>
      </NCard>

      <NCard title="消息推送与背压" size="small" class="mb-4">
        <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-4">
          <NGi>
            <NStatistic label="当前待推送积压" :value="num(push.currentPending)" />
          </NGi>
          <NGi>
            <NStatistic label="峰值待推送积压" :value="num(push.peakPending)" />
          </NGi>
          <NGi>
            <NStatistic label="积压持续时长 (ms)" :value="num(push.backlogDurationMs)" />
          </NGi>
          <NGi>
            <NStatistic label="背压触发次数" :value="num(backpressure.triggerCount)" />
          </NGi>
        </NGrid>

        <div class="progress-row">
          <div class="progress-item">
            <div class="progress-label">
              <span>背压队列使用率</span>
              <span>
                {{ backpressure.usagePercent || '0%' }}（{{ num(backpressure.currentPending) }} /
                {{ num(backpressure.maxPending) }}）
              </span>
            </div>
            <NProgress
              type="line"
              :percentage="bpUsage"
              :status="bpUsagePercent > 95 ? 'error' : bpUsagePercent > 80 ? 'warning' : 'success'"
              :show-indicator="false"
            />
          </div>
          <div class="progress-item">
            <div class="progress-label">
              <span>推送队列内存使用</span>
              <span>
                {{ num(push.memoryUsedMB) }} MB /
                {{ num(push.memoryMaxMB) > 0 ? `${num(push.memoryMaxMB)} MB` : '未限制' }}
              </span>
            </div>
            <NProgress
              type="line"
              :percentage="pushMemoryUsage ?? 0"
              :status="pushMemoryUsage !== null && pushMemoryUsage > 90 ? 'error' : 'info'"
              :show-indicator="false"
            />
          </div>
        </div>
      </NCard>

      <NCard title="实时通道与连接注册表" size="small" class="mb-4">
        <NDataTable
          v-if="extraRows.length"
          :columns="extraColumns"
          :data="extraRows"
          :pagination="{ pageSize: 10 }"
          size="small"
          striped
        />
        <NAlert v-else type="default" :show-icon="false">暂无实时通道统计数据</NAlert>
      </NCard>

      <NCard title="健康概览" size="small">
        <NDescriptions :column="4" bordered size="small" label-placement="left">
          <NDescriptionsItem label="健康状态">
            <NTag :type="healthType" size="small">{{ healthLabel }}</NTag>
          </NDescriptionsItem>
          <NDescriptionsItem label="总活跃连接">
            {{ num(health.totalConnections ?? connections.totalActive) }}
          </NDescriptionsItem>
          <NDescriptionsItem label="背压使用率">
            {{ health.backpressureUsage ?? backpressure.usagePercent ?? '0%' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="阻塞用户数">
            {{ num(health.blockedUsers ?? backpressure.blockedUsers) }}
          </NDescriptionsItem>
        </NDescriptions>
      </NCard>
    </NSpin>
  </div>
</template>

<style scoped>
.im-monitor-page {
  padding: 16px;
  min-height: calc(100vh - 120px);
  background: var(--hover-bg-color);
}
.mb-4 {
  margin-bottom: 16px;
}
.flex {
  display: flex;
}
.items-center {
  align-items: center;
}
.gap-3 {
  gap: 12px;
}
.text-xs {
  font-size: 12px;
}
.text-gray-500 {
  color: var(--text-3);
}
.progress-row {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}
.progress-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.progress-label {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  color: var(--text-2);
}
</style>
