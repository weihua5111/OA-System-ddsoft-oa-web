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
  type SnailJobLog,
  type SnailJobLogQuery,
  fetchCleanSnailJobLog,
  fetchDeleteSnailJobLog,
  fetchSnailJobLogDetail,
  fetchSnailJobLogList
} from '@/service/api/monitor/snailjob';
import { EXECUTE_STATUS_MAP, EXECUTE_STATUS_SELECT } from '@/service/api/monitor/snailjob-types';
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

defineOptions({ name: 'SnailJobLog' });

const appStore = useAppStore();
const message = useMessage();
const dialog = useDialog();
const { download } = useDownload();
const { hasAuth } = useAuth();

const searchParams = ref<SnailJobLogQuery>({
  pageNum: 1,
  pageSize: 10,
  jobId: undefined,
  executeStatus: undefined
});

// NInput 只能绑定字符串，jobId 查询参数为 number，使用独立字符串输入态并在取数时转换
const jobIdInput = ref('');

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () =>
      fetchSnailJobLogList({
        ...searchParams.value,
        jobId: jobIdInput.value ? Number(jobIdInput.value) : undefined
      }),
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
        render: (_row: SnailJobLog, index: number) => index + 1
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
        width: 100,
        ellipsis: { tooltip: true }
      },
      {
        title: '任务类型',
        key: 'taskType',
        align: 'center',
        width: 100,
        ellipsis: { tooltip: true }
      },
      {
        title: '执行状态',
        key: 'executeStatus',
        align: 'center',
        width: 100,
        render: (row: SnailJobLog) => {
          const config = EXECUTE_STATUS_MAP[row.executeStatus as string] || {
            label: row.executeStatus,
            type: 'default'
          };
          return h(NTag, { type: config.type as TagProps['type'], size: 'small' }, () => config.label);
        }
      },
      {
        title: '执行时间',
        key: 'executeTime',
        align: 'center',
        width: 170,
        ellipsis: { tooltip: true },
        // 20261215-chenweihua：后端返回 ISO，统一走 formatCellTime
        render: (row: SnailJobLog) => formatCellTime(row.executeTime)
      },
      {
        title: '执行耗时',
        key: 'executeDuration',
        align: 'center',
        width: 110,
        render: (row: SnailJobLog) => {
          const duration = row.executeDuration || 0;
          const color = duration > 5000 ? 'error' : duration > 2000 ? 'warning' : 'success';
          return h(NTag, { type: color, size: 'small' }, () => `${duration}ms`);
        }
      },
      {
        title: '失败原因',
        key: 'failReason',
        align: 'center',
        minWidth: 150,
        ellipsis: { tooltip: true },
        render: (row: SnailJobLog) => {
          if (row.executeStatus === '1' || row.executeStatus === '2') {
            return h(
              'span',
              { class: 'text-error cursor-pointer' },
              {
                default: () => row.failReason || '查看详情'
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
        render: (row: SnailJobLog) => {
          const btns: VNode[] = [];
          if (hasAuth('snailjob:log:query')) {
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
          if (hasAuth('snailjob:log:remove')) {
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
const logDetail = ref<SnailJobLog | null>(null);

// 模板里 NDrawer 的 :width 绑定的是这个变量。原文件漏了定义，渲染时会报
// "Property 'drawerWidth' was accessed during render but is not defined"，
// 抽屉退化成 NDrawer 的默认宽度。写法与同模块 scheduler/TaskList.vue 保持一致。
const drawerWidth = computed(() => `${Math.round(window.innerWidth * 0.8)}px`);

async function viewLogDetail(logId: number) {
  try {
    const { data: detail } = await fetchSnailJobLogDetail(logId);
    if (detail) logDetail.value = detail;
    detailVisible.value = true;
  } catch {
    message.error('加载日志详情失败');
  }
}

async function handleDelete(logId: number) {
  const { error } = await fetchDeleteSnailJobLog([logId]);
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
    content: `确定要删除选中的 ${ids.length} 条记录吗？`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      // fetchDeleteSnailJobLog 本身接收 ids[] 并拼成 DELETE /snailjob/log/1,2,3，
      // 单条删除与批量删除是同一个后端端点，无需另设 fetchBatchDeleteSnailJobLog。
      const { error } = await fetchDeleteSnailJobLog(ids as number[]);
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
    content: '确定要清空所有执行记录吗？此操作不可恢复！',
    positiveText: '确认清空',
    negativeText: '取消',
    onPositiveClick: async () => {
      const { error } = await fetchCleanSnailJobLog();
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
  jobIdInput.value = '';
  searchParams.value = {
    pageNum: 1,
    pageSize: 10,
    jobId: undefined,
    executeStatus: undefined
  };
  getDataByPage();
}

function handleExport() {
  download('/snailjob/log/export', searchParams.value, `SnailJob执行日志_${Date.now()}.xlsx`);
}
</script>

<template>
  <div class="flex-col-stretch gap-16px overflow-hidden">
    <!-- 搜索区域 -->
    <NCard :bordered="false" size="small">
      <NForm :model="searchParams" :show-feedback="false" inline label-placement="left">
        <NFormItem label="任务ID">
          <NInput
            v-model:value="jobIdInput"
            placeholder="请输入任务ID"
            clearable
            class="w-150px"
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NFormItem label="执行状态">
          <NSelect
            v-model:value="searchParams.executeStatus"
            :options="EXECUTE_STATUS_SELECT"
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
          :show-delete="hasAuth('snailjob:log:remove')"
          :show-export="hasAuth('snailjob:log:export')"
          @delete="handleBatchDelete"
          @export="handleExport"
          @refresh="getData"
        >
          <template #prefix>
            <NButton v-if="hasAuth('snailjob:log:clean')" type="error" ghost size="small" @click="handleCleanAll">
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
        :row-key="(row: SnailJobLog) => row.logId ?? 0"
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
              {{ logDetail.jobName }}
            </NDescriptionsItem>
            <NDescriptionsItem label="任务组">
              {{ logDetail.jobGroup }}
            </NDescriptionsItem>
            <NDescriptionsItem label="执行状态">
              <NTag
                :type="(EXECUTE_STATUS_MAP[logDetail.executeStatus as string]?.type as TagProps['type']) || 'default'"
                size="small"
              >
                {{ EXECUTE_STATUS_MAP[logDetail.executeStatus as string]?.label || logDetail.executeStatus }}
              </NTag>
            </NDescriptionsItem>
            <NDescriptionsItem label="执行时间">
              <!-- 20261215-chenweihua：后端返回 ISO，统一走 formatCellTime -->
              {{ formatCellTime(logDetail.executeTime) }}
            </NDescriptionsItem>
            <NDescriptionsItem label="执行耗时">{{ logDetail.executeDuration }}ms</NDescriptionsItem>
            <NDescriptionsItem label="服务器地址">
              {{ logDetail.machineAddress || '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="重试次数">
              {{ logDetail.retryCount ?? 0 }}
            </NDescriptionsItem>
            <NDescriptionsItem label="执行参数" :span="2">
              <NCode v-if="logDetail.executorParam" :code="logDetail.executorParam" language="json" />
              <span v-else class="text-gray-4">-</span>
            </NDescriptionsItem>
            <NDescriptionsItem v-if="logDetail.failReason" label="失败原因" :span="2">
              <div class="text-error">{{ logDetail.failReason }}</div>
            </NDescriptionsItem>
            <NDescriptionsItem label="创建时间">
              <!-- 20261215-chenweihua：后端返回 ISO，统一走 formatCellTime -->
              {{ formatCellTime(logDetail.createTime) }}
            </NDescriptionsItem>
            <NDescriptionsItem label="备注">
              {{ logDetail.remark || '-' }}
            </NDescriptionsItem>
          </NDescriptions>
        </NScrollbar>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>
