<script setup lang="ts">
/**
 * 任务看板视图组件
 * @author chenweihua
 * @description 任务看板视图，支持拖拽排序和状态切换
 */
import { computed, ref } from 'vue';
import { h } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NEmpty,
  NIcon,
  NPopconfirm,
  NScrollbar,
  NSpin,
  NTag,
  NTooltip,
  useMessage
} from 'naive-ui';
import { AddOutline, AlertCircleOutline, PersonOutline, PlayOutline, TimeOutline } from '@vicons/ionicons5';
import {
  type KanbanColumn,
  TASK_PRIORITY_MAP,
  TASK_STATUS_MAP,
  type Task,
  type TaskStatus,
  fetchTaskFinish,
  fetchTaskResume
} from '@/service/api/oa/task';
import { $t } from '@/locales';

const props = defineProps<{
  taskList: Task[];
  loading: boolean;
}>();

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'detail', id: string): void;
  (e: 'updateStatus', id: string, status: TaskStatus): void;
  (e: 'create'): void;
}>();

const message = useMessage();

// 模板静态属性里直接写含 “//” 的 URL、以及内联 TS 断言表达式，会触发当前 Volar 虚拟代码生成缺陷
// （v-for 别名 TS2304）；统一改为脚本常量/函数绑定，渲染与交互行为不变。
const DEFAULT_AVATAR_FALLBACK = 'https://07akioni.oss-cn-beijing.aliyuncs.com/07akioni.jpeg';

function handleCardKeydown(event: KeyboardEvent) {
  (event.currentTarget as HTMLElement).click();
}

// 看板列定义
const kanbanColumns = computed<KanbanColumn[]>(() => {
  const statuses: TaskStatus[] = [1, 2, 3, 4, 5, 9]; // 待分配、未开始、进行中、已超时、已完成、已暂停

  return statuses.map(status => {
    const statusInfo = TASK_STATUS_MAP.value[status as keyof typeof TASK_STATUS_MAP.value];
    const tasks = props.taskList.filter(t => t.status === status);

    return {
      status,
      label: statusInfo.label,
      color: statusInfo.color,
      tasks
    };
  });
});

// 拖拽状态
const draggingTask = ref<Task | null>(null);
const dragOverColumn = ref<TaskStatus | null>(null);

// 获取优先级标签类型
function getPriorityType(priority?: number): 'error' | 'warning' | 'info' | 'success' | 'default' {
  if (!priority) return 'default';
  if (priority >= 4) return 'error';
  if (priority >= 3) return 'warning';
  if (priority >= 2) return 'info';
  return 'default';
}

// 获取紧急程度颜色
function getEmergencyColor(emergenry?: string): string {
  if (!emergenry || emergenry === 'normal') return '#1890ff';
  const colorMap: Record<string, string> = {
    urgent: '#ff7a45',
    critical: '#f5212d'
  };
  return colorMap[emergenry] || '#1890ff';
}

// 获取紧急程度标签
function getEmergencyLabel(emergenry?: string): string {
  if (!emergenry || emergenry === 'normal') return '';
  const labelMap: Record<string, string> = {
    urgent: $t('oa.task.level.urgent'),
    critical: $t('oa.task.level.critical')
  };
  return labelMap[emergenry] || '';
}

// 是否已超时
function isOverdue(task: Task): boolean {
  if (!task.deadline) return false;
  return new Date(task.deadline) < new Date() && task.status !== 5;
}

// 开始拖拽
function handleDragStart(task: Task) {
  draggingTask.value = task;
}

// 拖拽进入列
function handleDragEnter(status: TaskStatus) {
  dragOverColumn.value = status;
}

// 拖拽离开列
function handleDragLeave() {
  dragOverColumn.value = null;
}

// 放置任务
function handleDrop(status: TaskStatus) {
  if (draggingTask.value && draggingTask.value.status !== status) {
    emit('updateStatus', draggingTask.value.id, status);
  }
  draggingTask.value = null;
  dragOverColumn.value = null;
}

