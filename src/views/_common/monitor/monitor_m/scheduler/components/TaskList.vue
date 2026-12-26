<script setup lang="ts">
import { type VNode, computed, h, ref } from 'vue';
import { NButton, NDrawer, NDrawerContent, NPopconfirm, NSpace, NTag, useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns, TagProps } from 'naive-ui';
import {
  type SchedulerTask,
  type SchedulerTaskQuery,
  type TaskStatus,
  type TaskType,
  fetchBatchDeleteSchedulerTask,
  fetchBatchPauseSchedulerTask,
  fetchBatchResumeSchedulerTask,
  fetchDeleteSchedulerTask,
  fetchExecuteSchedulerTask,
  fetchPauseSchedulerTask,
  fetchResumeSchedulerTask,
  fetchSchedulerTaskList
} from '@/service/api/monitor/scheduler';
import { STATUS_LIST, TASK_STATUS_OPTIONS, TASK_TYPE_LIST, TASK_TYPE_OPTIONS } from '@/service/api/monitor/types';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { useDownload } from '@/hooks/business/download';
import { defaultTransform, useNaivePaginatedTable, useTableOperate } from '@/hooks/common/table';
// 20261215-chenweihua：后端返回 ISO 时间串，统一走 formatCellTime 转本地时区展示
import { formatCellTime } from '@/utils/format';
import { $t } from '@/locales';
import ButtonIcon from '@/components/custom/button-icon.vue';
import TaskForm from './TaskForm.vue';
import TaskTrigger from './TaskTrigger.vue';

const emit = defineEmits<{
  refresh: [];
}>();

defineOptions({ name: 'SchedulerTaskList' });

const appStore = useAppStore();
const message = useMessage();
const dialog = useDialog();
const { download } = useDownload();
const { hasAuth } = useAuth();

const searchParams = ref<SchedulerTaskQuery>({
  pageNum: 1,
  pageSize: 10,
  taskName: '',
  taskType: undefined,
  status: undefined
});

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () => fetchSchedulerTaskList(searchParams.value),
    transform: response => defaultTransform(response),
    onPaginationParamsChange: params => {
      searchParams.value.pageNum = params.page;
      searchParams.value.pageSize = params.pageSize;
    },
    columns: () => [
      {
        type: 'selection',
        align: 'center',
        width: 48
      },
      {
        key: 'index',
        title: $t('common.index'),
        align: 'center',
        width: 64,
        render: (_row: SchedulerTask, index: number) => index + 1
      },
      {
        title: '任务名称',
        key: 'taskName',
        align: 'center',
        minWidth: 150,
        ellipsis: { tooltip: true }
      },
      {
        title: '任务类型',
        key: 'taskType',
        align: 'center',
        width: 120,
        render: (row: SchedulerTask) => {
          const config = TASK_TYPE_OPTIONS[row.taskType as TaskType] || { label: row.taskType, icon: '' };
          return h('span', { class: 'flex items-center gap-4px' }, [h('i', { class: config.icon }), config.label]);
        }
      },
      {
        title: '执行目标',
        key: 'execTarget',
        align: 'center',
        minWidth: 200,
        ellipsis: { tooltip: true }
      },
      {
        title: 'Cron表达式',
        key: 'cronExpression',
        align: 'center',
        width: 150,
        ellipsis: { tooltip: true }
      },
      {
        title: '状态',
        key: 'status',
        align: 'center',
        width: 100,
        render: (row: SchedulerTask) => {
          const config = TASK_STATUS_OPTIONS[row.status as TaskStatus] || { label: row.status, type: 'default' };
          return h(NTag, { type: config.type as TagProps['type'], size: 'small' }, () => config.label);
        }
      },
      {
        title: '下次执行',
        key: 'nextExecTime',
        align: 'center',
        width: 170,
        ellipsis: { tooltip: true },
        // 20261215-chenweihua：后端返回 ISO，统一走 formatCellTime
        render: (row: SchedulerTask) => formatCellTime(row.nextExecTime)
      },
      {
        title: '操作',
        key: 'operate',
        align: 'center',
        width: 220,
        fixed: 'right',
        render: (row: SchedulerTask) => {
          const btns: VNode[] = [];

          if (hasAuth('monitor:scheduler:execute')) {
            btns.push(
              h(ButtonIcon, {
                type: 'success',
                text: true,
                icon: 'material-symbols:play-arrow-rounded',
                tooltipContent: '立即执行',
                onClick: () => handleExecute(row.taskId!)
              })
            );
          }

          if (hasAuth('monitor:scheduler:edit')) {
            btns.push(
              h(ButtonIcon, {
                type: 'primary',
                text: true,
                icon: 'material-symbols:edit-outline',
                tooltipContent: $t('common.edit'),
                onClick: () => openFormDrawer(row.taskId!)
              })
            );
          }

          if (row.status === 'NORMAL' && hasAuth('monitor:scheduler:pause')) {
            btns.push(
              h(ButtonIcon, {
                type: 'warning',
                text: true,
                icon: 'material-symbols:pause-outline-rounded',
                tooltipContent: '暂停',
                onClick: () => handlePause(row.taskId!)
              })
            );
          } else if (row.status === 'PAUSED' && hasAuth('monitor:scheduler:resume')) {
            btns.push(
              h(ButtonIcon, {
                type: 'info',
                text: true,
                icon: 'material-symbols:play-outline-rounded',
                tooltipContent: '恢复',
                onClick: () => handleResume(row.taskId!)
              })
            );
          }

          if (hasAuth('monitor:scheduler:delete')) {
            btns.push(
              h(
                NPopconfirm,
                { onPositiveClick: () => handleDelete(row.taskId!) },
                {
                  trigger: () =>
                    h(ButtonIcon, {
                      type: 'error',
                      text: true,
                      icon: 'material-symbols:delete-outline-rounded',
                      tooltipContent: $t('common.delete')
                    }),
                  default: () => '确定要删除该任务吗？'
                }
              )
            );
          }

          return h(NSpace, { align: 'center', size: 'small' }, () => btns);
        }
      }
    ]
  });

