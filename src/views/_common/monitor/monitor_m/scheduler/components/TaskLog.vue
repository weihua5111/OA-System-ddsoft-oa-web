<script setup lang="ts">
import { type VNode, computed, h, ref } from 'vue';
import {
  NButton,
  NCard,
  NCode,
  NDescriptions,
  NDescriptionsItem,
  NDrawer,
  NDrawerContent,
  NScrollbar,
  NSpace,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, TagProps } from 'naive-ui';
import {
  type ExecStatus,
  type TaskExecLog,
  type TaskExecLogQuery,
  fetchBatchDeleteTaskExecLog,
  fetchCleanTaskExecLog,
  fetchDeleteTaskExecLog,
  fetchTaskExecLogDetail,
  fetchTaskExecLogList
} from '@/service/api/monitor/scheduler';
import { EXEC_STATUS_LIST, EXEC_STATUS_OPTIONS } from '@/service/api/monitor/types';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { useDownload } from '@/hooks/business/download';
import { defaultTransform, useNaivePaginatedTable } from '@/hooks/common/table';
// 20261215-chenweihua：后端返回 ISO 时间串，统一走 formatCellTime 转本地时区展示
import { formatCellTime } from '@/utils/format';
import { $t } from '@/locales';
import ButtonIcon from '@/components/custom/button-icon.vue';

const emit = defineEmits<{
  refresh: [];
}>();

defineOptions({ name: 'SchedulerTaskLog' });

const appStore = useAppStore();
const message = useMessage();
const dialog = useDialog();
const { download } = useDownload();
const { hasAuth } = useAuth();

const searchParams = ref<TaskExecLogQuery>({
  pageNum: 1,
  pageSize: 10,
  taskId: undefined,
  execStatus: undefined
});

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () => fetchTaskExecLogList(searchParams.value),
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
        render: (_row: TaskExecLog, index: number) => index + 1
      },
      {
        title: '任务名称',
        key: 'taskName',
        align: 'center',
        minWidth: 150,
        ellipsis: { tooltip: true }
      },
      {
        title: '执行状态',
        key: 'execStatus',
        align: 'center',
        width: 100,
        render: (row: TaskExecLog) => {
          const config = EXEC_STATUS_OPTIONS[row.execStatus as ExecStatus] || {
            label: row.execStatus,
            type: 'default'
          };
          return h(NTag, { type: config.type as TagProps['type'], size: 'small' }, () => config.label);
        }
      },
      {
        title: '执行时间',
        key: 'execTime',
        align: 'center',
        width: 170,
        ellipsis: { tooltip: true },
        // 20261215-chenweihua：后端返回 ISO，统一走 formatCellTime
        render: (row: TaskExecLog) => formatCellTime(row.execTime)
      },
      {
        title: '执行耗时',
        key: 'execDuration',
        align: 'center',
        width: 100,
        render: (row: TaskExecLog) => {
          const duration = row.execDuration || 0;
          const color = duration > 5000 ? 'error' : duration > 2000 ? 'warning' : 'success';
          return h(NTag, { type: color, size: 'small' }, () => `${duration}ms`);
        }
      },
      {
        title: '错误信息',
        key: 'errorMsg',
        align: 'center',
        minWidth: 150,
        ellipsis: { tooltip: true },
        render: (row: TaskExecLog) => {
          if (row.execStatus === 'FAIL' || row.execStatus === 'TIMEOUT') {
            return h(
              'span',
              { class: 'text-error cursor-pointer' },
              {
                default: () => row.errorMsg || '查看详情'
              }
            );
          }
          return h('span', { class: 'text-gray-4' }, () => '-');
        }
      },
      {
        title: '操作',
        key: 'operate',
        align: 'center',
        width: 100,
        render: (row: TaskExecLog) => {
          const btns: VNode[] = [];
          if (hasAuth('monitor:scheduler:log:view')) {
            btns.push(
              h(ButtonIcon, {
                type: 'primary',
                text: true,
                icon: 'material-symbols:visibility-outline',
                tooltipContent: '查看详情',
                onClick: () => viewLogDetail(row.logId!)
              })
            );
          }
          if (hasAuth('monitor:scheduler:log:delete')) {
            btns.push(
              h(ButtonIcon, {
                type: 'error',
                text: true,
                icon: 'material-symbols:delete-outline-rounded',
                tooltipContent: $t('common.delete'),
                onClick: () => handleDelete(row.logId!)
              })
            );
          }
          return h(NSpace, { align: 'center', size: 'small' }, () => btns);
        }
      }
    ]
  });

// useNaivePaginatedTable 不返回 checkedRowKeys，选择态由页面自持并通过 v-model 绑定表格
const checkedRowKeys = ref<Array<string | number>>([]);

const detailVisible = ref(false);
const logDetail = ref<TaskExecLog | null>(null);

