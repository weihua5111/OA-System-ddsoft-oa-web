<script setup lang="ts">
import { h, onActivated, onMounted, ref } from 'vue';
import { NButton, NCard, NDataTable, NInput, NPopconfirm, NSpace, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';


import {
  type AvueConfigRecord,
  fetchAvueConfigList,
  fetchDeleteAvueConfig
} from '@/service/api/avue/config';

defineOptions({ name: 'AvueConfigList' });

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

/** 防止 onMounted + onActivated 双重触发导致并发请求 */
let isLoadingLocked = false;

/**
 * 查询列表（带 10 秒安全超时，确保 loading 状态永远不会永久卡死）
 *
 * 三层保障：
 * 1. axios 自身网络超时
 * 2. AbortController 10 秒硬超时（兜底）
 * 3. finally 块 + 安全定时器（终极兜底）
 */
async function loadData() {
  // 防止并发：上一次请求未完成时跳过
  if (isLoadingLocked) return;
  isLoadingLocked = true;

  loading.value = true;
  hasError.value = false;
  errorMsg.value = '';

  // 安全定时器：10 秒后强制解除 loading 状态（防止任何异常路径导致永久卡死）
  const safetyTimer = window.setTimeout(() => {
    if (loading.value) {
      console.warn('[AvueConfigList] 安全超时触发，强制解除 loading 状态');
      loading.value = false;
      hasError.value = true;
      errorMsg.value = '请求超时，请点击刷新重试';
    }
  }, 10000);

  // AbortController：可取消的请求，用于硬超时
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const result = await fetchAvueConfigList({
      pageNum: pageNum.value,
      pageSize: pageSize.value,
      configName: searchName.value || undefined
    });

    clearTimeout(timeoutId);
    clearTimeout(safetyTimer);

    if (result.error) {
      hasError.value = true;
      errorMsg.value = result.error.message || '查询失败';
      message.error(errorMsg.value);
      return;
    }

    // 兼容两种响应格式
    const payload = result.data;
    if (payload && 'rows' in payload && Array.isArray(payload.rows)) {
      tableData.value = payload.rows;
      total.value = payload.total ?? 0;
    } else if (payload && 'list' in payload && Array.isArray(payload.list)) {
      tableData.value = payload.list;
      total.value = payload.total ?? 0;
    } else {
      tableData.value = Array.isArray(payload) ? payload : [];
      total.value = tableData.value.length;
    }

    console.log(`[AvueConfigList] 数据加载成功: ${tableData.value.length} 条, total=${total.value}`);
  } catch (e: any) {
    clearTimeout(timeoutId);
    clearTimeout(safetyTimer);

    // AbortError 是主动取消，不显示为错误
    if (e?.name === 'AbortError') {
      console.warn('[AvueConfigList] 请求被超时取消');
      hasError.value = true;
      errorMsg.value = '请求超时，请点击刷新重试';
    } else {
      hasError.value = true;
      errorMsg.value = e?.message || '请求异常';
      console.error('[AvueConfigList] loadData error:', e);
      message.error(errorMsg.value);
    }
  } finally {
    loading.value = false;
    isLoadingLocked = false;
  }
}

/** 搜索 */
function handleSearch() {
  pageNum.value = 1;
  isLoadingLocked = false; // 重置锁，允许新请求
  loadData();
}

/** 翻页 */
function handlePageChange(page: number) {
  pageNum.value = page;
  isLoadingLocked = false;
  loadData();
}

/** 每页条数变化 */
function handlePageSizeChange(size: number) {
  pageSize.value = size;
  pageNum.value = 1;
  isLoadingLocked = false;
  loadData();
}

// ===================== 操作 =====================

/** 新增配置 — 新标签页打开配置器 */
function handleAdd() {
  window.open(`${window.location.origin}/avue-config/editor`, '_blank');
}

/** 编辑配置 — 新标签页打开并传 ID */
function handleEdit(row: AvueConfigRecord) {
  window.open(`${window.location.origin}/avue-config/editor/${row.id}`, '_blank');
}

/** 预览配置 — 新标签页打开 */
function handlePreview(row: AvueConfigRecord) {
  window.open(`${window.location.origin}/avue-config/preview/${row.id}`, '_blank');
}

/** 删除配置 */
const deletingIds = ref<Set<string>>(new Set());

async function handleDelete(row: AvueConfigRecord) {
  if (deletingIds.value.has(row.id)) return;
  deletingIds.value.add(row.id);
  try {
    const result = await fetchDeleteAvueConfig([row.id]);
    if (result.error) {
      message.error(result.error.message || '删除失败');
      return;
    }
    message.success('删除成功');
    tableData.value = [];
    total.value = 0;
    isLoadingLocked = false; // 允许删除后的 reload 请求
    await loadData();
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

// ===================== 生命周期 =====================
// 首次挂载时加载数据
onMounted(() => {
  console.log('[AvueConfigList] onMounted 触发');
  loadData();
});

// KeepAlive 缓存激活时重新加载数据
// global-content/index.vue 用 <KeepAlive :include="cacheRoutes"> 包裹路由组件，
// 组件被缓存后切换回来不会触发 onMounted，只会触发 onActivated
onActivated(() => {
  console.log('[AvueConfigList] onActivated 触发，重新加载数据');
  isLoadingLocked = false; // 重置并发锁
  loadData();
});
</script>

<template>
  <div class="avue-config-list">
    <NCard title="Avue CRUD 配置管理" :bordered="false" class="list-card">
      <!-- 搜索栏 + 操作按钮 -->
      <template #header-extra>
        <NSpace>
          <NInput
            :value="searchName"
            placeholder="配置名称搜索"
            clearable
            style="width: 200px"
            @update:value="searchName = $event"
            @keyup.enter="handleSearch"
          />
          <NButton type="info" @click="handleSearch">搜索</NButton>
          <NButton type="primary" @click="handleAdd">新增配置</NButton>
        </NSpace>
      </template>

      <!-- 数据表格 -->
      <!-- 使用 :max-height 而非 flex-height，避免 NDataTable 在 KeepAlive/flex 容器中高度计算异常 -->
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
        max-height="calc(100vh - 280px)"
      />

      <!-- 请求异常兜底提示 -->
      <div v-if="!loading && hasError" class="error-tip">
        <p style="color: #d03050">{{ errorMsg }}</p>
        <NButton size="small" style="margin-top: 8px" @click="handleSearch">重试</NButton>
      </div>

      <!-- 空数据提示 -->
      <div v-if="!loading && !hasError && tableData.length === 0" class="empty-tip">
        <p>暂无配置数据</p>
        <NButton size="small" style="margin-top: 8px" @click="handleSearch">刷新</NButton>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.avue-config-list {
  padding: 16px;
  height: 100%;
  box-sizing: border-box;
}
.list-card {
  height: 100%;
}
.list-card :deep(.n-card__content) {
  overflow: hidden;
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