// useNaivePaginatedTable 不返回 checkedRowKeys，选择态由页面自持并通过 v-model 绑定表格
const checkedRowKeys = ref<Array<string | number>>([]);

const { drawerVisible, editingData, handleEdit, onBatchDeleted } = useTableOperate(data, 'taskId', getData);

const formDrawerVisible = ref(false);
const formTaskId = ref<string | null>(null);
const triggerDrawerVisible = ref(false);
const triggerTaskId = ref<string | null>(null);

// 抽屉宽度 - 页面宽度的75%
const drawerWidth = computed(() => {
  return `${Math.round(window.innerWidth * 0.8)}px`;
});

function openFormDrawer(taskId?: string) {
  formTaskId.value = taskId || null;
  formDrawerVisible.value = true;
}

function closeFormDrawer() {
  formDrawerVisible.value = false;
  formTaskId.value = null;
}

function openTriggerDrawer(taskId: string) {
  triggerTaskId.value = taskId;
  triggerDrawerVisible.value = true;
}

function closeTriggerDrawer() {
  triggerDrawerVisible.value = false;
  triggerTaskId.value = null;
}

async function handleExecute(taskId: string) {
  const { error } = await fetchExecuteSchedulerTask(taskId);
  if (error) return;
  message.success('任务已触发执行');
  emit('refresh');
}

async function handlePause(taskId: string) {
  const { error } = await fetchPauseSchedulerTask(taskId);
  if (error) return;
  message.success('任务已暂停');
  await getData();
  emit('refresh');
}

async function handleResume(taskId: string) {
  const { error } = await fetchResumeSchedulerTask(taskId);
  if (error) return;
  message.success('任务已恢复');
  await getData();
  emit('refresh');
}

async function handleDelete(taskId: string) {
  const { error } = await fetchDeleteSchedulerTask(taskId);
  if (error) return;
  message.success($t('common.deleteSuccess'));
  await getData();
  emit('refresh');
}

async function handleBatchDelete() {
  const ids = checkedRowKeys.value;
  if (ids.length === 0) {
    message.warning($t('common.noSelectRecord'));
    return;
  }
  dialog.warning({
    title: '批量删除',
    content: `确定要删除选中的 ${ids.length} 个任务吗？`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      const { error } = await fetchBatchDeleteSchedulerTask(ids as string[]);
      if (error) return;
      message.success($t('common.deleteSuccess'));
      onBatchDeleted();
      emit('refresh');
    }
  });
}

async function handleBatchPause() {
  const ids = checkedRowKeys.value;
  if (ids.length === 0) {
    message.warning($t('common.noSelectRecord'));
    return;
  }
  const { error } = await fetchBatchPauseSchedulerTask(ids as string[]);
  if (error) return;
  message.success('批量暂停成功');
  await getData();
  emit('refresh');
}

