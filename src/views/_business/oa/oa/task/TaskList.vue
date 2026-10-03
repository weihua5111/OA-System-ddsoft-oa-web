<script setup lang="ts">
/**
 * 任务列表视图组件
 * @author chenweihua
 * @description 任务列表视图，支持多种视图模式（表格视图、卡片视图）
 */
import { computed, onMounted, ref, watch } from 'vue';
import { h } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NDataTable,
  NDropdown,
  NEmpty,
  NIcon,
  NInput,
  NPopconfirm,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NTooltip,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline, GridOutline, ListOutline, RefreshOutline, SearchOutline } from '@vicons/ionicons5';
import {
  TASK_PRIORITY_MAP,
  TASK_STATUS_MAP,
  TASK_STATUS_OPTIONS,
  type Task,
  type TaskQuery,
  type TaskStatus,
  fetchTaskDelete,
  fetchTaskFinish,
  fetchTaskList,
  fetchTaskPause,
  fetchTaskResume
} from '@/service/api/oa/task';

const props = defineProps<{
  projectId?: string;
  status?: TaskStatus;
  keyword?: string;
  viewMode?: 'table' | 'card';
}>();

const emit = defineEmits<{
  (e: 'refresh'): void;
  (e: 'create'): void;
  (e: 'edit', task: Task): void;
  (e: 'detail', task: Task): void;
  (e: 'update:viewMode', mode: 'table' | 'card'): void;
}>();

const message = useMessage();

// 视图模式
const currentViewMode = ref<'table' | 'card'>(props.viewMode || 'table');

// 状态
const loading = ref(false);
const taskList = ref<Task[]>([]);
const selectedRowKeys = ref<string[]>([]);
const pagination = ref({
  page: 1,
  pageSize: 20,
  itemCount: 0
});

// 搜索/筛选
const searchKeyword = ref(props.keyword || '');
const searchStatus = ref<TaskStatus | undefined>(props.status);
const searchPriority = ref<number | undefined>();

// 监听 props 变化
watch(
  () => props.viewMode,
  val => {
    if (val) currentViewMode.value = val;
  }
);

// 监听视图模式变化
watch(currentViewMode, val => {
  emit('update:viewMode', val);
});

// 获取负责人
function getLeader(task: Task): Task['executor'] {
  if (task.executor) return task.executor;
  const leader = task.oaTaskTeamWorkerList?.find(w => w.isLeader);
  return leader?.teamWorker;
}

// 获取状态信息
function getStatusInfo(status: TaskStatus) {
  return TASK_STATUS_MAP[status] || { label: '未知', type: 'default' as const };
}

// 获取优先级信息
function getPriorityInfo(priority?: number) {
  if (!priority) return null;
  return TASK_PRIORITY_MAP[priority as keyof typeof TASK_PRIORITY_MAP] || null;
}

// 获取紧急程度标签
function getEmergencyTag(emergenry?: string) {
  if (!emergenry || emergenry === 'normal') return null;
  const map: Record<string, { label: string; color: string }> = {
    urgent: { label: '紧急', color: '#ff7a45' },
    critical: { label: '非常紧急', color: '#f5212d' }
  };
  return map[emergenry];
}

// 是否已超时
function isOverdue(task: Task): boolean {
  if (!task.deadline) return false;
  return new Date(task.deadline) < new Date() && task.status !== 5;
}

