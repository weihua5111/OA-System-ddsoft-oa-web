<script setup lang="ts">
import { getLocale } from '@/utils/format';
/**
 * 项目甘特图视图
 * j前端参考: task.vue
 * 
 * 功能说明：
 * 1. 甘特图展示
 * 2. 时间轴导航
 * 3. 任务依赖关系
 */
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { 
  NCard, NButton, NIcon, NTag, NAvatar, NEmpty, NSpin,
  NSelect, NDatePicker, useMessage 
} from 'naive-ui';
;
import PanelContainer from './components/PanelContainer.vue';
import { fetchGanttData } from '@/service/api/project';
import type { GanttTask, GanttConfig } from '@/types/api/project';

const router = useRouter();
const message = useMessage();

const loading = ref(false);
const ganttTasks = ref<GanttTask[]>([]);
const config = ref<GanttConfig>({
  viewMode: 'week',
  showProgress: true,
  showDependencies: true
});

const viewModeOptions = [
  { label: '按天', value: 'day' },
  { label: '按周', value: 'week' },
  { label: '按月', value: 'month' }
];

const currentDate = ref(new Date());

/**
 * 获取状态颜色
 */
function getStatusColor(status: string | undefined): string {
  const map: Record<string, string> = {
    unstarted: '#909399',
    ongoing: '#0088fe',
    completed: '#18a058',
    delayed: '#f56c6c'
  };
  return map[status || ''] || '#909399';
}

/**
 * 计算任务条样式
 */
function getTaskBarStyle(task: GanttTask) {
  const startDate = new Date(task.startDate);
  const endDate = task.deadline ? new Date(task.deadline) : new Date(startDate.getTime() + 7 * 24 * 60 * 60 * 1000);
  const progress = task.progress || 0;
  
  return {
    width: `${Math.max((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24) * 40, 60)}px`,
    background: getStatusColor(task.status),
    opacity: task.isCritical ? 1 : 0.8
  };
}

/**
 * 加载甘特图数据
 */
