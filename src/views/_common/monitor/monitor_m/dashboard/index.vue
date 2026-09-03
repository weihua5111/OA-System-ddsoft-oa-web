<script setup lang="ts">
/**
 * 系统监控面板主页 - Monitor Dashboard
 *
 * 功能：
 * 1. 系统状态监控（CPU/内存/磁盘/网络）
 * 2. JVM内存使用图表
 * 3. 数据库连接池图表
 * 4. 接口响应时间趋势图
 * 5. 定时任务执行监控
 * 6. 系统健康状态指示
 * 7. WebSocket连接监控
 * 8. 告警管理面板
 * 9. 日志文件查看
 * 10. 内存详情窗口
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + ECharts
 */
import { defineOptions, computed } from 'vue';
import { ref, reactive, onMounted, onUnmounted, h } from 'vue';
import {
  NCard,
  NGrid,
  NGi,
  NStatistic,
  NProgress,
  NTag,
  NButton,
  NSpace,
  NSpin,
  NAlert,
  NDataTable,
  NModal,
  NRadioGroup,
  NRadioButton,
  NSwitch,
  NDropdown,
  NDescriptions,
  NDescriptionsItem,
  useMessage,
  useDialog,
  type DataTableColumns,
  type DropdownOption
} from 'naive-ui';
import type { EChartsOption, TooltipComponentFormatterCallbackParameters, AxisPointerComponentFormatterCallbackParameters } from 'echarts';
import {
  RefreshOutline,
  ChevronDownOutline,
  CloudDownloadOutline,
  ServerOutline,
  AlertCircleOutline,
  TimerOutline,
  HardwareChipOutline,
  CellularOutline
} from '@vicons/ionicons5';;;
import {
  fetchMonitorDashboard,
  fetchSystemStatus,
  fetchJvmMemory,
  fetchConnectionPool,
  fetchApiResponseTimes,
  fetchHealthStatus,
  fetchScheduledTasks,
  fetchRedisInfo,
  fetchCleanupThreads,
  type ProjectType,
  type SystemStatus,
  type JvmMemory,
  type ConnectionPool,
  type ApiResponseTime,
  type HealthStatus,
  type ScheduledTask
} from '@/service/api/monitor';
import * as echarts from 'echarts';

// 新增：导入组件
import WebSocketMonitor from '../components/WebSocketMonitor.vue';
import LogViewer from '../components/LogViewer.vue';
import AlertPanel from '../components/AlertPanel.vue';
import MemoryDetailModal from '../components/MemoryDetailModal.vue';
import type { AlertConfig } from '@/service/api/monitor/alert';

defineOptions({ name: 'MonitorDashboard' });

const message = useMessage();
const dialog = useDialog();

// ==================== 状态 ====================
const loading = ref(false);
const currentProject = ref<ProjectType>('srjeeping');
const autoRefresh = ref(true);
const refreshInterval = 30000;
let refreshTimer: number | null = null;

// 新增：弹窗状态
const memoryDetailVisible = ref(false);
const logViewerVisible = ref(false);
const alertPanelVisible = ref(false);

// 新增：告警配置
const alertConfig = ref<AlertConfig>({
  detectionInterval: '30秒',
  threadGrowthThreshold: 50,
  autoCleanupThreshold: 150,
  alertCooldownTime: '10分钟',
  autoCleanupEnabled: true,
  baselineThreadCount: 100,
  currentThreadCount: 0,
  threadGrowth: 0
});

// 数据状态
const systemStatus = ref<SystemStatus>({});
const jvmMemory = ref<JvmMemory>({});
const connectionPool = ref<ConnectionPool>({});
const apiResponseTimes = ref<ApiResponseTime[]>([]);
const healthStatus = ref<HealthStatus>({});
const scheduledTasks = ref<ScheduledTask[]>([]);
const redisInfo = ref<any>({});

// 图表引用
const memoryChartRef = ref<HTMLDivElement | null>(null);
const connectionPoolChartRef = ref<HTMLDivElement | null>(null);
const apiResponseChartRef = ref<HTMLDivElement | null>(null);

let memoryChart: echarts.ECharts | null = null;
let connectionPoolChart: echarts.ECharts | null = null;
let apiResponseChart: echarts.ECharts | null = null;

