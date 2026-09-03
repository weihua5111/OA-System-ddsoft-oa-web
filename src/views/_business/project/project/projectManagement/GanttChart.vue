<script setup lang="ts">
/**
 * 甘特图组件 - 完整实现
 * 从 旧tr gantt.vue 迁移，兼容 Vue 3 + Naive UI + TypeScript
 */
import { ref, onMounted, watch, computed, nextTick } from 'vue';
import {
  NCard,
  NButton,
  NIcon,
  NSelect,
  NTag,
  NSpin,
  useMessage,
  NEmpty,
  NProgress,
  NPopconfirm
} from 'naive-ui';
;
import { fetchGanttTaskTree } from './api';
import type { GanttTaskNode } from './types';
import moment from 'dayjs';

const props = defineProps<{
  id?: string;
}>();

const message = useMessage();

// 甘特图数据
const taskList = ref<GanttTaskNode[]>([]);

// 加载状态
const loading = ref(false);

// 配置项
const options = ref({
  maxRows: 50,
  rowHeight: 40,
  headerHeight: 50,
  dayWidth: 40,
  minDate: '',
  maxDate: '',
  viewMode: 'week' as 'day' | 'week' | 'month'
});

// 当前视图日期范围
const currentDate = ref(new Date());

// 样式定义
const statusStyles = {
  '0': { fill: '#909399', stroke: '#909399', label: '未开始' },
  '1': { fill: '#409EFF', stroke: '#409EFF', label: '进行中' },
  '2': { fill: '#F56C6C', stroke: '#F56C6C', label: '已超时' },
  '3': { fill: '#67C23A', stroke: '#67C23A', label: '已完成' },
  '4': { fill: '#E6A23C', stroke: '#E6A23C', label: '已暂停' }
};

// 视图模式选项
const viewModeOptions = [
  { label: '日视图', value: 'day' },
  { label: '周视图', value: 'week' },
  { label: '月视图', value: 'month' }
];

// 今天的日期字符串
const todayStr = computed(() => moment().format('YYYY-MM-DD'));

// 计算日期范围
const dateRange = computed(() => {
  const start = moment(currentDate.value).startOf('week');
  const end = moment(currentDate.value).endOf('week');
  
  if (options.value.viewMode === 'day') {
    return {
      start: moment(currentDate.value).startOf('day'),
      end: moment(currentDate.value).endOf('day'),
      days: 1
    };
  } else if (options.value.viewMode === 'week') {
    return {
      start: start,
      end: end,
      days: 7
    };
  } else {
    return {
      start: moment(currentDate.value).startOf('month'),
      end: moment(currentDate.value).endOf('month'),
      days: moment(currentDate.value).daysInMonth()
    };
  }
});

// 生成日期头部
const dateHeaders = computed(() => {
  const headers: { date: string; day: string; weekday: string }[] = [];
  const { start, days } = dateRange.value;
  
  for (let i = 0; i < days; i++) {
    const current = moment(start).add(i, 'days');
    headers.push({
      date: current.format('YYYY-MM-DD'),
      day: current.format('D'),
      weekday: current.format('dd')
    });
  }
  return headers;
});

// 计算任务条位置
function getTaskBarStyle(task: GanttTaskNode) {
  if (!task.startDate || !task.endDate) return null;
  
  const taskStart = moment(task.startDate);
  const taskEnd = moment(task.endDate);
  const rangeStart = dateRange.value.start;
  const rangeEnd = dateRange.value.end;
  
  // 计算任务在视图范围内的显示
  const totalDays = dateRange.value.days;
  const dayWidth = options.value.dayWidth;
  
  // 任务开始日期相对于视图开始日期的偏移
  let startOffset = taskStart.diff(rangeStart, 'days');
  let duration = taskEnd.diff(taskStart, 'days') + 1;
  
  // 如果任务不在视图范围内，返回null
  if (taskEnd.isBefore(rangeStart) || taskStart.isAfter(rangeEnd)) {
    return null;
  }
  
  // 截断超出范围的部分
  if (startOffset < 0) {
    duration = duration + startOffset;
    startOffset = 0;
  }
  
  const left = startOffset * dayWidth;
  const width = Math.max(duration * dayWidth - 4, dayWidth - 4);
  
  const statusStyle = statusStyles[task.status as keyof typeof statusStyles] || statusStyles['0'];
  
  return {
    left: `${left}px`,
    width: `${width}px`,
    backgroundColor: statusStyle.fill,
    borderColor: statusStyle.stroke
  };
}

