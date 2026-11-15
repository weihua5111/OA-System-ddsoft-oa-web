<script setup lang="ts">
/**
 * 合同报表Tab组件
 *
 * 功能说明：
 * 1. 统计卡片行 - 合同总金额、已执行金额、待收/付金额、履约评分
 * 2. 合同金额趋势图 - 月度/季度/年度趋势（折线图）
 * 3. 合同状态分布图 - 饼图
 * 4. 收付款统计 - 柱状图
 * 5. 合同到期预警 - 列表
 * 6. 履约评分排行 - TOP10
 * 7. 自定义报表 - 字段筛选、图表类型选择
 * 8. 报表导出 - Excel、PDF
 */
// 20261105-chenweihua 补 h：L270 的「评分条」列 render 用了 h(NProgress, ...)，但本文件原先没从 vue
// 导入 h。列 render 是在表格渲染时才执行，编译期不报错，运行时直接抛 ReferenceError: h is not defined，
// 整个「合同报表」Tab 崩掉（联调实测 console error 复现）。
import { computed, h, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NDataTable,
  NDatePicker,
  NDropdown,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NModal,
  NPopconfirm,
  NProgress,
  NSelect,
  NSkeleton,
  NSpace,
  NStatistic,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, SelectOption } from 'naive-ui';
import dayjs from 'dayjs';
import { ChevronDownOutline, DownloadOutline, RefreshOutline } from '@vicons/ionicons5';

const props = withDefaults(defineProps<Props>(), {
  loading: false
});

/** 时间范围选项 */
const TIME_RANGE_OPTIONS: SelectOption[] = [
  { label: '本周', value: 'week' },
  { label: '本月', value: 'month' },
  { label: '本季度', value: 'quarter' },
  { label: '本年', value: 'year' },
  { label: '自定义', value: 'custom' }
];

/** 图表类型选项 */
const CHART_TYPE_OPTIONS: SelectOption[] = [
  { label: '折线图', value: 'line' },
  { label: '柱状图', value: 'bar' },
  { label: '饼图', value: 'pie' },
  { label: '面积图', value: 'area' }
];

/** 导出格式选项 */
const EXPORT_FORMAT_OPTIONS: SelectOption[] = [
  { label: 'Excel', value: 'excel' },
  { label: 'PDF', value: 'pdf' }
];

/** 合同状态 */
interface ContractStatus {
  name: string;
  value: number;
  color: string;
}

/** 收付款数据 */
interface PaymentData {
  category: string;
  receivable: number;
  received: number;
  pending: number;
}

/** 到期预警项 */
interface ExpiryWarning {
  id: string;
  contractName: string;
  expiryDate: number;
  daysRemaining: number;
  status: 'urgent' | 'warning' | 'normal';
}

/** 评分排行项 */
interface ScoreRanking {
  rank: number;
  contractName: string;
  score: number;
  contractor: string;
}

/** 报表卡片 */
interface ReportCard {
  id: string;
  title: string;
  value: number | string;
  suffix?: string;
  trend?: number;
  trendLabel?: string;
}

/** Props定义 */
interface Props {
  /** 合同ID */
  contractId: string;
  /** 加载状态 */
  loading?: boolean;
}

const message = useMessage();

/** 时间范围 */
const timeRange = ref<string>('month');
/** 自定义日期范围 */
const customDateRange = ref<[number, number] | null>(null);
/** 趋势图类型 */
const trendChartType = ref<string>('line');
/** 导出下拉菜单显示状态 */
const exportDropdownShow = ref<boolean>(false);

/** 统计卡片数据 */
const statisticsCards = computed<ReportCard[]>(() => [
  {
    id: 'total-amount',
    title: '合同总金额',
    value: 15600000,
    suffix: '元',
    trend: 12.5,
    trendLabel: '较上期'
  },
  {
    id: 'executed-amount',
    title: '已执行金额',
    value: 9870000,
    suffix: '元',
    trend: 8.3,
    trendLabel: '较上期'
  },
  {
    id: 'pending-amount',
    title: '待收/付金额',
    value: 5730000,
    suffix: '元',
    trend: -5.2,
    trendLabel: '较上期'
  },
  {
    id: 'performance-score',
    title: '履约评分',
    value: 92.5,
    suffix: '分',
    trend: 2.1,
    trendLabel: '较上期'
  }
]);

