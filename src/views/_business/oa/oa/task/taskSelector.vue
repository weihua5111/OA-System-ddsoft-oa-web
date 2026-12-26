<script setup lang="ts">
/**
 * 任务选择器组件
 * @author chenweihua
 * @description 支持单选/多选的任务选择器组件
 */
import { computed, onMounted, ref } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NCheckbox,
  NEmpty,
  NIcon,
  NInput,
  NModal,
  NScrollbar,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NTree,
  useMessage
} from 'naive-ui';
import { CheckmarkCircleOutline, SearchOutline } from '@vicons/ionicons5';
import type { TaskStatus } from '@/service/api/oa';
import { type Task, type TaskTreeNode, fetchTaskList, fetchTaskTree } from './api';

const props = defineProps<{
  show: boolean;
  multiple?: boolean;
  selectedIds?: string[];
}>();

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'confirm', tasks: Task | Task[]): void;
}>();

/** 任务状态文案（含 0=全部，便于按 TaskStatus 完整索引） */
const TASK_STATUS_TEXT: Record<TaskStatus, string> = {
  0: '全部',
  1: '待分配',
  2: '未开始',
  3: '进行中',
  4: '已超时',
  5: '已完成',
  9: '已暂停'
};

const message = useMessage();

// 状态
const loading = ref(false);
const taskList = ref<Task[]>([]);
const treeData = ref<TaskTreeNode[]>([]);
const selectedTask = ref<Task[]>([]);
const searchKeyword = ref('');
const searchStatus = ref<TaskStatus | undefined>(undefined);

// 加载任务列表
async function loadTaskList() {
  loading.value = true;
  try {
    const { data, error } = await fetchTaskList({
      status: searchStatus.value,
      pageNo: 1,
      pageSize: 100
    });
    taskList.value = error || !data ? [] : data.list;

    // 如果有预选的 ids，设置选中状态
    if (props.selectedIds && props.selectedIds.length > 0) {
      selectedTask.value = taskList.value.filter(t => props.selectedIds!.includes(t.id));
    }
  } catch (error) {
    message.error('加载任务列表失败');
  } finally {
    loading.value = false;
  }
}

// 加载任务树
async function loadTaskTree() {
  try {
    const { data, error } = await fetchTaskTree();
    if (!error && data) {
      treeData.value = data;
    }
  } catch (error) {
    console.error('加载任务树失败:', error);
  }
}

// 搜索
let searchTimer: ReturnType<typeof setTimeout> | null = null;
async function handleSearch() {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(async () => {
    loading.value = true;
    try {
      const { data, error } = await fetchTaskList({
        title: searchKeyword.value || undefined,
        status: searchStatus.value,
        pageNo: 1,
        pageSize: 100
      });
      taskList.value = error || !data ? [] : data.list;
    } catch (error) {
      message.error('搜索失败');
    } finally {
      loading.value = false;
    }
  }, 300);
}

// 选择任务
function handleSelect(task: Task) {
  if (props.multiple) {
    const index = selectedTask.value.findIndex(t => t.id === task.id);
    if (index > -1) {
      selectedTask.value.splice(index, 1);
    } else {
      selectedTask.value.push(task);
    }
  } else {
    selectedTask.value = [task];
  }
}

// 取消选择
function handleDeselect(task: Task) {
  selectedTask.value = selectedTask.value.filter(t => t.id !== task.id);
}

// 确认选择
function handleConfirm() {
  if (selectedTask.value.length === 0) {
    message.warning('请选择任务');
    return;
  }
  if (props.multiple) {
    emit('confirm', selectedTask.value);
  } else {
    emit('confirm', selectedTask.value[0]);
  }
  emit('update:show', false);
}

// 关闭
function handleClose() {
  emit('update:show', false);
}

// 清空选择
function handleClear() {
  selectedTask.value = [];
}

// 状态选项
const statusOptions = [
  { label: '全部状态', value: undefined },
  { label: '待分配', value: 1 },
  { label: '未开始', value: 2 },
  { label: '进行中', value: 3 },
  { label: '已超时', value: 4 },
  { label: '已完成', value: 5 },
  { label: '已暂停', value: 9 }
];

// 是否选中
function isSelected(task: Task): boolean {
  return selectedTask.value.some(t => t.id === task.id);
}

