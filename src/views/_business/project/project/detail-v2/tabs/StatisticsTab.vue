<script setup lang="ts">
/**
 * 统计报表标签页
 * 功能：项目统计分析页面，包含项目筛选、核心指标、状态分布、月度趋势、成员排行、利润分析、成本构成
 */
import { computed, h, ref } from 'vue';
import { NButton, NCard, NDataTable, NGi, NGrid, NIcon, NSelect, NSpace, NTag, useMessage } from 'naive-ui';
import {
  AlertCircleOutline,
  BarChartOutline,
  CashOutline,
  CheckmarkCircleOutline,
  FilterOutline,
  FlagOutline,
  PeopleOutline,
  PieChartOutline as PieChartIcon,
  PieChartOutline,
  RefreshOutline,
  TimeOutline,
  TrendingUpOutline,
  TrophyOutline,
  WalletOutline
} from '@vicons/ionicons5';

const message = useMessage();

// ==================== Mock数据 ====================

/** 项目筛选选项 */
const projectOptions = [
  { label: '全部项目', value: 'all' },
  { label: '工厂MES系统集成项目', value: 'mes' },
  { label: '云链智慧园区项目', value: 'park' },
  { label: '智能工厂建设项目', value: 'factory' },
  { label: 'ERP系统升级项目', value: 'erp' }
];

/** 当前选中项目 */
const selectedProject = ref('all');

/** 核心指标数据 */
const coreMetrics = {
  total: 48,
  inProgress: 23,
  completed: 18,
  delayed: 7
};

/** 项目状态分布数据 */
const statusDistribution = [
  { name: '进行中', value: 23, color: '#1890ff' },
  { name: '已完成', value: 18, color: '#52c41a' },
  { name: '延期', value: 7, color: '#f5222d' },
  { name: '暂停', value: 5, color: '#faad14' },
  { name: '未开始', value: 12, color: '#8c8c8c' }
];

/** 月度项目趋势数据（12个月） */
const monthlyTrendData = [
  { month: '1月', new: 5, completed: 3, delayed: 1 },
  { month: '2月', new: 4, completed: 4, delayed: 0 },
  { month: '3月', new: 6, completed: 5, delayed: 2 },
  { month: '4月', new: 3, completed: 4, delayed: 1 },
  { month: '5月', new: 7, completed: 6, delayed: 1 },
  { month: '6月', new: 5, completed: 5, delayed: 2 },
  { month: '7月', new: 4, completed: 3, delayed: 1 },
  { month: '8月', new: 6, completed: 7, delayed: 0 },
  { month: '9月', new: 5, completed: 4, delayed: 2 },
  { month: '10月', new: 3, completed: 5, delayed: 1 },
  { month: '11月', new: 4, completed: 3, delayed: 0 },
  { month: '12月', new: 6, completed: 5, delayed: 2 }
];

/** 成员工作量排行数据 */
const memberWorkloadRanking = [
  {
    rank: 1,
    name: '超级用户',
    role: '项目经理',
    dept: '项目一部',
    totalTasks: 45,
    completedTasks: 38,
    workHours: 320,
    completionRate: 84.4
  },
  {
    rank: 2,
    name: '卜祥辉',
    role: '项目主管',
    dept: '项目部',
    totalTasks: 38,
    completedTasks: 32,
    workHours: 280,
    completionRate: 84.2
  },
  {
    rank: 3,
    name: '技术部负责人',
    role: '技术经理',
    dept: '技术部',
    totalTasks: 35,
    completedTasks: 30,
    workHours: 260,
    completionRate: 85.7
  },
  {
    rank: 4,
    name: '吴佳怡',
    role: '解决方案工程师',
    dept: '解决方案部',
    totalTasks: 32,
    completedTasks: 28,
    workHours: 240,
    completionRate: 87.5
  },
  {
    rank: 5,
    name: '马三术',
    role: '解决方案工程师',
    dept: '解决方案部',
    totalTasks: 28,
    completedTasks: 24,
    workHours: 210,
    completionRate: 85.7
  },
  {
    rank: 6,
    name: '赵天瑜',
    role: '商务专员',
    dept: '商务部',
    totalTasks: 25,
    completedTasks: 22,
    workHours: 180,
    completionRate: 88.0
  },
  {
    rank: 7,
    name: '皮成刚',
    role: '采购专员',
    dept: '采购部',
    totalTasks: 22,
    completedTasks: 20,
    workHours: 160,
    completionRate: 90.9
  },
  {
    rank: 8,
    name: '市场部负责人',
    role: '市场经理',
    dept: '市场部',
    totalTasks: 20,
    completedTasks: 18,
    workHours: 150,
    completionRate: 90.0
  }
];

