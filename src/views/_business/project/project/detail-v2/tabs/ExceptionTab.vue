<script setup lang="ts">
/**
 * 异常管理标签页
 * 功能：项目异常管理页面，包含AI异常预警、统计卡片、类型分布饼图、异常列表、趋势折线图
 */
import { computed, h, ref } from 'vue';
import { NButton, NCard, NDataTable, NGi, NGrid, NIcon, NSpace, NTag, useMessage } from 'naive-ui';
import {
  AlertCircleOutline,
  CalendarOutline,
  CheckmarkCircleOutline,
  PieChartOutline,
  RefreshOutline,
  RocketOutline,
  TimeOutline,
  TodayOutline,
  TrendingUpOutline,
  WarningOutline
} from '@vicons/ionicons5';

const message = useMessage();

// ==================== Mock数据 ====================

/** 异常列表数据 */
const exceptionList = [
  {
    id: 1,
    title: '服务器CPU使用率过高',
    type: '系统异常',
    severity: '致命',
    status: '处理中',
    reporter: '系统监控',
    reportTime: '2024-09-20 09:15',
    handler: '运维组',
    duration: '2小时'
  },
  {
    id: 2,
    title: '数据库连接超时',
    type: '网络异常',
    severity: '严重',
    status: '待处理',
    reporter: '系统监控',
    reportTime: '2024-09-20 10:30',
    handler: '运维组',
    duration: '-'
  },
  {
    id: 3,
    title: '接口响应时间异常',
    type: '性能异常',
    severity: '一般',
    status: '处理中',
    reporter: '性能监控',
    reportTime: '2024-09-19 14:20',
    handler: '开发组',
    duration: '5小时'
  },
  {
    id: 4,
    title: '磁盘空间不足预警',
    type: '资源异常',
    severity: '严重',
    status: '已处理',
    reporter: '系统监控',
    reportTime: '2024-09-18 16:45',
    handler: '运维组',
    duration: '1天'
  },
  {
    id: 5,
    title: '内存泄漏检测',
    type: '性能异常',
    severity: '一般',
    status: '已处理',
    reporter: '性能监控',
    reportTime: '2024-09-17 11:00',
    handler: '开发组',
    duration: '2天'
  },
  {
    id: 6,
    title: '任务执行失败',
    type: '业务异常',
    severity: '轻微',
    status: '已处理',
    reporter: '任务调度',
    reportTime: '2024-09-16 08:30',
    handler: '开发组',
    duration: '3小时'
  },
  {
    id: 7,
    title: '第三方服务调用失败',
    type: '集成异常',
    severity: '严重',
    status: '待处理',
    reporter: '接口监控',
    reportTime: '2024-09-20 08:00',
    handler: '集成组',
    duration: '-'
  },
  {
    id: 8,
    title: '数据同步延迟',
    type: '数据异常',
    severity: '一般',
    status: '处理中',
    reporter: '数据监控',
    reportTime: '2024-09-19 20:15',
    handler: '数据组',
    duration: '12小时'
  }
];

/** 异常统计数据 */
const exceptionStats = {
  total: 28,
  pending: 5,
  processing: 8,
  resolved: 15,
  todayNew: 3,
  weekNew: 12
};

/** 异常类型分布数据 */
const exceptionTypeData = [
  { name: '系统异常', value: 8, color: '#f5222d' },
  { name: '网络异常', value: 5, color: '#faad14' },
  { name: '性能异常', value: 6, color: '#1890ff' },
  { name: '资源异常', value: 4, color: '#52c41a' },
  { name: '业务异常', value: 3, color: '#722ed1' },
  { name: '集成异常', value: 2, color: '#eb2f96' }
];

/** 近30天异常趋势数据 */
const trendData = [
  { date: '08-22', count: 3 },
  { date: '08-23', count: 5 },
  { date: '08-24', count: 2 },
  { date: '08-25', count: 4 },
  { date: '08-26', count: 6 },
  { date: '08-27', count: 3 },
  { date: '08-28', count: 2 },
  { date: '08-29', count: 5 },
  { date: '08-30', count: 4 },
  { date: '08-31', count: 3 },
  { date: '09-01', count: 6 },
  { date: '09-02', count: 4 },
  { date: '09-03', count: 2 },
  { date: '09-04', count: 5 },
  { date: '09-05', count: 3 },
  { date: '09-06', count: 7 },
  { date: '09-07', count: 4 },
  { date: '09-08', count: 3 },
  { date: '09-09', count: 5 },
  { date: '09-10', count: 2 },
  { date: '09-11', count: 4 },
  { date: '09-12', count: 6 },
  { date: '09-13', count: 3 },
  { date: '09-14', count: 5 },
  { date: '09-15', count: 4 },
  { date: '09-16', count: 2 },
  { date: '09-17', count: 3 },
  { date: '09-18', count: 5 },
  { date: '09-19', count: 4 },
  { date: '09-20', count: 3 }
];

