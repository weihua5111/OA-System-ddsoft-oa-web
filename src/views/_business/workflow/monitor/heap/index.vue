<script setup lang="ts">
/**
 * 堆内存监控页面 - Heap Memory Monitoring
 *
 * 数据全部来自本项目后端 /workflow/monitor/heap/{status,report,history}（JMX 实时采集），
 * 已移除早期的 Math.random 模拟兜底数据与随机柱状图。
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
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  AlertCircleOutline,
  BarChartOutline,
  CheckmarkCircleOutline,
  RefreshOutline,
  ServerOutline
} from '@vicons/ionicons5';
import { fetchHeapHistory, fetchHeapReport, fetchHeapStatus } from '@/service/api/workflow/workflow-monitor';

defineOptions({ name: 'WorkflowHeapMonitor' });

// 兼容后端全局 Jackson 把 Long/Double 序列化成字符串的情况
function num(value: unknown, def = 0): number {
  if (value === null || value === undefined || value === '') return def;
  const n = typeof value === 'number' ? value : Number(String(value).replace('%', '').trim());
  return Number.isFinite(n) ? n : def;
}

const loading = ref(false);
const autoRefresh = ref(true);
const refreshInterval = 30000;
let refreshTimer: number | null = null;
const loadError = ref<string | null>(null);

const heapStatus = ref({
  heapUsed: 0,
  heapMax: 0,
  heapCommitted: 0,
  nonHeapUsed: 0,
  nonHeapMax: 0,
  usagePercent: 0,
  gcCount: 0,
  gcTime: 0,
  youngGcCount: 0,
  oldGcCount: 0,
  statusMessage: ''
});

/** GC 收集器实时统计（来自 GarbageCollectorMXBean） */
const gcInfoList = ref<
  Array<{
    name: string;
    collectionCount: number;
    collectionTime: number;
    collectionTimeFormatted: string;
  }>
>([]);

/** 堆内存历史采样（后端每 5 秒采样一次，最多保留 60 条） */
const heapReportData = ref<Array<{ time: string; used: number; max: number; usageKey: string; usageLabel: string }>>(
  []
);

const heapUsedGB = computed(() => (heapStatus.value.heapUsed / 1024 / 1024 / 1024).toFixed(2));
const heapMaxGB = computed(() => (heapStatus.value.heapMax / 1024 / 1024 / 1024).toFixed(2));
const nonHeapUsedMB = computed(() => (heapStatus.value.nonHeapUsed / 1024 / 1024).toFixed(2));
const heapUsagePercent = computed(() => Math.max(0, Math.min(100, Math.round(heapStatus.value.usagePercent))));

const healthStatusColor = computed(() => {
  if (heapUsagePercent.value > 90) return '#f5222d';
  if (heapUsagePercent.value > 70) return '#faad14';
  return '#52c41a';
});

const healthStatusText = computed(() => {
  if (heapStatus.value.statusMessage) return heapStatus.value.statusMessage;
  if (heapUsagePercent.value > 90) return '危险';
  if (heapUsagePercent.value > 70) return '警告';
  return '正常';
});

/** GC 信息表格列（真实 GarbageCollectorMXBean 数据） */
const gcHistoryColumns: DataTableColumns = [
  { title: 'GC 收集器', key: 'name', minWidth: 200 },
  { title: 'GC 次数', key: 'collectionCount', width: 120 },
  {
    title: '总耗时(ms)',
    key: 'collectionTime',
    width: 140,
    render: row => num(row.collectionTime).toFixed(0)
  },
  { title: '总耗时', key: 'collectionTimeFormatted', minWidth: 160 }
];

function formatSampleTime(ts: unknown): string {
  const ms = num(ts, 0);
  if (!ms) return '';
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
}

function pickUsagePercent(source: Record<string, any>, heapUsed: number, heapMax: number): number {
  const direct = num(source?.usagePercentValue, Number.NaN);
  if (Number.isFinite(direct)) return direct;
  const parsed = num(source?.usagePercent, Number.NaN);
  if (Number.isFinite(parsed)) {
    // 兼容 "12.34%" 与 0~1 小数两种历史口径
    if (parsed > 0 && parsed <= 1 && heapUsed > 0 && heapMax > 0) {
      return (heapUsed / heapMax) * 100;
    }
    return parsed;
  }
  return heapMax > 0 ? (heapUsed / heapMax) * 100 : 0;
}

