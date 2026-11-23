<script setup lang="ts">
/**
 * 项目看板视图组件
 * FlowEngine Reborn 前端项目
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NDropdown,
  NEmpty,
  NIcon,
  NPopconfirm,
  NProgress,
  NSpin,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import { AddOutline, CheckmarkCircleOutline, PersonOutline, TimeOutline } from '@vicons/ionicons5';
import { useI18n } from 'vue-i18n';
import type { KanbanColumn, KanbanTask, Project, ProjectStatus } from '../types';
import { PROJECT_STATUS_MAP } from '../types';
import {
  fetchKanbanColumnCreate,
  fetchKanbanMoveTask,
  fetchProjectKanbanData,
  fetchProjectTaskList,
  fetchTaskUpdateStatus
} from '../api';

const props = defineProps<{
  projectId?: string;
}>();

const emit = defineEmits<{
  (e: 'open-detail', project: Project): void;
}>();

const message = useMessage();
const dialog = useDialog();
const { t } = useI18n();

/** 看板数据 */
const loading = ref(false);
const columns = ref<KanbanColumn[]>([]);
const tasksMap = ref<Record<string, KanbanTask[]>>({});

/** 默认列配置 */
const defaultColumns: KanbanColumn[] = [
  { id: 'planning', projectId: '', name: '规划中', status: 'planning', sort: 1, taskCount: 0, color: '#faad14' },
  { id: 'inProgress', projectId: '', name: '进行中', status: 'inProgress', sort: 2, taskCount: 0, color: '#1890ff' },
  { id: 'completed', projectId: '', name: '已完成', status: 'completed', sort: 3, taskCount: 0, color: '#52c41a' },
  { id: 'suspended', projectId: '', name: '已暂停', status: 'suspended', sort: 4, taskCount: 0, color: '#8c8c8c' }
];

/** 拖拽相关 */
const draggedTask = ref<KanbanTask | null>(null);
const dragOverColumn = ref<string | null>(null);

/** 加载看板数据 */
async function loadKanbanData() {
  loading.value = true;
  try {
    const res = await fetchProjectKanbanData(props.projectId);
    if (res.data?.data) {
      const data = res.data.data;
      columns.value = data.columns?.length ? data.columns : defaultColumns;

      // 按列分组任务
      const taskMap: Record<string, KanbanTask[]> = {};
      columns.value.forEach(col => {
        taskMap[col.id] = [];
      });

      if (data.tasks) {
        data.tasks.forEach((task: KanbanTask) => {
          const columnId = task.columnId || task.status;
          if (taskMap[columnId]) {
            taskMap[columnId].push(task);
          }
        });
      }

      tasksMap.value = taskMap;

      // 更新列任务数
      columns.value.forEach(col => {
        col.taskCount = taskMap[col.id]?.length || 0;
      });
    } else {
      // 使用默认列
      columns.value = defaultColumns.map(col => ({
        ...col,
        projectId: props.projectId || ''
      }));
      tasksMap.value = {};
      columns.value.forEach(col => {
        tasksMap.value[col.id] = [];
      });
    }
  } catch (error) {
    message.error('加载看板数据失败');
    console.error('Load kanban data error:', error);
    columns.value = defaultColumns.map(col => ({
      ...col,
      projectId: props.projectId || ''
    }));
  } finally {
    loading.value = false;
  }
}

/** 加载列任务 */
async function loadColumnTasks(columnId: string) {
  if (!props.projectId) return;

  try {
    const res = await fetchProjectTaskList(props.projectId, { pageSize: 100 });
    if (res.data?.data) {
      const tasks = res.data.data.list || [];
      const status = columns.value.find(c => c.id === columnId)?.status;
      const filteredTasks = status ? tasks.filter((t: KanbanTask) => t.status === status) : tasks;
      tasksMap.value[columnId] = filteredTasks;
    }
  } catch (error) {
    console.error('Load column tasks error:', error);
  }
}

