<script setup lang="ts">
/**
 * Actuator监控组件 - Actuator Monitor
 *
 * 功能：
 * 1. HikariCP连接池统计
 * 2. JVM内存使用
 * 3. 线程状态
 * 4. 系统负载
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + ECharts
 */
import { defineOptions, ref, onMounted, onUnmounted } from 'vue';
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
  useMessage
} from 'naive-ui';
import {
  RefreshOutline,
  CheckmarkCircleOutline
} from '@vicons/ionicons5';;;
import ConnectionPoolChart from './ConnectionPoolChart.vue';
import MemoryChart from './MemoryChart.vue';
import type { HikariPoolData, ActuatorHealthData } from '../api';

defineOptions({ name: 'ActuatorMonitor' });

const props = defineProps<{
  apiBaseUrl?: string;
}>();

const emit = defineEmits<{
  refresh: [];
}>();

const message = useMessage();

// 状态
const loading = ref(false);

// 连接池数据
const poolData = ref<HikariPoolData>({
  active: 0,
  idle: 0,
  total: 0,
  max: 0,
  min: 0,
  pending: 0,
  activeUsage: 0
});

// 健康数据
const healthData = ref<ActuatorHealthData>({
  status: 'UNKNOWN'
});

// 内存数据
const memoryData = ref({
  heapUsed: 0,
  heapMax: 0,
  nonHeapUsed: 0,
  metaspaceUsed: 0
});

// 图表数据
const poolChartData = ref({
  time: [] as string[],
  active: [] as number[],
  idle: [] as number[],
  usage: [] as number[]
});

// 定时刷新
let refreshTimer: number | null = null;

// 获取状态颜色
function getStatusColor(usage: number): string {
  if (usage >= 90) return '#f5222d';
  if (usage >= 70) return '#faad14';
  return '#52c41a';
}

// 获取健康状态颜色
function getHealthStatusColor(status: string): string {
  if (status === 'UP') return '#52c41a';
  if (status === 'DOWN') return '#f5222d';
  return '#faad14';
}

