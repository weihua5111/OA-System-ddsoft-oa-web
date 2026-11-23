<script setup lang="ts">
/**
 * 项目甘特图页面
 * @author chenweihua
 * @description 展示项目任务的甘特图视图，支持日/周/月视图切换，任务进度显示
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDropdown,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NPopover,
  NProgress,
  NSpace,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import {
  AlertCircleOutline,
  CheckmarkCircleOutline,
  ChevronBackOutline,
  ChevronForwardOutline,
  TimerOutline
} from '@vicons/ionicons5';
import { fetchGanttTreeData } from '@/service/api/modules/project';
import { getLocale } from '@/utils/format';
import type { GanttNode } from '@/types/api/project';

defineOptions({
  name: 'ProjectGantt'
});

const router = useRouter();
const message = useMessage();

/** 当前视图模式 */
const viewMode = ref<'day' | 'week' | 'month'>('week');

/** 时间范围 */
const timeRange = ref({
  startDate: new Date(),
  endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
});

/** 甘特图任务数据 */
const tasks = ref<GanttNode[]>([]);

/** 加载状态 */
const loading = ref(false);

/** 选中的任务 */
const selectedTask = ref<GanttNode | null>(null);

/** 状态样式映射 */
const statusConfig = {
  '0': { label: '未开始', color: '#909399', bgColor: '#f4f4f5' },
  '1': { label: '进行中', color: '#0088fe', bgColor: '#e6f7ff' },
  '2': { label: '已逾期', color: '#f56c6c', bgColor: '#fef0f0' },
  '3': { label: '已完成', color: '#67c23a', bgColor: '#f0f9eb' }
};

/** 视图模式选项 */
const viewModeOptions = [
  { label: '日视图', value: 'day' },
  { label: '周视图', value: 'week' },
  { label: '月视图', value: 'month' }
];

/** 时间轴配置 */
const timeAxis = computed(() => {
  const axis: { date: Date; label: string; isWeekend: boolean }[] = [];
  const current = new Date(timeRange.value.startDate);
  const end = new Date(timeRange.value.endDate);

  while (current <= end) {
    axis.push({
      date: new Date(current),
      label:
        viewMode.value === 'day'
          ? `${current.getMonth() + 1}/${current.getDate()}`
          : viewMode.value === 'week'
            ? `W${getWeekNumber(current)}`
            : `${current.getFullYear()}-${current.getMonth() + 1}`,
      isWeekend: current.getDay() === 0 || current.getDay() === 6
    });
    if (viewMode.value === 'day') {
      current.setDate(current.getDate() + 1);
    } else if (viewMode.value === 'week') {
      current.setDate(current.getDate() + 7);
    } else {
      current.setMonth(current.getMonth() + 1);
    }
  }
  return axis;
});

/** 获取周数 */
function getWeekNumber(date: Date): number {
  const firstDay = new Date(date.getFullYear(), 0, 1);
  const pastDays = (date.getTime() - firstDay.getTime()) / 86400000;
  return Math.ceil((pastDays + firstDay.getDay() + 1) / 7);
}

/** 计算任务条位置 */
function calculateTaskBar(task: GanttNode) {
  if (!task.startDate || !task.endDate) {
    return { left: '0%', width: '0%' };
  }

  const start = new Date(task.startDate).getTime();
  const end = new Date(task.endDate).getTime();
  const totalDuration = timeRange.value.endDate.getTime() - timeRange.value.startDate.getTime();

  const left = ((start - timeRange.value.startDate.getTime()) / totalDuration) * 100;
  const width = ((end - start) / totalDuration) * 100;

  return {
    left: `${Math.max(0, left)}%`,
    width: `${Math.min(100 - left, width)}%`
  };
}

/** 切换视图模式 */
function switchViewMode(mode: 'day' | 'week' | 'month') {
  viewMode.value = mode;

  // 调整时间范围
  const now = new Date();
  if (mode === 'day') {
    timeRange.value.startDate = new Date(now);
    timeRange.value.endDate = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  } else if (mode === 'week') {
    timeRange.value.startDate = new Date(now);
    timeRange.value.endDate = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
  } else {
    timeRange.value.startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    timeRange.value.endDate = new Date(now.getFullYear(), now.getMonth() + 6, 0);
  }
}

/** 上一段时间范围 */
function prevRange() {
  const duration = timeRange.value.endDate.getTime() - timeRange.value.startDate.getTime();
  if (viewMode.value === 'day') {
    timeRange.value.startDate = new Date(timeRange.value.startDate.getTime() - 14 * 24 * 60 * 60 * 1000);
  } else if (viewMode.value === 'week') {
    timeRange.value.startDate = new Date(timeRange.value.startDate.getTime() - 60 * 24 * 60 * 60 * 1000);
  } else {
    timeRange.value.startDate = new Date(
      timeRange.value.startDate.getFullYear(),
      timeRange.value.startDate.getMonth() - 6,
      1
    );
  }
  timeRange.value.endDate = new Date(timeRange.value.startDate.getTime() + duration);
}

