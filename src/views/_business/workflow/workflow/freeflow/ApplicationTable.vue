<script setup lang="ts">
/**
 * 自由流程申请列表页面
 * 显示用户提交的自由流程申请记录
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NDataTable, NEmpty, NInput, NSpace, NSpin, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import * as workflowApi from '@/service/api/workflow';
import type { FlowInstance } from '@/service/api/workflow/types';
import { $t } from '@/locales';

defineOptions({ name: 'WorkflowFreeFlowApplicationTable' });

/**
 * 兼容桥接：fetchFreeFlowApplyList 尚未在 src/service 层实现（全仓无导出、无后端端点）。
 * service 补齐同名导出后自动启用；缺失时调用抛出明确错误。待 service 补接口后删除桥接。
 */
type FreeFlowApplyListParams = { pageNum: number; pageSize: number; keyword?: string };
type FreeFlowApplyListResult = { list?: FlowInstance[]; total?: number };
type FreeFlowApplyListApi = (
  params: FreeFlowApplyListParams
) => Promise<{ data: FreeFlowApplyListResult | null; error: unknown }>;
const fetchFreeFlowApplyList: FreeFlowApplyListApi =
  (workflowApi as unknown as { fetchFreeFlowApplyList?: FreeFlowApplyListApi }).fetchFreeFlowApplyList ??
  (async () => {
    throw new Error('fetchFreeFlowApplyList 服务接口尚未实现');
  });

const router = useRouter();
const message = useMessage();

// 状态
const loading = ref(false);
const tableData = ref<FlowInstance[]>([]);
const pagination = reactive({
  page: 1,
  pageSize: 20,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100],
  onChange: (page: number) => {
    pagination.page = page;
    loadData();
  },
  onUpdatePageSize: (size: number) => {
    pagination.pageSize = size;
    pagination.page = 1;
    loadData();
  }
});
const total = ref(0);

// 搜索
const searchKeyword = ref('');

// 表格列定义
const columns = computed<DataTableColumns<FlowInstance>>(() => [
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_row, index) => {
      return (pagination.page - 1) * pagination.pageSize + index + 1;
    }
  },
  {
    title: $t('workflow.form.title'),
    key: 'title',
    minWidth: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('workflow.processName'),
    key: 'definitionName',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('workflow.freeflow.targetUser'),
    key: 'currentHandlerName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('workflow.step.name'),
    key: 'currentStepName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('workflow.processStatus'),
    key: 'status',
    width: 100,
    render: row => {
      const statusMap: Record<string, { type: 'success' | 'warning' | 'error' | 'info' | 'default'; label: string }> = {
        running: { type: 'success', label: $t('workflow.status.running') },
        pending: { type: 'warning', label: $t('workflow.status.pending') },
        completed: { type: 'info', label: $t('workflow.status.completed') },
        cancelled: { type: 'default', label: $t('workflow.status.cancelled') }
      };
      const config = statusMap[row.status] || statusMap.running;
      return h(NTag, { type: config.type, size: 'small' }, () => config.label);
    }
  },
  {
    title: $t('common.createTime'),
    key: 'startTime',
    width: 170,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('common.operate'),
    key: 'actions',
    width: 120,
    fixed: 'right',
    render: row => {
      return h(
        NButton,
        {
          size: 'small',
          type: 'primary',
          onClick: () => handleView(row)
        },
        () => $t('workflow.view')
      );
    }
  }
]);

// 方法

/** 加载申请列表 */
async function loadData() {
  loading.value = true;
  try {
    const params = {
      pageNum: pagination.page,
      pageSize: pagination.pageSize,
      keyword: searchKeyword.value || undefined
    };

    const res = await fetchFreeFlowApplyList(params);
    tableData.value = res.data?.list || [];
    total.value = res.data?.total || 0;
  } catch {
    message.error('加载申请列表失败');
  } finally {
    loading.value = false;
  }
}

/** 搜索 */
function handleSearch() {
  pagination.page = 1;
  loadData();
}

/** 重置 */
function handleReset() {
  searchKeyword.value = '';
  pagination.page = 1;
  loadData();
}

/** 查看详情 */
function handleView(row: FlowInstance) {
  router.push({
    path: '/workflow/form',
    query: {
      instanceId: row.id,
      view: 'true'
    }
  });
}

/** 刷新 */
function handleRefresh() {
  loadData();
}

/** 新建申请 */
function handleCreate() {
  router.push('/workflow/freeflow/apply');
}

// 生命周期
onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="h-full">
    <NCard :bordered="false" class="h-full">
      <template #header>
        <div class="flex items-center justify-between">
          <span class="text-base font-medium">{{ $t('workflow.freeflow.applicationList') }}</span>
          <NSpace>
            <NButton type="primary" @click="handleCreate">
              <template #icon>
                <Icon icon="material-symbols:add" aria-hidden="true" />
              </template>
              {{ $t('workflow.freeflow.newApplication') }}
            </NButton>
            <NButton @click="handleRefresh">
              <template #icon>
                <Icon icon="material-symbols:refresh" aria-hidden="true" />
              </template>
              {{ $t('common.refresh') }}
            </NButton>
          </NSpace>
        </div>
      </template>

      <!-- 搜索栏 -->
      <div class="mb-4 flex flex-wrap gap-3">
        <NInput
          v-model:value="searchKeyword"
          :placeholder="$t('workflow.searchPlaceholder')"
          clearable
          style="width: 240px"
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <Icon icon="material-symbols:search" aria-hidden="true" />
          </template>
        </NInput>

        <NSpace>
          <NButton type="primary" @click="handleSearch">
            {{ $t('common.search') }}
          </NButton>
          <NButton @click="handleReset">
            {{ $t('common.reset') }}
          </NButton>
        </NSpace>
      </div>

      <!-- 数据表格 -->
      <NDataTable
        v-model:loading="loading"
        :columns="columns"
        :data="tableData"
        :pagination="pagination"
        :row-key="(row: FlowInstance) => row.id"
        :scroll-x="1200"
        striped
      />

      <NEmpty v-if="!loading && tableData.length === 0" :description="$t('workflow.noData')" class="mt-8" />
    </NCard>
  </div>
</template>