/** 项目利润分析数据 */
const profitData = [
  { month: '1月', profit: 12.5, cost: 28.5, revenue: 41.0 },
  { month: '2月', profit: 15.2, cost: 32.8, revenue: 48.0 },
  { month: '3月', profit: 18.6, cost: 36.4, revenue: 55.0 },
  { month: '4月', profit: 14.8, cost: 30.2, revenue: 45.0 },
  { month: '5月', profit: 22.3, cost: 42.7, revenue: 65.0 },
  { month: '6月', profit: 25.6, cost: 45.4, revenue: 71.0 },
  { month: '7月', profit: 20.1, cost: 38.9, revenue: 59.0 },
  { month: '8月', profit: 28.4, cost: 48.6, revenue: 77.0 },
  { month: '9月', profit: 24.7, cost: 43.3, revenue: 68.0 },
  { month: '10月', profit: 31.2, cost: 52.8, revenue: 84.0 },
  { month: '11月', profit: 27.8, cost: 47.2, revenue: 75.0 },
  { month: '12月', profit: 35.6, cost: 56.4, revenue: 92.0 }
];

/** 成本构成分析数据 */
const costComposition = [
  { name: '人工成本', value: 35, color: '#1890ff' },
  { name: '材料成本', value: 28, color: '#52c41a' },
  { name: '设备成本', value: 15, color: '#faad14' },
  { name: '分包成本', value: 12, color: '#722ed1' },
  { name: '差旅费用', value: 6, color: '#eb2f96' },
  { name: '其他费用', value: 4, color: '#8c8c8c' }
];

// ==================== 计算属性 ====================

/** 核心指标卡片配置 */
const metricCards = computed(() => [
  {
    key: 'total',
    label: '项目总数',
    value: coreMetrics.total,
    unit: '个',
    color: '#1890ff',
    icon: FlagOutline
  },
  {
    key: 'inProgress',
    label: '进行中',
    value: coreMetrics.inProgress,
    unit: '个',
    color: '#1890ff',
    icon: TimeOutline
  },
  {
    key: 'completed',
    label: '已完成',
    value: coreMetrics.completed,
    unit: '个',
    color: '#52c41a',
    icon: CheckmarkCircleOutline
  },
  {
    key: 'delayed',
    label: '延期',
    value: coreMetrics.delayed,
    unit: '个',
    color: '#f5222d',
    icon: AlertCircleOutline
  }
]);

// ==================== 图表计算 - 项目状态分布饼图 ====================

const pieChart = computed(() => {
  const total = statusDistribution.reduce((sum, item) => sum + item.value, 0);
  const size = 180;
  const radius = size / 2 - 10;
  const cx = size / 2;
  const cy = size / 2;

  let startAngle = -Math.PI / 2;

  const slices = statusDistribution.map(item => {
    const percentage = item.value / total;
    const endAngle = startAngle + percentage * Math.PI * 2;

    const x1 = cx + radius * Math.cos(startAngle);
    const y1 = cy + radius * Math.sin(startAngle);
    const x2 = cx + radius * Math.cos(endAngle);
    const y2 = cy + radius * Math.sin(endAngle);

    const largeArc = percentage > 0.5 ? 1 : 0;

    const pathD = `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`;

    startAngle = endAngle;

    return {
      ...item,
      percentage: (percentage * 100).toFixed(1),
      pathD
    };
  });

  return {
    size,
    radius,
    cx,
    cy,
    total,
    slices
  };
});