// 模板第 326 行 NDrawer 的 :width 绑定了这个变量，但原文件从未定义它 —— 渲染时会报
// "Property 'drawerWidth' was accessed during render but is not defined"，抽屉退化成
// NDrawer 的默认宽度。写法与同目录 TaskList.vue 保持一致。
const drawerWidth = computed(() => `${Math.round(window.innerWidth * 0.8)}px`);

async function viewLogDetail(logId: string) {
  try {
    const { data: detail } = await fetchTaskExecLogDetail(logId);
    if (detail) logDetail.value = detail;
    detailVisible.value = true;
  } catch {
    message.error('加载日志详情失败');
  }
}

async function handleDelete(logId: string) {
  const { error } = await fetchDeleteTaskExecLog(logId);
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
    content: `确定要删除选中的 ${ids.length} 条日志吗？`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      const { error } = await fetchBatchDeleteTaskExecLog(ids as string[]);
      if (error) return;
      message.success($t('common.deleteSuccess'));
      await getData();
      emit('refresh');
    }
  });
}

async function handleCleanAll() {
  dialog.warning({
    title: '清空日志',
    content: '确定要清空所有执行日志吗？此操作不可恢复！',
    positiveText: '确认清空',
    negativeText: '取消',
    onPositiveClick: async () => {
      const { error } = await fetchCleanTaskExecLog();
      if (error) return;
      message.success('日志已清空');
      await getData();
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
    taskId: undefined,
    execStatus: undefined
  };
  getDataByPage();
}

function handleExport() {
  download('/monitor/scheduler/log/export', searchParams.value, `执行日志_${Date.now()}.xlsx`);
}
</script>

<template>
  <div class="flex-col-stretch gap-16px overflow-hidden">
    <!-- 搜索区域 -->
    <NCard :bordered="false" size="small">
      <NForm :model="searchParams" :show-feedback="false" inline label-placement="left">
        <NFormItem label="任务ID">
          <NInput
            v-model:value="searchParams.taskId"
            placeholder="请输入任务ID"
            clearable
            class="w-150px"
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NFormItem label="执行状态">
          <NSelect
            v-model:value="searchParams.execStatus"
            :options="EXEC_STATUS_LIST"
            placeholder="请选择执行状态"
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
          :show-add="false"
          :show-delete="hasAuth('monitor:scheduler:log:delete')"
          :show-export="hasAuth('monitor:scheduler:log:export')"
          @delete="handleBatchDelete"
          @export="handleExport"
          @refresh="getData"
        >
          <template #prefix>
            <NButton
              v-if="hasAuth('monitor:scheduler:log:clean')"
              type="error"
              ghost
              size="small"
              @click="handleCleanAll"
            >
              <Icon class="mr-4px" icon="material-symbols:delete-sweep-outline" />
              清空日志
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
        :row-key="(row: TaskExecLog) => row.logId ?? ''"
        :scroll-x="scrollX"
        class="sm:h-full"
      />
    </NCard>

    <!-- 日志详情抽屉 -->
    <NDrawer v-model:show="detailVisible" :width="drawerWidth" display-directive="if">
      <NDrawerContent title="执行日志详情" closable>
        <NScrollbar v-if="logDetail" class="pr-16px">
          <NDescriptions label-placement="left" bordered size="small">
            <NDescriptionsItem label="任务名称">
              {{ logDetail.taskName }}
            </NDescriptionsItem>
            <NDescriptionsItem label="执行状态">
              <NTag
                :type="(EXEC_STATUS_OPTIONS[logDetail.execStatus as ExecStatus]?.type as TagProps['type']) || 'default'"
                size="small"
              >
                {{ EXEC_STATUS_OPTIONS[logDetail.execStatus as ExecStatus]?.label || logDetail.execStatus }}
              </NTag>
            </NDescriptionsItem>
            <NDescriptionsItem label="执行时间">
              <!-- 20261215-chenweihua：后端返回 ISO，统一走 formatCellTime -->
              {{ formatCellTime(logDetail.execTime) }}
            </NDescriptionsItem>
            <NDescriptionsItem label="执行耗时">{{ logDetail.execDuration }}ms</NDescriptionsItem>
            <NDescriptionsItem label="执行参数" :span="2">
              <NCode v-if="logDetail.execParams" :code="logDetail.execParams" language="json" />
              <span v-else class="text-gray-4">-</span>
            </NDescriptionsItem>
            <NDescriptionsItem label="返回结果" :span="2">
              <NCode
                v-if="logDetail.returnValue"
                :code="logDetail.returnValue"
                language="json"
                class="max-h-200px overflow-auto"
              />
              <span v-else class="text-gray-4">-</span>
            </NDescriptionsItem>
            <NDescriptionsItem v-if="logDetail.errorMsg" label="错误信息" :span="2">
              <div class="text-error">{{ logDetail.errorMsg }}</div>
            </NDescriptionsItem>
            <NDescriptionsItem v-if="logDetail.stackTrace" label="堆栈信息" :span="2">
              <NCode :code="logDetail.stackTrace" language="java" class="max-h-300px overflow-auto text-12px" />
            </NDescriptionsItem>
          </NDescriptions>
        </NScrollbar>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>