async function loadHeapData() {
  loading.value = true;
  loadError.value = null;
  try {
    const [statusRes, reportRes, historyRes] = await Promise.allSettled([
      fetchHeapStatus(),
      fetchHeapReport(),
      fetchHeapHistory()
    ]);

    // ---------- 状态 ----------
    if (statusRes.status === 'fulfilled') {
      const data: any = statusRes.value?.data;
      if (data) {
        const heapUsed = num(data.heapUsed ?? data.used);
        const heapMax = num(data.heapMax ?? data.max);
        const usagePercent = pickUsagePercent(data, heapUsed, heapMax);
        heapStatus.value = {
          ...heapStatus.value,
          heapUsed,
          heapMax,
          heapCommitted: num(data.heapCommitted ?? data.committed),
          nonHeapUsed: num(data.nonHeapUsed),
          nonHeapMax: num(data.nonHeapMax),
          usagePercent
        };
      } else if ((statusRes.value as any)?.error) {
        loadError.value = String((statusRes.value as any).error?.message || '获取堆内存状态失败');
      }
    } else {
      loadError.value = String((statusRes as any).reason?.message || '获取堆内存状态失败');
    }

    // ---------- 报表（GC + 采样） ----------
    if (reportRes.status === 'fulfilled') {
      const data: any = reportRes.value?.data;
      if (data) {
        const gcInfos: any[] = Array.isArray(data.gcInfo) ? data.gcInfo : [];
        gcInfoList.value = gcInfos.map(gc => ({
          name: String(gc?.name ?? '-'),
          collectionCount: num(gc?.collectionCount),
          collectionTime: num(gc?.collectionTime),
          collectionTimeFormatted: String(gc?.collectionTimeFormatted ?? '')
        }));
        const gcCount = gcInfos.length
          ? gcInfos.reduce((sum, gc) => sum + num(gc?.collectionCount), 0)
          : num(data.gcCount);
        const gcTime = gcInfos.length
          ? gcInfos.reduce((sum, gc) => sum + num(gc?.collectionTime), 0)
          : num(data.gcTime);
        // G1/Parallel/CMS/Serial 等分区收集器按名称区分新生代/老年代
        const isYoung = (name: string) => /young|scavenge|parnew|copy/i.test(name);
        const isOld = (name: string) => /old|marksweep|cms|full|g1 concurrent/i.test(name);
        let youngGcCount = 0;
        let oldGcCount = 0;
        gcInfos.forEach(gc => {
          const name = String(gc?.name ?? '');
          if (isYoung(name)) youngGcCount += num(gc?.collectionCount);
          else if (isOld(name)) oldGcCount += num(gc?.collectionCount);
        });

        heapStatus.value = {
          ...heapStatus.value,
          gcCount,
          gcTime,
          youngGcCount,
          oldGcCount,
          statusMessage: String(data.statusMessage ?? '')
        };

        const samples: any[] = Array.isArray(data.samples) ? data.samples : [];
        if (samples.length) {
          heapReportData.value = samples.map(sample => {
            const used = num(sample?.used);
            const max = num(sample?.max) || heapStatus.value.heapMax;
            const pct = max > 0 ? Math.min(100, (used / max) * 100) : 0;
            return {
              time: formatSampleTime(sample?.timestamp),
              used,
              max,
              usageKey: pct.toFixed(0),
              usageLabel: `${pct.toFixed(2)}%`
            };
          });
        }
      }
    }

    // 报表无采样时用历史接口的 records 补齐
    if (!heapReportData.value.length && historyRes.status === 'fulfilled') {
      const data: any = historyRes.value?.data;
      const records: any[] = Array.isArray(data?.records) ? data.records : [];
      heapReportData.value = records.map(record => {
        const used = num(record?.used);
        const max = num(record?.max) || heapStatus.value.heapMax;
        const pct = max > 0 ? Math.min(100, (used / max) * 100) : 0;
        return {
          time: String(record?.time ?? ''),
          used,
          max,
          usageKey: pct.toFixed(0),
          usageLabel: `${pct.toFixed(2)}%`
        };
      });
    }
  } catch (error: any) {
    loadError.value = String(error?.message || '加载堆内存监控数据失败');
  } finally {
    loading.value = false;
  }
}

/** 手动刷新 */
async function handleRefresh() {
  await loadHeapData();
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
      loadHeapData();
    }, refreshInterval);
  }
}

function stopAutoRefresh() {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
}

onMounted(() => {
  loadHeapData();
  startAutoRefresh();
});

onUnmounted(() => {
  stopAutoRefresh();
});
</script>