// 拖拽结束
function handleDragEnd() {
  draggingTask.value = null;
  dragOverColumn.value = null;
}

// 点击任务
function handleTaskClick(task: Task) {
  emit('detail', task.id);
}

// 完成
async function handleFinish(task: Task, event: Event) {
  event.stopPropagation();
  try {
    await fetchTaskFinish(task.id);
    message.success($t('oa.task.status.completed'));
    emit('refresh');
  } catch {
    message.error($t('common.operationFailed'));
  }
}

// 启用
async function handleResume(task: Task, event: Event) {
  event.stopPropagation();
  try {
    await fetchTaskResume(task.id);
    message.success($t('oa.task.enabled'));
    emit('refresh');
  } catch {
    message.error($t('common.operationFailed'));
  }
}

// 新建
function handleCreate() {
  emit('create');
}
</script>

<template>
  <div class="task-kanban">
    <NScrollbar x-scrollable style="max-height: calc(100vh - 280px)">
      <div class="kanban-board">
        <div
          v-for="column in kanbanColumns"
          :key="column.status"
          class="kanban-column"
          :class="{ 'drag-over': dragOverColumn === column.status }"
          @dragenter="handleDragEnter(column.status)"
          @dragleave="handleDragLeave"
          @drop="handleDrop(column.status)"
        >
          <!-- 列头 -->
          <div class="column-header">
            <div class="column-title">
              <span class="column-dot" :style="{ backgroundColor: column.color }"></span>
              <span class="column-name">{{ column.label }}</span>
              <NTag size="small" round>{{ column.tasks.length }}</NTag>
            </div>
          </div>

          <!-- 任务列表 -->
          <div class="column-body">
            <NEmpty
              v-if="column.tasks.length === 0"
              :description="$t('oa.task.emptyList')"
              size="small"
              :style="{ marginTop: '40px' }"
            />

            <div
              v-for="task in column.tasks"
              :key="task.id"
              class="kanban-card"
              draggable="true"
              :class="{ 'is-dragging': draggingTask?.id === task.id }"
              role="button"
              tabindex="0"
              @dragstart="handleDragStart(task)"
              @dragend="handleDragEnd"
              @click="handleTaskClick(task)"
              @keydown.enter.prevent="handleCardKeydown"
              @keydown.space.prevent="handleCardKeydown"
            >
              <!-- 任务标题 -->
              <div class="card-title" :style="{ color: task.color || undefined }">
                {{ task.title }}
              </div>

              <!-- 标签 -->
              <div class="card-tags">
                <NTag size="tiny" :type="getPriorityType(task.priority)">P{{ task.priority || 3 }}</NTag>
                <NTag
                  v-if="task.emergenry && task.emergenry !== 'normal'"
                  size="tiny"
                  :bordered="false"
                  :color="{ color: getEmergencyColor(task.emergenry), textColor: '#fff' }"
                >
                  {{ getEmergencyLabel(task.emergenry) }}
                </NTag>
                <NTag v-if="task.type" size="tiny">
                  {{ task.type }}
                </NTag>
              </div>

              <!-- 截止时间 -->
              <div v-if="task.deadline" class="card-deadline" :class="{ 'is-overdue': isOverdue(task) }">
                <NIcon :component="TimeOutline" aria-hidden="true" />
                <span>{{ task.deadline }}</span>
                <NIcon v-if="isOverdue(task)" :component="AlertCircleOutline" class="overdue-icon" aria-hidden="true" />
              </div>

              <!-- 进度 -->
              <div v-if="task.workHour" class="card-workhour">
                <span class="workhour-label">{{ $t('oa.task.workHourTitle') }}:</span>
                <span class="workhour-value">{{ task.workHour }}h</span>
              </div>

              <!-- 负责人 -->
              <div class="card-footer">
                <NTooltip v-if="task.executor" placement="bottom">
                  <template #trigger>
                    <NAvatar
                      :src="task.executor?.photo"
                      :size="24"
                      round
                      :fallback-src="DEFAULT_AVATAR_FALLBACK"
                    />
                  </template>
                  {{ task.executor?.name }}
                </NTooltip>
                <div v-else class="no-executor">
                  <NIcon :component="PersonOutline" aria-hidden="true" />
                </div>

                <!-- 操作按钮 -->
                <NSpace :size="4">
                  <NPopconfirm v-if="task.status === 3" @positive-click="handleFinish(task, $event)">
                    <template #trigger>
                      <NButton size="tiny" quaternary circle :aria-label="$t('common.ariaLabel.confirm')" @click.stop>
                        <template #icon>
                          <Icon icon="ion:-checkmark-done-outline" aria-hidden="true" />
                        </template>
                      </NButton>
                    </template>
                    {{ $t('oa.task.confirmFinishTask') }}
                  </NPopconfirm>

                  <NPopconfirm v-if="task.status === 9" @positive-click="handleResume(task, $event)">
                    <template #trigger>
                      <NButton size="tiny" quaternary circle @click.stop>
                        <template #icon>
                          <NIcon aria-hidden="true"><PlayOutline /></NIcon>
                        </template>
                      </NButton>
                    </template>
                    {{ $t('oa.task.confirmEnableTask') }}
                  </NPopconfirm>
                </NSpace>
              </div>
            </div>

            <!-- 添加任务按钮 -->
            <div
              class="add-task-btn"
              role="button"
              tabindex="0"
              @click="handleCreate"
              @keydown.enter.prevent="handleCardKeydown"
              @keydown.space.prevent="handleCardKeydown"
            >
              <NIcon :component="AddOutline" aria-hidden="true" />
              <span>{{ $t('oa.task.addTask') }}</span>
            </div>
          </div>
        </div>
      </div>
    </NScrollbar>
  </div>