async function loadGanttData() {
  loading.value = true;
  
  try {
    const res = await fetchGanttData();
    if (res?.data) {
      ganttTasks.value = res.data;
    }
  } catch (error) {
    console.error('加载甘特图数据失败:', error);
    message.error('加载甘特图数据失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 视图模式切换
 */
function handleViewModeChange(mode: 'day' | 'week' | 'month') {
  config.value.viewMode = mode;
}

/**
 * 上一个月
 */
function prevMonth() {
  const d = new Date(currentDate.value);
  d.setMonth(d.getMonth() - 1);
  currentDate.value = d;
}

/**
 * 下一个月
 */
function nextMonth() {
  const d = new Date(currentDate.value);
  d.setMonth(d.getMonth() + 1);
  currentDate.value = d;
}

/**
 * 回到今天
 */
function goToToday() {
  currentDate.value = new Date();
}

/**
 * 刷新
 */
function handleRefresh() {
  loadGanttData();
}

onMounted(() => {
  loadGanttData();
});
</script>

<template>
  <div class="task-gantt-view">
    <!-- 工具栏 -->
    <div class="gantt-toolbar">
      <div class="toolbar-left">
        <h3 class="toolbar-title">甘特图</h3>
      </div>
      
      <div class="toolbar-center">
        <NButton quaternary circle @click="prevMonth">
          <template #icon>
            <NIcon :component="ChevronBackOutline" aria-hidden="true" />
          </template>
        </NButton>
        <span class="current-date">{{ currentDate.toLocaleDateString(getLocale()) }}</span>
        <NButton quaternary circle @click="nextMonth">
          <template #icon>
            <NIcon :component="ChevronForwardOutline" aria-hidden="true" />
          </template>
        </NButton>
        <NButton @click="goToToday">
          <template #icon>
            <NIcon :component="TodayOutline" aria-hidden="true" />
          </template>
          今天
        </NButton>
      </div>
      
      <div class="toolbar-right">
        <NSelect
          v-model:value="config.viewMode"
          :options="viewModeOptions"
          placeholder="视图模式"
          style="width: 100px;"
          @update:value="handleViewModeChange"
        />
        <NButton @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
          刷新
        </NButton>
      </div>
    </div>

    <!-- 甘特图主体 -->
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 8px;">
      <NSpin :show="loading">
        <div v-if="ganttTasks.length === 0" class="gantt-empty">
          <NEmpty description="暂无甘特图数据" />
        </div>
        
        <div v-else class="gantt-container">
          <!-- 表头 -->
          <div class="gantt-header">
            <div class="header-left">
              <div class="header-cell task-name-header">任务名称</div>
            </div>
            <div class="header-right">
              <div class="time-header">
                <div class="time-cell">1</div>
                <div class="time-cell">2</div>
                <div class="time-cell">3</div>
                <div class="time-cell">4</div>
                <div class="time-cell">5</div>
                <div class="time-cell">6</div>
                <div class="time-cell">7</div>
              </div>
            </div>
          </div>
          
          <!-- 任务列表 -->
          <div class="gantt-body">
            <div 
              v-for="task in ganttTasks" 
              :key="task.id"
              class="gantt-row"
            >
              <!-- 任务名称列 -->
              <div class="row-left">
                <div class="task-name-cell">
                  <div v-if="task.isMilestone" class="milestone-icon"></div>
                  <div class="task-indent" :style="{ width: `${(task.depth || 0) * 16}px` }"></div>
                  <span class="task-name">{{ task.title }}</span>
                </div>
              </div>
              
              <!-- 时间轴 -->
              <div class="row-right">
                <div class="time-axis">
                  <!-- 进度条 -->
                  <div 
                    class="task-bar"
                    :style="getTaskBarStyle(task)"
                  >
                    <div 
                      v-if="config.showProgress" 
                      class="progress-fill"
                      :style="{ width: `${task.progress || 0}%` }"
                    ></div>
                    <span v-if="config.showProgress" class="progress-text">
                      {{ task.progress || 0 }}%
                    </span>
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
.task-gantt-view {
  padding: 16px;
  height: 100%;
  overflow: hidden;
}

.gantt-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
}

.toolbar-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

.toolbar-center {
  display: flex;
  align-items: center;
  gap: 12px;
}

.current-date {
  font-size: 14px;
  color: #333;
  font-weight: 500;
  min-width: 100px;
  text-align: center;
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.gantt-empty {
  padding: 60px;
  text-align: center;
}

.gantt-container {
  overflow-x: auto;
}

.gantt-header {
  display: flex;
  border-bottom: 1px solid #f0f0f0;
  background: var(--hover-bg-color);
  position: sticky;
  top: 0;
  z-index: 10;
}

.header-left {
  flex-shrink: 0;
  width: 200px;
  border-right: 1px solid #f0f0f0;
}

.header-cell {
  padding: 12px 16px;
  font-size: 13px;
  font-weight: 600;
  color: #333;
}

.header-right {
  flex: 1;
  min-width: 800px;
}

.time-header {
  display: flex;
}

.time-cell {
  flex: 1;
  padding: 12px 8px;
  text-align: center;
  font-size: 12px;
  color: #666;
  border-right: 1px solid #f0f0f0;
}

.time-cell:last-child {
  border-right: none;
}

.gantt-body {
  max-height: calc(100vh - 250px);
  overflow-y: auto;
}

.gantt-row {
  display: flex;
  border-bottom: 1px solid #f5f5f5;
}

.gantt-row:hover {
  background: var(--hover-bg-color);
}

.row-left {
  flex-shrink: 0;
  width: 200px;
  border-right: 1px solid #f0f0f0;
}

.task-name-cell {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  gap: 8px;
}

.task-indent {
  flex-shrink: 0;
}

.milestone-icon {
  width: 12px;
  height: 12px;
  background: #f0a020;
  transform: rotate(45deg);
  flex-shrink: 0;
}

.task-name {
  font-size: 13px;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-right {
  flex: 1;
  min-width: 800px;
  position: relative;
}

.time-axis {
  position: relative;
  height: 44px;
  display: flex;
  align-items: center;
}

.task-bar {
  position: relative;
  height: 24px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding-right: 8px;
  color: #fff;
  font-size: 11px;
  margin-left: 20px;
  min-width: 60px;
}

.progress-fill {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  background: rgba(255, 255, 255, 0.3);
  border-radius: 4px;
}

.progress-text {
  position: relative;
  z-index: 1;
}
</style>
