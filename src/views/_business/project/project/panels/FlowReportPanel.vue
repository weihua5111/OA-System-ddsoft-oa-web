<script setup lang="ts">
/**
 * 流程报表面板组件
 * j前端参考: 旧tr/src/views/project/statistical.vue
 *
 * 功能说明：
 * 1. 流程统计数据展示
 * 2. 雷达图/饼图/柱状图展示
 * 3. 时间范围筛选
 * 4. 趋势分析
 */
import { computed, onMounted, ref } from 'vue';
import { nextTick, onUnmounted } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NDatePicker,
  NDivider,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NProgress,
  NSelect,
  NSpin,
  NStatistic,
  NTag,
  useMessage
} from 'naive-ui';
import * as echarts from 'echarts';
import type { ECharts } from 'echarts';
import {
  CheckmarkCircleOutline,
  DocumentTextOutline,
  PlayCircleOutline,
  RefreshOutline,
  TimeOutline,
  TrendingUpOutline
} from '@vicons/ionicons5';
import {
  fetchFlowReportByCategory,
  fetchFlowReportByDept,
  fetchFlowReportStatistics,
  fetchFlowReportTrend
} from '@/service/api/processStart';
import type { FlowCategoryData, FlowDeptData, FlowReportStatistics, FlowReportTrend } from '@/types/api/processStart';

const message = useMessage();

// 加载状态
const loading = ref(false);

// 时间范围选项
const timeRangeOptions = [
  { label: '今日', value: 'today' },
  { label: '本周', value: 'week' },
  { label: '本月', value: 'month' },
  { label: '本季度', value: 'quarter' },
  { label: '本年', value: 'year' },
  { label: '自定义', value: 'custom' }
];

// 时间范围
const selectedTimeRange = ref<string>('month');
const customDateRange = ref<[number, number] | null>(null);

// 统计数据
const statistics = ref<FlowReportStatistics>({
  totalCount: 0,
  pendingCount: 0,
  processingCount: 0,
  completedCount: 0,
  averageDuration: 0,
  completionRate: 0
});

// 趋势数据
const trendData = ref<FlowReportTrend[]>([]);

// 分类数据
const categoryData = ref<FlowCategoryData[]>([]);

// 部门数据
const deptData = ref<FlowDeptData[]>([]);

// 图表实例
let radarChart: ECharts | null = null;
let trendChart: ECharts | null = null;
let categoryChart: ECharts | null = null;
let deptChart: ECharts | null = null;

// 图表容器引用
const radarChartRef = ref<HTMLDivElement | null>(null);
const trendChartRef = ref<HTMLDivElement | null>(null);
const categoryChartRef = ref<HTMLDivElement | null>(null);
const deptChartRef = ref<HTMLDivElement | null>(null);

/**
 * 加载统计数据
 */
