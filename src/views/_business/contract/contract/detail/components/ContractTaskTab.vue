/** * 合同任务管理Tab组件 * * 展示合同关联的任务列表，支持新建、编辑、评论和甘特图视图 */
<script setup lang="ts">
import { computed, h, ref } from 'vue';
import {
  NAvatar,
  NButton,
  NButtonGroup,
  NCard,
  NDataTable,
  NDatePicker,
  NDivider,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NPagination,
  NPopover,
  NProgress,
  NSelect,
  NSpace,
  NTag,
  NText
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { getLocale } from '@/utils/format';
import type { TaskComment, TaskItem, TaskPriority, TaskStatus } from '../../types';

/**
 * 任务表单数据
 */
export interface TaskFormData {
  id?: string;
  title: string;
  description?: string;
  assigneeId?: number;
  assigneeName?: string;
  assigneeAvatar?: string;
  startDate?: number;
  dueDate?: number;
  priority: TaskPriority;
  progress: number;
}

const props = withDefaults(defineProps<Props>(), {
  taskList: () => [],
  editable: false
});

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'create', data: Partial<TaskFormData>): void;
  (e: 'update', data: TaskItem): void;
  (e: 'delete', id: string): void;
  (e: 'addComment', taskId: string, content: string): void;
}>();

/** ========== 常量定义 ========== */

/** 任务状态映射 */
const TASK_STATUS_MAP: Record<
  TaskStatus,
  { label: string; type: 'default' | 'success' | 'warning' | 'error' | 'info'; color: string }
> = {
  pending: { label: '待处理', type: 'default', color: '#909399' },
  processing: { label: '进行中', type: 'primary', color: '#0088fe' },
  completed: { label: '已完成', type: 'success', color: '#67c23a' },
  cancelled: { label: '已取消', type: 'error', color: '#f56c6c' }
};

/** 优先级映射 */
const TASK_PRIORITY_MAP: Record<
  TaskPriority,
  { label: string; type: 'default' | 'info' | 'warning' | 'error'; color: string }
> = {
  low: { label: '低', type: 'default', color: '#909399' },
  medium: { label: '中', type: 'info', color: '#0088fe' },
  high: { label: '高', type: 'warning', color: '#e6a23c' },
  urgent: { label: '紧急', type: 'error', color: '#f56c6c' }
};

/** ========== Props & Emits ========== */

interface Props {
  /** 合同ID */
  contractId: string;
  /** 任务列表 */
  taskList?: TaskItem[];
  /** 是否可编辑 */
  editable?: boolean;
}

/** ========== 状态 ========== */

/** 当前视图模式 */
const viewMode = ref<'list' | 'gantt'>('list');

/** 任务列表数据 */
const taskData = ref<TaskItem[]>(props.taskList);

/** 分页状态 */
const pagination = ref({
  page: 1,
  pageSize: 10,
  total: 0
});

/** 筛选状态 */
const filterStatus = ref<TaskStatus | 'all'>('all');
const filterPriority = ref<TaskPriority | 'all'>('all');

/** 新建/编辑抽屉 */
const drawerVisible = ref(false);
const drawerTitle = ref('新建任务');
const editingTask = ref<TaskItem | null>(null);

/** 详情抽屉 */
const detailDrawerVisible = ref(false);
const detailTask = ref<TaskItem | null>(null);
const taskComments = ref<TaskComment[]>([]);
const newComment = ref('');

/** 表单数据 */
const formData = ref<TaskFormData>({
  title: '',
  description: '',
  priority: 'medium',
  progress: 0
});

/** 模拟用户列表 */
const mockUserList = ref([
  { id: 1, name: '张三', photo: '/image/touxiang.svg' },
  { id: 2, name: '李四', photo: '/image/touxiang.svg' },
  { id: 3, name: '王五', photo: '/image/touxiang.svg' }
]);

/** 模拟评论数据 */
const mockComments = [
  {
    id: 'c1',
    taskId: 't1',
    content: '任务已开始，准备材料中',
    userId: 1,
    userName: '张三',
    createTime: '2026-04-20 10:30'
  },
  {
    id: 'c2',
    taskId: 't1',
    content: '进度正常，预计本周完成',
    userId: 2,
    userName: '李四',
    createTime: '2026-04-21 14:20'
  }
] satisfies TaskComment[];

/** ========== 计算属性 ========== */

