<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NCheckbox,
  NDivider,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputGroup,
  NPagination,
  NPopconfirm,
  NSpace,
  NTabPane,
  NTable,
  NTabs,
  NTag,
  NText,
  useDialog,
  useMessage
} from 'naive-ui';
import {
  copyPrice,
  deletePrice,
  fetchPriceList,
  fetchProductList,
  updatePriceState
} from '@/service/api/modules/product';
import type { PriceItem, ProductItem } from '@/types/api/product';
import { $t } from '@/locales';
import PriceModal from './components/PriceModal.vue';

defineOptions({
  name: 'PriceList'
});

const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// 搜索条件
const searchName = ref('');
const searchProductName = ref('');
const searchCreateBy = ref('');
const stateFilter = ref('all');
const pageNo = ref(1);
const pageSize = ref(10);
const totalCount = ref(0);
const loading = ref(false);
const tableData = ref<PriceItem[]>([]);
const productList = ref<ProductItem[]>([]);
const modalVisible = ref(false);
const currentPrice = ref<PriceItem | null>(null);
const selectedRows = ref<PriceItem[]>([]);
const batchLoading = ref(false);

// 统计
const stats = reactive({
  total: 0,
  online: 0,
  offline: 0
});

// 表格列
const columns = [
  { type: 'selection', width: 50 },
  { title: $t('page.price.name'), key: 'name', minWidth: 180 },
  { title: $t('page.price.productName'), key: 'productName', width: 180 },
  { title: $t('page.price.version'), key: 'selectedVersionName', width: 140 },
  { title: $t('page.price.createBy'), key: 'createBy', width: 120 },
  { title: $t('page.price.createDate'), key: 'createDate', width: 180 },
  { title: $t('page.price.state'), key: 'state', width: 100 },
  { title: $t('page.price.action'), key: 'action', width: 360, fixed: 'right' }
];

// 加载产品列表
const loadProductList = async () => {
  try {
    const res = await fetchProductList({ pageNum: 1, pageSize: 999 });
    if (res) {
      // 接口泛型为 { data; totalCount } 形态，运行时 flat 解包后为数组；边界断言保持原赋值路径
      productList.value = (res.data || []) as unknown as ProductItem[];
    }
  } catch {
    /* ignore */
  }
};

onMounted(() => {
  loadData();
  loadProductList();
});

// 加载数据
const loadData = async () => {
  loading.value = true;
  try {
    const params: Record<string, any> = {
      pageNum: pageNo.value,
      pageSize: pageSize.value
    };
    if (searchName.value) params.name = searchName.value;
    if (searchProductName.value) params.productName = searchProductName.value;
    if (searchCreateBy.value) params.createBy = searchCreateBy.value;
    if (stateFilter.value !== 'all') params.state = Number(stateFilter.value);

    const res = await fetchPriceList(params);
    if (res) {
      // 同上，data 联合形态边界收敛为 PriceItem[]；totalCount 历史从响应顶层读取（flat 信封下可能为 undefined，属存量缺陷，保持原访问路径）
      tableData.value = (res.data || []) as unknown as PriceItem[];
      const legacyPage = res as unknown as { totalCount?: number };
      totalCount.value = legacyPage.totalCount || 0;
      stats.total = legacyPage.totalCount || 0;
      stats.online = tableData.value.filter(t => t.state === 0).length;
      stats.offline = tableData.value.filter(t => t.state === 1).length;
    }
  } catch {
    message.error($t('common.getDataError'));
  } finally {
    loading.value = false;
  }
};

// 搜索
const handleSearch = () => {
  pageNo.value = 1;
  loadData();
};

// 重置
const handleReset = () => {
  searchName.value = '';
  searchProductName.value = '';
  searchCreateBy.value = '';
  stateFilter.value = 'all';
  pageNo.value = 1;
  loadData();
};

// 状态筛选
const handleStateFilter = () => {
  pageNo.value = 1;
  loadData();
};

// 分页
const handlePageChange = (page: number) => {
  pageNo.value = page;
  loadData();
};

