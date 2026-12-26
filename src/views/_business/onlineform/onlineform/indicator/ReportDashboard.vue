<script setup lang="ts">
/**
 * 数据报表页面
 * @author chenweihua
 * @description 指标数据报表展示，包含多种图表类型
 */
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import type { VNode } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NInputGroup,
  NModal,
  NPagination,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  type IndicatorReport,
  type WarningHistory,
  fetchIndicatorReport,
  fetchWarningHistory,
  toggleIndicatorFollow
} from '@/service/api/onlineform/indicator';
import * as echarts from '@/utils/echarts';
import { getLocale } from '@/utils/format';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { $t } from '@/locales';

defineOptions({
  name: 'ReportDashboard'
});

// 路由与状态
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

/** 自定义日期区间（NDatePicker daterange 的 value 为时间戳元组，与查询参数 startTime/endTime 桥接） */
const customDateRange = ref<[number, number] | null>(null);
watch(customDateRange, range => {
  if (range) {
    searchParams.startTime = range[0];
    searchParams.endTime = range[1];
  } else {
    searchParams.startTime = null;
    searchParams.endTime = null;
  }
});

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

// 图表引用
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

// 生命周期
onMounted(async () => {
  if (formId.value) {
    await fetchReportData();
  }
  // 监听窗口变化
  window.addEventListener('resize', handleResize);
});

// 不解绑的话，组件销毁后回调仍会持有已销毁的图表实例
onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
});

function handleResize() {
  chart1Instance?.resize();
  chart2Instance?.resize();
  chart3Instance?.resize();
  chart5Instance?.resize();
  chart6Instance?.resize();
  manyChartInstance?.resize();
}

