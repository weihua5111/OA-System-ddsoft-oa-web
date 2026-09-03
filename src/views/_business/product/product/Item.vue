<script setup lang="ts">
/**
 * 产品管理 - 产品项列表组件
 * @author chenweihua
 * @description 产品项管理，包含产品分类筛选、搜索、新增/编辑/删除、上下架等功能
 */
import { ref, reactive, computed, onMounted, h } from 'vue';
import {
  NCard,
  NInput,
  NInputGroup,
  NButton,
  NIcon,
  NSpace,
  NTag,
  NDataTable,
  NPagination,
  NSelect,
  NSwitch,
  NPopconfirm,
  useMessage,
  NGrid,
  NGi
} from 'naive-ui';
import type { DataTableColumns, PaginationProps, SelectOption } from 'naive-ui';
;
import {
  fetchGetProductItemList,
  fetchDeleteProductItem,
  fetchUpdateProductItemStatus,
  } from '@/service/api/product';
import { $t } from '@/locales';
import ProductItemModal from './components/ProductItemModal.vue';
import type { ProductItem } from '@/service/api/product';
import type { ProductCategory } from '@/types/api/product';

defineOptions({
  name: 'ProductItem'
});

// ============ 状态定义 ============
const message = useMessage();

// 加载状态
const loading = ref(false);
const categoryLoading = ref(false);

// 列表数据
const tableData = ref<ProductItem[]>([]);
const totalCount = ref(0);

// 分页配置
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

// 搜索条件
const searchParams = reactive({
  name: '',
  categoryId: null as string | null
});

// 产品分类
const categoryOptions = ref<SelectOption[]>([]);

// Modal 状态
const modalVisible = ref(false);
const modalOperateType = ref<'add' | 'edit'>('add');
const editingData = ref<ProductItem | null>(null);

