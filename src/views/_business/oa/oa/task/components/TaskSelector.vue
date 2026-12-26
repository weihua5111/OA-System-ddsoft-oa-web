<script setup lang="ts">
/**
 * 任务选择器组件
 * @author chenweihua
 * @description 多选任务选择器，支持搜索和分类
 */
import { computed, onMounted, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NEmpty,
  NIcon,
  NInput,
  NModal,
  NRadio,
  NRadioGroup,
  NScrollbar,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  NTree,
  useMessage
} from 'naive-ui';
import { CheckmarkCircleOutline, SearchOutline } from '@vicons/ionicons5';
import type { TaskStatus } from '@/service/api/oa';
import { type Task, fetchTaskList } from '../api';

const props = withDefaults(
  defineProps<{
    show: boolean;
    multiple?: boolean;
    projectId?: string;
    excludeIds?: string[];
  }>(),
  {
    multiple: true,
    excludeIds: () => []
  }
);

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'confirm', tasks: Task | Task[]): void;
}>();

const message = useMessage();

// 状态
const loading = ref(false);
const keyword = ref('');
const taskList = ref<Task[]>([]);
const selectedIds = ref<string[]>([]);
const selectedTasks = ref<Task[]>([]);
const activeTab = ref('all');
const expandedKeys = ref<string[]>([]);

// 加载任务列表
async function loadTasks() {
  loading.value = true;
  try {
    const { data, error } = await fetchTaskList({
      projectId: props.projectId,
      keyword: keyword.value || undefined,
      status: activeTab.value === 'all' ? undefined : (activeTab.value as unknown as TaskStatus)
    });

    if (error || !data) {
      taskList.value = [];
      return;
    }

    // 过滤排除的任务
    taskList.value = data.list.filter(task => !props.excludeIds.includes(task.id || ''));
  } catch (error) {
    message.error('加载任务列表失败');
  } finally {
    loading.value = false;
  }
}

// 搜索防抖
let searchTimer: ReturnType<typeof setTimeout> | null = null;
function handleSearch() {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    loadTasks();
  }, 300);
}

// 选中任务
function handleSelect(task: Task) {
  if (props.multiple) {
    const index = selectedIds.value.indexOf(task.id!);
    if (index > -1) {
      selectedIds.value.splice(index, 1);
    } else {
      selectedIds.value.push(task.id!);
    }
  } else {
    selectedIds.value = [task.id!];
  }
}

// 确认选择
function handleConfirm() {
  selectedTasks.value = taskList.value.filter(t => selectedIds.value.includes(t.id!));

  if (selectedTasks.value.length === 0) {
    message.warning('请选择任务');
    return;
  }

  emit('confirm', props.multiple ? selectedTasks.value : selectedTasks.value[0]);
  handleClose();
}

// 关闭弹窗
function handleClose() {
  emit('update:show', false);
  // 重置状态
  selectedIds.value = [];
  selectedTasks.value = [];
  keyword.value = '';
  activeTab.value = 'all';
}

// 全选
function handleSelectAll() {
  if (isAllSelected.value) {
    selectedIds.value = [];
  } else {
    selectedIds.value = taskList.value.map(t => t.id!);
  }
}

// 检查是否全选
const isAllSelected = computed(() => {
  if (taskList.value.length === 0) return false;
  return selectedIds.value.length === taskList.value.length;
});

// 是否选中
function isSelected(task: Task): boolean {
  return selectedIds.value.includes(task.id!);
}

// 监听弹窗显示
watch(
  () => props.show,
  val => {
    if (val) {
      loadTasks();
    }
  }
);
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    title="选择任务"
    :style="{ width: '800px', height: '600px' }"
    @update:show="emit('update:show', $event)"
  >
    <div class="task-selector">
      <!-- 搜索栏 -->
      <div class="selector-search">
        <NInput v-model:value="keyword" placeholder="搜索任务..." clearable @update:value="handleSearch">
          <template #prefix>
            <NIcon aria-hidden="true"><SearchOutline /></NIcon>
          </template>
        </NInput>
      </div>

      <!-- 状态标签 -->
      <NTabs v-model:value="activeTab" @update:value="loadTasks">
        <NTabPane name="all" tab="全部" />
        <NTabPane name="0" tab="待开始" />
        <NTabPane name="1" tab="进行中" />
        <NTabPane name="2" tab="已暂停" />
        <NTabPane name="3" tab="待验收" />
        <NTabPane name="9" tab="已完成" />
      </NTabs>

      <!-- 任务列表 -->
      <NScrollbar style="max-height: 400px">
        <NSpin :show="loading">
          <NEmpty v-if="taskList.length === 0" description="暂无任务" />

          <div v-else class="task-list">
            <div class="list-header">
              <NCheckbox
                :checked="isAllSelected"
                :indeterminate="selectedIds.length > 0 && !isAllSelected"
                @update:checked="handleSelectAll"
              >
                全选
              </NCheckbox>
              <span class="selected-count">已选择 {{ selectedIds.length }} 项</span>
            </div>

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
              <div class="item-checkbox">
                <NCheckbox :checked="isSelected(task)" />
              </div>
              <div class="item-content">
                <div class="item-title">
                  <span v-if="task.titleColor" class="color-dot" :style="{ backgroundColor: task.titleColor }"></span>
                  {{ task.title }}
                </div>
                <div class="item-meta">
                  <NTag
                    v-if="task.priority"
                    :type="task.priority >= 3 ? 'error' : task.priority >= 2 ? 'warning' : 'default'"
                    size="small"
                  >
                    {{ task.priority >= 3 ? '紧急' : task.priority >= 2 ? '重要' : '普通' }}
                  </NTag>
                  <span class="item-status">{{ task.statusName }}</span>
                </div>
              </div>
              <div v-if="isSelected(task)" class="item-check">
                <NIcon aria-hidden="true"><CheckmarkCircleOutline /></NIcon>
              </div>
            </div>
          </div>
        </NSpin>
      </NScrollbar>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" @click="handleConfirm">确定 ({{ selectedIds.length }})</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.task-selector {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.selector-search {
  margin-bottom: 16px;
}

.task-list {
  padding: 8px 0;
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
  margin-bottom: 8px;
}

.selected-count {
  font-size: 13px;
  color: var(--text-2);
}

.task-item {
  display: flex;
  align-items: center;
  padding: 12px;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.task-item:hover {
  background: var(--hover-bg-color);
}

.task-item.selected {
  background: rgb(var(--primary-color) / 0.06);
}

.item-checkbox {
  margin-right: 12px;
}

.item-content {
  flex: 1;
  min-width: 0;
}

.item-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 500;
  color: var(--text-1);
  margin-bottom: 4px;
}

.color-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.item-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}

.item-status {
  font-size: 12px;
  color: var(--text-3);
}

.item-check {
  margin-left: 12px;
}
</style>