/** 下一段时间范围 */
function nextRange() {
  const duration = timeRange.value.endDate.getTime() - timeRange.value.startDate.getTime();
  if (viewMode.value === 'day') {
    timeRange.value.startDate = new Date(timeRange.value.startDate.getTime() + 14 * 24 * 60 * 60 * 1000);
  } else if (viewMode.value === 'week') {
    timeRange.value.startDate = new Date(timeRange.value.startDate.getTime() + 60 * 24 * 60 * 60 * 1000);
  } else {
    timeRange.value.startDate = new Date(
      timeRange.value.startDate.getFullYear(),
      timeRange.value.startDate.getMonth() + 6,
      1
    );
  }
  timeRange.value.endDate = new Date(timeRange.value.startDate.getTime() + duration);
}

/** 回到今天 */
function goToToday() {
  switchViewMode(viewMode.value);
}

/** 查看任务详情 */
function viewTaskDetail(task: GanttNode) {
  selectedTask.value = task;
  if (task.projectId) {
    router.push(`/project/detail/${task.projectId}`);
  }
}

/** 统计信息 */
const stats = computed(() => ({
  total: tasks.value.length,
  notStarted: tasks.value.filter(t => t.status === '0').length,
  inProgress: tasks.value.filter(t => t.status === '1').length,
  overdue: tasks.value.filter(t => t.status === '2').length,
  completed: tasks.value.filter(t => t.status === '3').length,
  avgProgress:
    tasks.value.length > 0
      ? Math.round(tasks.value.reduce((sum, t) => sum + (Number(t.progress) || 0), 0) / tasks.value.length)
      : 0
}));

/** 加载甘特图数据 */
async function loadGanttData() {
  loading.value = true;
  try {
    const res = await fetchGanttTreeData();
    if (res?.code === '0' || res?.code === 0) {
      tasks.value = res.data || [];
    }
  } catch {
    // 使用模拟数据
    tasks.value = generateMockTasks();
  } finally {
    loading.value = false;
  }
}

/** 生成模拟任务数据 */
function generateMockTasks(): GanttNode[] {
  const now = new Date();
  return [
    {
      id: '1',
      projectId: 'p1',
      name: '项目：OA系统升级',
      status: '1',
      progress: 65,
      startDate: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000).toISOString(),
      endDate: new Date(now.getTime() + 20 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: '2',
      projectId: 'p1',
      name: '需求分析',
      parentId: '1',
      status: '3',
      progress: 100,
      startDate: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000).toISOString(),
      endDate: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: '3',
      projectId: 'p1',
      name: '系统设计',
      parentId: '1',
      status: '1',
      progress: 80,
      startDate: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000).toISOString(),
      endDate: new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: '4',
      projectId: 'p1',
      name: '编码开发',
      parentId: '1',
      status: '1',
      progress: 40,
      startDate: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString(),
      endDate: new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: '5',
      projectId: 'p1',
      name: '测试评审',
      parentId: '1',
      status: '0',
      progress: 0,
      startDate: new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000).toISOString(),
      endDate: new Date(now.getTime() + 20 * 24 * 60 * 60 * 1000).toISOString()
    },
    {
      id: '6',
      projectId: 'p2',
      name: '项目：CRM系统',
      status: '2',
      progress: 30,
      startDate: new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000).toISOString(),
      endDate: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000).toISOString()
    }
  ];
}

onMounted(() => {
  switchViewMode('week');
  loadGanttData();
});
</script>

