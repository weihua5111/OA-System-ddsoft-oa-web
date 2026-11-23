<script setup lang="ts">
/**
 * 系统卡片组件 - SystemCard
 *
 * 功能：展示单个系统的性能指标卡片
 *
 * 技术栈：Vue 3 Composition API + Naive UI
 */
import { computed, defineOptions } from 'vue';
import { NButton, NCard, NIcon, NProgress, NSpace, NTag, NTooltip } from 'naive-ui';
import {
  AlertCircleOutline,
  CheckmarkCircleOutline,
  CloseCircleOutline,
  RefreshOutline,
  ServerOutline,
  TrashOutline
} from '@vicons/ionicons5';
import type { AlertThreshold, SystemInfo, SystemMetrics } from '@/service/api/system-compare';
import { getLocale } from '@/utils/format';

const props = withDefaults(defineProps<Props>(), {
  metrics: undefined,
  thresholds: () => []
});

// Emits
const emit = defineEmits<{
  (e: 'remove'): void;
  (e: 'refresh'): void;
}>();

defineOptions({ name: 'SystemCard' });

// Props
interface Props {
  /** 系统信息 */
  system: SystemInfo;
  /** 系统指标 */
  metrics?: SystemMetrics;
  /** 告警阈值 */
  thresholds?: AlertThreshold[];
}

// ==================== 常量 ====================

// 状态颜色映射
const STATUS_COLORS: Record<string, string> = {
  online: '#52c41a',
  offline: '#f5222d',
  warning: '#faad14'
};

// 状态文本映射
const STATUS_TEXT: Record<string, string> = {
  online: '在线',
  offline: '离线',
  warning: '警告'
};

// 卡片颜色主题
const CARD_COLORS = [
  { border: '#1890ff', header: '#e6f7ff' },
  { border: '#52c41a', header: '#f6ffed' },
  { border: '#faad14', header: '#fffbe6' },
  { border: '#f5222d', header: '#fff1f0' }
];

// ==================== 计算属性 ====================

/** 系统状态颜色 */
const statusColor = computed(() => STATUS_COLORS[props.system.status] || '#999');

/** 系统状态文本 */
const statusText = computed(() => STATUS_TEXT[props.system.status] || '未知');

/** 卡片颜色主题 */
const cardColor = computed(() => {
  // 根据系统类型选择颜色
  if (props.system.type === 'flowsvc') {
    return CARD_COLORS[0];
  }
  return CARD_COLORS[1];
});

