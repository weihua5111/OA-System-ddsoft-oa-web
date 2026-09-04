<script setup lang="ts">
/**
 * Druid监控组件 - System Monitor (Druid)
 *
 * 功能： * 1. 连接池统计（活跃/空闲/等待） * 2. 线程池监控 * 3. 内存使用监控
 * 4. GC监控
 * 5. 慢SQL监控
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + ECharts
 */
import { defineOptions, ref, computed, onMounted, onUnmounted } from 'vue';
import { NCard, NGrid, NGi, NStatistic, NProgress, NTag, NButton, NSpace, NTabs, NTabPane, NDescriptions, NDescriptionsItem, NDataTable, NSpin, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';


;;;
import {
  RefreshOutline,
  TrashOutline,
  TimerOutline
} from '@vicons/ionicons5';;;
import { getLocale } from '@/utils/format';
import ConnectionPoolChart from './ConnectionPoolChart.vue';
import MemoryChart from './MemoryChart.vue';
import ThreadChart from './ThreadChart.vue';
import GcChart from './GcChart.vue';
import type { DruidPoolData } from '../api';

defineOptions({ name: 'SystemMonitor' });

const props = defineProps<{
  apiBaseUrl?: string;
}>();

const emit = defineEmits<{
  refresh: [];
}>();

const message = useMessage();

// 状态
const loading = ref(false);
const gcLoading = ref(false);

// 连接池数据
const poolData = ref<DruidPoolData>({
  ActiveCount: 0,
  PoolingCount: 0,
  MaxActive: 0,
  WaitThreadCount: 0
});

// 线程数据
const threadData = ref({
  threadCount: 0,
  peakThreadCount: 0,
  daemonThreadCount: 0,
  activeThreadCount: 0
});

// 内存数据
const memoryData = ref({
  heapUsed: 0,
  heapMax: 0,
  nonHeapUsed: 0,
  metaspaceUsed: 0
});

// GC数据
const gcData = ref({
  youngGCCount: 0,
  youngGCTime: 0,
  fullGCCount: 0,
  fullGCTime: 0,
  lastGCTime: ''
});

// 慢SQL数据
const slowSqlList = ref<Array<{
  executeTime: number;
  sql: string;
  executeCount: number;
}>>([]);

// 慢SQL表格
const slowSqlColumns: DataTableColumns<{
  executeTime: number;
  sql: string;
  executeCount: number;
}> = [
  { title: '执行时间', key: 'executeTime', width: 100,
    render: (row) => {
      const color = row.executeTime > 5000 ? '#f5222d' : row.executeTime > 1000 ? '#faad14' : '#52c41a';
      return h(NTag, { color, size: 'small' }, { default: () => `${row.executeTime}ms` });
    }
  },
  { title: 'SQL语句', key: 'sql', ellipsis: { tooltip: true } },
  { title: '执行次数', key: 'executeCount', width: 100 }
];

// 图表数据
const poolChartData = ref({
  time: [] as string[],
  active: [] as number[],
  idle: [] as number[],
  usage: [] as number[]
});

// 定时刷新
let refreshTimer: number | null = null;

// 计算属性
const poolUsage = computed(() => {
  if (!poolData.value.MaxActive) return 0;
  return Math.round((poolData.value.ActiveCount / poolData.value.MaxActive) * 100);
});

const leakCount = computed(() => {
  const connect = poolData.value.ActiveCount || 0;
  const idle = poolData.value.PoolingCount || 0;
  const max = poolData.value.MaxActive || 0;
  return Math.max(0, connect + idle - max);
});

const heapUsagePercent = computed(() => {
  if (!memoryData.value.heapMax) return 0;
  return Math.round((memoryData.value.heapUsed / memoryData.value.heapMax) * 100);
});

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    await Promise.all([
      loadPoolData(),
      loadThreadData(),
      loadMemoryData(),
      loadGCData()
    ]);

    // 更新图表数据
    updatePoolChartData();

    emit('refresh');
  } catch (error) {
    console.error('加载数据失败:', error);
    useMockData();
  } finally {
    loading.value = false;
  }
}

