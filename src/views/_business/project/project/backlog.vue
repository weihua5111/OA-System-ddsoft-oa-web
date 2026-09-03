<script setup lang="ts">
/**
 * 待办事项视图
 * j前端参考: backlog.vue, dataBacklog.vue
 * 
 * 功能说明：
 * 1. 待办事项列表（支持任务状态筛选）
 * 2. 事项添加、编辑、完成、删除
 * 3. 任务分类（我负责的、我参与的、全部）
 * 4. 优先级排序
 */
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { 
  NCard, NButton, NIcon, NCheckbox, NEmpty, NSpin, 
  useMessage, NTag, NInput, NSelect, NPopconfirm,
  NTabs, NTabPane, NBadge, NModal, NForm, NFormItem,
  NDropdown, NScrollbar
} from 'naive-ui';
import type { DropdownOption } from 'naive-ui';
;
import { fetchTaskList, finishTask, saveTask, deleteTask } from '@/service/api/project';
import type { Task, TaskQuery } from '@/types/api/project';

const router = useRouter();
const message = useMessage();

const loading = ref(false);
const submitting = ref(false);

// 待办数据
const todos = ref<Task[]>([]);
const total = ref(0);

// 筛选
const filterTab = ref('responsible');
const filterOptions = [
  { label: '我负责的', value: 'responsible' },
  { label: '我参与的', value: 'participate' },
  { label: '全部任务', value: 'all' }
];
const statusFilter = ref('ongoing');
const statusOptions = [
  { label: '全部', value: '' },
  { label: '未开始', value: 'unstarted' },
  { label: '进行中', value: 'ongoing' },
  { label: '已完成', value: 'completed' },
  { label: '已超时', value: 'timeout' }
];

// 新建待办弹窗
const showAddModal = ref(false);
const newTodoForm = ref({
  title: '',
  description: '',
  priority: 'medium' as 'high' | 'medium' | 'low',
  deadline: '',
  executorId: undefined as number | undefined
});

// 计算属性
const ongoingTodos = computed(() => todos.value.filter(t => t.status !== 'completed'));
const completedTodos = computed(() => todos.value.filter(t => t.status === 'completed'));
const urgentTodos = computed(() => todos.value.filter(t => t.priority === 'high' && t.status !== 'completed'));

// 获取状态类型
function getStatusType(status: string | undefined): 'default' | 'info' | 'success' | 'warning' | 'error' {
  const map: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
    'unstarted': 'default',
    'ongoing': 'info',
    'completed': 'success',
    'timeout': 'error'
  };
  return map[status || ''] || 'default';
}

function getStatusText(status: string | undefined): string {
  const map: Record<string, string> = {
    'unstarted': '未开始',
    'ongoing': '进行中',
    'completed': '已完成',
    'timeout': '已超时'
  };
  return map[status || ''] || status || '未知';
}

function getPriorityColor(priority: string | undefined): string {
  const map: Record<string, string> = {
    high: '#d03050',
    medium: '#f0a020',
    low: '#18a058'
  };
  return map[priority || ''] || '#909399';
}

function getPriorityText(priority: string | undefined): string {
  const map: Record<string, string> = {
    high: '紧急',
    medium: '一般',
    low: '低'
  };
  return map[priority || ''] || priority || '';
}

// 加载待办列表
async function loadTodos() {
  loading.value = true;
  
  try {
    const params: TaskQuery = {
      status: statusFilter.value || undefined,
      joinType: filterTab.value === 'all' ? undefined : filterTab.value,
      page: 1,
      pageSize: 100
    };
    
    const res = await fetchTaskList(params);
    if (res?.data) {
      todos.value = res.data;
      total.value = res.data.length;
    }
  } catch (error) {
    console.error('加载待办列表失败:', error);
    message.error('加载待办列表失败');
  } finally {
    loading.value = false;
  }
}

// 切换完成状态
async function toggleComplete(todo: Task) {
  try {
    if (todo.status !== 'completed') {
      await finishTask(todo.id);
      message.success('任务已完成');
    } else {
      await saveTask({ id: todo.id, status: 'ongoing' } as Partial<Task>);
      message.success('任务已恢复');
    }
    await loadTodos();
  } catch (error) {
    console.error('操作失败:', error);
    message.error('操作失败');
  }
}

// 添加待办
function openAddModal() {
  newTodoForm.value = {
    title: '',
    description: '',
    priority: 'medium',
    deadline: '',
    executorId: undefined
  };
  showAddModal.value = true;
}

