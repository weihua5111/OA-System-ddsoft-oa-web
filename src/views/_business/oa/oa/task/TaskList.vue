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
import type { DataTableColumns, DropdownOption } from 'naive-ui';
import {
  AddOutline,
  AlertCircleOutline,
  CheckmarkDoneOutline,
  CreateOutline,
  EllipsisHorizontalOutline,
  EyeOutline,
  GridOutline,
  ListOutline,
  PauseOutline,
  PlayOutline,
  RefreshOutline,
  SearchOutline,
  TrashOutline
} from '@vicons/ionicons5';
import {
  type Priority,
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
import { $t } from '@/locales';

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
const searchPriority = ref<Priority | undefined>();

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
  return TASK_STATUS_MAP.value[status as keyof typeof TASK_STATUS_MAP.value] || { label: $t('common.unknown'), type: 'default' as const };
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
    urgent: { label: $t('oa.task.level.urgent'), color: '#ff7a45' },
    critical: { label: $t('oa.task.level.critical'), color: '#f5212d' }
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
    title: $t('oa.task.title'),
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
    title: $t('oa.task.emergency.label'),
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
    title: $t('oa.task.priority.label'),
    key: 'priority',
    width: 80,
    render: row => {
      const priority = getPriorityInfo(row.priority);
      if (!priority) return '-';
      return h(NTag, { type: priority.type, size: 'small' }, { default: () => priority.label });
    }
  },
  {
    title: $t('oa.task.leader'),
    key: 'executor',
    width: 130,
    render: row => {
      const leader = getLeader(row);
      if (!leader) return h('span', { style: { color: '#999' } }, $t('oa.task.unassigned'));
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
    title: $t('oa.task.startTime'),
    key: 'startDate',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('oa.task.deadline'),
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
    title: $t('oa.task.workHourTitle'),
    key: 'workHour',
    width: 100,
    render: row => {
      if (!row.workHour && !row.workHourCost) return '-';
      return `${row.workHourCost || 0} / ${row.workHour || 0} h`;
    }
  },
  {
    title: $t('oa.task.status.label'),
    key: 'status',
    width: 100,
    render: row => {
      const statusInfo = getStatusInfo(row.status);
      return h(NTag, { type: statusInfo.type, size: 'small' }, { default: () => statusInfo.label });
    }
  },
  {
    title: $t('common.operate'),
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: row => {
      const options: DropdownOption[] = [
        {
          label: $t('oa.task.viewDetail'),
          key: 'detail',
          icon: () => h(NIcon, null, { default: () => h(EyeOutline) })
        },
        {
          label: $t('common.edit'),
          key: 'edit',
          icon: () => h(NIcon, null, { default: () => h(CreateOutline) })
        }
      ];

      if (row.status === 1 || row.status === 3) {
        options.push({ type: 'divider', key: 'd1' } as DropdownOption);
        options.push({
          label: $t('oa.task.action.finish'),
          key: 'finish',
          icon: () => h(NIcon, null, { default: () => h(CheckmarkDoneOutline) })
        });
      }

      if (row.status === 3) {
        options.push({
          label: $t('oa.task.action.pause'),
          key: 'pause',
          icon: () => h(NIcon, null, { default: () => h(PauseOutline) })
        });
      }

      if (row.status === 9) {
        options.push({ type: 'divider', key: 'd2' } as DropdownOption);
        options.push({
          label: $t('oa.task.action.resume'),
          key: 'resume',
          icon: () => h(NIcon, null, { default: () => h(PlayOutline) })
        });
      }

      options.push({ type: 'divider', key: 'd3' } as DropdownOption);
      options.push({
        label: $t('common.delete'),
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
              { default: () => $t('common.check') }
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
    const { data, error } = await fetchTaskList(params);
    if (error || !data) {
      taskList.value = [];
      pagination.value.itemCount = 0;
      return;
    }
    taskList.value = data.list;
    pagination.value.itemCount = data.total;
  } catch (error) {
    message.error($t('oa.task.loadListFailed'));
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
        message.success($t('oa.task.status.completed'));
        loadData();
      } catch {
        message.error($t('common.operationFailed'));
      }
      break;
    case 'pause':
      try {
        await fetchTaskPause(task.id);
        message.success($t('oa.task.status.paused'));
        loadData();
      } catch {
        message.error($t('common.operationFailed'));
      }
      break;
    case 'resume':
      try {
        await fetchTaskResume(task.id);
        message.success($t('oa.task.resumed'));
        loadData();
      } catch {
        message.error($t('common.operationFailed'));
      }
      break;
    case 'delete':
      try {
        await fetchTaskDelete(task.id);
        message.success($t('common.deleteSuccess'));
        loadData();
        emit('refresh');
      } catch {
        message.error($t('common.deleteFailed'));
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
const statusOptions = computed(() =>
  TASK_STATUS_OPTIONS.value.map(opt => ({
    label: opt.label,
    value: opt.value
  }))
);

// 优先级选项
const priorityOptions = computed(() => [
  { label: $t('oa.task.priority.all'), value: undefined },
  { label: $t('oa.task.priority.option', { level: 'P1', name: $t('oa.task.level.normal') }), value: 1 },
  { label: $t('oa.task.priority.option', { level: 'P2', name: $t('oa.task.level.important') }), value: 2 },
  { label: $t('oa.task.priority.option', { level: 'P3', name: $t('oa.task.level.urgent') }), value: 3 },
  { label: $t('oa.task.priority.option', { level: 'P4', name: $t('oa.task.level.critical') }), value: 4 },
  { label: $t('oa.task.priority.option', { level: 'P5', name: $t('oa.task.level.highest') }), value: 5 }
]);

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
          {{ $t('oa.task.createTask') }}
        </NButton>
        <NButton @click="handleRefresh">
          <template #icon>
            <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
          </template>
          {{ $t('common.refresh') }}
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
          :placeholder="$t('oa.task.searchPlaceholder')"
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
          :placeholder="$t('oa.task.status.label')"
          clearable
          style="width: 120px"
          @update:value="handleSearch"
        />

        <NSelect
          v-model:value="searchPriority"
          :options="priorityOptions"
          :placeholder="$t('oa.task.priority.label')"
          clearable
          style="width: 130px"
          @update:value="handleSearch"
        />
      </NSpace>
    </div>

    <!-- 表格视图 -->
    <NSpin :show="loading">
      <NEmpty v-if="taskList.length === 0 && !loading" :description="$t('oa.task.emptyList')" />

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
                <span>{{ $t('oa.task.status.overtime') }}</span>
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
                <span class="info-label">{{ $t('oa.task.leader') }}:</span>
                <NSpace align="center" :size="4">
                  <NAvatar :src="task.executor.photo" :size="16" round />
                  <span>{{ task.executor.name }}</span>
                </NSpace>
              </div>
              <div v-if="task.deadline" class="info-item">
                <span class="info-label">{{ $t('oa.task.deadlineShort') }}:</span>
                <span :style="{ color: isOverdue(task) ? '#f5212d' : '' }">
                  {{ task.deadline }}
                </span>
              </div>
              <div v-if="task.workHour" class="info-item">
                <span class="info-label">{{ $t('oa.task.workHourTitle') }}:</span>
                <span>{{ task.workHour }}h</span>
              </div>
            </div>
          </div>

          <template #footer>
            <div class="card-footer">
              <NSpace justify="space-between" align="center">
                <NSpace align="center" :size="4">
                  <NAvatar v-if="task.createUser" :src="task.createUser.photo" :size="20" round />
                  <span class="creator-name">{{ task.createUser?.name || $t('common.unknown') }}</span>
                </NSpace>
                <NSpace :size="4">
                  <NButton size="tiny" quaternary @click.stop="handleAction('detail', task)">
                    {{ $t('common.check') }}
                  </NButton>
                  <NPopconfirm @positive-click.stop="handleAction('delete', task)">
                    <template #trigger>
                      <NButton size="tiny" quaternary type="error" @click.stop>{{ $t('common.delete') }}</NButton>
                    </template>
                    <template #default>
                      <span>{{ $t('oa.task.confirmDelete') }}</span>
                    </template>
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
  color: var(--text-3);
  min-width: 50px;
}

.card-footer {
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
}

.creator-name {
  font-size: 12px;
  color: var(--text-2);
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
