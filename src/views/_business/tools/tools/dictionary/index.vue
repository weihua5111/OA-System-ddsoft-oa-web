<script setup lang="tsx">
import { computed, ref } from 'vue';
import { NButton, NCard } from 'naive-ui';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import TableRowCheckAlert from '@/components/common/table-row-check-alert.vue';
import DictDataTable from './components/DictDataTable.vue';
import DictDataModal from './components/DictDataModal.vue';
import type { DictionaryItem } from './api';
import { DICTIONARY_PERMS } from './perms';

defineOptions({
  name: 'ToolsDictionary'
});

const { hasAuth } = useAuth();
const appStore = useAppStore();

const checkedRowKeys = ref<number[]>([]);
const data = ref<DictionaryItem[]>([]);
const loading = ref(false);

// 分页相关
const page = ref(1);
const pageSize = ref(10);
const total = ref(0);

const pagination = computed(() => ({
  page: page.value,
  pageSize: pageSize.value,
  pageCount: Math.ceil(total.value / pageSize.value) || 1,
  itemCount: total.value
}));

const scrollX = computed(() => {
  const minWidth = 1100;
  const extraWidth = data.value.length > 10 ? (data.value.length - 10) * 100 : 0;
  return Math.max(minWidth, minWidth + extraWidth);
});

// 搜索参数
const searchParams = ref({
  keyword: '',
  type: ''
});

// 弹窗状态
const modalVisible = ref(false);
const operateType = ref<'add' | 'edit'>('add');
const editingData = ref<DictionaryItem | null>(null);

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    const { error, data: result } = await import('./api').then(m =>
      m.fetchDictionaryList({
        pageNum: page.value,
        pageSize: pageSize.value,
        ...searchParams.value
      })
    );
    if (!error && result) {
      data.value = result.list || [];
      total.value = result.total || 0;
    }
  } finally {
    loading.value = false;
  }
}

// 新增
function handleAdd() {
  operateType.value = 'add';
  editingData.value = null;
  modalVisible.value = true;
}

// 编辑
function handleEdit(row: DictionaryItem) {
  operateType.value = 'edit';
  editingData.value = row;
  modalVisible.value = true;
}

// 删除单条
async function handleDelete(row: DictionaryItem) {
  if (!row.id) return;

  const { error } = await import('./api').then(m => m.fetchDeleteDictionary(row.id!));
  if (error) return;

  window.$message?.success($t('common.deleteSuccess'));
  loadData();
}

// 批量删除
async function handleBatchDelete() {
  if (checkedRowKeys.value.length === 0) {
    window.$message?.warning($t('common.noSelectRecord'));
    return;
  }

  const { error } = await import('./api').then(m => m.fetchBatchDeleteDictionary(checkedRowKeys.value));
  if (error) return;

  window.$message?.success($t('common.deleteSuccess'));
  checkedRowKeys.value = [];
  loadData();
}

// 刷新
function handleRefresh() {
  loadData();
}

// 搜索
function handleSearch() {
  page.value = 1;
  loadData();
}

// 重置
function handleReset() {
  searchParams.value = {
    keyword: '',
    type: ''
  };
  handleSearch();
}

// 分页更新
function handlePageUpdate(newPage: number) {
  page.value = newPage;
  loadData();
}

function handlePageSizeUpdate(newSize: number) {
  pageSize.value = newSize;
  page.value = 1;
  loadData();
}

// 初始加载
loadData();
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-12px overflow-hidden lt-sm:overflow-auto">
    <!-- 搜索区域 -->
    <NCard :bordered="false" size="small" class="card-wrapper">
      <NCollapse>
        <NCollapseItem :title="$t('common.search')" name="dict-search">
          <NForm label-placement="left" :label-width="80">
            <NGrid responsive="screen" item-responsive>
              <NFormItemGi
                span="24 s:12 m:6"
                :label="$t('page.tools.dictionary.name') + '/' + $t('page.tools.dictionary.value')"
                class="pr-24px"
              >
                <NInput
                  v-model:value="searchParams.keyword"
                  :placeholder="`${$t('page.tools.dictionary.name')}/${$t('page.tools.dictionary.value')}`"
                  clearable
                />
              </NFormItemGi>
              <NFormItemGi span="24 s:12 m:6" :label="$t('page.tools.dictionary.type')" class="pr-24px">
                <NInput v-model:value="searchParams.type" :placeholder="$t('page.tools.dictionary.type')" clearable />
              </NFormItemGi>
              <NFormItemGi span="24 s:12 m:12" class="pr-24px">
                <NSpace justify="end">
                  <NButton @click="handleReset">
                    <template #icon>
                      <NIcon aria-hidden="true"><i class="i-ic-round-refresh" /></NIcon>
                    </template>
                    {{ $t('common.reset') }}
                  </NButton>
                  <NButton type="primary" ghost @click="handleSearch">
                    <template #icon>
                      <NIcon aria-hidden="true"><i class="i-ic-round-search" /></NIcon>
                    </template>
                    {{ $t('common.search') }}
                  </NButton>
                </NSpace>
              </NFormItemGi>
            </NGrid>
          </NForm>
        </NCollapseItem>
      </NCollapse>
    </NCard>

    <!-- 批量操作提示：共享组件仅支持 count prop（无 checkedRowKeys model），按真实契约传数量 -->
    <TableRowCheckAlert :count="checkedRowKeys.length" />

    <!-- 表格卡片 -->
    <NCard
      :title="$t('page.tools.dictionary.title')"
      :bordered="false"
      size="small"
      class="card-wrapper sm:flex-1-hidden"
    >
      <template #header-extra>
        <NSpace :size="12">
          <NButton v-if="hasAuth(DICTIONARY_PERMS.add.code)" size="small" type="primary" @click="handleAdd">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-add" /></NIcon>
            </template>
            {{ $t('page.tools.dictionary.addDict') }}
          </NButton>
          <NButton
            v-if="hasAuth(DICTIONARY_PERMS.remove.code)"
            size="small"
            type="error"
            :disabled="checkedRowKeys.length === 0"
            ghost
            @click="handleBatchDelete"
          >
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-delete-outline" /></NIcon>
            </template>
            {{ $t('common.batchDelete') }}
          </NButton>
          <NButton size="small" @click="handleRefresh">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-refresh-rounded" /></NIcon>
            </template>
            {{ $t('common.refresh') }}
          </NButton>
        </NSpace>
      </template>

      <DictDataTable
        v-model:checked-row-keys="checkedRowKeys"
        :data="data"
        :loading="loading"
        :scroll-x="scrollX"
        :pagination="pagination"
        @edit="handleEdit"
        @delete="handleDelete"
        @page-update="handlePageUpdate"
        @page-size-update="handlePageSizeUpdate"
      />
    </NCard>

    <!-- 新增/编辑弹窗 -->
    <DictDataModal
      v-model:visible="modalVisible"
      :operate-type="operateType"
      :row-data="editingData"
      @submitted="loadData"
    />
  </div>
</template>

<style scoped lang="scss">
.card-wrapper {
  :deep(.n-collapse) {
    .n-collapse-item {
      .n-collapse-item__header {
        padding-left: 16px;
        font-weight: 500;
      }

      .n-collapse-item__content-wrapper {
        .n-collapse-item__content {
          padding-top: 12px;
          padding-bottom: 12px;
        }
      }
    }
  }
}
</style>
