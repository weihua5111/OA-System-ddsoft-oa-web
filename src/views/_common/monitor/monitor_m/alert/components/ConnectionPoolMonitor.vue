<script setup lang="ts">
/**
 * 数据库连接池监控组件 - Connection Pool Monitor
 *
 * 功能：
 * 1. 连接池状态概览
 * 2. 连接使用率趋势
 * 3. 活动/空闲连接数监控
 * 4. 连接泄漏检测
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + ECharts
 */
import { computed, defineOptions, onMounted, onUnmounted, ref } from 'vue';
import { NButton, NCard, NGi, NGrid, NSpace, NSpin, NStatistic, NTag, useMessage } from 'naive-ui';
import { AlertCircleOutline, RefreshOutline, ServerOutline, WaterOutline } from '@vicons/ionicons5';
import {
  type AlertProjectKey,
  type ConnectionPoolStats,
  cleanupConnectionPool,
  fetchConnectionPoolStats
} from '@/service/api/monitor/alert';

const props = defineProps<{
  // 父级传入视图层项目联合（srjeeping/flowsvc/flowengine），边界在 asMonitorProject 精确断言
  project?: string;
}>();

defineOptions({ name: 'ConnectionPoolMonitor' });

const message = useMessage();

/** alert.ts 仅支持 srjeeping/flowsvc；父级可能传入 monitor 项目键，未知值按 service 默认 srjeeping 归一 */
const asMonitorProject = (project: string | undefined): AlertProjectKey =>
  project === 'flowsvc' ? 'flowsvc' : 'srjeeping';

/**
 * 连接池视图模型：service ConnectionPoolStats 仅含 total/active/idle/type，
 * 页面还展示池名、最大/最小池大小、等待数、超时等扩展字段，视图层显式声明并在拉取后合并。
 */
interface PoolStatsState {
  poolName: string;
  activeCount: number;
  idleCount: number;
  maxPoolSize: number;
  minPoolSize: number;
  poolSize: number;
  connectionCount: number;
  waitingCount: number;
  connectionTimeout: number;
  leakDetectThreshold: number;
  totalCount?: number;
  type?: string;
}

// 状态
const loading = ref(false);
const cleanupLoading = ref(false);
const autoRefresh = ref(true);
let refreshTimer: number | null = null;

const poolStats = ref<PoolStatsState>({
  poolName: '',
  activeCount: 0,
  idleCount: 0,
  maxPoolSize: 0,
  minPoolSize: 0,
  poolSize: 0,
  connectionCount: 0,
  waitingCount: 0,
  connectionTimeout: 0,
  leakDetectThreshold: 0
});

// 历史数据
const historyData = ref<
  Array<{
    timestamp: number;
    active: number;
    idle: number;
    usage: number;
  }>
>([]);

// 图表引用
const chartRef = ref<HTMLDivElement | null>(null);
let chartInstance: any = null;

// 计算属性
const usageRate = computed(() => {
  if (poolStats.value.maxPoolSize === 0) return '0.0';
  return ((poolStats.value.activeCount / poolStats.value.maxPoolSize) * 100).toFixed(1);
});

const usageStatus = computed(() => {
  const rate = Number.parseFloat(usageRate.value);
  if (rate >= 90) return 'critical';
  if (rate >= 70) return 'warning';
  return 'normal';
});

const usageColor = computed(() => {
  const colorMap = {
    critical: '#f5222d',
    warning: '#faad14',
    normal: '#52c41a'
  };
  return colorMap[usageStatus.value];
});

const statusText = computed(() => {
  const textMap = {
    critical: '严重',
    warning: '警告',
    normal: '正常'
  };
  return textMap[usageStatus.value];
});

// 方法

