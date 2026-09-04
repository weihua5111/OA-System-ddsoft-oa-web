<script setup lang="ts">
/**
 * 文章选择器组件
 * - 真实调用 /system/cms/article/list，删除全部示例数据回填
 * - 对齐j前端 emit('ok', selected) 用法不变
 */
import { ref, watch, h } from 'vue';
import { NModal, NDataTable, NButton, NInput, NSpin, NEmpty, NImage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';


;;;
import { fetchListCmsArticle } from '@/service/api/system/personal-setting';

defineOptions({ name: 'ArticleSelector' });

const emit = defineEmits<{
  (e: 'ok', selected: ArticleItem[]): void;
}>();

interface ArticleItem {
  id: string | number;
  name: string;
  title?: string;
  author?: string;
  createTime?: string;
  coverImage?: string;
  summary?: string;
}

const loading = ref(false);
const tableData = ref<ArticleItem[]>([]);
const searchKeyword = ref('');
const selectedRowKeys = ref<(string | number)[]>([]);
const visible = ref(false);
const currentSelectedList = ref<ArticleItem[]>([]);

const columns: DataTableColumns<ArticleItem> = [
  { title: '序号', width: 60, render: (_row, index) => index + 1 },
  {
    title: '文章标题',
    key: 'name',
    ellipsis: { tooltip: true },
    render: row => row.name || row.title || '-'
  },
  {
    title: '封面图',
    key: 'coverImage',
    width: 80,
    render: row => row.coverImage
      ? h(NImage, { src: row.coverImage, width: 40, height: 40, previewDisabled: true })
      : '-'
  },
  { title: '作者', key: 'author', width: 100, ellipsis: { tooltip: true } },
  { title: '发布时间', key: 'createTime', width: 170 }
];

/** 打开文章选择器 */
function show(selectedList: ArticleItem[] = []) {
  visible.value = true;
  currentSelectedList.value = [...selectedList];
  selectedRowKeys.value = selectedList.map(item => item.id);
  loadData();
}

/** 关闭选择器 */
function close() {
  visible.value = false;
}

/** 加载文章列表（真实接口） */
async function loadData() {
  loading.value = true;
  try {
    const res = await fetchListCmsArticle({
      pageNo: 1,
      pageSize: 100,
      keyword: searchKeyword.value || undefined
    });
    const page = res?.data;
    const list = (page?.list || []) as any[];
    tableData.value = list.map(item => ({
      id: item.id,
      name: item.title ?? '',
      title: item.title,
      author: item.author,
      createTime: item.publishDate,
      coverImage: item.cover,
      summary: item.summary
    }));
  } catch (e) {
    console.error('加载文章列表失败', e);
    tableData.value = [];
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  loadData();
}

function handleRowClick(row: ArticleItem) {
  const i = selectedRowKeys.value.indexOf(row.id);
  if (i > -1) selectedRowKeys.value.splice(i, 1);
  else selectedRowKeys.value.push(row.id);
}

/** 确认选择 */
function handleConfirm() {
  const selected = tableData.value.filter(item => selectedRowKeys.value.includes(item.id));
  emit('ok', selected);
  visible.value = false;
}

watch(visible, val => {
  if (!val) {
    selectedRowKeys.value = [];
    searchKeyword.value = '';
  }
});

defineExpose({ show, close });
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    title="选择文章"
    :style="{ width: '900px' }"
    :mask-closable="false"
  >
    <div style="margin-bottom: 16px; display: flex; gap: 12px; justify-content: flex-end">
      <NInput
        v-model:value="searchKeyword"
        placeholder="搜索文章标题..."
        clearable
        style="width: 240px"
        @keyup.enter="handleSearch"
      />
      <NButton type="primary" @click="handleSearch">搜索</NButton>
    </div>

    <NSpin :show="loading">
      <NDataTable
        :columns="columns"
        :data="tableData"
        :row-key="(row: ArticleItem) => row.id"
        :row-props="(row: ArticleItem) => ({
          style: 'cursor: pointer',
          onClick: () => handleRowClick(row)
        })"
        :checked-row-keys="selectedRowKeys"
        @update:checked-row-keys="(keys: (string | number)[]) => selectedRowKeys = keys"
        striped
      />
    </NSpin>

    <NEmpty v-if="!loading && tableData.length === 0" description="暂无文章" style="margin-top: 16px" />

    <template #footer>
      <div style="display: flex; justify-content: flex-end; gap: 12px">
        <NButton @click="visible = false">取消</NButton>
        <NButton type="primary" @click="handleConfirm">确定</NButton>
      </div>
    </template>
  </NModal>
</template>