async function handleBatchResume() {
  const ids = checkedRowKeys.value;
  if (ids.length === 0) {
    message.warning($t('common.noSelectRecord'));
    return;
  }
  const { error } = await fetchBatchResumeSchedulerTask(ids as string[]);
  if (error) return;
  message.success('批量恢复成功');
  await getData();
  emit('refresh');
}

function handleSearch() {
  getDataByPage();
}

function handleReset() {
  searchParams.value = {
    pageNum: 1,
    pageSize: 10,
    taskName: '',
    taskType: undefined,
    status: undefined
  };
  getDataByPage();
}

function handleFormSuccess() {
  closeFormDrawer();
  getData();
  emit('refresh');
}

function handleExport() {
  download('/monitor/scheduler/task/export', searchParams.value, `定时任务_${Date.now()}.xlsx`);
}
</script>

<template>
  <div class="flex-col-stretch gap-16px overflow-hidden">
    <!-- 搜索区域 -->
    <NCard :bordered="false" size="small">
      <NForm :model="searchParams" :show-feedback="false" inline label-placement="left">
        <NFormItem label="任务名称">
          <NInput
            v-model:value="searchParams.taskName"
            placeholder="请输入任务名称"
            clearable
            class="w-200px"
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NFormItem label="任务类型">
          <NSelect
            v-model:value="searchParams.taskType"
            :options="TASK_TYPE_LIST"
            placeholder="请选择任务类型"
            clearable
            class="w-150px"
          />
        </NFormItem>
        <NFormItem label="任务状态">
          <NSelect
            v-model:value="searchParams.status"
            :options="STATUS_LIST"
            placeholder="请选择状态"
            clearable
            class="w-120px"
          />
        </NFormItem>
        <NFormItem>
          <NSpace>
            <NButton type="primary" @click="handleSearch">
              <Icon class="mr-4px" icon="material-symbols:search" />
              {{ $t('common.search') }}
            </NButton>
            <NButton @click="handleReset">
              <Icon class="mr-4px" icon="material-symbols:refresh" />
              {{ $t('common.reset') }}
            </NButton>
          </NSpace>
        </NFormItem>
      </NForm>
    </NCard>

    <!-- 表格区域 -->
    <NCard :bordered="false" size="small" class="flex-1-hidden">
      <template #header-extra>
        <TableHeaderOperation
          v-model:columns="columnChecks"
          :disabled-delete="checkedRowKeys.length === 0"
          :loading="loading"
          :show-add="hasAuth('monitor:scheduler:add')"
          :show-delete="hasAuth('monitor:scheduler:delete')"
          :show-export="hasAuth('monitor:scheduler:export')"
          @add="openFormDrawer()"
          @delete="handleBatchDelete"
          @export="handleExport"
          @refresh="getData"
        >
          <template #prefix>
            <NButton
              v-if="hasAuth('monitor:scheduler:pause')"
              type="warning"
              ghost
              size="small"
              :disabled="checkedRowKeys.length === 0"
              @click="handleBatchPause"
            >
              <Icon class="mr-4px" icon="material-symbols:pause-outline-rounded" />
              批量暂停
            </NButton>
            <NButton
              v-if="hasAuth('monitor:scheduler:resume')"
              type="info"
              ghost
              size="small"
              :disabled="checkedRowKeys.length === 0"
              @click="handleBatchResume"
            >
              <Icon class="mr-4px" icon="material-symbols:play-outline-rounded" />
              批量恢复
            </NButton>
          </template>
        </TableHeaderOperation>
      </template>

      <NDataTable
        v-model:checked-row-keys="checkedRowKeys"
        :columns="columns"
        :data="data"
        :flex-height="!appStore.isMobile"
        :loading="loading"
        :pagination="mobilePagination"
        :remote="true"
        :row-key="(row: SchedulerTask) => row.taskId ?? ''"
        :scroll-x="scrollX"
        class="sm:h-full"
      />
    </NCard>

    <!-- 任务表单抽屉 -->
    <NDrawer v-model:show="formDrawerVisible" :width="drawerWidth" display-directive="if">
      <NDrawerContent :title="formTaskId ? '编辑任务' : '新增任务'" closable>
        <TaskForm :task-id="formTaskId" @success="handleFormSuccess" @cancel="closeFormDrawer" />
      </NDrawerContent>
    </NDrawer>

    <!-- 触发器配置抽屉 -->
    <NDrawer v-model:show="triggerDrawerVisible" :width="500" display-directive="if">
      <NDrawerContent title="触发器配置" closable>
        <TaskTrigger :task-id="triggerTaskId" @close="closeTriggerDrawer" />
      </NDrawerContent>
    </NDrawer>
  </div>
</template>
