<script setup lang="ts">
/**
 * 任务看板视图
 * j前端参考: taskKanban.vue
 * 
 * 功能说明：
 * 1. 看板列展示
 * 2. 任务卡片拖拽
 * 3. 列状态筛选
 */
import { ref, onMounted, shallowRef } from 'vue';
import { NCard, NButton, NIcon, NSpin, NEmpty, NTag, NAvatar, useMessage } from 'naive-ui';
;
import PanelContainer from '../components/PanelContainer.vue';
import { fetchKanbanBoard, fetchKanbanColumns, moveTaskToColumn } from '@/service/api/project';
import type { KanbanColumn, KanbanTask } from '@/types/api/project';

// ========== 状态定义 ==========

const message = useMessage();
const loading = ref(false);
const columns = shallowRef<KanbanColumn[]>([]);
const tasks = shallowRef<KanbanTask[]>([]);
const draggingTask = ref<KanbanTask | null>(null);
const dragOverColumn = ref<string | null>(null);

// ========== 方法定义 ==========

/**
 * 加载看板数据
 */
async function loadKanbanData() {
  loading.value = true;
  
  try {
    // 加载列
    const columnsRes = await fetchKanbanColumns();
    if (columnsRes?.data) {
      columns.value = columnsRes.data;
    }
    
    // 加载任务
    const boardRes = await fetchKanbanBoard();
    if (boardRes?.data) {
      tasks.value = boardRes.data.tasks || [];
    }
  } catch (error) {
    console.error('加载看板数据失败:', error);
    message.error('加载看板数据失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 获取指定列的任务
 */
function getColumnTasks(columnId: string): KanbanTask[] {
  return tasks.value.filter(t => t.status === columnId);
}

/**
 * 获取任务优先级颜色
 */
function getPriorityColor(priority?: string): string {
  const map: Record<string, string> = {
    high: '#d03050',
    medium: '#f0a020',
    low: '#18a058'
  };
  return map[priority || ''] || '#909399';
}

/**
 * 拖拽开始
 */
function handleDragStart(task: KanbanTask) {
  draggingTask.value = task;
}

/**
 * 拖拽结束
 */
function handleDragEnd() {
  draggingTask.value = null;
  dragOverColumn.value = null;
}

/**
 * 拖拽进入列
 */
function handleDragOver(columnId: string) {
  dragOverColumn.value = columnId;
}

/**
 * 拖拽离开列
 */
function handleDragLeave() {
  dragOverColumn.value = null;
}

/**
 * 放置任务
 */
async function handleDrop(columnId: string) {
  if (!draggingTask.value) return;
  
  try {
    await moveTaskToColumn(draggingTask.value.id, columnId);
    // 更新本地状态
    const taskIndex = tasks.value.findIndex(t => t.id === draggingTask.value?.id);
    if (taskIndex !== -1) {
      tasks.value[taskIndex].status = columnId;
    }
    message.success('任务已移动');
  } catch (error) {
    console.error('移动任务失败:', error);
    message.error('移动任务失败');
  }
  
  handleDragEnd();
}

/**
 * 刷新
 */
function handleRefresh() {
  loadKanbanData();
}

/**
 * 跳转到任务详情
 */
function goToTaskDetail(taskId: string) {
  window.open(`/task/taskDetails?taskId=${taskId}`, '_blank');
}

// ========== 生命周期 ==========

onMounted(() => {
  loadKanbanData();
});
</script>

<template>
  <div class="kanban-view">
    <PanelContainer title="任务看板" icon="i-carbon:kanban" @refresh="handleRefresh">
      <div class="kanban-board">
        <!-- 加载状态 -->
        <div v-if="loading" class="kanban-loading">
          <NSpin size="large" />
          <span>加载中...</span>
        </div>

        <!-- 看板列 -->
        <div v-else class="kanban-columns">
          <div 
            v-for="column in columns" 
            :key="column.id"
            class="kanban-column"
            :class="{ 'is-drag-over': dragOverColumn === column.id }"
            @dragover.prevent="handleDragOver(column.id)"
            @dragleave="handleDragLeave"
            @drop="handleDrop(column.id)"
          >
            <!-- 列头 -->
            <div class="column-header">
              <div class="column-title">
                <span class="column-name">{{ column.name || column.statusText }}</span>
                <NTag size="small" round>{{ column.taskCount }}</NTag>
              </div>
              <NButton quaternary circle size="tiny">
                <template #icon>
                  <NIcon :component="EllipsisHorizontalOutline" aria-hidden="true" />
                </template>
              </NButton>
            </div>

            <!-- 任务卡片列表 -->
            <div class="column-tasks">
              <div 
                v-for="task in getColumnTasks(column.id)" 
                :key="task.id"
                class="task-card"
                draggable="true"
                @dragstart="handleDragStart(task)"
                @dragend="handleDragEnd"
                @click="goToTaskDetail(task.id)"
               role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                <!-- 任务标题 -->
                <div class="task-title">{{ task.title }}</div>

                <!-- 任务标签 -->
                <div v-if="task.tags && task.tags.length" class="task-tags">
                  <NTag v-for="tag in task.tags.slice(0, 2)" :key="tag" size="tiny">
                    {{ tag }}
                  </NTag>
                </div>

                <!-- 任务信息 -->
                <div class="task-footer">
                  <!-- 优先级 -->
                  <div v-if="task.priority" class="task-priority">
                    <span 
                      class="priority-dot" 
                      :style="{ background: getPriorityColor(task.priority) }"
                    ></span>
                  </div>

                  <!-- 子任务进度 -->
                  <div v-if="task.subtasks" class="task-subtasks">
                    <span>{{ task.subtasks.completed }}/{{ task.subtasks.total }}</span>
                  </div>

                  <!-- 负责人 -->
                  <NAvatar
                    v-if="task.assignee"
                    :size="20"
                    :src="task.assignee.photo ? `/api${task.assignee.photo}` : '/image/touxiang.svg'"
                    round
                  />
                </div>
              </div>

              <!-- 无任务 -->
              <NEmpty v-if="getColumnTasks(column.id).length === 0" size="small" description="暂无任务" />
            </div>
          </div>
        </div>
      </div>
    </PanelContainer>
  </div>
</template>

<style scoped>
.kanban-view {
  padding: 16px;
  min-height: calc(100vh - 120px);
}

.kanban-board {
  min-height: 400px;
}

.kanban-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 300px;
  gap: 12px;
  color: #999;
}

.kanban-columns {
  display: flex;
  gap: 16px;
  overflow-x: auto;
  padding-bottom: 16px;
}

.kanban-column {
  flex-shrink: 0;
  width: 280px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.kanban-column.is-drag-over {
  background: #e3f2fd;
  box-shadow: inset 0 0 0 2px #0088fe;
}

.column-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px;
  border-bottom: 1px solid #e8e8e8;
}

.column-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.column-name {
  font-weight: 600;
  font-size: 14px;
  color: #333;
}

.column-tasks {
  flex: 1;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 200px;
  max-height: calc(100vh - 300px);
  overflow-y: auto;
}

.task-card {
  background: rgb(var(--container-bg-color));
  border-radius: 6px;
  padding: 12px;
  cursor: grab;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.task-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  transform: translateY(-2px);
}

.task-card:active {
  cursor: grabbing;
}

.task-title {
  font-size: 14px;
  color: #333;
  margin-bottom: 8px;
  line-height: 1.4;
}

.task-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 8px;
}

.task-footer {
  display: flex;
  align-items: center;
  gap: 8px;
}

.task-priority {
  display: flex;
  align-items: center;
}

.priority-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.task-subtasks {
  font-size: 11px;
  color: #999;
}
</style>