// ==================== 图表计算 - 月度趋势柱状图 ====================

const barChart = computed(() => {
  const width = 680;
  const height = 260;
  const padding = { top: 20, right: 20, bottom: 40, left: 50 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const maxValue = Math.max(...monthlyTrendData.map(d => Math.max(d.new, d.completed, d.delayed)));
  const yMax = Math.ceil(maxValue / 2) * 2 + 2;

  const barGroupWidth = chartWidth / monthlyTrendData.length;
  const barWidth = (barGroupWidth - 16) / 3;

  const bars = monthlyTrendData.map((d, i) => {
    const groupX = padding.left + i * barGroupWidth + 8;
    return {
      month: d.month,
      groupX,
      newBar: {
        x: groupX,
        y: padding.top + chartHeight - (d.new / yMax) * chartHeight,
        width: barWidth,
        height: (d.new / yMax) * chartHeight,
        value: d.new
      },
      completedBar: {
        x: groupX + barWidth + 2,
        y: padding.top + chartHeight - (d.completed / yMax) * chartHeight,
        width: barWidth,
        height: (d.completed / yMax) * chartHeight,
        value: d.completed
      },
      delayedBar: {
        x: groupX + (barWidth + 2) * 2,
        y: padding.top + chartHeight - (d.delayed / yMax) * chartHeight,
        width: barWidth,
        height: (d.delayed / yMax) * chartHeight,
        value: d.delayed
      }
    };
  });

  // Y轴刻度
  const yTicks = [];
  const tickCount = 5;
  for (let i = 0; i <= tickCount; i++) {
    const value = (yMax / tickCount) * i;
    const y = padding.top + chartHeight - (value / yMax) * chartHeight;
    yTicks.push({ value: Math.round(value), y });
  }

  return {
    width,
    height,
    padding,
    chartWidth,
    chartHeight,
    bars,
    yTicks,
    barWidth
  };
});

// ==================== 图表计算 - 利润分析折线图 ====================

const profitLineChart = computed(() => {
  const width = 680;
  const height = 260;
  const padding = { top: 20, right: 20, bottom: 40, left: 50 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const maxValue = Math.max(...profitData.map(d => Math.max(d.profit, d.cost, d.revenue)));
  const yMax = Math.ceil(maxValue / 20) * 20 + 20;

  const points = profitData.map((d, i) => {
    const x = padding.left + (i / (profitData.length - 1)) * chartWidth;
    return {
      month: d.month,
      x,
      profit: {
        y: padding.top + chartHeight - (d.profit / yMax) * chartHeight,
        value: d.profit
      },
      cost: {
        y: padding.top + chartHeight - (d.cost / yMax) * chartHeight,
        value: d.cost
      },
      revenue: {
        y: padding.top + chartHeight - (d.revenue / yMax) * chartHeight,
        value: d.revenue
      }
    };
  });

  const profitPathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.profit.y}`).join(' ');
  const costPathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.cost.y}`).join(' ');
  const revenuePathD = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.revenue.y}`).join(' ');

  // Y轴刻度
  const yTicks = [];
  const tickCount = 5;
  for (let i = 0; i <= tickCount; i++) {
    const value = (yMax / tickCount) * i;
    const y = padding.top + chartHeight - (value / yMax) * chartHeight;
    yTicks.push({ value: Math.round(value), y });
  }

  // X轴刻度
  const xTicks = points.filter((_, i) => i % 2 === 0 || i === points.length - 1);

  return {
    width,
    height,
    padding,
    chartWidth,
    chartHeight,
    points,
    profitPathD,
    costPathD,
    revenuePathD,
    yTicks,
    xTicks,
    yMax
  };
});

// ==================== 图表计算 - 成本构成环形图 ====================

const costDonutChart = computed(() => {
  const total = costComposition.reduce((sum, item) => sum + item.value, 0);
  const size = 180;
  const strokeWidth = 24;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  let currentOffset = 0;

  const segments = costComposition.map(item => {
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

// ==================== 表格列定义 ====================

const rankingColumns = [
  {
    title: '排名',
    key: 'rank',
    width: 70,
    align: 'center' as const,
    render: (row: any) => {
      if (row.rank <= 3) {
        const colors = ['#f5222d', '#faad14', '#1890ff'];
        return h(
          'div',
          {
            style: {
              width: '24px',
              height: '24px',
              borderRadius: '50%',
              background: colors[row.rank - 1],
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '12px',
              fontWeight: '600',
              margin: '0 auto'
            }
          },
          row.rank
        );
      }
      return row.rank;
    }
  },
  {
    title: '姓名',
    key: 'name',
    width: 100
  },
  {
    title: '角色',
    key: 'role',
    width: 120
  },
  {
    title: '部门',
    key: 'dept',
    width: 120
  },
  {
    title: '总任务数',
    key: 'totalTasks',
    width: 100,
    align: 'center' as const
  },
  {
    title: '已完成',
    key: 'completedTasks',
    width: 90,
    align: 'center' as const
  },
  {
    title: '工时',
    key: 'workHours',
    width: 90,
    align: 'center' as const,
    render: (row: any) => `${row.workHours}h`
  },
  {
    title: '完成率',
    key: 'completionRate',
    width: 120,
    render: (row: any) =>
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, [
        h(
          'div',
          {
            style: {
              flex: 1,
              height: '6px',
              background: '#f0f0f0',
              borderRadius: '3px',
              overflow: 'hidden',
              minWidth: '60px'
            }
          },
          [
            h('div', {
              style: {
                width: `${row.completionRate}%`,
                height: '100%',
                background: row.completionRate >= 90 ? '#52c41a' : row.completionRate >= 80 ? '#1890ff' : '#faad14',
                borderRadius: '3px'
              }
            })
          ]
        ),
        h('span', { style: { fontSize: '12px', color: '#6b7280', minWidth: '40px' } }, `${row.completionRate}%`)
      ])
  }
];

// ==================== 方法 ====================

function handleRefresh() {
  message.info('刷新成功');
}

function handleExport() {
  message.info('导出报表');
}
</script>

<template>
  <div class="statistics-tab">
    <!-- 顶部筛选栏 -->
    <div class="filter-bar">
      <div class="filter-left">
        <div class="page-title">
          <NIcon :component="BarChartOutline" size="20" style="color: #1890ff" aria-hidden="true" />
          <span>统计报表</span>
        </div>
        <div class="filter-select">
          <NIcon :component="FilterOutline" size="14" style="color: #6b7280" aria-hidden="true" />
          <NSelect
            v-model:value="selectedProject"
            :options="projectOptions"
            size="small"
            style="width: 220px"
            placeholder="选择项目"
          />
        </div>
      </div>
      <NSpace size="small">
        <NButton size="small" quaternary @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
          刷新
        </NButton>
        <NButton size="small" type="primary" @click="handleExport">
          <template #icon>
            <NIcon :component="BarChartOutline" aria-hidden="true" />
          </template>
          导出报表
        </NButton>
      </NSpace>
    </div>

    <!-- 核心指标卡片 -->
    <div class="metric-cards">
      <div v-for="card in metricCards" :key="card.key" class="metric-card">
        <div class="metric-card-icon" :style="{ background: card.color + '15', color: card.color }">
          <NIcon :component="card.icon" size="24" aria-hidden="true" />
        </div>
        <div class="metric-card-content">
          <div class="metric-card-label">{{ card.label }}</div>
          <div class="metric-card-value">
            <span class="metric-number" :style="{ color: card.color }">{{ card.value }}</span>
            <span class="metric-unit">{{ card.unit }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 第一行图表：状态分布 + 月度趋势 -->
    <NGrid :cols="2" :x-gap="12">
      <NGi>
        <NCard class="chart-card">
          <template #header>
            <div class="card-header">
              <div class="card-title-wrap">
                <NIcon :component="PieChartOutline" size="16" style="color: #1890ff" aria-hidden="true" />
                <span class="card-title">项目状态分布</span>
              </div>
            </div>
          </template>
          <div class="pie-chart-container">
            <div class="pie-chart">
              <svg :width="pieChart.size" :height="pieChart.size" :viewBox="`0 0 ${pieChart.size} ${pieChart.size}`">
                <path
                  v-for="slice in pieChart.slices"
                  :key="slice.name"
                  :d="slice.pathD"
                  :fill="slice.color"
                  stroke="#fff"
                  stroke-width="2"
                >
                  <title>{{ slice.name }}: {{ slice.value }}个 ({{ slice.percentage }}%)</title>
                </path>
              </svg>
            </div>
            <div class="pie-legend">
              <div v-for="item in statusDistribution" :key="item.name" class="legend-item">
                <span class="legend-dot" :style="{ background: item.color }"></span>
                <span class="legend-name">{{ item.name }}</span>
                <span class="legend-value">{{ item.value }}个</span>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="chart-card">
          <template #header>
            <div class="card-header">
              <div class="card-title-wrap">
                <NIcon :component="TrendingUpOutline" size="16" style="color: #1890ff" aria-hidden="true" />
                <span class="card-title">月度项目趋势</span>
              </div>
              <div class="bar-legend">
                <span class="legend-item-mini">
                  <span class="legend-bar" style="background: #1890ff"></span>
                  新增
                </span>
                <span class="legend-item-mini">
                  <span class="legend-bar" style="background: #52c41a"></span>
                  完成
                </span>
                <span class="legend-item-mini">
                  <span class="legend-bar" style="background: #f5222d"></span>
                  延期
                </span>
              </div>
            </div>
          </template>
          <div class="bar-chart-container">
            <svg
              :width="barChart.width"
              :height="barChart.height"
              :viewBox="`0 0 ${barChart.width} ${barChart.height}`"
            >
              <!-- 网格线 -->
              <g class="grid-lines">
                <line
                  v-for="tick in barChart.yTicks"
                  :key="tick.y"
                  :x1="barChart.padding.left"
                  :y1="tick.y"
                  :x2="barChart.width - barChart.padding.right"
                  :y2="tick.y"
                  stroke="#f0f0f0"
                  stroke-width="1"
                />
              </g>
              <!-- Y轴刻度 -->
              <g class="y-ticks">
                <text
                  v-for="tick in barChart.yTicks"
                  :key="'y-' + tick.y"
                  :x="barChart.padding.left - 8"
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
                  v-for="bar in barChart.bars"
                  :key="'x-' + bar.month"
                  :x="bar.groupX + barChart.barWidth + 1"
                  :y="barChart.height - barChart.padding.bottom + 16"
                  text-anchor="middle"
                  class="tick-label"
                >
                  {{ bar.month }}
                </text>
              </g>
              <!-- 柱状图 -->
              <g v-for="bar in barChart.bars" :key="bar.month">
                <rect
                  :x="bar.newBar.x"
                  :y="bar.newBar.y"
                  :width="bar.newBar.width"
                  :height="bar.newBar.height"
                  fill="#1890ff"
                  rx="2"
                >
                  <title>新增: {{ bar.newBar.value }}个</title>
                </rect>
                <rect
                  :x="bar.completedBar.x"
                  :y="bar.completedBar.y"
                  :width="bar.completedBar.width"
                  :height="bar.completedBar.height"
                  fill="#52c41a"
                  rx="2"
                >
                  <title>完成: {{ bar.completedBar.value }}个</title>
                </rect>
                <rect
                  :x="bar.delayedBar.x"
                  :y="bar.delayedBar.y"
                  :width="bar.delayedBar.width"
                  :height="bar.delayedBar.height"
                  fill="#f5222d"
                  rx="2"
                >
                  <title>延期: {{ bar.delayedBar.value }}个</title>
                </rect>
              </g>
            </svg>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 成员工作量排行 -->
    <NCard class="ranking-card" content-style="padding: 0;">
      <template #header>
        <div class="card-header">
          <div class="card-title-wrap">
            <NIcon :component="TrophyOutline" size="16" style="color: #faad14" aria-hidden="true" />
            <span class="card-title">成员工作量排行</span>
          </div>
          <NTag size="small" type="info">共 {{ memberWorkloadRanking.length }} 人</NTag>
        </div>
      </template>
      <NDataTable
        :columns="rankingColumns"
        :data="memberWorkloadRanking"
        :bordered="false"
        :single-line="false"
        size="small"
        :pagination="false"
      />
    </NCard>

    <!-- 第二行图表：利润分析 + 成本构成 -->
    <NGrid :cols="2" :x-gap="12">
      <NGi>
        <NCard class="chart-card">
          <template #header>
            <div class="card-header">
              <div class="card-title-wrap">
                <NIcon :component="CashOutline" size="16" style="color: #52c41a" aria-hidden="true" />
                <span class="card-title">项目利润分析</span>
              </div>
              <div class="line-legend">
                <span class="legend-item-line">
                  <span class="legend-line" style="background: #52c41a"></span>
                  利润
                </span>
                <span class="legend-item-line">
                  <span class="legend-line" style="background: #faad14"></span>
                  成本
                </span>
                <span class="legend-item-line">
                  <span class="legend-line" style="background: #1890ff"></span>
                  营收
                </span>
              </div>
            </div>
          </template>
          <div class="line-chart-container">
            <svg
              :width="profitLineChart.width"
              :height="profitLineChart.height"
              :viewBox="`0 0 ${profitLineChart.width} ${profitLineChart.height}`"
            >
              <!-- 网格线 -->
              <g class="grid-lines">
                <line
                  v-for="tick in profitLineChart.yTicks"
                  :key="tick.y"
                  :x1="profitLineChart.padding.left"
                  :y1="tick.y"
                  :x2="profitLineChart.width - profitLineChart.padding.right"
                  :y2="tick.y"
                  stroke="#f0f0f0"
                  stroke-width="1"
                />
              </g>
              <!-- Y轴刻度 -->
              <g class="y-ticks">
                <text
                  v-for="tick in profitLineChart.yTicks"
                  :key="'y-' + tick.y"
                  :x="profitLineChart.padding.left - 8"
                  :y="tick.y + 4"
                  text-anchor="end"
                  class="tick-label"
                >
                  {{ tick.value }}万
                </text>
              </g>
              <!-- X轴刻度 -->
              <g class="x-ticks">
                <text
                  v-for="tick in profitLineChart.xTicks"
                  :key="'x-' + tick.month"
                  :x="tick.x"
                  :y="profitLineChart.height - profitLineChart.padding.bottom + 16"
                  text-anchor="middle"
                  class="tick-label"
                >
                  {{ tick.month }}
                </text>
              </g>
              <!-- 营收折线 -->
              <path
                :d="profitLineChart.revenuePathD"
                fill="none"
                stroke="#1890ff"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <!-- 成本折线 -->
              <path
                :d="profitLineChart.costPathD"
                fill="none"
                stroke="#faad14"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <!-- 利润折线 -->
              <path
                :d="profitLineChart.profitPathD"
                fill="none"
                stroke="#52c41a"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <!-- 数据点 -->
              <circle
                v-for="(point, idx) in profitLineChart.points"
                :key="'profit-' + idx"
                :cx="point.x"
                :cy="point.profit.y"
                r="3"
                fill="#fff"
                stroke="#52c41a"
                stroke-width="2"
              >
                <title>利润: {{ point.profit.value }}万</title>
              </circle>
              <circle
                v-for="(point, idx) in profitLineChart.points"
                :key="'cost-' + idx"
                :cx="point.x"
                :cy="point.cost.y"
                r="3"
                fill="#fff"
                stroke="#faad14"
                stroke-width="2"
              >
                <title>成本: {{ point.cost.value }}万</title>
              </circle>
              <circle
                v-for="(point, idx) in profitLineChart.points"
                :key="'revenue-' + idx"
                :cx="point.x"
                :cy="point.revenue.y"
                r="3"
                fill="#fff"
                stroke="#1890ff"
                stroke-width="2"
              >
                <title>营收: {{ point.revenue.value }}万</title>
              </circle>
            </svg>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="chart-card">
          <template #header>
            <div class="card-header">
              <div class="card-title-wrap">
                <NIcon :component="WalletOutline" size="16" style="color: #722ed1" aria-hidden="true" />
                <span class="card-title">成本构成分析</span>
              </div>
            </div>
          </template>
          <div class="donut-chart-container">
            <div class="donut-chart">
              <svg
                :width="costDonutChart.size"
                :height="costDonutChart.size"
                :viewBox="`0 0 ${costDonutChart.size} ${costDonutChart.size}`"
              >
                <circle
                  :cx="costDonutChart.size / 2"
                  :cy="costDonutChart.size / 2"
                  :r="costDonutChart.radius"
                  fill="none"
                  stroke="#f0f0f0"
                  :stroke-width="costDonutChart.strokeWidth"
                />
                <circle
                  v-for="segment in costDonutChart.segments"
                  :key="segment.name"
                  :cx="costDonutChart.size / 2"
                  :cy="costDonutChart.size / 2"
                  :r="costDonutChart.radius"
                  fill="none"
                  :stroke="segment.color"
                  :stroke-width="costDonutChart.strokeWidth"
                  :stroke-dasharray="segment.strokeDasharray"
                  :stroke-dashoffset="segment.strokeDashoffset"
                  stroke-linecap="butt"
                  transform="rotate(-90)"
                  :style="{ transformOrigin: `${costDonutChart.size / 2}px ${costDonutChart.size / 2}px` }"
                >
                  <title>{{ segment.name }}: {{ segment.percentage }}%</title>
                </circle>
                <text
                  :x="costDonutChart.size / 2"
                  :y="costDonutChart.size / 2 - 8"
                  text-anchor="middle"
                  class="donut-center-label"
                >
                  总成本
                </text>
                <text
                  :x="costDonutChart.size / 2"
                  :y="costDonutChart.size / 2 + 18"
                  text-anchor="middle"
                  class="donut-center-value"
                >
                  {{ costDonutChart.total }}%
                </text>
              </svg>
            </div>
            <div class="donut-legend">
              <div v-for="item in costComposition" :key="item.name" class="legend-item">
                <span class="legend-dot" :style="{ background: item.color }"></span>
                <span class="legend-name">{{ item.name }}</span>
                <span class="legend-value">{{ item.percentage || item.value + '%' }}</span>
              </div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.statistics-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 筛选栏 */
.filter-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  border: 1px solid var(--line-color);
}

.filter-left {
  display: flex;
  align-items: center;
  gap: 20px;
}

.page-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}

.filter-select {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 核心指标卡片 */
.metric-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
}

.metric-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 20px 18px;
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

.metric-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  transform: translateY(-1px);
}

.metric-card-icon {
  width: 52px;
  height: 52px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.metric-card-content {
  flex: 1;
  min-width: 0;
}

.metric-card-label {
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 6px;
}

.metric-card-value {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.metric-number {
  font-size: 28px;
  font-weight: 700;
  line-height: 1.2;
}

.metric-unit {
  font-size: 13px;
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

/* 饼图 */
.pie-chart-container {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 8px 0;
}

.pie-chart {
  flex-shrink: 0;
}

.pie-legend {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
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

/* 柱状图图例 */
.bar-legend {
  display: flex;
  gap: 14px;
}

.legend-item-mini {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-2);
}

.legend-bar {
  width: 12px;
  height: 12px;
  border-radius: 2px;
}

/* 折线图图例 */
.line-legend {
  display: flex;
  gap: 14px;
}

.legend-item-line {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-2);
}

.legend-line {
  width: 18px;
  height: 3px;
  border-radius: 2px;
}

/* 柱状图容器 */
.bar-chart-container,
.line-chart-container {
  width: 100%;
  overflow-x: auto;
}

.tick-label {
  font-size: 11px;
  fill: var(--text-3);
}

/* 排行卡片 */
.ranking-card {
  border-radius: 8px;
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
  font-size: 22px;
  font-weight: 600;
  fill: var(--text-1);
}

.donut-legend {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
