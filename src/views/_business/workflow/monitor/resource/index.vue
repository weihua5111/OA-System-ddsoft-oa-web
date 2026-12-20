<script setup lang="ts">
/**
 * 资源管理页面 - Resource Management
 *
 * 数据全部来自本项目后端：
 * - /workflow/monitor/resource/{status,report,history,hot}（JMX / OS / 线程 / 内存池）
 * - /monitor/system/summary（HikariCP 连接池 + API 进程 CPU）
 * 已移除早期 Math.random 模拟兜底数据。
 */
import { computed, defineOptions, h, onMounted, onUnmounted, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NProgress,
  NSpace,
  NSpin,
  NStatistic,
  NTag
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  AnalyticsOutline,
  FlameOutline,
  GitNetworkOutline,
  HardwareChipOutline,
  RefreshOutline,
  ServerOutline
} from '@vicons/ionicons5';
import {
  fetchResourceHistory,
  fetchResourceHot,
  fetchResourceReport,
  fetchResourceStatus
} from '@/service/api/workflow/workflow-monitor';
import { getSystemSummary } from '@/service/api/monitor/system';

defineOptions({ name: 'WorkflowResource' });

// 后端全局 Jackson 会把 Long/Double 序列化成字符串，统一在此转 number
function num(value: unknown, def = 0): number {
  if (value === null || value === undefined || value === '') return def;
  const n = typeof value === 'number' ? value : Number(String(value).replace('%', '').trim());
  return Number.isFinite(n) ? n : def;
}

interface ResourceStat {
  label: string;
  value: number;
  max: number;
  usage: number;
  unit?: string;
}

interface ResourceHistory {
  id: string;
  recordTime: string;
  threadCount: number;
  freeMemoryMb: number;
  memoryUsage: number;
  cpuUsage: number;
}

interface HotResource {
  id: string;
  resourceName: string;
  resourceType: string;
  metricText: string;
  status: 'normal' | 'warning' | 'critical';
}

const loading = ref(false);
const autoRefresh = ref(true);
const refreshInterval = 30000;
let refreshTimer: number | null = null;
const loadError = ref<string | null>(null);

const resourceStats = ref<ResourceStat[]>([]);
const resourceHistory = ref<ResourceHistory[]>([]);
const hotResources = ref<HotResource[]>([]);
const statusLevel = ref<'NORMAL' | 'WARNING' | 'CRITICAL'>('NORMAL');
const statusMessage = ref('');

const overallHealth = computed(() => {
  if (statusLevel.value === 'CRITICAL') return 'critical';
  if (statusLevel.value === 'WARNING') return 'warning';
  const criticalCount = resourceStats.value.filter(s => s.usage > 90).length;
  if (criticalCount > 0) return 'critical';
  const warningCount = resourceStats.value.filter(s => s.usage > 70).length;
  if (warningCount > 0) return 'warning';
  return 'normal';
});

const healthText = computed(() => {
  if (statusMessage.value) return statusMessage.value;
  const texts = { normal: '资源正常', warning: '资源警告', critical: '资源告急' };
  return texts[overallHealth.value];
});

const historyColumns: DataTableColumns<ResourceHistory> = [
  { title: '记录时间', key: 'recordTime', width: 180 },
  { title: '线程数', key: 'threadCount', width: 100 },
  {
    title: '空闲内存(MB)',
    key: 'freeMemoryMb',
    width: 130,
    render: row => row.freeMemoryMb.toFixed(0)
  },
  {
    title: '内存使用率',
    key: 'memoryUsage',
    width: 120,
    render: row => `${row.memoryUsage.toFixed(1)}%`
  },
  {
    title: '进程 CPU',
    key: 'cpuUsage',
    width: 120,
    render: row => `${row.cpuUsage.toFixed(1)}%`
  }
];