<template>
  <div class="project-gantt-page">
    <!-- 页面标题 -->
    <div class="page-header">
      <div class="header-left">
        <NIcon size="28" color="#67c23a" aria-hidden="true">
          <NIcon aria-hidden="true"><TimerOutline /></NIcon>
        </NIcon>
        <h2 class="page-title">甘特图视图</h2>
      </div>
      <div class="header-right">
        <NSpace>
          <NButton @click="prevRange">
            <template #icon>
              <NIcon aria-hidden="true">
                <NIcon aria-hidden="true"><ChevronBackOutline /></NIcon>
              </NIcon>
            </template>
          </NButton>
          <NButton @click="goToToday">今天</NButton>
          <NButton @click="nextRange">
            <template #icon>
              <NIcon aria-hidden="true">
                <NIcon aria-hidden="true"><ChevronForwardOutline /></NIcon>
              </NIcon>
            </template>
          </NButton>
          <NDropdown
            :options="viewModeOptions"
            @select="(key: string) => switchViewMode(key as 'day' | 'week' | 'month')"
          >
            <NButton>
              {{ viewModeOptions.find(o => o.value === viewMode)?.label }}
              <NIcon aria-hidden="true">
                <NIcon aria-hidden="true"><ChevronForwardOutline /></NIcon>
              </NIcon>
            </NButton>
          </NDropdown>
        </NSpace>
      </div>
    </div>

    <!-- 统计卡片 -->
    <NGrid :cols="5" :x-gap="16" class="stat-cards">
      <NGi>
        <NCard class="stat-card" hoverable>
          <div class="stat-content">
            <NIcon size="28" color="#333" aria-hidden="true">
              <NIcon aria-hidden="true"><TimerOutline /></NIcon>
            </NIcon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.total }}</div>
              <div class="stat-label">全部任务</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="stat-card" hoverable>
          <div class="stat-content">
            <NIcon size="28" color="#909399" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <circle cx="12" cy="12" r="10" />
              </svg>
            </NIcon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.notStarted }}</div>
              <div class="stat-label">未开始</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="stat-card" hoverable>
          <div class="stat-content">
            <NIcon size="28" color="#0088fe" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path
                  d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"
                />
              </svg>
            </NIcon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.inProgress }}</div>
              <div class="stat-label">进行中</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="stat-card" hoverable>
          <div class="stat-content">
            <NIcon size="28" color="#f56c6c" aria-hidden="true">
              <NIcon aria-hidden="true"><AlertCircleOutline /></NIcon>
            </NIcon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.overdue }}</div>
              <div class="stat-label">已逾期</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="stat-card" hoverable>
          <div class="stat-content">
            <NIcon size="28" color="#67c23a" aria-hidden="true">
              <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
            </NIcon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.completed }}</div>
              <div class="stat-label">已完成</div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 进度概览 -->
    <NCard v-if="tasks.length > 0" class="progress-overview">
      <div class="overview-content">
        <span class="overview-label">整体进度</span>
        <NProgress
          type="line"
          :percentage="stats.avgProgress"
          :height="20"
          :border-radius="10"
          :fill-border-radius="10"
          status="success"
        />
        <span class="overview-value">{{ stats.avgProgress }}%</span>
      </div>
    </NCard>

    <!-- 甘特图主体 -->
    <NCard class="gantt-main-card">
      <template #header>
        <div class="gantt-header">
          <span class="gantt-title">任务甘特图</span>
          <NTag type="info" size="small">{{ tasks.length }} 个任务</NTag>
        </div>
      </template>

      <NSpin :show="loading">
        <div v-if="tasks.length > 0" class="gantt-wrapper">
          <!-- 任务列表表头 -->
          <div class="gantt-table">
            <div class="table-header">
              <div class="header-cell task-name-col">任务名称</div>
              <div class="header-cell status-col">状态</div>
              <div class="header-cell progress-col">进度</div>
              <div class="header-cell date-col">开始日期</div>
              <div class="header-cell date-col">结束日期</div>
            </div>

            <!-- 任务列表 -->
            <div class="table-body">
              <div
                v-for="task in tasks"
                :key="task.id"
                class="table-row"
                :class="{ 'is-parent': !task.parentId, 'is-child': task.parentId }"
                role="button"
                tabindex="0"
                @click="viewTaskDetail(task)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="row-cell task-name-col">
                  <span class="task-indent" :style="{ paddingLeft: task.parentId ? '24px' : '0' }"></span>
                  <span class="task-name" :class="{ 'is-parent': !task.parentId }">
                    {{ task.name }}
                  </span>
                </div>
                <div class="row-cell status-col">
                  <NTag
                    :color="statusConfig[task.status || '0']?.bgColor"
                    :style="{ color: statusConfig[task.status || '0']?.color }"
                    size="small"
                  >
                    {{ statusConfig[task.status || '0']?.label }}
                  </NTag>
                </div>
                <div class="row-cell progress-col">
                  <NProgress
                    type="line"
                    :percentage="Number(task.progress) || 0"
                    :show-indicator="false"
                    :height="8"
                    :border-radius="4"
                    :fill-border-radius="4"
                    :color="statusConfig[task.status || '0']?.color"
                  />
                </div>
                <div class="row-cell date-col">
                  {{ task.startDate ? new Date(task.startDate).toLocaleDateString(getLocale()) : '-' }}
                </div>
                <div class="row-cell date-col">
                  {{ task.endDate ? new Date(task.endDate).toLocaleDateString(getLocale()) : '-' }}
                </div>
              </div>
            </div>
          </div>

          <!-- 时间轴甘特图 -->
          <div class="gantt-chart">
            <!-- 时间轴表头 -->
            <div class="chart-header">
              <div
                v-for="(item, index) in timeAxis"
                :key="index"
                class="header-cell"
                :class="{ 'is-weekend': item.isWeekend }"
                :style="{ width: viewMode === 'day' ? '40px' : viewMode === 'week' ? '80px' : '100px' }"
              >
                {{ item.label }}
              </div>
            </div>

            <!-- 任务甘特条 -->
            <div class="chart-body">
              <div v-for="task in tasks" :key="task.id" class="chart-row" :class="{ 'is-parent': !task.parentId }">
                <div class="row-bars">
                  <div
                    class="task-bar"
                    :style="{
                      ...calculateTaskBar(task),
                      background: statusConfig[task.status || '0']?.color,
                      height: !task.parentId ? '28px' : '22px'
                    }"
                  >
                    <span v-if="parseFloat(calculateTaskBar(task).width) > 10" class="bar-label">
                      {{ task.progress || 0 }}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <NEmpty v-else description="暂无任务数据" style="padding: 60px" />
      </NSpin>
    </NCard>

    <!-- 图例说明 -->
    <NCard class="legend-card">
      <div class="legend-content">
        <span class="legend-title">状态图例：</span>
        <div class="legend-items">
          <div v-for="(config, key) in statusConfig" :key="key" class="legend-item">
            <div class="legend-color" :style="{ background: config.color }"></div>
            <span class="legend-label">{{ config.label }}</span>
          </div>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.project-gantt-page {
  padding: 16px;
  min-height: calc(100vh - 120px);
  background: var(--surface-bg-color);
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding: 16px 20px;
  background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
  border-radius: 12px;
  border: 1px solid #bbf7d0;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.page-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: #166534;
}

