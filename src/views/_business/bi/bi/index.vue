<script setup lang="ts">
/**
 * BI报表首页
 * 商业智能数据展示与导出
 *
 * 功能说明：
 * 1. 数据概览卡片（项目总数、任务完成率、人员效率等）
 * 2. 项目进度图表（柱状图、饼图、趋势图）
 * 3. 任务分布图表（按状态、优先级、人员）
 * 4. 导出功能（Excel、PDF、CSV）
 * 5. 时间范围选择与数据筛选
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NDatePicker, NGi, NGrid, NIcon, NSelect, NSpin, useMessage } from 'naive-ui';
import dayjs from 'dayjs';
import { AnalyticsOutline, DownloadOutline, RefreshOutline } from '@vicons/ionicons5';
import {
  fetchBIDashboardData,
  fetchProjectCategoryStats,
  fetchProjectProgressStats,
  fetchProjectStatusStats,
  fetchProjectTrendData,
  fetchTaskMemberStats,
  fetchTaskPriorityStats,
  fetchTaskStatusStats,
  fetchTaskTrendData
} from '@/service/api/modules/bi';
import type {
  DateRangePreset,
  FilterOptions,
  OverviewData,
  ProjectCategoryStats,
  ProjectProgressStats,
  ProjectStatusStats,
  ProjectTrendData,
  StatisticsQuery,
  TaskDistributionStats,
  TaskMemberStats,
  TaskPriorityStats,
  TaskStatusStats,
  TaskTrendData
} from '@/types/api/bi';
import DataOverview from './components/DataOverview.vue';
import ProjectChart from './components/ProjectChart.vue';
import TaskChart from './components/TaskChart.vue';
import ExportPanel from './components/ExportPanel.vue';

const message = useMessage();

// ==================== 状态定义 ====================

const loading = ref(false);
const exporting = ref(false);
const showExportPanel = ref(false);

// 筛选条件
const datePreset = ref<DateRangePreset>('month');
const dateRange = ref<[number, number] | null>(null);
const projectFilter = ref<string[]>([]);
const userFilter = ref<number[]>([]);

// ==================== 数据定义 ====================

// 数据概览
const overviewData = ref<OverviewData>({
  totalProjects: 0,
  activeProjects: 0,
  completedProjects: 0,
  overdueProjects: 0,
  totalTasks: 0,
  completedTasks: 0,
  pendingTasks: 0,
  overdueTasks: 0,
  completionRate: 0,
  teamEfficiency: 0,
  avgTaskDuration: 0,
  onTimeRate: 0
});

// 项目统计
const projectStatusData = ref<ProjectStatusStats[]>([]);
const projectTrendData = ref<ProjectTrendData[]>([]);
const projectCategoryData = ref<ProjectCategoryStats[]>([]);
const projectProgressData = ref<ProjectProgressStats[]>([]);

// 任务统计
const taskStatusData = ref<TaskStatusStats[]>([]);
const taskPriorityData = ref<TaskPriorityStats[]>([]);
const taskTrendData = ref<TaskTrendData[]>([]);
const taskMemberData = ref<TaskMemberStats[]>([]);
const taskDistributionData = ref<TaskDistributionStats[]>([]);

// ==================== 计算属性 ====================

// 当前时间范围
const currentDateRange = computed<[number, number] | null>(() => {
  if (datePreset.value === 'custom' && dateRange.value) {
    return dateRange.value;
  }

  const now = dayjs();
  switch (datePreset.value) {
    case 'today':
      return [now.startOf('day').valueOf(), now.endOf('day').valueOf()];
    case 'week':
      return [now.startOf('week').valueOf(), now.endOf('week').valueOf()];
    case 'month':
      return [now.startOf('month').valueOf(), now.endOf('month').valueOf()];
    case 'quarter':
      return [now.startOf('quarter').valueOf(), now.endOf('quarter').valueOf()];
    case 'year':
      return [now.startOf('year').valueOf(), now.endOf('year').valueOf()];
    default:
      return null;
  }
});

// 筛选选项
const filterOptions = computed<FilterOptions>(() => ({
  dateRange: currentDateRange.value
    ? [dayjs(currentDateRange.value[0]).format('YYYY-MM-DD'), dayjs(currentDateRange.value[1]).format('YYYY-MM-DD')]
    : undefined,
  datePreset: datePreset.value,
  projectIds: projectFilter.value.length ? projectFilter.value : undefined,
  userIds: userFilter.value.length ? userFilter.value : undefined
}));

// ==================== API 调用 ====================

// 加载全部数据
async function loadAllData() {
  loading.value = true;

  try {
    const queryParams: StatisticsQuery = {
      startDate: filterOptions.value.dateRange?.[0],
      endDate: filterOptions.value.dateRange?.[1],
      projectIds: projectFilter.value.length ? projectFilter.value : undefined,
      userIds: userFilter.value.length ? userFilter.value : undefined
    };

    const overviewRes = await fetchBIDashboardData(queryParams).catch(() => null);

    if (!overviewRes?.data) {
      await loadMockData();
      message.warning('BI接口未配置，已切换为演示数据');
      return;
    }

    overviewData.value = overviewRes.data.overview || overviewRes.data;

    const [
      projectStatusRes,
      projectTrendRes,
      projectCategoryRes,
      projectProgressRes,
      taskStatusRes,
      taskPriorityRes,
      taskTrendRes,
      taskMemberRes
    ] = await Promise.allSettled([
      fetchProjectStatusStats({ startDate: queryParams.startDate, endDate: queryParams.endDate }).catch(() => null),
      fetchProjectTrendData({ startDate: queryParams.startDate, endDate: queryParams.endDate }).catch(() => null),
      fetchProjectCategoryStats({ startDate: queryParams.startDate, endDate: queryParams.endDate }).catch(() => null),
      fetchProjectProgressStats({ startDate: queryParams.startDate, endDate: queryParams.endDate }).catch(() => null),
      fetchTaskStatusStats({ startDate: queryParams.startDate, endDate: queryParams.endDate }).catch(() => null),
      fetchTaskPriorityStats({ startDate: queryParams.startDate, endDate: queryParams.endDate }).catch(() => null),
      fetchTaskTrendData({ startDate: queryParams.startDate, endDate: queryParams.endDate }).catch(() => null),
      fetchTaskMemberStats({ ...queryParams, startDate: queryParams.startDate, endDate: queryParams.endDate }).catch(
        () => null
      )
    ]);

    projectStatusData.value = projectStatusRes.status === 'fulfilled' ? projectStatusRes.value?.data || [] : [];
    projectTrendData.value = projectTrendRes.status === 'fulfilled' ? projectTrendRes.value?.data || [] : [];
    projectCategoryData.value = projectCategoryRes.status === 'fulfilled' ? projectCategoryRes.value?.data || [] : [];
    projectProgressData.value = projectProgressRes.status === 'fulfilled' ? projectProgressRes.value?.data || [] : [];
    taskStatusData.value = taskStatusRes.status === 'fulfilled' ? taskStatusRes.value?.data || [] : [];
    taskPriorityData.value = taskPriorityRes.status === 'fulfilled' ? taskPriorityRes.value?.data || [] : [];
    taskTrendData.value = taskTrendRes.status === 'fulfilled' ? taskTrendRes.value?.data || [] : [];
    taskMemberData.value = taskMemberRes.status === 'fulfilled' ? taskMemberRes.value?.data || [] : [];
    taskDistributionData.value = buildTaskDistributionData();

    message.success('数据加载成功');
  } catch (error) {
    console.error('加载数据失败:', error);
    await loadMockData();
    message.warning('使用演示数据');
  } finally {
    loading.value = false;
  }
}

// 加载模拟数据（用于演示）
async function loadMockData() {
  // 模拟延迟
  await new Promise(resolve => setTimeout(resolve, 500));

  // 数据概览
  overviewData.value = {
    totalProjects: 128,
    activeProjects: 45,
    completedProjects: 72,
    overdueProjects: 11,
    totalTasks: 1256,
    completedTasks: 892,
    pendingTasks: 312,
    overdueTasks: 52,
    completionRate: 71,
    teamEfficiency: 85,
    avgTaskDuration: 3.5,
    onTimeRate: 92
  };

  // 项目状态分布
  projectStatusData.value = [
    { status: 'planning', statusName: '规划中', count: 18, percentage: 14, color: '#5470c6' },
    { status: 'in_progress', statusName: '进行中', count: 45, percentage: 35, color: '#91cc75' },
    { status: 'completed', statusName: '已完成', count: 72, percentage: 56, color: '#52c41a' },
    { status: 'suspended', statusName: '已暂停', count: 5, percentage: 4, color: '#faad14' },
    { status: 'cancelled', statusName: '已取消', count: 3, percentage: 2, color: '#8c8c8c' }
  ];

  // 项目趋势（最近7天）
  const today = dayjs();
  projectTrendData.value = Array.from({ length: 7 }, (_, i) => {
    const date = today.subtract(6 - i, 'day').format('MM-DD');
    return {
      date,
      total: 100 + Math.floor(Math.random() * 30),
      completed: 10 + Math.floor(Math.random() * 15),
      active: 40 + Math.floor(Math.random() * 10),
      delayed: 3 + Math.floor(Math.random() * 5)
    };
  });

  // 项目分类
  projectCategoryData.value = [
    { category: 'dev', categoryName: '研发项目', count: 45, percentage: 35, avgProgress: 68 },
    { category: 'product', categoryName: '产品项目', count: 32, percentage: 25, avgProgress: 72 },
    { category: 'operation', categoryName: '运营项目', count: 28, percentage: 22, avgProgress: 65 },
    { category: 'marketing', categoryName: '市场项目', count: 15, percentage: 12, avgProgress: 78 },
    { category: 'other', categoryName: '其他项目', count: 8, percentage: 6, avgProgress: 55 }
  ];

  // 项目进度分布
  projectProgressData.value = [
    { range: '0-25%', rangeName: '0-25%', count: 22, percentage: 17 },
    { range: '26-50%', rangeName: '26-50%', count: 35, percentage: 27 },
    { range: '51-75%', rangeName: '51-75%', count: 42, percentage: 33 },
    { range: '76-100%', rangeName: '76-100%', count: 29, percentage: 23 }
  ];

  // 任务状态分布
  taskStatusData.value = [
    { status: 'pending', statusName: '待开始', count: 156, percentage: 12, color: '#faad14' },
    { status: 'in_progress', statusName: '进行中', count: 312, percentage: 25, color: '#1890ff' },
    { status: 'completed', statusName: '已完成', count: 892, percentage: 71, color: '#52c41a' },
    { status: 'cancelled', statusName: '已取消', count: 42, percentage: 3, color: '#8c8c8c' },
    { status: 'overdue', statusName: '已超时', count: 52, percentage: 4, color: '#ff4d4f' }
  ];

  // 任务优先级分布
  taskPriorityData.value = [
    { priority: 'urgent', priorityName: '紧急', count: 86, percentage: 7, color: '#ff4d4f' },
    { priority: 'high', priorityName: '高', count: 245, percentage: 19, color: '#fa8c16' },
    { priority: 'medium', priorityName: '中', count: 568, percentage: 45, color: '#faad14' },
    { priority: 'low', priorityName: '低', count: 357, percentage: 29, color: '#52c41a' }
  ];

  // 任务趋势（最近7天）
  taskTrendData.value = Array.from({ length: 7 }, (_, i) => {
    const date = today.subtract(6 - i, 'day').format('MM-DD');
    return {
      date,
      total: 150 + Math.floor(Math.random() * 50),
      completed: 80 + Math.floor(Math.random() * 40),
      created: 30 + Math.floor(Math.random() * 20),
      overdue: 5 + Math.floor(Math.random() * 8)
    };
  });

  // 人员排名
  taskMemberData.value = [
    { userId: 1, userName: '张伟', totalTasks: 45, completedTasks: 42, overdueTasks: 1, completionRate: 93 },
    { userId: 2, userName: '李娜', totalTasks: 38, completedTasks: 35, overdueTasks: 0, completionRate: 92 },
    { userId: 3, userName: '王强', totalTasks: 42, completedTasks: 38, overdueTasks: 2, completionRate: 90 },
    { userId: 4, userName: '刘芳', totalTasks: 36, completedTasks: 32, overdueTasks: 1, completionRate: 89 },
    { userId: 5, userName: '陈明', totalTasks: 33, completedTasks: 29, overdueTasks: 1, completionRate: 88 },
    { userId: 6, userName: '杨静', totalTasks: 30, completedTasks: 26, overdueTasks: 2, completionRate: 87 },
    { userId: 7, userName: '赵磊', totalTasks: 28, completedTasks: 24, overdueTasks: 0, completionRate: 86 },
    { userId: 8, userName: '周敏', totalTasks: 25, completedTasks: 21, overdueTasks: 1, completionRate: 84 }
  ];

  taskDistributionData.value = buildTaskDistributionData();
}

function buildTaskDistributionData(): TaskDistributionStats[] {
  return [
    { projectName: 'FlowEngine核心升级', totalTasks: 186, completedTasks: 132, overdueTasks: 9 },
    { projectName: 'OA门户重构', totalTasks: 154, completedTasks: 101, overdueTasks: 6 },
    { projectName: 'BI看板建设', totalTasks: 98, completedTasks: 72, overdueTasks: 4 },
    { projectName: '移动端适配', totalTasks: 76, completedTasks: 48, overdueTasks: 7 },
    { projectName: '通知中心优化', totalTasks: 63, completedTasks: 39, overdueTasks: 3 }
  ];
}

// ==================== 事件处理 ====================

// 刷新数据
function handleRefresh() {
  loadAllData();
}

// 打开导出面板
function handleOpenExport() {
  showExportPanel.value = true;
}

// 导出完成回调
function handleExportComplete() {
  exporting.value = false;
  message.success('导出任务已提交');
}

// 导出选项
const exportOptions = computed(() => ({
  format: 'excel' as const,
  dataType: 'all' as const,
  columns: [],
  includeCharts: true,
  dateRange: filterOptions.value.dateRange,
  fileName: `BI报表_${dayjs().format('YYYYMMDD')}`
}));

// ==================== 生命周期 ====================

onMounted(() => {
  loadAllData();
});
</script>

<template>
  <div class="bi-index">
    <!-- 页面头部 -->
    <div class="page-header">
      <div class="header-left">
        <NIcon :component="AnalyticsOutline" :size="32" class="header-icon" aria-hidden="true" />
        <div class="header-title">
          <h1>商业智能</h1>
          <p>数据驱动决策，全面掌握项目状态</p>
        </div>
      </div>
      <div class="header-actions">
        <!-- 时间范围选择 -->
        <NSelect
          v-model:value="datePreset"
          :options="[
            { label: '今天', value: 'today' },
            { label: '本周', value: 'week' },
            { label: '本月', value: 'month' },
            { label: '本季度', value: 'quarter' },
            { label: '本年', value: 'year' }
          ]"
          placeholder="选择时间范围"
          style="width: 120px"
          clearable
        />

        <!-- 自定义日期范围 -->
        <NDatePicker
          v-if="datePreset === 'custom'"
          v-model:value="dateRange"
          type="daterange"
          clearable
          style="width: 240px"
        />

        <NButton :loading="loading" @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
          刷新
        </NButton>

        <NButton type="primary" :loading="exporting" @click="handleOpenExport">
          <template #icon>
            <NIcon :component="DownloadOutline" aria-hidden="true" />
          </template>
          导出报表
        </NButton>
      </div>
    </div>

    <!-- 主内容区域 -->
    <NSpin :show="loading" description="加载中...">
      <div class="content-area">
        <!-- 数据概览 -->
        <DataOverview :data="overviewData" :loading="loading" />

        <!-- 图表区域 -->
        <NGrid :cols="2" :x-gap="16" :y-gap="16" class="chart-section">
          <NGi>
            <ProjectChart
              :status-data="projectStatusData"
              :trend-data="projectTrendData"
              :category-data="projectCategoryData"
              :progress-data="projectProgressData"
              :loading="loading"
            />
          </NGi>
          <NGi>
            <TaskChart
              :status-data="taskStatusData"
              :priority-data="taskPriorityData"
              :trend-data="taskTrendData"
              :member-data="taskMemberData"
              :distribution-data="taskDistributionData"
              :loading="loading"
            />
          </NGi>
        </NGrid>
      </div>
    </NSpin>

    <!-- 导出面板 -->
    <ExportPanel
      v-model:visible="showExportPanel"
      :filter-options="filterOptions"
      :overview-data="overviewData"
      @export="handleExportComplete"
    />
  </div>
</template>

<style scoped>
.bi-index {
  padding: 16px;
  min-height: 100%;
  display: flex;
  flex-direction: column;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  padding: 20px 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
  color: #fff;
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
}

.header-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.header-icon {
  background: rgba(255, 255, 255, 0.2);
  padding: 12px;
  border-radius: 12px;
}

.header-title h1 {
  margin: 0 0 4px 0;
  font-size: 22px;
  font-weight: 600;
}

.header-title p {
  margin: 0;
  font-size: 14px;
  opacity: 0.9;
}

.header-actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

.content-area {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.chart-section {
  margin-top: 0;
}

:deep(.n-button) {
  font-weight: 500;
}

:deep(.n-spin-container) {
  min-height: calc(100vh - 200px);
}
</style>