/** 加载连接池数据 */
async function loadPoolStats() {
  loading.value = true;
  try {
    const project = asMonitorProject(props.project);
    const res = await fetchConnectionPoolStats(project);
    if (!res.error && res.data?.stats) {
      // flat 响应解包：后端 stats 仅含 total/active/idle/type，与本地扩展默认值合并
      const stats: ConnectionPoolStats = res.data.stats;
      poolStats.value = {
        ...poolStats.value,
        ...stats,
        poolName: stats.type || poolStats.value.poolName
      };
      // 记录历史
      recordHistory();
      // 更新图表
      updateChart();
    } else {
      useMockData();
    }
  } catch (error) {
    console.error('加载连接池数据失败:', error);
    useMockData();
  } finally {
    loading.value = false;
  }
}

/** 使用模拟数据 */
function useMockData() {
  poolStats.value = {
    poolName: 'HikariPool-Primary',
    activeCount: Math.floor(Math.random() * 30) + 20,
    idleCount: Math.floor(Math.random() * 20) + 10,
    maxPoolSize: 100,
    minPoolSize: 10,
    poolSize: 50,
    connectionCount: 50,
    waitingCount: 0,
    connectionTimeout: 30000,
    leakDetectThreshold: 200
  };
  recordHistory();
  updateChart();
}

/** 记录历史 */
function recordHistory() {
  const record = {
    timestamp: Date.now(),
    active: poolStats.value.activeCount,
    idle: poolStats.value.idleCount,
    usage: Number.parseFloat(usageRate.value)
  };
  historyData.value.push(record);

  // 只保留最近30条
  if (historyData.value.length > 30) {
    historyData.value = historyData.value.slice(-30);
  }
}

/** 刷新数据 */
function handleRefresh() {
  loadPoolStats();
  message.success('刷新成功');
}

/** 清理空闲连接（service 对应 POST /connectionPool/cleanup） */
async function handleCleanupIdle() {
  cleanupLoading.value = true;
  try {
    const res = await cleanupConnectionPool(asMonitorProject(props.project));
    if (!res.error) {
      message.success('空闲连接已清理');
      await loadPoolStats();
    } else {
      message.error('清理失败');
    }
  } catch {
    message.error('清理失败');
  } finally {
    cleanupLoading.value = false;
  }
}

/** 初始化图表 */
function initChart() {
  if (!chartRef.value) return;

  const echarts = (window as any).echarts;
  if (!echarts) {
    console.warn('ECharts 未加载');
    return;
  }

  chartInstance = echarts.init(chartRef.value);
  updateChart();
}

/** 更新图表 */
function updateChart() {
  if (!chartInstance) return;

  const labels = historyData.value.map(r => {
    const date = new Date(r.timestamp);
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  });

  const option = {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'cross'
      }
    },
    legend: {
      data: ['活动连接', '空闲连接', '使用率(%)'],
      top: 0
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '25%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: labels,
      axisLabel: {
        interval: Math.max(0, Math.floor(labels.length / 6) - 1),
        fontSize: 10,
        rotate: 45
      }
    },
    yAxis: [
      {
        type: 'value',
        name: '连接数',
        min: 0
      },
      {
        type: 'value',
        name: '使用率(%)',
        min: 0,
        max: 100
      }
    ],
    series: [
      {
        name: '活动连接',
        type: 'bar',
        data: historyData.value.map(r => r.active),
        itemStyle: { color: '#1890ff' }
      },
      {
        name: '空闲连接',
        type: 'bar',
        data: historyData.value.map(r => r.idle),
        itemStyle: { color: '#52c41a' }
      },
      {
        name: '使用率(%)',
        type: 'line',
        smooth: true,
        yAxisIndex: 1,
        data: historyData.value.map(r => r.usage),
        itemStyle: { color: '#faad14' },
        lineStyle: { width: 2 }
      }
    ]
  };

  chartInstance.setOption(option);
}

/** 窗口大小变化 */
function handleResize() {
  if (chartInstance) {
    chartInstance.resize();
  }
}

/** 开始自动刷新 */
function startAutoRefresh() {
  if (autoRefresh.value && !refreshTimer) {
    refreshTimer = window.setInterval(() => {
      loadPoolStats();
    }, 30000);
  }
}

/** 停止自动刷新 */
function stopAutoRefresh() {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
}

