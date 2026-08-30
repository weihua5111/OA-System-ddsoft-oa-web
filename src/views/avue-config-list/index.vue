<script setup lang="ts">
import { h, nextTick, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NDataTable, NInput, NPopconfirm, NSpace, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchAvueConfigList,
  fetchDeleteAvueConfig,
  type AvueConfigRecord
} from '@/service/api/avue/config';

defineOptions({ name: 'AvueConfigList' });

const router = useRouter();
const message = useMessage();

// ===================== 列表数据 =====================
const loading = ref(false);
const tableData = ref<AvueConfigRecord[]>([]);
const total = ref(0);
const hasError = ref(false);
const errorMsg = ref('');

// 分页参数
const pageNum = ref(1);
const pageSize = ref(10);

// 搜索参数
const searchName = ref('');

/**
 * 带超时的 fetch 封装
 * 3 秒无响应则自动拒绝，避免骨架屏永远挂起
 */
async function fetchWithTimeout<T>(fn: () => Promise<T>, ms = 3000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`请求超时（>${ms}ms），后端未响应`));
    }, ms);
    fn()
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

/** 查询列表 */
async function loadData() {
  loading.value = true;
  hasError.value = false;
  errorMsg.value = '';
  try {
    const { data, error } = await fetchWithTimeout(
      () => fetchAvueConfigList({
        pageNum: pageNum.value,
        pageSize: pageSize.value,
        configName: searchName.value || undefined
      }),
      5000
    );
    if (error) {
      hasError.value = true;
      errorMsg.value = error.message || '查询失败';
      message.error(errorMsg.value);
      return;
    }
    tableData.value = data?.rows ?? [];
    total.value = data?.total ?? 0;
  } catch (e: any) {
    hasError.value = true;
    errorMsg.value = e?.message || '请求异常';
    message.error(errorMsg.value);
    console.error('[AvueConfigList] loadData error:', e);
  } finally {
    loading.value = false;
  }
}

/** 搜索 */
function handleSearch() {
  pageNum.value = 1;
  loadData();
}

/** 翻页 */
function handlePageChange(page: number) {
  pageNum.value = page;
  loadData();
}

/** 每页条数变化 */
function handlePageSizeChange(size: number) {
  pageSize.value = size;
  pageNum.value = 1;
  loadData();
}

// ===================== 操作 =====================

/** 新增配置 — 新标签页打开配置器 */
function handleAdd() {
  const url = `${window.location.origin}/avue-config/editor`;
  window.open(url, '_blank');
}

/** 编辑配置 — 新标签页打开并传 ID */
function handleEdit(row: AvueConfigRecord) {
  const url = `${window.location.origin}/avue-config/editor/${row.id}`;
  window.open(url, '_blank');
}

/** 预览配置 — 新标签页打开 */
function handlePreview(row: AvueConfigRecord) {
  const url = `${window.location.origin}/avue-config/preview/${row.id}`;
  window.open(url, '_blank');
}

/** 删除配置 */
const deletingIds = ref<Set<string>>(new Set());

async function handleDelete(row: AvueConfigRecord) {
  if (deletingIds.value.has(row.id)) return; // 防止重复点击
  deletingIds.value.add(row.id);
  try {
    const { error } = await fetchDeleteAvueConfig([row.id]);
    if (error) {
      message.error(error.message || '删除失败');
      return;
    }
    message.success('删除成功');
    // 强制刷新：先清空当前数据再重新加载，避免视觉残留
    tableData.value = [];
    total.value = 0;
    await nextTick();
    loadData();
  } finally {
    deletingIds.value.delete(row.id);
  }
}

// ===================== 表格列定义 =====================
const columns: DataTableColumns<AvueConfigRecord> = [
  { title: '配置名称', key: 'configName', width: 200, ellipsis: { tooltip: true } },
  { title: '描述', key: 'configDesc', width: 250, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: (row) => (row.status === '0' ? '正常' : '停用')
  },
  { title: '创建者', key: 'createBy', width: 100 },
  { title: '创建时间', key: 'createTime', width: 170 },
  { title: '更新时间', key: 'updateTime', width: 170 },
  {
    title: '操作',
    key: 'actions',
    width: 220,
    fixed: 'right',
    render: (row) =>
      h(NSpace, { size: 'small' }, () => [
        h(NButton, { size: 'small', type: 'primary', text: true, onClick: () => handleEdit(row) }, () => '编辑'),
        h(NButton, { size: 'small', type: 'info', text: true, onClick: () => handlePreview(row) }, () => '预览'),
        h(
          NPopconfirm,
          { onPositiveClick: () => handleDelete(row) },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, () => '删除'),
            default: () => '确定删除该配置吗？'
          }
        )
      ])
  }
];

onMounted(loadData);
</script>

<template>
  <div class="avue-config-list">
    <NCard title="Avue CRUD 配置管理" :bordered="false">
      <!-- 搜索栏 + 操作按钮 -->
      <template #header-extra>
        <NSpace>
          <NInput
            v-model:value="searchName"
            placeholder="配置名称搜索"
            clearable
            style="width: 200px"
            @keyup.enter="handleSearch"
          />
          <NButton type="info" @click="handleSearch">搜索</NButton>
          <NButton type="primary" @click="handleAdd">新增配置</NButton>
        </NSpace>
      </template>

      <!-- 表格 — 有错误时显示占位，不再永远 skeleton -->
      <NDataTable
        :columns="columns"
        :data="tableData"
        :loading="loading"
        :pagination="{
          page: pageNum,
          pageSize,
          itemCount: total,
          showSizePicker: true,
          pageSizes: [10, 20, 50],
          onChange: handlePageChange,
          onUpdatePageSize: handlePageSizeChange
        }"
        :scroll-x="1100"
        remote
      />

      <!-- 请求异常兜底提示 -->
      <div v-if="!loading && hasError" class="error-tip">
        <p style="color: #d03050">{{ errorMsg }}</p>
        <NButton size="small" style="margin-top: 8px" @click="loadData">重试</NButton>
      </div>

      <!-- 空数据提示 -->
      <div v-if="!loading && !hasError && tableData.length === 0" class="empty-tip">
        <p>暂无配置数据</p>
        <NButton size="small" style="margin-top: 8px" @click="loadData">刷新</NButton>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.avue-config-list {
  padding: 16px;
}
.error-tip {
  text-align: center;
  padding: 32px 0;
}
.empty-tip {
  text-align: center;
  padding: 32px 0;
  color: #999;
}
</style>