// 内存历史数据（用于图表）
const memoryHistory = ref<{ time: string; heapUsed: number; heapMax: number }[]>([]);

// 定时任务表格列
const taskColumns: DataTableColumns<ScheduledTask> = [
  { title: '任务名称', key: 'name', width: 150 },
  { title: '任务组', key: 'group', width: 120 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row) => {
      const statusMap: Record<string, { type: 'success' | 'warning' | 'error'; text: string }> = {
        RUNNING: { type: 'success', text: '运行中' },
        PAUSED: { type: 'warning', text: '暂停' },
        STOPPED: { type: 'error', text: '停止' }
      };
      const status = statusMap[row.status || ''] || { type: 'info', text: row.status || '-' };
      return h(NTag, { type: status.type, size: 'small' }, () => status.text);
    }
  },
  { title: '下次执行时间', key: 'nextRunTime', width: 180 },
  { title: '上次执行结果', key: 'lastResult', ellipsis: { tooltip: true } }
];

// ==================== 计算属性 ====================
const healthStatusColor = computed(() => {
  const status = healthStatus.value.status;
  if (status === 'UP') return '#52c41a';
  if (status === 'DEGRADED') return '#faad14';
  return '#f5222d';
});

const healthStatusText = computed(() => {
  const status = healthStatus.value.status;
  if (status === 'UP') return '健康';
  if (status === 'DEGRADED') return '亚健康';
  return '异常';
});

const healthScoreText = computed(() => {
  const score = healthStatus.value.score || 0;
  if (score >= 80) return '优秀';
  if (score >= 60) return '良好';
  if (score >= 40) return '一般';
  return '较差';
});

const memoryUsagePercent = computed(() => {
  const used = jvmMemory.value.heapUsed || 0;
  const max = jvmMemory.value.heapMax || 1;
  return Math.round((used / max) * 100);
});

const connectionPoolUsagePercent = computed(() => {
  const active = connectionPool.value.activeCount || 0;
  const max = connectionPool.value.maxActive || 1;
  return Math.round((active / max) * 100);
});

// 新增：告警相关计算属性
const threadGrowthWarning = computed(() => alertConfig.value.threadGrowth > alertConfig.value.threadGrowthThreshold);

// 计算属性 - 定时任务运行中数量
const runningTaskCount = computed(() => scheduledTasks.value.filter(t => t.status === 'RUNNING').length);

// 新增：告警菜单选项
const alertMenuOptions = computed<DropdownOption[]>(() => [
  {
    label: alertConfig.value.autoCleanupEnabled ? '禁用自动清理' : '启用自动清理',
    key: 'toggleAutoCleanup'
  },
  { type: 'divider' as const, key: 'd1' },
  { label: '忽略当前告警', key: 'ignoreAlert' },
  { label: '重置基线', key: 'resetBaseline' },
  { label: '清空所有告警', key: 'clearAlerts' },
  { type: 'divider' as const, key: 'd2' },
  { label: '查看告警配置', key: 'viewAlertConfig' }
]);

// 新增：告警菜单选择处理
function handleAlertMenuSelect(key: string) {
  switch (key) {
    case 'viewAlertConfig':
    case 'ignoreAlert':
    case 'resetBaseline':
    case 'clearAlerts':
    case 'toggleAutoCleanup':
      alertPanelVisible.value = true;
      break;
  }
}

// ==================== 方法 ====================

/** 加载监控仪表盘数据 */
async function loadDashboardData() {
  loading.value = true;
  try {
    const [dashboardRes, redisRes] = await Promise.allSettled([
      fetchMonitorDashboard(currentProject.value),
      fetchRedisInfo()
    ]);

    if (dashboardRes.status === 'fulfilled' && dashboardRes.value) {
      const data = dashboardRes.value.data;
      if (data) {
        systemStatus.value = data.systemStatus || {};
        jvmMemory.value = data.jvmMemory || {};
        connectionPool.value = data.connectionPool || {};
        apiResponseTimes.value = data.apiResponseTimes || [];
        healthStatus.value = data.healthStatus || {};
        scheduledTasks.value = data.scheduledTasks || [];

        // 更新内存历史
        updateMemoryHistory();
      }
    } else {
      // API 不可用时使用模拟数据
      useMockData();
    }

    if (redisRes.status === 'fulfilled' && redisRes.value?.data) {
      redisInfo.value = redisRes.value.data;
    }
  } catch (error) {
    console.error('加载监控数据失败:', error);
    useMockData();
  } finally {
    loading.value = false;
    updateCharts();
  }
}