// 表格列定义
const columns = computed<DataTableColumns<Task>>(() => [
  {
    type: 'selection',
    width: 50
  },
  {
    title: '任务名称',
    key: 'title',
    minWidth: 250,
    ellipsis: { tooltip: true },
    render: row => {
      const items = [
        h('span', {
          style: row.color
            ? {
                display: 'inline-block',
                width: '4px',
                height: '16px',
                background: row.color,
                marginRight: '8px',
                borderRadius: '2px',
                verticalAlign: 'middle'
              }
            : {}
        }),
        h('span', { style: { fontWeight: 500 } }, row.title)
      ];
      if (row.taskNo) {
        items.push(h(NTag, { size: 'tiny', round: true, style: { marginLeft: '8px' } }, { default: () => row.taskNo }));
      }
      return h('div', { class: 'task-title-cell' }, items);
    }
  },
  {
    title: '紧急程度',
    key: 'emergenry',
    width: 100,
    render: row => {
      const emergency = getEmergencyTag(row.emergenry);
      if (!emergency) return '-';
      return h(
        NTag,
        {
          size: 'small',
          color: { color: emergency.color, textColor: '#fff' }
        },
        { default: () => emergency.label }
      );
    }
  },
  {
    title: '优先级',
    key: 'priority',
    width: 80,
    render: row => {
      const priority = getPriorityInfo(row.priority);
      if (!priority) return '-';
      return h(NTag, { type: priority.type, size: 'small' }, { default: () => priority.label });
    }
  },
  {
    title: '负责人',
    key: 'executor',
    width: 130,
    render: row => {
      const leader = getLeader(row);
      if (!leader) return h('span', { style: { color: '#999' } }, '未指派');
      return h('div', { class: 'user-cell' }, [
        h(NAvatar, {
          src: leader.photo,
          size: 24,
          round: true,
          fallbackSrc: 'https://07akioni.oss-cn-beijing.aliyuncs.com/07akioni.jpeg'
        }),
        h('span', { class: 'user-name' }, leader.name)
      ]);
    }
  },
  {
    title: '开始时间',
    key: 'startDate',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '截止时间',
    key: 'deadline',
    width: 120,
    ellipsis: { tooltip: true },
    render: row => {
      const overdue = isOverdue(row);
      return h(
        'span',
        {
          style: overdue ? { color: '#f5212d' } : {}
        },
        row.deadline || '-'
      );
    }
  },
  {
    title: '工时',
    key: 'workHour',
    width: 100,
    render: row => {
      if (!row.workHour && !row.workHourCost) return '-';
      return `${row.workHourCost || 0} / ${row.workHour || 0} h`;
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row => {
      const statusInfo = getStatusInfo(row.status);
      return h(NTag, { type: statusInfo.type, size: 'small' }, { default: () => statusInfo.label });
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: row => {
      const options: DropdownOption[] = [
        {
          label: '查看详情',
          key: 'detail',
          icon: () => h(NIcon, null, { default: () => h(EyeOutline) })
        },
        {
          label: '编辑',
          key: 'edit',
          icon: () => h(NIcon, null, { default: () => h(CreateOutline) })
        }
      ];

      if (row.status === 1 || row.status === 3) {
        options.push({ type: 'divider', key: 'd1' } as DropdownOption);
        options.push({
          label: '完成',
          key: 'finish',
          icon: () => h(NIcon, null, { default: () => h(CheckmarkDoneOutline) })
        });
      }

      if (row.status === 3) {
        options.push({
          label: '暂停',
          key: 'pause',
          icon: () => h(NIcon, null, { default: () => h(PauseOutline) })
        });
      }

      if (row.status === 9) {
        options.push({ type: 'divider', key: 'd2' } as DropdownOption);
        options.push({
          label: '恢复',
          key: 'resume',
          icon: () => h(NIcon, null, { default: () => h(PlayOutline) })
        });
      }

      options.push({ type: 'divider', key: 'd3' } as DropdownOption);
      options.push({
        label: '删除',
        key: 'delete',
        icon: () => h(NIcon, null, { default: () => h(TrashOutline) })
      });

      return h(
        NSpace,
        { size: 4 },
        {
          default: () => [
            h(
              NButton,
              { size: 'tiny', quaternary: true, onClick: () => handleAction('detail', row) },
              { default: () => '查看' }
            ),
            h(
              NDropdown,
              {
                trigger: 'click',
                options,
                onSelect: (key: string) => handleAction(key, row)
              },
              {
                default: () =>
                  h(
                    NButton,
                    { size: 'tiny', quaternary: true },
                    {
                      default: () => h(NIcon, null, { default: () => h(EllipsisHorizontalOutline) })
                    }
                  )
              }
            )
          ]
        }
      );
    }
  }
]);

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    const params: TaskQuery = {
      projectId: props.projectId,
      status: searchStatus.value,
      priority: searchPriority.value,
      keyword: searchKeyword.value || undefined,
      pageNo: pagination.value.page,
      pageSize: pagination.value.pageSize
    };
    const res = await fetchTaskList(params);
    taskList.value = res.list;
    pagination.value.itemCount = res.total;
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
    pagination.value.page = 1;
    loadData();
  }, 300);
}

