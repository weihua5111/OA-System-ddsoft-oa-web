<script setup lang="ts">
/**
 * 数据中心面板组件
 * j前端参考: 旧tr/src/views/disz/EchartsPage.vue 及各子组件
 *
 * 功能说明：
 * 1. 统计卡片展示（6个指标卡片）- RO1st ~ RO6th
 * 2. 业务流程办理趋势图（柱状图）+ 业务办理排名 - RT1st
 * 3. 业务TOP类别占比（饼图） - RT2nd
 * 4. 月度工作数据（折线图） - R3
 */
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDatePicker,
  NDropdown,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NProgress,
  NSelect,
  NSpin,
  NTabPane,
  NTabs,
  NTooltip
} from 'naive-ui';
import type { DropdownOption } from 'naive-ui';
import * as echarts from 'echarts';
import {
  CaretDownOutline,
  CaretUpOutline,
  EllipsisVerticalOutline,
  InformationCircleOutline,
  TrendingDownOutline,
  TrendingUpOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

interface Props {
  /** 是否显示加载状态 */
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  loading: false
});

const emit = defineEmits<{
  (e: 'periodChange', period: string): void;
  (e: 'refresh'): void;
}>();

// ==================== 状态 ====================

// 内部加载状态
const innerLoading = ref(true);

// 当前Tab
const activeTab = ref('1');

// 当前周期选项
const currentPeriod = ref('month');
const periodOptions = [
  { label: '本周', value: 'week' },
  { label: '本月', value: 'month' },
  { label: '本年', value: 'year' }
];

// 时间范围选择器
const timeRange = ref<[number, number] | null>(null);

// 图表实例
let barChart: echarts.ECharts | null = null;
let pieChart: echarts.ECharts | null = null;
let lineChart: echarts.ECharts | null = null;

// ==================== 统计卡片数据 ====================
// 与j前端 RO1st ~ RO6th 完全一致

interface TrendItem {
  label: string;
  value: number;
  direction: 'up' | 'down';
}

interface StatCard {
  title: string;
  value: string | number;
  unit?: string;
  trend?: TrendItem[];
  footer?: string;
  footerColor?: string;
  footerIcon?: 'caret-up' | 'caret-down' | null;
  progress?: {
    value: number;
    target: number;
    color: string;
  };
  chartType?: 'area' | 'bar' | 'none';
  chartData?: number[];
}

const statCards = ref<StatCard[]>([
  // RO1st - 月总超时长
  {
    title: '月总超时长',
    value: '12,560',
    unit: '小时',
    trend: [
      { label: '周同比', value: 12, direction: 'up' },
      { label: '日同比', value: 11, direction: 'down' }
    ],
    footer: '日均超时：423小时',
    chartType: 'none'
  },
  // RO2nd - 月总经办业务数
  {
    title: '月总经办业务数',
    value: 846,
    trend: [{ label: '比上个月增加', value: 25, direction: 'up' }],
    footer: '比上个月增加：25',
    footerColor: '#17d193',
    footerIcon: 'caret-down',
    chartType: 'area',
    chartData: [120, 200, 150, 80, 70, 110, 130, 90, 180, 200, 150, 180]
  },
  // RO3rd - 月总新建业务数
  {
    title: '月总新建业务数',
    value: 660,
    trend: [{ label: '比上个月增加', value: 60, direction: 'up' }],
    footer: '比上个月增加：60%',
    footerColor: '#ff695e',
    footerIcon: 'caret-up',
    chartType: 'bar',
    chartData: [30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140]
  },
  // RO4th - 业务办理及时率
  {
    title: '业务办理及时率',
    value: '1,126',
    unit: '个',
    progress: { value: 90, target: 90, color: 'rgba(23, 209, 147, 1)' },
    trend: [
      { label: '月同比', value: 12, direction: 'up' },
      { label: '周环比', value: 1, direction: 'down' }
    ],
    chartType: 'none'
  },
  // RO5th - 业务办理退回率
  {
    title: '业务办理退回率',
    value: '11',
    unit: '个',
    progress: { value: 15, target: 10, color: 'rgba(255, 105, 94, 1)' },
    trend: [
      { label: '月同比', value: 12, direction: 'up' },
      { label: '周环比', value: 11, direction: 'up' }
    ],
    chartType: 'none'
  },
  // RO6th - 业务办理延期率
  {
    title: '业务办理延期率',
    value: '16',
    unit: '个',
    progress: { value: 10, target: 10, color: 'rgba(255, 215, 84, 1)' },
    trend: [
      { label: '月同比', value: 12, direction: 'up' },
      { label: '周环比', value: 11, direction: 'up' }
    ],
    chartType: 'none'
  }
]);

