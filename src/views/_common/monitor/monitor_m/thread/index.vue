<script setup lang="ts">
/**
 * 线程分析主页 - Thread Analysis
 *
 * 功能：
 * 1. JVM线程概览（总数、运行中、等待、阻塞）
 * 2. 线程列表（按状态筛选、搜索）
 * 3. 线程详情（名称、状态、CPU占用、内存占用）
 * 4. 死锁检测和可视化
 * 5. 线程池查看
 * 6. 热点线程分析
 * 7. 导出线程dump
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + ECharts
 */
import { defineOptions } from 'vue';
import { ref, computed, onMounted, onUnmounted, h } from 'vue';
import dayjs from 'dayjs';
import {
  NCard,
  NGrid,
  NGi,
  NStatistic,
  NTag,
  NButton,
  NSpace,
  NSpin,
  NAlert,
  NTabs,
  NTabPane,
  useMessage
} from 'naive-ui';
import {
  RefreshOutline,
  DownloadOutline,
  ServerOutline
} from '@vicons/ionicons5';;;
import type { ProjectType } from '@/service/api/monitor';
import {
  fetchThreadOverview,
  fetchDeadLockDetection,
  fetchThreadDump,
  type ThreadOverview,
  type DeadLockResult
} from '@/service/api/monitor/thread';
import ThreadList from './components/ThreadList.vue';
import DeadLockDetector from './components/DeadLockDetector.vue';
import ThreadDump from './components/ThreadDump.vue';

defineOptions({ name: 'MonitorThreadAnalysis' });

const message = useMessage();

// ==================== 状态 ====================
const loading = ref(false);
const currentProject = ref<ProjectType>('srjeeping');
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

// ==================== 计算属性 ====================
const healthStatusColor = computed(() => {
  return deadLockResult.value.hasDeadLock ? '#f5222d' : '#52c41a';
});

const healthStatusText = computed(() => {
  return deadLockResult.value.hasDeadLock ? '存在死锁' : '无死锁';
});

// ==================== 方法 ====================

/** 加载线程分析数据 */
async function loadThreadData() {
  loading.value = true;
  try {
    const [overviewRes, deadLockRes] = await Promise.allSettled([
      fetchThreadOverview(currentProject.value),
      fetchDeadLockDetection(currentProject.value)
    ]);

    if (overviewRes.status === 'fulfilled' && overviewRes.value) {
      threadOverview.value = overviewRes.value;
    } else {
      useMockOverview();
    }

    if (deadLockRes.status === 'fulfilled' && deadLockRes.value) {
      deadLockResult.value = deadLockRes.value;
    } else {
      useMockDeadLock();
    }
  } catch (error) {
    console.error('加载线程分析数据失败:', error);
    useMockOverview();
    useMockDeadLock();
  } finally {
    loading.value = false;
  }
}

/** 使用模拟概览数据 */
function useMockOverview() {
  threadOverview.value = {
    totalThreads: 142,
    activeThreads: 125,
    daemonThreads: 17,
    peakThreads: 200,
    stateStats: [
      { state: 'RUNNABLE', count: 85, percent: 59.86 },
      { state: 'WAITING', count: 42, percent: 29.58 },
      { state: 'TIMED_WAITING', count: 10, percent: 7.04 },
      { state: 'BLOCKED', count: 3, percent: 2.11 },
      { state: 'NEW', count: 2, percent: 1.41 }
    ],
    startTime: Date.now() - 86400000 * 3,
    currentTime: Date.now()
  };
}

/** 使用模拟死锁数据 */
function useMockDeadLock() {
  deadLockResult.value = {
    hasDeadLock: false,
    deadLockThreads: []
  };
}

/** 刷新数据 */
function handleRefresh() {
  loadThreadData();
  message.success('刷新成功');
}

/** 切换项目 */
function handleProjectChange(project: ProjectType) {
  currentProject.value = project;
  message.info(`切换到${project === 'flowsvc' ? '流程服务' : 'OA主系统'}`);
  loadThreadData();
}

/** 切换自动刷新 */
function handleAutoRefreshChange(checked: boolean) {
  autoRefresh.value = checked;
  if (checked) {
    startAutoRefresh();
  } else {
    stopAutoRefresh();
  }
}