// 刷新
function handleRefresh() {
  loadData();
  emit('refresh');
}

// 新建
function handleCreate() {
  emit('create');
}

// 操作处理
async function handleAction(action: string, task: Task) {
  switch (action) {
    case 'detail':
      emit('detail', task);
      break;
    case 'edit':
      emit('edit', task);
      break;
    case 'finish':
      try {
        await fetchTaskFinish(task.id);
        message.success('任务已完成');
        loadData();
      } catch {
        message.error('操作失败');
      }
      break;
    case 'pause':
      try {
        await fetchTaskPause(task.id);
        message.success('任务已暂停');
        loadData();
      } catch {
        message.error('操作失败');
      }
      break;
    case 'resume':
      try {
        await fetchTaskResume(task.id);
        message.success('任务已恢复');
        loadData();
      } catch {
        message.error('操作失败');
      }
      break;
    case 'delete':
      try {
        await fetchTaskDelete(task.id);
        message.success('删除成功');
        loadData();
        emit('refresh');
      } catch {
        message.error('删除失败');
      }
      break;
  }
}

// 分页变化
function handlePageChange(page: number) {
  pagination.value.page = page;
  loadData();
}

function handlePageSizeChange(pageSize: number) {
  pagination.value.pageSize = pageSize;
  pagination.value.page = 1;
  loadData();
}

// 行选择
function handleRowKeys(keys: string[]) {
  selectedRowKeys.value = keys;
}

// 状态选项
const statusOptions = TASK_STATUS_OPTIONS.map(opt => ({
  label: opt.label,
  value: opt.value
}));

// 优先级选项
const priorityOptions = [
  { label: '全部优先级', value: undefined },
  { label: 'P1 普通', value: 1 },
  { label: 'P2 重要', value: 2 },
  { label: 'P3 紧急', value: 3 },
  { label: 'P4 非常紧急', value: 4 },
  { label: 'P5 最高', value: 5 }
];

// 挂载时加载
onMounted(() => {
  loadData();
});

// 暴露方法
defineExpose({
  loadData,
  handleRefresh
});
</script>