async function loadStatistics() {
  loading.value = true;
  try {
    const params = buildParams();
    const [statRes, trendRes, categoryRes, deptRes] = await Promise.all([
      fetchFlowReportStatistics(params),
      fetchFlowReportTrend(params),
      fetchFlowReportByCategory(params),
      fetchFlowReportByDept(params)
    ]);

    if (statRes?.data) {
      statistics.value = statRes.data;
    }
    if (trendRes?.data) {
      trendData.value = trendRes.data;
    }
    if (categoryRes?.data) {
      categoryData.value = categoryRes.data;
    }
    if (deptRes?.data) {
      deptData.value = deptRes.data;
    }

    // 更新图表
    nextTick(() => {
      initRadarChart();
      initTrendChart();
      initCategoryChart();
      initDeptChart();
    });
  } catch (error) {
    console.error('加载统计数据失败:', error);
    message.error('加载统计数据失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 构建请求参数
 */
function buildParams(): Record<string, unknown> {
  const params: Record<string, unknown> = {
    timeRange: selectedTimeRange.value
  };

  if (selectedTimeRange.value === 'custom' && customDateRange.value) {
    params.startDate = new Date(customDateRange.value[0]).toISOString().split('T')[0];
    params.endDate = new Date(customDateRange.value[1]).toISOString().split('T')[0];
  }

  return params;
}

/**
 * 初始化雷达图
 */
function initRadarChart() {
  if (!radarChartRef.value) return;

  radarChart = echarts.init(radarChartRef.value);

  const option: echarts.EChartsOption = {
    tooltip: {
      trigger: 'item'
    },
    legend: {
      data: ['我', '团队', '部门'],
      bottom: 0
    },
    radar: {
      indicator: [
        { name: '发起数量', max: 100 },
        { name: '处理数量', max: 100 },
        { name: '完成数量', max: 100 },
        { name: '平均时长', max: 100 },
        { name: '满意度', max: 100 }
      ],
      radius: '60%'
    },
    series: [
      {
        type: 'radar',
        data: [
          {
            value: [
              statistics.value.totalCount / 10,
              statistics.value.processingCount / 10,
              statistics.value.completedCount / 10,
              100 - statistics.value.averageDuration / 10,
              85
            ],
            name: '我',
            itemStyle: { color: '#0088fe' }
          },
          {
            value: [75, 65, 70, 80, 78],
            name: '团队',
            itemStyle: { color: '#18a058' }
          },
          {
            value: [60, 55, 65, 70, 75],
            name: '部门',
            itemStyle: { color: '#f0a020' }
          }
        ]
      }
    ]
  };

  radarChart.setOption(option);
}

/**
 * 初始化趋势图
 */
function initTrendChart() {
  if (!trendChartRef.value) return;

  trendChart = echarts.init(trendChartRef.value);

  const dates = trendData.value.map(item => item.date);
  const startCounts = trendData.value.map(item => item.startCount);
  const completeCounts = trendData.value.map(item => item.completeCount);

  const option: echarts.EChartsOption = {
    tooltip: {
      trigger: 'axis'
    },
    legend: {
      data: ['发起数量', '完成数量'],
      bottom: 0
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '15%',
      top: '10%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: dates
    },
    yAxis: {
      type: 'value'
    },
    series: [
      {
        name: '发起数量',
        type: 'line',
        smooth: true,
        data: startCounts,
        itemStyle: { color: '#0088fe' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(0, 136, 254, 0.3)' },
            { offset: 1, color: 'rgba(0, 136, 254, 0.05)' }
          ])
        }
      },
      {
        name: '完成数量',
        type: 'line',
        smooth: true,
        data: completeCounts,
        itemStyle: { color: '#18a058' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(24, 160, 88, 0.3)' },
            { offset: 1, color: 'rgba(24, 160, 88, 0.05)' }
          ])
        }
      }
    ]
  };

  trendChart.setOption(option);
}

/**
 * 初始化分类饼图
 */
function initCategoryChart() {
  if (!categoryChartRef.value) return;

  categoryChart = echarts.init(categoryChartRef.value);

  const option: echarts.EChartsOption = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c} ({d}%)'
    },
    legend: {
      orient: 'vertical',
      right: '5%',
      top: 'center'
    },
    series: [
      {
        type: 'pie',
        radius: ['40%', '70%'],
        center: ['35%', '50%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 10,
          borderColor: '#fff',
          borderWidth: 2
        },
        label: {
          show: false,
          position: 'center'
        },
        emphasis: {
          label: {
            show: true,
            fontSize: 16,
            fontWeight: 'bold'
          }
        },
        labelLine: {
          show: false
        },
        data: categoryData.value.map((item, index) => ({
          value: item.count,
          name: item.categoryName,
          itemStyle: {
            color: ['#0088fe', '#18a058', '#f0a020', '#d03050', '#909399'][index % 5]
          }
        }))
      }
    ]
  };

  categoryChart.setOption(option);
}

/**
 * 初始化部门柱状图
 */
function initDeptChart() {
  if (!deptChartRef.value) return;

  deptChart = echarts.init(deptChartRef.value);

  const option: echarts.EChartsOption = {
    tooltip: {
      trigger: 'axis'
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '10%',
      top: '10%',
      containLabel: true
    },
    xAxis: {
      type: 'value'
    },
    yAxis: {
      type: 'category',
      data: deptData.value.map(item => item.deptName).slice(0, 5)
    },
    series: [
      {
        name: '处理数量',
        type: 'bar',
        data: deptData.value.map(item => item.count).slice(0, 5),
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
            { offset: 0, color: '#0088fe' },
            { offset: 1, color: '#18a058' }
          ]),
          borderRadius: [0, 4, 4, 0]
        },
        barWidth: 20
      }
    ]
  };

  deptChart.setOption(option);
}

/**
 * 刷新数据
 */
function handleRefresh() {
  loadStatistics();
}

/**
 * 时间范围变化
 */
function handleTimeRangeChange(value: string) {
  selectedTimeRange.value = value;
  loadStatistics();
}

/**
 * 获取状态标签类型
 */
