<script setup lang="ts">
import { getLocale } from '@/utils/format';
/**
 * 数据报表页面
 * @author chenweihua
 * @description 指标数据报表展示，包含多种图表类型
 */
import { ref, reactive, onMounted, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NCard,
  NInput,
  NInputGroup,
  NButton,
  NIcon,
  NSpace,
  NSelect,
  NDatePicker,
  NGrid,
  NGridItem,
  NTag,
  NText,
  NAlert,
  useMessage,
  NSpin,
  NModal,
  NDataTable,
  NPagination
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { VNode } from 'vue';
;
import * as echarts from 'echarts';
import {
  fetchIndicatorReport,
  fetchWarningHistory,
  toggleIndicatorFollow,
  type IndicatorReport,
  type WarningHistory
} from '@/service/api/onlineform/indicator';
import { $t } from '@/locales';

defineOptions({
  name: 'ReportDashboard'
});

// ============ 路由与状态 ============
const route = useRoute();
const router = useRouter();
const message = useMessage();

// 加载状态
const loading = ref(false);

// 表单ID
const formId = computed(() => Number(route.query.formId) || 0);

// 报表数据
const reportData = ref<Partial<IndicatorReport>>({});

// 关注状态
const isFollowed = ref(false);
const followLoading = ref(false);

// 搜索条件
const searchParams = reactive({
  userId: '',
  userName: '',
  deptId: '',
  startTime: null as number | null,
  endTime: null as number | null
});

// 时间范围选项
const timeRangeOptions = [
  { label: '今日', value: 'today' },
  { label: '本周', value: 'week' },
  { label: '本月', value: 'month' },
  { label: '本年', value: 'year' },
  { label: '自定义', value: 'custom' }
];

const selectedTimeRange = ref<string | null>('month');

// 部门列表 (placeholder)
const deptOptions = ref<{ label: string; value: string }[]>([]);

// 预警历史弹窗
const showWarningHistory = ref(false);
const warningHistoryData = ref<WarningHistory[]>([]);
const warningHistoryTotal = ref(0);
const warningHistoryLoading = ref(false);
const warningPagination = reactive({
  page: 1,
  pageSize: 20
});

// ============ 图表引用 ============
const chart1Ref = ref<HTMLDivElement | null>(null);
const chart2Ref = ref<HTMLDivElement | null>(null);
const chart3Ref = ref<HTMLDivElement | null>(null);
const chart5Ref = ref<HTMLDivElement | null>(null);
const chart6Ref = ref<HTMLDivElement | null>(null);
const manyChartRef = ref<HTMLDivElement | null>(null);

let chart1Instance: echarts.ECharts | null = null;
let chart2Instance: echarts.ECharts | null = null;
let chart3Instance: echarts.ECharts | null = null;
let chart5Instance: echarts.ECharts | null = null;
let chart6Instance: echarts.ECharts | null = null;
let manyChartInstance: echarts.ECharts | null = null;

// ============ 生命周期 ============
onMounted(async () => {
  if (formId.value) {
    await fetchReportData();
  }
  // 监听窗口变化
  window.addEventListener('resize', handleResize);
});

function handleResize() {
  chart1Instance?.resize();
  chart2Instance?.resize();
  chart3Instance?.resize();
  chart5Instance?.resize();
  chart6Instance?.resize();
  manyChartInstance?.resize();
}

// ============ 数据获取 ============
async function fetchReportData() {
  loading.value = true;
  try {
    const res = await fetchIndicatorReport({
      formId: formId.value,
      userId: searchParams.userId || undefined,
      deptId: searchParams.deptId || undefined,
      startTime: searchParams.startTime ? formatDate(searchParams.startTime) : undefined,
      endTime: searchParams.endTime ? formatDate(searchParams.endTime) : undefined
    });

    if (res?.data) {
      reportData.value = res.data;
      isFollowed.value = res.data.ifFollowWithInterest || false;
      // 更新图表
      nextTick(() => {
        updateCharts();
      });
    }
  } catch {
    message.error('获取报表数据失败');
  } finally {
    loading.value = false;
  }
}

// 格式化日期
function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toISOString().split('T')[0];
}

