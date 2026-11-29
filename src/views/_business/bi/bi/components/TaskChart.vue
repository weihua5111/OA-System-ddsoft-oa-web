<script setup lang="ts">
/**
 * 任务图表组件
 * 展示任务相关的统计图表
 * 包含：状态分布饼图、优先级柱状图、趋势折线图、人员排名
 */
import { h, onMounted, onUnmounted, ref, watch } from 'vue';
import { NAvatar, NCard, NDataTable, NEmpty, NGi, NGrid, NSpin, NTabPane, NTabs } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import * as echarts from '@/utils/echarts';
import type {
  TaskDistributionStats,
  TaskMemberStats,
  TaskPriorityStats,
  TaskStatusStats,
  TaskTrendData
} from '@/types/api/bi';

interface Props {
  statusData: TaskStatusStats[];
  priorityData: TaskPriorityStats[];
  trendData: TaskTrendData[];
  memberData: TaskMemberStats[];
  distributionData: TaskDistributionStats[];
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  statusData: () => [],
  priorityData: () => [],
  trendData: () => [],
  memberData: () => [],
  distributionData: () => [],
  loading: false
});

// Chart DOM refs
const statusChartRef = ref<HTMLElement | null>(null);
const priorityChartRef = ref<HTMLElement | null>(null);
const trendChartRef = ref<HTMLElement | null>(null);

// Chart instances
let statusChart: echarts.ECharts | null = null;
let priorityChart: echarts.ECharts | null = null;
let trendChart: echarts.ECharts | null = null;

// Default colors
const statusColors: Record<string, string> = {
  pending: '#faad14',
  in_progress: '#1890ff',
  completed: '#52c41a',
  cancelled: '#8c8c8c',
  overdue: '#ff4d4f'
};

const priorityColors: Record<string, string> = {
  urgent: '#ff4d4f',
  high: '#fa8c16',
  medium: '#faad14',
  low: '#52c41a'
};

// Tab value
const activeTab = ref('status');

// 渲染成员单元格
function renderMemberCell(row: TaskMemberStats) {
  return h('div', { class: 'member-cell' }, [
    h('span', { class: 'avatar-wrapper' }, [
      h(NAvatar, {
        size: 32,
        src: row.avatar,
        round: true
      })
    ]),
    h('span', { class: 'member-name' }, row.userName)
  ]);
}

// Member table columns
const memberColumns: DataTableColumns<TaskMemberStats> = [
  {
    title: '排名',
    key: 'rank',
    width: 60,
    render: (_, index) => index + 1
  },
  {
    title: '成员',
    key: 'userName',
    render: renderMemberCell
  },
  {
    title: '总任务',
    key: 'totalTasks',
    width: 100,
    align: 'center'
  },
  {
    title: '已完成',
    key: 'completedTasks',
    width: 100,
    align: 'center',
    render: row => h('span', { style: { color: '#52c41a' } }, row.completedTasks)
  },
  {
    title: '超时',
    key: 'overdueTasks',
    width: 80,
    align: 'center',
    render: row => h('span', { style: { color: row.overdueTasks > 0 ? '#ff4d4f' : '#666' } }, row.overdueTasks)
  },
  {
    title: '完成率',
    key: 'completionRate',
    width: 120,
    align: 'center',
    render: row => {
      const color = row.completionRate >= 80 ? '#52c41a' : row.completionRate >= 60 ? '#faad14' : '#ff4d4f';
      return h('div', { class: 'rate-bar-wrapper' }, [
        h('div', { class: 'rate-bar-bg' }, [
          h('div', {
            class: 'rate-bar-fill',
            style: { width: `${row.completionRate}%`, background: color }
          })
        ]),
        h('span', { style: { color, marginLeft: 8 } }, `${row.completionRate}%`)
      ]);
    }
  }
];

// Initialize charts
function initCharts() {
  if (statusChartRef.value && !statusChart) {
    statusChart = echarts.init(statusChartRef.value);
  }
  if (priorityChartRef.value && !priorityChart) {
    priorityChart = echarts.init(priorityChartRef.value);
  }
  if (trendChartRef.value && !trendChart) {
    trendChart = echarts.init(trendChartRef.value);
  }
}

// Status pie chart option
function getStatusChartOption(): echarts.EChartsOption {
  const data = props.statusData.map(item => ({
    name: item.statusName,
    value: item.count,
    itemStyle: { color: item.color || statusColors[item.status] || '#8c8c8c' }
  }));

  return {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c} ({d}%)'
    },
    legend: {
      orient: 'vertical',
      right: '5%',
      top: 'center',
      textStyle: { color: '#666' }
    },
    series: [
      {
        type: 'pie',
        radius: ['45%', '70%'],
        center: ['35%', '50%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 6,
          borderColor: '#fff',
          borderWidth: 2
        },
        label: { show: false },
        emphasis: {
          label: { show: true, fontSize: 14, fontWeight: 'bold' }
        },
        data
      }
    ]
  };
}

// Priority bar chart option
function getPriorityChartOption(): echarts.EChartsOption {
  const priorities = props.priorityData.map(item => item.priorityName);
  const counts = props.priorityData.map(item => item.count);

  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' }
    },
    grid: {
      left: '3%',
      right: '4%',
      bottom: '3%',
      top: '10%',
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: priorities,
      axisLine: { lineStyle: { color: '#e8e8e8' } },
      axisLabel: { color: '#666' }
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      splitLine: { lineStyle: { color: '#f0f0f0' } },
      axisLabel: { color: '#666' }
    },
    series: [
      {
        type: 'bar',
        data: props.priorityData.map((item, index) => ({
          value: item.count,
          itemStyle: {
            color: item.color || priorityColors[item.priority] || '#8c8c8c',
            borderRadius: [4, 4, 0, 0]
          }
        })),
        barWidth: '50%',
        label: {
          show: true,
          position: 'top',
          color: '#666',
          formatter: '{c}'
        }
      }
    ]
  };
}