const handlePageSizeChange = (size: number) => {
  pageSize.value = size;
  pageNo.value = 1;
  loadData();
};

// 行选择
const handleSelectionChange = (keys: string[], rows: PriceItem[]) => {
  selectedRows.value = rows;
};

// 清除选择
const handleClearSelection = () => {
  selectedRows.value = [];
};

// 获取产品名称
const getProductName = (productId: string | undefined) => {
  if (!productId) return '-';
  const product = productList.value.find(item => item.id === productId);
  return product?.productName || '-';
};

// 打开弹窗
const openModal = (record?: PriceItem) => {
  currentPrice.value = record || null;
  modalVisible.value = true;
};

// 查看详情
const goToDetail = (row: PriceItem) => {
  router.push(`/price/detail/${row.priceId}`);
};

// 复制
const handleCopy = async (row: PriceItem) => {
  dialog.warning({
    title: $t('page.price.copyTitle'),
    content: $t('page.price.copyConfirm'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      try {
        await copyPrice(row.priceId!);
        message.success($t('common.operationSuccess'));
        loadData();
      } catch {
        message.error($t('common.operationFailed'));
      }
    }
  });
};

// 删除
const handleDelete = async (row: PriceItem) => {
  try {
    await deletePrice(row.priceId!);
    message.success($t('common.deleteSuccess'));
    loadData();
  } catch {
    message.error($t('common.deleteFailed'));
  }
};

// 上下线
const toggleState = async (row: PriceItem) => {
  const newState = row.state === 0 ? 1 : 0;
  try {
    await updatePriceState(row.priceId!, newState);
    message.success(newState === 0 ? $t('page.price.onlineSuccess') : $t('page.price.offlineSuccess'));
    loadData();
  } catch {
    message.error($t('common.operationFailed'));
  }
};

// 批量上线
const handleBatchOnline = async () => {
  if (selectedRows.value.length === 0) return;
  batchLoading.value = true;
  try {
    const onlineRows = selectedRows.value.filter(r => r.state === 1);
    for (const row of onlineRows) {
      await updatePriceState(row.priceId!, 0);
    }
    message.success($t('page.price.batchOnlineSuccess'));
    selectedRows.value = [];
    loadData();
  } catch {
    message.error($t('common.operationFailed'));
  } finally {
    batchLoading.value = false;
  }
};

// 批量下线
const handleBatchOffline = async () => {
  if (selectedRows.value.length === 0) return;
  batchLoading.value = true;
  try {
    const offlineRows = selectedRows.value.filter(r => r.state === 0);
    for (const row of offlineRows) {
      await updatePriceState(row.priceId!, 1);
    }
    message.success($t('page.price.batchOfflineSuccess'));
    selectedRows.value = [];
    loadData();
  } catch {
    message.error($t('common.operationFailed'));
  } finally {
    batchLoading.value = false;
  }
};

// 批量删除
const handleBatchDelete = async () => {
  if (selectedRows.value.length === 0) return;
  dialog.warning({
    title: $t('page.price.batchDeleteTitle'),
    content: $t('page.price.batchDeleteConfirm'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      batchLoading.value = true;
      try {
        for (const row of selectedRows.value) {
          await deletePrice(row.priceId!);
        }
        message.success($t('page.price.batchDeleteSuccess'));
        selectedRows.value = [];
        loadData();
      } catch {
        message.error($t('common.operationFailed'));
      } finally {
        batchLoading.value = false;
      }
    }
  });
};

// 格式化日期
const formatDate = (date: string) => {
  if (!date) return '';
  return date.replace('T', ' ').substring(0, 19);
};