// ============ 图表更新 ============
function nextTick(callback: () => void) {
  setTimeout(callback, 100);
}

function updateCharts() {
  updateChart1();
  updateChart2();
  updateChart3();
  updateChart5();
  updateChart6();
  updateManyChart();
}

// 单值指标卡片 (chart1)
function updateChart1() {
  if (!chart1Ref.value || !reportData.value.oneFieldData) return;

  const data = reportData.value.oneFieldData;
  const valueTypes = reportData.value.valueType ? JSON.parse(reportData.value.valueType) : [];

  chart1Instance = echarts.init(chart1Ref.value);

  const option: echarts.EChartsOption = {
    title: {
      text: '单值指标',
      left: 'center',
      top: 10,
      textStyle: { fontSize: 16, fontWeight: 500 }
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '10%',
      top: '15%',
      containLabel: true
    },
    tooltip: { trigger: 'axis' },
    legend: { bottom: 0, type: 'scroll' },
    xAxis: {
      type: 'category',
      data: ['当期值', '累计值', '平均值']
    },
    yAxis: { type: 'value' },
    series: [
      {
        name: '当前值',
        type: 'bar',
        data: [data.currentValue || 0, data.accumulateValue || 0, data.averageValue || 0],
        itemStyle: { color: '#1890ff' }
      },
      {
        name: '同比',
        type: 'line',
        data: [data.yoyCurrentValue || 0, data.yoyAccumulateValue || 0, data.yoyAverageValue || 0],
        itemStyle: { color: '#52c41a' }
      },
      {
        name: '环比',
        type: 'line',
        data: [data.qoqCurrentValue || 0, data.qoqAccumulateValue || 0, data.qoqAverageValue || 0],
        itemStyle: { color: '#faad14' }
      }
    ]
  };

  chart1Instance.setOption(option);
}

// 预警监控 (chart2)
function updateChart2() {
  if (!chart2Ref.value || !reportData.value.warningFieldValue) return;

  chart2Instance = echarts.init(chart2Ref.value);

  const warningValue = reportData.value.warningFieldValue || 0;
  const maxValue = warningValue * 1.5;

  const option: echarts.EChartsOption = {
    title: {
      text: '预警监控',
      left: 'center',
      top: 10,
      textStyle: { fontSize: 16, fontWeight: 500 }
    },
    series: [
      {
        type: 'gauge',
        startAngle: 180,
        endAngle: 0,
        min: 0,
        max: maxValue,
        splitNumber: 5,
        axisLine: {
          lineStyle: {
            width: 20,
            color: [
              [0.3, '#52c41a'],
              [0.7, '#faad14'],
              [1, '#f5222d']
            ]
          }
        },
        pointer: { itemStyle: { color: '#1890ff' }, width: 5 },
        axisTick: { distance: -20, length: 5 },
        splitLine: { distance: -20, length: 10 },
        axisLabel: { distance: 15, color: '#999' },
        detail: {
          valueAnimation: true,
          formatter: '{value}',
          color: '#333',
          fontSize: 24,
          offsetCenter: [0, '70%']
        },
        data: [{ value: warningValue, name: '预警值' }]
      }
    ]
  };

  chart2Instance.setOption(option);
}

// 年度趋势 (chart3)
function updateChart3() {
  if (!chart3Ref.value || !reportData.value.mapAccumulate?.length) return;

  chart3Instance = echarts.init(chart3Ref.value);

  const trendData = reportData.value.mapAccumulate || [];

  const option: echarts.EChartsOption = {
    title: {
      text: '年度趋势',
      left: 'center',
      top: 10,
      textStyle: { fontSize: 16, fontWeight: 500 }
    },
    tooltip: { trigger: 'axis' },
    legend: { bottom: 0, data: ['当期值', '上期值'] },
    grid: { left: '3%', right: '4%', bottom: '15%', top: '15%', containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: trendData.map(item => item.month || '')
    },
    yAxis: { type: 'value' },
    series: [
      {
        name: '当期值',
        type: 'line',
        smooth: true,
        data: trendData.map(item => item.currentValue || 0),
        areaStyle: { opacity: 0.3 },
        itemStyle: { color: '#1890ff' }
      },
      {
        name: '上期值',
        type: 'line',
        smooth: true,
        data: trendData.map(item => item.lastValue || 0),
        itemStyle: { color: '#d9d9d9' }
      }
    ]
  };

  chart3Instance.setOption(option);
}