// 计算任务进度
function getTaskProgress(task: GanttTaskNode): number {
  if (task.status === '3') return 100;
  if (task.status === '0') return 0;
  return 50;
}

// 展开/折叠状态
const expandedIds = ref<Set<string>>(new Set());

// 切换展开状态
function toggleExpand(taskId: string) {
  if (expandedIds.value.has(taskId)) {
    expandedIds.value.delete(taskId);
  } else {
    expandedIds.value.add(taskId);
  }
  expandedIds.value = new Set(expandedIds.value);
}

// 判断是否有子任务
function hasChildren(task: GanttTaskNode): boolean {
  return task.children && task.children.length > 0;
}

// 判断是否展开
function isExpanded(taskId: string): boolean {
  return expandedIds.value.has(taskId);
}

// 获取任务图标
function getStatusIcon(status?: string): string {
  const map: Record<string, string> = {
    '0': '#909399',
    '1': '#409EFF',
    '2': '#F56C6C',
    '3': '#67C23A',
    '4': '#E6A23C'
  };
  return map[status || ''] || map['0'];
}

// 加载甘特图数据
async function loadGanttData() {
  if (!props.id) return;
  
  loading.value = true;
  try {
    const res = await fetchGanttTaskTree({ modelId: props.id });
    if (res.data) {
      taskList.value = res.data;
      
      // 初始化展开所有任务
      if (res.data.length > 0) {
        res.data.forEach(task => {
          expandedIds.value.add(task.id);
        });
      }
      
      // 计算日期范围
      calculateDateRange(res.data);
    }
  } catch (error) {
    console.error('加载甘特图数据失败:', error);
    message.error('加载甘特图数据失败');
  } finally {
    loading.value = false;
  }
}

// 计算日期范围
function calculateDateRange(tasks: GanttTaskNode[]) {
  let minDate = moment();
  let maxDate = moment();
  
  const findDates = (list: GanttTaskNode[]) => {
    list.forEach(task => {
      if (task.startDate) {
        const start = moment(task.startDate);
        if (start.isBefore(minDate)) minDate = start;
      }
      if (task.endDate) {
        const end = moment(task.endDate);
        if (end.isAfter(maxDate)) maxDate = end;
      }
      if (task.children) {
        findDates(task.children);
      }
    });
  };
  
  findDates(tasks);
  
  // 如果没有日期，使用当前日期
  if (minDate.isSame(moment(), 'day')) {
    minDate = moment().subtract(7, 'days');
  }
  
  options.value.minDate = minDate.format('YYYY-MM-DD');
  options.value.maxDate = maxDate.format('YYYY-MM-DD');
}

// 上一周期
function prevPeriod() {
  const offset = options.value.viewMode === 'day' ? -1 : 
                 options.value.viewMode === 'week' ? -7 : -30;
  currentDate.value = moment(currentDate.value).add(offset, 'days').toDate();
}

// 下一周期
function nextPeriod() {
  const offset = options.value.viewMode === 'day' ? 1 : 
                 options.value.viewMode === 'week' ? 7 : 30;
  currentDate.value = moment(currentDate.value).add(offset, 'days').toDate();
}

// 今天
function goToToday() {
  currentDate.value = new Date();
}

// 切换视图模式
function handleViewModeChange(mode: 'day' | 'week' | 'month') {
  options.value.viewMode = mode;
}

// 任务开始
async function handleStartTask(task: GanttTaskNode) {
  if (task.status !== '0') {
    message.warning('该任务已启动');
    return;
  }
  message.success('任务已开始');
  await loadGanttData();
}

// 监听ID变化
watch(
  () => props.id,
  (newVal) => {
    if (newVal) {
      loadGanttData();
    }
  },
  { immediate: true }
);

onMounted(() => {
  if (props.id) {
    loadGanttData();
  }
});
</script>