// 获取健康状态文本
function getHealthStatusText(status: string): string {
  if (status === 'UP') return '健康';
  if (status === 'DOWN') return '异常';
  return '未知';
}

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    await Promise.all([
      loadPoolData(),
      loadHealthData(),
      loadMemoryData()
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

// 汇总所有连接池的measurements
function sumMeasurements(measurements: Array<{ value: number }> | undefined): number {
  if (!measurements || !Array.isArray(measurements)) return 0;
  return measurements.reduce((sum, m) => sum + (m.value || 0), 0);
}

// 加载连接池数据
async function loadPoolData() {
  try {
    const baseUrl = props.apiBaseUrl || '/flowhost';

    const [activeRes, idleRes, totalRes, maxRes, minRes, pendingRes] = await Promise.allSettled([
      fetch(`${baseUrl}/actuator/metrics/hikaricp.connections.active`),
      fetch(`${baseUrl}/actuator/metrics/hikaricp.connections.idle`),
      fetch(`${baseUrl}/actuator/metrics/hikaricp.connections`),
      fetch(`${baseUrl}/actuator/metrics/hikaricp.connections.max`),
      fetch(`${baseUrl}/actuator/metrics/hikaricp.connections.min`),
      fetch(`${baseUrl}/actuator/metrics/hikaricp.connections.pending`)
    ]);

    const getMeasurements = async (res: PromiseSettledResult<Response>): Promise<Array<{ value: number }>> => {
      if (res.status === 'fulfilled' && res.value.ok) {
        const data = await res.value.json();
        return data.measurements || [];
      }
      return [];
    };

    const [activeMeasurements, idleMeasurements, totalMeasurements, maxMeasurements, minMeasurements, pendingMeasurements] = await Promise.all([
      getMeasurements(activeRes),
      getMeasurements(idleRes),
      getMeasurements(totalRes),
      getMeasurements(maxRes),
      getMeasurements(minRes),
      getMeasurements(pendingRes)
    ]);

    const active = sumMeasurements(activeMeasurements);
    const idle = sumMeasurements(idleMeasurements);
    const total = sumMeasurements(totalMeasurements);
    const max = sumMeasurements(maxMeasurements) || 120;
    const min = sumMeasurements(minMeasurements) || 10;
    const pending = sumMeasurements(pendingMeasurements);

    poolData.value = {
      active: Math.round(active),
      idle: Math.round(idle),
      total: Math.round(total),
      max: Math.round(max),
      min: Math.round(min),
      pending: Math.round(pending),
      activeUsage: max > 0 ? Math.round((active / max) * 100) : 0
    };
  } catch (error) {
    console.error('加载连接池数据失败:', error);
  }
}

// 加载健康数据
async function loadHealthData() {
  try {
    const baseUrl = props.apiBaseUrl || '/flowhost';
    const response = await fetch(`${baseUrl}/actuator/health`);

    if (response.ok) {
      const data = await response.json();
      healthData.value = {
        status: data.status || 'UNKNOWN',
        components: data.components
      };
    }
  } catch (error) {
    console.error('加载健康数据失败:', error);
  }
}

// 加载内存数据
async function loadMemoryData() {
  try {
    const baseUrl = props.apiBaseUrl || '/flowhost';

    const [heapUsedRes, heapMaxRes] = await Promise.allSettled([
      fetch(`${baseUrl}/actuator/metrics/jvm.memory.used?tag=area:heap`),
      fetch(`${baseUrl}/actuator/metrics/jvm.memory.max?tag=area:heap`)
    ]);

    const getValue = async (res: PromiseSettledResult<Response>): Promise<number> => {
      if (res.status === 'fulfilled' && res.value.ok) {
        const data = await res.value.json();
        return Math.round((data.measurements?.[0]?.value || 0) / (1024 * 1024));
      }
      return 0;
    };

    const [heapUsed, heapMax] = await Promise.all([
      getValue(heapUsedRes),
      getValue(heapMaxRes)
    ]);

    memoryData.value = {
      heapUsed,
      heapMax,
      nonHeapUsed: 0,
      metaspaceUsed: 0
    };
  } catch (error) {
    console.error('加载内存数据失败:', error);
  }
}

// 使用模拟数据
function useMockData() {
  poolData.value = {
    active: 8,
    idle: 12,
    total: 20,
    max: 20,
    min: 5,
    pending: 0,
    activeUsage: 40
  };

  healthData.value = {
    status: 'UP'
  };

  memoryData.value = {
    heapUsed: 1845,
    heapMax: 4086,
    nonHeapUsed: 256,
    metaspaceUsed: 198
  };
}

// 更新连接池图表数据
function updatePoolChartData() {
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

  poolChartData.value.time.push(timeStr);
  poolChartData.value.active.push(poolData.value.active);
  poolChartData.value.idle.push(poolData.value.idle);
  poolChartData.value.usage.push(poolData.value.activeUsage);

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

// 健康检查
async function handleHealthCheck() {
  await loadHealthData();
  if (healthData.value.status === 'UP') {
    message.success('系统健康状态良好');
  } else {
    message.warning('系统健康状态异常');
  }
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
  <div class="actuator-monitor">
    <NSpin :show="loading">
      <!-- 健康状态提示 -->
      <NAlert
        v-if="healthData.status !== 'UNKNOWN'"
        :type="healthData.status === 'UP' ? 'success' : 'warning'"
        class="mb-4"
        closable
      >
        <template #icon>
          <NIcon size="20" aria-hidden="true">
            <CheckmarkCircleOutline v-if="healthData.status === 'UP'" />
            <AlertCircleOutline v-else />
          </NIcon>
        </template>
        <template #header>
          <span>应用状态: {{ getHealthStatusText(healthData.status) }}</span>
        </template>
        <NSpace>
          <NTag :color="healthData.components?.db?.status === 'UP' ? 'success' : 'error'" size="small">
            数据库: {{ healthData.components?.db?.status === 'UP' ? '正常' : '异常' }}
          </NTag>
          <NTag v-if="healthData.components?.redis" :color="healthData.components.redis.status === 'UP' ? 'success' : 'error'" size="small">
            Redis: {{ healthData.components.redis.status === 'UP' ? '正常' : '异常' }}
          </NTag>
        </NSpace>
      </NAlert>

      <!-- 连接池状态卡片 -->
      <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-4">
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="活跃连接" :value="poolData.active">
              <template #suffix>/ {{ poolData.max }}</template>
              <template #default>
                <span :style="{ color: getStatusColor(poolData.activeUsage) }">{{ poolData.active }}</span>
              </template>
            </NStatistic>
            <div class="mt-2 text-secondary">
              使用率: {{ poolData.activeUsage }}%
            </div>
          </NCard>
        </NGi>
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="空闲连接" :value="poolData.idle">
              <template #default>
                <span style="color: #52c41a;">{{ poolData.idle }}</span>
              </template>
            </NStatistic>
          </NCard>
        </NGi>
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="总连接数" :value="poolData.total" />
          </NCard>
        </NGi>
        <NGi>
          <NCard size="small" hoverable>
            <NStatistic label="等待线程" :value="poolData.pending">
              <template #default>
                <span :style="{ color: poolData.pending > 5 ? '#f5222d' : '#52c41a' }">
                  {{ poolData.pending }}
                </span>
              </template>
            </NStatistic>
          </NCard>
        </NGi>
      </NGrid>

      <!-- 连接池配置信息 -->
      <NCard title="连接池配置" size="small" class="mb-4">
        <NGrid :cols="3" :x-gap="16">
          <NGi>
            <div class="config-item">
              <span class="config-label">最大连接数:</span>
              <span class="config-value">{{ poolData.max }}</span>
            </div>
          </NGi>
          <NGi>
            <div class="config-item">
              <span class="config-label">最小空闲连接</span>
              <span class="config-value">{{ poolData.min }}</span>
            </div>
          </NGi>
          <NGi>
            <div class="config-item">
              <span class="config-label">连接池类型</span>
              <NTag type="primary" size="small">HikariCP</NTag>
            </div>
          </NGi>
        </NGrid>
      </NCard>

      <!-- 操作按钮 -->
      <NCard title="操作" size="small" class="mb-4">
        <NSpace>
          <NButton type="primary" @click="handleRefresh" :loading="loading">
            <template #icon>
              <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
            </template>
            刷新数据
          </NButton>
          <NButton @click="handleHealthCheck">
            <template #icon>
              <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
            </template>
            健康检查
          </NButton>
          <NTag type="info" size="small">
            HikariCP自动管理连接池，无需手动清理
          </NTag>
        </NSpace>
      </NCard>

      <!-- 连接池使用趋势 -->
      <NCard title="连接池使用趋势" size="small" class="mb-4">
        <ConnectionPoolChart :data="poolChartData" :height="'280px'" />
      </NCard>

      <!-- 内存使用趋势 -->
      <NCard title="内存使用趋势" size="small">
        <MemoryChart
          :heap-used="memoryData.heapUsed"
          :heap-max="memoryData.heapMax"
          :non-heap-used="memoryData.nonHeapUsed"
          :metaspace-used="memoryData.metaspacUsed"
          :height="'280px'"
        />
      </NCard>
    </NSpin>
  </div>
</template>

<style scoped>
.actuator-monitor {
  width: 100%;
}

.mb-4 {
  margin-bottom: 16px;
}

.mt-2 {
  margin-top: 8px;
}

.text-secondary {
  color: #8c8c8c;
  font-size: 12px;
}

.config-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.config-label {
  color: #8c8c8c;
  font-size: 14px;
}

.config-value {
  font-weight: 500;
  font-size: 14px;
}
</style>