// 表格列定义
const columns: DataTableColumns<ProductItem> = [
  {
    type: 'selection',
    width: 50,
    fixed: 'left'
  },
  {
    title: $t('page.product.itemName'),
    key: 'name',
    width: 200,
    ellipsis: { tooltip: true },
    sorter: (a, b) => (a.name || '').localeCompare(b.name || '')
  },
  {
    title: $t('page.product.category'),
    key: 'categoryName',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('page.product.specifications'),
    key: 'specifications',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('page.product.price'),
    key: 'price',
    width: 120,
    align: 'right',
    sorter: (a, b) => (a.price || 0) - (b.price || 0),
    render(row) {
      return h('span', { class: 'price-text' }, `¥${(row.price || 0).toFixed(2)}`);
    }
  },
  {
    title: $t('page.product.status'),
    key: 'status',
    width: 100,
    render(row) {
      return h(
        NTag,
        {
          type: row.status === 1 ? 'success' : 'error',
          round: true
        },
        { default: () => (row.status === 1 ? $t('common.enable') : $t('common.disable')) }
      );
    }
  },
  {
    title: $t('page.product.remark'),
    key: 'remark',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('page.product.createTime'),
    key: 'createTime',
    width: 180,
    render(row) {
      return formatDate(row.createTime);
    }
  },
  {
    title: $t('common.operate'),
    key: 'actions',
    width: 200,
    fixed: 'right',
    render(row) {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NSwitch,
          {
            size: 'small',
            value: row.status === 1,
            onUpdateValue: () => handleStatusChange(row)
          }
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

// ============ 生命周期 ============
onMounted(() => {
  fetchData();
  fetchCategoryTree();
});

// ============ 数据获取 ============
async function fetchData() {
  loading.value = true;
  try {
    const params = {
      pageNum: pagination.page as number,
      pageSize: pagination.pageSize as number,
      name: searchParams.name || undefined,
      categoryId: searchParams.categoryId || undefined
    };
    const res = await fetchGetProductItemList(params);
    if (res?.data) {
      tableData.value = res.data.records || [];
      totalCount.value = res.data.total || 0;
    }
  } catch {
    message.error($t('common.getDataError'));
  } finally {
    loading.value = false;
  }
}

async function fetchCategoryTree() {
  categoryLoading.value = true;
  try {
    const res = await fetchProductCategoryTree();
    if (res) {
      categoryOptions.value = flattenCategoryTree(res as ProductCategory[]);
    }
  } catch {
    console.error('Failed to fetch category tree');
  } finally {
    categoryLoading.value = false;
  }
}

// 将树形分类展平为选项列表
function flattenCategoryTree(tree: ProductCategory[], level = 0): SelectOption[] {
  const options: SelectOption[] = [];
  for (const item of tree) {
    options.push({
      label: level > 0 ? `${'　'.repeat(level)}├─ ${item.name}` : item.name,
      value: item.id
    });
    if (item.children && item.children.length > 0) {
      options.push(...flattenCategoryTree(item.children, level + 1));
    }
  }
  return options;
}

// ============ 搜索与筛选 ============
let searchTimer: ReturnType<typeof setTimeout> | null = null;

function handleSearch() {
  if (searchTimer) {
    clearTimeout(searchTimer);
  }
  searchTimer = setTimeout(() => {
    pagination.page = 1;
    fetchData();
  }, 300);
}

function handleReset() {
  searchParams.name = '';
  searchParams.categoryId = null;
  pagination.page = 1;
  fetchData();
}

function handleRefresh() {
  fetchData();
  fetchCategoryTree();
}

// ============ 产品操作 ============
function handleAdd() {
  modalOperateType.value = 'add';
  editingData.value = null;
  modalVisible.value = true;
}

function handleEdit(row: ProductItem) {
  modalOperateType.value = 'edit';
  editingData.value = { ...row };
  modalVisible.value = true;
}

async function handleDelete(id: string) {
  try {
    await fetchDeleteProductItem(id);
    message.success($t('common.deleteSuccess'));
    fetchData();
  } catch {
    message.error($t('common.deleteError'));
  }
}

async function handleStatusChange(row: ProductItem) {
  try {
    const newStatus = row.status === 1 ? 0 : 1;
    await fetchUpdateProductItemStatus({ id: row.id, status: newStatus });
    message.success($t('common.operationSuccess'));
    fetchData();
  } catch {
    message.error($t('common.operationError'));
  }
}

function handleModalSubmitted() {
  modalVisible.value = false;
  fetchData();
}

// ============ 工具函数 ============
function formatDate(date: string | undefined): string {
  if (!date) return '-';
  return date.replace('T', ' ').substring(0, 19);
}
</script>

<template>
  <div class="product-item-container">
    <!-- 搜索和操作栏 -->
    <n-card class="search-card">
      <n-space vertical :size="16">
        <n-space align="center" justify="space-between">
          <n-space align="center">
            <n-input-group>
              <n-input
                v-model:value="searchParams.name"
                :placeholder="$t('page.product.itemNamePlaceholder')"
                clearable
                style="width: 240px"
                @keyup.enter="handleSearch"
              >
                <template #prefix>
                  <n-icon aria-hidden="true"><search-icon /></n-icon>
                </template>
              </n-input>
              <n-button type="primary" @click="handleSearch">
                {{ $t('common.search') }}
              </n-button>
            </n-input-group>

            <n-select
              v-model:value="searchParams.categoryId"
              :options="categoryOptions"
              :placeholder="$t('page.product.categoryPlaceholder')"
              clearable
              style="width: 180px"
              :loading="categoryLoading"
            />

            <n-button @click="handleRefresh">
              <template #icon>
                <n-icon aria-hidden="true"><refresh-icon /></n-icon>
              </template>
            </n-button>
          </n-space>

          <n-button type="primary" @click="handleAdd">
            <template #icon>
              <n-icon aria-hidden="true"><add-icon /></n-icon>
            </template>
            {{ $t('common.add') }}
          </n-button>
        </n-space>

        <n-space justify="end">
          <n-button text type="primary" @click="handleReset">
            {{ $t('common.reset') }}
          </n-button>
        </n-space>
      </n-space>
    </n-card>

    <!-- 数据表格 -->
    <n-card class="table-card">
      <n-data-table
        :columns="columns"
        :data="tableData"
        :loading="loading"
        :pagination="pagination"
        :row-key="(row: ProductItem) => row.id"
        :scroll-x="1200"
        :row-class-name="() => 'cursor-pointer'"
        striped
      />

      <!-- 统计信息 -->
      <div class="stats-info">
        <n-text depth="3">
          {{ $t('common.total') }}: {{ totalCount }} {{ $t('common.items') }}
        </n-text>
      </div>
    </n-card>

    <!-- 产品项新建/编辑弹窗 -->
    <product-item-modal
      v-model:visible="modalVisible"
      :operate-type="modalOperateType"
      :row-data="editingData"
      @submitted="handleModalSubmitted"
    />
  </div>
</template>

<style scoped>
.product-item-container {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.search-card {
  border-radius: 8px;
}

.table-card {
  border-radius: 8px;
}

.price-text {
  color: #f0a020;
  font-weight: 600;
}

.stats-info {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
  text-align: right;
}

:deep(.cursor-pointer) {
  cursor: pointer;
}

:deep(.n-data-table-th) {
  background: var(--hover-bg-color);
  font-weight: 600;
}

:deep(.n-data-table-tr:hover) {
  background: var(--hover-bg-color);
}

:deep(.n-data-table-tr--striped) {
  background: var(--hover-bg-color);
}
</style>