// ==================== 柱状图数据 ====================
// 与j前端 RT1st.vue 完全一致

const barChartData = ref({
  categories: ['请假申请', '用人申请', '采购申请', '加班申请', '加薪流程', '调岗流程', '离职流程'],
  series: [
    { name: '待办', data: [400, 380, 200, 220, 650, 600, 400] },
    { name: '已办', data: [950, 630, 600, 1020, 800, 1000, 950] },
    { name: '超时', data: [80, 300, 10, 5, 5, 5, 10] }
  ]
});

const barChartRef = ref<HTMLDivElement | null>(null);

// 排名列表数据 - 与j前端 RT1st 一致
const rankList = ref([
  { name: '请假申请', total: 520 },
  { name: '用人申请', total: 480 },
  { name: '采购管理', total: 450 },
  { name: '加班申请', total: 380 },
  { name: '加薪流程', total: 320 },
  { name: '调岗流程', total: 280 },
  { name: '离职流程', total: 220 }
]);

// ==================== 饼图数据 ====================
// 与j前端 RT2nd.vue 完全一致

const pieChartData = ref([
  { name: '人事管理', value: 4544 },
  { name: '采购管理', value: 332 },
  { name: '资产管理', value: 5000 },
  { name: '费用管理', value: 2341 },
  { name: '工程管理', value: 1231 },
  { name: '研发业务', value: 1231 },
  { name: '项目管理', value: 320 }
]);

const pieChartRef = ref<HTMLDivElement | null>(null);

// 饼图颜色
const pieColors = [
  'rgba(56, 160, 255, 1)',
  'rgba(255, 105, 94, 1)',
  'rgba(94, 190, 103, 1)',
  'rgba(244, 205, 73, 1)',
  'rgba(255, 149, 0, 1)',
  'rgba(23, 209, 147, 1)',
  'rgba(2, 116, 245, 1)'
];

// ==================== 折线图数据 ====================
// 与j前端 R3.vue 完全一致

const lineChartData = ref({
  months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  series: [
    { name: '主办', data: [650, 330, 50, 1070, 200, 850, 900, 1040, 650, 280, 1000, 100] },
    { name: '经办', data: [500, 800, 900, 100, 1030, 330, 550, 280, 300, 220, 300, 1000] },
    { name: '临时处理', data: [600, 200, 700, 1000, 600, 550, 400, 100, 600, 470, 520, 800] },
    { name: '转办', data: [900, 834, 1200, 1400, 900, 800, 700, 750, 650, 800, 1500, 1200] }
  ]
});

const lineChartRef = ref<HTMLDivElement | null>(null);

// ==================== 饼图下拉菜单 ====================

const dropdownOptions = ref<NDropdownOption[]>([
  { label: '操作一', key: 'op1' },
  { label: '操作二', key: 'op2' }
]);

function handleDropdownSelect(key: string) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
}

// ==================== 图表初始化 ====================

/**
 * 初始化柱状图
 * 与j前端 RT1st.vue 的 v-chart 配置完全一致
 */
function initBarChart() {
  if (!barChartRef.value) return;

  barChart = echarts.init(barChartRef.value);

  const option = {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' }
    },
    legend: {
      data: barChartData.value.series.map(s => s.name),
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
      data: barChartData.value.categories,
      axisLabel: {
        rotate: 30,
        fontSize: 11
      }
    },
    yAxis: {
      type: 'value'
    },
    series: barChartData.value.series.map((s, index) => ({
      name: s.name,
      type: 'bar',
      data: s.data,
      itemStyle: {
        color: ['#1890ff', '#52c41a', '#ff4d4f'][index]
      },
      barMaxWidth: 30,
      barGap: '10%',
      label: {
        show: false
      }
    }))
  };

  barChart.setOption(option);
}

/**
 * 初始化饼图
 * 与j前端 RT2nd.vue 完全一致
 */
