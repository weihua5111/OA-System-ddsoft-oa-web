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
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  NTooltip
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useBoolean, useLoading } from '@sa/hooks';
import {
  fetchCreateLink,
  fetchDeleteLink,
  fetchGetLinkPage,
  fetchToggleLinkPublish,
  fetchUpdateLink
} from '@/service/api/cms';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import ButtonIcon from '@/components/custom/button-icon.vue';
import LinkOperateDrawer from './modules/link-operate-drawer.vue';

const { hasAuth } = useAuth();
const { loading, startLoading, endLoading } = useLoading();
const { bool: drawerVisible, setTrue: openDrawer, setFalse: closeDrawer } = useBoolean();

const defaultSiteId = ref<CommonType.IdType>(1);
const selectedRowKeys = ref<CommonType.IdType[]>([]);
const editingData = ref<Api.Cms.Link | null>(null);
const operateType = ref<NaiveUI.TableOperateType>('add');

const searchParams = reactive({
  siteId: defaultSiteId.value,
  linkType: null as string | null
});

const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
});

const tableData = ref<Api.Cms.Link[]>([]);

// 渲染链接单元格
function renderLinkUrl(row: Api.Cms.Link) {
  return h(
    'a',
    {
      href: row.linkUrl,
      target: '_blank',
      class: 'text-primary hover:underline'
    },
    row.linkUrl
  );
}

// 渲染Logo单元格
function renderLogo(row: Api.Cms.Link) {
  if (row.linkLogo) {
    return h('img', { src: row.linkLogo, class: 'w-40px h-40px object-contain' });
  }
  return '-';
}

// 渲染发布状态单元格
function renderPublishStatus(row: Api.Cms.Link) {
  return h(NSwitch, {
    size: 'small',
    modelValue: row.isPublished === '0',
    'onUpdate:modelValue': () => handleTogglePublish(row.id!)
  });
}

// 渲染审核状态单元格
function renderAuditStatus(row: Api.Cms.Link) {
  const colorMap: Record<string, NaiveUI.ThemeColor> = { '0': 'warning', '1': 'success', '2': 'error' };
  const textMap: Record<string, string> = { '0': '待审', '1': '通过', '2': '驳回' };
  return h(NTag, { type: colorMap[row.auditStatus], size: 'small' }, () => textMap[row.auditStatus]);
}

// 渲染操作单元格
function renderActions(row: Api.Cms.Link) {
  const actions: ReturnType<typeof h>[] = [];

  if (hasAuth('cms:link:edit')) {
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

  if (hasAuth('cms:link:remove')) {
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
              h(ButtonIcon, {
                text: true,
                type: 'error',
                icon: 'material-symbols:delete-outline'
              })
            ),
          default: () => $t('common.confirmDelete')
        }
      )
    );
  }

  return h('div', { class: 'flex-center gap-8px' }, actions);
}

const columns: DataTableColumns<Api.Cms.Link> = [
  { type: 'selection', width: 50, fixed: 'left' },
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_, index) => (pagination.page - 1) * pagination.pageSize + index + 1
  },
  {
    title: '链接名称',
    key: 'linkName',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '链接地址',
    key: 'linkUrl',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: renderLinkUrl
  },
  {
    title: '链接Logo',
    key: 'linkLogo',
    width: 80,
    align: 'center',
    render: renderLogo
  },
  {
    title: '排序',
    key: 'sortOrder',
    width: 60,
    align: 'center'
  },
  {
    title: '权重',
    key: 'weight',
    width: 60,
    align: 'center'
  },
  {
    title: '是否发布',
    key: 'isPublished',
    width: 90,
    align: 'center',
    render: renderPublishStatus
  },
  {
    title: '审核状态',
    key: 'auditStatus',
    width: 90,
    align: 'center',
    render: renderAuditStatus
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 160
  },
  {
    title: '操作',
    key: 'actions',
    width: 140,
    fixed: 'right',
    align: 'center',
    render: renderActions
  }
];

async function fetchData() {
  startLoading();
  try {
    const params = { ...searchParams, pageNo: pagination.page, pageSize: pagination.pageSize };
    const { data, error } = await fetchGetLinkPage(params);
    if (error) return;
    tableData.value = data?.list || [];
    pagination.total = data?.total || 0;
  } finally {
    endLoading();
  }
}

function handleSearch() {
  pagination.page = 1;
  fetchData();
}

function handleReset() {
  searchParams.linkType = null;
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

function handleEdit(row: Api.Cms.Link) {
  operateType.value = 'edit';
  editingData.value = row;
  openDrawer();
}

async function handleDelete(id: CommonType.IdType) {
  const { error } = await fetchDeleteLink(id);
  if (error) return;
  window.$message?.success($t('common.deleteSuccess'));
  fetchData();
}

async function handleTogglePublish(id: CommonType.IdType) {
  const { error } = await fetchToggleLinkPublish(id);
  if (error) return;
  window.$message?.success('切换成功');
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
        <NGrid :cols="3" :x-gap="12" :collapsed="false">
          <NFormItem label="链接类型" path="linkType">
            <NSelect
              v-model:value="searchParams.linkType"
              :options="[
                { label: '友情链接', value: '1' },
                { label: '合作伙伴', value: '2' },
                { label: '其他链接', value: '3' }
              ]"
              placeholder="请选择类型"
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
          <span>{{ $t('page.cms.link.title') || '链接列表' }}</span>
          <NTag type="info" size="small">{{ pagination.total }} 条</NTag>
        </NSpace>
      </template>
      <template #header-extra>
        <NButton v-if="hasAuth('cms:link:add')" type="primary" size="small" @click="handleAdd">
          <template #icon><icon-material-symbols:add-rounded /></template>
          {{ $t('common.add') }}
        </NButton>
      </template>

      <NDataTable
        v-model:checked-row-keys="selectedRowKeys"
        :loading="loading"
        :columns="columns"
        :data="tableData"
        :row-key="(row: Api.Cms.Link) => row.id"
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

    <LinkOperateDrawer
      v-model:visible="drawerVisible"
      :operate-type="operateType"
      :row-data="editingData"
      :site-id="defaultSiteId"
      @submitted="handleSubmitted"
    />
  </div>
</template>