async function handleAddTodo() {
  if (!newTodoForm.value.title.trim()) {
    message.warning('请输入任务标题');
    return;
  }
  
  submitting.value = true;
  
  try {
    await saveTask({
      title: newTodoForm.value.title,
      description: newTodoForm.value.description,
      priority: newTodoForm.value.priority,
      deadline: newTodoForm.value.deadline,
      status: 'unstarted'
    } as Partial<Task>);
    
    message.success('添加成功');
    showAddModal.value = false;
    await loadTodos();
  } catch (error) {
    console.error('添加失败:', error);
    message.error('添加失败');
  } finally {
    submitting.value = false;
  }
}

// 删除待办
async function handleDeleteTodo(todo: Task) {
  try {
    await deleteTask(todo.id);
    message.success('删除成功');
    await loadTodos();
  } catch (error) {
    console.error('删除失败:', error);
    message.error('删除失败');
  }
}

// 查看详情
function handleViewDetail(todo: Task) {
  router.push(`/project/task/${todo.id}`);
}

// 刷新
function handleRefresh() {
  loadTodos();
  message.success('刷新成功');
}

// 下拉操作菜单
function getActionMenu(todo: Task): DropdownOption[] {
  return [
    { label: '查看详情', key: 'view', icon: () => h(NIcon, null, { component: EllipsisVerticalOutline }) },
    { label: '编辑任务', key: 'edit', icon: () => h(NIcon, null, { component: CreateOutline }) },
    { type: 'divider', key: 'd1' },
    { label: '删除任务', key: 'delete', icon: () => h(NIcon, null, { component: TrashOutline }) }
  ];
}

function handleAction(key: string, todo: Task) {
  switch (key) {
    case 'view':
      handleViewDetail(todo);
      break;
    case 'edit':
      message.info('编辑功能开发中');
      break;
    case 'delete':
      handleDeleteTodo(todo);
      break;
  }
}

onMounted(() => {
  loadTodos();
});
</script>