// 监听 show 变化
onMounted(() => {
  if (props.show) {
    loadTaskList();
    loadTaskTree();
  }
});
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="multiple ? '选择任务（多选）' : '选择任务'"
    :style="{ width: '800px', maxHeight: '80vh' }"
    @update:show="emit('update:show', $event)"
  >
    <div class="task-selector">
      <!-- 已选择的任务 -->
      <div v-if="selectedTask.length > 0" class="selected-tasks">
        <div class="selected-header">
          <span>已选择 ({{ selectedTask.length }})</span>
          <NButton text size="small" @click="handleClear">清空</NButton>
        </div>
        <div class="selected-list">
          <NTag v-for="task in selectedTask" :key="task.id" closable @close="handleDeselect(task)">
            {{ task.title }}
          </NTag>
        </div>
      </div>

      <!-- 搜索栏 -->
      <div class="search-bar">
        <NInput v-model:value="searchKeyword" placeholder="搜索任务名称..." clearable @update:value="handleSearch">
          <template #prefix>
            <NIcon aria-hidden="true"><SearchOutline /></NIcon>
          </template>
        </NInput>
        <NSelect
          v-model:value="searchStatus"
          :options="statusOptions"
          placeholder="状态筛选"
          clearable
          style="width: 140px"
          @update:value="handleSearch"
        />
      </div>

      <!-- 任务列表 -->
      <NScrollbar style="max-height: 400px">
        <NSpin :show="loading">
          <NEmpty v-if="taskList.length === 0 && !loading" description="暂无任务" />

          <div v-else class="task-list">
            <div
              v-for="task in taskList"
              :key="task.id"
              class="task-item"
              :class="{ selected: isSelected(task) }"
              role="button"
              tabindex="0"
              @click="handleSelect(task)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="task-checkbox">
                <NCheckbox :checked="isSelected(task)" />
              </div>
              <div class="task-content">
                <div class="task-title">
                  <span class="task-title-text" :style="{ color: task.color }">{{ task.title }}</span>
                  <NTag
                    v-if="task.emergenry !== 'normal'"
                    size="tiny"
                    :type="task.emergenry === 'urgent' ? 'warning' : 'error'"
                  >
                    {{ task.emergenry === 'urgent' ? '紧急' : '非常紧急' }}
                  </NTag>
                </div>
                <div class="task-meta">
                  <span class="task-no">{{ task.taskNo }}</span>
                  <span v-if="task.executor" class="task-executor">
                    <NAvatar :src="task.executor.photo" :size="16" round />
                    {{ task.executor.name }}
                  </span>
                  <span class="task-status" :class="'status-' + task.status">
                    {{ TASK_STATUS_TEXT[task.status] }}
                  </span>
                </div>
              </div>
              <NIcon
                v-if="isSelected(task)"
                :component="CheckmarkCircleOutline"
                class="check-icon"
                aria-hidden="true"
              />
            </div>
          </div>
        </NSpin>
      </NScrollbar>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" @click="handleConfirm">确认</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.task-selector {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.selected-tasks {
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.selected-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--text-2);
}

.selected-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.search-bar {
  display: flex;
  gap: 12px;
  align-items: center;
}

.task-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.task-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  border: 1px solid transparent;
}

.task-item:hover {
  background: var(--hover-bg-color);
}

.task-item.selected {
  background: rgb(var(--primary-color) / 0.06);
  border-color: rgb(var(--primary-color));
}

.task-checkbox {
  flex-shrink: 0;
}

.task-content {
  flex: 1;
  min-width: 0;
}

.task-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.task-title-text {
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: var(--text-3);
}

.task-no {
  color: var(--text-2);
}

.task-executor {
  display: flex;
  align-items: center;
  gap: 4px;
}

.task-status {
  padding: 2px 6px;
  border-radius: 3px;
  font-size: 11px;
}

.task-status.status-1 {
  background: #fff7e6;
  color: #fa8c16;
}
.task-status.status-2 {
  background: var(--hover-bg-color);
  color: var(--text-3);
}
.task-status.status-3 {
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
}
.task-status.status-4 {
  background: #fff1f0;
  color: #f5212d;
}
.task-status.status-5 {
  background: #f6ffed;
  color: #52c41a;
}
.task-status.status-9 {
  background: #fff7e6;
  color: #fa8c16;
}

.check-icon {
  color: rgb(var(--primary-color));
  font-size: 20px;
  flex-shrink: 0;
}
</style>
