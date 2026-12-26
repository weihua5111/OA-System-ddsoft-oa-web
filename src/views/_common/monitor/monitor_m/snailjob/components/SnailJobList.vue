<script setup lang="ts">
import { type VNode, h, ref } from 'vue';
import {
  NButton,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NPopconfirm,
  NSpace,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, TagProps } from 'naive-ui';
import {
  type SnailJob,
  type SnailJobQuery,
  fetchDeleteSnailJob,
  fetchPauseSnailJob,
  fetchResumeSnailJob,
  fetchRunSnailJob,
  fetchSnailJobList
} from '@/service/api/monitor/snailjob';
import {
  EXECUTOR_TYPE_MAP,
  EXECUTOR_TYPE_SELECT,
  SNAIL_JOB_STATUS_MAP,
  STATUS_LIST,
  TASK_TYPE_MAP,
  TASK_TYPE_SELECT
} from '@/service/api/monitor/snailjob-types';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { useDownload } from '@/hooks/business/download';
import { defaultTransform, useNaivePaginatedTable } from '@/hooks/common/table';
// 20261215-chenweihua：后端返回 ISO 时间串，统一走 formatCellTime 转本地时区展示
import { formatCellTime } from '@/utils/format';
import { $t } from '@/locales';
import ButtonIcon from '@/components/custom/button-icon.vue';
import SnailJobForm from './SnailJobForm.vue';

const emit = defineEmits<{
  refresh: [];
}>();

defineOptions({ name: 'SnailJobList' });

const appStore = useAppStore();
const message = useMessage();
const dialog = useDialog();
const { download } = useDownload();
const { hasAuth } = useAuth();

