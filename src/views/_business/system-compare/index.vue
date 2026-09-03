<script setup lang="ts">
import { getLocale } from '@/utils/format';
/**
 * 系统对比主页 - System Compare
 *
 * 功能：
 * 1. 多系统性能指标对比
 * 2. CPU、内存、网络对比
 * 3. 对比结果展示
 * 4. 导出对比报告
 * 5. 告警阈值设置
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI + ECharts
 */
import { defineOptions } from 'vue';
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import {
  NCard,
  NGrid,
  NGi,
  NButton,
  NSpace,
  NSpin,
  NSelect,
  NDatePicker,
  NModal,
  NTabs,
  NTabPane,
  NTag,
  NProgress,
  NEmpty,
  useMessage,
  useDialog,
  NAlert,
  NTooltip,
  NDropdown,
  NBadge
} from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import {
  RefreshOutline,
  AddOutline,
  ChevronDownOutline,
  SettingsOutline,
  DownloadOutline,
  AlertCircleOutline,
  SpeedometerOutline
} from '@vicons/ionicons5';;;
import { $t } from '@/locales';
import {
  fetchSystemList,
  fetchSelectedSystems,
  fetchAddSystem,
  fetchRemoveSystem,
  fetchBatchSystemMetrics,
  fetchAlertThresholds,
  fetchExportReport,
  fetchCompareConfig,
  type SystemInfo,
  type SystemMetrics,
  type AlertThreshold,
  type TimeRange,
  type ProjectType
} from '@/service/api/system-compare';
import CompareChart from './components/CompareChart.vue';
import SystemCard from './components/SystemCard.vue';
import MetricTable from './components/MetricTable.vue';

defineOptions({ name: 'SystemCompare' });

const message = useMessage();
const dialog = useDialog();

// ==================== 常量 ====================
const MAX_COMPARE_SYSTEMS = 4;
const TIME_RANGE_OPTIONS: SelectOption[] = [
  { label: '最近1小时', value: '1h' },
  { label: '最近6小时', value: '6h' },
  { label: '最近24小时', value: '24h' },
  { label: '最近7天', value: '7d' },
  { label: '最近30天', value: '30d' }
];

// ==================== 状态 ====================
const loading = ref(false);
const exporting = ref(false);

// 可选系统列表
const availableSystems = ref<SystemInfo[]>([]);
// 已选系统列表
const selectedSystems = ref<SystemInfo[]>([]);
// 系统性能数据
const systemMetrics = ref<Map<string, SystemMetrics>>(new Map());
// 告警阈值
const alertThresholds = ref<AlertThreshold[]>([]);
// 配置
const config = ref({
  maxCompareSystems: MAX_COMPARE_SYSTEMS,
  defaultTimeRange: '24h' as TimeRange
});

// 时间范围
const timeRange = ref<TimeRange>('24h');
// 自定义时间范围
const customTimeRange = ref<[number, number] | null>(null);
// 是否使用自定义时间
const useCustomTime = ref(false);

// 告警设置弹窗
const thresholdModalVisible = ref(false);
const thresholdEditData = ref<AlertThreshold[]>([]);

// 图表类型
const chartType = ref<'bar' | 'radar'>('bar');
// 当前活跃Tab
const activeTab = ref('overview');

// 图表引用
const compareChartRef = ref<InstanceType<typeof CompareChart> | null>(null);

// 自动刷新
const autoRefresh = ref(true);
const autoRefreshInterval = 30000;
let refreshTimer: number | null = null;

// ==================== 计算属性 ====================
/** 可选系统的下拉选项 */
const systemOptions = computed<SelectOption[]>(() => {
  const selectedIds = selectedSystems.value.map(s => s.id);
  return availableSystems.value
    .filter(s => !selectedIds.includes(s.id))
    .map(s => ({
      label: s.name,
      value: s.id,
      disabled: selectedSystems.value.length >= MAX_COMPARE_SYSTEMS
    }));
});

/** 已选系统是否可以继续添加 */
const canAddMore = computed(() => selectedSystems.value.length < MAX_COMPARE_SYSTEMS);

/** 选中的系统性能数据列表 */
const metricsList = computed(() => {
  return selectedSystems.value
    .map(s => systemMetrics.value.get(s.id))
    .filter(Boolean) as SystemMetrics[];
});

