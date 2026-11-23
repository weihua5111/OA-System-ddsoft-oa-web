<script setup lang="ts">
/**
 * 项目甘特图组件
 * FlowEngine Reborn 前端项目
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { NAvatar, NButton, NCard, NEmpty, NIcon, NProgress, NSelect, NSpace, NSpin, NTag, useMessage } from 'naive-ui';
import { ChevronBackOutline, ChevronForwardOutline, TimeOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import type { GanttConfig, GanttTask, Project } from '../types';
import { PROJECT_STATUS_MAP } from '../types';
import { fetchGanttTaskUpdateTime, fetchProjectGanttData } from '../api';

const props = defineProps<{
  projectId?: string;
}>();

const emit = defineEmits<{
  (e: 'open-detail', project: Project): void;
}>();

const message = useMessage();

/** 甘特图配置 */
const config = reactive<GanttConfig>({
  viewMode: 'week',
  showProgress: true,
  showDependencies: true
});

/** 视图模式选项 */
const viewModeOptions = [
  { label: '日视图', value: 'day' },
  { label: '周视图', value: 'week' },
  { label: '月视图', value: 'month' }
];

/** 数据 */
const loading = ref(false);
const ganttTasks = ref<GanttTask[]>([]);

/** 时间范围 */
const currentDate = ref(new Date());
const viewRange = reactive({
  start: new Date(),
  end: new Date()
});

/** 时间轴配置 */
const dayWidth = computed(() => {
  switch (config.viewMode) {
    case 'day':
      return 60;
    case 'week':
      return 30;
    case 'month':
      return 8;
    default:
      return 30;
  }
});

/** 生成时间轴 */
const timeAxis = computed(() => {
  const axis: { date: Date; label: string; isWeekend: boolean; isToday: boolean }[] = [];
  const start = new Date(viewRange.start);
  const end = new Date(viewRange.end);

  while (start <= end) {
    const day = start.getDay();
    axis.push({
      date: new Date(start),
      label: formatDateLabel(start),
      isWeekend: day === 0 || day === 6,
      isToday: isToday(start)
    });
    start.setDate(start.getDate() + 1);
  }

  return axis;
});

/** 计算任务位置 */
const taskStyles = computed(() => {
  return (task: GanttTask) => {
    const taskStart = new Date(task.startDate);
    const taskEnd = task.endDate ? new Date(task.endDate) : taskStart;

    const startOffset = getDateOffset(taskStart);
    const endOffset = getDateOffset(taskEnd);

    const left = Math.max(0, startOffset) * dayWidth.value;
    const width = Math.max(dayWidth.value, (endOffset - startOffset + 1) * dayWidth.value);

    return {
      left: `${left}px`,
      width: `${width}px`,
      backgroundColor: task.color || '#1890ff'
    };
  };
});

/** 任务行高度 */
const rowHeight = 50;

/** 加载甘特图数据 */
async function loadGanttData() {
  if (!props.projectId) {
    ganttTasks.value = [];
    return;
  }

  loading.value = true;
  try {
    const res = await fetchProjectGanttData(props.projectId, config);
    if (res.data?.data) {
      ganttTasks.value = res.data.data || [];
    } else {
      ganttTasks.value = [];
    }
  } catch (error) {
    message.error('加载甘特图数据失败');
    console.error('Load gantt data error:', error);
  } finally {
    loading.value = false;
  }
}

/** 格式化日期标签 */
function formatDateLabel(date: Date): string {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const weekDay = ['日', '一', '二', '三', '四', '五', '六'][date.getDay()];

  if (config.viewMode === 'day') {
    return `${month}/${day}`;
  } else if (config.viewMode === 'week') {
    return `${month}/${day}`;
  }
  return `${month}/${day}`;
}

/** 判断是否是今天 */
function isToday(date: Date): boolean {
  const today = new Date();
  return (
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear()
  );
}

/** 获取日期偏移量 */
function getDateOffset(date: Date): number {
  const start = new Date(viewRange.start);
  const diffTime = date.getTime() - start.getTime();
  return Math.floor(diffTime / (1000 * 60 * 60 * 24));
}

