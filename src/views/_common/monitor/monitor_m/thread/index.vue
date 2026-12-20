<script setup lang="ts">
/**
 * 线程分析主页 - Thread Analysis
 *
 * 数据来自本项目后端 /monitor/thread/*（ThreadMXBean 实时采集），
 * 已移除历史工程（srjeeping/flowsvc）切换与 Math.random 模拟兜底数据。
 */
import { computed, defineOptions, onMounted, onUnmounted, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NGi,
  NGrid,
  NIcon,
  NSpace,
  NSpin,
  NStatistic,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import {
  AlertCircleOutline,
  CheckmarkCircleOutline,
  DownloadOutline,
  RefreshOutline,
  ServerOutline
} from '@vicons/ionicons5';
import {
  type DeadLockResult,
  type ThreadOverview,
  fetchDeadLockDetection,
  fetchThreadDump,
  fetchThreadOverview
} from '@/service/api/monitor/thread';
import { threadStateMap } from '@/service/api/monitor/thread';
import ThreadList from './components/ThreadList.vue';
import DeadLockDetector from './components/DeadLockDetector.vue';
import ThreadDump from './components/ThreadDump.vue';

defineOptions({ name: 'MonitorThreadAnalysis' });

const message = useMessage();

function num(value: unknown, def = 0): number {
  if (value === null || value === undefined || value === '') return def;
  const n = typeof value === 'number' ? value : Number(String(value).trim());
  return Number.isFinite(n) ? n : def;
}

const loading = ref(false);
const loadError = ref<string | null>(null);
const autoRefresh = ref(true);
const refreshInterval = 30000;
let refreshTimer: number | null = null;

const threadOverview = ref<ThreadOverview>({
  totalThreads: 0,
  activeThreads: 0,
  daemonThreads: 0,
  peakThreads: 0,
  stateStats: [],
  startTime: 0,
  currentTime: 0
});

const deadLockResult = ref<DeadLockResult>({
  hasDeadLock: false,
  deadLockThreads: []
});

const activeTab = ref('list');
const threadDumpText = ref('');
const showThreadDump = ref(false);

const healthStatusText = computed(() => (deadLockResult.value.hasDeadLock ? '存在死锁' : '无死锁'));

/** 加载线程分析数据 */
async function loadThreadData() {
  loading.value = true;
  loadError.value = null;
  try {
    const [overviewRes, deadLockRes] = await Promise.allSettled([fetchThreadOverview(), fetchDeadLockDetection()]);

    if (overviewRes.status === 'fulfilled' && overviewRes.value?.data) {
      const d: any = overviewRes.value.data;
      threadOverview.value = {
        totalThreads: num(d.totalThreads),
        activeThreads: num(d.activeThreads),
        daemonThreads: num(d.daemonThreads),
        peakThreads: num(d.peakThreads),
        stateStats: Array.isArray(d.stateStats)
          ? d.stateStats.map((s: any) => ({
              state: String(s?.state ?? ''),
              count: num(s?.count),
              percent: num(s?.percent)
            }))
          : [],
        startTime: num(d.startTime),
        currentTime: num(d.currentTime)
      };
    } else if (overviewRes.status === 'fulfilled') {
      loadError.value = String((overviewRes.value as any)?.error?.message || '获取线程概览失败');
    } else {
      loadError.value = String((overviewRes as any).reason?.message || '获取线程概览失败');
    }

    if (deadLockRes.status === 'fulfilled' && deadLockRes.value?.data) {
      const d: any = deadLockRes.value.data;
      deadLockResult.value = {
        hasDeadLock: Boolean(d.hasDeadLock),
        deadLockThreads: Array.isArray(d.deadLockThreads) ? d.deadLockThreads : []
      };
    }
  } catch (error: any) {
    loadError.value = String(error?.message || '加载线程分析数据失败');
  } finally {
    loading.value = false;
  }
}

/** 刷新数据 */
async function handleRefresh() {
  await loadThreadData();
}

function handleAutoRefreshChange(checked: boolean) {
  autoRefresh.value = checked;
  if (checked) startAutoRefresh();
  else stopAutoRefresh();
}

function startAutoRefresh() {
  stopAutoRefresh();
  if (autoRefresh.value) {
    refreshTimer = window.setInterval(() => {
      if (document.hidden) return;
      loadThreadData();
    }, refreshInterval);
  }
}

function stopAutoRefresh() {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
}

/** 导出线程Dump */
async function handleExportDump() {
  try {
    const res = await fetchThreadDump();
    const text = typeof res?.data === 'string' ? res.data : '';
    if (text) {
      threadDumpText.value = text;
      showThreadDump.value = true;
      message.success('获取成功');
    } else {
      message.error('获取线程 Dump 失败');
    }
  } catch {
    message.error('导出失败');
  }
}

onMounted(() => {
  loadThreadData();
  startAutoRefresh();
});

onUnmounted(() => {
  stopAutoRefresh();
});

const formatPercent = (value?: number) => {
  return (value || 0).toFixed(1);
};
</script>

<script lang="ts">
function getStateLabel(state: string): string {
  return threadStateMap[state as keyof typeof threadStateMap]?.label || state;
}

function getStateColor(state: string): string {
  return threadStateMap[state as keyof typeof threadStateMap]?.color || '#909399';
}

function getStateTagType(state: string): 'success' | 'warning' | 'error' | 'info' | 'default' {
  const typeMap: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
    RUNNABLE: 'success',
    WAITING: 'warning',
    TIMED_WAITING: 'default',
    BLOCKED: 'error',
    NEW: 'info'
  };
  return typeMap[state] || 'default';
}
</script>

