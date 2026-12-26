<script setup lang="ts">
/**
 * WebSocket连接监控组件 - WebSocket Monitor
 *
 * 功能：
 * 1. 监控IM聊天连接
 * 2. 监控消息通知连接
 * 3. 监控代理连接
 * 4. 实时连接状态显示
 * 5. 连接清理功能
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + ECharts
 */
import { computed, defineOptions, onMounted, onUnmounted, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NGi,
  NGrid,
  NSpace,
  NStatistic,
  NTag,
  useDialog,
  useMessage,
  useNotification
} from 'naive-ui';
import { ChatbubblesOutline, LinkOutline, RefreshOutline, TrashOutline } from '@vicons/ionicons5';
import type { WebSocketCleanupResult, WebSocketStats } from '@/service/api/monitor/alert';
import { cleanupWebSocketConnections, fetchWebSocketStats } from '@/service/api/monitor/alert';

const props = defineProps<{
  // 视图层项目联合（srjeeping/flowsvc/flowengine）宽于 service 的 ProjectType，组件内不直接调用带项目参数的接口，故用 string 承接
  currentProject?: string;
  autoRefresh?: boolean;
}>();

const emit = defineEmits<{
  refresh: [];
}>();

defineOptions({ name: 'WebSocketMonitor' });

const message = useMessage();
const dialog = useDialog();
const notification = useNotification();

// 状态
const loading = ref(false);
const cleanupLoading = ref(false);
const wsStats = ref<WebSocketStats>({
  imChatCount: 0,
  messageNotificationCount: 0,
  proxyCount: 0,
  totalCount: 0
});

// 连接历史记录
const connectionHistory = ref<
  Array<{
    timestamp: number;
    imChat: number;
    notification: number;
    proxy: number;
    total: number;
  }>
>([]);

// 图表引用
const chartRef = ref<HTMLDivElement | null>(null);
let chartInstance: any = null;
let refreshTimer: number | null = null;

// 计算属性
const wsConnectionWarning = computed(() => wsStats.value.totalCount > 100);
const imChatWarning = computed(() => wsStats.value.imChatCount > 50);
const notificationWarning = computed(() => wsStats.value.messageNotificationCount > 50);
const proxyWarning = computed(() => wsStats.value.proxyCount > 50);

const connectionStatus = computed(() => {
  if (wsStats.value.totalCount === 0) return 'offline';
  if (wsStats.value.totalCount > 100) return 'critical';
  if (wsStats.value.totalCount > 50) return 'warning';
  return 'normal';
});

const connectionStatusText = computed(() => {
  const statusMap = {
    offline: '离线',
    normal: '正常',
    warning: '警告',
    critical: '危险'
  };
  return statusMap[connectionStatus.value];
});

const connectionStatusColor = computed(() => {
  const colorMap = {
    offline: '#8c8c8c',
    normal: '#52c41a',
    warning: '#faad14',
    critical: '#f5222d'
  };
  return colorMap[connectionStatus.value];
});

const connectionStatusType = computed((): 'success' | 'warning' | 'error' | 'default' => {
  const typeMap = {
    offline: 'default' as const,
    normal: 'success' as const,
    warning: 'warning' as const,
    critical: 'error' as const
  };
  return typeMap[connectionStatus.value];
});

// 加载WebSocket统计
async function loadWebSocketStats() {
  loading.value = true;
  try {
    // fetchWebSocketStats 对应固定 /monitor/websocket/stats，service 签名不接收 project
    const res = await fetchWebSocketStats();
    if (res) {
      const data = (res as any).stats || res;
      wsStats.value = {
        imChatCount: data.imChatCount || 0,
        messageNotificationCount: data.messageNotificationCount || 0,
        proxyCount: data.proxyCount || 0,
        totalCount: data.totalCount || 0
      };
      // 记录历史
      recordConnectionHistory();
      // 更新图表
      updateChart();
    }
  } catch (error) {
    console.error('加载WebSocket统计失败:', error);
    useMockData();
  } finally {
    loading.value = false;
  }
}

// 使用模拟数据
function useMockData() {
  wsStats.value = {
    imChatCount: Math.floor(Math.random() * 30) + 10,
    messageNotificationCount: Math.floor(Math.random() * 20) + 5,
    proxyCount: Math.floor(Math.random() * 15) + 3,
    totalCount: 0
  };
  wsStats.value.totalCount =
    wsStats.value.imChatCount + wsStats.value.messageNotificationCount + wsStats.value.proxyCount;
  recordConnectionHistory();
  updateChart();
}

// 记录连接历史
function recordConnectionHistory() {
  const record = {
    timestamp: Date.now(),
    imChat: wsStats.value.imChatCount,
    notification: wsStats.value.messageNotificationCount,
    proxy: wsStats.value.proxyCount,
    total: wsStats.value.totalCount
  };
  connectionHistory.value.push(record);

  // 只保留最近一小时的数据
  const oneHourAgo = Date.now() - 60 * 60 * 1000;
  connectionHistory.value = connectionHistory.value.filter(r => r.timestamp > oneHourAgo);
}

// 刷新数据
async function handleRefresh() {
  await loadWebSocketStats();
  message.success('统计已刷新');
  emit('refresh');
}