function initPieChart() {
  if (!pieChartRef.value) return;

  pieChart = echarts.init(pieChartRef.value);

  // 计算总数和百分比
  const total = pieChartData.value.reduce((sum, item) => sum + item.value, 0);

  const option = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c} ({d}%)'
    },
    legend: {
      orient: 'vertical',
      right: 10,
      top: 'center',
      itemWidth: 10,
      itemHeight: 10,
      formatter: (name: string) => {
        const item = pieChartData.value.find(d => d.name === name);
        const percent = item ? ((item.value / total) * 100).toFixed(2) : '0';
        return `{name|${name}}{value|${item?.value || 0}}{percent|${percent}%}`;
      },
      textStyle: {
        rich: {
          name: { color: '#666', fontSize: 12 },
          value: { color: '#333', fontSize: 12, fontWeight: 'bold', padding: [0, 8, 0, 16] },
          percent: { color: '#999', fontSize: 11, width: 50 }
        }
      }
    },
    series: [
      {
        type: 'pie',
        radius: ['50%', '80%'],
        center: ['35%', '50%'],
        avoidLabelOverlap: false,
        label: { show: false },
        emphasis: {
          label: { show: false }
        },
        data: pieChartData.value.map((item, index) => ({
          name: item.name,
          value: item.value,
          itemStyle: {
            color: pieColors[index % pieColors.length]
          }
        }))
      }
    ]
  };

  pieChart.setOption(option);
}

/**
 * 初始化折线图
 * 与j前端 R3.vue 完全一致
 */
function initLineChart() {
  if (!lineChartRef.value) return;

  lineChart = echarts.init(lineChartRef.value);

  const option = {
    tooltip: {
      trigger: 'axis'
    },
    legend: {
      data: lineChartData.value.series.map(s => s.name),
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
      data: lineChartData.value.months
    },
    yAxis: {
      type: 'value'
    },
    series: lineChartData.value.series.map((s, index) => ({
      name: s.name,
      type: 'line',
      data: s.data,
      smooth: true,
      // 20261120-重复键修复：原对象里 itemStyle 出现两次，后者（只含 borderWidth）覆盖了前者
      // （含 color），导致按序号的折线颜色失效。合并为一个 itemStyle，保留两种设置。
      itemStyle: {
        color: ['#1890ff', '#52c41a', '#faad14', '#f5222d'][index],
        borderWidth: 2
      },
      areaStyle:
        index < 2
          ? {
              color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                { offset: 0, color: `${['#1890ff', '#52c41a'][index]}40` },
                { offset: 1, color: `${['#1890ff', '#52c41a'][index]}10` }
              ])
            }
          : undefined,
      lineStyle: {
        width: 2
      }
    }))
  };

  lineChart.setOption(option);
}

/**
 * 初始化所有图表
 */
function initCharts() {
  nextTick(() => {
    initBarChart();
    initPieChart();
    initLineChart();
  });
}

/**
 * 调整图表大小
 */
function resizeCharts() {
  barChart?.resize();
  pieChart?.resize();
  lineChart?.resize();
}

/**
 * 周期切换
 */
function handlePeriodChange(value: string) {
  currentPeriod.value = value;
  emit('periodChange', value);
  // 重新加载数据
  reloadData();
}

/**
 * 重新加载数据
 */
function reloadData() {
  innerLoading.value = true;
  setTimeout(() => {
    innerLoading.value = false;
    nextTick(() => {
      initCharts();
    });
  }, 500);
}

// ==================== 辅助函数 ====================

/**
 * 获取趋势图标
 */
function getTrendIcon(direction: 'up' | 'down') {
  return direction === 'up' ? TrendingUpOutline : TrendingDownOutline;
}

/**
 * 获取趋势颜色
 */
function getTrendColor(direction: 'up' | 'down'): string {
  return direction === 'up' ? '#51c811' : '#ff3737';
}

/**
 * 获取Footer图标
 */
function getFooterIcon(type: 'caret-up' | 'caret-down' | null) {
  if (type === 'caret-up') return CaretUpOutline;
  if (type === 'caret-down') return CaretDownOutline;
  return null;
}

/**
 * 格式化数字
 */
function formatNumber(num: number | string): string {
  if (typeof num === 'string') return num;
  return num.toLocaleString(getLocale());
}

/**
 * 获取排名索引样式
 */
function getRankIndexClass(index: number): string {
  return index < 3 ? 'rank-index top' : 'rank-index';
}

// ==================== 生命周期 ====================

onMounted(() => {
  // 模拟加载延迟，与j前端一致
  setTimeout(() => {
    innerLoading.value = false;
    initCharts();
    window.addEventListener('resize', resizeCharts);
  }, 1000);
});