</template>

<style scoped>
.task-kanban {
  padding: 16px 0;
}

.kanban-board {
  display: flex;
  gap: 16px;
  min-width: min-content;
  padding-right: 16px;
}

.kanban-column {
  flex: 0 0 280px;
  min-height: 400px;
  max-height: calc(100vh - 320px);
  background: var(--hover-bg-color);
  border-radius: 8px;
  display: flex;
  flex-direction: column;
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
  box-shadow: inset 0 0 0 2px #1890ff;
}

.column-header {
  padding: 12px 16px;
  border-bottom: 2px solid;
  border-color: inherit;
}

.column-title {
  display: flex;
  align-items: center;
  gap: 8px;
}

.column-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.column-name {
  font-weight: 600;
  font-size: 14px;
}

.column-body {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.kanban-card {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 12px;
  cursor: grab;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
}

.kanban-card:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  transform: translateY(-2px);
}

.kanban-card.is-dragging {
  opacity: 0.5;
  cursor: grabbing;
}

.card-title {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  word-break: break-all;
}

.card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 8px;
}

.card-deadline {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 8px;
}

.card-deadline.is-overdue {
  color: #f5212d;
}

.overdue-icon {
  font-size: 14px;
}

.card-workhour {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 8px;
}

.workhour-label {
  color: var(--text-3);
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.no-executor {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--fill-3);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3);
}

.add-task-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 12px;
  border: 1px dashed var(--line-color);
  border-radius: 8px;
  color: var(--text-3);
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
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
  background: #f0f9ff;
}

/* 列边框颜色 */
.kanban-column:nth-child(1) {
  border-color: #838383;
} /* 待分配 */
.kanban-column:nth-child(2) {
  border-color: #000;
} /* 未开始 */
.kanban-column:nth-child(3) {
  border-color: #6400ff;
} /* 进行中 */
.kanban-column:nth-child(4) {
  border-color: #f5212d;
} /* 已超时 */
.kanban-column:nth-child(5) {
  border-color: #45c500;
} /* 已完成 */
.kanban-column:nth-child(6) {
  border-color: #ffa500;
} /* 已暂停 */
</style>