/** 格式化字节 */
function formatBytes(bytes: number, decimals = 2): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${Number.parseFloat((bytes / k ** i).toFixed(dm))} ${sizes[i]}`;
}

/** 获取指标告警状态 */
function getMetricStatus(metricName: string, value: number): 'normal' | 'warning' | 'danger' {
  const threshold = props.thresholds.find(t => t.metricName === metricName);
  if (!threshold) return 'normal';

  if (value >= threshold.danger) return 'danger';
  if (value >= threshold.warning) return 'warning';
  return 'normal';
}

/** 获取状态图标 */
function getStatusIcon(status: 'normal' | 'warning' | 'danger') {
  switch (status) {
    case 'danger':
      return CloseCircleOutline;
    case 'warning':
      return AlertCircleOutline;
    default:
      return CheckmarkCircleOutline;
  }
}

/** 获取状态颜色 */
function getStatusColor(status: 'normal' | 'warning' | 'danger') {
  switch (status) {
    case 'danger':
      return '#f5222d';
    case 'warning':
      return '#faad14';
    default:
      return '#52c41a';
  }
}

/** CPU状态 */
const cpuStatus = computed(() => {
  if (!props.metrics) return 'normal';
  return getMetricStatus('cpuUsage', props.metrics.cpuUsage);
});

/** 内存状态 */
const memoryStatus = computed(() => {
  if (!props.metrics) return 'normal';
  return getMetricStatus('memoryUsage', props.metrics.memoryUsage);
});

/** 磁盘状态 */
const diskStatus = computed(() => {
  if (!props.metrics) return 'normal';
  return getMetricStatus('diskUsage', props.metrics.diskUsage);
});

/** 响应时间状态 */
const responseStatus = computed(() => {
  if (!props.metrics) return 'normal';
  return getMetricStatus('responseTime', props.metrics.responseTime);
});

/** 更新时间的友好显示 */
const updateTimeText = computed(() => {
  if (!props.metrics?.updateTime) return '-';
  const date = new Date(props.metrics.updateTime);
  const now = new Date();
  const diff = now.getTime() - date.getTime();

  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
  return date.toLocaleDateString(getLocale());
});

const formatRound = (value: number) => {
  return Math.round(value);
};
</script>

<template>
  <NCard
    size="small"
    hoverable
    class="system-card"
    :style="{
      '--card-border-color': cardColor.border,
      '--card-header-bg': cardColor.header
    }"
  >
    <template #header>
      <div class="card-header">
        <div class="system-info">
          <NIcon aria-hidden="true"><ServerOutline /></NIcon>
          <div class="system-name">
            <span class="name">{{ system.name }}</span>
            <NTag :color="{ color: statusColor, textColor: '#fff' }" size="small">
              {{ statusText }}
            </NTag>
          </div>
        </div>
        <div class="card-actions">
          <NTooltip>
            <template #trigger>
              <NButton text @click="emit('refresh')">
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
              </NButton>
            </template>
            刷新
          </NTooltip>
          <NTooltip>
            <template #trigger>
              <NButton text @click="emit('remove')">
                <NIcon aria-hidden="true"><TrashOutline /></NIcon>
              </NButton>
            </template>
            移除
          </NTooltip>
        </div>
      </div>
    </template>

    <!-- 指标展示 -->
    <div v-if="metrics" class="metrics-container">
      <!-- CPU使用率 -->
      <div class="metric-item">
        <div class="metric-header">
          <span class="metric-label">CPU使用率</span>
          <NIcon :color="getStatusColor(cpuStatus)" size="16" aria-hidden="true">
            <component :is="getStatusIcon(cpuStatus)" />
          </NIcon>
        </div>
        <NProgress
          type="line"
          :percentage="formatRound(metrics.cpuUsage)"
          :color="getStatusColor(cpuStatus)"
          :show-indicator="true"
          :height="8"
          :杖-height="8"
        />
      </div>

      <!-- 内存使用率 -->
      <div class="metric-item">
        <div class="metric-header">
          <span class="metric-label">内存使用率</span>
          <NIcon :color="getStatusColor(memoryStatus)" size="16" aria-hidden="true">
            <component :is="getStatusIcon(memoryStatus)" />
          </NIcon>
        </div>
        <NProgress
          type="line"
          :percentage="formatRound(metrics.memoryUsage)"
          :color="getStatusColor(memoryStatus)"
          :show-indicator="true"
          :height="8"
        />
      </div>

      <!-- 磁盘使用率 -->
      <div class="metric-item">
        <div class="metric-header">
          <span class="metric-label">磁盘使用率</span>
          <NIcon :color="getStatusColor(diskStatus)" size="16" aria-hidden="true">
            <component :is="getStatusIcon(diskStatus)" />
          </NIcon>
        </div>
        <NProgress
          type="line"
          :percentage="formatRound(metrics.diskUsage)"
          :color="getStatusColor(diskStatus)"
          :show-indicator="true"
          :height="8"
        />
      </div>

      <!-- 响应时间 -->
      <div class="metric-item">
        <div class="metric-header">
          <span class="metric-label">响应时间</span>
          <NIcon :color="getStatusColor(responseStatus)" size="16" aria-hidden="true">
            <component :is="getStatusIcon(responseStatus)" />
          </NIcon>
        </div>
        <div class="metric-value">
          <span class="value" :style="{ color: getStatusColor(responseStatus) }">
            {{ formatRound(metrics.responseTime) }}
          </span>
          <span class="unit">ms</span>
        </div>
      </div>

      <!-- 其他指标 -->
      <NSpace :size="12" class="other-metrics">
        <div class="mini-metric">
          <span class="mini-label">连接数</span>
          <span class="mini-value">{{ metrics.connections }}</span>
        </div>
        <div class="mini-metric">
          <span class="mini-label">活跃线程</span>
          <span class="mini-value">{{ metrics.activeThreads }}</span>
        </div>
        <div class="mini-metric">
          <span class="mini-label">DB连接</span>
          <span class="mini-value">{{ metrics.dbConnections }}</span>
        </div>
      </NSpace>
    </div>

    <!-- 无数据状态 -->
    <div v-else class="no-data">
      <span>暂无数据</span>
    </div>

    <!-- 更新时间 -->
    <template #footer>
      <div class="card-footer">
        <span class="update-time">更新于 {{ updateTimeText }}</span>
      </div>
    </template>
  </NCard>
</template>

<style scoped>
.system-card {
  border-left: 3px solid var(--card-border-color, #1890ff);
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.system-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: var(--card-header-bg, #e6f7ff);
  margin: -12px -12px 12px -12px;
  border-radius: 6px 6px 0 0;
}

.system-info {
  display: flex;
  align-items: center;
  gap: 8px;
}

.system-name {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.system-name .name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.card-actions {
  display: flex;
  gap: 4px;
}

.metrics-container {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.metric-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.metric-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.metric-label {
  font-size: 12px;
  color: var(--text-2);
}

.metric-value {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.metric-value .value {
  font-size: 20px;
  font-weight: 600;
}

.metric-value .unit {
  font-size: 12px;
  color: var(--text-3);
}

.other-metrics {
  padding-top: 8px;
  border-top: 1px dashed var(--line-color);
}

.mini-metric {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}

.mini-label {
  font-size: 11px;
  color: var(--text-3);
}

.mini-value {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.no-data {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 120px;
  color: var(--text-3);
  font-size: 14px;
}

.card-footer {
  display: flex;
  justify-content: flex-end;
}

.update-time {
  font-size: 11px;
  color: var(--text-3);
}
</style>