// 导出
const handleExport = () => {
  const headers = [
    $t('page.price.name'),
    $t('page.price.productName'),
    $t('page.price.version'),
    $t('page.price.createBy'),
    $t('page.price.createDate'),
    $t('page.price.state')
  ];

  const rows = tableData.value.map(row => [
    row.name || '',
    getProductName(row.selectedProductId),
    row.selectedVersionName || '',
    row.createBy || '',
    formatDate(row.createDate || ''),
    row.state === 0 ? $t('page.price.online') : $t('page.price.offline')
  ]);

  const csvContent = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n');

  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${$t('page.price.exportFileName')}_${Date.now()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  message.success($t('common.exportSuccess'));
};

// 打印
const handlePrint = () => {
  window.print();
};
</script>

<template>
  <div class="price-list-container">
    <!-- 搜索区域 -->
    <div class="search-area">
      <NInputGroup>
        <NInput
          v-model:value="searchName"
          :placeholder="$t('page.price.namePlaceholder')"
          clearable
          style="width: 160px"
          @keyup.enter="handleSearch"
        />
        <NInput
          v-model:value="searchProductName"
          :placeholder="$t('page.price.productNamePlaceholder')"
          clearable
          style="width: 160px"
          @keyup.enter="handleSearch"
        />
        <NInput
          v-model:value="searchCreateBy"
          :placeholder="$t('page.price.createByPlaceholder')"
          clearable
          style="width: 140px"
          @keyup.enter="handleSearch"
        />
        <NButton type="primary" @click="handleSearch">
          <template #icon>
            <NIcon aria-hidden="true"><SearchIcon /></NIcon>
          </template>
          {{ $t('common.search') }}
        </NButton>
        <NButton @click="handleReset">{{ $t('common.reset') }}</NButton>
      </NInputGroup>
      <NSpace>
        <NButton type="primary" @click="openModal()">
          <template #icon>
            <NIcon aria-hidden="true"><AddIcon /></NIcon>
          </template>
          {{ $t('page.price.addPrice') }}
        </NButton>
      </NSpace>
    </div>

    <!-- 统计卡片 -->
    <NGrid :cols="3" :x-gap="16" :y-gap="16" class="stat-cards">
      <NGi>
        <NCard class="stat-card" hoverable>
          <div class="stat-content">
            <NIcon size="36" color="#18a058" aria-hidden="true"><PricetagIcon /></NIcon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.total }}</div>
              <div class="stat-label">{{ $t('page.price.total') }}</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="stat-card" hoverable>
          <div class="stat-content">
            <NIcon size="36" color="#00d300" aria-hidden="true"><CheckmarkCircleIcon /></NIcon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.online }}</div>
              <div class="stat-label">{{ $t('page.price.onlineTotal') }}</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="stat-card" hoverable>
          <div class="stat-content">
            <NIcon size="36" color="#d03050" aria-hidden="true"><PauseCircleIcon /></NIcon>
            <div class="stat-info">
              <div class="stat-value">{{ stats.offline }}</div>
              <div class="stat-label">{{ $t('page.price.offlineTotal') }}</div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 批量操作栏 -->
    <NCard v-if="selectedRows.length > 0" class="batch-action-card">
      <NSpace>
        <NText>{{ $t('page.price.selected') }}: {{ selectedRows.length }} {{ $t('page.price.items') }}</NText>
        <NDivider vertical />
        <NButton size="small" type="warning" :loading="batchLoading" @click="handleBatchOnline">
          {{ $t('page.price.batchOnline') }}
        </NButton>
        <NButton size="small" type="error" :loading="batchLoading" @click="handleBatchOffline">
          {{ $t('page.price.batchOffline') }}
        </NButton>
        <NButton size="small" type="error" :loading="batchLoading" @click="handleBatchDelete">
          {{ $t('page.price.batchDelete') }}
        </NButton>
        <NButton size="small" @click="handleClearSelection">{{ $t('common.clearSelection') }}</NButton>
      </NSpace>
    </NCard>

    <!-- 数据表格 -->
    <NCard class="table-card">
      <template #header-extra>
        <NSpace>
          <NButton size="small" @click="handleExport">
            <template #icon>
              <NIcon aria-hidden="true"><DownloadIcon /></NIcon>
            </template>
            {{ $t('common.export') }}
          </NButton>
          <NButton size="small" @click="handlePrint">
            <template #icon>
              <NIcon aria-hidden="true"><PrintIcon /></NIcon>
            </template>
            {{ $t('common.print') }}
          </NButton>
        </NSpace>
      </template>

      <NTabs v-model:value="stateFilter" type="segment" size="small" @update:value="handleStateFilter">
        <NTabPane name="all" :tab="$t('common.all')" />
        <NTabPane name="0" :tab="$t('page.price.online')" />
        <NTabPane name="1" :tab="$t('page.price.offline')" />
      </NTabs>

      <NTable
        :columns="columns"
        :data="tableData"
        :loading="loading"
        :bordered="false"
        :single-line="false"
        :row-key="(row: PriceItem) => row.priceId"
        size="large"
        :row-class-name="() => 'cursor-pointer'"
        class="mt-16px"
        @update:checked-row-keys="handleSelectionChange"
      >
        <template #checkbox="{ checked }">
          <NCheckbox :checked="checked" />
        </template>
        <template #state="{ row }">
          <NTag :type="row.state === 0 ? 'success' : 'warning'" size="small">
            {{ row.state === 0 ? $t('page.price.online') : $t('page.price.offline') }}
          </NTag>
        </template>
        <template #productName="{ row }">
          {{ getProductName(row.selectedProductId) }}
        </template>
        <template #createDate="{ row }">
          {{ formatDate(row.createDate) }}
        </template>
        <template #action="{ row }">
          <NSpace>
            <NButton size="small" quaternary type="primary" @click="handleCopy(row)">
              {{ $t('page.price.copy') }}
            </NButton>
            <NButton size="small" quaternary type="primary" @click="goToDetail(row)">
              {{ $t('common.view') }}
            </NButton>
            <NButton size="small" quaternary type="primary" @click="openModal(row)">
              {{ $t('common.edit') }}
            </NButton>
            <NPopconfirm @positive-click="handleDelete(row)">
              <template #trigger>
                <NButton size="small" quaternary type="error">
                  {{ $t('common.delete') }}
                </NButton>
              </template>
              {{ $t('page.price.deleteConfirm') }}
            </NPopconfirm>
            <NButton v-if="row.state === 1" size="small" quaternary type="success" @click="toggleState(row)">
              {{ $t('page.price.online') }}
            </NButton>
            <NButton v-else size="small" quaternary type="warning" @click="toggleState(row)">
              {{ $t('page.price.offline') }}
            </NButton>
          </NSpace>
        </template>
      </NTable>

      <!-- 分页 -->
      <div class="pagination-wrapper">
        <NPagination
          v-model:page="pageNo"
          :page-size="pageSize"
          :page-sizes="[10, 20, 30, 50]"
          :item-count="totalCount"
          show-size-changer
          show-quick-jumper
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </div>
    </NCard>

    <!-- 新建/编辑弹窗 -->
    <PriceModal
      v-model:visible="modalVisible"
      :price-data="currentPrice"
      :product-list="productList"
      @refresh="loadData"
    />
  </div>
</template>

<style scoped>
.price-list-container {
  padding: 20px;
  max-width: 1600px;
  margin: 0 auto;
}

.search-area {
  background: rgb(var(--container-bg-color));
  padding: 16px 20px;
  border-radius: 8px;
  margin-bottom: 16px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.stat-cards {
  margin-bottom: 16px;
}

.stat-card {
  border-radius: 8px;
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.stat-info {
  display: flex;
  flex-direction: column;
}

.stat-value {
  font-size: 28px;
  font-weight: 700;
  color: var(--text-1);
  line-height: 1.2;
}

.stat-label {
  font-size: 14px;
  color: var(--text-2);
  margin-top: 4px;
}

.batch-action-card {
  margin-bottom: 16px;
  border-radius: 8px;
  background: #f0f9ff;
  border: 1px solid #bae0ff;
}

.table-card {
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

:deep(.cursor-pointer) {
  cursor: pointer;
}

.mt-16px {
  margin-top: 16px;
}

@media print {
  .search-area,
  .batch-action-card,
  .pagination-wrapper,
  .n-button,
  .n-tabs {
    display: none !important;
  }

  .price-list-container {
    padding: 0;
    max-width: none;
  }

  .table-card {
    box-shadow: none;
    border: none;
  }
}
</style>
