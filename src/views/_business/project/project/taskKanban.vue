<script setup lang="ts">
/**
 * 项目看板视图
 * j前端参考: taskKanban.vue
 *
 * 功能说明：
 * 1. 看板视图展示
 * 2. 任务拖拽
 * 3. 列管理
 */
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NAvatar, NButton, NCard, NEmpty, NGi, NGrid, NIcon, NSpin, NTag, useMessage } from 'naive-ui';
import { AddOutline, RefreshOutline, TimeOutline } from '@vicons/ionicons5';
import { fetchKanbanBoard, moveTaskToColumn } from '@/service/api/project';
import type { KanbanBoard, KanbanColumn, KanbanTask } from '@/types/api/project';
import PanelContainer from './components/PanelContainer.vue';

const router = useRouter();
const message = useMessage();

const loading = ref(false);
const boardData = ref<KanbanBoard | null>(null);
const draggedTask = ref<KanbanTask | null>(null);

/**
 * 获取优先级颜色
 */
function getPriorityColor(priority: string | undefined): string {
  const map: Record<string, string> = {
    high: '#d03050',
    medium: '#f0a020',
    low: '#18a058'
  };
  return map[priority || ''] || '#909399';
}

/**
 * 获取状态颜色
 */
function getStatusColor(status: string | undefined): string {
  const map: Record<string, string> = {
    todo: '#909399',
    in_progress: '#0088fe',
    review: '#f0a020',
    done: '#18a058'
  };
  return map[status || ''] || '#909399';
}

/**
 * 加载看板数据
 */