/** 拖拽开始 */
function handleDragStart(e: DragEvent, task: KanbanTask) {
  draggedTask.value = task;
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', task.id);
  }
}

/** 拖拽结束 */
function handleDragEnd() {
  draggedTask.value = null;
  dragOverColumn.value = null;
}

/** 拖拽经过列 */
function handleDragOver(e: DragEvent, columnId: string) {
  e.preventDefault();
  dragOverColumn.value = columnId;
}

/** 拖拽离开列 */
function handleDragLeave() {
  dragOverColumn.value = null;
}

/** 放置到列 */
async function handleDrop(e: DragEvent, columnId: string) {
  e.preventDefault();
  dragOverColumn.value = null;

  if (!draggedTask.value || !props.projectId) return;

  const task = draggedTask.value;
  const targetColumn = columns.value.find(c => c.id === columnId);

  if (!targetColumn) return;

  // 更新任务状态
  try {
    await fetchTaskUpdateStatus(task.id, targetColumn.status);

    // 更新本地数据
    const sourceColumnId = task.columnId || task.status;
    if (sourceColumnId !== columnId) {
      // 从原列移除
      const sourceTasks = tasksMap.value[sourceColumnId] || [];
      tasksMap.value[sourceColumnId] = sourceTasks.filter(t => t.id !== task.id);

      // 添加到新列
      const targetTasks = tasksMap.value[columnId] || [];
      tasksMap.value[columnId] = [...targetTasks, { ...task, status: targetColumn.status, columnId }];

      // 更新列任务数
      updateColumnTaskCounts();
    }

    message.success(`任务已移动到"${targetColumn.name}"`);
  } catch (error) {
    message.error('移动任务失败');
    console.error('Move task error:', error);
  }
}

/** 更新列任务计数 */
function updateColumnTaskCounts() {
  columns.value.forEach(col => {
    col.taskCount = tasksMap.value[col.id]?.length || 0;
  });
}

/** 获取列的任务 */
function getColumnTasks(columnId: string): KanbanTask[] {
  return tasksMap.value[columnId] || [];
}

/** 获取状态颜色 */
function getStatusColor(status: ProjectStatus): string {
  return PROJECT_STATUS_MAP[status]?.color || 'default';
}

/** 任务操作菜单 */
function getTaskActions(task: KanbanTask) {
  return [
    { label: '查看详情', key: 'view' },
    { label: '编辑任务', key: 'edit' },
    { type: 'divider', key: 'd1' },
    { label: '标记完成', key: 'complete', show: task.status !== 'completed' },
    { label: '标记暂停', key: 'suspend', show: task.status !== 'suspended' },
    { label: '标记进行中', key: 'resume', show: task.status !== 'inProgress' },
    { type: 'divider', key: 'd2' },
    { label: '删除任务', key: 'delete' }
  ].filter(item => item.show !== false);
}

/** 处理任务操作 */
async function handleTaskAction(key: string, task: KanbanTask) {
  switch (key) {
    case 'view':
      emit('open-detail', { id: task.id, name: task.title, status: task.status } as Project);
      break;
    case 'complete':
      try {
        await fetchTaskUpdateStatus(task.id, 'completed');
        await loadKanbanData();
        message.success('任务已完成');
      } catch {
        message.error('操作失败');
      }
      break;
    case 'suspend':
      try {
        await fetchTaskUpdateStatus(task.id, 'suspended');
        await loadKanbanData();
        message.success('任务已暂停');
      } catch {
        message.error('操作失败');
      }
      break;
    case 'resume':
      try {
        await fetchTaskUpdateStatus(task.id, 'inProgress');
        await loadKanbanData();
        message.success('任务进行中');
      } catch {
        message.error('操作失败');
      }
      break;
    case 'delete':
      dialog.warning({
        title: '确认删除',
        content: `确定要删除任务"${task.title}"吗？`,
        positiveText: '确认删除',
        negativeText: '取消',
        onPositiveClick: async () => {
          // 删除任务逻辑
          message.success('任务已删除');
          await loadKanbanData();
        }
      });
      break;
  }
}