const hotResourceColumns: DataTableColumns<HotResource> = [
  { title: '资源名称', key: 'resourceName', minWidth: 220, ellipsis: { tooltip: true } },
  { title: '资源类型', key: 'resourceType', width: 160 },
  { title: '指标', key: 'metricText', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row => {
      const typeMap = { normal: 'success', warning: 'warning', critical: 'error' } as const;
      const labelMap = { normal: '正常', warning: '警告', critical: '严重' } as const;
      return h(NTag, { type: typeMap[row.status], size: 'small' }, () => labelMap[row.status]);
    }
  }
];

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let idx = 0;
  let v = bytes;
  while (v >= 1024 && idx < units.length - 1) {
    v /= 1024;
    idx++;
  }
  return `${v.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

function formatTime(ts: unknown, fallback?: unknown): string {
  if (fallback) return String(fallback);
  const ms = num(ts, 0);
  if (!ms) return '';
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

async function loadData() {
  loading.value = true;
  loadError.value = null;
  try {
    const [statusRes, reportRes, historyRes, hotRes, summaryRes] = await Promise.allSettled([
      fetchResourceStatus(),
      fetchResourceReport(),
      fetchResourceHistory(),
      fetchResourceHot(),
      getSystemSummary()
    ]);

    const status: any = statusRes.status === 'fulfilled' ? statusRes.value?.data : null;
    const report: any = reportRes.status === 'fulfilled' ? reportRes.value?.data : null;
    const history: any = historyRes.status === 'fulfilled' ? historyRes.value?.data : null;
    const hot: any = hotRes.status === 'fulfilled' ? hotRes.value?.data : null;
    const summary: any = summaryRes.status === 'fulfilled' ? summaryRes.value?.data : null;

    if (!status && !summary) {
      loadError.value = '获取资源监控数据失败，请检查后端服务是否正常';
      return;
    }

    // 线程：优先 resource/status，其次 system/summary
    const threadCount = num(status?.threadCount ?? summary?.threads?.live);
    const peakThreadCount = Math.max(num(status?.peakThreadCount ?? summary?.threads?.peak), threadCount);
    const blockedThreads = num(status?.blockedThreads);

    // 数据库连接池（HikariCP）
    const pool = summary?.pool ?? {};
    const poolKnown = pool.type && pool.type !== 'unknown';
    const dbActive = poolKnown ? num(pool.active) : 0;
    const dbMax = poolKnown ? num(pool.max) : 0;
    const dbUsage = dbMax > 0 ? Math.min(100, (dbActive / dbMax) * 100) : 0;

    // 物理内存
    const totalPhys = num(status?.totalPhysicalMemory ?? num(summary?.os?.memoryTotalMb) * 1024 * 1024);
    const usedPhys = num(status?.usedPhysicalMemory ?? totalPhys - num(summary?.os?.memoryFreeMb) * 1024 * 1024);
    const physUsage = num(status?.physicalMemoryUsagePercent, totalPhys > 0 ? (usedPhys / totalPhys) * 100 : 0);

    // 进程 CPU
    const cpuLoadPercent = num(summary?.os?.cpuLoadPercent);

    resourceStats.value = [
      {
        label: '线程数',
        value: threadCount,
        max: peakThreadCount,
        usage: peakThreadCount > 0 ? Math.min(100, (threadCount / peakThreadCount) * 100) : 0
      },
      {
        label: '数据库连接',
        value: dbActive,
        max: dbMax,
        usage: dbUsage
      },
      {
        label: '内存使用',
        value: Math.round((usedPhys / 1024 / 1024 / 1024) * 10) / 10,
        max: Math.round((totalPhys / 1024 / 1024 / 1024) * 10) / 10,
        usage: Math.min(100, physUsage)
      },
      {
        label: 'CPU使用率',
        value: Math.round(cpuLoadPercent * 10) / 10,
        max: 100,
        usage: Math.max(0, Math.min(100, cpuLoadPercent))
      }
    ];

    statusLevel.value =
      report?.status === 'CRITICAL' ? 'CRITICAL' : report?.status === 'WARNING' ? 'WARNING' : 'NORMAL';
    statusMessage.value = String(report?.statusMessage ?? '');

    // 历史采样（后端每 5 秒采样一次，最多 60 条）
    const samples: any[] = Array.isArray(history?.samples)
      ? history.samples
      : Array.isArray(report?.samples)
        ? report.samples
        : [];
    resourceHistory.value = samples
      .map((sample: any, index: number) => {
        const totalMem = num(sample?.totalMemory ?? totalPhys);
        const freeMem = num(sample?.freeMemory ?? sample?.freeMem);
        const ts = num(sample?.timestamp);
        return {
          id: String(ts || index),
          recordTime: formatTime(ts, sample?.time),
          threadCount: num(sample?.threads ?? sample?.threadCount),
          freeMemoryMb: freeMem / 1024 / 1024,
          memoryUsage: totalMem > 0 ? ((totalMem - freeMem) / totalMem) * 100 : 0,
          cpuUsage: num(sample?.cpuLoad)
        };
      })
      .sort((a: ResourceHistory, b: ResourceHistory) => {
        const ta = Number(a.id) || 0;
        const tb = Number(b.id) || 0;
        return tb - ta;
      });

    // 热点资源：内存池 Top5 + 活跃线程 Top10（均来自 /resource/hot 真实数据）
    const rows: HotResource[] = [];
    const pools: any[] = Array.isArray(hot?.memoryPools) ? hot.memoryPools : [];
    pools.forEach((p: any, idx: number) => {
      const used = num(p?.used);
      const max = num(p?.max);
      const usage = max > 0 ? (used / max) * 100 : 0;
      rows.push({
        id: `pool-${idx}`,
        resourceName: String(p?.name ?? '-'),
        resourceType: `内存池(${p?.type ?? '-'})`,
        metricText: `${formatBytes(used)}${max > 0 ? ` / ${formatBytes(max)} (${usage.toFixed(1)}%)` : ''}`,
        status: usage > 90 ? 'critical' : usage > 70 ? 'warning' : 'normal'
      });
    });
    const threads: any[] = Array.isArray(hot?.activeThreads) ? hot.activeThreads : [];
    threads.forEach((t: any, idx: number) => {
      const blocked = num(t?.blockedCount);
      rows.push({
        id: `thread-${idx}`,
        resourceName: String(t?.threadName ?? '-'),
        resourceType: `线程(${t?.threadState ?? '-'})`,
        metricText: `阻塞 ${blocked} 次 / 等待 ${num(t?.waitedCount)} 次`,
        status: blocked > 50 ? 'warning' : 'normal'
      });
    });
    const tracked: any[] = Array.isArray(hot?.trackedResources) ? hot.trackedResources : [];
    tracked.forEach((r: any, idx: number) => {
      rows.push({
        id: `res-${idx}`,
        resourceName: String(r?.name ?? '-'),
        resourceType: '跟踪资源',
        metricText: `计数 ${num(r?.count)}`,
        status: 'normal'
      });
    });
    hotResources.value = rows;

    // 兜底补充：blockedThreads 告警提示
    if (blockedThreads > 10 && !statusMessage.value) {
      statusMessage.value = `存在 ${blockedThreads} 个阻塞线程`;
    }
  } catch (error: any) {
    loadError.value = String(error?.message || '加载资源监控数据失败');
  } finally {
    loading.value = false;
  }
}

/** 刷新数据 */
async function handleRefresh() {
  await loadData();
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
      loadData();
    }, refreshInterval);
  }
}

function stopAutoRefresh() {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
}

/** 获取资源图标 */
function getResourceIcon(label: string) {
  const icons: Record<string, typeof ServerOutline> = {
    线程数: HardwareChipOutline,
    数据库连接: GitNetworkOutline,
    内存使用: ServerOutline,
    CPU使用率: AnalyticsOutline
  };
  return icons[label] || ServerOutline;
}

/** 获取资源颜色 */
function getResourceColor(usage: number) {
  if (usage > 90) return '#f5222d';
  if (usage > 70) return '#faad14';
  return '#52c41a';
}

onMounted(() => {
  loadData();
  startAutoRefresh();
});

onUnmounted(() => {
  stopAutoRefresh();
});

const formatUsage = (value?: number) => {
  return value?.toFixed(1) || '0.0';
};
</script>

<template>
  <div class="resource-management">
    <!-- 页面头部 -->
    <NCard :bordered="false" class="mb-4">
      <template #header>
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-4">
            <span class="text-lg font-medium">资源管理</span>
            <NTag
              :type="overallHealth === 'critical' ? 'error' : overallHealth === 'warning' ? 'warning' : 'success'"
              size="small"
            >
              {{ healthText }}
            </NTag>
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
            <NButton size="small" type="primary" @click="handleRefresh">
              <template #icon>
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
              </template>
              刷新
            </NButton>
          </NSpace>
        </div>
      </template>

      <NAlert v-if="loadError" type="error" closable class="mb-4" @close="loadError = null">
        {{ loadError }}
      </NAlert>

      <NSpin :show="loading">
        <!-- 资源状态概览 -->
        <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-4">
          <NGi v-for="stat in resourceStats" :key="stat.label">
            <NCard size="small" hoverable>
              <div class="resource-stat">
                <div class="stat-header">
                  <div class="stat-label">{{ stat.label }}</div>
                  <NIcon :color="getResourceColor(stat.usage)" size="18" aria-hidden="true">
                    <component :is="getResourceIcon(stat.label)" />
                  </NIcon>
                </div>
                <div class="stat-value">
                  <span class="value-number">{{ stat.value }}</span>
                  <span class="value-unit">/ {{ stat.max }}</span>
                </div>
                <div class="stat-usage-bar">
                  <div
                    class="usage-fill"
                    :style="{
                      width: `${Math.min(100, stat.usage)}%`,
                      backgroundColor: getResourceColor(stat.usage)
                    }"
                  ></div>
                </div>
                <div class="stat-footer">
                  <span class="usage-percent">{{ formatUsage(stat.usage) }}%</span>
                </div>
              </div>
            </NCard>
          </NGi>
        </NGrid>

        <!-- 资源报表 -->
        <NCard title="资源使用报表" size="small" class="mb-4">
          <template #header-extra>
            <NSpace :size="12">
              <NTag type="success" size="small">内存: {{ formatUsage(resourceStats[2]?.usage) }}%</NTag>
              <NTag type="info" size="small">CPU: {{ formatUsage(resourceStats[3]?.usage) }}%</NTag>
            </NSpace>
          </template>
          <div class="resource-chart">
            <NGrid v-if="resourceStats.length" :cols="2" :x-gap="24" :y-gap="16" responsive="screen" item-responsive>
              <NGi v-for="stat in resourceStats" :key="stat.label" span="2 m:1">
                <div class="mb-2 flex items-center justify-between">
                  <span>{{ stat.label }}</span>
                  <span :style="{ color: getResourceColor(stat.usage) }">{{ formatUsage(stat.usage) }}%</span>
                </div>
                <NProgress
                  type="line"
                  :percentage="Math.min(100, Number(stat.usage.toFixed(1)))"
                  :show-indicator="false"
                  :height="10"
                  :color="getResourceColor(stat.usage)"
                />
              </NGi>
            </NGrid>
            <NEmpty v-else description="暂无资源数据" size="small">
              <template #icon>
                <NIcon aria-hidden="true"><AnalyticsOutline /></NIcon>
              </template>
              <template #extra>
                <NStatistic label="物理内存使用率" :value="`${formatUsage(resourceStats[2]?.usage)}%`" />
              </template>
            </NEmpty>
          </div>
        </NCard>

        <!-- 资源历史 -->
        <NCard title="资源历史记录" size="small" class="mb-4">
          <NDataTable
            v-if="resourceHistory.length > 0"
            :columns="historyColumns"
            :data="resourceHistory"
            :bordered="false"
            :single-line="false"
            size="small"
          />
          <NEmpty v-else description="暂无历史记录" />
        </NCard>

        <!-- 热点资源 -->
        <NCard title="热点资源" size="small">
          <template #header-extra>
            <NSpace :size="12">
              <NIcon aria-hidden="true"><FlameOutline /></NIcon>
              <NText depth="3">Top {{ hotResources.length }} 热点资源</NText>
            </NSpace>
          </template>
          <NDataTable
            v-if="hotResources.length > 0"
            :columns="hotResourceColumns"
            :data="hotResources"
            :bordered="false"
            :single-line="false"
            size="small"
          />
          <NEmpty v-else description="暂无热点资源" />
        </NCard>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.resource-management {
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

.resource-stat {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.stat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.stat-label {
  font-size: 13px;
  color: var(--text-2);
}

.stat-value {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.value-number {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-1);
}

.value-unit {
  font-size: 12px;
  color: var(--text-3);
}

.stat-usage-bar {
  height: 6px;
  background: var(--fill-3);
  border-radius: 3px;
  overflow: hidden;
}

.usage-fill {
  height: 100%;
  border-radius: 3px;
  transition: width 0.3s ease;
}

.stat-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.usage-percent {
  font-size: 12px;
  color: var(--text-2);
}

.trend-info {
  display: flex;
  align-items: center;
  gap: 2px;
  font-size: 12px;
}

.trend-info.up {
  color: #f5222d;
}

.trend-info.down {
  color: #52c41a;
}

.trend-info.stable {
  color: var(--text-3);
}

.resource-chart {
  min-height: 200px;
}

.chart-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 200px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}
</style>