/** 过滤后的任务列表 */
const filteredTaskList = computed(() => {
  let list = [...taskData.value];
  if (filterStatus.value !== 'all') {
    list = list.filter(t => t.status === filterStatus.value);
  }
  if (filterPriority.value !== 'all') {
    list = list.filter(t => t.priority === filterPriority.value);
  }
  return list;
});

/** 分页后的任务列表 */
const paginatedTaskList = computed(() => {
  const start = (pagination.value.page - 1) * pagination.value.pageSize;
  const end = start + pagination.value.pageSize;
  pagination.value.total = filteredTaskList.value.length;
  return filteredTaskList.value.slice(start, end);
});

/** 任务统计 */
const taskStats = computed(() => {
  const list = taskData.value;
  const now = new Date().toISOString().split('T')[0];
  return {
    total: list.length,
    processing: list.filter(t => t.status === 'processing').length,
    completed: list.filter(t => t.status === 'completed').length,
    overdue: list.filter(t => t.dueDate && t.dueDate < now && t.status !== 'completed' && t.status !== 'cancelled')
      .length
  };
});

/** 甘特图时间范围（本月） */
const ganttDateRange = computed(() => {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getTime();
  return { start: startOfMonth, end: endOfMonth };
});

/** 负责人选项 */
const assigneeOptions = computed(() =>
  mockUserList.value.map(u => ({
    label: u.name,
    value: u.id
  }))
);

/** ========== 方法 ========== */

/** 获取状态配置 */
function getStatusConfig(status: TaskStatus) {
  return TASK_STATUS_MAP[status] || TASK_STATUS_MAP.pending;
}

/** 获取优先级配置 */
function getPriorityConfig(priority: TaskPriority) {
  return TASK_PRIORITY_MAP[priority] || TASK_PRIORITY_MAP.medium;
}

/** 获取头像URL */
function getAvatarUrl(image?: string): string {
  return image || '/image/touxiang.svg';
}

/** 判断是否逾期 */
function isOverdue(task: TaskItem): boolean {
  if (!task.dueDate || task.status === 'completed' || task.status === 'cancelled') {
    return false;
  }
  const now = new Date().toISOString().split('T')[0];
  return task.dueDate < now;
}

/** 打开新建抽屉 */
function openCreateDrawer() {
  drawerTitle.value = '新建任务';
  editingTask.value = null;
  formData.value = {
    title: '',
    description: '',
    priority: 'medium',
    progress: 0
  };
  drawerVisible.value = true;
}

/** 打开编辑抽屉 */
function openEditDrawer(task: TaskItem) {
  drawerTitle.value = '编辑任务';
  editingTask.value = task;
  formData.value = {
    id: task.id,
    title: task.title,
    description: task.description,
    assigneeId: task.assigneeId,
    assigneeName: task.assigneeName,
    assigneeAvatar: task.assigneeAvatar,
    startDate: task.startDate ? new Date(task.startDate).getTime() : undefined,
    dueDate: task.dueDate ? new Date(task.dueDate).getTime() : undefined,
    priority: task.priority,
    progress: task.progress || 0
  };
  drawerVisible.value = true;
}

/** 打开详情抽屉 */
function openDetailDrawer(task: TaskItem) {
  detailTask.value = task;
  taskComments.value = mockComments.filter(c => c.taskId === task.id);
  if (taskComments.value.length === 0) {
    taskComments.value = [...mockComments];
  }
  newComment.value = '';
  detailDrawerVisible.value = true;
}

/** 保存任务 */
function handleSaveTask() {
  if (!formData.value.title.trim()) {
    return;
  }

  const selectedUser = mockUserList.value.find(u => u.id === formData.value.assigneeId);

  if (editingTask.value) {
    const updated: TaskItem = {
      ...editingTask.value,
      title: formData.value.title,
      description: formData.value.description,
      priority: formData.value.priority,
      progress: formData.value.progress,
      assigneeId: formData.value.assigneeId,
      assigneeName: selectedUser?.name || formData.value.assigneeName,
      assigneeAvatar: selectedUser?.photo || formData.value.assigneeAvatar,
      startDate: formData.value.startDate ? new Date(formData.value.startDate).toISOString().split('T')[0] : undefined,
      dueDate: formData.value.dueDate ? new Date(formData.value.dueDate).toISOString().split('T')[0] : undefined
    };
    emit('update', updated);
  } else {
    const newTask: Partial<TaskFormData> = {
      title: formData.value.title,
      description: formData.value.description,
      priority: formData.value.priority,
      progress: formData.value.progress,
      assigneeId: formData.value.assigneeId,
      assigneeName: selectedUser?.name,
      assigneeAvatar: selectedUser?.photo,
      startDate: formData.value.startDate
        ? (new Date(formData.value.startDate).toISOString().split('T')[0] as unknown as number)
        : undefined,
      dueDate: formData.value.dueDate
        ? (new Date(formData.value.dueDate).toISOString().split('T')[0] as unknown as number)
        : undefined
    };
    emit('create', newTask);
  }

  drawerVisible.value = false;
}