/** 更新视图范围 */
function updateViewRange() {
  const start = new Date(currentDate.value);
  const end = new Date(currentDate.value);

  switch (config.viewMode) {
    case 'day':
      start.setDate(start.getDate() - 3);
      end.setDate(end.getDate() + 10);
      break;
    case 'week':
      start.setDate(start.getDate() - start.getDay());
      end.setDate(start.getDate() + 20);
      break;
    case 'month':
      start.setDate(1);
      start.setMonth(start.getMonth() - 1);
      end.setMonth(end.getMonth() + 2);
      end.setDate(0);
      break;
  }

  viewRange.start = start;
  viewRange.end = end;
}

/** 上一步 */
function handlePrev() {
  const step = config.viewMode === 'day' ? 14 : config.viewMode === 'week' ? 21 : 30;
  currentDate.value = new Date(currentDate.value.getTime() - step * 24 * 60 * 60 * 1000);
}

/** 下一步 */
function handleNext() {
  const step = config.viewMode === 'day' ? 14 : config.viewMode === 'week' ? 21 : 30;
  currentDate.value = new Date(currentDate.value.getTime() + step * 24 * 60 * 60 * 1000);
}

/** 回到今天 */
function handleToday() {
  currentDate.value = new Date();
}

/** 获取状态标签 */
function getStatusTag(status: string) {
  const statusConfig = PROJECT_STATUS_MAP[status as keyof typeof PROJECT_STATUS_MAP];
  return statusConfig || { label: status, color: 'default' };
}

/** 任务点击 */
function handleTaskClick(task: GanttTask) {
  emit('open-detail', {
    id: task.id,
    name: task.title || task.name,
    status: task.status
  } as Project);
}

/** 监听配置变化 */
watch(
  [() => config.viewMode, () => props.projectId],
  () => {
    updateViewRange();
    loadGanttData();
  },
  { immediate: true }
);

/** 生命周期 */
onMounted(() => {
  updateViewRange();
  loadGanttData();
});
</script>

<template>
  <div class="project-gantt">
    <!-- 工具栏 -->
    <div class="gantt-toolbar">
      <NSpace>
        <NSelect v-model:value="config.viewMode" :options="viewModeOptions" style="width: 100px" />
        <NButtonGroup>
          <NButton @click="handlePrev">
            <template #icon>
              <NIcon aria-hidden="true"><ChevronBackOutline /></NIcon>
            </template>
          </NButton>
          <NButton @click="handleToday">
            <template #icon>
              <Icon icon="ion:-today-outline" aria-hidden="true" />
            </template>
            今天
          </NButton>
          <NButton @click="handleNext">
            <template #icon>
              <NIcon aria-hidden="true"><ChevronForwardOutline /></NIcon>
            </template>
          </NButton>
        </NButtonGroup>
      </NSpace>

      <span class="current-range">
        {{ viewRange.start.toLocaleDateString(getLocale()) }} ~ {{ viewRange.end.toLocaleDateString(getLocale()) }}
      </span>
    </div>

    <!-- 甘特图容器 -->
    <NCard :bordered="false" class="gantt-container">
      <NSpin :show="loading">
        <div class="gantt-wrapper">
          <!-- 左侧任务列表 -->
          <div class="gantt-left">
            <div class="gantt-header">
              <span>任务名称</span>
            </div>
            <div class="gantt-body">
              <div
                v-for="(task, index) in ganttTasks"
                :key="task.id"
                class="gantt-row"
                :style="{ height: `${rowHeight}px` }"
                role="button"
                tabindex="0"
                @click="handleTaskClick(task)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="task-info">
                  <!-- 里程碑标记 -->
                  <NIcon aria-hidden="true"><TimeOutline /></NIcon>
                  <span class="task-name">{{ task.title || task.name }}</span>
                  <NTag v-if="task.isCritical" size="small" type="error">关键</NTag>
                </div>
                <div class="task-progress">
                  <NProgress
                    v-if="config.showProgress && task.progress !== undefined"
                    type="line"
                    :percentage="task.progress"
                    :height="6"
                    :show-indicator="false"
                  />
                </div>
              </div>
              <NEmpty v-if="ganttTasks.length === 0" description="暂无甘特图数据" />
            </div>
          </div>

          <!-- 右侧时间轴 -->
          <div class="gantt-right">
            <!-- 时间轴头部 -->
            <div class="gantt-timeline-header">
              <div
                v-for="(item, index) in timeAxis"
                :key="index"
                class="timeline-cell"
                :class="{
                  'is-weekend': item.isWeekend,
                  'is-today': item.isToday,
                  'is-month-start': item.date.getDate() === 1
                }"
                :style="{ width: `${dayWidth}px` }"
              >
                <span class="cell-label">{{ item.label }}</span>
              </div>
            </div>

            <!-- 时间轴主体 -->
            <div class="gantt-timeline-body">
              <!-- 网格线 -->
              <div class="gantt-grid">
                <div
                  v-for="(item, index) in timeAxis"
                  :key="index"
                  class="grid-cell"
                  :class="{
                    'is-weekend': item.isWeekend,
                    'is-today': item.isToday
                  }"
                  :style="{ width: `${dayWidth}px` }"
                />
              </div>

              <!-- 任务条 -->
              <div class="gantt-tasks">
                <div
                  v-for="(task, index) in ganttTasks"
                  :key="task.id"
                  class="gantt-task-row"
                  :style="{ height: `${rowHeight}px` }"
                >
                  <!-- 里程碑 -->
                  <div
                    v-if="task.isMilestone"
                    class="milestone"
                    :style="{
                      left: `${getDateOffset(new Date(task.startDate)) * dayWidth}px`
                    }"
                    :title="task.title || task.name"
                  >
                    <svg width="20" height="20" viewBox="0 0 20 20">
                      <polygon points="10,2 18,10 10,18 2,10" fill="#faad14" />
                    </svg>
                  </div>

                  <!-- 任务条 -->
                  <div
                    v-else
                    class="task-bar"
                    :class="{ 'is-critical': task.isCritical }"
                    :style="taskStyles(task)"
                    role="button"
                    tabindex="0"
                    @click="handleTaskClick(task)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <div class="task-bar-content">
                      <span class="task-bar-title">{{ task.title || task.name }}</span>
                      <span v-if="task.progress !== undefined" class="task-bar-progress">{{ task.progress }}%</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.project-gantt {
  min-height: 500px;
}