// ==================== 配置映射 ====================

/**
 * 严重程度标签类型映射
 * 致命-error、严重-warning、一般-info、轻微-default
 */
const severityTagType: Record<string, { type: 'error' | 'warning' | 'info' | 'default'; color: string }> = {
  致命: { type: 'error', color: '#f5222d' },
  严重: { type: 'warning', color: '#faad14' },
  一般: { type: 'info', color: '#1890ff' },
  轻微: { type: 'default', color: '#8c8c8c' }
};

/**
 * 状态标签类型映射
 */
const statusTagType: Record<string, 'success' | 'info' | 'warning' | 'default'> = {
  待处理: 'warning',
  处理中: 'info',
  已处理: 'success'
};

// ==================== 计算属性 ====================

/** 统计卡片配置 */
const statCards = computed(() => [
  {
    key: 'total',
    label: '异常总数',
    value: exceptionStats.total,
    unit: '个',
    color: '#f5222d',
    icon: AlertCircleOutline
  },
  {
    key: 'pending',
    label: '待处理',
    value: exceptionStats.pending,
    unit: '个',
    color: '#faad14',
    icon: TimeOutline
  },
  {
    key: 'processing',
    label: '处理中',
    value: exceptionStats.processing,
    unit: '个',
    color: '#1890ff',
    icon: WarningOutline
  },
  {
    key: 'resolved',
    label: '已处理',
    value: exceptionStats.resolved,
    unit: '个',
    color: '#52c41a',
    icon: CheckmarkCircleOutline
  },
  {
    key: 'todayNew',
    label: '今日新增',
    value: exceptionStats.todayNew,
    unit: '个',
    color: '#eb2f96',
    icon: TodayOutline
  },
  {
    key: 'weekNew',
    label: '本周新增',
    value: exceptionStats.weekNew,
    unit: '个',
    color: '#722ed1',
    icon: CalendarOutline
  }
]);

// ==================== 图表计算 ====================

/** 环形图计算 */
const donutChart = computed(() => {
  const total = exceptionTypeData.reduce((sum, item) => sum + item.value, 0);
  const size = 180;
  const strokeWidth = 24;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  let currentOffset = 0;

  const segments = exceptionTypeData.map(item => {
    const percentage = item.value / total;
    const dashArray = circumference * percentage;
    const dashOffset = -currentOffset;
    currentOffset += dashArray;
    return {
      ...item,
      percentage: (percentage * 100).toFixed(1),
      strokeDasharray: `${dashArray} ${circumference}`,
      strokeDashoffset: dashOffset
    };
  });

  return {
    size,
    strokeWidth,
    radius,
    circumference,
    total,
    segments
  };
});

/** 折线图计算 */
const lineChart = computed(() => {
  const width = 600;
  const height = 200;
  const padding = { top: 20, right: 20, bottom: 30, left: 40 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const maxValue = Math.max(...trendData.map(d => d.count));
  const yMax = Math.ceil(maxValue / 2) * 2 + 2;

  const points = trendData.map((d, i) => {
    const x = padding.left + (i / (trendData.length - 1)) * chartWidth;
    const y = padding.top + chartHeight - (d.count / yMax) * chartHeight;
    return { x, y, ...d };
  });

  const pathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

  // 面积路径
  const areaD = `${
    pathD
  } L ${points[points.length - 1].x} ${padding.top + chartHeight} L ${padding.left} ${padding.top + chartHeight} Z`;

  // Y轴刻度
  const yTicks = [];
  const tickCount = 5;
  for (let i = 0; i <= tickCount; i++) {
    const value = (yMax / tickCount) * i;
    const y = padding.top + chartHeight - (value / yMax) * chartHeight;
    yTicks.push({ value: Math.round(value), y });
  }

  // X轴刻度（每5天显示一个）
  const xTicks = points.filter((_, i) => i % 5 === 0 || i === points.length - 1);

  return {
    width,
    height,
    padding,
    chartWidth,
    chartHeight,
    points,
    pathD,
    areaD,
    yTicks,
    xTicks,
    yMax
  };
});

// ==================== 表格列定义 ====================

const exceptionColumns = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center' as const,
    render: (_: any, index: number) => index + 1
  },
  {
    title: '异常标题',
    key: 'title',
    minWidth: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '异常类型',
    key: 'type',
    width: 110
  },
  {
    title: '严重程度',
    key: 'severity',
    width: 90,
    align: 'center' as const,
    render: (row: any) => {
      const severityInfo = severityTagType[row.severity] || { type: 'default', color: '#999' };
      return h(NTag, { type: severityInfo.type as any, size: 'small', round: true }, { default: () => row.severity });
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    align: 'center' as const,
    render: (row: any) =>
      h(NTag, { type: statusTagType[row.status] || 'default', size: 'small' }, { default: () => row.status })
  },
  {
    title: '发现人',
    key: 'reporter',
    width: 100
  },
  {
    title: '发现时间',
    key: 'reportTime',
    width: 150
  },
  {
    title: '处理人',
    key: 'handler',
    width: 90
  },
  {
    title: '处理时长',
    key: 'duration',
    width: 90,
    align: 'center' as const
  }
];

