<script setup lang="ts">
/**
 * 流程模型操作日志面板
 * 可搜索、可导出
 */
import { onMounted, reactive, ref } from 'vue';
import { h } from 'vue';
import { NButton, NCard, NDataTable, NDatePicker, NInput, NSelect, NSpace, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { request } from '@/service/request';
import Icon from '@/components/common/Icon.vue';
import { getAuthorization } from '@/service/request/shared';

interface ModelOpLogRecord {
  id: number;
  modelId: number;
  modelKey: string;
  modelName: string;
  operation: string;
  operationLabel: string;
  operatorId: number;
  operatorName: string;
  operateIp: string;
  operateTime: string;
  remark: string;
}

interface SearchParams {
  keyword: string;
  operation: string;
  startTime: string | null;
  endTime: string | null;
  pageNum: number;
  pageSize: number;
}

const message = useMessage();
const loading = ref(false);
const tableData = ref<ModelOpLogRecord[]>([]);
const total = ref(0);

const searchParams = reactive<SearchParams>({
  keyword: '',
  operation: '',
  startTime: null,
  endTime: null,
  pageNum: 1,
  pageSize: 20
});

const pagination = reactive({
  page: 1,
  pageSize: 20,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100],
  onChange: (page: number) => {
    pagination.page = page;
    searchParams.pageNum = page;
    loadData();
  },
  onUpdatePageSize: (size: number) => {
    pagination.pageSize = size;
    pagination.page = 1;
    searchParams.pageNum = 1;
    searchParams.pageSize = size;
    loadData();
  }
});

const operationOptions = [
  { label: '全部', value: '' },
  { label: '删除', value: 'delete' },
  { label: '恢复', value: 'restore' },
  { label: '彻底删除', value: 'purge' },
  { label: '发布', value: 'deploy' },
  { label: '取消发布', value: 'undeploy' }
];

const columns: DataTableColumns<ModelOpLogRecord> = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_row, index) => (pagination.page - 1) * pagination.pageSize + index + 1
  },
  {
    title: '模型名称',
    key: 'modelName',
    minWidth: 160,
    ellipsis: { tooltip: true }
  },
  {
    title: '模型Key',
    key: 'modelKey',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '操作类型',
    key: 'operationLabel',
    width: 100,
    render: row => {
      const colorMap: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
        删除: 'warning',
        恢复: 'success',
        彻底删除: 'error',
        发布: 'info',
        取消发布: 'default'
      };
      return h(NTag, { type: colorMap[row.operationLabel] || 'default', size: 'small' }, () => row.operationLabel);
    }
  },
  {
    title: '操作人',
    key: 'operatorName',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '操作IP',
    key: 'operateIp',
    width: 140,
    ellipsis: { tooltip: true }
  },
  {
    title: '操作时间',
    key: 'operateTime',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '备注',
    key: 'remark',
    minWidth: 120,
    ellipsis: { tooltip: true }
  }
];

async function loadData() {
  loading.value = true;
  try {
    const params: Record<string, any> = {
      pageNum: searchParams.pageNum,
      pageSize: searchParams.pageSize
    };
    if (searchParams.keyword) params.keyword = searchParams.keyword;
    if (searchParams.operation) params.operation = searchParams.operation;
    if (searchParams.startTime) params.startTime = searchParams.startTime;
    if (searchParams.endTime) params.endTime = searchParams.endTime;

    const res = await request<any>({
      url: '/flow/model/op-log/page',
      method: 'get',
      params
    });
    tableData.value = res.data?.list || [];
    total.value = res.data?.total || 0;
  } catch {
    message.error('加载日志失败');
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pagination.page = 1;
  searchParams.pageNum = 1;
  loadData();
}

function handleReset() {
  searchParams.keyword = '';
  searchParams.operation = '';
  searchParams.startTime = null;
  searchParams.endTime = null;
  pagination.page = 1;
  searchParams.pageNum = 1;
  loadData();
}

async function handleExport() {
  try {
    const params: Record<string, any> = {};
    if (searchParams.keyword) params.keyword = searchParams.keyword;
    if (searchParams.operation) params.operation = searchParams.operation;
    if (searchParams.startTime) params.startTime = searchParams.startTime;
    if (searchParams.endTime) params.endTime = searchParams.endTime;

    const res = await fetch(`/flow/model/op-log/export?${new URLSearchParams(params).toString()}`, {
      method: 'GET',
      headers: {
        Authorization: getAuthorization() || ''
      }
    });

    if (!res.ok) throw new Error('导出失败');

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '流程模型操作日志.xlsx';
    a.click();
    URL.revokeObjectURL(url);
    message.success('导出成功');
  } catch {
    message.error('导出失败');
  }
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="h-full flex flex-col gap-3">
    <!-- 搜索栏 -->
    <NCard :bordered="false" size="small">
      <div class="flex flex-wrap items-end gap-3">
        <NInput
          v-model:value="searchParams.keyword"
          placeholder="模型名称/Key/操作人"
          clearable
          style="width: 200px"
          @keyup.enter="handleSearch"
        >
          <template #prefix><Icon icon="material-symbols:search" aria-hidden="true" /></template>
        </NInput>

        <NSelect
          v-model:value="searchParams.operation"
          :options="operationOptions"
          placeholder="操作类型"
          clearable
          style="width: 140px"
        />

        <NDatePicker
          v-model:formatted-value="searchParams.startTime"
          type="datetime"
          placeholder="开始时间"
          clearable
          style="width: 180px"
          value-format="yyyy-MM-dd HH:mm:ss"
        />
        <span style="color: #999; line-height: 34px">至</span>
        <NDatePicker
          v-model:formatted-value="searchParams.endTime"
          type="datetime"
          placeholder="结束时间"
          clearable
          style="width: 180px"
          value-format="yyyy-MM-dd HH:mm:ss"
        />

        <NSpace>
          <NButton type="primary" @click="handleSearch">
            <template #icon><Icon icon="material-symbols:search" aria-hidden="true" /></template>
            搜索
          </NButton>
          <NButton @click="handleReset">
            <template #icon><Icon icon="material-symbols:close" aria-hidden="true" /></template>
            重置
          </NButton>
          <NButton type="success" @click="handleExport">
            <template #icon><Icon icon="material-symbols:download" aria-hidden="true" /></template>
            导出
          </NButton>
        </NSpace>
      </div>
    </NCard>

    <!-- 数据表格 -->
    <NDataTable
      v-model:loading="loading"
      :columns="columns"
      :data="tableData"
      :pagination="pagination"
      :row-key="(row: ModelOpLogRecord) => row.id"
      :scroll-x="1000"
      striped
    />
  </div>
</template>

<style scoped>
.h-full {
  height: 100%;
}
</style>