function getStatusType(status: string): 'success' | 'warning' | 'info' | 'error' {
  const map: Record<string, 'success' | 'warning' | 'info' | 'error'> = {
    pending: 'warning',
    processing: 'info',
    completed: 'success'
  };
  return map[status] || 'info';
}

/**
 * 格式化时长
 */
function formatDuration(hours: number): string {
  if (hours < 1) {
    return `${Math.round(hours * 60)}分钟`;
  } else if (hours < 24) {
    return `${Math.round(hours)}小时`;
  }
  return `${Math.round(hours / 24)}天`;
}

// 响应窗口变化
function handleResize() {
  radarChart?.resize();
  trendChart?.resize();
  categoryChart?.resize();
  deptChart?.resize();
}

onMounted(() => {
  loadStatistics();
  window.addEventListener('resize', handleResize);
});

// 清理
onUnmounted(() => {
  window.removeEventListener('resize', handleResize);
  radarChart?.dispose();
  trendChart?.dispose();
  categoryChart?.dispose();
  deptChart?.dispose();
});
</script>

<template>
  <div class="flow-report-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 8px">
      <template #header>
        <div class="panel-header">
          <span class="panel-title">
            <NIcon :component="DocumentTextOutline" class="title-icon" aria-hidden="true" />
            流程报表
          </span>
          <div class="header-actions">
            <NSelect
              v-model:value="selectedTimeRange"
              :options="timeRangeOptions"
              style="width: 120px; margin-right: 12px"
              @update:value="handleTimeRangeChange"
            />
            <NDatePicker
              v-if="selectedTimeRange === 'custom'"
              v-model:value="customDateRange"
              type="daterange"
              clearable
              style="width: 260px; margin-right: 12px"
              @update:value="loadStatistics"
            />
            <NButton quaternary circle @click="handleRefresh">
              <template #icon>
                <NIcon :component="RefreshOutline" aria-hidden="true" />
              </template>
            </NButton>
          </div>
        </div>
      </template>

      <NSpin :show="loading">
        <div class="report-content">
          <!-- 统计卡片区 -->
          <div class="statistics-section">
            <NGrid :cols="4" :x-gap="16" :y-gap="16">
              <NGi>
                <div class="stat-card stat-primary">
                  <div class="stat-icon">
                    <NIcon :component="PlayCircleOutline" aria-hidden="true" />
                  </div>
                  <div class="stat-info">
                    <div class="stat-value">{{ statistics.totalCount }}</div>
                    <div class="stat-label">发起总数</div>
                  </div>
                </div>
              </NGi>
              <NGi>
                <div class="stat-card stat-warning">
                  <div class="stat-icon">
                    <NIcon :component="TimeOutline" aria-hidden="true" />
                  </div>
                  <div class="stat-info">
                    <div class="stat-value">{{ statistics.pendingCount }}</div>
                    <div class="stat-label">待处理</div>
                  </div>
                </div>
              </NGi>
              <NGi>
                <div class="stat-card stat-success">
                  <div class="stat-icon">
                    <NIcon :component="CheckmarkCircleOutline" aria-hidden="true" />
                  </div>
                  <div class="stat-info">
                    <div class="stat-value">{{ statistics.completedCount }}</div>
                    <div class="stat-label">已完成</div>
                  </div>
                </div>
              </NGi>
              <NGi>
                <div class="stat-card stat-info">
                  <div class="stat-icon">
                    <NIcon :component="TrendingUpOutline" aria-hidden="true" />
                  </div>
                  <div class="stat-info">
                    <div class="stat-value">{{ statistics.completionRate }}%</div>
                    <div class="stat-label">完成率</div>
                  </div>
                </div>
              </NGi>
            </NGrid>
          </div>

          <!-- 图表区域 -->
          <div class="charts-section">
            <NGrid :cols="2" :x-gap="16" :y-gap="16">
              <!-- 雷达图 -->
              <NGi>
                <div class="chart-card">
                  <div class="chart-header">
                    <span class="chart-title">流程能力雷达</span>
                  </div>
                  <div ref="radarChartRef" class="chart-container chart-radar"></div>
                </div>
              </NGi>

              <!-- 趋势图 -->
              <NGi>
                <div class="chart-card">
                  <div class="chart-header">
                    <span class="chart-title">发起/完成趋势</span>
                  </div>
                  <div ref="trendChartRef" class="chart-container chart-trend"></div>
                </div>
              </NGi>

              <!-- 分类饼图 -->
              <NGi>
                <div class="chart-card">
                  <div class="chart-header">
                    <span class="chart-title">流程分类分布</span>
                  </div>
                  <div ref="categoryChartRef" class="chart-container chart-pie"></div>
                </div>
              </NGi>

              <!-- 部门柱状图 -->
              <NGi>
                <div class="chart-card">
                  <div class="chart-header">
                    <span class="chart-title">部门处理排名</span>
                  </div>
                  <div ref="deptChartRef" class="chart-container chart-bar"></div>
                </div>
              </NGi>
            </NGrid>
          </div>

          <!-- 详细数据表格 -->
          <div class="detail-section">
            <div class="section-title">
              <span>热门流程 TOP 5</span>
            </div>
            <div class="detail-list">
              <div v-for="(item, index) in categoryData.slice(0, 5)" :key="item.categoryId" class="detail-item">
                <div class="detail-rank" :class="`rank-${index + 1}`">
                  {{ index + 1 }}
                </div>
                <div class="detail-info">
                  <div class="detail-name">{{ item.categoryName }}</div>
                  <div class="detail-meta">
                    <span>发起 {{ item.startCount }} 次</span>
                    <NDivider vertical />
                    <span>完成 {{ item.completeCount }} 次</span>
                  </div>
                </div>
                <div class="detail-progress">
                  <NProgress
                    type="line"
                    :percentage="item.completeRate || 0"
                    :height="6"
                    :border-radius="3"
                    :show-indicator="false"
                    status="success"
                  />
                  <span class="progress-text">{{ item.completeRate || 0 }}%</span>
                </div>
              </div>

              <NEmpty v-if="categoryData.length === 0" description="暂无数据" />
            </div>
          </div>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.flow-report-panel {
  width: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.panel-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  display: flex;
  align-items: center;
  gap: 8px;
}