/** 金额趋势数据 */
const amountTrendData = computed(() => {
  const months = ['1月', '2月', '3月', '4月', '5月', '6月'];
  return {
    labels: months,
    values: [210, 320, 280, 450, 380, 520]
  };
});

/** 合同状态分布 */
const statusDistribution = computed<ContractStatus[]>(() => [
  { name: '执行中', value: 45, color: '#18a058' },
  { name: '已完成', value: 30, color: '#2080f0' },
  { name: '已终止', value: 15, color: '#d03050' },
  { name: '待审核', value: 10, color: '#f0a020' }
]);

/** 收付款数据 */
const paymentData = computed<PaymentData[]>(() => [
  { category: '第一季度', receivable: 4500000, received: 3800000, pending: 700000 },
  { category: '第二季度', receivable: 5200000, received: 4200000, pending: 1000000 },
  { category: '第三季度', receivable: 4800000, received: 3500000, pending: 1300000 },
  { category: '第四季度', receivable: 6100000, received: 0, pending: 6100000 }
]);

/** 到期预警列表 */
const expiryWarnings = computed<ExpiryWarning[]>(() => [
  {
    id: '1',
    contractName: 'XX项目设备采购合同',
    expiryDate: Date.now() + 3 * 86400000,
    daysRemaining: 3,
    status: 'urgent'
  },
  {
    id: '2',
    contractName: 'YY项目服务协议',
    expiryDate: Date.now() + 7 * 86400000,
    daysRemaining: 7,
    status: 'warning'
  },
  {
    id: '3',
    contractName: 'ZZ项目施工合同',
    expiryDate: Date.now() + 15 * 86400000,
    daysRemaining: 15,
    status: 'warning'
  },
  {
    id: '4',
    contractName: 'AA项目咨询合同',
    expiryDate: Date.now() + 30 * 86400000,
    daysRemaining: 30,
    status: 'normal'
  }
]);

/** 履约评分排行 */
const scoreRankings = computed<ScoreRanking[]>(() => [
  { rank: 1, contractName: 'XX集团战略合作框架协议', score: 98.5, contractor: 'XX集团有限公司' },
  { rank: 2, contractName: 'YY项目采购合同', score: 96.2, contractor: 'YY科技有限公司' },
  { rank: 3, contractName: 'ZZ项目服务协议', score: 94.8, contractor: 'ZZ实业集团' },
  { rank: 4, contractName: 'AA项目施工合同', score: 93.5, contractor: 'AA建筑工程公司' },
  { rank: 5, contractName: 'BB项目租赁合同', score: 92.1, contractor: 'BB物业管理公司' },
  { rank: 6, contractName: 'CC项目咨询合同', score: 91.3, contractor: 'CC咨询顾问公司' },
  { rank: 7, contractName: 'DD项目供应合同', score: 90.6, contractor: 'DD供应链公司' },
  { rank: 8, contractName: 'EE项目维护合同', score: 89.2, contractor: 'EE技术服务公司' },
  { rank: 9, contractName: 'FF项目代理合同', score: 88.5, contractor: 'FF代理有限公司' },
  { rank: 10, contractName: 'GG项目合作协议', score: 87.8, contractor: 'GG投资集团' }
]);

/** 计算饼图渐变色 */
const pieChartGradient = computed(() => {
  let gradient = '';
  let currentDeg = 0;
  statusDistribution.value.forEach(item => {
    const percentage = item.value;
    gradient += `${item.color} ${currentDeg}% ${currentDeg + percentage}%`;
    currentDeg += percentage;
    if (currentDeg < 100) {
      gradient += ', ';
    }
  });
  return `conic-gradient(${gradient})`;
});

/** 计算柱状图最大值 */
const barChartMaxValue = computed(() => {
  const allValues = paymentData.value.flatMap(item => [item.receivable, item.received, item.pending]);
  return Math.max(...allValues);
});

/** 履约评分表格列 */
const scoreTableColumns = computed<DataTableColumns<ScoreRanking>>(() => [
  { title: '排名', key: 'rank', width: 60, align: 'center' },
  { title: '合同名称', key: 'contractName', ellipsis: { tooltip: true } },
  { title: '评分', key: 'score', width: 80, align: 'center' },
  {
    title: '评分条',
    key: 'scoreBar',
    width: 150,
    render: row => {
      return h(NProgress, {
        type: 'line',
        percentage: row.score,
        showIndicator: false,
        height: 8,
        color: getScoreColor(row.score),
        railColor: '#f0f0f0'
      });
    }
  }
]);

