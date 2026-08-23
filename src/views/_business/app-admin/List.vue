<script setup lang="ts">
import { ref, reactive, h } from 'vue';
import {
  NCard,
  NDataTable,
  NButton,
  NSpace,
  NTag,
  NInput,
  NForm,
  NFormItem,
  NPopconfirm,
  NModal,
  NAlert,
  NCheckbox,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';
import { useRouter } from 'vue-router';
import { fetchGetAppSystemList, fetchDeleteAppSystem, fetchBatchDeleteAppSystems, fetchExportAppSystemConfig } from '@/service/api/app-admin';
import { $t } from '@/locales';
import AppSystemModal from './AppSystemModal.vue';
import SvgIcon from '@/components/custom/svg-icon.vue';

defineOptions({
  name: 'AppSystemList'
});

interface AppSystem {
  id: string;
  systemName: string;
  columnName: string;
  typeName: string;
  menu: string;
  layout: number;
  createDate: string;
  router: string;
}

const router = useRouter();
const message = useMessage();

const searchParams = reactive({
  systemName: ''
});

const pagination: PaginationProps = reactive({
  page: 1,
  pageSize: 20,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100],
  showQuickJumper: true,
  onChange: (page: number) => {
    pagination.page = page;
    fetchData();
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.pageSize = pageSize;
    pagination.page = 1;
    fetchData();
  }
});

const loading = ref(false);
const data = ref<AppSystem[]>([]);
const total = ref(0);

// Modal state
const modalVisible = ref(false);
const editingData = ref<AppSystem | null>(null);

// 批量操作状态
const batchModalVisible = ref(false);
const batchSelectedRows = ref<AppSystem[]>([]);
const batchDeleteLoading = ref(false);

const columns: DataTableColumns<AppSystem> = [
  {
    type: 'selection',
    width: 50
  },
  {
    title: $t('page.appAdmin.systemName'),
    key: 'systemName',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('page.appAdmin.column'),
    key: 'columnName',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('page.appAdmin.type'),
    key: 'typeName',
    width: 120
  },
  {
    title: $t('page.appAdmin.menu'),
    key: 'menu',
    width: 120
  },
  {
    title: $t('page.appAdmin.layout'),
    key: 'layout',
    width: 100,
    render(row) {
      const layoutMap: Record<number, string> = {
        1: 'Top-Bottom',
        2: 'Left-Right',
        3: 'Top-Bottom-Right',
        4: 'Left-Top-Bottom',
        5: 'Left-Top-Bottom-Right'
      };
      return layoutMap[row.layout] || '-';
    }
  },
  {
    title: $t('page.appAdmin.createTime'),
    key: 'createDate',
    width: 180
  },
  {
    title: $t('common.operate'),
    key: 'operate',
    width: 180,
    fixed: 'right',
    render(row) {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            size: 'small',
            text: true,
            type: 'primary',
            onClick: () => handleDetail(row)
          },
          { default: () => $t('common.view') }
        ),
        h(
          NButton,
          {
            size: 'small',
            text: true,
            type: 'primary',
            onClick: () => handleEdit(row)
          },
          { default: () => $t('common.edit') }
        ),
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleDelete(row.id)
          },
          {
            trigger: () =>
              h(
                NButton,
                {
                  size: 'small',
                  text: true,
                  type: 'error'
                },
                { default: () => $t('common.delete') }
              ),
            default: () => $t('common.confirmDelete')
          }
        )
      ]);
    }
  }
];