// 关联数据 (chart5)
function updateChart5() {
  if (!chart5Ref.value || !reportData.value.associationData?.length) return;

  chart5Instance = echarts.init(chart5Ref.value);

  const assocData = reportData.value.associationData || [];

  const option: echarts.EChartsOption = {
    title: {
      text: '关联数据',
      left: 'center',
      top: 10,
      textStyle: { fontSize: 16, fontWeight: 500 }
    },
    tooltip: { trigger: 'axis' },
    grid: { left: '3%', right: '4%', bottom: '10%', top: '15%', containLabel: true },
    xAxis: {
      type: 'category',
      data: assocData.map(item => item.name || ''),
      axisLabel: { rotate: 30 }
    },
    yAxis: { type: 'value' },
    series: [
      {
        name: '数值',
        type: 'bar',
        data: assocData.map(item => item.value || 0),
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#1890ff' },
            { offset: 1, color: '#69c0ff' }
          ])
        }
      }
    ]
  };

  chart5Instance.setOption(option);
}

// 办件分析 (chart6)
function updateChart6() {
  if (!chart6Ref.value) return;

  chart6Instance = echarts.init(chart6Ref.value);

  // 示例数据
  const data = [
    { name: '已办结', value: 65 },
    { name: '办理中', value: 25 },
    { name: '已驳回', value: 7 },
    { name: '已取消', value: 3 }
  ];

  const option: echarts.EChartsOption = {
    title: {
      text: '办件分析',
      left: 'center',
      top: 10,
      textStyle: { fontSize: 16, fontWeight: 500 }
    },
    tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
    legend: { bottom: 0 },
    series: [
      {
        type: 'pie',
        radius: ['40%', '70%'],
        avoidLabelOverlap: false,
        label: { show: true, formatter: '{b}: {d}%' },
        data
      }
    ]
  };

  chart6Instance.setOption(option);
}

// 饼图组合 (manyChart)
function updateManyChart() {
  if (!manyChartRef.value || !reportData.value.compositionList?.length) return;

  manyChartInstance = echarts.init(manyChartRef.value);

  const compositionList = reportData.value.compositionList || [];

  const option: echarts.EChartsOption = {
    title: {
      text: '组成分析',
      left: 'center',
      top: 10,
      textStyle: { fontSize: 16, fontWeight: 500 }
    },
    tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
    legend: { bottom: 0 },
    series: compositionList.map((group, index) => ({
      name: `组${index + 1}`,
      type: 'pie',
      radius: index % 2 === 0 ? ['30%', '50%'] : ['50%', '70%'],
      center: [`${25 + (index % 3) * 25}%`, '50%'],
      avoidLabelOverlap: false,
      label: { show: true, formatter: '{b}: {d}%' },
      data: group.map(item => ({ name: item.name, value: item.value }))
    }))
  };

  manyChartInstance.setOption(option);
}

// ============ 操作方法 ============

// 返回
function handleBack() {
  router.back();
}

// 切换关注
async function handleToggleFollow() {
  if (!formId.value) return;
  followLoading.value = true;
  try {
    const res = await toggleIndicatorFollow(formId.value);
    if (res?.data !== undefined) {
      isFollowed.value = res.data;
      message.success(res.data ? '关注成功' : '取消关注');
    }
  } catch {
    message.error('操作失败');
  } finally {
    followLoading.value = false;
  }
}