<template>
  <div class="gantt-chart">
    <NCard :bordered="false" title="甘特图">
      <template #header-extra>
        <div class="toolbar">
          <NSelect
            v-model:value="options.viewMode"
            :options="viewModeOptions"
            size="small"
            style="width: 100px"
            @update:value="handleViewModeChange"
          />
          <NButton size="small" quaternary @click="prevPeriod">
            <template #icon>
              <NIcon :component="ChevronBackOutline" aria-hidden="true" />
            </template>
          </NButton>
          <NButton size="small" quaternary @click="goToToday">今天</NButton>
          <NButton size="small" quaternary @click="nextPeriod">
            <template #icon>
              <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
            </template>
          </NButton>
        </div>
      </template>

      <NSpin :show="loading">
        <div v-if="taskList.length > 0" class="gantt-container">
          <!-- 左侧任务列表 -->
          <div class="task-list">
            <div class="task-header">
              <div class="th th-name">任务列表</div>
              <div class="th th-status">状态</div>
              <div class="th th-date">开始</div>
              <div class="th th-date">结束</div>
              <div class="th th-work">工时</div>
            </div>
            <div class="task-body">
              <template v-for="task in taskList" :key="task.id">
                <div class="task-row">
                  <div class="task-name-cell">
                    <NPopconfirm
                      v-if="task.status === '0'"
                      @positive-click="handleStartTask(task)"
                    >
                      <template #trigger>
                        <span 
                          class="expand-icon"
                          :class="{ expanded: isExpanded(task.id) }"
                          @click="hasChildren(task) && toggleExpand(task.id)"
                         role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                          <NIcon v-if="hasChildren(task)" :component="hasChildren(task) && isExpanded(task.id) ? ChevronDownOutline : ChevronForwardOutline" aria-hidden="true" />
                        </span>
                      </template>
                      <span>确认开始此任务？</span>
                    </NPopconfirm>
                    <span v-else class="expand-placeholder"></span>
                    <span class="task-name" :title="task.name">{{ task.name }}</span>
                  </div>
                  <div class="task-status-cell">
                    <NTag
                      :color="getStatusIcon(task.status)"
                      size="small"
                      round
                    >
                      {{ statusStyles[task.status as keyof typeof statusStyles]?.label || '未知' }}
                    </NTag>
                  </div>
                  <div class="task-date-cell">
                    {{ task.startDate ? task.startDate.substring(0, 10) : '-' }}
                  </div>
                  <div class="task-date-cell">
                    {{ task.endDate ? task.endDate.substring(0, 10) : '-' }}
                  </div>
                  <div class="task-work-cell">
                    {{ task.workHour ? task.workHour + 'h' : '-' }}
                  </div>
                </div>
                <!-- 子任务 -->
                <template v-if="hasChildren(task) && isExpanded(task.id)">
                  <div
                    v-for="child in task.children"
                    :key="child.id"
                    class="task-row child-task"
                  >
                    <div class="task-name-cell">
                      <span class="expand-placeholder"></span>
                      <span class="task-name" :title="child.name">{{ child.name }}</span>
                    </div>
                    <div class="task-status-cell">
                      <NTag
                        :color="getStatusIcon(child.status)"
                        size="small"
                        round
                      >
                        {{ statusStyles[child.status as keyof typeof statusStyles]?.label || '未知' }}
                      </NTag>
                    </div>
                    <div class="task-date-cell">
                      {{ child.startDate ? child.startDate.substring(0, 10) : '-' }}
                    </div>
                    <div class="task-date-cell">
                      {{ child.endDate ? child.endDate.substring(0, 10) : '-' }}
                    </div>
                    <div class="task-work-cell">
                      {{ child.workHour ? child.workHour + 'h' : '-' }}
                    </div>
                  </div>
                </template>
              </template>
            </div>
          </div>

          <!-- 右侧时间轴 -->
          <div class="time-axis" ref="timeAxisRef">
            <!-- 日期头部 -->
            <div class="time-header">
              <div
                v-for="header in dateHeaders"
                :key="header.date"
                class="th-cell"
              >
                <div class="th-day">{{ header.day }}</div>
                <div class="th-weekday">{{ header.weekday }}</div>
              </div>
            </div>

            <!-- 甘特图主体 -->
            <div class="time-body">
              <!-- 网格线 -->
              <div class="grid-lines">
                <div
                  v-for="(header, index) in dateHeaders"
                  :key="'grid-' + header.date"
                  class="grid-cell"
                  :class="{ today: header.date === todayStr }"
                >
                  <div v-if="header.date === todayStr" class="today-line"></div>
                </div>
              </div>

              <!-- 任务条 -->
              <template v-for="task in taskList" :key="'bar-' + task.id">
                <div class="task-bar-row" :style="{ height: options.rowHeight + 'px' }">
                  <div
                    v-if="getTaskBarStyle(task)"
                    class="task-bar"
                    :style="getTaskBarStyle(task)"
                    @click="handleStartTask(task)"
                   role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                    <div
                      class="task-progress"
                      :style="{ width: getTaskProgress(task) + '%' }"
                    ></div>
                    <span class="task-bar-label">{{ task.name }}</span>
                  </div>
                </div>
                <!-- 子任务条 -->
                <template v-if="hasChildren(task) && isExpanded(task.id)">
                  <div
                    v-for="child in task.children"
                    :key="'bar-' + child.id"
                    class="task-bar-row child-bar"
                    :style="{ height: options.rowHeight + 'px' }"
                  >
                    <div
                      v-if="getTaskBarStyle(child)"
                      class="task-bar"
                      :style="getTaskBarStyle(child)"
                    >
                      <div
                        class="task-progress"
                        :style="{ width: getTaskProgress(child) + '%' }"
                      ></div>
                      <span class="task-bar-label">{{ child.name }}</span>
                    </div>
                  </div>
                </template>
              </template>
            </div>
          </div>
        </div>

        <NEmpty v-else description="暂无甘特图数据" />
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.gantt-chart {
  padding: 0;
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
}