// Trend line chart option
function getTrendChartOption(): echarts.EChartsOption {
  const dates = props.trendData.map(item => item.date);
  const total = props.trendData.map(item => item.total);
  const completed = props.trendData.map(item => item.completed);
  const created = props.trendData.map(item => item.created);
  const overdue = props.trendData.map(item => item.overdue);

  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'cross' }
    },
    legend: {
      data: ['任务总数', '已完成', '新创建', '超时'],
      bottom: 0,
      textStyle: { color: '#666' }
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
      data: dates,
      axisLine: { lineStyle: { color: '#e8e8e8' } },
      axisLabel: { color: '#666' }
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      splitLine: { lineStyle: { color: '#f0f0f0' } },
      axisLabel: { color: '#666' }
    },
    series: [
      {
        name: '任务总数',
        type: 'line',
        smooth: true,
        data: total,
        lineStyle: { width: 3 },
        itemStyle: { color: '#1890ff' }
      },
      {
        name: '已完成',
        type: 'line',
        smooth: true,
        data: completed,
        lineStyle: { width: 3 },
        itemStyle: { color: '#52c41a' }
      },
      {
        name: '新创建',
        type: 'line',
        smooth: true,
        data: created,
        lineStyle: { width: 3 },
        itemStyle: { color: '#722ed1' }
      },
      {
        name: '超时',
        type: 'line',
        smooth: true,
        data: overdue,
        lineStyle: { width: 3 },
        itemStyle: { color: '#ff4d4f' }
      }
    ]
  };
}

// Update charts
function updateCharts() {
  if (statusChart) {
    statusChart.setOption(getStatusChartOption());
  }
  if (priorityChart) {
    priorityChart.setOption(getPriorityChartOption());
  }
  if (trendChart) {
    trendChart.setOption(getTrendChartOption());
  }
}

// Handle resize
function handleResize() {
  statusChart?.resize();
  priorityChart?.resize();
  trendChart?.resize();
}

onMounted(() => {
  initCharts();
  updateCharts();
  window.addEventListener('resize', handleResize);
});

onUnmounted(() => {
  statusChart?.dispose();
  priorityChart?.dispose();
  trendChart?.dispose();
  window.removeEventListener('resize', handleResize);
});

watch(
  () => [props.statusData, props.priorityData, props.trendData],
  () => {
    updateCharts();
  },
  { deep: true }
);
</script>

<template>
  <NCard title="任务统计" :bordered="false" style="border-radius: 12px">
    <template #header-extra>
      <NTabs v-model:value="activeTab" type="line" size="small">
        <NTabPane name="status" tab="状态分布" />
        <NTabPane name="priority" tab="优先级" />
        <NTabPane name="trend" tab="趋势分析" />
        <NTabPane name="member" tab="人员排名" />
      </NTabs>
    </template>

    <NSpin :show="loading">
      <!-- 状态分布 -->
      <div v-if="activeTab === 'status'" class="chart-wrapper">
        <NEmpty v-if="!statusData.length" description="暂无数据" />
        <div v-else ref="statusChartRef" class="chart-container" />
      </div>

      <!-- 优先级分布 -->
      <div v-else-if="activeTab === 'priority'" class="chart-wrapper">
        <NEmpty v-if="!priorityData.length" description="暂无数据" />
        <div v-else ref="priorityChartRef" class="chart-container" />
      </div>

      <!-- 趋势分析 -->
      <div v-else-if="activeTab === 'trend'" class="chart-wrapper">
        <NEmpty v-if="!trendData.length" description="暂无数据" />
        <div v-else ref="trendChartRef" class="chart-container trend" />
      </div>

      <!-- 人员排名 -->
      <div v-else-if="activeTab === 'member'" class="member-wrapper">
        <NEmpty v-if="!memberData.length" description="暂无数据" />
        <NDataTable
          v-else
          :columns="memberColumns"
          :data="memberData"
          :bordered="false"
          :single-line="false"
          size="small"
        />
      </div>
    </NSpin>
  </NCard>
</template>

<style scoped>
.chart-wrapper {
  min-height: 300px;
}

.chart-container {
  width: 100%;
  height: 300px;
}

.chart-container.trend {
  height: 320px;
}

.member-wrapper {
  min-height: 200px;
}

:deep(.n-card-header) {
  padding: 12px 16px;
}

:deep(.n-tabs-nav) {
  padding: 0;
}

:deep(.n-tab-pane) {
  padding: 16px 0;
}

:deep(.n-data-table) {
  border-radius: 8px;
  overflow: hidden;
}

:deep(.member-cell) {
  display: flex;
  align-items: center;
  gap: 10px;
}

:deep(.avatar-wrapper) {
  display: inline-flex;
}

:deep(.member-name) {
  font-weight: 500;
}

:deep(.rate-bar-wrapper) {
  display: flex;
  align-items: center;
  width: 100%;
}

:deep(.rate-bar-bg) {
  flex: 1;
  height: 8px;
  background: var(--fill-3);
  border-radius: 4px;
  overflow: hidden;
}

:deep(.rate-bar-fill) {
  height: 100%;
  border-radius: 4px;
  transition: width 0.3s ease;
}
</style>