/** 删除任务 */
function handleDeleteTask(task: TaskItem) {
  emit('delete', task.id);
}

/** 添加评论 */
function handleAddComment() {
  if (!newComment.value.trim() || !detailTask.value) {
    return;
  }
  emit('addComment', detailTask.value.id, newComment.value);
  newComment.value = '';
}

/** 切换优先级 */
function handlePriorityChange(priority: TaskPriority) {
  formData.value.priority = priority;
}

/** 分页变化 */
function handlePageChange(page: number) {
  pagination.value.page = page;
}

/** ========== 表格列定义 ========== */

const columns: DataTableColumns<TaskItem> = [
  {
    type: 'selection',
    width: 50,
    fixed: 'left'
  },
  {
    title: '任务标题',
    key: 'title',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        'span',
        {
          class: 'task-title-link',
          onClick: () => openDetailDrawer(row)
        },
        row.title
      );
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const config = getStatusConfig(row.status);
      return h(
        NTag,
        {
          type: config.type,
          size: 'small',
          round: true
        },
        { default: () => config.label }
      );
    }
  },
  {
    title: '优先级',
    key: 'priority',
    width: 80,
    align: 'center',
    render(row) {
      const config = getPriorityConfig(row.priority);
      return h(
        NTag,
        {
          type: config.type,
          size: 'small',
          round: true
        },
        { default: () => config.label }
      );
    }
  },
  {
    title: '负责人',
    key: 'assignee',
    width: 120,
    render(row) {
      if (!row.assigneeName) {
        return h(NText, { depth: 3 }, { default: () => '-' });
      }
      return h(
        NPopover,
        { trigger: 'hover' },
        {
          trigger: () =>
            h(
              NSpace,
              { size: 'small' },
              {
                default: () => [
                  h(NAvatar, {
                    size: 24,
                    round: true,
                    src: getAvatarUrl(row.assigneeAvatar)
                  }),
                  h(NText, { size: 'small' }, { default: () => row.assigneeName })
                ]
              }
            ),
          default: () => h('div', { class: 'user-popover' }, [h('div', { class: 'popover-name' }, row.assigneeName)])
        }
      );
    }
  },
  {
    title: '截止日期',
    key: 'dueDate',
    width: 110,
    align: 'center',
    render(row) {
      if (!row.dueDate) {
        return h(NText, { depth: 3 }, { default: () => '-' });
      }
      const overdue = isOverdue(row);
      return h(
        NText,
        {
          class: overdue ? 'overdue-text' : '',
          style: overdue ? { color: '#f56c6c' } : {}
        },
        { default: () => row.dueDate }
      );
    }
  },
  {
    title: '进度',
    key: 'progress',
    width: 120,
    render(row) {
      const percent = row.progress || 0;
      const status = row.status === 'completed' ? 'success' : row.status === 'processing' ? 'active' : 'default';
      return h(NProgress, {
        type: 'line',
        percentage: percent,
        status,
        showIndicator: false,
        height: 6,
        borderRadius: 3
      });
    }
  },
  {
    title: '评论',
    key: 'commentCount',
    width: 70,
    align: 'center',
    render(row) {
      const count = row.commentCount || 0;
      return h(
        NSpace,
        { size: 'small', align: 'center' },
        {
          default: () => [
            h(NIcon, { component: ChatbubbleOutline, size: 14 }),
            h(NText, { size: 'small' }, { default: () => count })
          ]
        }
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render(row) {
      if (!props.editable) {
        return null;
      }
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'small',
                type: 'primary',
                text: true,
                onClick: () => openEditDrawer(row)
              },
              { default: () => '编辑' }
            ),
            h(
              NButton,
              {
                size: 'small',
                type: 'error',
                text: true,
                onClick: () => handleDeleteTask(row)
              },
              { default: () => '删除' }
            )
          ]
        }
      );
    }
  }
];

