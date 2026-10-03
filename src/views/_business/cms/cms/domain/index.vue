<script setup lang="ts">
import { h, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NGrid,
  NIcon,
  NInput,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NTag,
  NText,
  NTooltip
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useBoolean, useLoading } from '@sa/hooks';
import {
  fetchCreateDomainConfig,
  fetchDeleteDomainConfig,
  fetchGetDomainConfigList,
  fetchUpdateDomainConfig,
  fetchVerifyDomain
} from '@/service/api/cms';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import ButtonIcon from '@/components/custom/button-icon.vue';
import DomainDrawer from './modules/domain-config-drawer.vue';

const { hasAuth } = useAuth();
const { loading, startLoading, endLoading } = useLoading();
const { bool: drawerVisible, setTrue: openDrawer, setFalse: closeDrawer } = useBoolean();

const defaultSiteId = ref<CommonType.IdType>(1);
const editingData = ref<Api.Cms.DomainConfig | null>(null);
const operateType = ref<NaiveUI.TableOperateType>('add');

const searchParams = reactive({
  siteId: defaultSiteId.value,
  keyword: '',
  domainType: null as string | null
});

const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
});

const tableData = ref<Api.Cms.DomainConfig[]>([]);

// Render functions using h()
function renderIndex(_: any, index: number) {
  return (pagination.page - 1) * pagination.pageSize + index + 1;
}

function renderPrimaryDomain(row: Api.Cms.DomainConfig) {
  return h(
    'a',
    {
      href: `https://${row.primaryDomain}`,
      target: '_blank',
      class: 'text-primary hover:underline font-mono'
    },
    row.primaryDomain
  );
}

function renderDomainType(row: Api.Cms.DomainConfig) {
  const typeMap: Record<string, string> = { '1': '主域名', '2': '二级域名', '3': '泛域名' };
  return h(NTag, { size: 'small' }, () => typeMap[row.domainType] || '其他');
}

function renderBeianNo(row: Api.Cms.DomainConfig) {
  return row.beianNo || h(NText, { type: 'info' }, () => '未备案');
}

function renderSslCert(row: Api.Cms.DomainConfig) {
  if (row.sslCert) {
    return h(NTag, { type: 'success', size: 'small' }, () => '已配置');
  }
  return h(NTag, { type: 'warning', size: 'small' }, () => '未配置');
}

function renderExpireDate(row: Api.Cms.DomainConfig) {
  if (!row.expireDate) {
    return h(NText, { type: 'info' }, () => '长期');
  }
  return h(NText, { depth: '3' }, () => row.expireDate);
}

function renderIsDefault(row: Api.Cms.DomainConfig) {
  const type = row.isDefault === '1' ? 'success' : 'default';
  const text = row.isDefault === '1' ? '是' : '否';
  return h(NTag, { type, size: 'small' }, () => text);
}

function renderStatus(row: Api.Cms.DomainConfig) {
  const colorMap: Record<string, NaiveUI.ThemeColor> = { '0': 'default', '1': 'success', '2': 'error' };
  const textMap: Record<string, string> = { '0': '待审核', '1': '正常', '2': '异常' };
  return h(NTag, { type: colorMap[row.status], size: 'small' }, () => textMap[row.status]);
}

function renderActions(row: Api.Cms.DomainConfig) {
  const actions = [];

  if (hasAuth('cms:domain:verify')) {
    actions.push(
      h(
        NTooltip,
        null,
        {
          default: () => '验证域名'
        },
        h(ButtonIcon, {
          text: true,
          type: 'info',
          icon: 'material-symbols:verified-outline',
          onClick: () => handleVerify(row.id!)
        })
      )
    );
  }

  if (hasAuth('cms:domain:edit')) {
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
          icon: 'material-symbols:drive-file-rename-outline',
          onClick: () => handleEdit(row)
        })
      )
    );
  }

  if (hasAuth('cms:domain:remove')) {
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

const columns: DataTableColumns<Api.Cms.DomainConfig> = [
  { title: '序号', key: 'index', width: 60, render: renderIndex },
  { title: '主域名', key: 'primaryDomain', minWidth: 200, ellipsis: { tooltip: true }, render: renderPrimaryDomain },
  { title: '域名类型', key: 'domainType', width: 100, render: renderDomainType },
  { title: '备案号', key: 'beianNo', width: 150, render: renderBeianNo },
  { title: 'SSL证书', key: 'sslCert', width: 80, align: 'center', render: renderSslCert },
  { title: '有效期至', key: 'expireDate', width: 120, render: renderExpireDate },
  { title: '默认域名', key: 'isDefault', width: 100, align: 'center', render: renderIsDefault },
  { title: '状态', key: 'status', width: 80, align: 'center', render: renderStatus },
  { title: '操作', key: 'actions', width: 180, fixed: 'right', align: 'center', render: renderActions }
];

async function fetchData() {
  startLoading();
  try {
    const params = { ...searchParams };
    const { data, error } = await fetchGetDomainConfigList(params);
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
  searchParams.domainType = null;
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

function handleEdit(row: Api.Cms.DomainConfig) {
  operateType.value = 'edit';
  editingData.value = row;
  openDrawer();
}

async function handleDelete(id: CommonType.IdType) {
  const { error } = await fetchDeleteDomainConfig(id);
  if (error) return;
  window.$message?.success($t('common.deleteSuccess'));
  fetchData();
}

async function handleVerify(id: CommonType.IdType) {
  const { error } = await fetchVerifyDomain(id);
  if (error) return;
  window.$message?.success('域名验证成功');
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
        <NGrid :cols="4" :x-gap="12">
          <NFormItem label="关键词" path="keyword">
            <NInput
              v-model:value="searchParams.keyword"
              placeholder="请输入关键词搜索"
              clearable
              @keyup.enter="handleSearch"
            />
          </NFormItem>
          <NFormItem label="域名类型" path="domainType">
            <NSelect
              v-model:value="searchParams.domainType"
              :options="[
                { label: '全部', value: null },
                { label: '主域名', value: '1' },
                { label: '二级域名', value: '2' },
                { label: '泛域名', value: '3' }
              ]"
              placeholder="请选择类型"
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
          <span>{{ $t('page.cms.domain.title') || '域名配置' }}</span>
          <NTag type="info" size="small">{{ pagination.total }} 条</NTag>
        </NSpace>
      </template>
      <template #header-extra>
        <NButton v-if="hasAuth('cms:domain:add')" type="primary" size="small" @click="handleAdd">
          <template #icon>
            <NIcon aria-hidden="true"><i class="i-material-symbols:add-rounded" /></NIcon>
          </template>
          {{ $t('common.add') }}
        </NButton>
      </template>

      <NDataTable
        :loading="loading"
        :columns="columns"
        :data="tableData"
        :row-key="(row: Api.Cms.DomainConfig) => row.id"
        :scroll-x="1200"
      />

      <div class="flex justify-end pt-16px">
        <NPagination
          v-model:page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :item-count="pagination.total"
          :page-sizes="[10, 20, 50, 100]"
          show-quick-jumper
          show-size-picker
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </NCard>

    <DomainDrawer
      v-model:visible="drawerVisible"
      :operate-type="operateType"
      :row-data="editingData"
      :site-id="defaultSiteId"
      @submitted="handleSubmitted"
    />
  </div>
</template>