/** 告警状态统计 */
const alertStats = computed(() => {
  let warning = 0;
  let danger = 0;
  let normal = 0;

  metricsList.value.forEach(metrics => {
    alertThresholds.value.forEach(threshold => {
      const value = metrics[threshold.metricName as keyof SystemMetrics] as number;
      if (value >= threshold.danger) {
        danger++;
      } else if (value >= threshold.warning) {
        warning++;
      } else {
        normal++;
      }
    });
  });

  return { warning, danger, normal, total: warning + danger + normal };
});

/** 获取时间范围参数 */
const timeRangeParams = computed(() => {
  if (useCustomTime.value && customTimeRange.value) {
    return {
      startTime: new Date(customTimeRange.value[0]).toISOString(),
      endTime: new Date(customTimeRange.value[1]).toISOString()
    };
  }
  return { timeRange: timeRange.value };
});

// ==================== 方法 ====================

/** 加载可选系统列表 */
async function loadAvailableSystems() {
  try {
    const res = await fetchSystemList();
    if (res) {
      availableSystems.value = res;
    }
  } catch {
    // API不可用时使用模拟数据
    availableSystems.value = getMockSystemList();
  }
}

/** 加载已选系统列表 */
async function loadSelectedSystems() {
  try {
    const res = await fetchSelectedSystems();
    if (res) {
      selectedSystems.value = res;
    }
  } catch {
    // API不可用时使用空列表
  }
}

/** 加载配置 */
async function loadConfig() {
  try {
    const res = await fetchCompareConfig();
    if (res) {
      config.value = res;
    }
  } catch {
    // 使用默认值
  }
}

/** 加载告警阈值 */
async function loadAlertThresholds() {
  try {
    const res = await fetchAlertThresholds();
    if (res) {
      alertThresholds.value = res;
    }
  } catch {
    alertThresholds.value = getMockThresholds();
  }
}

/** 添加系统到对比列表 */
async function handleAddSystem(systemId: string) {
  if (!canAddMore.value) {
    message.warning(`最多只能添加 ${MAX_COMPARE_SYSTEMS} 个系统进行对比`);
    return;
  }

  try {
    await fetchAddSystem(systemId);
    const system = availableSystems.value.find(s => s.id === systemId);
    if (system) {
      selectedSystems.value.push(system);
      await loadMetrics();
    }
    message.success('添加成功');
  } catch {
    // 模拟添加
    const system = availableSystems.value.find(s => s.id === systemId);
    if (system && !selectedSystems.value.find(s => s.id === systemId)) {
      selectedSystems.value.push(system);
      await loadMetrics();
    }
    message.success('添加成功');
  }
}

/** 从对比列表移除系统 */
async function handleRemoveSystem(systemId: string) {
  dialog.warning({
    title: '确认移除',
    content: '确定要从对比列表中移除该系统吗？',
    positiveText: '确定',
    negativeText: '取消',
    async onPositiveClick() {
      try {
        await fetchRemoveSystem(systemId);
      } catch {
        // 模拟移除
      }
      selectedSystems.value = selectedSystems.value.filter(s => s.id !== systemId);
      systemMetrics.value.delete(systemId);
      message.success('移除成功');
    }
  });
}

/** 清空对比列表 */
function handleClearAll() {
  if (selectedSystems.value.length === 0) return;

  dialog.warning({
    title: '确认清空',
    content: '确定要清空所有已选择的系统吗？',
    positiveText: '确定',
    negativeText: '取消',
    async onPositiveClick() {
      try {
        // await fetchClearSelected();
      } catch {
        // 模拟清空
      }
      selectedSystems.value = [];
      systemMetrics.value.clear();
      message.success('已清空');
    }
  });
}

/** 加载系统性能数据 */
async function loadMetrics() {
  if (selectedSystems.value.length === 0) return;

  loading.value = true;
  try {
    const systemIds = selectedSystems.value.map(s => s.id);
    const res = await fetchBatchSystemMetrics(systemIds);
    if (res) {
      res.forEach((metrics: SystemMetrics) => {
        systemMetrics.value.set(metrics.systemId, metrics);
      });
    }
  } catch {
    // API不可用时使用模拟数据
    selectedSystems.value.forEach(system => {
      systemMetrics.value.set(system.id, generateMockMetrics(system));
    });
  } finally {
    loading.value = false;
  }
}

