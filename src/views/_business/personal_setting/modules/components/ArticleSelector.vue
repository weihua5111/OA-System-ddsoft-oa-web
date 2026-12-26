<script setup lang="ts">
/**
 * 文章选择器组件
 * - 真实调用 /system/cms/article/list，删除全部示例数据回填
 * - 对齐j前端 emit('ok', selected) 用法不变
 */
import { computed, h, ref, watch } from 'vue';
import { NButton, NDataTable, NEmpty, NImage, NInput, NModal, NSpin, type DataTableColumns } from 'naive-ui';
import { fetchListCmsArticle } from '@/service/api/system/personal-setting';
import { useAppStore } from '@/store/modules/app';
import { $t } from '@/locales';
import type { LangPair } from '@/views/wecom/utils/localize';

const emit = defineEmits<{
  (e: 'ok', selected: ArticleItem[]): void;
}>();

defineOptions({ name: 'ArticleSelector' });

const appStore = useAppStore();
const lang = computed<'zh' | 'en'>(() => (appStore.locale === 'en-US' ? 'en' : 'zh'));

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

interface RawColumn {
  title: LangPair;
  key?: string;
  width?: number;
  ellipsis?: { tooltip: boolean };
  render?: (row: ArticleItem, index: number) => unknown;
}

const _columns: RawColumn[] = [
  { title: { zh: '序号', en: 'No.' }, width: 60, render: (_row: ArticleItem, index: number) => index + 1 },
  {
    title: { zh: '文章标题', en: 'Article Title' },
    key: 'name',
    ellipsis: { tooltip: true },
    render: (row: ArticleItem) => row.name || row.title || '-'
  },
  {
    title: { zh: '封面图', en: 'Cover' },
    key: 'coverImage',
    width: 80,
    render: (row: ArticleItem) =>
      row.coverImage ? h(NImage, { src: row.coverImage, width: 40, height: 40, previewDisabled: true }) : '-'
  },
  { title: { zh: '作者', en: 'Author' }, key: 'author', width: 100, ellipsis: { tooltip: true } },
  { title: { zh: '发布时间', en: 'Publish Time' }, key: 'createTime', width: 170 }
];

const columns = computed<DataTableColumns<ArticleItem>>(
  () =>
    _columns.map(col => ({
      ...col,
      title: col.title[lang.value]
    })) as DataTableColumns<ArticleItem>
);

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
    :title="$t('page.personalSetting.articleSelector.title')"
    :style="{ width: '900px' }"
    :mask-closable="false"
  >
    <div style="margin-bottom: 16px; display: flex; gap: 12px; justify-content: flex-end">
      <NInput
        v-model:value="searchKeyword"
        :placeholder="$t('page.personalSetting.articleSelector.searchPlaceholder')"
        clearable
        style="width: 240px"
        @keyup.enter="handleSearch"
      />
      <NButton type="primary" @click="handleSearch">{{ $t('common.search') }}</NButton>
    </div>

    <NSpin :show="loading">
      <NDataTable
        :columns="columns"
        :data="tableData"
        :row-key="(row: ArticleItem) => row.id"
        :row-props="
          (row: ArticleItem) => ({
            style: 'cursor: pointer',
            onClick: () => handleRowClick(row)
          })
        "
        :checked-row-keys="selectedRowKeys"
        striped
        @update:checked-row-keys="(keys: (string | number)[]) => (selectedRowKeys = keys)"
      />
    </NSpin>

    <NEmpty
      v-if="!loading && tableData.length === 0"
      :description="$t('page.personalSetting.articleSelector.empty')"
      style="margin-top: 16px"
    />

    <template #footer>
      <div style="display: flex; justify-content: flex-end; gap: 12px">
        <NButton @click="visible = false">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" @click="handleConfirm">{{ $t('common.ok') }}</NButton>
      </div>
    </template>
  </NModal>
</template>
