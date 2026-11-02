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
// 20261102-修复（审计项④）：导出改走统一请求层后不再需要手工拼 Authorization 头，
// 原 `import { getAuthorization } from '@/service/request/shared'` 已无使用点，故删除
// （鉴权、Clientid 由 axios 拦截器统一注入）。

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

/**
 * 导出模型操作日志（Excel）
 *
 * 20261102-修复（审计项④）：原来这里用的是**裸 fetch**：
 *   `fetch('/flow/model/op-log/export?...')`
 * 问题不在于路径（后端确实有 GET /flow/model/op-log/export），而在于它绕过了统一请求层：
 *   1. 没带 axios 的 baseURL —— dev 下所有后端请求必须走 `/dev-api` 前缀由 Vite 代理转发到
 *      VITE_SERVICE_BASE_URL(:8083)，裸 fetch 直接打到 Vite dev server 自己身上 → 404/返回 index.html；
 *   2. 只手工拼了 Authorization，缺 `Clientid` 头（后端多客户端校验需要），401 时也不会自动续期 token；
 *   3. 拦截器里的错误码归集、日志上报等逻辑全部失效。
 * 现改为 `request<Blob>({ responseType: 'blob' })`：请求层对 blob/arraybuffer 会跳过业务码校验、
 * 原样透传二进制（见 service/request/index.ts 的 transform 与 isBackendSuccess），
 * 于是 baseURL / 鉴权头 / token 续期都和其他接口完全一致。
 */
async function handleExport() {
  try {
    const params: Record<string, any> = {};
    if (searchParams.keyword) params.keyword = searchParams.keyword;
    if (searchParams.operation) params.operation = searchParams.operation;
    if (searchParams.startTime) params.startTime = searchParams.startTime;
    if (searchParams.endTime) params.endTime = searchParams.endTime;

    const res = await request<Blob>({
      url: '/flow/model/op-log/export',
      method: 'get',
      params,
      responseType: 'blob'
    });

    const blob = res.data;
    if (!blob || res.error) {
      throw new Error(res.error?.message || '导出失败');
    }
    // 后端异常时可能返回 HTTP 200 + JSON（统一 R 外壳），此时二进制并不是真正的 xlsx。
    // 不判断的话会直接下载一个打不开的“空表格”，用户看不到任何错误信息。
    if (blob.type.includes('application/json')) {
      const text = await blob.text();
      let msg = '导出失败';
      try {
        msg = JSON.parse(text)?.msg || msg;
      } catch {
        // JSON 解析失败就保留默认文案
      }
      throw new Error(msg);
    }

    // 用临时 a 标签触发浏览器下载；必须挂进 DOM 再 click，
    // 否则部分浏览器（Firefox）会因为「不在文档中的元素」而忽略下载，
    // 紧接着 revokeObjectURL 也会把下载取消掉。
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), {
      style: { display: 'none' },
      href: url,
      download: '流程模型操作日志.xlsx'
    });
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    message.success('导出成功');
  } catch (e: any) {
    message.error(e?.message || '导出失败');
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