/** 获取评分颜色 */
function getScoreColor(score: number): string {
  if (score >= 95) return '#18a058';
  if (score >= 90) return '#2080f0';
  if (score >= 80) return '#f0a020';
  return '#d03050';
}

/** 获取预警状态标签类型 */
function getWarningTagType(status: ExpiryWarning['status']): 'error' | 'warning' | 'info' {
  switch (status) {
    case 'urgent':
      return 'error';
    case 'warning':
      return 'warning';
    default:
      return 'info';
  }
}

/** 获取预警状态标签文本 */
function getWarningTagLabel(status: ExpiryWarning['status']): string {
  switch (status) {
    case 'urgent':
      return '紧急';
    case 'warning':
      return '预警';
    default:
      return '正常';
  }
}

/** 格式化金额 */
function formatAmount(amount: number): string {
  if (amount >= 100000000) {
    return `${(amount / 100000000).toFixed(2)}亿`;
  }
  if (amount >= 10000) {
    return `${(amount / 10000).toFixed(2)}万`;
  }
  return amount.toFixed(2);
}

/** 格式化日期 */
function formatDate(timestamp: number): string {
  return dayjs(timestamp).format('YYYY-MM-DD');
}

/** 处理导出 */
async function handleExport(format: string): void {
  message.info(`正在导出${format === 'excel' ? 'Excel' : 'PDF'}报表...`);
  // TODO: 调用导出API
  setTimeout(() => {
    message.success('导出成功');
  }, 1000);
}

/** 处理刷新 */
async function handleRefresh(): Promise<void> {
  message.info('正在刷新报表数据...');
  // TODO: 调用刷新API
  setTimeout(() => {
    message.success('刷新成功');
  }, 1000);
}

/** 导出下拉菜单选项 */
const exportDropdownOptions = computed(() => [
  {
    label: '导出Excel',
    key: 'excel'
  },
  {
    label: '导出PDF',
    key: 'pdf'
  }
]);

/** 处理导出下拉菜单选择 */
function handleExportSelect(key: string): void {
  handleExport(key);
}
</script>