.title-icon {
  font-size: 20px;
  color: rgb(var(--primary-color));
}

.header-actions {
  display: flex;
  align-items: center;
}

.report-content {
  padding: 16px;
}

/* 统计卡片 */
.statistics-section {
  margin-bottom: 20px;
}

.stat-card {
  display: flex;
  align-items: center;
  padding: 16px;
  border-radius: 8px;
  background: rgb(var(--container-bg-color));
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.stat-icon {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 16px;
  font-size: 24px;
}

.stat-primary .stat-icon {
  background: rgba(0, 136, 254, 0.1);
  color: rgb(var(--primary-color));
}

.stat-warning .stat-icon {
  background: rgba(240, 160, 32, 0.1);
  color: #f0a020;
}

.stat-success .stat-icon {
  background: rgba(24, 160, 88, 0.1);
  color: #18a058;
}

.stat-info .stat-icon {
  background: rgba(144, 147, 153, 0.1);
  color: var(--text-3);
}

.stat-info .stat-value {
  color: rgb(var(--primary-color));
}

.stat-value {
  font-size: 28px;
  font-weight: 700;
  color: var(--text-1);
  line-height: 1.2;
}

.stat-label {
  font-size: 13px;
  color: var(--text-3);
  margin-top: 4px;
}

/* 图表区域 */
.charts-section {
  margin-bottom: 20px;
}

.chart-card {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.chart-header {
  margin-bottom: 12px;
}

.chart-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.chart-container {
  height: 200px;
}

.chart-radar,
.chart-trend,
.chart-pie,
.chart-bar {
  width: 100%;
}

/* 详细数据 */
.detail-section {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line-color);
}

.detail-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.detail-item {
  display: flex;
  align-items: center;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.detail-item:hover {
  background: var(--fill-3);
}

.detail-rank {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 600;
  margin-right: 16px;
}

.rank-1 {
  background: linear-gradient(135deg, #ffd700, #ffb700);
  color: #fff;
}

.rank-2 {
  background: linear-gradient(135deg, #c0c0c0, #a8a8a8);
  color: #fff;
}

.rank-3 {
  background: linear-gradient(135deg, #cd7f32, #b8722d);
  color: #fff;
}

.rank-4,
.rank-5 {
  background: var(--hover-bg-color);
  color: var(--text-2);
}

.detail-info {
  flex: 1;
}

.detail-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  margin-bottom: 4px;
}

.detail-meta {
  font-size: 12px;
  color: var(--text-3);
  display: flex;
  align-items: center;
}

.detail-progress {
  width: 120px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.progress-text {
  font-size: 12px;
  color: #18a058;
  font-weight: 500;
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-divider) {
  margin: 0 8px;
}
</style>