/** ========== 甘特图方法 ========== */

/** 计算任务在甘特图中的位置 */
function getGanttBarStyle(task: TaskItem) {
  const range = ganttDateRange.value;
  const totalDays = (range.end - range.start) / (1000 * 60 * 60 * 24);

  let startPos = 0;
  let width = 100;

  if (task.startDate) {
    const start = new Date(task.startDate).getTime();
    if (start >= range.start) {
      startPos = ((start - range.start) / (range.end - range.start)) * 100;
    }
  }

  if (task.dueDate) {
    const end = new Date(task.dueDate).getTime();
    if (end <= range.end) {
      width = ((end - range.start) / (range.end - range.start)) * 100 - startPos;
    }
  }

  return {
    left: `${startPos}%`,
    width: `${Math.max(width, 5)}%`,
    backgroundColor: getStatusConfig(task.status).color
  };
}
</script>

<template>
  <div class="contract-task-tab">
    <!-- 任务统计卡片 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="12" class="task-stats">
      <NGi>
        <NCard size="small" class="stat-card">
          <div class="stat-content">
            <NIcon :component="ListOutline" size="24" color="#909399" aria-hidden="true" />
            <div class="stat-info">
              <div class="stat-value">{{ taskStats.total }}</div>
              <div class="stat-label">任务总数</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" class="stat-card">
          <div class="stat-content">
            <NIcon :component="TimeOutline" size="24" color="#0088fe" aria-hidden="true" />
            <div class="stat-info">
              <div class="stat-value">{{ taskStats.processing }}</div>
              <div class="stat-label">进行中</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" class="stat-card">
          <div class="stat-content">
            <NIcon :component="CheckmarkCircleOutline" size="24" color="#67c23a" aria-hidden="true" />
            <div class="stat-info">
              <div class="stat-value">{{ taskStats.completed }}</div>
              <div class="stat-label">已完成</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" class="stat-card" :class="{ overdue: taskStats.overdue > 0 }">
          <div class="stat-content">
            <NIcon :component="AlertCircleOutline" size="24" :color="taskStats.overdue > 0 ? '#f56c6c' : '#909399'" />
            <div class="stat-info">
              <div class="stat-value">{{ taskStats.overdue }}</div>
              <div class="stat-label">已逾期</div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 操作栏 -->
    <div class="task-toolbar">
      <NSpace align="center">
        <!-- 视图切换 -->
        <NButtonGroup size="small">
          <NButton :type="viewMode === 'list' ? 'primary' : 'default'" @click="viewMode = 'list'">
            <template #icon>
              <NIcon :component="ListOutline" aria-hidden="true" />
            </template>
            列表
          </NButton>
          <NButton :type="viewMode === 'gantt' ? 'primary' : 'default'" @click="viewMode = 'gantt'">
            <template #icon>
              <NIcon :component="BarChartOutline" aria-hidden="true" />
            </template>
            甘特图
          </NButton>
        </NButtonGroup>

        <!-- 筛选 -->
        <NSelect
          v-model:value="filterStatus"
          :options="[
            { label: '全部状态', value: 'all' },
            { label: '待处理', value: 'pending' },
            { label: '进行中', value: 'processing' },
            { label: '已完成', value: 'completed' },
            { label: '已取消', value: 'cancelled' }
          ]"
          size="small"
          style="width: 120px"
          placeholder="状态筛选"
        />
        <NSelect
          v-model:value="filterPriority"
          :options="[
            { label: '全部优先级', value: 'all' },
            { label: '低', value: 'low' },
            { label: '中', value: 'medium' },
            { label: '高', value: 'high' },
            { label: '紧急', value: 'urgent' }
          ]"
          size="small"
          style="width: 120px"
          placeholder="优先级筛选"
        />
      </NSpace>

      <NButton v-if="editable" type="primary" size="small" @click="openCreateDrawer">
        <template #icon>
          <NIcon :component="AddOutline" aria-hidden="true" />
        </template>
        新建任务
      </NButton>
    </div>

    <!-- 列表视图 -->
    <NCard v-if="viewMode === 'list'" size="small" class="task-list-card">
      <NDataTable
        :columns="columns"
        :data="paginatedTaskList"
        :pagination="false"
        :row-key="(row: TaskItem) => row.id"
        size="small"
        striped
      />

      <div v-if="paginatedTaskList.length === 0" class="empty-container">
        <NEmpty description="暂无任务数据">
          <template #icon>
            <NIcon :component="CreateOutline" size="48" aria-hidden="true" />
          </template>
          <template #extra>
            <NButton v-if="editable" type="primary" size="small" @click="openCreateDrawer">创建第一个任务</NButton>
          </template>
        </NEmpty>
      </div>

      <!-- 分页 -->
      <div v-if="pagination.total > pagination.pageSize" class="pagination-wrapper">
        <NPagination
          v-model:page="pagination.page"
          :page-size="pagination.pageSize"
          :total="pagination.total"
          :page-sizes="[10, 20, 50]"
          show-quick-jumper
          @update:page="handlePageChange"
        />
      </div>
    </NCard>

    <!-- 甘特图视图 -->
    <NCard v-else size="small" class="gantt-card">
      <template #header>
        <span>{{ new Date().toLocaleDateString(getLocale(), { year: 'numeric', month: 'long' }) }} 甘特图</span>
      </template>

      <div v-if="filteredTaskList.length === 0" class="empty-container">
        <NEmpty description="暂无任务数据" />
      </div>

      <div v-else class="gantt-container">
        <!-- 时间轴头部 -->
        <div class="gantt-timeline">
          <div class="gantt-label-header">任务名称</div>
          <div class="gantt-time-header">
            <span>
              {{ new Date(ganttDateRange.start).toLocaleDateString(getLocale(), { month: 'short', day: 'numeric' }) }}
            </span>
            <span>
              {{ new Date(ganttDateRange.end).toLocaleDateString(getLocale(), { month: 'short', day: 'numeric' }) }}
            </span>
          </div>
        </div>

        <!-- 甘特图主体 -->
        <div class="gantt-body">
          <div v-for="task in filteredTaskList" :key="task.id" class="gantt-row">
            <div
              class="gantt-label"
              role="button"
              tabindex="0"
              @click="openDetailDrawer(task)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <NTag :type="getStatusConfig(task.status).type" size="tiny" round>
                {{ getStatusConfig(task.status).label }}
              </NTag>
              <span class="gantt-task-title">{{ task.title }}</span>
            </div>
            <div class="gantt-bar-container">
              <div
                class="gantt-bar"
                :style="getGanttBarStyle(task)"
                :title="`${task.title} (${task.progress || 0}%)`"
                role="button"
                tabindex="0"
                @click="openDetailDrawer(task)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                <span class="gantt-bar-text">{{ task.progress || 0 }}%</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </NCard>

    <!-- 新建/编辑抽屉 -->
    <NDrawer v-model:show="drawerVisible" :width="480" placement="right">
      <NDrawerContent :title="drawerTitle" closable>
        <template #header>
          <span>{{ drawerTitle }}</span>
        </template>

        <NForm :model="formData" label-placement="top" class="task-form">
          <NFormItem label="任务标题" path="title" required>
            <NInput v-model:value="formData.title" placeholder="请输入任务标题" maxlength="100" show-count />
          </NFormItem>

          <NFormItem label="任务描述" path="description">
            <NInput
              v-model:value="formData.description"
              type="textarea"
              placeholder="请输入任务描述"
              :rows="3"
              maxlength="500"
              show-count
            />
          </NFormItem>

          <NFormItem label="负责人" path="assigneeId">
            <NSelect
              v-model:value="formData.assigneeId"
              :options="assigneeOptions"
              placeholder="选择负责人"
              clearable
            />
          </NFormItem>

          <NGrid :cols="2" :x-gap="12">
            <NGi>
              <NFormItem label="开始日期" path="startDate">
                <NDatePicker v-model:value="formData.startDate" type="date" style="width: 100%" clearable />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="截止日期" path="dueDate">
                <NDatePicker v-model:value="formData.dueDate" type="date" style="width: 100%" clearable />
              </NFormItem>
            </NGi>
          </NGrid>

          <NFormItem label="优先级" path="priority">
            <NButtonGroup>
              <NButton
                v-for="(config, key) in TASK_PRIORITY_MAP"
                :key="key"
                :type="formData.priority === key ? config.type : 'default'"
                @click="handlePriorityChange(key as TaskPriority)"
              >
                {{ config.label }}
              </NButton>
            </NButtonGroup>
          </NFormItem>

          <NFormItem label="进度" path="progress">
            <NInputNumber v-model:value="formData.progress" :min="0" :max="100" style="width: 100%">
              <template #suffix>%</template>
            </NInputNumber>
          </NFormItem>
        </NForm>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="drawerVisible = false">取消</NButton>
            <NButton type="primary" @click="handleSaveTask">保存</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 任务详情抽屉 -->
    <NDrawer v-model:show="detailDrawerVisible" :width="560" placement="right">
      <NDrawerContent v-if="detailTask" closable>
        <template #header>
          <span>任务详情</span>
        </template>

        <div class="task-detail">
          <!-- 任务基本信息 -->
          <div class="detail-section">
            <h3 class="detail-title">{{ detailTask.title }}</h3>
            <NSpace align="center" class="detail-tags">
              <NTag :type="getStatusConfig(detailTask.status).type" round>
                {{ getStatusConfig(detailTask.status).label }}
              </NTag>
              <NTag :type="getPriorityConfig(detailTask.priority).type" round>
                {{ getPriorityConfig(detailTask.priority).label }}优先级
              </NTag>
              <NTag v-if="isOverdue(detailTask)" type="error" round>已逾期</NTag>
            </NSpace>
          </div>

          <NDivider />

          <!-- 任务详情信息 -->
          <div class="detail-info">
            <div class="info-row">
              <span class="info-label">负责人：</span>
              <NSpace v-if="detailTask.assigneeName" align="center">
                <NAvatar :size="20" round :src="getAvatarUrl(detailTask.assigneeAvatar)" />
                <span>{{ detailTask.assigneeName }}</span>
              </NSpace>
              <span v-else class="info-empty">未指定</span>
            </div>
            <div class="info-row">
              <span class="info-label">开始日期：</span>
              <span>{{ detailTask.startDate || '未设置' }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">截止日期：</span>
              <span :class="isOverdue(detailTask) ? 'overdue-text' : ''">
                {{ detailTask.dueDate || '未设置' }}
              </span>
            </div>
            <div class="info-row">
              <span class="info-label">完成进度：</span>
              <NProgress
                type="line"
                :percentage="detailTask.progress || 0"
                :status="detailTask.status === 'completed' ? 'success' : 'default'"
                style="width: 200px"
              />
            </div>
            <div v-if="detailTask.description" class="info-row">
              <span class="info-label">任务描述：</span>
              <div class="info-description">{{ detailTask.description }}</div>
            </div>
          </div>

          <NDivider />

          <!-- 评论列表 -->
          <div class="comment-section">
            <h4 class="section-title">
              <NIcon :component="ChatbubbleOutline" aria-hidden="true" />
              评论 ({{ taskComments.length }})
            </h4>

            <div class="comment-list">
              <div v-for="comment in taskComments" :key="comment.id" class="comment-item">
                <NAvatar :size="32" round :src="getAvatarUrl(comment.userAvatar)" />
                <div class="comment-content">
                  <div class="comment-header">
                    <span class="comment-user">{{ comment.userName }}</span>
                    <span class="comment-time">{{ comment.createTime }}</span>
                  </div>
                  <div class="comment-text">{{ comment.content }}</div>
                </div>
              </div>

              <NEmpty v-if="taskComments.length === 0" description="暂无评论" size="small" />
            </div>

            <!-- 添加评论 -->
            <div class="add-comment">
              <NInput v-model:value="newComment" type="textarea" placeholder="添加评论..." :rows="2" />
              <NButton type="primary" size="small" :disabled="!newComment.trim()" @click="handleAddComment">
                发布评论
              </NButton>
            </div>
          </div>
        </div>

        <template #footer>
          <NSpace justify="space-between">
            <NButton v-if="editable" type="error" @click="handleDeleteTask(detailTask!)">
              <template #icon>
                <NIcon :component="TrashOutline" aria-hidden="true" />
              </template>
              删除任务
            </NButton>
            <div v-else />
            <NButton v-if="editable" type="primary" @click="openEditDrawer(detailTask!)">
              <template #icon>
                <NIcon :component="CreateOutline" aria-hidden="true" />
              </template>
              编辑任务
            </NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.contract-task-tab {
  padding: 16px;
}

/* 统计卡片 */
.task-stats {
  margin-bottom: 16px;
}

.stat-card {
  cursor: default;
}

.stat-card.overdue {
  border-color: #fef0f0;
  background: #fff5f5;
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stat-info {
  display: flex;
  flex-direction: column;
}

.stat-value {
  font-size: 24px;
  font-weight: 600;
  color: #333;
  line-height: 1.2;
}

.stat-label {
  font-size: 12px;
  color: #666;
  margin-top: 2px;
}

/* 操作栏 */
.task-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding: 12px 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

/* 列表卡片 */
.task-list-card {
  min-height: 300px;
}

.empty-container {
  padding: 48px 0;
  text-align: center;
}

.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}

/* 甘特图卡片 */
.gantt-card {
  min-height: 300px;
}

.gantt-container {
  overflow-x: auto;
}

.gantt-timeline {
  display: flex;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px solid #f0f0f0;
  margin-bottom: 8px;
}

.gantt-label-header {
  width: 200px;
  flex-shrink: 0;
  font-weight: 600;
  color: #333;
  padding-left: 8px;
}

.gantt-time-header {
  flex: 1;
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #666;
}

.gantt-body {
  min-height: 200px;
}

.gantt-row {
  display: flex;
  align-items: center;
  height: 40px;
  border-bottom: 1px solid #f5f5f5;
}

.gantt-row:hover {
  background: var(--hover-bg-color);
}

.gantt-label {
  width: 200px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding-left: 8px;
  cursor: pointer;
}

.gantt-task-title {
  font-size: 13px;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.gantt-bar-container {
  flex: 1;
  height: 24px;
  position: relative;
  background: var(--hover-bg-color);
  border-radius: 4px;
  margin: 0 8px;
}

.gantt-bar {
  position: absolute;
  height: 100%;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  min-width: 30px;
}

.gantt-bar:hover {
  filter: brightness(1.1);
  transform: scaleY(1.1);
}

.gantt-bar-text {
  font-size: 11px;
  color: #fff;
  font-weight: 500;
}

/* 抽屉表单 */
.task-form {
  padding: 16px 0;
}

/* 详情抽屉 */
.task-detail {
  padding: 8px 0;
}

.detail-section {
  margin-bottom: 16px;
}

.detail-title {
  font-size: 18px;
  font-weight: 600;
  color: #333;
  margin: 0 0 12px 0;
}

.detail-tags {
  margin-top: 8px;
}

.detail-info {
  padding: 8px 0;
}

.info-row {
  display: flex;
  align-items: flex-start;
  margin-bottom: 12px;
  font-size: 14px;
}

.info-label {
  width: 80px;
  flex-shrink: 0;
  color: #666;
}

.info-empty {
  color: #999;
  font-style: italic;
}

.info-description {
  flex: 1;
  color: #333;
  line-height: 1.6;
  background: var(--hover-bg-color);
  padding: 8px 12px;
  border-radius: 4px;
  margin-top: 4px;
}

.overdue-text {
  color: #f56c6c !important;
  font-weight: 500;
}

/* 评论区域 */
.comment-section {
  margin-top: 16px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin: 0 0 16px 0;
}

.comment-list {
  max-height: 300px;
  overflow-y: auto;
  margin-bottom: 16px;
}

.comment-item {
  display: flex;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid #f5f5f5;
}

.comment-item:last-child {
  border-bottom: none;
}

.comment-content {
  flex: 1;
}

.comment-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.comment-user {
  font-size: 13px;
  font-weight: 500;
  color: #333;
}

.comment-time {
  font-size: 12px;
  color: #999;
}

.comment-text {
  font-size: 13px;
  color: #666;
  line-height: 1.5;
}

.add-comment {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid #f0f0f0;
}

.add-comment .n-button {
  align-self: flex-end;
}

/* 表格内样式 */
.task-title-link {
  color: #0088fe;
  cursor: pointer;
}

.task-title-link:hover {
  text-decoration: underline;
}

.user-popover {
  padding: 4px 0;
}

.popover-name {
  font-weight: 600;
  font-size: 14px;
  color: #333;
}

/* 深色主题适配 */
:deep(.n-card) {
  --n-border-radius: 8px;
}

:deep(.n-data-table) {
  --n-border-radius: 8px;
}
</style>