// 时间范围变化
function handleTimeRangeChange(value: string | null) {
  selectedTimeRange.value = value;
  const now = new Date();

  switch (value) {
    case 'today':
      searchParams.startTime = now.setHours(0, 0, 0, 0);
      searchParams.endTime = Date.now();
      break;
    case 'week':
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - now.getDay());
      searchParams.startTime = weekStart.setHours(0, 0, 0, 0);
      searchParams.endTime = Date.now();
      break;
    case 'month':
      searchParams.startTime = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
      searchParams.endTime = Date.now();
      break;
    case 'year':
      searchParams.startTime = new Date(now.getFullYear(), 0, 1).getTime();
      searchParams.endTime = Date.now();
      break;
    case 'custom':
      searchParams.startTime = null;
      searchParams.endTime = null;
      break;
  }
}

// 刷新数据
function handleRefresh() {
  fetchReportData();
}

// 导出数据
function handleExport() {
  message.info('导出功能开发中');
}

// 打开预警历史
function handleShowWarningHistory() {
  showWarningHistory.value = true;
  fetchWarningHistoryData();
}

// 获取预警历史
async function fetchWarningHistoryData() {
  warningHistoryLoading.value = true;
  try {
    const res = await fetchWarningHistory({
      formId: formId.value,
      pageNo: warningPagination.page,
      pageSize: warningPagination.pageSize
    });
    if (res?.data) {
      warningHistoryData.value = res.data.list || [];
      warningHistoryTotal.value = res.data.totalCount || 0;
    }
  } catch {
    message.error('获取预警历史失败');
  } finally {
    warningHistoryLoading.value = false;
  }
}

// 预警历史列定义
const warningHistoryColumns: DataTableColumns<WarningHistory> = [
  { title: '预警提示', key: 'warningprompt', ellipsis: { tooltip: true } },
  {
    title: '时间',
    key: 'creationtime',
    width: 160,
    render(row) {
      return new Date(row.creationtime || '').toLocaleString(getLocale());
    }
  }
];
</script>