.gantt-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.current-range {
  font-size: 14px;
  color: var(--text-2);
}

.gantt-container {
  border-radius: 8px;
}

.gantt-wrapper {
  display: flex;
  overflow: hidden;
  min-height: 400px;
}

.gantt-left {
  flex: 0 0 300px;
  border-right: 1px solid var(--line-color);
}

.gantt-header {
  height: 50px;
  display: flex;
  align-items: center;
  padding: 0 16px;
  background: var(--hover-bg-color);
  border-bottom: 1px solid var(--line-color);
  font-weight: 600;
}

.gantt-body {
  overflow-y: auto;
}

.gantt-row {
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 0 16px;
  border-bottom: 1px solid #f5f5f5;
  cursor: pointer;
  transition: background 0.2s;
}

.gantt-row:hover {
  background: var(--hover-bg-color);
}

.task-info {
  display: flex;
  align-items: center;
  gap: 8px;
}

.task-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
}

.task-progress {
  margin-top: 4px;
}

.gantt-right {
  flex: 1;
  overflow-x: auto;
}

.gantt-timeline-header {
  display: flex;
  height: 50px;
  background: var(--hover-bg-color);
  border-bottom: 1px solid var(--line-color);
}

.timeline-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-right: 1px solid #f5f5f5;
  font-size: 12px;
  color: var(--text-2);
}

.timeline-cell.is-weekend {
  background: var(--hover-bg-color);
}

.timeline-cell.is-today {
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
  font-weight: 600;
}

.timeline-cell.is-month-start::after {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 3px;
  background: rgb(var(--primary-color));
}

.gantt-timeline-body {
  position: relative;
}

.gantt-grid {
  display: flex;
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
}

.grid-cell {
  flex-shrink: 0;
  height: calc(100vh - 350px);
  border-right: 1px solid #f5f5f5;
}

.grid-cell.is-weekend {
  background: var(--hover-bg-color);
}

.grid-cell.is-today {
  background: rgba(24, 144, 255, 0.05);
}

.gantt-tasks {
  position: relative;
  z-index: 1;
}

.gantt-task-row {
  position: relative;
  display: flex;
  align-items: center;
}

.task-bar {
  position: absolute;
  height: 28px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  padding: 0 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
}

.task-bar:hover {
  transform: scaleY(1.1);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
}

.task-bar.is-critical {
  border: 2px solid #ff4d4f;
}

.task-bar-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  color: white;
  font-size: 12px;
}

.task-bar-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
}

.task-bar-progress {
  flex-shrink: 0;
  margin-left: 8px;
}

.milestone {
  position: absolute;
  transform: translateX(-50%);
  cursor: pointer;
  z-index: 2;
}
</style>
