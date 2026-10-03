<script setup lang="ts">
import { h, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NFormItemGi,
  NGrid,
  NInput,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  NText,
  NTooltip
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useBoolean, useLoading } from '@sa/hooks';
import {
  fetchBatchUpdateSeoConfig,
  fetchCreateSeoConfig,
  fetchDeleteSeoConfig,
  fetchGetSeoConfigList,
  fetchUpdateSeoConfig
} from '@/service/api/cms';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import ButtonIcon from '@/components/custom/button-icon.vue';
import SeoConfigDrawer from './modules/seo-config-drawer.vue';

const { hasAuth } = useAuth();
const { loading, startLoading, endLoading } = useLoading();
const { bool: drawerVisible, setTrue: openDrawer, setFalse: closeDrawer } = useBoolean();

const defaultSiteId = ref<CommonType.IdType>(1);
const editingData = ref<Api.Cms.SeoConfig | null>(null);
const operateType = ref<NaiveUI.TableOperateType>('add');

const searchParams = reactive({
  siteId: defaultSiteId.value,
  keyword: '',
  pageKey: null as string | null
});

const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
});

const tableData = ref<Api.Cms.SeoConfig[]>([]);

const pageKeyOptions = [
  { label: '首页', value: 'index' },
  { label: '文章列表', value: 'article' },
  { label: '文章详情', value: 'article_detail' },
  { label: '关于我们', value: 'about' },
  { label: '联系我们', value: 'contact' },
  { label: '留言板', value: 'guestbook' },
  { label: '自定义页面', value: 'page' }
];

const columns: DataTableColumns<Api.Cms.SeoConfig> = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_, index) => (pagination.page - 1) * pagination.pageSize + index + 1
  },
  {
    title: '页面标识',
    key: 'pageKey',
    width: 120,
    render: row => {
      const pageName = pageKeyOptions.find(p => p.value === row.pageKey)?.label || row.pageKey;
      return h(NTag, { size: 'small' }, () => pageName);
    }
  },
  {
    title: '页面标题',
    key: 'pageTitle',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: 'SEO标题',
    key: 'seoTitle',
    minWidth: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: 'SEO关键字',
    key: 'seoKeywords',
    minWidth: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: 'SEO描述',
    key: 'seoDescription',
    minWidth: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'isEnabled',
    width: 80,
    align: 'center',
    render: row =>
      h(NTag, { type: row.isEnabled === '1' ? 'success' : 'default', size: 'small' }, () =>
        row.isEnabled === '1' ? '启用' : '禁用'
      )
  },
  {
    title: '更新时间',
    key: 'updateTime',
    width: 160
  },
  {
    title: '操作',
    key: 'actions',
    width: 140,
    fixed: 'right',
    align: 'center',
    render: row => {
      const actions = [];
      if (hasAuth('cms:seo:edit')) {
        actions.push(
          h(
            NTooltip,
            null,
            {
              default: () => $t('common.edit')
            },
            h(ButtonIcon, {
              text: true,
              type: 'primary',
              icon: 'material-symbols:drive-file-rename-outline-outline',
              onClick: () => handleEdit(row)
            })
          )
        );
      }
      if (hasAuth('cms:seo:remove')) {
        actions.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => handleDelete(row.id!) },
            {
              trigger: () =>
                h(
                  NTooltip,
                  null,
                  {
                    default: () => $t('common.delete')
                  },
                  h(ButtonIcon, { text: true, type: 'error', icon: 'material-symbols:delete-outline' })
                ),
              default: () => $t('common.confirmDelete')
            }
          )
        );
      }
      return h('div', { class: 'flex-center gap-8px' }, () => actions);
    }
  }
];

async function fetchData() {
  startLoading();
  try {
    const params = { ...searchParams };
    const { data, error } = await fetchGetSeoConfigList(params);
    if (error) return;
    tableData.value = data || [];
    pagination.total = tableData.value.length;
  } finally {
    endLoading();
  }
}

function handleSearch() {
  pagination.page = 1;
  fetchData();
}

function handleReset() {
  searchParams.keyword = '';
  searchParams.pageKey = null;
  handleSearch();
}

function handlePageChange(page: number) {
  pagination.page = page;
}

function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
}

function handleAdd() {
  operateType.value = 'add';
  editingData.value = null;
  openDrawer();
}

function handleEdit(row: Api.Cms.SeoConfig) {
  operateType.value = 'edit';
  editingData.value = row;
  openDrawer();
}

async function handleDelete(id: CommonType.IdType) {
  const { error } = await fetchDeleteSeoConfig(id);
  if (error) return;
  window.$message?.success($t('common.deleteSuccess'));
  fetchData();
}

function handleSubmitted() {
  closeDrawer();
  fetchData();
}

fetchData();
</script>

<template>
  <div class="h-full flex-col-stretch gap-16px">
    <NCard :bordered="false" size="small" class="card-wrapper">
      <NForm inline label-placement="left" :show-feedback="false">
        <NGrid :cols="4" :x-gap="12" :collapsed="false">
          <NFormItem label="页面标识" path="pageKey">
            <NSelect
              v-model:value="searchParams.pageKey"
              :options="[{ label: '全部', value: null }, ...pageKeyOptions]"
              placeholder="请选择页面"
              clearable
              class="w-full"
            />
          </NFormItem>
          <NFormItem label="关键词" path="keyword">
            <NInput
              v-model:value="searchParams.keyword"
              placeholder="请输入标题/关键字搜索"
              clearable
              @keyup.enter="handleSearch"
            />
          </NFormItem>
          <NFormItem>
            <NSpace>
              <NButton type="primary" @click="handleSearch">
                <template #icon><icon-material-symbols:search /></template>
                {{ $t('common.search') }}
              </NButton>
              <NButton @click="handleReset">
                <template #icon><icon-material-symbols:refresh /></template>
                {{ $t('common.reset') }}
              </NButton>
            </NSpace>
          </NFormItem>
        </NGrid>
      </NForm>
    </NCard>

    <NCard :bordered="false" size="small" class="flex-1 overflow-auto card-wrapper">
      <template #header>
        <NSpace align="center">
          <span>{{ $t('page.cms.seo.title') || 'SEO配置列表' }}</span>
          <NTag type="info" size="small">{{ pagination.total }} 条</NTag>
        </NSpace>
      </template>
      <template #header-extra>
        <NButton v-if="hasAuth('cms:seo:add')" type="primary" size="small" @click="handleAdd">
          <template #icon><icon-material-symbols:add-rounded /></template>
          {{ $t('common.add') }}
        </NButton>
      </template>

      <NAlert type="info" :show-icon="false" class="mb-16px">
        SEO配置用于优化网站在搜索引擎中的展示效果，包括页面标题、关键词、描述等信息。每个页面可以有独立的SEO配置。
      </NAlert>

      <NDataTable
        :loading="loading"
        :columns="columns"
        :data="tableData"
        :row-key="(row: Api.Cms.SeoConfig) => row.id"
        :scroll-x="1200"
      />

      <div class="flex justify-end pt-16px">
        <NPagination
          :page="pagination.page"
          :page-size="pagination.pageSize"
          :item-count="pagination.total"
          :page-sizes="[10, 20, 50, 100]"
          show-quick-jumper
          show-size-picker
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </NCard>

    <SeoConfigDrawer
      v-model:visible="drawerVisible"
      :operate-type="operateType"
      :row-data="editingData"
      :site-id="defaultSiteId"
      @submitted="handleSubmitted"
    />
  </div>
</template>
