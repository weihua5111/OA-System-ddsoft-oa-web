<script setup lang="ts">
import { h, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NGrid,
  NInput,
  NModal,
  NPagination,
  NPopconfirm,
  NSpace,
  NSpin,
  NTag,
  NTooltip
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useBoolean, useLoading } from '@sa/hooks';
import { fetchDeleteSite, fetchGetSiteList } from '@/service/api/cms';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import ButtonIcon from '@/components/custom/button-icon.vue';
import SiteOperateDrawer from './modules/site-operate-drawer.vue';

const { hasAuth } = useAuth();
const { loading, startLoading, endLoading } = useLoading();
const { bool: drawerVisible, setTrue: openDrawer, setFalse: closeDrawer } = useBoolean();

const selectedRowKeys = ref<CommonType.IdType[]>([]);
const editingData = ref<Api.Cms.Site | null>(null);
const operateType = ref<NaiveUI.TableOperateType>('add');

const searchParams = reactive({
  keyword: '',
  status: null as Api.Common.EnableStatus | null
});

const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
});

const tableData = ref<Api.Cms.Site[]>([]);

const columns: DataTableColumns<Api.Cms.Site> = [
  { type: 'selection', width: 50, fixed: 'left' },
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_, index) => (pagination.page - 1) * pagination.pageSize + index + 1
  },
  {
    title: '站点名称',
    key: 'siteName',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '站点域名',
    key: 'siteDomain',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '站点Logo',
    key: 'siteLogo',
    width: 80,
    align: 'center',
    render: row => {
      if (!row.siteLogo) return '-';
      return h('img', { src: row.siteLogo, class: 'w-40px h-40px object-contain' });
    }
  },
  {
    title: '站点描述',
    key: 'siteDescription',
    minWidth: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: 'ICP备案号',
    key: 'icp',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    align: 'center',
    render: row =>
      h(NTag, { type: row.status === '0' ? 'success' : 'warning', size: 'small' }, () =>
        row.status === '0' ? '正常' : '停用'
      )
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 160
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    align: 'center',
    render: row => {
      const actions = [];
      if (hasAuth('cms:site:edit')) {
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
      if (hasAuth('cms:site:remove')) {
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
    const { data, error } = await fetchGetSiteList(params);
    if (error) return;
    tableData.value = data || [];
    pagination.total = (data as unknown as { total: number })?.total || data?.length || 0;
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
  searchParams.status = null;
  handleSearch();
}

function handlePageChange(page: number) {
  pagination.page = page;
  fetchData();
}

function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  fetchData();
}

function handleAdd() {
  operateType.value = 'add';
  editingData.value = null;
  openDrawer();
}

function handleEdit(row: Api.Cms.Site) {
  operateType.value = 'edit';
  editingData.value = row;
  openDrawer();
}

async function handleDelete(id: CommonType.IdType) {
  const { error } = await fetchDeleteSite(id);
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
          <NFormItem label="关键词" path="keyword">
            <NInput
              v-model:value="searchParams.keyword"
              placeholder="请输入站点名称/域名"
              clearable
              @keyup.enter="handleSearch"
            />
          </NFormItem>
          <NFormItem label="状态" path="status">
            <NSelect
              v-model:value="searchParams.status"
              :options="[
                { label: '正常', value: '0' },
                { label: '停用', value: '1' }
              ]"
              placeholder="请选择状态"
              clearable
              class="w-full"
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
          <span>{{ $t('page.cms.site.title') || '站点列表' }}</span>
          <NTag type="info" size="small">{{ pagination.total }} 条</NTag>
        </NSpace>
      </template>
      <template #header-extra>
        <NButton v-if="hasAuth('cms:site:add')" type="primary" size="small" @click="handleAdd">
          <template #icon><icon-material-symbols:add-rounded /></template>
          {{ $t('common.add') }}
        </NButton>
      </template>

      <NDataTable
        v-model:checked-row-keys="selectedRowKeys"
        :loading="loading"
        :columns="columns"
        :data="tableData"
        :row-key="(row: Api.Cms.Site) => row.id"
        :scroll-x="1000"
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

    <SiteOperateDrawer
      v-model:visible="drawerVisible"
      :operate-type="operateType"
      :row-data="editingData"
      @submitted="handleSubmitted"
    />
  </div>
</template>
