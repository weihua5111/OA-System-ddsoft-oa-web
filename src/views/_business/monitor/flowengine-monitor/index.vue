<script setup lang="ts">
/**
 * FlowEngine 系统监控 - FlowEngine System Monitor Page
 *
 * 功能：
 * 1. 系统状态概览
 * 2. 资源统计（内存、线程、连接池）
 * 3. 告警管理
 * 4. 清理历史
 *
 * 对接新后端: D:\20250122\oa\flowengine-reborn\RuoYi-Vue-Plus-5.X
 * 后端接口: /system/monitor
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { defineOptions } from 'vue';
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NProgress,
  NSpace,
  NSpin,
  NStatistic,
  NTabPane,
  NTabs,
  NTag,
  NTooltip,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AlertCircleOutline, RefreshOutline, TrashOutline } from '@vicons/ionicons5';
import {
  type ResourceStats,
  type SysMonitorAlert,
  type SysMonitorCleanupHistory,
  type SysMonitorConfig,
  type SystemInfo,
  clearAllAlerts,
  fetchAlerts,
  fetchCleanupHistory,
  fetchMonitorConfig,
  fetchResourceStats,
  fetchSystemInfo,
  fetchUnresolvedAlerts,
  resolveAlert,
  saveMonitorConfig,
  triggerCleanup
} from '@/service/api/monitor/flowengine-monitor';

defineOptions({ name: 'FlowEngineMonitor' });

const message = useMessage();
const dialog = useDialog();

// ==================== 状态 ====================
const loading = ref(false);
const refreshing = ref(false);
const currentTab = ref('overview');

// 监控数据
const monitorConfig = ref<SysMonitorConfig | null>(null);
const systemInfo = ref<SystemInfo | null>(null);
const resourceStats = ref<ResourceStats | null>(null);
const alertList = ref<SysMonitorAlert[]>([]);
const unresolvedCount = ref(0);
const cleanupHistory = ref<SysMonitorCleanupHistory[]>([]);

// 自动刷新
const autoRefresh = ref(true);
let refreshTimer: number | null = null;

// ==================== 告警表格列 ====================
const alertColumns: DataTableColumns<SysMonitorAlert> = [
  {
    title: '级别',
    key: 'severity',
    width: 100,
    render: row => {
      const severityMap: Record<string, { type: 'success' | 'warning' | 'error' | 'info'; text: string }> = {
        LOW: { type: 'info', text: '低' },
        MEDIUM: { type: 'warning', text: '中' },
        HIGH: { type: 'error', text: '高' },
        CRITICAL: { type: 'error', text: '严重' }
      };
      const severity = severityMap[row.severity || 'LOW'];
      return h(NTag, { type: severity.type, size: 'small' }, () => severity.text);
    }
  },
  { title: '类型', key: 'alertType', width: 120 },
  { title: '消息', key: 'message', ellipsis: { tooltip: true } },
  { title: '触发值', key: 'triggerValue', width: 100 },
  { title: '阈值', key: 'threshold', width: 100 },
  {
    title: '状态',
    key: 'resolved',
    width: 80,
    render: row => {
      return h(NTag, { type: row.resolved ? 'success' : 'warning', size: 'small' }, () =>
        row.resolved ? '已处理' : '待处理'
      );
    }
  },
  { title: '创建时间', key: 'createTime', width: 180 },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    render: row => {
      if (!row.resolved) {
        return h(NButton, { size: 'small', type: 'primary', onClick: () => handleResolveAlert(row) }, () => '处理');
      }
      return null;
    }
  }
];

// ==================== 清理历史表格列 ====================
const cleanupColumns: DataTableColumns<SysMonitorCleanupHistory> = [
  { title: '类型', key: 'cleanupType', width: 120 },
  { title: '清理数量', key: 'cleanupCount', width: 100 },
  { title: '清理前', key: 'beforeCount', width: 80 },
  { title: '清理后', key: 'afterCount', width: 80 },
  { title: '执行时长(ms)', key: 'duration', width: 120 },
  { title: '操作人', key: 'operator', width: 100 },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: row => {
      const statusMap: Record<string, { type: 'success' | 'warning' | 'error'; text: string }> = {
        SUCCESS: { type: 'success', text: '成功' },
        FAILED: { type: 'error', text: '失败' },
        PARTIAL: { type: 'warning', text: '部分成功' }
      };
      const status = statusMap[row.status || ''] || { type: 'info', text: row.status || '-' };
      return h(NTag, { type: status.type, size: 'small' }, () => status.text);
    }
  },
  { title: '执行时间', key: 'executeTime', width: 180 }
];

// ==================== 计算属性 ====================
const memoryUsagePercent = computed(() => {
  if (!resourceStats.value) return 0;
  return Math.round(((resourceStats.value.memoryUsed || 0) / (resourceStats.value.memoryMax || 1)) * 100);
});

const connectionUsagePercent = computed(() => {
  if (!resourceStats.value) return 0;
  const active = resourceStats.value.activeConnections || 0;
  const max = resourceStats.value.maxConnections || 1;
  return Math.round((active / max) * 100);
});

const threadUsagePercent = computed(() => {
  if (!resourceStats.value) return 0;
  return Math.round(((resourceStats.value.threadCount || 0) / (resourceStats.value.maxThreadCount || 1)) * 100);
});

const hasUnresolvedAlerts = computed(() => unresolvedCount.value > 0);

// ==================== 方法 ====================

/**
 * 加载监控数据
 */