<template>
  <div class="thread-analysis">
    <!-- 页面头部 -->
    <NCard :bordered="false" class="mb-4">
      <template #header>
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-4">
            <span class="text-lg font-medium">JVM线程分析</span>
            <NTag type="info" size="small">本项目 · FlowEngine JVM</NTag>
          </div>
          <NSpace>
            <NButton
              :type="autoRefresh ? 'primary' : 'default'"
              size="small"
              @click="handleAutoRefreshChange(!autoRefresh)"
            >
              <template #icon>
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
              </template>
              {{ autoRefresh ? '自动刷新中' : '已暂停' }}
            </NButton>
            <NButton size="small" @click="handleExportDump">
              <template #icon>
                <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
              </template>
              导出Dump
            </NButton>
            <NButton size="small" type="primary" @click="handleRefresh">
              <template #icon>
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
              </template>
              刷新
            </NButton>
          </NSpace>
        </div>
      </template>

      <NSpin :show="loading">
        <NAlert v-if="loadError" type="warning" class="mb-4" :title="loadError" />
        <!-- 死锁状态提示 -->
        <NAlert :type="deadLockResult.hasDeadLock ? 'error' : 'success'" class="mb-4" closable>
          <template #header>
            <div class="flex items-center gap-2">
              <NIcon size="18" aria-hidden="true">
                <CheckmarkCircleOutline v-if="!deadLockResult.hasDeadLock" />
                <AlertCircleOutline v-else />
              </NIcon>
              <span>{{ healthStatusText }}</span>
              <NTag v-if="deadLockResult.hasDeadLock" type="error" size="small">
                死锁线程数: {{ deadLockResult.deadLockThreads.length }}
              </NTag>
            </div>
          </template>
          <span v-if="deadLockResult.hasDeadLock">
            检测到 {{ deadLockResult.deadLockThreads.length }} 个线程存在死锁，请及时处理！
          </span>
          <span v-else>当前JVM线程运行正常，未检测到死锁。</span>
        </NAlert>

        <!-- 线程概览卡片 -->
        <NGrid :cols="5" :x-gap="16" :y-gap="16" class="mb-4">
          <!-- 总线程数 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="总线程数" :value="threadOverview.totalThreads">
                <template #prefix>
                  <NIcon aria-hidden="true"><ServerOutline /></NIcon>
                </template>
                <template #suffix>
                  <span class="text-xs text-gray-500">/ {{ threadOverview.peakThreads }}</span>
                </template>
              </NStatistic>
            </NCard>
          </NGi>

          <!-- 活跃线程 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="活跃线程" :value="threadOverview.activeThreads">
                <template #prefix>
                  <NIcon aria-hidden="true"><ServerOutline /></NIcon>
                </template>
              </NStatistic>
            </NCard>
          </NGi>

          <!-- 守护线程 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="守护线程" :value="threadOverview.daemonThreads">
                <template #prefix>
                  <NIcon aria-hidden="true"><ServerOutline /></NIcon>
                </template>
              </NStatistic>
            </NCard>
          </NGi>

          <!-- 峰值线程 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="峰值线程" :value="threadOverview.peakThreads">
                <template #prefix>
                  <NIcon aria-hidden="true"><ServerOutline /></NIcon>
                </template>
              </NStatistic>
            </NCard>
          </NGi>

          <!-- 死锁检测 -->
          <NGi>
            <NCard size="small" hoverable>
              <div class="flex items-center justify-between">
                <div>
                  <div class="text-sm text-gray-500">死锁检测</div>
                  <div
                    class="text-lg font-medium"
                    :style="{ color: deadLockResult.hasDeadLock ? '#f5222d' : '#52c41a' }"
                  >
                    {{ deadLockResult.hasDeadLock ? '存在' : '无' }}
                    <span class="text-xs text-gray-500">({{ deadLockResult.deadLockThreads.length }}个</span>
                  </div>
                </div>
                <NIcon :color="deadLockResult.hasDeadLock ? '#f5222d' : '#52c41a'" size="24" aria-hidden="true">
                  <AlertCircleOutline v-if="deadLockResult.hasDeadLock" />
                  <CheckmarkCircleOutline v-else />
                </NIcon>
              </div>
            </NCard>
          </NGi>
        </NGrid>

        <!-- 线程状态分布 -->
        <NCard title="线程状态分布" size="small" class="mb-4">
          <template #header-extra>
            <NSpace :size="12">
              <NTag
                v-for="stat in threadOverview.stateStats"
                :key="stat.state"
                :type="getStateTagType(stat.state)"
                size="small"
              >
                {{ getStateLabel(stat.state) }}: {{ stat.count }}
                <span class="ml-1 text-xs">({{ formatPercent(stat.percent) }}%)</span>
              </NTag>
            </NSpace>
          </template>
          <div class="state-distribution">
            <div v-for="stat in threadOverview.stateStats" :key="stat.state" class="state-bar-item">
              <div class="state-label">
                <NTag :type="getStateTagType(stat.state)" size="small">
                  {{ getStateLabel(stat.state) }}
                </NTag>
                <span class="state-count">{{ stat.count }}</span>
              </div>
              <div class="state-bar">
                <div
                  class="state-bar-fill"
                  :style="{
                    width: `${stat.percent}%`,
                    backgroundColor: getStateColor(stat.state)
                  }"
                ></div>
              </div>
            </div>
          </div>
        </NCard>

        <!-- 标签页 -->
        <NCard :bordered="false">
          <NTabs v-model:value="activeTab" type="line">
            <NTabPane name="list" tab="线程列表">
              <ThreadList :loading="loading" @refresh="handleRefresh" />
            </NTabPane>
            <NTabPane name="deadlock" tab="死锁检测">
              <DeadLockDetector :loading="loading" />
            </NTabPane>
            <NTabPane name="dump" tab="线程堆栈">
              <ThreadDump :loading="loading" />
            </NTabPane>
          </NTabs>
        </NCard>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.thread-analysis {
  padding: 16px;
  background: var(--hover-bg-color);
  min-height: calc(100vh - 120px);
}

.mb-4 {
  margin-bottom: 16px;
}

.text-lg {
  font-size: 16px;
}

.text-sm {
  font-size: 12px;
}

.text-xs {
  font-size: 11px;
}

.text-gray-500 {
  color: var(--text-3);
}

.font-medium {
  font-weight: 500;
}

.flex {
  display: flex;
}

.items-center {
  align-items: center;
}

.justify-between {
  justify-content: space-between;
}

.gap-2 {
  gap: 8px;
}

.gap-4 {
  gap: 16px;
}

.ml-1 {
  margin-left: 4px;
}

.state-distribution {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.state-bar-item {
  display: flex;
  align-items: center;
  gap: 16px;
}

.state-label {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 120px;
}

.state-count {
  font-weight: 500;
  color: var(--text-1);
}

.state-bar {
  flex: 1;
  height: 20px;
  background: var(--fill-3);
  border-radius: 4px;
  overflow: hidden;
}

.state-bar-fill {
  height: 100%;
  border-radius: 4px;
  transition: width 0.3s ease;
}
</style>