/** 使用模拟数据（API不可用时）*/
function useMockData() {
  systemStatus.value = {
    threadCount: 142,
    maxThreadCount: 200,
    memoryUsed: 2048,
    memoryMax: 4096,
    memoryUsagePercent: 50,
    cpuCount: 8,
    sysName: 'FlowEngine Server',
    os: 'Windows Server 2022',
    serverIp: '192.168.1.100',
    jvmVersion: '25.0.2',
    javaVersion: 'Java 25 LTS',
    diskUsagePercent: 65,
    diskTotal: 500,
    diskUsed: 325
  };

  jvmMemory.value = {
    heapUsed: 1845,
    heapMax: 4086,
    nonHeapUsed: 256,
    nonHeapMax: 512,
    heapUsagePercent: 45,
    youngGenUsed: 892,
    oldGenUsed: 953,
    metaspaceUsed: 198
  };

  connectionPool.value = {
    type: 'Druid',
    activeCount: 12,
    idleCount: 28,
    maxActive: 50,
    minIdle: 10,
    initialSize: 10,
    waitThreadCount: 0
  };

  apiResponseTimes.value = [
    { name: '/admin/menu/list', avgTime: 45, maxTime: 120, minTime: 12, count: 156 },
    { name: '/admin/user/list', avgTime: 68, maxTime: 200, minTime: 25, count: 89 },
    { name: '/admin/role/list', avgTime: 32, maxTime: 85, minTime: 8, count: 234 },
    { name: '/workflow/task/todo', avgTime: 125, maxTime: 450, minTime: 45, count: 67 },
    { name: '/oa/task/list', avgTime: 89, maxTime: 320, minTime: 30, count: 123 }
  ];

  healthStatus.value = {
    status: 'UP',
    score: 92,
    checks: [
      { name: '数据库连接', status: 'UP', message: '正常' },
      { name: 'Redis缓存', status: 'UP', message: '正常' },
      { name: '磁盘空间', status: 'UP', message: '充足' },
      { name: '内存使用', status: 'DEGRADED', message: '使用率70%' }
    ]
  };

  scheduledTasks.value = [
    {
      name: '数据备份任务',
      group: 'system',
      status: 'RUNNING',
      nextRunTime: '2026-04-05 02:00:00',
      lastRunTime: '2026-04-04 02:00:00',
      lastResult: '成功'
    },
    {
      name: '日志清理任务',
      group: 'system',
      status: 'RUNNING',
      nextRunTime: '2026-04-05 03:00:00',
      lastRunTime: '2026-04-04 03:00:00',
      lastResult: '成功'
    },
    {
      name: '缓存同步任务',
      group: 'cache',
      status: 'RUNNING',
      nextRunTime: '2026-04-05 00:30:00',
      lastRunTime: '2026-04-04 00:30:00',
      lastResult: '成功'
    }
  ];

  updateMemoryHistory();
}

/** 更新内存历史记录 */
function updateMemoryHistory() {
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  memoryHistory.value.push({
    time: timeStr,
    heapUsed: jvmMemory.value.heapUsed || 0,
    heapMax: jvmMemory.value.heapMax || 1
  });

  // 只保留最近30个数据点
  if (memoryHistory.value.length > 30) {
    memoryHistory.value = memoryHistory.value.slice(-30);
  }
}

/** 初始化图表 */
function initCharts() {
  initMemoryChart();
  initConnectionPoolChart();
  initApiResponseChart();
}

/** 初始化内存图表 */
function initMemoryChart() {
  if (!memoryChartRef.value) return;

  memoryChart = echarts.init(memoryChartRef.value);
  updateMemoryChart();
}

