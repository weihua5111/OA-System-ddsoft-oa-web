<script setup lang="ts">
import { h, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NForm,
  NFormItem,
  NGrid,
  NImage,
  NInput,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NSplit,
  NSwitch,
  NTag,
  NText,
  NTooltip
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useBoolean, useLoading } from '@sa/hooks';
import {
  fetchCreatePartner,
  fetchDeletePartner,
  fetchGetPartnerPage,
  fetchTogglePartnerEnabled,
  fetchUpdatePartner
} from '@/service/api/cms';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import ButtonIcon from '@/components/custom/button-icon.vue';
import PartnerDrawer from './modules/partner-operate-drawer.vue';

const { hasAuth } = useAuth();
const { loading, startLoading, endLoading } = useLoading();
const { bool: drawerVisible, setTrue: openDrawer, setFalse: closeDrawer } = useBoolean();

const defaultSiteId = ref<CommonType.IdType>(1);
const selectedRowKeys = ref<CommonType.IdType[]>([]);
const editingData = ref<Api.Cms.Partner | null>(null);
const operateType = ref<NaiveUI.TableOperateType>('add');

const searchParams = reactive({
  siteId: defaultSiteId.value,
  keyword: '',
  partnerType: null as string | null,
  isEnabled: null as string | null
});

const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
});

const tableData = ref<Api.Cms.Partner[]>([]);

const columns: DataTableColumns<Api.Cms.Partner> = [
  { type: 'selection', width: 50, fixed: 'left' },
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_, index) => (pagination.page - 1) * pagination.pageSize + index + 1
  },
  {
    title: 'Logo',
    key: 'logo',
    width: 80,
    align: 'center',
    render: row => {
      if (!row.logo) return '-';
      return h('img', { src: row.logo, class: 'w-40px h-40px object-contain' });
    }
  },
  {
    title: '合作伙伴名称',
    key: 'name',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '合作类型',
    key: 'partnerType',
    width: 100,
    render: row => {
      const typeMap: Record<string, string> = { '1': '战略合作', '2': '供应商', '3': '渠道商', '4': '其他' };
      return h(NTag, { size: 'small' }, () => typeMap[row.partnerType] || '其他');
    }
  },
  {
    title: '官方网站',
    key: 'website',
    minWidth: 150,
    ellipsis: { tooltip: true },
    render: row => {
      if (!row.website) return h(NText, { type: 'info' }, () => '无');
      return h('a', { href: row.website, target: '_blank', class: 'text-primary hover:underline' }, () => row.website);
    }
  },
  {
    title: '联系人',
    key: 'contact',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '联系电话',
    key: 'phone',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '合作期限',
    key: 'dateRange',
    width: 200,
    render: row => {
      if (!row.startDate && !row.endDate) return h(NText, { type: 'info' }, () => '长期合作');
      return h(NText, { depth: '3' }, () => `${row.startDate || '无'} ~ ${row.endDate || '无'}`);
    }
  },
  {
    title: '排序',
    key: 'sortOrder',
    width: 60,
    align: 'center'
  },
  {
    title: '状态',
    key: 'isEnabled',
    width: 80,
    align: 'center',
    render: row =>
      h(NSwitch, {
        size: 'small',
        modelValue: row.isEnabled === '1',
        'onUpdate:modelValue': () => handleToggleEnabled(row.id!)
      })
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
    render: row => {
      const actions = [];
      if (hasAuth('cms:partner:edit')) {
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
      if (hasAuth('cms:partner:remove')) {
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
    const params = { ...searchParams, pageNo: pagination.page, pageSize: pagination.pageSize };
    const { data, error } = await fetchGetPartnerPage(params);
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
  searchParams.partnerType = null;
  searchParams.isEnabled = null;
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

function handleEdit(row: Api.Cms.Partner) {
  operateType.value = 'edit';
  editingData.value = row;
  openDrawer();
}

async function handleDelete(id: CommonType.IdType) {
  const { error } = await fetchDeletePartner(id);
  if (error) return;
  window.$message?.success($t('common.deleteSuccess'));
  fetchData();
}

async function handleToggleEnabled(id: CommonType.IdType) {
  const { error } = await fetchTogglePartnerEnabled(id);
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
        <NGrid :cols="4" :x-gap="12" :collapsed="false">
          <NFormItem label="关键词" path="keyword">
            <NInput
              v-model:value="searchParams.keyword"
              placeholder="请输入合作伙伴名称搜索"
              clearable
              @keyup.enter="handleSearch"
            />
          </NFormItem>
          <NFormItem label="合作类型" path="partnerType">
            <NSelect
              v-model:value="searchParams.partnerType"
              :options="[
                { label: '全部', value: null },
                { label: '战略合作', value: '1' },
                { label: '供应商', value: '2' },
                { label: '渠道商', value: '3' },
                { label: '其他', value: '4' }
              ]"
              placeholder="请选择类型"
              clearable
              class="w-full"
            />
          </NFormItem>
          <NFormItem label="状态" path="isEnabled">
            <NSelect
              v-model:value="searchParams.isEnabled"
              :options="[
                { label: '全部', value: null },
                { label: '启用', value: '1' },
                { label: '禁用', value: '0' }
              ]"
              placeholder="请选择状态"
              clearable
              class="w-full"
            />
          </NFormItem>
          <NFormItem>
            <NSpace>
              <NButton type="primary" @click="handleSearch">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols:search" /></NIcon>
                </template>
                {{ $t('common.search') }}
              </NButton>
              <NButton @click="handleReset">
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols:refresh" /></NIcon>
                </template>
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
          <span>{{ $t('page.cms.partner.title') || '合作伙伴列表' }}</span>
          <NTag type="info" size="small">{{ pagination.total }} 条</NTag>
        </NSpace>
      </template>
      <template #header-extra>
        <NButton v-if="hasAuth('cms:partner:add')" type="primary" size="small" @click="handleAdd">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-material-symbols:add-rounded" /></NIcon>
          </template>
          {{ $t('common.add') }}
        </NButton>
      </template>

      <NDataTable
        v-model:checked-row-keys="selectedRowKeys"
        :loading="loading"
        :columns="columns"
        :data="tableData"
        :row-key="(row: Api.Cms.Partner) => row.id"
        :scroll-x="1500"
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

    <PartnerDrawer
      v-model:visible="drawerVisible"
      :operate-type="operateType"
      :row-data="editingData"
      :site-id="defaultSiteId"
      @submitted="handleSubmitted"
    />
  </div>
</template>