.stat-cards {
  margin-bottom: 16px;
}

.stat-card {
  border-radius: 8px;
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stat-info {
  display: flex;
  flex-direction: column;
}

.stat-value {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-1);
  line-height: 1.2;
}

.stat-label {
  font-size: 12px;
  color: var(--text-2);
}

.progress-overview {
  margin-bottom: 16px;
  border-radius: 8px;
}

.overview-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.overview-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  white-space: nowrap;
}

.overview-value {
  font-size: 14px;
  font-weight: 600;
  color: #67c23a;
  min-width: 40px;
  text-align: right;
}

.gantt-main-card {
  border-radius: 12px;
  margin-bottom: 16px;
}

.gantt-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.gantt-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

.gantt-wrapper {
  overflow-x: auto;
}

.gantt-table {
  min-width: 600px;
}

.gantt-chart {
  min-width: 800px;
  overflow-x: auto;
}

.table-header,
.chart-header {
  display: flex;
  background: var(--surface-bg-color);
  border-bottom: 1px solid var(--line-color);
  position: sticky;
  top: 0;
  z-index: 1;
}

.header-cell {
  padding: 12px 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
  text-align: center;
  border-right: 1px solid var(--line-color);
}

.header-cell.is-weekend {
  background: var(--hover-bg-color);
}

.task-name-col {
  width: 250px;
  text-align: left;
  padding-left: 16px;
}

.status-col {
  width: 80px;
}

.progress-col {
  width: 120px;
}

.date-col {
  width: 100px;
}

.table-body,
.chart-body {
  min-height: 400px;
}

.table-row {
  display: flex;
  border-bottom: 1px solid var(--line-color);
  cursor: pointer;
  transition: background 0.2s;
}

.table-row:hover {
  background: var(--fill-2);
}

.table-row.is-parent {
  background: var(--hover-bg-color);
  font-weight: 600;
}

.row-cell {
  padding: 12px 8px;
  font-size: 13px;
  color: var(--text-1);
  display: flex;
  align-items: center;
  justify-content: center;
  border-right: 1px solid var(--line-color);
}

.row-cell.task-name-col {
  justify-content: flex-start;
}

.task-indent {
  width: 16px;
}

.task-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.task-name.is-parent {
  font-weight: 600;
  color: var(--text-1);
}

.chart-row {
  display: flex;
  min-height: 40px;
  border-bottom: 1px solid var(--line-color);
}

.chart-row.is-parent {
  background: var(--hover-bg-color);
  min-height: 44px;
}

.row-bars {
  flex: 1;
  position: relative;
  display: flex;
  align-items: center;
}

.task-bar {
  position: absolute;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.task-bar:hover {
  transform: scaleY(1.1);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}

.bar-label {
  white-space: nowrap;
  overflow: hidden;
}

.legend-card {
  border-radius: 12px;
}

.legend-content {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}

.legend-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.legend-items {
  display: flex;
  gap: 16px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
}

.legend-color {
  width: 16px;
  height: 16px;
  border-radius: 4px;
}

.legend-label {
  font-size: 13px;
  color: var(--text-2);
}

:deep(.n-card) {
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}
</style>