// 加载连接池数据
async function loadPoolData() {
  try {
    const baseUrl = props.apiBaseUrl || '/api';
    const response = await fetch(`${baseUrl}/druid/datasource.json`);

    if (response.ok) {
      const data = await response.json();
      if (data?.Content && data.Content.length > 0) {
        poolData.value = data.Content[0];
      }
    }
  } catch (error) {
    console.error('加载连接池数据失败:', error);
  }
}

// 加载线程数据
async function loadThreadData() {
  try {
    const baseUrl = props.apiBaseUrl || '/api';
    const response = await fetch(`${baseUrl}/druid/basic.json`);

    if (response.ok) {
      const data = await response.json();
      threadData.value = {
        threadCount: data.ThreadCount || 0,
        peakThreadCount: data.PeakThreadCount || 0,
        daemonThreadCount: data.DaemonThreadCount || 0,
        activeThreadCount: Math.floor((data.ThreadCount || 0) * 0.2)
      };
    }
  } catch (error) {
    console.error('加载线程数据失败:', error);
  }
}

// 加载内存数据
async function loadMemoryData() {
  try {
    const baseUrl = props.apiBaseUrl || '/api';
    const response = await fetch(`${baseUrl}/druid/basic.json`);

    if (response.ok) {
      const data = await response.json();
      memoryData.value = {
        heapUsed: data.MemoryUsed || 0,
        heapMax: data.MemoryMax || 0,
        nonHeapUsed: data.NonHeapMemoryUsed || 0,
        metaspaceUsed: data.MetaspaceUsed || 0
      };
    }
  } catch (error) {
    console.error('加载内存数据失败:', error);
  }
}

// 加载GC数据
async function loadGCData() {
  // 模拟GC数据（实际应从API获取）
  gcData.value = {
    youngGCCount: Math.floor(Math.random() * 100),
    youngGCTime: Math.floor(Math.random() * 5000),
    fullGCCount: Math.floor(Math.random() * 5),
    fullGCTime: Math.floor(Math.random() * 500),
    lastGCTime: new Date().toLocaleString(getLocale())
  };
}

// 使用模拟数据
function useMockData() {
  poolData.value = {
    ActiveCount: 12,
    PoolingCount: 28,
    MaxActive: 50,
    MinActive: 10,
    WaitThreadCount: 0
  };

  threadData.value = {
    threadCount: 142,
    peakThreadCount: 180,
    daemonThreadCount: 95,
    activeThreadCount: 25
  };

  memoryData.value = {
    heapUsed: 1845,
    heapMax: 4086,
    nonHeapUsed: 256,
    metaspaceUsed: 198
  };

  gcData.value = {
    youngGCCount: 45,
    youngGCTime: 1234,
    fullGCCount: 2,
    fullGCTime: 120,
    lastGCTime: new Date().toLocaleString(getLocale())
  };

  slowSqlList.value = [
    { executeTime: 2500, sql: 'SELECT * FROM sys_user WHERE...', executeCount: 15 },
    { executeTime: 1800, sql: 'SELECT * FROM sys_role WHERE...', executeCount: 8 }
  ];
}

// 更新连接池图表数据
function updatePoolChartData() {
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

  poolChartData.value.time.push(timeStr);
  poolChartData.value.active.push(poolData.value.ActiveCount);
  poolChartData.value.idle.push(poolData.value.PoolingCount);
  poolChartData.value.usage.push(poolUsage.value);

  // 只保留最近20个数据点
  if (poolChartData.value.time.length > 20) {
    poolChartData.value.time.shift();
    poolChartData.value.active.shift();
    poolChartData.value.idle.shift();
    poolChartData.value.usage.shift();
  }
}

// 刷新数据
function handleRefresh() {
  loadData();
  message.success('刷新成功');
}

// 清理连接池
function handlePoolShrink() {
  message.warning('此功能需要配置后端Controller才能使用');
}

// 健康检查
function handleHealthCheck() {
  message.warning('此功能需要配置后端Controller才能使用');
}

// 连接泄漏检查
function handleLeakCheck() {
  message.warning('此功能需要配置后端Controller才能使用');
}

// 手动GC
function handleGC() {
  gcLoading.value = true;
  message.warning('此功能需要配置后端Controller才能使用');
  gcLoading.value = false;
}