<template>
  <div class="task-list-view">
    <!-- 工具栏 -->
    <div class="list-toolbar">
      <NSpace>
        <NButton type="primary" @click="handleCreate">
          <template #icon>
            <NIcon aria-hidden="true"><AddOutline /></NIcon>
          </template>
          新建任务
        </NButton>
        <NButton @click="handleRefresh">
          <template #icon>
            <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
          </template>
          刷新
        </NButton>
      </NSpace>

      <NSpace align="center">
        <!-- 视图切换 -->
        <NRadioGroup v-model:value="currentViewMode" size="small">
          <NRadioButton value="table">
            <NIcon aria-hidden="true"><ListOutline /></NIcon>
          </NRadioButton>
          <NRadioButton value="card">
            <NIcon aria-hidden="true"><GridOutline /></NIcon>
          </NRadioButton>
        </NRadioGroup>

        <NDivider vertical />

        <NInput
          v-model:value="searchKeyword"
          placeholder="搜索任务..."
          clearable
          style="width: 200px"
          @update:value="handleSearch"
        >
          <template #prefix>
            <NIcon aria-hidden="true"><SearchOutline /></NIcon>
          </template>
        </NInput>

        <NSelect
          v-model:value="searchStatus"
          :options="statusOptions"
          placeholder="状态"
          clearable
          style="width: 120px"
          @update:value="handleSearch"
        />

        <NSelect
          v-model:value="searchPriority"
          :options="priorityOptions"
          placeholder="优先级"
          clearable
          style="width: 130px"
          @update:value="handleSearch"
        />
      </NSpace>
    </div>

    <!-- 表格视图 -->
    <NSpin :show="loading">
      <NEmpty v-if="taskList.length === 0 && !loading" description="暂无任务" />

      <!-- 表格模式 -->
      <NDataTable
        v-if="currentViewMode === 'table' && taskList.length > 0"
        v-model:checked-row-keys="selectedRowKeys"
        :columns="columns"
        :data="taskList"
        :row-key="(row: Task) => row.id"
        :row-props="
          (row: Task) => ({
            style: 'cursor: pointer;',
            onClick: (e: Event) => {
              if ((e.target as HTMLElement).closest('.n-button, .n-checkbox, .n-dropdown')) return;
              handleAction('detail', row);
            }
          })
        "
        :pagination="{
          page: pagination.page,
          pageSize: pagination.pageSize,
          pageSizes: [10, 20, 50, 100],
          showSizePicker: true,
          onChange: handlePageChange,
          onUpdatePageSize: handlePageSizeChange
        }"
        :scroll-x="1400"
        striped
        striped-column
      />

      <!-- 卡片模式 -->
      <div v-else-if="currentViewMode === 'card' && taskList.length > 0" class="card-grid">
        <NCard
          v-for="task in taskList"
          :key="task.id"
          class="task-card"
          :content-style="{ padding: '16px' }"
          :bordered="true"
          hoverable
          @click="handleAction('detail', task)"
        >
          <template #header>
            <div class="card-header">
              <span class="card-title" :style="{ color: task.color || undefined }">
                {{ task.title }}
              </span>
              <NTooltip v-if="isOverdue(task)">
                <NIcon :component="AlertCircleOutline" class="overdue-icon" aria-hidden="true" />
                <span>任务已超时</span>
              </NTooltip>
            </div>
          </template>

          <div class="card-body">
            <div class="card-meta">
              <NTag :type="getStatusInfo(task.status).type" size="small">
                {{ getStatusInfo(task.status).label }}
              </NTag>
              <NTag v-if="task.priority" :type="getPriorityInfo(task.priority)?.type" size="small">
                {{ getPriorityInfo(task.priority)?.label }}
              </NTag>
              <NTag
                v-if="task.emergenry && task.emergenry !== 'normal'"
                size="small"
                :color="{ color: getEmergencyTag(task.emergenry)?.color, textColor: '#fff' }"
              >
                {{ getEmergencyTag(task.emergenry)?.label }}
              </NTag>
            </div>

            <div class="card-info">
              <div v-if="task.executor" class="info-item">
                <span class="info-label">负责人:</span>
                <NSpace align="center" :size="4">
                  <NAvatar :src="task.executor.photo" :size="16" round />
                  <span>{{ task.executor.name }}</span>
                </NSpace>
              </div>
              <div v-if="task.deadline" class="info-item">
                <span class="info-label">截止:</span>
                <span :style="{ color: isOverdue(task) ? '#f5212d' : '' }">
                  {{ task.deadline }}
                </span>
              </div>
              <div v-if="task.workHour" class="info-item">
                <span class="info-label">工时:</span>
                <span>{{ task.workHour }}h</span>
              </div>
            </div>
          </div>

          <template #footer>
            <div class="card-footer">
              <NSpace justify="space-between" align="center">
                <NSpace align="center" :size="4">
                  <NAvatar v-if="task.createUser" :src="task.createUser.photo" :size="20" round />
                  <span class="creator-name">{{ task.createUser?.name || '未知' }}</span>
                </NSpace>
                <NSpace :size="4">
                  <NButton size="tiny" quaternary @click.stop="handleAction('detail', task)">查看</NButton>
                  <NPopconfirm @positive-click.stop="handleAction('delete', task)">
                    <template #trigger>
                      <NButton size="tiny" quaternary type="error" @click.stop>删除</NButton>
                    </template>
                    <template #default><span>确定删除该任务?</span></template>
                  </NPopconfirm>
                </NSpace>
              </NSpace>
            </div>
          </template>
        </NCard>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.task-list-view {
  height: 100%;
}

.list-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  flex-wrap: wrap;
  gap: 12px;
}

.task-title-cell {
  display: flex;
  align-items: center;
}

.user-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.user-name {
  font-size: 13px;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 16px;
}

.task-card {
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.task-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.card-title {
  font-weight: 600;
  font-size: 15px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.overdue-icon {
  color: #f5212d;
  font-size: 18px;
}

.card-body {
  min-height: 80px;
}

.card-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}

.card-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}

.info-label {
  color: #999;
  min-width: 50px;
}

.card-footer {
  padding-top: 12px;
  border-top: 1px solid #f0f0f0;
}

.creator-name {
  font-size: 12px;
  color: #666;
}

:deep(.n-radio-button-group) {
  display: flex;
}

:deep(.n-radio-button) {
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