// 清理WebSocket连接
function handleCleanup() {
  dialog.warning({
    title: '确认清理WebSocket连接',
    content: '将关闭所有WebSocket连接（包括IM聊天、消息通知、代理连接）。用户需要刷新页面重新连接。是否继续？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      cleanupLoading.value = true;
      try {
        // cleanupWebSocketConnections 对应固定 /monitor/websocket/cleanup，service 签名不接收 project
        const res = await cleanupWebSocketConnections();
        if (res) {
          const result = (res as any).result as WebSocketCleanupResult | undefined;
          notification.success({
            title: 'WebSocket连接清理成功',
            content: `共清理: ${result?.totalClosed || 0} 个连接\nIM聊天: ${result?.imChatClosed || 0} | 消息通知: ${result?.messageNotificationClosed || 0} | 代理: ${result?.proxyClosed || 0}`
          });
          loadWebSocketStats();
        }
      } catch {
        message.error('清理失败');
      } finally {
        cleanupLoading.value = false;
      }
    }
  });
}

// 初始化图表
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

// 更新图表
function updateChart() {
  if (!chartInstance) return;

  const labels = connectionHistory.value.map(r => {
    const date = new Date(r.timestamp);
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  });

  const imChatData = connectionHistory.value.map(r => r.imChat);
  const notificationData = connectionHistory.value.map(r => r.notification);
  const proxyData = connectionHistory.value.map(r => r.proxy);

  const option = {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'cross'
      }
    },
    legend: {
      data: ['IM聊天', '消息通知', '代理连接'],
      top: 0
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '20%',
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
    yAxis: {
      type: 'value',
      name: '连接数',
      min: 0
    },
    series: [
      {
        name: 'IM聊天',
        type: 'line',
        smooth: true,
        data: imChatData,
        itemStyle: { color: '#1890ff' },
        areaStyle: { color: 'rgba(24, 144, 255, 0.1)' }
      },
      {
        name: '消息通知',
        type: 'line',
        smooth: true,
        data: notificationData,
        itemStyle: { color: '#52c41a' },
        areaStyle: { color: 'rgba(82, 196, 26, 0.1)' }
      },
      {
        name: '代理连接',
        type: 'line',
        smooth: true,
        data: proxyData,
        itemStyle: { color: '#722ed1' },
        areaStyle: { color: 'rgba(114, 46, 209, 0.1)' }
      }
    ]
  };

  chartInstance.setOption(option);
}

// 窗口大小变化
function handleResize() {
  if (chartInstance) {
    chartInstance.resize();
  }
}

// 开始自动刷新
function startAutoRefresh() {
  if (props.autoRefresh !== false && !refreshTimer) {
    refreshTimer = window.setInterval(() => {
      if (document.hidden) return;
      loadWebSocketStats();
    }, 30000);
  }
}

// 停止自动刷新
function stopAutoRefresh() {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
}

// 生命周期
onMounted(() => {
  loadWebSocketStats();
  initChart();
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

defineExpose({
  loadWebSocketStats,
  handleRefresh
});
</script>

<template>
  <NCard title="WebSocket连接监控" size="small">
    <template #header-extra>
      <NSpace>
        <NButton size="tiny" :loading="loading" @click="handleRefresh">
          <template #icon>
            <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
          </template>
          刷新
        </NButton>
        <NButton size="tiny" type="error" :loading="cleanupLoading" @click="handleCleanup">
          <template #icon>
            <NIcon aria-hidden="true"><TrashOutline /></NIcon>
          </template>
          清理连接
        </NButton>
      </NSpace>
    </template>

    <!-- 连接概览 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-4">
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="IM聊天连接" :value="wsStats.imChatCount">
            <template #default>
              <span :style="{ color: imChatWarning ? '#f5222d' : '#3f8600' }">
                {{ wsStats.imChatCount }}
              </span>
            </template>
            <template #prefix>
              <NIcon aria-hidden="true"><ChatbubblesOutline /></NIcon>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="消息通知连接" :value="wsStats.messageNotificationCount">
            <template #default>
              <span :style="{ color: notificationWarning ? '#f5222d' : '#3f8600' }">
                {{ wsStats.messageNotificationCount }}
              </span>
            </template>
            <template #prefix>
              <Icon icon="ion:-notifications-outline" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="代理连接" :value="wsStats.proxyCount">
            <template #default>
              <span :style="{ color: proxyWarning ? '#f5222d' : '#3f8600' }">
                {{ wsStats.proxyCount }}
              </span>
            </template>
            <template #prefix>
              <Icon icon="ion:-git-network-outline" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable>
          <NStatistic label="总连接数" :value="wsStats.totalCount">
            <template #default>
              <span :style="{ color: connectionStatusColor }">
                {{ wsStats.totalCount }}
              </span>
            </template>
            <template #prefix>
              <NIcon aria-hidden="true"><LinkOutline /></NIcon>
            </template>
          </NStatistic>
          <div class="mt-2">
            <NTag :type="connectionStatusType" size="small">
              {{ connectionStatusText }}
            </NTag>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 连接趋势图 -->
    <NCard title="连接趋势（最近一小时）" size="small">
      <div ref="chartRef" style="width: 100%; height: 250px"></div>
    </NCard>

    <!-- 预警提示 -->
    <NAlert v-if="wsConnectionWarning" type="warning" class="mt-4" closable>
      <template #header>连接数过多警告</template>
      WebSocket连接数超过100个，建议立即清理以释放资源。
    </NAlert>
  </NCard>
</template>

<style scoped>
.mb-4 {
  margin-bottom: 16px;
}

.mt-2 {
  margin-top: 8px;
}

.mt-4 {
  margin-top: 16px;
}
</style>