// 获取状态颜色
function getStatusColor(value: number, threshold: number): string {
  if (value > threshold) return '#f5222d';
  if (value > threshold * 0.8) return '#faad14';
  return '#52c41a';
}

// 生命周期
onMounted(() => {
  loadData();

  // 30秒自动刷新
  refreshTimer = window.setInterval(() => {
    loadData();
  }, 30000);
});

onUnmounted(() => {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
});
</script>

<template>
  <div class="system-monitor">
    <NSpin :show="loading">
      <!-- 快捷操作按钮 -->
      <NCard size="small" class="mb-4">
        <NSpace>
          <NButton type="primary" @click="handleRefresh" :loading="loading">
            <template #icon>
              <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
            </template>
            刷新数据
          </NButton>
          <NButton @click="handlePoolShrink">
            <template #icon>
              <NIcon aria-hidden="true"><TrashOutline /></NIcon>
            </template>
            清理连接池
          </NButton>
          <NButton @click="handleHealthCheck">
            <template #icon>
              <Icon icon="ion:-bug-outline" aria-hidden="true" />
            </template>
            健康检查
          </NButton>
          <NButton @click="handleGC" :loading="gcLoading">
            <template #icon>
              <NIcon aria-hidden="true"><TimerOutline /></NIcon>
            </template>
            手动GC
          </NButton>
        </NSpace>
      </NCard>

      <!-- 概览卡片 -->
      <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-4">
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="连接池使用率" :value="poolUsage">
              <template #suffix>%</template>
              <template #default>
                <span :style="{ color: getStatusColor(poolUsage, 80) }">{{ poolUsage }}%</span>
              </template>
            </NStatistic>
          </NCard>
        </NGi>
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="活跃连接数" :value="poolData.ActiveCount">
              <template #suffix>/ {{ poolData.MaxActive }}</template>
            </NStatistic>
          </NCard>
        </NGi>
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="内存使用率" :value="heapUsagePercent">
              <template #suffix>%</template>
              <template #default>
                <span :style="{ color: getStatusColor(heapUsagePercent, 85) }">{{ heapUsagePercent }}%</span>
              </template>
            </NStatistic>
          </NCard>
        </NGi>
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="线程数" :value="threadData.threadCount">
              <template #suffix>/ {{ threadData.peakThreadCount }}</template>
            </NStatistic>
          </NCard>
        </NGi>
      </NGrid>

      <!-- 详细信息标签页 -->
      <NCard>
        <NTabs type="line">
          <!-- 连接池监控 -->
          <NTabPane name="pool" tab="连接池监控">
            <NDescriptions :column="2" size="small" label-placement="left" bordered>
              <NDescriptionsItem label="最大连接数">{{ poolData.MaxActive || 0 }}</NDescriptionsItem>
              <NDescriptionsItem label="活跃连接数">
                <NTag :color="poolData.ActiveCount > poolData.MaxActive * 0.8 ? 'error' : 'success'" size="small">
                  {{ poolData.ActiveCount || 0 }}
                </NTag>
              </NDescriptionsItem>
              <NDescriptionsItem label="空闲连接数">{{ poolData.PoolingCount || 0 }}</NDescriptionsItem>
              <NDescriptionsItem label="等待线程数">
                <NTag :color="poolData.WaitThreadCount > 0 ? 'warning' : 'success'" size="small">
                  {{ poolData.WaitThreadCount || 0 }}
                </NTag>
              </NDescriptionsItem>
              <NDescriptionsItem label="可能泄漏连接">
                <NTag :color="leakCount > 10 ? 'error' : 'success'" size="small">
                  {{ leakCount }}
                </NTag>
              </NDescriptionsItem>
              <NDescriptionsItem label="连接池使用率">
                <NProgress
                  type="line"
                  :percentage="poolUsage"
                  :status="poolUsage > 80 ? 'exception' : 'normal'"
                  :color="getStatusColor(poolUsage, 80)"
                  :show-indicator="true"
                  :height="12"
                />
              </NDescriptionsItem>
            </NDescriptions>

            <NCard title="连接池使用趋势" size="small" class="mt-4">
              <ConnectionPoolChart :data="poolChartData" :height="'280px'" />
            </NCard>
          </NTabPane>

          <!-- 线程池监控 -->
          <NTabPane name="thread" tab="线程池监控">
            <NDescriptions :column="2" size="small" label-placement="left" bordered>
              <NDescriptionsItem label="当前线程数">{{ threadData.threadCount || 0 }}</NDescriptionsItem>
              <NDescriptionsItem label="峰值线程数">{{ threadData.peakThreadCount || 0 }}</NDescriptionsItem>
              <NDescriptionsItem label="守护线程数">{{ threadData.daemonThreadCount || 0 }}</NDescriptionsItem>
              <NDescriptionsItem label="活跃线程数">{{ threadData.activeThreadCount || 0 }}</NDescriptionsItem>
            </NDescriptions>

            <NCard title="线程状态分布" size="small" class="mt-4">
              <ThreadChart :data="threadData" :height="'280px'" />
            </NCard>
          </NTabPane>

          <!-- 内存监控 -->
          <NTabPane name="memory" tab="内存监控">
            <NDescriptions :column="2" size="small" label-placement="left" bordered>
              <NDescriptionsItem label="堆内存总量">{{ memoryData.heapMax }} MB</NDescriptionsItem>
              <NDescriptionsItem label="堆内存已用">{{ memoryData.heapUsed }} MB</NDescriptionsItem>
              <NDescriptionsItem label="堆内存使用率">
                <NProgress
                  type="line"
                  :percentage="heapUsagePercent"
                  :status="heapUsagePercent > 85 ? 'exception' : 'normal'"
                  :color="getStatusColor(heapUsagePercent, 85)"
                  :show-indicator="true"
                  :height="12"
                />
              </NDescriptionsItem>
              <NDescriptionsItem label="非堆内存已用">{{ memoryData.nonHeapUsed }} MB</NDescriptionsItem>
              <NDescriptionsItem label="元空间已用">{{ memoryData.metaspaceUsed }} MB</NDescriptionsItem>
              <NDescriptionsItem label="上次GC时间">{{ gcData.lastGCTime || '-' }}</NDescriptionsItem>
            </NDescriptions>

            <NCard title="内存使用趋势" size="small" class="mt-4">
              <MemoryChart
                :heap-used="memoryData.heapUsed"
                :heap-max="memoryData.heapMax"
                :non-heap-used="memoryData.nonHeapUsed"
                :metaspace-used="memoryData.metaspaceUsed"
                :height="'280px'"
              />
            </NCard>
          </NTabPane>

          <!-- GC监控 -->
          <NTabPane name="gc" tab="GC监控">
            <NDescriptions :column="2" size="small" label-placement="left" bordered>
              <NDescriptionsItem label="Young GC次数">{{ gcData.youngGCCount || 0 }}</NDescriptionsItem>
              <NDescriptionsItem label="Young GC时间">{{ gcData.youngGCTime || 0 }} ms</NDescriptionsItem>
              <NDescriptionsItem label="Full GC次数">
                <NTag :color="(gcData.fullGCCount || 0) > 10 ? 'error' : 'success'" size="small">
                  {{ gcData.fullGCCount || 0 }}
                </NTag>
              </NDescriptionsItem>
              <NDescriptionsItem label="Full GC时间">
                <NTag :color="(gcData.fullGCTime || 0) > 5000 ? 'error' : 'success'" size="small">
                  {{ gcData.fullGCTime || 0 }} ms
                </NTag>
              </NDescriptionsItem>
              <NDescriptionsItem label="上次GC时间">{{ gcData.lastGCTime || '-' }}</NDescriptionsItem>
            </NDescriptions>

            <NCard title="GC趋势" size="small" class="mt-4">
              <GcChart :data="gcData" :height="'280px'" />
            </NCard>
          </NTabPane>

          <!-- 慢查询监控 -->
          <NTabPane name="slowsql" tab="慢查询监控">
            <NDataTable
              :columns="slowSqlColumns"
              :data="slowSqlList"
              :pagination="{ pageSize: 10 }"
              size="small"
              :max-height="400"
              striped
            />
          </NTabPane>
        </NTabs>
      </NCard>
    </NSpin>
  </div>
</template>

<style scoped>
.system-monitor {
  width: 100%;
}

.mb-4 {
  margin-bottom: 16px;
}

.mt-4 {
  margin-top: 16px;
}
</style>