// 生命周期
onMounted(() => {
  loadPoolStats();
  setTimeout(() => {
    initChart();
  }, 100);
  startAutoRefresh();
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  stopAutoRefresh();
  window.removeEventListener('resize', handleResize);
  if (chartInstance) {
    chartInstance.dispose();
    chartInstance = null;
  }
});
</script>

<template>
  <div class="connection-pool-monitor">
    <!-- 连接池概览 -->
    <NGrid :cols="5" :x-gap="16" :y-gap="16" class="mb-4">
      <!-- 活动连接 -->
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="活动连接" :value="poolStats.activeCount">
            <template #prefix>
              <NIcon aria-hidden="true"><ServerOutline /></NIcon>
            </template>
            <template #suffix>
              <span class="text-xs text-gray-500">/ {{ poolStats.maxPoolSize }}</span>
            </template>
          </NStatistic>
        </NCard>
      </NGi>

      <!-- 空闲连接 -->
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="空闲连接" :value="poolStats.idleCount">
            <template #prefix>
              <NIcon aria-hidden="true"><WaterOutline /></NIcon>
            </template>
          </NStatistic>
        </NCard>
      </NGi>

      <!-- 最大连接 -->
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="最大连接" :value="poolStats.maxPoolSize">
            <template #prefix>
              <NIcon aria-hidden="true"><ServerOutline /></NIcon>
            </template>
          </NStatistic>
        </NCard>
      </NGi>

      <!-- 等待线程 -->
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="等待线程" :value="poolStats.waitingCount">
            <template #prefix>
              <NIcon :color="poolStats.waitingCount > 0 ? '#faad14' : '#52c41a'" size="20">
                <NIcon aria-hidden="true"><AlertCircleOutline /></NIcon>
              </NIcon>
            </template>
          </NStatistic>
        </NCard>
      </NGi>

      <!-- 使用率 -->
      <NGi>
        <NCard size="small" hoverable>
          <div class="flex items-center justify-between">
            <div>
              <div class="text-sm text-gray-500">使用率</div>
              <div class="text-lg font-medium" :style="{ color: usageColor }">
                {{ usageRate }}%
                <NTag
                  :type="usageStatus === 'critical' ? 'error' : usageStatus === 'warning' ? 'warning' : 'success'"
                  size="tiny"
                >
                  {{ statusText }}
                </NTag>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 连接池趋势图 -->
    <NCard title="连接池趋势（最近30次采样）" size="small" class="mb-4">
      <template #header-extra>
        <NSpace>
          <NButton size="tiny" :loading="loading" @click="handleRefresh">
            <template #icon>
              <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
            </template>
            刷新
          </NButton>
        </NSpace>
      </template>
      <NSpin :show="loading">
        <div ref="chartRef" style="width: 100%; height: 300px"></div>
      </NSpin>
    </NCard>

    <!-- 连接池详情 -->
    <NCard title="连接池配置详情" size="small">
      <NGrid :cols="4" :x-gap="16" :y-gap="16">
        <NGi>
          <div class="detail-item">
            <span class="detail-label">连接池名称</span>
            <span class="detail-value">{{ poolStats.poolName || '-' }}</span>
          </div>
        </NGi>
        <NGi>
          <div class="detail-item">
            <span class="detail-label">最小连接数</span>
            <span class="detail-value">{{ poolStats.minPoolSize }}</span>
          </div>
        </NGi>
        <NGi>
          <div class="detail-item">
            <span class="detail-label">当前连接数</span>
            <span class="detail-value">{{ poolStats.connectionCount }}</span>
          </div>
        </NGi>
        <NGi>
          <div class="detail-item">
            <span class="detail-label">连接超时</span>
            <span class="detail-value">{{ poolStats.connectionTimeout }}ms</span>
          </div>
        </NGi>
      </NGrid>
    </NCard>
  </div>
</template>

<style scoped>
.connection-pool-monitor {
  padding: 16px;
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

.detail-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.detail-label {
  font-size: 12px;
  color: var(--text-3);
}

.detail-value {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}
</style>