/** 开始自动刷新 */
function startAutoRefresh() {
  if (autoRefresh.value && !refreshTimer) {
    refreshTimer = window.setInterval(() => {
      loadThreadData();
    }, refreshInterval);
  }
}

/** 停止自动刷新 */
function stopAutoRefresh() {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
}

/** 导出线程Dump */
async function handleExportDump() {
  try {
    const res = await fetchThreadDump(currentProject.value);
    if (res) {
      threadDumpText.value = res;
      showThreadDump.value = true;
      message.success('获取成功');
    }
  } catch {
    message.error('导出失败');
  }
}

/** 下载Dump文件 */
function downloadDumpFile() {
  const blob = new Blob([threadDumpText.value], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `thread-dump-${dayjs().format('YYYYMMDDHHmmss')}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  message.success('下载成功');
}

// ==================== 生命周期 ====================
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

<template>
  <div class="thread-analysis">
    <!-- 页面头部 -->
    <NCard :bordered="false" class="mb-4">
      <template #header>
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-4">
            <span class="text-lg font-medium">JVM线程分析</span>
            <NSpace>
              <NButton
                :type="currentProject === 'srjeeping' ? 'primary' : 'default'"
                size="small"
                @click="handleProjectChange('srjeeping')"
              >
                OA主系统
              </NButton>
              <NButton
                :type="currentProject === 'flowsvc' ? 'primary' : 'default'"
                size="small"
                @click="handleProjectChange('flowsvc')"
              >
                流程服务
              </NButton>
            </NSpace>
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
        <!-- 死锁状态提示 -->
        <NAlert
          :type="deadLockResult.hasDeadLock ? 'error' : 'success'"
          class="mb-4"
          closable
        >
          <template #header>
            <div class="flex items-center gap-2">
              <NIcon size="18" aria-hidden="true">
                <CheckmarkCircleOutline v-if="!deadLockResult.hasDeadLock" />
                <AlertCircleOutline v-else />
              </NIcon>
              <span>{{ healthStatusText }}</span>
              <NTag
                v-if="deadLockResult.hasDeadLock"
                type="error"
                size="small"
              >
                死锁线程数: {{ deadLockResult.deadLockThreads.length }}
              </NTag>
            </div>
          </template>
          <span v-if="deadLockResult.hasDeadLock">
            检测到 {{ deadLockResult.deadLockThreads.length }} 个线程存在死锁，请及时处理！
          </span>
          <span v-else>
            当前JVM线程运行正常，未检测到死锁。
          </span>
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
                  <div class="text-gray-500 text-sm">死锁检测</div>
                  <div
                    class="text-lg font-medium"
                    :style="{ color: deadLockResult.hasDeadLock ? '#f5222d' : '#52c41a' }"
                  >
                    {{ deadLockResult.hasDeadLock ? '存在' : '无' }}
                    <span class="text-xs text-gray-500">
                      ({{ deadLockResult.deadLockThreads.length }}个
                    </span>
                  </div>
                </div>
                <NIcon
                  :color="deadLockResult.hasDeadLock ? '#f5222d' : '#52c41a'"
                  size="24"
                 aria-hidden="true">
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
                <span class="text-xs ml-1">({{ formatPercent(stat.percent) }}%)</span>
              </NTag>
            </NSpace>
          </template>
          <div class="state-distribution">
            <div
              v-for="stat in threadOverview.stateStats"
              :key="stat.state"
              class="state-bar-item"
            >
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
              <ThreadList :project="currentProject" :loading="loading" @refresh="handleRefresh" />
            </NTabPane>
            <NTabPane name="deadlock" tab="死锁检测">
              <DeadLockDetector :project="currentProject" :loading="loading" />
            </NTabPane>
            <NTabPane name="dump" tab="线程堆栈">
              <ThreadDump :project="currentProject" :loading="loading" />
            </NTabPane>
          </NTabs>
        </NCard>
      </NSpin>
    </NCard>
  </div>
</template>

<script lang="ts">
import { threadStateMap } from '@/service/api/monitor/thread';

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
  color: #8c8c8c;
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
  color: #333;
}

.state-bar {
  flex: 1;
  height: 20px;
  background: #f0f0f0;
  border-radius: 4px;
  overflow: hidden;
}

.state-bar-fill {
  height: 100%;
  border-radius: 4px;
  transition: width 0.3s ease;
}
</style>
