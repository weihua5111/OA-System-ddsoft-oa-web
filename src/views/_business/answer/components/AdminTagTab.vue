<script setup lang="ts">
// 20261126-chenweihua：标签管理页签——关键词搜索 + 服务端分页 + NPopconfirm 删除（软删，历史问题标签由后端过滤）。
import { computed, h, reactive, ref, watch } from 'vue';
import { NButton, NPopconfirm } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useAuth } from '@/hooks/business/auth';
import type { TagVO } from '@/types/api/answer';
import { demoMode } from '../demo/mode';
import { fetchAdminTagDelete, fetchAdminTagPage } from '../demo/source';
import { ANSWER_ADMIN_PERMS } from '../perms';

defineOptions({ name: 'AdminTagTab' });

const { hasAuth } = useAuth();
const canEdit = computed(() => hasAuth(ANSWER_ADMIN_PERMS.edit.code));

/* ==================== 搜索与分页 ==================== */

const keyword = ref('');
const loading = ref(false);
const rows = ref<TagVO[]>([]);

const pagination = reactive({
  page: 1,
  pageSize: 10,
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [10, 20, 50]
});

/** 竞态守卫：快速翻页/搜索时只认最后一次请求的结果 */
let loadSeq = 0;

async function load() {
  loadSeq += 1;
  const seq = loadSeq;
  loading.value = true;
  const { data, error } = await fetchAdminTagPage({
    keyword: keyword.value.trim(),
    pageNum: pagination.page,
    pageSize: pagination.pageSize
  });
  if (seq !== loadSeq) return;
  // 失败提示由统一 request 全局弹出，这里只展示空态
  rows.value = error ? [] : data.rows;
  pagination.itemCount = error ? 0 : data.total;
  loading.value = false;
}

load();

/** 演示开关切换 → 立即按新数据源重载 */
watch(demoMode, load);

function onSearch() {
  pagination.page = 1;
  load();
}

function onReset() {
  keyword.value = '';
  onSearch();
}

function onPageChange(page: number) {
  pagination.page = page;
  load();
}

function onPageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  load();
}

/* ==================== 删除 ==================== */

async function onDelete(id: string) {
  const { error } = await fetchAdminTagDelete(id);
  if (error) return;
  window.$message?.success('删除成功');
  // 末页删空时回退一页，避免停在空页上
  if (rows.value.length === 1 && pagination.page > 1) pagination.page -= 1;
  await load();
}

/* ==================== 表格列 ==================== */

const columns = computed<DataTableColumns<TagVO>>(() => [
  { title: '标签名称', key: 'name', minWidth: 200, ellipsis: { tooltip: true } },
  { title: '使用次数', key: 'useCount', width: 120, align: 'center' },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    align: 'center',
    render: row => {
      if (!canEdit.value) return '--';
      return h(
        NPopconfirm,
        { onPositiveClick: () => onDelete(row.id) },
        {
          trigger: () => h(NButton, { text: true, type: 'error', focusable: false }, () => '删除'),
          default: () => '确认删除该标签？删除后历史问题将不再展示它。'
        }
      );
    }
  }
]);
</script>

<template>
  <div class="tag-tab">
    <div class="toolbar">
      <NInput
        v-model:value="keyword"
        size="small"
        placeholder="搜索标签名称"
        clearable
        class="w-200px"
        @keyup.enter="onSearch"
        @clear="onSearch"
      />
      <NButton size="small" type="primary" @click="onSearch">搜索</NButton>
      <NButton size="small" @click="onReset">重置</NButton>
    </div>

    <NDataTable
      remote
      :columns="columns"
      :data="rows"
      :loading="loading"
      :pagination="pagination"
      :row-key="(row: TagVO) => row.id"
      size="small"
      class="tab-table"
      @update:page="onPageChange"
      @update:page-size="onPageSizeChange"
    />
  </div>
</template>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.tab-table {
  min-height: 240px;
}
</style>