<template>
  <div class="contract-report-tab">
    <!-- 筛选器区域 -->
    <NCard class="filter-card" size="small">
      <NGrid :cols="4" :x-gap="16" :y-gap="12" item-responsive>
        <NGi span="1">
          <div class="filter-item">
            <span class="filter-label">时间范围</span>
            <NSelect v-model:value="timeRange" :options="TIME_RANGE_OPTIONS" size="small" style="width: 120px" />
          </div>
        </NGi>
        <NGi v-if="timeRange === 'custom'" span="2">
          <div class="filter-item">
            <span class="filter-label">自定义范围</span>
            <NDatePicker v-model:value="customDateRange" type="daterange" size="small" clearable style="width: 240px" />
          </div>
        </NGi>
        <NGi span="1">
          <div class="filter-item">
            <span class="filter-label">图表类型</span>
            <NSelect v-model:value="trendChartType" :options="CHART_TYPE_OPTIONS" size="small" style="width: 100px" />
          </div>
        </NGi>
        <NGi span="4" class="filter-actions">
          <NSpace justify="end">
            <NButton size="small" @click="handleRefresh">
              <template #icon>
                <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
              </template>
              刷新
            </NButton>
            <NDropdown :options="exportDropdownOptions" @select="handleExportSelect">
              <NButton size="small" type="primary">
                <template #icon>
                  <NIcon aria-hidden="true"><DownloadOutline /></NIcon>
                </template>
                导出
                <template #arrow>
                  <NIcon aria-hidden="true"><ChevronDownOutline /></NIcon>
                </template>
              </NButton>
            </NDropdown>
          </NSpace>
        </NGi>
      </NGrid>
    </NCard>

    <!-- 统计卡片行 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="statistics-row">
      <NGi v-for="card in statisticsCards" :key="card.id">
        <NCard size="small" class="stat-card">
          <NStatistic
            :label="card.title"
            :value="typeof card.value === 'number' ? formatAmount(card.value) : card.value"
            :suffix="card.suffix"
          >
            <template #default>
              <span class="stat-value">
                {{ typeof card.value === 'number' ? formatAmount(card.value) : card.value }}
              </span>
            </template>
            <template #suffix>
              <span v-if="card.suffix" class="stat-suffix">{{ card.suffix }}</span>
            </template>
          </NStatistic>
          <div v-if="card.trend !== undefined" class="stat-trend">
            <span :class="card.trend >= 0 ? 'trend-up' : 'trend-down'">
              {{ card.trend >= 0 ? '+' : '' }}{{ card.trend }}%
            </span>
            <span class="trend-label">{{ card.trendLabel }}</span>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 图表区域 -->
    <NGrid :cols="2" :x-gap="16" :y-gap="16" class="charts-grid">
      <!-- 合同金额趋势 -->
      <NGi>
        <NCard title="合同金额趋势" size="small">
          <div class="chart-container">
            <div class="line-chart">
              <div class="chart-labels">
                <span v-for="(label, index) in amountTrendData.labels" :key="index" class="chart-label">
                  {{ label }}
                </span>
              </div>
              <div class="chart-content">
                <div class="line-chart-svg">
                  <svg viewBox="0 0 400 120" preserveAspectRatio="none">
                    <!-- 网格线 -->
                    <line x1="0" y1="30" x2="400" y2="30" class="grid-line" />
                    <line x1="0" y1="60" x2="400" y2="60" class="grid-line" />
                    <line x1="0" y1="90" x2="400" y2="90" class="grid-line" />
                    <!-- 折线 -->
                    <polyline
                      :points="
                        amountTrendData.values
                          .map(
                            (v, i) =>
                              `${(i * 400) / (amountTrendData.values.length - 1)},${120 - (v / Math.max(...amountTrendData.values)) * 100}`
                          )
                          .join(' ')
                      "
                      fill="none"
                      stroke="#2080f0"
                      stroke-width="2"
                    />
                    <!-- 数据点 -->
                    <circle
                      v-for="(v, i) in amountTrendData.values"
                      :key="i"
                      :cx="(i * 400) / (amountTrendData.values.length - 1)"
                      :cy="120 - (v / Math.max(...amountTrendData.values)) * 100"
                      r="4"
                      fill="#2080f0"
                    />
                  </svg>
                </div>
                <div class="line-chart-values">
                  <span v-for="(v, i) in amountTrendData.values" :key="i" class="value-point">
                    {{ formatAmount(v) }}万
                  </span>
                </div>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 合同状态分布 -->
      <NGi>
        <NCard title="合同状态分布" size="small">
          <div class="chart-container">
            <div class="pie-chart-wrapper">
              <div class="pie-chart" :style="{ background: pieChartGradient }">
                <div class="pie-center">
                  <span class="pie-total">100%</span>
                </div>
              </div>
              <div class="pie-legend">
                <div v-for="item in statusDistribution" :key="item.name" class="legend-item">
                  <span class="legend-color" :style="{ backgroundColor: item.color }"></span>
                  <span class="legend-name">{{ item.name }}</span>
                  <span class="legend-value">{{ item.value }}%</span>
                </div>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 收付款对比 -->
      <NGi>
        <NCard title="收付款对比" size="small">
          <div class="chart-container">
            <div class="bar-chart">
              <div v-for="item in paymentData" :key="item.category" class="bar-group">
                <div class="bar-label">{{ item.category }}</div>
                <div class="bar-items">
                  <div class="bar-item">
                    <div class="bar-track">
                      <div
                        class="bar-fill receivable"
                        :style="{ width: `${(item.receivable / barChartMaxValue) * 100}%` }"
                      ></div>
                    </div>
                    <span class="bar-value">应收: {{ formatAmount(item.receivable) }}</span>
                  </div>
                  <div class="bar-item">
                    <div class="bar-track">
                      <div
                        class="bar-fill received"
                        :style="{ width: `${(item.received / barChartMaxValue) * 100}%` }"
                      ></div>
                    </div>
                    <span class="bar-value">已收: {{ formatAmount(item.received) }}</span>
                  </div>
                  <div class="bar-item">
                    <div class="bar-track">
                      <div
                        class="bar-fill pending"
                        :style="{ width: `${(item.pending / barChartMaxValue) * 100}%` }"
                      ></div>
                    </div>
                    <span class="bar-value">待收: {{ formatAmount(item.pending) }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 合同到期预警 -->
      <NGi>
        <NCard title="合同到期预警" size="small">
          <div class="warning-list">
            <div v-if="expiryWarnings.length === 0">
              <NEmpty description="暂无到期预警" />
            </div>
            <div v-else class="warning-items">
              <div v-for="item in expiryWarnings" :key="item.id" class="warning-item" :class="`warning-${item.status}`">
                <div class="warning-info">
                  <span class="warning-name">{{ item.contractName }}</span>
                  <span class="warning-date">到期: {{ formatDate(item.expiryDate) }}</span>
                </div>
                <div class="warning-action">
                  <NTag :type="getWarningTagType(item.status)" size="small">{{ item.daysRemaining }}天后</NTag>
                </div>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 履约评分排行 -->
    <NCard title="履约评分排行 TOP10" size="small" class="score-ranking-card">
      <NDataTable
        :columns="scoreTableColumns"
        :data="scoreRankings"
        :bordered="false"
        size="small"
        :pagination="false"
      />
    </NCard>
  </div>
</template>

<style scoped>
.contract-report-tab {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.filter-card {
  background: var(--hover-bg-color);
}

.filter-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.filter-label {
  font-size: 14px;
  color: var(--text-2);
  white-space: nowrap;
}

.filter-actions {
  display: flex;
  justify-content: flex-end;
}

.statistics-row {
  margin-bottom: 8px;
}

.stat-card {
  height: 100%;
}

.stat-value {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-1);
}

.stat-suffix {
  font-size: 14px;
  color: var(--text-2);
  margin-left: 4px;
}

.stat-trend {
  margin-top: 8px;
  font-size: 12px;
}

.trend-up {
  color: #18a058;
  font-weight: 500;
}

.trend-down {
  color: #d03050;
  font-weight: 500;
}

.trend-label {
  color: var(--text-3);
  margin-left: 8px;
}

.chart-container {
  min-height: 200px;
}

/* 折线图样式 */
.line-chart {
  display: flex;
  flex-direction: column;
  height: 200px;
}

.chart-labels {
  display: flex;
  justify-content: space-between;
  padding: 0 20px;
  margin-bottom: 8px;
}

.chart-label {
  font-size: 12px;
  color: var(--text-2);
}

.chart-content {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.line-chart-svg {
  flex: 1;
}

.line-chart-svg svg {
  width: 100%;
  height: 100%;
}

.grid-line {
  stroke: #e0e0e0;
  stroke-width: 1;
}

.line-chart-values {
  display: flex;
  justify-content: space-between;
  padding: 8px 20px 0;
}

.value-point {
  font-size: 12px;
  color: #2080f0;
  font-weight: 500;
}

/* 饼图样式 */
.pie-chart-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 32px;
  padding: 16px;
}

.pie-chart {
  width: 150px;
  height: 150px;
  border-radius: 50%;
  position: relative;
}

.pie-center {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 80px;
  height: 80px;
  background: rgb(var(--container-bg-color));
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.pie-total {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-1);
}

.pie-legend {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.legend-color {
  width: 12px;
  height: 12px;
  border-radius: 2px;
}

.legend-name {
  font-size: 14px;
  color: var(--text-1);
  min-width: 60px;
}

.legend-value {
  font-size: 14px;
  color: var(--text-2);
  font-weight: 500;
}

/* 柱状图样式 */
.bar-chart {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 8px;
}

.bar-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.bar-label {
  font-size: 13px;
  color: var(--text-1);
  font-weight: 500;
}

.bar-items {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.bar-item {
  display: flex;
  align-items: center;
  gap: 8px;
}

.bar-track {
  flex: 1;
  height: 12px;
  background: var(--fill-3);
  border-radius: 6px;
  overflow: hidden;
}

.bar-fill {
  height: 100%;
  border-radius: 6px;
  transition: width 0.3s ease;
}

.bar-fill.receivable {
  background: #2080f0;
}

.bar-fill.received {
  background: #18a058;
}

.bar-fill.pending {
  background: #f0a020;
}

.bar-value {
  font-size: 11px;
  color: var(--text-2);
  min-width: 80px;
  text-align: right;
}

/* 预警列表样式 */
.warning-list {
  max-height: 240px;
  overflow-y: auto;
}

.warning-items {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.warning-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  border-radius: 4px;
  border-left: 3px solid;
}

.warning-urgent {
  background: #fff1f0;
  border-left-color: #d03050;
}

.warning-warning {
  background: #fff7e6;
  border-left-color: #f0a020;
}

.warning-normal {
  background: #f6ffed;
  border-left-color: #18a058;
}

.warning-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.warning-name {
  font-size: 14px;
  color: var(--text-1);
  font-weight: 500;
}

.warning-date {
  font-size: 12px;
  color: var(--text-2);
}

.warning-action {
  flex-shrink: 0;
}

/* 评分排行卡片 */
.score-ranking-card {
  margin-top: 8px;
}
</style>