const searchParams = ref<SnailJobQuery>({
  pageNum: 1,
  pageSize: 10,
  jobName: '',
  jobGroup: '',
  status: undefined,
  executorType: undefined,
  taskType: undefined
});

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () => fetchSnailJobList(searchParams.value),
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
        render: (_row: SnailJob, index: number) => index + 1
      },
      {
        title: '任务名称',
        key: 'jobName',
        align: 'center',
        minWidth: 150,
        ellipsis: { tooltip: true }
      },
      {
        title: '任务组',
        key: 'jobGroup',
        align: 'center',
        width: 120,
        ellipsis: { tooltip: true }
      },
      {
        title: '执行器类型',
        key: 'executorType',
        align: 'center',
        width: 120,
        render: (row: SnailJob) => {
          const config = EXECUTOR_TYPE_MAP[row.executorType as string] || { label: row.executorType, icon: '' };
          return h('span', { class: 'flex items-center gap-4px' }, [h('i', { class: config.icon }), config.label]);
        }
      },
      {
        title: '任务类型',
        key: 'taskType',
        align: 'center',
        width: 100,
        render: (row: SnailJob) => {
          const config = TASK_TYPE_MAP[row.taskType as string] || { label: row.taskType, description: '' };
          return h(NTag, { type: 'info', size: 'small' }, () => config.label);
        }
      },
      {
        title: 'Cron表达式',
        key: 'cronExpression',
        align: 'center',
        width: 140,
        ellipsis: { tooltip: true }
      },
      {
        title: '状态',
        key: 'status',
        align: 'center',
        width: 90,
        render: (row: SnailJob) => {
          const config = SNAIL_JOB_STATUS_MAP[row.status as string] || { label: row.status, type: 'default' };
          return h(NTag, { type: config.type as TagProps['type'], size: 'small' }, () => config.label);
        }
      },
      {
        title: '下次执行',
        key: 'nextFireTime',
        align: 'center',
        width: 170,
        ellipsis: { tooltip: true },
        // 20261215-chenweihua：后端返回 ISO，统一走 formatCellTime
        render: (row: SnailJob) => formatCellTime(row.nextFireTime)
      },
      {
        title: '操作',
        key: 'operate',
        align: 'center',
        width: 220,
        fixed: 'right',
        render: (row: SnailJob) => {
          const btns: VNode[] = [];

          if (hasAuth('snailjob:task:run')) {
            btns.push(
              h(ButtonIcon, {
                type: 'success',
                text: true,
                icon: 'material-symbols:play-arrow-rounded',
                tooltipContent: '立即执行',
                onClick: () => handleRun(row.jobId!)
              })
            );
          }

          if (hasAuth('snailjob:task:edit')) {
            btns.push(
              h(ButtonIcon, {
                type: 'primary',
                text: true,
                icon: 'material-symbols:edit-outline',
                tooltipContent: $t('common.edit'),
                onClick: () => openFormDrawer(row.jobId!)
              })
            );
          }

          if (row.status === '1' && hasAuth('snailjob:task:pause')) {
            btns.push(
              h(ButtonIcon, {
                type: 'warning',
                text: true,
                icon: 'material-symbols:pause-outline-rounded',
                tooltipContent: '暂停',
                onClick: () => handlePause(row.jobId!)
              })
            );
          } else if (row.status === '2' && hasAuth('snailjob:task:resume')) {
            btns.push(
              h(ButtonIcon, {
                type: 'info',
                text: true,
                icon: 'material-symbols:play-outline-rounded',
                tooltipContent: '恢复',
                onClick: () => handleResume(row.jobId!)
              })
            );
          }

          if (hasAuth('snailjob:task:remove')) {
            btns.push(
              h(
                NPopconfirm,
                { onPositiveClick: () => handleDelete(row.jobId!) },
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

const formDrawerVisible = ref(false);
const formJobId = ref<number | null>(null);

function openFormDrawer(jobId?: number) {
  formJobId.value = jobId || null;
  formDrawerVisible.value = true;
}

function closeFormDrawer() {
  formDrawerVisible.value = false;
  formJobId.value = null;
}

async function handleRun(jobId: number) {
  const { error } = await fetchRunSnailJob(jobId);
  if (error) return;
  message.success('任务已触发执行');
  emit('refresh');
}

async function handlePause(jobId: number) {
  const { error } = await fetchPauseSnailJob(jobId);
  if (error) return;
  message.success('任务已暂停');
  await getData();
  emit('refresh');
}

async function handleResume(jobId: number) {
  const { error } = await fetchResumeSnailJob(jobId);
  if (error) return;
  message.success('任务已恢复');
  await getData();
  emit('refresh');
}

async function handleDelete(jobId: number) {
  const { error } = await fetchDeleteSnailJob([jobId]);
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
      const { error } = await fetchDeleteSnailJob(ids as number[]);
      if (error) return;
      message.success($t('common.deleteSuccess'));
      await getData();
      checkedRowKeys.value = [];
      emit('refresh');
    }
  });
}

function handleSearch() {
  getDataByPage();
}

function handleReset() {
  searchParams.value = {
    pageNum: 1,
    pageSize: 10,
    jobName: '',
    jobGroup: '',
    status: undefined,
    executorType: undefined,
    taskType: undefined
  };
  getDataByPage();
}

function handleFormSuccess() {
  closeFormDrawer();
  getData();
  emit('refresh');
}

function handleExport() {
  download('/snailjob/task/export', searchParams.value, `SnailJob任务_${Date.now()}.xlsx`);
}
</script>

<template>
  <div class="flex-col-stretch gap-16px overflow-hidden">
    <!-- 搜索区域 -->
    <NCard :bordered="false" size="small">
      <NForm :model="searchParams" :show-feedback="false" inline label-placement="left">
        <NFormItem label="任务名称">
          <NInput
            v-model:value="searchParams.jobName"
            placeholder="请输入任务名称"
            clearable
            class="w-180px"
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NFormItem label="任务组">
          <NInput
            v-model:value="searchParams.jobGroup"
            placeholder="请输入任务组"
            clearable
            class="w-150px"
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NFormItem label="执行器类型">
          <NSelect
            v-model:value="searchParams.executorType"
            :options="EXECUTOR_TYPE_SELECT"
            placeholder="请选择"
            clearable
            class="w-130px"
          />
        </NFormItem>
        <NFormItem label="任务类型">
          <NSelect
            v-model:value="searchParams.taskType"
            :options="TASK_TYPE_SELECT"
            placeholder="请选择"
            clearable
            class="w-120px"
          />
        </NFormItem>
        <NFormItem label="任务状态">
          <NSelect
            v-model:value="searchParams.status"
            :options="STATUS_LIST"
            placeholder="请选择"
            clearable
            class="w-100px"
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
          :show-add="hasAuth('snailjob:task:add')"
          :show-delete="hasAuth('snailjob:task:remove')"
          :show-export="hasAuth('snailjob:task:export')"
          @add="openFormDrawer()"
          @delete="handleBatchDelete"
          @export="handleExport"
          @refresh="getData"
        />
      </template>

      <NDataTable
        v-model:checked-row-keys="checkedRowKeys"
        :columns="columns"
        :data="data"
        :flex-height="!appStore.isMobile"
        :loading="loading"
        :pagination="mobilePagination"
        :remote="true"
        :row-key="(row: SnailJob) => row.jobId ?? 0"
        :scroll-x="scrollX"
        class="sm:h-full"
      />
    </NCard>

    <!-- 任务表单抽屉 -->
    <NDrawer v-model:show="formDrawerVisible" :width="680" display-directive="if">
      <NDrawerContent :title="formJobId ? '编辑任务' : '新增任务'" closable>
        <SnailJobForm :job-id="formJobId" @success="handleFormSuccess" @cancel="closeFormDrawer" />
      </NDrawerContent>
    </NDrawer>
  </div>
</template>