async function loadMonitorData() {
  refreshing.value = true;
  try {
    await Promise.all([
      loadMonitorConfig(),
      loadSystemInfo(),
      loadResourceStats(),
      loadAlerts(),
      loadUnresolvedAlerts(),
      loadCleanupHistory()
    ]);
  } finally {
    refreshing.value = false;
  }
}

/**
 * 加载监控配置
 */
async function loadMonitorConfig() {
  try {
    const res = await fetchMonitorConfig();
    if (res) {
      monitorConfig.value = res;
    }
  } catch (error) {
    console.error('加载监控配置失败:', error);
  }
}

/**
 * 加载系统信息
 */
async function loadSystemInfo() {
  try {
    const res = await fetchSystemInfo();
    if (res) {
      systemInfo.value = res;
    }
  } catch (error) {
    console.error('加载系统信息失败:', error);
  }
}

/**
 * 加载资源统计
 */
async function loadResourceStats() {
  try {
    const res = await fetchResourceStats();
    if (res) {
      resourceStats.value = res;
    }
  } catch (error) {
    console.error('加载资源统计失败:', error);
  }
}

/**
 * 加载告警列表
 */
async function loadAlerts() {
  try {
    const res = await fetchAlerts();
    if (res) {
      alertList.value = res;
    }
  } catch (error) {
    console.error('加载告警列表失败:', error);
  }
}

/**
 * 加载未处理告警数量
 */
async function loadUnresolvedAlerts() {
  try {
    const res = await fetchUnresolvedAlerts();
    if (res) {
      unresolvedCount.value = res.length;
    }
  } catch (error) {
    console.error('加载未处理告警失败:', error);
  }
}

/**
 * 加载清理历史
 */
async function loadCleanupHistory() {
  try {
    const res = await fetchCleanupHistory();
    if (res) {
      cleanupHistory.value = res;
    }
  } catch (error) {
    console.error('加载清理历史失败:', error);
  }
}

/**
 * 刷新数据
 */
async function handleRefresh() {
  await loadMonitorData();
  message.success('刷新成功');
}

/**
 * 处理告警
 */
async function handleResolveAlert(alert: SysMonitorAlert) {
  try {
    await resolveAlert(alert.id!);
    message.success('告警已处理');
    loadAlerts();
    loadUnresolvedAlerts();
  } catch (error) {
    message.error('处理失败');
  }
}

/**
 * 清除所有告警
 */
function handleClearAllAlerts() {
  dialog.warning({
    title: '确认清除',
    content: '确定要清除所有告警吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await clearAllAlerts();
        message.success('所有告警已清除');
        loadAlerts();
        loadUnresolvedAlerts();
      } catch (error) {
        message.error('清除失败');
      }
    }
  });
}

/**
 * 触发清理
 */
async function handleTriggerCleanup() {
  dialog.warning({
    title: '确认执行清理',
    content: '确定要执行系统清理吗？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await triggerCleanup();
        message.success('清理任务已触发');
        loadCleanupHistory();
      } catch (error) {
        message.error('清理失败');
      }
    }
  });
}