async function fetchData() {
  loading.value = true;
  try {
    const params = {
      pageNum: pagination.page as number,
      pageSize: pagination.pageSize as number,
      systemName: searchParams.systemName || undefined
    };
    const res = await fetchGetAppSystemList(params);
    if (res.data) {
      data.value = res.data.records || [];
      total.value = res.data.total || 0;
    }
  } catch {
    message.error($t('common.getDataError'));
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pagination.page = 1;
  fetchData();
}

function handleReset() {
  searchParams.systemName = '';
  handleSearch();
}

function handleAdd() {
  editingData.value = null;
  modalVisible.value = true;
}

function handleEdit(row: AppSystem) {
  editingData.value = { ...row };
  modalVisible.value = true;
}

function handleDetail(row: AppSystem) {
  router.push({
    name: 'app-admin-detail',
    params: { id: row.id }
  });
}

async function handleDelete(id: string) {
  try {
    await fetchDeleteAppSystem(id);
    message.success($t('common.deleteSuccess'));
    fetchData();
  } catch {
    message.error($t('common.deleteError'));
  }
}

function handleCopyRouter(router: string) {
  navigator.clipboard.writeText(router);
  message.success($t('common.copySuccess'));
}

function handleModalSubmitted() {
  modalVisible.value = false;
  fetchData();
}

/** 打开批量删除弹窗 */
function openBatchDeleteModal() {
  if (batchSelectedRows.value.length === 0) {
    message.warning($t('page.appAdmin.selectToDelete'));
    return;
  }
  batchModalVisible.value = true;
}

/** 批量删除应用系统 */
async function handleBatchDelete() {
  if (batchSelectedRows.value.length === 0) {
    message.warning($t('page.appAdmin.selectToDelete'));
    return;
  }

  batchDeleteLoading.value = true;
  try {
    const ids = batchSelectedRows.value.map(row => row.id);
    await fetchBatchDeleteAppSystems(ids);
    message.success($t('common.deleteSuccess'));
    batchModalVisible.value = false;
    batchSelectedRows.value = [];
    await fetchData();
  } catch {
    message.error($t('common.deleteError'));
  } finally {
    batchDeleteLoading.value = false;
  }
}

/** 清空批量选择 */
function clearBatchSelection() {
  batchSelectedRows.value = [];
}

/** 导出应用系统配置 */
async function handleExport() {
  try {
    const res = await fetchExportAppSystemConfig();
    const blob = new Blob([res as unknown as BlobPart], { type: 'application/json' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `app-system-config-${Date.now()}.json`;
    link.click();
    window.URL.revokeObjectURL(url);
    message.success($t('common.exportSuccess'));
  } catch {
    message.error($t('common.operationFailed'));
  }
}

// Initial load
fetchData();
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden">
    <NCard :title="$t('page.appAdmin.systemList')" :bordered="false" size="small">
      <template #header-extra>
        <NSpace>
          <NButton
            v-if="batchSelectedRows.length > 0"
            type="error"
            size="small"
            @click="openBatchDeleteModal"
          >
            <template #icon>
              <SvgIcon icon="material-symbols:delete-outline" />
            </template>
            {{ $t('common.batchDelete') }} ({{ batchSelectedRows.length }})
          </NButton>
          <NButton size="small" @click="handleExport">
            <template #icon>
              <SvgIcon icon="material-symbols:download" />
            </template>
            {{ $t('common.export') }}
          </NButton>
          <NButton type="primary" size="small" @click="handleAdd">
            <template #icon>
              <SvgIcon icon="material-symbols:add" />
            </template>
            {{ $t('common.add') }}
          </NButton>
        </NSpace>
      </template>

      <NForm inline label-placement="left" class="mb-16px">
        <NFormItem :label="$t('page.appAdmin.systemName')">
          <NInput
            v-model:value="searchParams.systemName"
            :placeholder="$t('page.appAdmin.systemNamePlaceholder')"
            clearable
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NFormItem>
          <NSpace>
            <NButton type="primary" @click="handleSearch">{{ $t('common.search') }}</NButton>
            <NButton @click="handleReset">{{ $t('common.reset') }}</NButton>
          </NSpace>
        </NFormItem>
      </NForm>

      <!-- 批量选择提示 -->
      <div v-if="batchSelectedRows.length > 0" class="mb-12px">
        <NAlert type="info" :show-icon="false">
          <template #header>
            <NSpace>
              <NCheckbox
                :checked="true"
                @update:checked="clearBatchSelection"
              />
              <span>{{ $t('page.appAdmin.selectedCount', { count: batchSelectedRows.length }) }}</span>
              <NButton text type="primary" size="small" @click="clearBatchSelection">
                {{ $t('common.clear') }}
              </NButton>
            </NSpace>
          </template>
        </NAlert>
      </div>

      <NDataTable
        v-model:checked-row-keys="batchSelectedRows"
        :columns="columns"
        :data="data"
        :loading="loading"
        :pagination="pagination"
        :row-key="(row: AppSystem) => row.id"
        :scroll-x="1100"
        :row-class-name="() => batchSelectedRows.some(r => r.id === row?.id) ? 'selected-row' : ''"
        class="sm:h-full"
        @update:checked-row-keys="(keys: any) => batchSelectedRows = data.filter(d => keys.includes(d.id))"
      />

      <AppSystemModal
        v-model:visible="modalVisible"
        :row-data="editingData"
        @submitted="handleModalSubmitted"
      />

      <!-- 批量删除确认弹窗 -->
      <NModal
        v-model:show="batchModalVisible"
        preset="card"
        :title="$t('common.batchDelete')"
        :style="{ width: '500px' }"
        :bordered="false"
      >
        <NAlert type="warning" class="mb-16px">
          {{ $t('page.appAdmin.batchDeleteConfirm', { count: batchSelectedRows.length }) }}
        </NAlert>
        <div class="mb-12px">
          <strong>{{ $t('page.appAdmin.willDeleteSystems') }}:</strong>
        </div>
        <div class="max-h-200px overflow-auto">
          <NTag
            v-for="row in batchSelectedRows"
            :key="row.id"
            type="error"
            size="small"
            class="mr-8px mb-8px"
          >
            {{ row.systemName }}
          </NTag>
        </div>
        <template #footer>
          <NSpace justify="end">
            <NButton @click="batchModalVisible = false">{{ $t('common.cancel') }}</NButton>
            <NButton type="error" :loading="batchDeleteLoading" @click="handleBatchDelete">
              {{ $t('common.confirm') }}
            </NButton>
          </NSpace>
        </template>
      </NModal>
    </NCard>
  </div>
</template>

<style scoped></style>
