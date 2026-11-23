<script setup lang="ts">
/**
 * 甘特图视图
 * j前端参考: task.vue
 *
 * 功能说明：
 * 1. 项目任务甘特图展示
 * 2. 时间轴缩放
 * 3. 任务依赖关系
 * 4. 进度展示
 */
import { computed, onMounted, ref, shallowRef } from 'vue';
import { NButton, NCard, NEmpty, NIcon, NProgress, NSpin, NTag, useMessage } from 'naive-ui';
import { ChevronBackOutline, ChevronForwardOutline } from '@vicons/ionicons5';
import { fetchGanttData } from '@/service/api/project';
import type { GanttConfig, GanttTask } from '@/types/api/project';
import PanelContainer from '../components/PanelContainer.vue';

// ========== Props ==========

interface Props {
  projectId?: string;
}

const props = defineProps<Props>();

// ========== 状态定义 ==========

const message = useMessage();
const loading = ref(false);
const tasks = shallowRef<GanttTask[]>([]);
const config = ref<GanttConfig>({
  viewMode: 'week',
  showProgress: true,
  showCriticalPath: false,
  showDependencies: true
});

/** 开始日期（用于计算时间轴） */
const startDate = ref(new Date());

/** 当前视图模式 */
const viewModes = [
  { value: 'day', label: '日' },
  { value: 'week', label: '周' },
  { value: 'month', label: '月' }
] as const;

/** 时间轴范围 */
const timeRange = computed(() => {
  const dates: string[] = [];
  const count = config.value.viewMode === 'day' ? 14 : config.value.viewMode === 'week' ? 12 : 6;

  for (let i = 0; i < count; i++) {
    const date = new Date(startDate.value);
    if (config.value.viewMode === 'day') {
      date.setDate(date.getDate() + i);
    } else if (config.value.viewMode === 'week') {
      date.setDate(date.getDate() + i * 7);
    } else {
      date.setMonth(date.getMonth() + i);
    }
    dates.push(formatDate(date));
  }

  return dates;
});

// ========== 方法定义 ==========

/**
 * 格式化日期
 */
function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * 解析日期
 */
function parseDate(dateStr: string): Date {
  return new Date(dateStr);
}

/**
 * 计算任务条位置
 */
function getTaskStyle(task: GanttTask): Record<string, string> {
  const taskStart = parseDate(task.startDate);
  const taskEnd = parseDate(task.endDate || task.deadline || task.startDate);

  // 计算在时间轴上的位置
  const startIndex = timeRange.value.findIndex(d => d >= task.startDate);
  const endIndex = timeRange.value.findIndex(d => d > task.endDate);

  // 简化的计算
  const left = `${Math.max(0, startIndex) * 50}px`;
  const width = `${Math.max(50, (endIndex - startIndex) * 50)}px`;

  return {
    left,
    width,
    background: task.color || '#0088fe'
  };
}

/**
 * 加载甘特图数据
 */