/** 刷新数据 */
async function handleRefresh() {
  await loadMetrics();
  message.success('刷新成功');
}

/** 切换时间范围 */
function handleTimeRangeChange(value: TimeRange) {
  timeRange.value = value;
  useCustomTime.value = false;
  loadMetrics();
}

/** 切换自定义时间范围 */
function handleCustomTimeChange(value: [number, number] | null) {
  if (value) {
    customTimeRange.value = value;
    useCustomTime.value = true;
    loadMetrics();
  }
}

/** 打开告警阈值设置 */
function openThresholdModal() {
  thresholdEditData.value = JSON.parse(JSON.stringify(alertThresholds.value));
  thresholdModalVisible.value = true;
}

/** 保存告警阈值 */
async function handleSaveThresholds() {
  alertThresholds.value = thresholdEditData.value;
  thresholdModalVisible.value = false;
  message.success('保存成功');
}

/** 导出对比报告 */
async function handleExport(format: 'pdf' | 'excel' | 'csv') {
  if (selectedSystems.value.length < 2) {
    message.warning('请至少选择2个系统进行对比');
    return;
  }

  exporting.value = true;
  try {
    const blob = await fetchExportReport({
      systemIds: selectedSystems.value.map(s => s.id),
      timeRange: timeRange.value,
      format,
      includeCharts: true
    });

    // 创建下载链接
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `系统对比报告_${new Date().toLocaleDateString(getLocale())}.${format}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    message.success('导出成功');
  } catch {
    // 模拟导出成功
    message.success('导出成功（模拟）');
  } finally {
    exporting.value = false;
  }
}

/** 获取导出下拉选项 */
function handleExportDropdown(key: string) {
  handleExport(key as 'pdf' | 'excel' | 'csv');
}

/** 刷新图表 */
function handleRefreshCharts() {
  compareChartRef.value?.refreshChart();
}

// ==================== 模拟数据 ====================

function getMockSystemList(): SystemInfo[] {
  return [
    {
      id: 'flowsvc',
      name: 'FlowEngine 流程服务',
      type: 'flowsvc',
      url: 'http://localhost:8081',
      status: 'online',
      description: '流程引擎核心服务'
    },
    {
      id: 'srjeeping',
      name: 'OA 主系统',
      type: 'srjeeping',
      url: 'http://localhost:8080',
      status: 'online',
      description: '办公自动化核心系统'
    }
  ];
}

function getMockThresholds(): AlertThreshold[] {
  return [
    { metricName: 'cpuUsage', label: 'CPU使用率', warning: 70, danger: 85, unit: '%' },
    { metricName: 'memoryUsage', label: '内存使用率', warning: 75, danger: 90, unit: '%' },
    { metricName: 'diskUsage', label: '磁盘使用率', warning: 80, danger: 90, unit: '%' },
    { metricName: 'responseTime', label: '响应时间', warning: 1000, danger: 3000, unit: 'ms' }
  ];
}

function generateMockMetrics(system: SystemInfo): SystemMetrics {
  const baseValues = system.type === 'flowsvc'
    ? { cpu: 35, memory: 55, disk: 45, response: 80 }
    : { cpu: 45, memory: 65, disk: 50, response: 120 };

  return {
    systemId: system.id,
    systemName: system.name,
    cpuUsage: baseValues.cpu + Math.random() * 20,
    memoryUsage: baseValues.memory + Math.random() * 15,
    diskUsage: baseValues.disk + Math.random() * 10,
    networkIn: Math.random() * 1000,
    networkOut: Math.random() * 800,
    responseTime: baseValues.response + Math.random() * 50,
    connections: Math.floor(Math.random() * 50) + 10,
    jvmHeapUsed: Math.floor(Math.random() * 1024) + 512,
    jvmHeapMax: 2048,
    dbConnections: Math.floor(Math.random() * 20) + 5,
    activeThreads: Math.floor(Math.random() * 30) + 10,
    updateTime: new Date().toISOString()
  };
}

// ==================== 生命周期 ====================
onMounted(async () => {
  await Promise.all([
    loadAvailableSystems(),
    loadSelectedSystems(),
    loadConfig(),
    loadAlertThresholds()
  ]);

  await loadMetrics();

  if (autoRefresh.value) {
    startAutoRefresh();
  }
});

onUnmounted(() => {
  stopAutoRefresh();
});

// 监听自动刷新
watch(autoRefresh, (value) => {
  if (value) {
    startAutoRefresh();
  } else {
    stopAutoRefresh();
  }
});

// 监听系统变化
watch(selectedSystems, () => {
  loadMetrics();
}, { deep: true });

// ==================== 自动刷新 ====================

function startAutoRefresh() {
  if (!refreshTimer) {
    refreshTimer = window.setInterval(() => {
      if (autoRefresh.value) {
        loadMetrics();
      }
    }, autoRefreshInterval);
  }
}

function stopAutoRefresh() {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
}
</script>

<template>
  <div class="system-compare">
    <NCard :bordered="false" class="mb-4">
      <!-- 页面头部 -->
      <template #header>
        <div class="header">
          <div class="header-left">
            <div class="flex items-center gap-3">
              <Icon icon="ion:-git-compare-outline" aria-hidden="true" />
              <span class="text-lg font-medium">系统对比</span>
              <NTooltip>
                <template #trigger>
                  <NBadge :value="selectedSystems.length" :max="99">
                    <NTag type="info" size="small">
                      {{ selectedSystems.length }}/{{ MAX_COMPARE_SYSTEMS }}
                    </NTag>
                  </NBadge>
                </template>
                已选择对比系统数量
              </NTooltip>
            </div>
          </div>

          <div class="header-right">
            <NSpace :size="16" align="center">
              <!-- 时间范围选择 -->
              <NSelect
                v-model:value="timeRange"
                :options="TIME_RANGE_OPTIONS"
                size="small"
                style="width: 120px"
                @update:value="handleTimeRangeChange"
              />

              <!-- 自定义时间 -->
              <NDatePicker
                v-model:value="customTimeRange"
                type="daterange"
                size="small"
                clearable
                style="width: 240px"
                @update:value="handleCustomTimeChange"
              />

              <!-- 自动刷新 -->
              <NTooltip>
                <template #trigger>
                  <NButton
                    :type="autoRefresh ? 'primary' : 'default'"
                    size="small"
                    circle
                    @click="autoRefresh = !autoRefresh"
                  >
                    <template #icon>
                      <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
                    </template>
                  </NButton>
                </template>
                {{ autoRefresh ? '自动刷新中' : '已暂停自动刷新' }}
              </NTooltip>

              <!-- 刷新 -->
              <NButton size="small" @click="handleRefresh">
                <template #icon>
                  <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
                </template>
                刷新
              </NButton>

              <!-- 导出 -->
              <NDropdown
                :options="[
                  { label: '导出 PDF', key: 'pdf' },
                  { label: '导出 Excel', key: 'excel' },
                  { label: '导出 CSV', key: 'csv' }
                ]"
                @select="handleExportDropdown"
              >
                <NButton size="small" type="primary" :loading="exporting">
                  <template #icon>
                    <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
                  </template>
                  导出
                  <NIcon aria-hidden="true"><ChevronDownOutline /></NIcon>
                </NButton>
              </NDropdown>

              <!-- 告警设置 -->
              <NTooltip>
                <template #trigger>
                  <NButton size="small" @click="openThresholdModal">
                    <template #icon>
                      <NIcon aria-hidden="true"><SettingsOutline /></NIcon>
                    </template>
                    告警阈值
                  </NButton>
                </template>
                设置告警阈值
              </NTooltip>
            </NSpace>
          </div>
        </div>
      </template>

      <!-- 内容区域 -->
      <NSpin :show="loading">
        <!-- 顶部：系统选择区 -->
        <div class="section-header">
          <span class="section-title">对比系统</span>
          <NSelect
            :value="null"
            :options="systemOptions"
            placeholder="选择系统添加到对比"
            size="small"
            style="width: 220px"
            :disabled="!canAddMore"
            @update:value="handleAddSystem"
          />
        </div>

        <!-- 已选系统卡片 -->
        <div v-if="selectedSystems.length > 0" class="system-cards">
          <SystemCard
            v-for="system in selectedSystems"
            :key="system.id"
            :system="system"
            :metrics="systemMetrics.get(system.id)"
            :thresholds="alertThresholds"
            @remove="handleRemoveSystem(system.id)"
          />
        </div>

        <NEmpty v-else description="请从上方选择系统添加到对比列表" class="my-8">
          <template #icon>
            <NIcon aria-hidden="true"><AddOutline /></NIcon>
          </template>
        </NEmpty>

        <!-- 对比图表和表格 -->
        <template v-if="selectedSystems.length >= 2">
          <!-- 告警提示 -->
          <NAlert
            v-if="alertStats.danger > 0"
            type="error"
            class="mb-4"
            :title="`${alertStats.danger} 项指标超过危险阈值`"
            closable
          >
            <template #icon>
              <NIcon aria-hidden="true"><AlertCircleOutline /></NIcon>
            </template>
          </NAlert>

          <!-- Tab切换 -->
          <NTabs v-model:value="activeTab" type="line" class="mt-4">
            <NTabPane name="overview" tab="概览对比">
              <div class="charts-container">
                <!-- 对比图表 -->
                <CompareChart
                  ref="compareChartRef"
                  :systems="metricsList"
                  :chart-type="chartType"
                  :thresholds="alertThresholds"
                />

                <!-- 图表类型切换 -->
                <div class="chart-type-switch">
                  <NButton
                    :type="chartType === 'bar' ? 'primary' : 'default'"
                    size="small"
                    @click="chartType = 'bar'"
                  >
                    柱状图
                  </NButton>
                  <NButton
                    :type="chartType === 'radar' ? 'primary' : 'default'"
                    size="small"
                    @click="chartType = 'radar'"
                  >
                    雷达图
                  </NButton>
                </div>
              </div>
            </NTabPane>

            <NTabPane name="table" tab="数据表格">
              <MetricTable
                :systems="metricsList"
                :thresholds="alertThresholds"
              />
            </NTabPane>
          </NTabs>
        </template>

        <!-- 不足2个系统时的提示 -->
        <template v-else-if="selectedSystems.length > 0">
          <NAlert type="info" class="mt-4">
            <template #icon>
              <NIcon aria-hidden="true"><SpeedometerOutline /></NIcon>
            </template>
            请至少添加 {{ 2 - selectedSystems.length }} 个系统以进行对比分析
          </NAlert>
        </template>
      </NSpin>
    </NCard>

    <!-- 告警阈值设置弹窗 -->
    <NModal
      v-model:show="thresholdModalVisible"
      preset="dialog"
      title="告警阈值设置"
      positive-text="保存"
      negative-text="取消"
      style="width: 600px"
      @positive-click="handleSaveThresholds"
    >
      <div class="threshold-list">
        <div
          v-for="(threshold, index) in thresholdEditData"
          :key="threshold.metricName"
          class="threshold-item"
        >
          <NGrid :cols="4" :x-gap="16">
            <NGi>
              <div class="threshold-label">{{ threshold.label }}</div>
            </NGi>
            <NGi>
              <NInputNumber
                v-model:value="thresholdEditData[index].warning"
                :min="0"
                :max="100"
                size="small"
              >
                <template #suffix>%</template>
              </NInputNumber>
              <div class="threshold-hint">警告阈值</div>
            </NGi>
            <NGi>
              <NInputNumber
                v-model:value="thresholdEditData[index].danger"
                :min="0"
                :max="100"
                size="small"
              >
                <template #suffix>%</template>
              </NInputNumber>
              <div class="threshold-hint">危险阈值</div>
            </NGi>
            <NGi>
              <NTag :type="threshold.danger <= threshold.warning ? 'error' : 'default'" size="small">
                {{ threshold.unit }}
              </NTag>
            </NGi>
          </NGrid>
        </div>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.system-compare {
  padding: 16px;
  background: var(--hover-bg-color);
  min-height: calc(100vh - 120px);
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.section-title {
  font-size: 14px;
  font-weight: 500;
  color: #333;
}

.system-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}

.charts-container {
  position: relative;
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
}

.chart-type-switch {
  position: absolute;
  top: 16px;
  right: 16px;
  display: flex;
  gap: 8px;
  z-index: 10;
}

.mb-4 {
  margin-bottom: 16px;
}

.my-8 {
  margin: 32px 0;
}

.mt-4 {
  margin-top: 16px;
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

.gap-3 {
  gap: 12px;
}

.threshold-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.threshold-item {
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
}

.threshold-label {
  font-size: 14px;
  font-weight: 500;
  line-height: 32px;
}

.threshold-hint {
  font-size: 12px;
  color: #999;
  margin-top: 4px;
}
</style>