/** 添加新列 */
function handleAddColumn() {
  // TODO: 实现添加自定义列
  message.info('添加列功能开发中');
}

/** 监听项目ID变化 */
watch(
  () => props.projectId,
  () => {
    loadKanbanData();
  },
  { immediate: true }
);

/** 生命周期 */
onMounted(() => {
  loadKanbanData();
});
</script>

<template>
  <div class="project-kanban">
    <NSpin :show="loading">
      <div class="kanban-board">
        <!-- 看板列 -->
        <div
          v-for="column in columns"
          :key="column.id"
          class="kanban-column"
          :class="{ 'drag-over': dragOverColumn === column.id }"
          @dragover="handleDragOver($event, column.id)"
          @dragleave="handleDragLeave"
          @drop="handleDrop($event, column.id)"
        >
          <!-- 列头 -->
          <div class="column-header">
            <div class="column-title">
              <span class="column-color" :style="{ backgroundColor: column.color }"></span>
              <span class="column-name">{{ column.name }}</span>
              <NTag size="small" round>{{ column.taskCount }}</NTag>
            </div>
            <NDropdown
              trigger="click"
              :options="[
                { label: '添加任务', key: 'add' },
                { label: '编辑列', key: 'edit' },
                { label: '删除列', key: 'delete' }
              ]"
              @select="key => key === 'add' && message.info('添加任务')"
            >
              <NButton quaternary size="small" :aria-label="$t('common.ariaLabel.more')">
                <template #icon>
                  <Icon icon="ion:-ellipsis-horizontal-outline" aria-hidden="true" />
                </template>
              </NButton>
            </NDropdown>
          </div>

          <!-- 任务列表 -->
          <div class="column-tasks">
            <div
              v-for="task in getColumnTasks(column.id)"
              :key="task.id"
              class="kanban-task"
              draggable="true"
              @dragstart="handleDragStart($event, task)"
              @dragend="handleDragEnd"
            >
              <!-- 任务颜色标签 -->
              <div v-if="task.color" class="task-color-bar" :style="{ backgroundColor: task.color }"></div>

              <!-- 任务内容 -->
              <div class="task-content">
                <div class="task-title">{{ task.title }}</div>

                <!-- 任务标签 -->
                <div v-if="task.tags?.length" class="task-tags">
                  <NTag v-for="tag in task.tags.slice(0, 2)" :key="tag" size="small">
                    {{ tag }}
                  </NTag>
                </div>

                <!-- 任务信息 -->
                <div class="task-meta">
                  <!-- 优先级 -->
                  <NTag
                    v-if="task.priority"
                    size="small"
                    :type="task.priority <= 2 ? 'error' : task.priority <= 3 ? 'warning' : 'default'"
                  >
                    P{{ task.priority }}
                  </NTag>

                  <!-- 截止日期 -->
                  <span v-if="task.deadline" class="task-deadline">
                    <NIcon aria-hidden="true"><TimeOutline /></NIcon>
                    {{ task.deadline }}
                  </span>

                  <!-- 子任务进度 -->
                  <span v-if="task.subtasks" class="task-subtasks">
                    <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
                    {{ task.subtasks.completed }}/{{ task.subtasks.total }}
                  </span>
                </div>

                <!-- 任务底部 -->
                <div class="task-footer">
                  <!-- 负责人 -->
                  <NAvatar v-if="task.assignee" :size="24" :src="task.assignee.photo" round>
                    {{ task.assignee.name?.charAt(0) }}
                  </NAvatar>
                  <div v-else class="task-unassigned">
                    <NIcon aria-hidden="true"><PersonOutline /></NIcon>
                  </div>

                  <!-- 任务统计 -->
                  <div class="task-stats">
                    <span v-if="task.comments" class="task-stat">
                      <Icon icon="ion:-chatbox-ellipses-outline" aria-hidden="true" />
                      {{ task.comments }}
                    </span>
                    <span v-if="task.attachments" class="task-stat">
                      <Icon icon="ion:-attach-outline" aria-hidden="true" />
                      {{ task.attachments }}
                    </span>
                  </div>
                </div>
              </div>

              <!-- 操作菜单 -->
              <NDropdown trigger="click" :options="getTaskActions(task)" @select="key => handleTaskAction(key, task)">
                <NButton
                  quaternary
                  size="tiny"
                  class="task-action"
                  :aria-label="$t('common.ariaLabel.more')"
                  @click.stop
                >
                  <template #icon>
                    <Icon icon="ion:-ellipsis-horizontal-outline" aria-hidden="true" />
                  </template>
                </NButton>
              </NDropdown>
            </div>

            <!-- 空状态 -->
            <NEmpty v-if="getColumnTasks(column.id).length === 0" description="暂无任务" size="small" />

            <!-- 添加任务 -->
            <NButton quaternary block class="add-task-btn" @click="message.info('添加任务功能')">
              <template #icon>
                <NIcon aria-hidden="true"><AddOutline /></NIcon>
              </template>
              添加任务
            </NButton>
          </div>
        </div>

        <!-- 添加列 -->
        <div
          class="kanban-column add-column"
          role="button"
          tabindex="0"
          @click="handleAddColumn"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <NIcon size="24" color="#8c8c8c" aria-hidden="true" />
          <span>添加列</span>
        </div>
      </div>
    </NSpin>

    <!-- 无数据提示 -->
    <div v-if="!loading && columns.length === 0" class="kanban-empty">
      <NEmpty description="暂无看板数据">
        <template #extra>
          <NButton type="primary" @click="message.info('请先选择一个项目')">创建看板</NButton>
        </template>
      </NEmpty>
    </div>
  </div>