<template>
  <div class="report-dashboard-container">
    <n-spin :show="loading">
      <!-- 顶部工具栏 -->
      <n-card class="toolbar-card">
        <n-space justify="space-between" align="center">
          <n-space align="center">
            <n-button quaternary @click="handleBack">
              <template #icon>
                <n-icon aria-hidden="true"><back-icon /></n-icon>
              </template>
            </n-button>
            <n-text strong style="font-size: 18px">
              {{ reportData.formName || '数据报表' }}
            </n-text>
            <n-tooltip v-if="reportData.introduce">
              <template #trigger>
                <n-icon size="18" color="#999" style="cursor: pointer" aria-hidden="true">
                  <component :is="'info-circle'" />
                </n-icon>
              </template>
              <div v-html="reportData.introduce"></div>
            </n-tooltip>
            <n-button
              v-if="formId"
              :loading="followLoading"
              quaternary
              @click="handleToggleFollow"
            >
              <template #icon>
                <n-icon aria-hidden="true">
                  <heart-filled-icon v-if="isFollowed" style="color: #f5222d" />
                  <heart-icon v-else />
                </n-icon>
              </template>
            </n-button>
          </n-space>

          <n-space align="center" :size="12">
            <!-- 人员选择 -->
            <n-input-group>
              <n-input
                v-model:value="searchParams.userName"
                placeholder="选择人员"
                readonly
                style="width: 120px"
              />
              <n-button>选择</n-button>
            </n-input-group>

            <!-- 部门选择 -->
            <n-select
              v-model:value="searchParams.deptId"
              :options="deptOptions"
              placeholder="选择部门"
              clearable
              style="width: 150px"
            />

            <!-- 时间范围 -->
            <n-select
              v-model:value="selectedTimeRange"
              :options="timeRangeOptions"
              placeholder="时间范围"
              style="width: 120px"
              @update:value="handleTimeRangeChange"
            />

            <!-- 自定义时间 -->
            <n-date-picker
              v-if="selectedTimeRange === 'custom'"
              v-model:formatted-value="searchParams.startTime"
              type="daterange"
              clearable
              style="width: 240px"
            />

            <n-button @click="handleRefresh">
              <template #icon>
                <n-icon aria-hidden="true"><refresh-icon /></n-icon>
              </template>
            </n-button>

            <n-button type="primary" @click="handleExport">
              <template #icon>
                <n-icon aria-hidden="true"><download-icon /></n-icon>
              </template>
              导出
            </n-button>
          </n-space>
        </n-space>
      </n-card>

      <!-- 图表区域 -->
      <div class="charts-container">
        <n-grid :cols="3" :x-gap="16" :y-gap="16">
          <!-- 单值指标卡片 -->
          <n-grid-item v-if="reportData.oneFieldData">
            <n-card class="chart-card">
              <div ref="chart1Ref" class="chart-content"></div>
            </n-card>
          </n-grid-item>

          <!-- 预警监控 -->
          <n-grid-item v-if="reportData.warningFieldValue !== undefined">
            <n-card class="chart-card">
              <div ref="chart2Ref" class="chart-content"></div>
            </n-card>
          </n-grid-item>

          <!-- 风险提示 -->
          <n-grid-item v-if="reportData.riskWarning">
            <n-card class="chart-card">
              <template #header>
                <n-space justify="space-between" align="center">
                  <n-text strong>风险提示</n-text>
                  <n-button size="tiny" text type="primary" @click="handleShowWarningHistory">
                    历史提示
                  </n-button>
                </n-space>
              </template>
              <n-alert :type="'warning'" :show-icon="true">
                {{ reportData.riskWarning }}
              </n-alert>
            </n-card>
          </n-grid-item>

          <!-- 关联数据 -->
          <n-grid-item v-if="reportData.associationData?.length">
            <n-card class="chart-card">
              <div ref="chart5Ref" class="chart-content"></div>
            </n-card>
          </n-grid-item>

          <!-- 办件分析 -->
          <n-grid-item>
            <n-card class="chart-card">
              <div ref="chart6Ref" class="chart-content"></div>
            </n-card>
          </n-grid-item>

          <!-- 组成分析 -->
          <n-grid-item v-if="reportData.compositionList?.length">
            <n-card class="chart-card">
              <div ref="manyChartRef" class="chart-content"></div>
            </n-card>
          </n-grid-item>
        </n-grid>

        <!-- 年度趋势 - 全宽 -->
        <n-grid :cols="1" :y-gap="16" style="margin-top: 16px" v-if="reportData.mapAccumulate?.length">
          <n-grid-item>
            <n-card class="chart-card full-width">
              <div ref="chart3Ref" class="chart-content full-height"></div>
            </n-card>
          </n-grid-item>
        </n-grid>
      </div>
    </n-spin>

    <!-- 预警历史弹窗 -->
    <n-modal
      v-model:show="showWarningHistory"
      preset="card"
      title="历史提示"
      :style="{ width: '800px' }"
      :mask-closable="false"
    >
      <n-data-table
        :columns="warningHistoryColumns"
        :data="warningHistoryData"
        :loading="warningHistoryLoading"
        :pagination="{
          page: warningPagination.page,
          pageSize: warningPagination.pageSize,
          total: warningHistoryTotal,
          onChange: (page: number) => {
            warningPagination.page = page;
            fetchWarningHistoryData();
          }
        }"
      />
    </n-modal>
  </div>
</template>

<style scoped>
.report-dashboard-container {
  padding: 16px;
  min-height: calc(100vh - 120px);
}

.toolbar-card {
  margin-bottom: 16px;
  border-radius: 8px;
}

.charts-container {
  padding: 0;
}

.chart-card {
  border-radius: 8px;
  height: 320px;
}

.chart-card.full-width {
  height: 400px;
}

.chart-content {
  width: 100%;
  height: 250px;
}

.chart-content.full-height {
  height: 350px;
}

:deep(.n-card__content) {
  padding: 12px;
}
</style>