/**
 * 格式化字节大小
 */
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${Number.parseFloat((bytes / k ** i).toFixed(2))} ${sizes[i]}`;
}

/**
 * 格式化运行时间
 */
function formatUptime(uptime?: string): string {
  return uptime || '-';
}

/**
 * 获取告警级别颜色
 */
function getSeverityColor(severity?: string): string {
  const colorMap: Record<string, string> = {
    LOW: '#2080f0',
    MEDIUM: '#f0a020',
    HIGH: '#d03050',
    CRITICAL: '#d03050'
  };
  return colorMap[severity || 'LOW'] || '#2080f0';
}

// ==================== 生命周期 ====================
onMounted(() => {
  loadMonitorData();

  // 设置自动刷新
  if (autoRefresh.value) {
    refreshTimer = window.setInterval(() => {
      loadMonitorData();
    }, 30000); // 30秒刷新一次
  }
});

onUnmounted(() => {
  if (refreshTimer) {
    clearInterval(refreshTimer);
  }
});

const formatMB = (value?: number) => {
  if (!value) return '';
  return `${Math.round(value)} MB`;
};
</script>

<template>
  <div class="flowengine-monitor">
    <!-- 页面标题 -->
    <NCard>
      <div class="page-header">
        <h2>FlowEngine 系统监控</h2>
        <NSpace>
          <NTag v-if="hasUnresolvedAlerts" type="warning" size="large">
            <template #icon>
              <NIcon aria-hidden="true"><AlertCircleOutline /></NIcon>
            </template>
            {{ unresolvedCount }} 个待处理告警
          </NTag>
          <NButton :loading="refreshing" @click="handleRefresh">
            <template #icon>
              <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
            </template>
            刷新
          </NButton>
        </NSpace>
      </div>
    </NCard>

    <!-- 监控内容 -->
    <NCard class="mt-4">
      <NTabs v-model:value="currentTab" type="line">
        <!-- 系统概览 -->
        <NTabPane name="overview" tab="系统概览">
          <NSpin :show="loading">
            <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-4">
              <!-- 线程数 -->
              <NGi>
                <NCard hoverable>
                  <NStatistic label="线程数" :value="resourceStats?.threadCount || 0">
                    <template #suffix>
                      <span class="stat-suffix">/ {{ resourceStats?.maxThreadCount || 0 }}</span>
                    </template>
                  </NStatistic>
                  <NProgress
                    type="line"
                    :percentage="threadUsagePercent"
                    :color="threadUsagePercent > 80 ? '#d03050' : threadUsagePercent > 60 ? '#f0a020' : '#18a058'"
                    class="mt-2"
                  />
                </NCard>
              </NGi>

              <!-- 内存使用 -->
              <NGi>
                <NCard hoverable>
                  <NStatistic
                    label="内存使用"
                    :value="resourceStats?.memoryUsed ? `${Math.round(resourceStats.memoryUsed)} MB` : '-'"
                  >
                    <template #suffix>
                      <span class="stat-suffix">
                        / {{ resourceStats?.memoryMax ? formatMB(resourceStats.memoryMax) : '' }}
                      </span>
                    </template>
                  </NStatistic>
                  <NProgress
                    type="line"
                    :percentage="memoryUsagePercent"
                    :color="memoryUsagePercent > 80 ? '#d03050' : memoryUsagePercent > 60 ? '#f0a020' : '#18a058'"
                    class="mt-2"
                  />
                </NCard>
              </NGi>

              <!-- 连接池 -->
              <NGi>
                <NCard hoverable>
                  <NStatistic label="活动连接" :value="resourceStats?.activeConnections || 0">
                    <template #suffix>
                      <span class="stat-suffix">/ {{ resourceStats?.maxConnections || 0 }}</span>
                    </template>
                  </NStatistic>
                  <NProgress
                    type="line"
                    :percentage="connectionUsagePercent"
                    :color="
                      connectionUsagePercent > 80 ? '#d03050' : connectionUsagePercent > 60 ? '#f0a020' : '#18a058'
                    "
                    class="mt-2"
                  />
                </NCard>
              </NGi>

              <!-- 系统运行时间 -->
              <NGi>
                <NCard hoverable>
                  <NStatistic label="运行时间">
                    <template #default>
                      {{ formatUptime(systemInfo?.uptime) }}
                    </template>
                  </NStatistic>
                </NCard>
              </NGi>
            </NGrid>

            <!-- 系统信息详情 -->
            <NCard title="系统信息" class="mb-4">
              <NDescriptions :column="3" label-placement="left">
                <NDescriptionsItem label="服务器IP">{{ systemInfo?.serverIp || '-' }}</NDescriptionsItem>
                <NDescriptionsItem label="服务器端口">{{ systemInfo?.serverPort || '-' }}</NDescriptionsItem>
                <NDescriptionsItem label="系统名称">{{ systemInfo?.sysName || '-' }}</NDescriptionsItem>
                <NDescriptionsItem label="操作系统">{{ systemInfo?.os || '-' }}</NDescriptionsItem>
                <NDescriptionsItem label="CPU核心数">{{ systemInfo?.cpuCount || '-' }}</NDescriptionsItem>
                <NDescriptionsItem label="Java版本">{{ systemInfo?.javaVersion || '-' }}</NDescriptionsItem>
                <NDescriptionsItem label="JVM版本">{{ systemInfo?.jvmVersion || '-' }}</NDescriptionsItem>
                <NDescriptionsItem label="启动时间">{{ systemInfo?.startTime || '-' }}</NDescriptionsItem>
                <NDescriptionsItem label="磁盘使用">
                  {{ systemInfo?.diskUsed ? `${systemInfo.diskUsed} GB` : '-' }} /
                  {{ systemInfo?.diskTotal ? `${systemInfo.diskTotal} GB` : '-' }}
                </NDescriptionsItem>
              </NDescriptions>
            </NCard>

            <!-- 快捷操作 -->
            <NCard title="快捷操作">
              <NSpace>
                <NButton type="warning" @click="handleTriggerCleanup">
                  <template #icon>
                    <NIcon aria-hidden="true"><TrashOutline /></NIcon>
                  </template>
                  执行清理
                </NButton>
                <NButton type="error" :disabled="alertList.length === 0" @click="handleClearAllAlerts">
                  <template #icon>
                    <NIcon aria-hidden="true"><AlertCircleOutline /></NIcon>
                  </template>
                  清除告警
                </NButton>
              </NSpace>
            </NCard>
          </NSpin>
        </NTabPane>

        <!-- 告警管理 -->
        <NTabPane name="alerts" tab="告警管理">
          <template #tab>
            告警管理
            <NTag v-if="hasUnresolvedAlerts" type="warning" size="small" round>
              {{ unresolvedCount }}
            </NTag>
          </template>
          <NSpace class="mb-4">
            <NButton type="error" :disabled="alertList.length === 0" @click="handleClearAllAlerts">
              清除所有告警
            </NButton>
            <NButton @click="loadAlerts">
              <template #icon>
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
              </template>
              刷新
            </NButton>
          </NSpace>
          <NSpin :show="loading">
            <NDataTable
              :columns="alertColumns"
              :data="alertList"
              :pagination="{ pageSize: 10 }"
              :row-key="(row: SysMonitorAlert) => row.id"
            />
            <NEmpty v-if="alertList.length === 0" description="暂无告警记录" />
          </NSpin>
        </NTabPane>

        <!-- 清理历史 -->
        <NTabPane name="cleanup" tab="清理历史">
          <NSpace class="mb-4">
            <NButton type="warning" @click="handleTriggerCleanup">
              <template #icon>
                <NIcon aria-hidden="true"><TrashOutline /></NIcon>
              </template>
              执行清理
            </NButton>
            <NButton @click="loadCleanupHistory">
              <template #icon>
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
              </template>
              刷新
            </NButton>
          </NSpace>
          <NSpin :show="loading">
            <NDataTable
              :columns="cleanupColumns"
              :data="cleanupHistory"
              :pagination="{ pageSize: 10 }"
              :row-key="(row: SysMonitorCleanupHistory) => row.id"
            />
            <NEmpty v-if="cleanupHistory.length === 0" description="暂无清理历史" />
          </NSpin>
        </NTabPane>

        <!-- 配置管理 -->
        <NTabPane name="config" tab="配置管理">
          <NCard v-if="monitorConfig" title="监控配置">
            <NDescriptions :column="2" label-placement="left">
              <NDescriptionsItem label="检测间隔">{{ monitorConfig.detectionInterval || 30 }} 秒</NDescriptionsItem>
              <NDescriptionsItem label="线程增长阈值">
                {{ monitorConfig.threadGrowthThreshold || 50 }}
              </NDescriptionsItem>
              <NDescriptionsItem label="自动清理阈值">
                {{ monitorConfig.autoCleanupThreshold || 150 }}
              </NDescriptionsItem>
              <NDescriptionsItem label="告警冷却时间">
                {{ monitorConfig.alertCooldownTime || 600 }} 秒
              </NDescriptionsItem>
              <NDescriptionsItem label="自动清理">
                <NTag :type="monitorConfig.autoCleanupEnabled ? 'success' : 'default'" size="small">
                  {{ monitorConfig.autoCleanupEnabled ? '已启用' : '已禁用' }}
                </NTag>
              </NDescriptionsItem>
              <NDescriptionsItem label="基线线程数">
                {{ monitorConfig.baselineThreadCount || 100 }}
              </NDescriptionsItem>
            </NDescriptions>
          </NCard>
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped>
.flowengine-monitor {
  padding: 16px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.page-header h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}

.mt-4 {
  margin-top: 16px;
}

.mb-4 {
  margin-bottom: 16px;
}

.mt-2 {
  margin-top: 8px;
}

.stat-suffix {
  font-size: 12px;
  color: var(--n-text-color-3);
}
</style>