onUnmounted(() => {
  window.removeEventListener('resize', resizeCharts);
  barChart?.dispose();
  pieChart?.dispose();
  lineChart?.dispose();
});
</script>

<template>
  <div class="data-center-panel">
    <NSpin :show="innerLoading">
      <!-- ==================== 第一行：6个统计卡片 ==================== -->
      <!-- 与j前端 RO1st ~ RO6th 完全一致 -->
      <NGrid :cols="6" :x-gap="16" :y-gap="16" class="stat-row">
        <NGi v-for="(card, index) in statCards" :key="index">
          <NCard
            :bordered="false"
            :body-style="{ padding: '16px' }"
            content-style="padding: 16px;"
            style="border-radius: 6px"
            class="stat-card"
          >
            <!-- 卡片头部：标题 + 提示 -->
            <div class="stat-header">
              <span class="stat-title">{{ card.title }}</span>
              <NTooltip trigger="hover">
                <template #trigger>
                  <NIcon :component="InformationCircleOutline" :size="16" class="info-icon" aria-hidden="true" />
                </template>
                指标说明
              </NTooltip>
            </div>

            <!-- 数值 -->
            <div class="stat-value">
              {{ formatNumber(card.value) }}
              <span v-if="card.unit" class="stat-unit">{{ card.unit }}</span>
            </div>

            <!-- 趋势信息 -->
            <div v-if="card.trend?.length" class="stat-trend">
              <span v-for="(t, i) in card.trend" :key="i" class="trend-item">
                <NIcon
                  :component="getTrendIcon(t.direction)"
                  :size="14"
                  :style="{ color: getTrendColor(t.direction) }"
                  aria-hidden="true"
                />
                {{ t.label }}
                <span :style="{ color: getTrendColor(t.direction) }">{{ t.value }}%</span>
              </span>
            </div>

            <!-- 进度条 -->
            <div v-if="card.progress" class="stat-progress">
              <NProgress
                type="line"
                :percentage="card.progress.value"
                :color="card.progress.color"
                rail-color="#f0f0f0"
                :height="8"
                :show-indicator="false"
              />
            </div>

            <!-- 页脚 -->
            <div v-if="card.footer" class="stat-footer">
              {{ card.footer }}
              <NIcon
                v-if="card.footerIcon"
                :component="getFooterIcon(card.footerIcon)!"
                class="footer-icon"
                :style="{ color: card.footerColor }"
                aria-hidden="true"
              />
            </div>
          </NCard>
        </NGi>
      </NGrid>

      <!-- ==================== 第二行：柱状图 + 排名列表 ==================== -->
      <!-- 与j前端 RT1st.vue 完全一致 -->
      <NGrid :cols="3" :x-gap="16" :y-gap="16" class="chart-row">
        <NGi :span="2">
          <NCard
            :bordered="false"
            :body-style="{ padding: '0' }"
            content-style="padding: 0;"
            style="border-radius: 6px"
          >
            <template #header>
              <div class="chart-header">
                <NTabs v-model:value="activeTab" type="line" size="large">
                  <NTabPane name="1" tab="我发起" />
                  <NTabPane name="2" tab="我参与" />
                </NTabs>
                <div class="header-extra">
                  <NSelect
                    v-model:value="currentPeriod"
                    :options="periodOptions"
                    size="small"
                    style="width: 100px"
                    @update:value="handlePeriodChange"
                  />
                  <NDatePicker
                    v-model:value="timeRange"
                    type="daterange"
                    clearable
                    size="small"
                    style="width: 240px; margin-left: 8px"
                  />
                </div>
              </div>
            </template>

            <div class="chart-content">
              <!-- 柱状图 -->
              <div class="bar-chart-wrapper">
                <div ref="barChartRef" class="chart"></div>
              </div>

              <!-- 排名列表 -->
              <div class="rank-list-wrapper">
                <div class="rank-title">业务办理排名</div>
                <div class="rank-list">
                  <div v-for="(item, index) in rankList" :key="index" class="rank-item">
                    <span :class="getRankIndexClass(index)">{{ index + 1 }}</span>
                    <span class="rank-name">{{ item.name }}</span>
                    <span class="rank-value">{{ item.total }}</span>
                  </div>
                </div>
              </div>
            </div>
          </NCard>
        </NGi>

        <!-- ==================== 饼图 ==================== -->
        <!-- 与j前端 RT2nd.vue 完全一致 -->
        <NGi>
          <NCard
            :bordered="false"
            :body-style="{ padding: '16px' }"
            content-style="padding: 16px;"
            style="border-radius: 6px"
          >
            <template #header>
              <div class="chart-header">
                <span class="chart-title">业务TOP类别占比</span>
                <NDropdown trigger="click" :options="dropdownOptions" @select="handleDropdownSelect">
                  <NButton text>
                    <NIcon :component="EllipsisVerticalOutline" :size="18" aria-hidden="true" />
                  </NButton>
                </NDropdown>
              </div>
            </template>

            <div ref="pieChartRef" class="pie-chart"></div>
          </NCard>
        </NGi>
      </NGrid>

      <!-- ==================== 第三行：折线图 ==================== -->
      <!-- 与j前端 R3.vue 完全一致 -->
      <NGrid :cols="1" :y-gap="16" class="chart-row">
        <NGi>
          <NCard
            :bordered="false"
            :body-style="{ padding: '16px' }"
            content-style="padding: 16px;"
            style="border-radius: 6px"
          >
            <template #header>
              <div class="chart-header">
                <span class="chart-title">月度工作数据</span>
                <NDatePicker v-model:value="timeRange" type="daterange" clearable size="small" style="width: 240px" />
              </div>
            </template>

            <div ref="lineChartRef" class="line-chart"></div>
          </NCard>
        </NGi>
      </NGrid>
    </NSpin>
  </div>