// ==================== 方法 ====================

function handleRefresh() {
  message.info('刷新成功');
}
</script>

<template>
  <div class="exception-tab">
    <!-- 顶部标题栏 -->
    <div class="page-header">
      <div class="page-title">
        <div class="title-left">
          <NIcon :component="AlertCircleOutline" size="20" style="color: #f5222d" aria-hidden="true" />
          <span>异常管理</span>
        </div>
        <NTag class="ai-tag" size="small" type="info" round>
          <NIcon :component="RocketOutline" size="12" style="margin-right: 4px" aria-hidden="true" />
          AI异常预警
        </NTag>
      </div>
      <NSpace size="small">
        <NButton size="small" quaternary @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
          刷新
        </NButton>
      </NSpace>
    </div>

    <!-- 统计卡片 -->
    <div class="stat-cards">
      <div v-for="card in statCards" :key="card.key" class="stat-card">
        <div class="stat-card-icon" :style="{ background: card.color + '15', color: card.color }">
          <NIcon :component="card.icon" size="22" aria-hidden="true" />
        </div>
        <div class="stat-card-content">
          <div class="stat-card-label">{{ card.label }}</div>
          <div class="stat-card-value">
            <span class="stat-number" :style="{ color: card.color }">{{ card.value }}</span>
            <span class="stat-unit">{{ card.unit }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 图表区域 -->
    <NGrid :cols="2" :x-gap="12">
      <NGi>
        <NCard class="chart-card" title-style="font-size: 14px;">
          <template #header>
            <div class="card-header">
              <div class="card-title-wrap">
                <NIcon :component="PieChartOutline" size="16" style="color: #1890ff" aria-hidden="true" />
                <span class="card-title">异常类型分布</span>
              </div>
            </div>
          </template>
          <div class="donut-chart-container">
            <div class="donut-chart">
              <svg
                :width="donutChart.size"
                :height="donutChart.size"
                :viewBox="`0 0 ${donutChart.size} ${donutChart.size}`"
              >
                <circle
                  :cx="donutChart.size / 2"
                  :cy="donutChart.size / 2"
                  :r="donutChart.radius"
                  fill="none"
                  stroke="#f0f0f0"
                  :stroke-width="donutChart.strokeWidth"
                />
                <circle
                  v-for="segment in donutChart.segments"
                  :key="segment.name"
                  :cx="donutChart.size / 2"
                  :cy="donutChart.size / 2"
                  :r="donutChart.radius"
                  fill="none"
                  :stroke="segment.color"
                  :stroke-width="donutChart.strokeWidth"
                  :stroke-dasharray="segment.strokeDasharray"
                  :stroke-dashoffset="segment.strokeDashoffset"
                  stroke-linecap="butt"
                  transform="rotate(-90)"
                  :style="{ transformOrigin: `${donutChart.size / 2}px ${donutChart.size / 2}px` }"
                />
                <text
                  :x="donutChart.size / 2"
                  :y="donutChart.size / 2 - 8"
                  text-anchor="middle"
                  class="donut-center-label"
                >
                  异常总数
                </text>
                <text
                  :x="donutChart.size / 2"
                  :y="donutChart.size / 2 + 18"
                  text-anchor="middle"
                  class="donut-center-value"
                >
                  {{ donutChart.total }}
                </text>
              </svg>
            </div>
            <div class="donut-legend">
              <div v-for="item in exceptionTypeData" :key="item.name" class="legend-item">
                <span class="legend-dot" :style="{ background: item.color }"></span>
                <span class="legend-name">{{ item.name }}</span>
                <span class="legend-value">{{ item.value }}</span>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="chart-card" title-style="font-size: 14px;">
          <template #header>
            <div class="card-header">
              <div class="card-title-wrap">
                <NIcon :component="TrendingUpOutline" size="16" style="color: #1890ff" aria-hidden="true" />
                <span class="card-title">异常趋势（近30天）</span>
              </div>
            </div>
          </template>
          <div class="line-chart-container">
            <svg
              :width="lineChart.width"
              :height="lineChart.height"
              :viewBox="`0 0 ${lineChart.width} ${lineChart.height}`"
            >
              <!-- 网格线 -->
              <g class="grid-lines">
                <line
                  v-for="tick in lineChart.yTicks"
                  :key="tick.y"
                  :x1="lineChart.padding.left"
                  :y1="tick.y"
                  :x2="lineChart.width - lineChart.padding.right"
                  :y2="tick.y"
                  stroke="#f0f0f0"
                  stroke-width="1"
                />
              </g>
              <!-- Y轴刻度 -->
              <g class="y-ticks">
                <text
                  v-for="tick in lineChart.yTicks"
                  :key="'y-' + tick.y"
                  :x="lineChart.padding.left - 8"
                  :y="tick.y + 4"
                  text-anchor="end"
                  class="tick-label"
                >
                  {{ tick.value }}
                </text>
              </g>
              <!-- X轴刻度 -->
              <g class="x-ticks">
                <text
                  v-for="tick in lineChart.xTicks"
                  :key="'x-' + tick.date"
                  :x="tick.x"
                  :y="lineChart.height - lineChart.padding.bottom + 20"
                  text-anchor="middle"
                  class="tick-label"
                >
                  {{ tick.date }}
                </text>
              </g>
              <!-- 面积填充 -->
              <defs>
                <linearGradient id="lineGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" style="stop-color: #1890ff; stop-opacity: 0.3" />
                  <stop offset="100%" style="stop-color: #1890ff; stop-opacity: 0.05" />
                </linearGradient>
              </defs>
              <path :d="lineChart.areaD" fill="url(#lineGradient)" />
              <!-- 折线 -->
              <path
                :d="lineChart.pathD"
                fill="none"
                stroke="#1890ff"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <!-- 数据点 -->
              <circle
                v-for="point in lineChart.points"
                :key="point.date"
                :cx="point.x"
                :cy="point.y"
                r="3"
                fill="#fff"
                stroke="#1890ff"
                stroke-width="2"
              >
                <title>{{ point.date }}: {{ point.count }}个</title>
              </circle>
            </svg>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 异常列表 -->
    <NCard class="exception-list-card" content-style="padding: 0;">
      <template #header>
        <div class="card-header">
          <div class="card-title-wrap">
            <NIcon :component="WarningOutline" size="16" style="color: #faad14" aria-hidden="true" />
            <span class="card-title">异常列表</span>
          </div>
          <NSpace size="small">
            <NTag type="error" size="small">致命 {{ exceptionList.filter(e => e.severity === '致命').length }}</NTag>
            <NTag type="warning" size="small">严重 {{ exceptionList.filter(e => e.severity === '严重').length }}</NTag>
            <NTag type="info" size="small">一般 {{ exceptionList.filter(e => e.severity === '一般').length }}</NTag>
          </NSpace>
        </div>
      </template>
      <NDataTable
        :columns="exceptionColumns"
        :data="exceptionList"
        :bordered="false"
        :single-line="false"
        size="small"
        :pagination="{
          pageSize: 10,
          showSizePicker: true,
          pageSizes: [10, 20, 50]
        }"
      />
    </NCard>
  </div>