<template>
  <div class="backlog-view">
    <!-- 页面头部 -->
    <div class="page-header">
      <div class="header-left">
        <h2>待办事项</h2>
        <NTag type="info">{{ total }} 项任务</NTag>
        <NTag v-if="urgentTodos.length > 0" type="error">
          {{ urgentTodos.length }} 项紧急
        </NTag>
      </div>
      <div class="header-actions">
        <NButton @click="handleRefresh">
          <template #icon>
            <NIcon :component="RefreshOutline" aria-hidden="true" />
          </template>
          刷新
        </NButton>
        <NButton type="primary" @click="openAddModal">
          <template #icon>
            <NIcon :component="AddOutline" aria-hidden="true" />
          </template>
          新建待办
        </NButton>
      </div>
    </div>

    <!-- 筛选栏 -->
    <NCard :bordered="false" style="border-radius: 8px; margin-bottom: 16px;">
      <div class="filter-bar">
        <NTabs v-model:value="filterTab" type="line" @update:value="loadTodos">
          <NTabPane name="responsible" tab="我负责的" />
          <NTabPane name="participate" tab="我参与的" />
          <NTabPane name="all" tab="全部任务" />
        </NTabs>
        <NSelect
          v-model:value="statusFilter"
          :options="statusOptions"
          placeholder="筛选状态"
          clearable
          style="width: 140px;"
          @update:value="loadTodos"
        />
      </div>
    </NCard>

    <!-- 待办列表 -->
    <NCard :bordered="false" style="border-radius: 8px;">
      <NSpin :show="loading">
        <NEmpty v-if="!loading && todos.length === 0" description="暂无待办事项" />
        
        <NScrollbar v-else style="max-height: calc(100vh - 300px);">
          <!-- 进行中任务 -->
          <div v-if="ongoingTodos.length > 0" class="todo-section">
            <div class="section-header">
              <span class="section-title">进行中</span>
              <NTag size="small">{{ ongoingTodos.length }}</NTag>
            </div>
            
            <div class="todo-list">
              <div 
                v-for="todo in ongoingTodos" 
                :key="todo.id"
                class="todo-item"
              >
                <div class="todo-main">
                  <NCheckbox 
                    :checked="todo.status === 'completed'"
                    @update:checked="toggleComplete(todo)"
                  />
                  <div class="todo-content" @click="handleViewDetail(todo)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                    <div class="todo-title-row">
                      <span class="todo-title">{{ todo.title }}</span>
                      <NTag 
                        v-if="todo.priority === 'high'" 
                        type="error" 
                        size="small"
                      >
                        紧急
                      </NTag>
                    </div>
                    <div class="todo-meta">
                      <span v-if="todo.projectName" class="meta-item">
                        <NIcon :component="EllipsisVerticalOutline" :size="12" aria-hidden="true" />
                        {{ todo.projectName }}
                      </span>
                      <span v-if="todo.deadline" class="meta-item deadline" :class="{ overdue: todo.status === 'timeout' }">
                        <NIcon :component="TimeOutline" :size="12" aria-hidden="true" />
                        {{ todo.deadline }}
                      </span>
                      <span v-if="todo.responsibleUser" class="meta-item">
                        {{ todo.responsibleUser.name }}
                      </span>
                    </div>
                  </div>
                </div>
                <NDropdown 
                  :options="getActionMenu(todo)" 
                  @select="(key) => handleAction(key, todo)"
                  trigger="click"
                >
                  <NButton quaternary circle size="small">
                    <template #icon>
                      <NIcon :component="EllipsisVerticalOutline" aria-hidden="true" />
                    </template>
                  </NButton>
                </NDropdown>
              </div>
            </div>
          </div>

          <!-- 已完成任务 -->
          <div v-if="completedTodos.length > 0" class="todo-section completed-section">
            <div class="section-header">
              <span class="section-title">已完成</span>
              <NTag size="small" type="success">{{ completedTodos.length }}</NTag>
            </div>
            
            <div class="todo-list">
              <div 
                v-for="todo in completedTodos.slice(0, 10)" 
                :key="todo.id"
                class="todo-item completed"
              >
                <div class="todo-main">
                  <NCheckbox 
                    :checked="true"
                    @update:checked="toggleComplete(todo)"
                  />
                  <div class="todo-content">
                    <span class="todo-title completed">{{ todo.title }}</span>
                  </div>
                </div>
                <NButton quaternary circle size="small" type="error" @click="handleDeleteTodo(todo)">
                  <template #icon>
                    <NIcon :component="TrashOutline" aria-hidden="true" />
                  </template>
                </NButton>
              </div>
            </div>
          </div>
        </NScrollbar>
      </NSpin>
    </NCard>

    <!-- 新建待办弹窗 -->
    <NModal
      v-model:show="showAddModal"
      preset="dialog"
      title="新建待办"
      style="width: 480px;"
      positive-text="创建"
      negative-text="取消"
      :loading="submitting"
      @positive-click="handleAddTodo"
      @negative-click="showAddModal = false"
    >
      <NForm :model="newTodoForm" label-placement="left" label-width="80">
        <NFormItem label="任务标题" path="title" required>
          <NInput v-model:value="newTodoForm.title" placeholder="请输入任务标题" />
        </NFormItem>
        <NFormItem label="任务描述" path="description">
          <NInput 
            v-model:value="newTodoForm.description" 
            type="textarea"
            placeholder="请输入任务描述"
            :rows="3"
          />
        </NFormItem>
        <NFormItem label="优先级" path="priority">
          <NSelect
            v-model:value="newTodoForm.priority"
            :options="[
              { label: '紧急', value: 'high' },
              { label: '一般', value: 'medium' },
              { label: '低', value: 'low' }
            ]"
            placeholder="请选择优先级"
          />
        </NFormItem>
        <NFormItem label="截止时间" path="deadline">
          <NInput v-model:value="newTodoForm.deadline" type="date" placeholder="请选择截止时间" />
        </NFormItem>
      </NForm>
    </NModal>
  </div>
</template>

<style scoped>
.backlog-view {
  padding: 16px;
  min-height: 100%;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.header-left h2 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: #333;
}

.header-actions {
  display: flex;
  gap: 12px;
}

.filter-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.todo-section {
  margin-bottom: 24px;
}

.todo-section:last-child {
  margin-bottom: 0;
}

.section-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid #f0f0f0;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
}

.todo-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.todo-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
}

.todo-item:hover {
  background: var(--hover-bg-color);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.todo-item.completed {
  opacity: 0.7;
}

.todo-main {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
}

.todo-content {
  flex: 1;
  min-width: 0;
  cursor: pointer;
}

.todo-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.todo-title {
  font-size: 14px;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.todo-title.completed {
  text-decoration: line-through;
  color: #999;
}

.todo-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: #999;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.meta-item.deadline.overdue {
  color: #d03050;
  font-weight: 500;
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-checkbox) {
  flex-shrink: 0;
}
</style>