</template>

<style scoped>
.data-center-panel {
  width: 100%;
}

/* ==================== 统计卡片样式 ==================== */

.stat-row {
  margin-bottom: 16px;
}

.stat-card {
  transition: box-shadow 0.2s;
  height: 100%;
}

.stat-card:hover {
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
}

.stat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.stat-title {
  font-size: 14px;
  color: var(--text-2);
}

.info-icon {
  color: var(--text-3);
  cursor: pointer;
}

.info-icon:hover {
  color: rgb(var(--primary-color));
}

.stat-value {
  font-size: 28px;
  font-weight: bold;
  color: var(--text-1);
  line-height: 1.2;
}

.stat-unit {
  font-size: 14px;
  font-weight: normal;
  color: var(--text-3);
  margin-left: 4px;
}

.stat-trend {
  display: flex;
  gap: 12px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-3);
}

.trend-item {
  display: flex;
  align-items: center;
  gap: 2px;
}

.stat-progress {
  margin-top: 12px;
}

.stat-footer {
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-3);
  padding-top: 8px;
  border-top: 1px solid var(--line-color);
  display: flex;
  align-items: center;
  gap: 4px;
}

.footer-icon {
  font-size: 12px;
}

/* ==================== 图表区域样式 ==================== */

.chart-row {
  margin-bottom: 16px;
}

.chart-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4px;
}

.header-extra {
  display: flex;
  align-items: center;
}

.chart-content {
  display: flex;
  padding: 16px;
}

.bar-chart-wrapper {
  flex: 1;
  min-width: 0;
}

.chart {
  width: 100%;
  height: 328px;
}

/* ==================== 排名列表样式 ==================== */

.rank-list-wrapper {
  width: 200px;
  padding-left: 16px;
  border-left: 1px solid var(--line-color);
}

.rank-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 12px;
}

.rank-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rank-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.rank-index {
  width: 20px;
  height: 20px;
  border-radius: 4px;
  background: var(--fill-3);
  color: var(--text-2);
  text-align: center;
  line-height: 20px;
  font-size: 12px;
  flex-shrink: 0;
}

.rank-index.top {
  background: #ff4d4f;
  color: #fff;
}

.rank-name {
  flex: 1;
  color: var(--text-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank-value {
  color: rgb(var(--primary-color));
  font-weight: 500;
}

/* ==================== 饼图样式 ==================== */

.pie-chart {
  width: 100%;
  height: 300px;
}

/* ==================== 折线图样式 ==================== */

.line-chart {
  width: 100%;
  height: 400px;
}

.chart-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

/* ==================== 深色样式覆盖 ==================== */

:deep(.n-card-header) {
  padding: 12px 16px;
}

:deep(.n-card__content) {
  padding: 0;
}

:deep(.n-tabs-tab) {
  padding: 8px 0;
}

:deep(.n-tabs-bar) {
  bottom: 0;
}
</style>
