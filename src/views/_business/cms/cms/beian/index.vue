<script setup lang="ts">
import { reactive, ref, h } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import {
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NGrid,
  NInput,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NTag,
  NText,
  NTooltip,
  NAlert
} from 'naive-ui';
import { useBoolean, useLoading } from '@sa/hooks';
import {
  fetchCreateBeianConfig,
  fetchDeleteBeianConfig,
  fetchGetBeianConfigList,
  fetchUpdateBeianConfig
} from '@/service/api/cms';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import ButtonIcon from '@/components/custom/button-icon.vue';
import BeianDrawer from './modules/beian-config-drawer.vue';

const { hasAuth } = useAuth();
const { loading, startLoading, endLoading } = useLoading();
const { bool: drawerVisible, setTrue: openDrawer, setFalse: closeDrawer } = useBoolean();

const defaultSiteId = ref<CommonType.IdType>(1);
const editingData = ref<Api.Cms.BeianConfig | null>(null);
const operateType = ref<NaiveUI.TableOperateType>('add');

const searchParams = reactive({
  siteId: defaultSiteId.value,
  keyword: ''
});

const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
});

const tableData = ref<Api.Cms.BeianConfig[]>([]);

const platformOptions = [
  { label: '阿里云', value: 'aliyun' },
  { label: '腾讯云', value: 'tencent' },
  { label: '华为云', value: 'huawei' },
  { label: '百度云', value: 'baidu' },
  { label: '其他', value: 'other' }
];

const columns: DataTableColumns<Api.Cms.BeianConfig> = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    render: (_, index) => (pagination.page - 1) * pagination.pageSize + index + 1
  },
  {
    title: '备案号',
    key: 'beianNo',
    width: 180,
    render: row => h('a', {
      href: row.beianUrl || '#',
      target: '_blank',
      class: 'text-primary hover:underline font-mono'
    }, row.beianNo)
  },
  {
    title: '备案平台',
    key: 'platform',
    width: 100,
    render: row => {
      const platform = platformOptions.find(p => p.value === row.platform);
      return h(NTag, { size: 'small' }, () => platform?.label || '其他');
    }
  },
  {
    title: '主体名称',
    key: 'subjectName',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '网站名称',
    key: 'websiteName',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '是否显示',
    key: 'isVisible',
    width: 100,
    align: 'center',
    render: row =>
      h(NTag, { type: row.isVisible === '1' ? 'success' : 'default', size: 'small' }, () =>
        row.isVisible === '1' ? '显示' : '隐藏'
      )
  },
  {
    title: '审核状态',
    key: 'auditStatus',
    width: 90,
    align: 'center',
    render: row => {
      const colorMap: Record<string, NaiveUI.ThemeColor> = { '0': 'warning', '1': 'success', '2': 'error' };
      const textMap: Record<string, string> = { '0': '待审', '1': '通过', '2': '驳回' };
      return h(NTag, { type: colorMap[row.auditStatus], size: 'small' }, () => textMap[row.auditStatus]);
    }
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
      const actions: ReturnType<typeof h>[] = [];
      if (hasAuth('cms:beian:edit')) {
        actions.push(
          h(
            NTooltip,
            null,
            {
              trigger: () =>
                h(ButtonIcon, {
                  text: true,
                  type: 'primary',
                  icon: 'material-symbols:drive-file-rename-outline',
                  onClick: () => handleEdit(row)
                }),
              default: () => $t('common.edit')
            }
          )
        );
      }
      if (hasAuth('cms:beian:remove')) {
        actions.push(
          h(
            NPopconfirm,
            {
              onPositiveClick: () => handleDelete(row.id!)
            },
            {
              trigger: () =>
                h(
                  NTooltip,
                  null,
                  {
                    trigger: () =>
                      h(ButtonIcon, {
                        text: true,
                        type: 'error',
                        icon: 'material-symbols:delete-outline'
                      }),
                    default: () => $t('common.delete')
                  }
                ),
              default: () => $t('common.confirmDelete')
            }
          )
        );
      }
      return h('div', { class: 'flex-center gap-8px' }, actions);
    }
  }
];

async function fetchData() {
  startLoading();
  try {
    const params = { ...searchParams };
    const { data, error } = await fetchGetBeianConfigList(params);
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

function handleEdit(row: Api.Cms.BeianConfig) {
  operateType.value = 'edit';
  editingData.value = row;
  openDrawer();
}

async function handleDelete(id: CommonType.IdType) {
  const { error } = await fetchDeleteBeianConfig(id);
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
              placeholder="请输入备案号/主体名称搜索"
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

    <NCard :bordered="false" size="small" class="card-wrapper flex-1 overflow-auto">
      <template #header>
        <NSpace align="center">
          <span>{{ $t('page.cms.beian.title') || '备案号配置列表' }}</span>
          <NTag type="info" size="small">{{ pagination.total }} 条</NTag>
        </NSpace>
      </template>
      <template #header-extra>
        <NButton v-if="hasAuth('cms:beian:add')" type="primary" size="small" @click="handleAdd">
          <template #icon><icon-material-symbols:add-rounded /></template>
          {{ $t('common.add') }}
        </NButton>
      </template>

      <NAlert type="info" :show-icon="false" class="mb-16px">
        备案号配置用于管理网站的ICP备案信息。根据法规要求，网站底部需要显示正确的ICP备案号，并链接到工信部备案查询系统。
      </NAlert>

      <NDataTable
        :loading="loading"
        :columns="columns"
        :data="tableData"
        :row-key="(row: Api.Cms.BeianConfig) => row.id"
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

    <BeianDrawer
      v-model:visible="drawerVisible"
      :operate-type="operateType"
      :row-data="editingData"
      :site-id="defaultSiteId"
      @submitted="handleSubmitted"
    />
  </div>
</template>