</template>

<style scoped>
.project-kanban {
  min-height: 500px;
  padding: 8px 0;
}

.kanban-board {
  display: flex;
  gap: 16px;
  overflow-x: auto;
  padding: 8px;
  min-height: 500px;
}

.kanban-column {
  flex: 0 0 300px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 280px);
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.kanban-column.drag-over {
  background: rgb(var(--primary-color) / 0.06);
  border: 2px dashed rgb(var(--primary-color));
}

.column-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  border-bottom: 1px solid var(--line-color);
}

.column-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.column-color {
  width: 12px;
  height: 12px;
  border-radius: 3px;
}

.column-name {
  font-weight: 600;
  font-size: 14px;
}

.column-tasks {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.kanban-task {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 12px;
  cursor: grab;
  position: relative;
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.kanban-task:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
  transform: translateY(-2px);
}

.kanban-task:active {
  cursor: grabbing;
}

.task-color-bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  border-radius: 8px 8px 0 0;
}

.task-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.task-title {
  font-size: 14px;
  font-weight: 500;
  color: #262626;
  line-height: 1.5;
  word-break: break-word;
}

.task-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.task-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.task-deadline,
.task-subtasks {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-3);
}

.task-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 4px;
}

.task-unassigned {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--fill-3);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
}

.task-stats {
  display: flex;
  gap: 8px;
}

.task-stat {
  display: flex;
  align-items: center;
  gap: 2px;
  font-size: 12px;
  color: var(--text-3);
}

.task-action {
  position: absolute;
  top: 8px;
  right: 4px;
  opacity: 0;
  transition: opacity 0.2s;
}

.kanban-task:hover .task-action {
  opacity: 1;
}

.add-task-btn {
  margin-top: auto;
  color: var(--text-3);
}

.add-task-btn:hover {
  color: rgb(var(--primary-color));
}

.add-column {
  flex: 0 0 120px;
  background: transparent;
  border: 2px dashed var(--line-color);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.add-column:hover {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
}

.kanban-empty {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 400px;
}
</style>