/** 更新内存图表 */
function updateMemoryChart() {
  if (!memoryChart) return;

  const option: echarts.EChartsOption = {
    tooltip: {
      trigger: 'axis',
      formatter: (params: TooltipComponentFormatterCallbackParameters[]) => {
        const data = params[0];
        return `${data.name}<br/>堆内存使用: ${data.value} MB`;
      }
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: memoryHistory.value.map(item => item.time)
    },
    yAxis: {
      type: 'value',
      name: '内存 (MB)',
      max: (value: { max: number }) => Math.ceil(value.max / 1024) * 1024 || 4096
    },
    series: [
      {
        name: '堆内存使用',
        type: 'line',
        smooth: true,
        symbol: 'circle',
        symbolSize: 6,
        itemStyle: {
          color: '#1890ff'
        },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(24, 144, 255, 0.3)' },
            { offset: 1, color: 'rgba(24, 144, 255, 0.05)' }
          ])
        },
        data: memoryHistory.value.map(item => item.heapUsed)
      }
    ]
  };

  memoryChart.setOption(option);
}

/** 初始化连接池图表 */
function initConnectionPoolChart() {
  if (!connectionPoolChartRef.value) return;

  connectionPoolChart = echarts.init(connectionPoolChartRef.value);
  updateConnectionPoolChart();
}

/** 更新连接池图表 */
function updateConnectionPoolChart() {
  if (!connectionPoolChart) return;

  const active = connectionPool.value.activeCount || 0;
  const idle = connectionPool.value.idleCount || 0;
  const max = connectionPool.value.maxActive || 50;

  const option: echarts.EChartsOption = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c} ({d}%)'
    },
    legend: {
      orient: 'vertical',
      left: 'left',
      data: ['活跃连接', '空闲连接', '可用数量']
    },
    series: [
      {
        name: '连接池状态',
        type: 'pie',
        radius: ['40%', '70%'],
        center: ['50%', '50%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 6,
          borderColor: '#fff',
          borderWidth: 2
        },
        label: {
          show: true,
          formatter: '{b}: {c}'
        },
        data: [
          { value: active, name: '活跃连接', itemStyle: { color: '#1890ff' } },
          { value: idle, name: '空闲连接', itemStyle: { color: '#52c41a' } },
          { value: Math.max(0, max - active - idle), name: '可用数量', itemStyle: { color: '#d9d9d9' } }
        ]
      }
    ]
  };

  connectionPoolChart.setOption(option);
}

/** 初始化API响应时间图表 */
function initApiResponseChart() {
  if (!apiResponseChartRef.value) return;

  apiResponseChart = echarts.init(apiResponseChartRef.value);
  updateApiResponseChart();
}

/** 更新API响应时间图表 */
function updateApiResponseChart() {
  if (!apiResponseChart) return;

  const data = apiResponseTimes.value.slice(0, 10);

  const option: echarts.EChartsOption = {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'shadow'
      }
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      containLabel: true
    },
    xAxis: {
      type: 'value',
      name: '响应时间 (ms)'
    },
    yAxis: {
      type: 'category',
      data: data.map(item => item.name).reverse(),
      axisLabel: {
        interval: 0,
        rotate: 0,
        fontSize: 10
      }
    },
    series: [
      {
        name: '平均响应时间',
        type: 'bar',
        data: data.map(item => item.avgTime).reverse(),
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
            { offset: 0, color: '#52c41a' },
            { offset: 1, color: '#1890ff' }
          ])
        },
        barWidth: '50%'
      }
    ]
  };

  apiResponseChart.setOption(option);
}

/** 更新所有图表 */
function updateCharts() {
  updateMemoryChart();
  updateConnectionPoolChart();
  updateApiResponseChart();
}

/** 图表窗口响应 */
function handleChartResize() {
  memoryChart?.resize();
  connectionPoolChart?.resize();
  apiResponseChart?.resize();
}

/** 切换项目 */
function handleProjectChange(value: ProjectType) {
  currentProject.value = value;
  message.info(`切换到 ${value === 'flowsvc' ? '流程服务' : 'OA主系统'}`);
  loadDashboardData();
}

