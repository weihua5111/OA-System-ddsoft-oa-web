<script setup lang="ts">
import { h, onActivated, onMounted, ref } from 'vue';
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

/** 查询列表 */
async function loadData() {
  loading.value = true;
  hasError.value = false;
  errorMsg.value = '';
  try {
    // 直接调用 API，不封装超时（axios 自身有 timeout 配置，业务层二次超时会导致状态机混乱）
    const result = await fetchAvueConfigList({
      pageNum: pageNum.value,
      pageSize: pageSize.value,
      configName: searchName.value || undefined
    });

    // createFlatRequest 返回 { data, error } 结构
    // 列表接口因响应含 rows 字段，transform 返回整个 R 对象 {code, msg, total, rows}
    if (result.error) {
      hasError.value = true;
      errorMsg.value = result.error.message || '查询失败';
      message.error(errorMsg.value);
      return;
    }

    // 兼容两种响应格式：
    // 1) R 对象直接返回（含 rows）：{ code, msg, total, rows }
    // 2) 内层 data 提取后（含 list）：{ total, list }
    const payload = result.data;
    if (payload && 'rows' in payload && Array.isArray(payload.rows)) {
      tableData.value = payload.rows;
      total.value = payload.total ?? 0;
    } else if (payload && 'list' in payload && Array.isArray(payload.list)) {
      tableData.value = payload.list;
      total.value = payload.total ?? 0;
    } else {
      // 兜底：data 本身是数组（非标准格式）
      tableData.value = Array.isArray(payload) ? payload : [];
      total.value = tableData.value.length;
    }
  } catch (e: any) {
    hasError = true;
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

/** 编辑配置 — 新标签页打开并传 ID（ID 保持字符串避免精度丢失） */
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
    const result = await fetchDeleteAvueConfig([row.id]);
    if (result.error) {
      message.error(result.error.message || '删除失败');
      return;
    }
    message.success('删除成功');
    // 强制刷新：先清空当前数据再重新加载，避免视觉残留
    tableData.value = [];
    total.value = 0;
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
onMounted(loadData);
// KeepAlive 缓存激活时重新加载数据（解决：标签页切换回来后数据不刷新的问题）
// global-content/index.vue 使用 <KeepAlive :include="cacheRoutes"> 包裹路由组件，
// avue-config-list 被缓存后，再次切换到该标签不会触发 onMounted，只会触发 onActivated
onActivated(() => {
  // 每次激活都重新加载，确保数据最新（删除/其他标签页修改后能及时反映）
  loadData();
});
</script>

<template>
  <!-- flex 布局：适配父级 .flex-grow.min-h-0 容器，确保 NDataTable 有正确的高度上下文 -->
  <div class="avue-config-list">
    <NCard title="Avue CRUD 配置管理" :bordered="false" class="list-card">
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

      <!-- 数据表格：flex:1 让表格撑满卡片剩余空间，避免在 tab 容器中高度塌陷 -->
      <div class="table-wrapper">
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
          :flex-height="true"
        />
      </div>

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
/* 根容器：flex 纵向布局，撑满父级高度 */
.avue-config-list {
  display: flex;
  flex-direction: column;
  padding: 16px;
  height: 100%;
  box-sizing: border-box;
}
/* 卡片：flex:1 撑满剩余空间，内部也是 flex 纵向 */
.list-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0; /* 关键：允许 flex 子项收缩，避免内容溢出 */
}
.list-card :deep(.n-card__content) {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}
/* 表格包装器：flex:1 让 NDataTable 撑满剩余空间 */
.table-wrapper {
  flex: 1;
  min-height: 0;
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