<template>
  <div class="heap-monitor">
    <!-- 页面头部 -->
    <NCard :bordered="false" class="mb-4">
      <template #header>
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-4">
            <span class="text-lg font-medium">堆内存监控</span>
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
        <!-- 内存健康状态提示 -->
        <NAlert
          :type="heapUsagePercent > 90 ? 'error' : heapUsagePercent > 70 ? 'warning' : 'success'"
          class="mb-4"
          closable
        >
          <template #header>
            <div class="flex items-center gap-2">
              <NIcon size="18" aria-hidden="true">
                <CheckmarkCircleOutline v-if="heapUsagePercent <= 70" />
                <AlertCircleOutline v-else />
              </NIcon>
              <span>堆内存状态: {{ healthStatusText }}</span>
              <NTag
                :type="heapUsagePercent > 90 ? 'error' : heapUsagePercent > 70 ? 'warning' : 'success'"
                size="small"
              >
                使用率: {{ heapUsagePercent }}%
              </NTag>
            </div>
          </template>
          <span>已使用: {{ heapUsedGB }}GB / 最大: {{ heapMaxGB }}GB</span>
        </NAlert>

        <!-- 堆内存状态卡片 -->
        <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-4">
          <!-- 已使用堆内存 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="已使用堆内存" :value="heapUsedGB + ' GB'">
                <template #prefix>
                  <NIcon aria-hidden="true"><BarChartOutline /></NIcon>
                </template>
              </NStatistic>
            </NCard>
          </NGi>

          <!-- 最大堆内存 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="最大堆内存" :value="heapMaxGB + ' GB'">
                <template #prefix>
                  <NIcon aria-hidden="true"><BarChartOutline /></NIcon>
                </template>
              </NStatistic>
            </NCard>
          </NGi>

          <!-- 堆内存使用率 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="堆内存使用率" :value="heapUsagePercent + '%'">
                <template #prefix>
                  <NIcon aria-hidden="true"><BarChartOutline /></NIcon>
                </template>
                <template #suffix>
                  <NProgress
                    type="line"
                    :percentage="heapUsagePercent"
                    :show-indicator="false"
                    :height="8"
                    :border-radius="4"
                    :fill-border-radius="4"
                    :color="healthStatusColor"
                    style="width: 60px"
                  />
                </template>
              </NStatistic>
            </NCard>
          </NGi>

          <!-- GC总次数 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="GC总次数" :value="heapStatus.gcCount">
                <template #prefix>
                  <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
                </template>
              </NStatistic>
            </NCard>
          </NGi>
        </NGrid>

        <!-- 堆内存详情卡片 -->
        <NGrid :cols="3" :x-gap="16" :y-gap="16" class="mb-4">
          <!-- GC时间 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="GC总耗时" :value="(heapStatus.gcTime / 1000).toFixed(2) + ' s'">
                <template #prefix>
                  <NIcon aria-hidden="true"><ServerOutline /></NIcon>
                </template>
              </NStatistic>
            </NCard>
          </NGi>

          <!-- Young GC次数 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="Young GC次数" :value="heapStatus.youngGcCount">
                <template #prefix>
                  <NIcon aria-hidden="true"><BarChartOutline /></NIcon>
                </template>
              </NStatistic>
            </NCard>
          </NGi>

          <!-- Old GC次数 -->
          <NGi>
            <NCard size="small" hoverable>
              <NStatistic label="Old GC次数" :value="heapStatus.oldGcCount">
                <template #prefix>
                  <NIcon aria-hidden="true"><BarChartOutline /></NIcon>
                </template>
              </NStatistic>
            </NCard>
          </NGi>
        </NGrid>

        <!-- 标签页 -->
        <NCard :bordered="false">
          <NTabs type="line">
            <NTabPane name="report" tab="堆内存报表">
              <div class="report-container">
                <div class="report-title">
                  堆内存使用率历史趋势（后端实时采样，最近 {{ heapReportData.length }} 个采样点）
                </div>
                <div v-if="heapReportData.length" class="report-chart">
                  <div v-for="(item, index) in heapReportData" :key="index" class="report-bar">
                    <div
                      class="report-bar-fill"
                      :style="{ height: `${item.usageKey}%` }"
                      :title="`${item.time}: ${(item.used / 1024 / 1024 / 1024).toFixed(2)}GB (${item.usageLabel})`"
                    ></div>
                    <div class="report-bar-label">{{ item.usageKey }}%</div>
                  </div>
                </div>
                <NEmpty v-else description="暂无采样数据（后端每 5 秒采样一次，稍候刷新）" style="padding: 48px 0" />
                <div class="report-legend">
                  <div class="legend-item">
                    <div class="legend-color" style="background: #1890ff"></div>
                    <span>已使用内存</span>
                  </div>
                  <div class="legend-item">
                    <div class="legend-color" style="background: var(--hover-bg-color)"></div>
                    <span>可用内存</span>
                  </div>
                </div>
              </div>
            </NTabPane>

            <NTabPane name="history" tab="GC信息">
              <NDataTable
                :columns="gcHistoryColumns"
                :data="gcInfoList"
                :bordered="false"
                :single-line="false"
                size="small"
              />
            </NTabPane>
          </NTabs>
        </NCard>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.heap-monitor {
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

.report-container {
  padding: 16px;
}

.report-title {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 16px;
  color: var(--text-1);
}

.report-chart {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  height: 200px;
  padding: 16px 0;
  border-bottom: 1px solid var(--line-color);
}

.report-bar {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  height: 100%;
  justify-content: flex-end;
  margin: 0 2px;
}

.report-bar-fill {
  width: 100%;
  background: linear-gradient(180deg, #1890ff 0%, #69c0ff 100%);
  border-radius: 2px 2px 0 0;
  min-height: 2px;
  transition: height 0.3s ease;
}

.report-bar-label {
  font-size: 10px;
  color: var(--text-3);
  margin-top: 4px;
  transform: rotate(-45deg);
  transform-origin: top left;
  white-space: nowrap;
}

.report-legend {
  display: flex;
  justify-content: center;
  gap: 24px;
  margin-top: 16px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--text-3);
}

.legend-color {
  width: 12px;
  height: 12px;
  border-radius: 2px;
}
</style>