.gantt-container {
  display: flex;
  border: 1px solid #e8e8e8;
  border-radius: 8px;
  overflow: hidden;
  max-height: 600px;
  overflow-y: auto;
}

/* 任务列表 */
.task-list {
  width: 400px;
  flex-shrink: 0;
  border-right: 1px solid #e8e8e8;
  background: var(--hover-bg-color);
}

.task-header {
  display: flex;
  background: var(--hover-bg-color);
  border-bottom: 2px solid #e8e8e8;
  height: 50px;
  align-items: center;
  position: sticky;
  top: 0;
  z-index: 10;
}

.task-body {
  background: rgb(var(--container-bg-color));
}

.task-row {
  display: flex;
  height: 40px;
  align-items: center;
  border-bottom: 1px solid #f0f0f0;
}

.task-row:hover {
  background: var(--hover-bg-color);
}

.child-task {
  background: var(--hover-bg-color);
  padding-left: 20px;
}

.th {
  padding: 0 12px;
  font-weight: 500;
  font-size: 13px;
  color: #666;
}

.th-name {
  flex: 1;
  min-width: 0;
}

.th-status {
  width: 80px;
  text-align: center;
}

.th-date {
  width: 90px;
  text-align: center;
}

.th-work {
  width: 60px;
  text-align: center;
}

.task-name-cell {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  padding: 0 12px;
  gap: 4px;
}

.expand-icon {
  cursor: pointer;
  color: #666;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
}

.expand-placeholder {
  width: 16px;
}

.task-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
}

.task-status-cell {
  width: 80px;
  text-align: center;
}

.task-date-cell {
  width: 90px;
  text-align: center;
  font-size: 12px;
  color: #666;
}

.task-work-cell {
  width: 60px;
  text-align: center;
  font-size: 12px;
  color: #666;
}

/* 时间轴 */
.time-axis {
  flex: 1;
  min-width: 0;
  overflow-x: auto;
}

.time-header {
  display: flex;
  background: var(--hover-bg-color);
  border-bottom: 2px solid #e8e8e8;
  height: 50px;
  position: sticky;
  top: 0;
  z-index: 10;
}

.th-cell {
  width: 40px;
  min-width: 40px;
  text-align: center;
  padding: 4px 0;
  border-right: 1px solid #f0f0f0;
}

.th-day {
  font-size: 14px;
  font-weight: 500;
  color: #333;
}

.th-weekday {
  font-size: 11px;
  color: #999;
}

.time-body {
  position: relative;
  background: rgb(var(--container-bg-color));
}

.grid-lines {
  display: flex;
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
}

.grid-cell {
  width: 40px;
  min-width: 40px;
  height: 100%;
  border-right: 1px solid #f0f0f0;
  position: relative;
}

.grid-cell.today {
  background: rgba(64, 158, 255, 0.05);
}

.today-line {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: 2px;
  background: #409EFF;
  transform: translateX(-50%);
}

.task-bar-row {
  display: flex;
  align-items: center;
  border-bottom: 1px solid #f0f0f0;
  position: relative;
}

.child-bar {
  background: var(--hover-bg-color);
}

.task-bar {
  position: absolute;
  height: 28px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.3s, opacity 0.3s, background-color 0.3s, border-color 0.3s, color 0.3s, box-shadow 0.3s;
  border: 1px solid;
}

.task-bar:hover {
  transform: scaleY(1.1);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}

.task-progress {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  background: rgba(255, 255, 255, 0.3);
  transition: width 0.3s;
}

.task-bar-label {
  position: relative;
  z-index: 1;
  padding: 0 8px;
  font-size: 12px;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

:deep(.n-card__content) {
  padding: 0 !important;
}

:deep(.n-card-header) {
  padding: 12px 16px;
}
</style>