// 数据获取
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

    // 服务层泛型声明载荷为 { data: IndicatorReport }，flat 响应需再取一层 data
    const data = res?.data?.data;
    if (data) {
      reportData.value = data;
      isFollowed.value = data.ifFollowWithInterest || false;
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

// 图表更新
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

// 操作方法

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
    const followed = res?.data?.data;
    if (followed !== undefined) {
      isFollowed.value = followed;
      message.success(followed ? '关注成功' : '取消关注');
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
    // 服务层泛型声明载荷为 { data: { list, totalCount } }，flat 响应需再取一层 data
    const historyData = res?.data?.data;
    if (historyData) {
      warningHistoryData.value = historyData.list || [];
      warningHistoryTotal.value = historyData.totalCount || 0;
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
    <NSpin :show="loading">
      <!-- 顶部工具栏 -->
      <NCard class="toolbar-card">
        <NSpace justify="space-between" align="center">
          <NSpace align="center">
            <NButton quaternary @click="handleBack">
              <template #icon>
                <NIcon aria-hidden="true"><BackIcon /></NIcon>
              </template>
            </NButton>
            <NText strong style="font-size: 18px">
              {{ reportData.formName || '数据报表' }}
            </NText>
            <NTooltip v-if="reportData.introduce">
              <template #trigger>
                <NIcon size="18" color="#999" style="cursor: pointer" aria-hidden="true">
                  <component is="info-circle" />
                </NIcon>
              </template>
              <div v-html="sanitizeRichTextHtml(reportData.introduce)"></div>
            </NTooltip>
            <NButton v-if="formId" :loading="followLoading" quaternary @click="handleToggleFollow">
              <template #icon>
                <NIcon aria-hidden="true">
                  <HeartFilledIcon v-if="isFollowed" style="color: #f5222d" />
                  <HeartIcon v-else />
                </NIcon>
              </template>
            </NButton>
          </NSpace>

          <NSpace align="center" :size="12">
            <!-- 人员选择 -->
            <NInputGroup>
              <NInput v-model:value="searchParams.userName" placeholder="选择人员" readonly style="width: 120px" />
              <NButton>选择</NButton>
            </NInputGroup>

            <!-- 部门选择 -->
            <NSelect
              v-model:value="searchParams.deptId"
              :options="deptOptions"
              placeholder="选择部门"
              clearable
              style="width: 150px"
            />

            <!-- 时间范围 -->
            <NSelect
              v-model:value="selectedTimeRange"
              :options="timeRangeOptions"
              placeholder="时间范围"
              style="width: 120px"
              @update:value="handleTimeRangeChange"
            />

            <!-- 自定义时间 -->
            <NDatePicker
              v-if="selectedTimeRange === 'custom'"
              v-model:value="customDateRange"
              type="daterange"
              clearable
              style="width: 240px"
            />

            <NButton @click="handleRefresh">
              <template #icon>
                <NIcon aria-hidden="true"><RefreshIcon /></NIcon>
              </template>
            </NButton>

            <NButton type="primary" @click="handleExport">
              <template #icon>
                <NIcon aria-hidden="true"><DownloadIcon /></NIcon>
              </template>
              导出
            </NButton>
          </NSpace>
        </NSpace>
      </NCard>

      <!-- 图表区域 -->
      <div class="charts-container">
        <NGrid :cols="3" :x-gap="16" :y-gap="16">
          <!-- 单值指标卡片 -->
          <NGridItem v-if="reportData.oneFieldData">
            <NCard class="chart-card">
              <div ref="chart1Ref" class="chart-content"></div>
            </NCard>
          </NGridItem>

          <!-- 预警监控 -->
          <NGridItem v-if="reportData.warningFieldValue !== undefined">
            <NCard class="chart-card">
              <div ref="chart2Ref" class="chart-content"></div>
            </NCard>
          </NGridItem>

          <!-- 风险提示 -->
          <NGridItem v-if="reportData.riskWarning">
            <NCard class="chart-card">
              <template #header>
                <NSpace justify="space-between" align="center">
                  <NText strong>风险提示</NText>
                  <NButton size="tiny" text type="primary" @click="handleShowWarningHistory">历史提示</NButton>
                </NSpace>
              </template>
              <NAlert type="warning" :show-icon="true">
                {{ reportData.riskWarning }}
              </NAlert>
            </NCard>
          </NGridItem>

          <!-- 关联数据 -->
          <NGridItem v-if="reportData.associationData?.length">
            <NCard class="chart-card">
              <div ref="chart5Ref" class="chart-content"></div>
            </NCard>
          </NGridItem>

          <!-- 办件分析 -->
          <NGridItem>
            <NCard class="chart-card">
              <div ref="chart6Ref" class="chart-content"></div>
            </NCard>
          </NGridItem>

          <!-- 组成分析 -->
          <NGridItem v-if="reportData.compositionList?.length">
            <NCard class="chart-card">
              <div ref="manyChartRef" class="chart-content"></div>
            </NCard>
          </NGridItem>
        </NGrid>

        <!-- 年度趋势 - 全宽 -->
        <NGrid v-if="reportData.mapAccumulate?.length" :cols="1" :y-gap="16" style="margin-top: 16px">
          <NGridItem>
            <NCard class="chart-card full-width">
              <div ref="chart3Ref" class="chart-content full-height"></div>
            </NCard>
          </NGridItem>
        </NGrid>
      </div>
    </NSpin>

    <!-- 预警历史弹窗 -->
    <NModal
      v-model:show="showWarningHistory"
      preset="card"
      title="历史提示"
      :style="{ width: '800px' }"
      :mask-closable="false"
    >
      <NDataTable
        :columns="warningHistoryColumns"
        :data="warningHistoryData"
        :loading="warningHistoryLoading"
        :pagination="{
          page: warningPagination.page,
          pageSize: warningPagination.pageSize,
          itemCount: warningHistoryTotal,
          onChange: (page: number) => {
            warningPagination.page = page;
            fetchWarningHistoryData();
          }
        }"
      />
    </NModal>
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