</template>

<style scoped>
.exception-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 页面头部 */
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  border: 1px solid var(--line-color);
}

.page-title {
  display: flex;
  align-items: center;
  gap: 12px;
}

.title-left {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}

.ai-tag {
  background: linear-gradient(135deg, #fff1f0, #fff7e6);
  border: none;
  color: #f5222d;
  font-weight: 500;
}

/* 统计卡片 */
.stat-cards {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 12px;
}

.stat-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 14px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  border: 1px solid var(--line-color);
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.stat-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  transform: translateY(-1px);
}

.stat-card-icon {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stat-card-content {
  flex: 1;
  min-width: 0;
}

.stat-card-label {
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 4px;
}

.stat-card-value {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.stat-number {
  font-size: 20px;
  font-weight: 600;
  line-height: 1.2;
}

.stat-unit {
  font-size: 12px;
  color: var(--text-3);
}

/* 图表卡片 */
.chart-card {
  border-radius: 8px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-title-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
}

.card-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

/* 环形图 */
.donut-chart-container {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 8px 0;
}

.donut-chart {
  flex-shrink: 0;
}

.donut-center-label {
  font-size: 12px;
  fill: var(--text-2);
}

.donut-center-value {
  font-size: 24px;
  font-weight: 600;
  fill: var(--text-1);
}

.donut-legend {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.legend-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

.legend-name {
  flex: 1;
  color: var(--text-2);
}

.legend-value {
  font-weight: 600;
  color: var(--text-1);
}

/* 折线图 */
.line-chart-container {
  width: 100%;
  overflow-x: auto;
}

.tick-label {
  font-size: 11px;
  fill: var(--text-3);
}

/* 异常列表卡片 */
.exception-list-card {
  border-radius: 8px;
}
</style>