async function loadKanbanData() {
  loading.value = true;

  try {
    const res = await fetchKanbanBoard();
    if (res?.data) {
      boardData.value = res.data;
    }
  } catch (error) {
    console.error('加载看板数据失败:', error);
    message.error('加载看板数据失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 拖拽开始
 */
function handleDragStart(task: KanbanTask) {
  draggedTask.value = task;
}

/**
 * 拖拽结束
 */
function handleDragEnd() {
  draggedTask.value = null;
}

/**
 * 放置到列
 */
async function handleDrop(column: KanbanColumn, event: DragEvent) {
  event.preventDefault();

  if (!draggedTask.value) return;

  try {
    await moveTaskToColumn(draggedTask.value.id, column.id);
    message.success(`已移动到"${column.name}"`);
    await loadKanbanData();
  } catch (error) {
    console.error('移动任务失败:', error);
    message.error('移动任务失败');
  }
}

/**
 * 允许放置
 */
function handleDragOver(event: DragEvent) {
  event.preventDefault();
}

/**
 * 刷新
 */
function handleRefresh() {
  loadKanbanData();
}

onMounted(() => {
  loadKanbanData();
});
</script>

<script lang="ts">
function handleAddTask() {
  window.location.href = '/project/index';
}

function handleAddTaskToColumn(column: { id: string; name: string }) {
  window.location.href = `/project/index?column=${column.id}`;
}
</script>

<template>
  <div class="task-kanban-view">
    <!-- 工具栏 -->
    <div class="kanban-toolbar">
      <h3 class="toolbar-title">任务看板</h3>
      <div class="toolbar-actions">
        <NButton @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
          刷新
        </NButton>
        <NButton type="primary" @click="handleAddTask">
          <template #icon>
            <NIcon :component="AddOutline" aria-hidden="true" />
          </template>
          新建任务
        </NButton>
      </div>
    </div>

    <!-- 看板主体 -->
    <NSpin :show="loading">
      <div v-if="!boardData" class="kanban-empty">
        <NEmpty description="暂无看板数据" />
      </div>

      <div v-else class="kanban-board">
        <div
          v-for="column in boardData.columns"
          :key="column.id"
          class="kanban-column"
          :style="{ borderTopColor: column.color || getStatusColor(column.status) }"
          @drop="handleDrop(column, $event)"
          @dragover="handleDragOver"
        >
          <!-- 列头 -->
          <div class="column-header">
            <div class="column-title-row">
              <span class="column-title">{{ column.name }}</span>
              <NTag size="small" round>{{ column.taskCount }}</NTag>
            </div>
          </div>

          <!-- 任务列表 -->
          <div class="column-body">
            <div
              v-for="task in boardData.tasks.filter(t => t.status === column.status)"
              :key="task.id"
              class="kanban-card"
              draggable="true"
              @dragstart="handleDragStart(task)"
              @dragend="handleDragEnd"
            >
              <!-- 优先级指示 -->
              <div
                v-if="task.priority"
                class="card-priority"
                :style="{ background: getPriorityColor(task.priority) }"
              ></div>

              <!-- 任务标题 -->
              <div class="card-title">{{ task.title }}</div>

              <!-- 标签 -->
              <div v-if="task.tags && task.tags.length > 0" class="card-tags">
                <NTag v-for="tag in task.tags" :key="tag" size="tiny">{{ tag }}</NTag>
              </div>

              <!-- 底部信息 -->
              <div class="card-footer">
                <div v-if="task.deadline" class="card-deadline">
                  <NIcon :component="TimeOutline" :size="12" aria-hidden="true" />
                  <span>{{ task.deadline }}</span>
                </div>

                <div v-if="task.assignee" class="card-assignee">
                  <NAvatar :size="20" :src="task.assignee.photo || '/image/touxiang.svg'" round />
                </div>
              </div>

              <!-- 子任务进度 -->
              <div v-if="task.subtasks" class="card-subtasks">
                <div class="subtask-progress">
                  <span class="subtask-text">{{ task.subtasks.completed }}/{{ task.subtasks.total }}</span>
                </div>
                <NTag size="tiny" :type="task.subtasks.completed === task.subtasks.total ? 'success' : 'info'">
                  子任务
                </NTag>
              </div>
            </div>

            <!-- 添加任务按钮 -->
            <div
              class="add-task-btn"
              role="button"
              tabindex="0"
              @click="handleAddTaskToColumn(column)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NIcon :component="AddOutline" :size="16" aria-hidden="true" />
              <span>添加任务</span>
            </div>
          </div>
        </div>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.task-kanban-view {
  padding: 16px;
  height: 100%;
  overflow-x: auto;
}

.kanban-toolbar {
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
  color: var(--text-1);
}

.toolbar-actions {
  display: flex;
  gap: 12px;
}

.kanban-empty {
  padding: 60px;
  text-align: center;
}

.kanban-board {
  display: flex;
  gap: 16px;
  min-height: calc(100vh - 200px);
}

.kanban-column {
  flex-shrink: 0;
  width: 280px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  border-top: 3px solid;
  display: flex;
  flex-direction: column;
}

.column-header {
  padding: 12px 16px;
}

.column-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.column-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.column-body {
  flex: 1;
  padding: 0 12px 12px;
  overflow-y: auto;
}

.kanban-card {
  position: relative;
  padding: 12px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  margin-bottom: 8px;
  cursor: grab;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.kanban-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  transform: translateY(-2px);
}

.kanban-card:active {
  cursor: grabbing;
}

.card-priority {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  border-radius: 8px 8px 0 0;
}

.card-title {
  font-size: 14px;
  color: var(--text-1);
  font-weight: 500;
  margin-bottom: 8px;
  line-height: 1.4;
}

.card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 8px;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-deadline {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-3);
}

.card-subtasks {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed var(--line-color);
}

.subtask-progress {
  font-size: 12px;
  color: var(--text-2);
}

.add-task-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 12px;
  background: transparent;
  border: 1px dashed var(--line-color);
  border-radius: 8px;
  color: var(--text-3);
  font-size: 13px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.add-task-btn:hover {
  background: rgb(var(--container-bg-color));
  color: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color));
}
</style>
