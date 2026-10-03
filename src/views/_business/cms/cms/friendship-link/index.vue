<script setup lang="ts">
import { h, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NGrid,
  NImage,
  NInput,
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
  fetchAuditFriendshipLink,
  fetchCreateFriendshipLink,
  fetchDeleteFriendshipLink,
  fetchGetFriendshipLinkPage,
  fetchToggleFriendshipLinkPublish,
  fetchUpdateFriendshipLink
} from '@/service/api/cms';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import ButtonIcon from '@/components/custom/button-icon.vue';
import FriendshipLinkDrawer from './modules/friendship-link-drawer.vue';

const { hasAuth } = useAuth();
const { loading, startLoading, endLoading } = useLoading();
const { bool: drawerVisible, setTrue: openDrawer, setFalse: closeDrawer } = useBoolean();

const defaultSiteId = ref<CommonType.IdType>(1);
const selectedRowKeys = ref<CommonType.IdType[]>([]);
const editingData = ref<Api.Cms.FriendshipLink | null>(null);
const operateType = ref<NaiveUI.TableOperateType>('add');

const searchParams = reactive({
  siteId: defaultSiteId.value,
  keyword: '',
  auditStatus: null as string | null
});

const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
});

const tableData = ref<Api.Cms.FriendshipLink[]>([]);

// 渲染Logo单元格
function renderLogo(row: Api.Cms.FriendshipLink) {
  if (row.linkLogo) {
    return h('img', { src: row.linkLogo, class: 'w-40px h-40px object-contain' });
  }
  return '-';
}

// 渲染链接单元格
function renderLinkUrl(row: Api.Cms.FriendshipLink) {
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

// 渲染联系方式单元格
function renderContact(row: Api.Cms.FriendshipLink) {
  const parts = [row.email, row.phone].filter(Boolean);
  if (parts.length > 0) {
    return h(NText, { depth: 3 }, () => parts.join(' / '));
  }
  return '-';
}

// 渲染发布状态单元格
function renderPublishStatus(row: Api.Cms.FriendshipLink) {
  return h(NSwitch, {
    size: 'small',
    modelValue: row.isPublished === '0',
    'onUpdate:modelValue': () => handleTogglePublish(row.id!)
  });
}

// 渲染审核状态单元格
function renderAuditStatus(row: Api.Cms.FriendshipLink) {
  const colorMap: Record<string, NaiveUI.ThemeColor> = { '0': 'warning', '1': 'success', '2': 'error' };
  const textMap: Record<string, string> = { '0': '待审', '1': '通过', '2': '驳回' };
  return h(NTag, { type: colorMap[row.auditStatus], size: 'small' }, () => textMap[row.auditStatus]);
}

// 渲染操作单元格
function renderActions(row: Api.Cms.FriendshipLink) {
  const actions: ReturnType<typeof h>[] = [];

  if (hasAuth('cms:friendshipLink:edit')) {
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

  if (hasAuth('cms:friendshipLink:audit') && row.auditStatus === '0') {
    actions.push(
      h(
        NTooltip,
        null,
        {
          default: () => '审核通过'
        },
        h(ButtonIcon, {
          text: true,
          type: 'success',
          icon: 'material-symbols:check-circle-outline',
          onClick: () => handleAudit(row.id!, '1')
        })
      )
    );

    actions.push(
      h(
        NTooltip,
        null,
        {
          default: () => '审核驳回'
        },
        h(ButtonIcon, {
          text: true,
          type: 'error',
          icon: 'material-symbols:cancel-outline',
          onClick: () => handleAudit(row.id!, '2')
        })
      )
    );
  }

  if (hasAuth('cms:friendshipLink:remove')) {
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

const columns: DataTableColumns<Api.Cms.FriendshipLink> = [
  { type: 'selection', width: 50, fixed: 'left' },
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_, index) => (pagination.page - 1) * pagination.pageSize + index + 1
  },
  {
    title: 'Logo',
    key: 'linkLogo',
    width: 80,
    align: 'center',
    render: renderLogo
  },
  {
    title: '友链名称',
    key: 'linkName',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '友链地址',
    key: 'linkUrl',
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: renderLinkUrl
  },
  {
    title: '联系人',
    key: 'contact',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '联系方式',
    key: 'contactInfo',
    width: 150,
    render: renderContact
  },
  {
    title: '排序',
    key: 'sortOrder',
    width: 60,
    align: 'center'
  },
  {
    title: '发布状态',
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
    const { data, error } = await fetchGetFriendshipLinkPage(params);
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
  searchParams.keyword = '';
  searchParams.auditStatus = null;
  handleSearch();
}

function handlePageChange(page: number) {
  pagination.page = page;
  fetchData();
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

function handleEdit(row: Api.Cms.FriendshipLink) {
  operateType.value = 'edit';
  editingData.value = row;
  openDrawer();
}

async function handleDelete(id: CommonType.IdType) {
  const { error } = await fetchDeleteFriendshipLink(id);
  if (error) return;
  window.$message?.success($t('common.deleteSuccess'));
  fetchData();
}

async function handleTogglePublish(id: CommonType.IdType) {
  const { error } = await fetchToggleFriendshipLinkPublish(id);
  if (error) return;
  window.$message?.success('切换成功');
  fetchData();
}

async function handleAudit(id: CommonType.IdType, status: string) {
  const { error } = await fetchAuditFriendshipLink(id, status as Api.Cms.AuditStatus);
  if (error) return;
  window.$message?.success(status === '1' ? '审核通过' : '审核驳回');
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
              placeholder="请输入友链名称搜索"
              clearable
              @keyup.enter="handleSearch"
            />
          </NFormItem>
          <NFormItem label="审核状态" path="auditStatus">
            <NSelect
              v-model:value="searchParams.auditStatus"
              :options="[
                { label: '全部', value: null },
                { label: '待审核', value: '0' },
                { label: '已通过', value: '1' },
                { label: '已驳回', value: '2' }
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
          <span>{{ $t('page.cms.friendshipLink.title') || '友链列表' }}</span>
          <NTag type="info" size="small">{{ pagination.total }} 条</NTag>
        </NSpace>
      </template>
      <template #header-extra>
        <NButton v-if="hasAuth('cms:friendshipLink:add')" type="primary" size="small" @click="handleAdd">
          <template #icon><icon-material-symbols:add-rounded /></template>
          {{ $t('common.add') }}
        </NButton>
      </template>

      <NDataTable
        v-model:checked-row-keys="selectedRowKeys"
        :loading="loading"
        :columns="columns"
        :data="tableData"
        :row-key="(row: Api.Cms.FriendshipLink) => row.id"
        :scroll-x="1400"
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

    <FriendshipLinkDrawer
      v-model:visible="drawerVisible"
      :operate-type="operateType"
      :row-data="editingData"
      :site-id="defaultSiteId"
      @submitted="handleSubmitted"
    />
  </div>
</template>