/** 刷新数据 */
function handleRefresh() {
  loadDashboardData();
  message.success('刷新成功');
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
      loadDashboardData();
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

/** 清理线程 */
async function handleCleanupThreads() {
  dialog.warning({
    title: '确认清理',
    content: '将清理已完成的线程，释放内存。此操作安全，不影响正在进行的业务。是否继续？',
    positiveText: '确认',
    negativeText: '取消',
    async onPositiveClick() {
      try {
        const res = await fetchCleanupThreads(currentProject.value);
        if (res) {
          message.success('清理成功');
          loadDashboardData();
        }
      } catch {
        message.error('清理失败');
      }
    }
  });
}

/** 格式化字节为可读字符串*/
function formatBytes(bytes: number | string): string {
  if (typeof bytes === 'string') return bytes;
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
  if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
}

/** 查看内存详情 */
function handleViewMemoryDetail() {
  memoryDetailVisible.value = true;
}

/** 查看日志 */
function handleViewLogs() {
  logViewerVisible.value = true;
}

/** 查看告警管理 */
function handleViewAlertPanel() {
  alertPanelVisible.value = true;
}

// ==================== 生命周期 ====================
onMounted(() => {
  loadDashboardData();
  initCharts();
  startAutoRefresh();

  // 监听窗口大小变化
  window.addEventListener('resize', handleChartResize);
});

onUnmounted(() => {
  stopAutoRefresh();
  window.removeEventListener('resize', handleChartResize);

  // 销毁图表实例
  memoryChart?.dispose();
  connectionPoolChart?.dispose();
  apiResponseChart?.dispose();
});
</script>

<template>
  <div class="monitor-dashboard">
    <!-- 页面头部 -->
    <NCard :bordered="false" class="mb-4">
      <template #header>
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-4">
            <span class="text-lg font-medium">系统监控面板</span>
            <NRadioGroup
              :value="currentProject"
              size="small"
              @update:value="handleProjectChange"
            >
              <NRadioButton value="srjeeping">OA主系统</NRadioButton>
              <NRadioButton value="flowsvc">流程服务</NRadioButton>
            </NRadioGroup>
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
            <NDropdown
              :options="alertMenuOptions"
              @select="handleAlertMenuSelect"
            >
              <NButton size="small">
                <template #icon>
                  <NIcon aria-hidden="true"><AlertCircleOutline /></NIcon>
                </template>
                告警管理
                <template #arrow>
                  <NIcon aria-hidden="true"><ChevronDownOutline /></NIcon>
                </template>
              </NButton>
            </NDropdown>
            <NButton size="small" @click="handleViewLogs">
              <template #icon>
                <NIcon aria-hidden="true"><CloudDownloadOutline /></NIcon>
              </template>
              查看日志
            </NButton>
            <NButton size="small" @click="handleCleanupThreads">
              <template #icon>
                <NIcon aria-hidden="true"><TimerOutline /></NIcon>
              </template>
              清理线程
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
        <!-- 系统健康状态提示 -->
        <NAlert
          v-if="healthStatus.status"
          :type="healthStatus.status === 'UP' ? 'success' : healthStatus.status === 'DEGRADED' ? 'warning' : 'error'"
          class="mb-4"
          closable
        >
          <template #header>
            <div class="flex items-center gap-2">
              <NIcon size="18" aria-hidden="true">
                <CheckmarkCircleOutline v-if="healthStatus.status === 'UP'" />
                <AlertCircleOutline v-else-if="healthStatus.status === 'DEGRADED'" />
                <CloseCircleOutline v-else />
              </NIcon>
              <span>系统{{ healthStatusText }}</span>
              <NTag v-if="healthStatus.score" :type="healthStatus.score >= 80 ? 'success' : healthStatus.score >= 60 ? 'warning' : 'error'" size="small">
                健康得分: {{ healthStatus.score }}
              </NTag>
            </div>
          </template>
          <div class="flex flex-wrap gap-2">
            <NTag
              v-for="(check, index) in healthStatus.checks"
              :key="index"
              :type="check.status === 'UP' ? 'success' : 'warning'"
              size="small"
            >
              {{ check.name }}: {{ check.message }}
            </NTag>
          </div>
        </NAlert>

        <!-- 系统状态监控卡片 -->
        <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-4">
          <!-- 线程数 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="线程数" :value="systemStatus.threadCount || 0">
                <template #prefix>
                  <NIcon aria-hidden="true"><ServerOutline /></NIcon>
                </template>
                <template #suffix>
                  <span class="text-xs text-gray-500">/ {{ systemStatus.maxThreadCount || 0 }}</span>
                </template>
              </NStatistic>
            </NCard>
          </NGi>

          <!-- JVM内存 -->
          <NGi>
            <NCard size="small" hoverable class="clickable-card" @click="handleViewMemoryDetail">
              <div class="flex items-center justify-between">
                <div>
                  <div class="text-gray-500 text-sm">JVM内存</div>
                  <div class="text-lg font-medium">
                    {{ systemStatus.memoryUsed || 0 }} MB
                    <span class="text-xs text-gray-500">/ {{ systemStatus.memoryMax || 0 }} MB</span>
                  </div>
                </div>
                <NIcon aria-hidden="true"><HardwareChipOutline /></NIcon>
              </div>
              <NProgress
                type="line"
                :percentage="parseFloat(String(systemStatus.memoryUsagePercent || 0))"
                :color="(systemStatus.memoryUsagePercent || 0) >= 80 ? '#f5222d' : '#52c41a'"
                :show-indicator="false"
                :height="6"
                class="mt-2"
              />
              <div class="text-xs text-center mt-1" style="color: #1890ff; cursor: pointer;">
                点击查看详情
              </div>
            </NCard>
          </NGi>

          <!-- CPU核心 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="CPU核心" :value="systemStatus.cpuCount || 0">
                <template #prefix>
                  <NIcon aria-hidden="true"><CellularOutline /></NIcon>
                </template>
                <template #suffix>
                  <span class="text-xs">核</span>
                </template>
              </NStatistic>
            </NCard>
          </NGi>

          <!-- 磁盘使用 -->
          <NGi>
            <NCard size="small" hoverable>
              <div class="flex items-center justify-between">
                <div>
                  <div class="text-gray-500 text-sm">磁盘使用</div>
                  <div class="text-lg font-medium">
                    {{ systemStatus.diskUsed || 0 }} GB
                    <span class="text-xs text-gray-500">/ {{ systemStatus.diskTotal || 0 }} GB</span>
                  </div>
                </div>
                <NIcon color="#faad14" size="24" aria-hidden="true">
                  <DiskOutline />
                </NIcon>
              </div>
              <NProgress
                type="line"
                :percentage="systemStatus.diskUsagePercent || 0"
                :color="(systemStatus.diskUsagePercent || 0) >= 80 ? '#f5222d' : '#faad14'"
                :show-indicator="false"
                :height="6"
                class="mt-2"
              />
            </NCard>
          </NGi>
        </NGrid>

        <!-- 中间行：JVM内存图表 + 数据库连接池图表 -->
        <NGrid :cols="2" :x-gap="16" :y-gap="16" class="mb-4">
          <!-- JVM内存使用图表 -->
          <NGi>
            <NCard title="JVM内存使用趋势" size="small">
              <template #header-extra>
                <NSpace :size="12">
                  <NTag v-if="jvmMemory.heapUsed" type="info" size="small">
                    堆: {{ jvmMemory.heapUsed }}MB / {{ jvmMemory.heapMax }}MB
                  </NTag>
                  <NTag v-if="jvmMemory.metaspaceUsed" type="warning" size="small">
                    元空间: {{ jvmMemory.metaspaceUsed }}MB
                  </NTag>
                </NSpace>
              </template>
              <div ref="memoryChartRef" style="width: 100%; height: 280px;"></div>
            </NCard>
          </NGi>

          <!-- 数据库连接池图表 -->
          <NGi>
            <NCard title="数据库连接池" size="small">
              <template #header-extra>
                <NSpace :size="12">
                  <NTag type="primary" size="small">
                    活跃: {{ connectionPool.activeCount || 0 }}
                  </NTag>
                  <NTag type="success" size="small">
                    空闲: {{ connectionPool.idleCount || 0 }}
                  </NTag>
                  <NTag type="info" size="small">
                    {{ connectionPool.type || 'Druid' }}
                  </NTag>
                </NSpace>
              </template>
              <div ref="connectionPoolChartRef" style="width: 100%; height: 280px;"></div>
            </NCard>
          </NGi>
        </NGrid>

        <!-- 底部行：接口响应时间 + 定时任务 + Redis信息 -->
        <NGrid :cols="3" :x-gap="16" :y-gap="16">
          <!-- 接口响应时间图表 -->
          <NGi>
            <NCard title="接口响应时间 TOP10" size="small">
              <template #header-extra>
                <NTag type="info" size="small">单位: ms</NTag>
              </template>
              <div ref="apiResponseChartRef" style="width: 100%; height: 280px;"></div>
            </NCard>
          </NGi>

          <!-- 定时任务列表 -->
          <NGi>
            <NCard title="定时任务" size="small">
              <template #header-extra>
                <NTag type="success" size="small">
                  运行中: {{ runningTaskCount }}
                </NTag>
              </template>
              <NDataTable
                :columns="taskColumns"
                :data="scheduledTasks"
                :pagination="false"
                :max-height="280"
                size="small"
                striped
              />
            </NCard>
          </NGi>

          <!-- 系统信息 + Redis -->
          <NGi>
            <NCard title="系统信息" size="small">
              <NDescriptions :column="1" size="small" label-placement="left">
                <NDescriptionsItem label="系统名称">
                  {{ systemStatus.sysName || '-' }}
                </NDescriptionsItem>
                <NDescriptionsItem label="操作系统">
                  {{ systemStatus.os || '-' }}
                </NDescriptionsItem>
                <NDescriptionsItem label="服务器IP">
                  {{ systemStatus.serverIp || '-' }}
                </NDescriptionsItem>
                <NDescriptionsItem label="Java版本">
                  {{ systemStatus.javaVersion || '-' }}
                </NDescriptionsItem>
                <NDescriptionsItem label="JVM版本">
                  {{ systemStatus.jvmVersion || '-' }}
                </NDescriptionsItem>
              </NDescriptions>

              <NDivider />

              <div class="text-sm font-medium mb-2">Redis缓存</div>
              <NDescriptions :column="1" size="small" label-placement="left">
                <NDescriptionsItem label="版本">
                  {{ redisInfo.redis_version || '-' }}
                </NDescriptionsItem>
                <NDescriptionsItem label="内存使用">
                  {{ redisInfo.used_memory_human || '-' }}
                </NDescriptionsItem>
                <NDescriptionsItem label="客户端连接">
                  {{ redisInfo.connected_clients || 0 }}
                </NDescriptionsItem>
                <NDescriptionsItem label="运行时间">
                  {{ redisInfo.uptime_in_days ? redisInfo.uptime_in_days + '天' : '-' }}
                </NDescriptionsItem>
              </NDescriptions>
            </NCard>
          </NGi>
        </NGrid>
      </NSpin>
    </NCard>

    <!-- WebSocket连接监控 -->
    <WebSocketMonitor :current-project="currentProject" :auto-refresh="autoRefresh" />

    <!-- 内存详情窗口 -->
    <MemoryDetailModal
      v-model:show="memoryDetailVisible"
      :data="{
        memoryMax: systemStatus.memoryMax || 0,
        memoryUsed: systemStatus.memoryUsed || 0,
        memoryUsagePercent: systemStatus.memoryUsagePercent || 0,
        heapUsed: jvmMemory.heapUsed,
        heapMax: jvmMemory.heapMax,
        nonHeapUsed: jvmMemory.nonHeapUsed,
        nonHeapMax: jvmMemory.nonHeapMax
      }"
      :current-project="currentProject"
    />

    <!-- 日志查看窗口 -->
    <NModal
      v-model:show="logViewerVisible"
      preset="dialog"
      title="日志文件查看"
      style="width: 900px"
    >
      <LogViewer :current-project="currentProject" />
    </NModal>

    <!-- 告警管理面板窗口 -->
    <NModal
      v-model:show="alertPanelVisible"
      preset="dialog"
      title="告警管理"
      style="width: 800px"
    >
      <AlertPanel
        :current-project="currentProject"
        @refresh="handleRefresh"
        @config-change="(config) => alertConfig = config"
      />
    </NModal>
  </div>
</template>

<style scoped>
.monitor-dashboard {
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

.flex-wrap {
  flex-wrap: wrap;
}

.mt-2 {
  margin-top: 8px;
}

.mb-2 {
  margin-bottom: 8px;
}

.text-center {
  text-align: center;
}

.clickable-card {
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
}

.clickable-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}
</style>