async function loadGanttData() {
  loading.value = true;

  try {
    const res = await fetchGanttData(props.projectId);
    if (res?.data) {
      tasks.value = res.data;
    }
  } catch (error) {
    console.error('加载甘特图数据失败:', error);
    message.error('加载甘特图数据失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 切换视图模式
 */
function setViewMode(mode: 'day' | 'week' | 'month') {
  config.value.viewMode = mode;
  loadGanttData();
}

/**
 * 上一周期
 */
function prevPeriod() {
  const date = new Date(startDate.value);
  if (config.value.viewMode === 'day') {
    date.setDate(date.getDate() - 14);
  } else if (config.value.viewMode === 'week') {
    date.setDate(date.getDate() - 12 * 7);
  } else {
    date.setMonth(date.getMonth() - 6);
  }
  startDate.value = date;
}

/**
 * 下一周期
 */
function nextPeriod() {
  const date = new Date(startDate.value);
  if (config.value.viewMode === 'day') {
    date.setDate(date.getDate() + 14);
  } else if (config.value.viewMode === 'week') {
    date.setDate(date.getDate() + 12 * 7);
  } else {
    date.setMonth(date.getMonth() + 6);
  }
  startDate.value = date;
}

/**
 * 刷新
 */
function handleRefresh() {
  loadGanttData();
}

/**
 * 跳转到任务详情
 */
function goToTaskDetail(taskId: string) {
  window.open(`/task/taskDetails?taskId=${taskId}`, '_blank');
}

// ========== 生命周期 ==========

onMounted(() => {
  loadGanttData();
});
</script>

<template>
  <div class="gantt-view">
    <PanelContainer title="甘特图" icon="i-carbon:time-plot" @refresh="handleRefresh">
      <div class="gantt-container">
        <!-- 工具栏 -->
        <div class="gantt-toolbar">
          <div class="toolbar-left">
            <!-- 视图切换 -->
            <div class="view-switch">
              <NButton
                v-for="mode in viewModes"
                :key="mode.value"
                :type="config.viewMode === mode.value ? 'primary' : 'default'"
                size="small"
                @click="setViewMode(mode.value)"
              >
                {{ mode.label }}
              </NButton>
            </div>
          </div>
          <div class="toolbar-right">
            <NButton quaternary circle size="small" @click="prevPeriod">
              <template #icon>
                <NIcon :component="ChevronBackOutline" aria-hidden="true" />
              </template>
            </NButton>
            <NButton quaternary circle size="small" @click="nextPeriod">
              <template #icon>
                <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
              </template>
            </NButton>
          </div>
        </div>

        <!-- 加载状态 -->
        <div v-if="loading" class="gantt-loading">
          <NSpin size="large" />
          <span>加载中...</span>
        </div>

        <!-- 甘特图内容 -->
        <div v-else class="gantt-content">
          <!-- 时间轴头部 -->
          <div class="gantt-header">
            <div class="header-task">任务名称</div>
            <div class="header-timeline">
              <div v-for="date in timeRange" :key="date" class="timeline-cell">
                {{ date }}
              </div>
            </div>
          </div>

          <!-- 任务列表 -->
          <div class="gantt-body">
            <div v-if="tasks.length === 0" class="gantt-empty">
              <NEmpty description="暂无任务数据" />
            </div>

            <div v-for="task in tasks" :key="task.id" class="gantt-row">
              <!-- 任务名称列 -->
              <div
                class="task-name"
                role="button"
                tabindex="0"
                @click="goToTaskDetail(task.id)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="task-info">
                  <span class="task-title">{{ task.title || task.name }}</span>
                  <NTag v-if="task.isMilestone" size="tiny" type="warning">里程碑</NTag>
                </div>
                <NProgress
                  v-if="config.showProgress && task.progress !== undefined"
                  type="line"
                  :percentage="task.progress"
                  :height="4"
                  :border-radius="2"
                  status="success"
                  class="task-progress"
                />
              </div>

              <!-- 时间轴列 -->
              <div class="task-timeline">
                <div
                  class="task-bar"
                  :style="getTaskStyle(task)"
                  role="button"
                  tabindex="0"
                  @click="goToTaskDetail(task.id)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <span class="bar-title">{{ task.title || task.name }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </PanelContainer>
  </div>
</template>

<style scoped>
.gantt-view {
  padding: 16px;
  min-height: calc(100vh - 120px);
}

.gantt-container {
  min-height: 400px;
}

.gantt-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.view-switch {
  display: flex;
  gap: 4px;
}

.gantt-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 300px;
  gap: 12px;
  color: var(--text-3);
}

.gantt-content {
  border: 1px solid var(--line-color);
  border-radius: 8px;
  overflow: hidden;
}

.gantt-header {
  display: flex;
  border-bottom: 1px solid var(--line-color);
  background: var(--hover-bg-color);
}

.header-task {
  width: 200px;
  flex-shrink: 0;
  padding: 12px;
  font-weight: 600;
  font-size: 13px;
  border-right: 1px solid var(--line-color);
}

.header-timeline {
  flex: 1;
  display: flex;
  overflow-x: auto;
}

.timeline-cell {
  flex-shrink: 0;
  width: 50px;
  padding: 12px 8px;
  text-align: center;
  font-size: 11px;
  color: var(--text-2);
  border-right: 1px solid var(--line-color);
}

.gantt-body {
  max-height: calc(100vh - 400px);
  overflow-y: auto;
}

.gantt-empty {
  padding: 60px;
}

.gantt-row {
  display: flex;
  border-bottom: 1px solid var(--line-color);
}

.gantt-row:last-child {
  border-bottom: none;
}

.task-name {
  width: 200px;
  flex-shrink: 0;
  padding: 12px;
  border-right: 1px solid var(--line-color);
  cursor: pointer;
  transition: background 0.2s;
}

.task-name:hover {
  background: var(--hover-bg-color);
}

.task-info {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.task-title {
  font-size: 13px;
  color: var(--text-1);
}

.task-progress {
  max-width: 100px;
}

.task-timeline {
  flex: 1;
  position: relative;
  height: 60px;
  background: rgb(var(--container-bg-color));
}

.task-bar {
  position: absolute;
  top: 15px;
  height: 30px;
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
  color: #fff;
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-bar:hover {
  opacity: 0.9;
  transform: scaleY(1.1);
}

.bar-title {
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
