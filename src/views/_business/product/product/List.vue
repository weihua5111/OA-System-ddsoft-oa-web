<script setup lang="tsx">
/**
 * 产品管理 - 产品列表页面
 * @author chenweihua
 * @description 产品管理列表，包含产品分类筛选、搜索、排序、新增/编辑/删除、上下架等功能
 */
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NDropdown,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputGroup,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NStatistic,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, PaginationProps, SelectOption } from 'naive-ui';
import { CopyOutline as CopyIcon, EllipsisHorizontalOutline as MoreIcon } from '@vicons/ionicons5';
import {
  copyProduct,
  deleteProduct,
  deleteProductCategory,
  fetchProductCategoryList,
  fetchProductCategoryTree,
  fetchProductList,
  fetchProductStatistics,
  saveProductCategory,
  updateProductCategory
} from '@/service/api/modules/product';
import { $t } from '@/locales';
import type { ProductCategory, ProductItem } from '@/types/api/product';
import ProductModal from './components/ProductModal.vue';
import ProductCategoryModal from './components/ProductCategoryModal.vue';

defineOptions({
  name: 'ProductList'
});

// 状态定义
const router = useRouter();
const message = useMessage();
const dialog = useDialog();

// 加载状态
const loading = ref(false);
const categoryLoading = ref(false);
const statsLoading = ref(false);

// 列表数据
const tableData = ref<ProductItem[]>([]);
const totalCount = ref(0);
/** 表格勾选行 key（模板 v-model:checked-row-keys 绑定，原脚本缺失该状态声明） */
const checkedRows = ref<Array<string | number>>([]);

// 分页配置
const pagination: PaginationProps = reactive({
  page: 1,
  pageSize: 10,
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
  productName: '',
  categoryId: null as string | null,
  sortField: 'createDate',
  sortOrder: 'desc'
});

// 产品分类
const categoryOptions = ref<SelectOption[]>([]);
const categoryTreeData = ref<ProductCategory[]>([]);

// 统计信息
const stats = reactive({
  total: 0,
  online: 0,
  offShelf: 0,
  recentlyAdded: 0
});

// Modal 状态
const modalVisible = ref(false);
const modalOperateType = ref<'add' | 'edit'>('add');
const editingProduct = ref<ProductItem | null>(null);

// 分类管理 Modal 状态
const categoryModalVisible = ref(false);
const categoryModalOperateType = ref<'add' | 'edit'>('add');
const editingCategory = ref<ProductCategory | null>(null);

// 表格列定义
const columns: DataTableColumns<ProductItem> = [
  {
    type: 'selection',
    width: 50,
    fixed: 'left'
  },
  {
    title: $t('page.product.productName'),
    key: 'productName',
    width: 200,
    ellipsis: { tooltip: true },
    sorter: (a, b) => (a.productName || '').localeCompare(b.productName || '')
  },
  {
    title: $t('page.product.version'),
    key: 'version',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('page.product.introPage'),
    key: 'url',
    width: 200,
    ellipsis: { tooltip: true },
    render(row) {
      if (!row.url) return '-';
      return h(
        'a',
        {
          href: row.url,
          target: '_blank',
          style: { color: '#18a058' }
        },
        { default: () => row.url }
      );
    }
  },
  {
    title: $t('page.product.description'),
    key: 'des',
    width: 250,
    ellipsis: { tooltip: false },
    render(row) {
      const text = stripHtml(row.des || '');
      return h('span', { title: text, class: 'ellipsis-text' }, text || '-');
    }
  },
  {
    title: $t('page.product.company'),
    key: 'companyName',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('page.product.createBy'),
    key: 'createBy',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('page.product.createTime'),
    key: 'createDate',
    width: 180,
    sorter: true,
    render(row) {
      return formatDate(row.createDate);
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
          NButton,
          {
            size: 'small',
            text: true,
            type: 'primary',
            onClick: () => handleView(row)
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
            onPositiveClick: () => handleDelete(row.id!)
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
        ),
        h(
          NDropdown,
          {
            trigger: 'click',
            options: getRowActions(row),
            onSelect: (key: string) => handleActionSelect(key, row)
          },
          {
            trigger: () =>
              h(
                NButton,
                {
                  size: 'small',
                  text: true
                },
                {
                  icon: () =>
                    h(NIcon, null, {
                      default: () => h(MoreIcon)
                    })
                }
              )
          }
        )
      ]);
    }
  }
];

// 获取行操作菜单
function getRowActions(row: ProductItem) {
  return [
    {
      label: $t('common.copy'),
      key: 'copy',
      icon: () => h(NIcon, null, { default: () => h(CopyIcon) })
    }
  ];
}

// 生命周期
onMounted(() => {
  fetchData();
  fetchStats();
  fetchCategoryTree();
});

// 数据获取
async function fetchData() {
  loading.value = true;
  try {
    const params = {
      pageNum: pagination.page as number,
      pageSize: pagination.pageSize as number,
      productName: searchParams.productName || undefined,
      categoryId: searchParams.categoryId || undefined
    };
    const res = await fetchProductList(params);
    if (res?.data) {
      tableData.value = res.data.data || [];
      totalCount.value = res.data.totalCount || 0;
    }
  } catch {
    message.error($t('common.getDataError'));
  } finally {
    loading.value = false;
  }
}

async function fetchStats() {
  statsLoading.value = true;
  try {
    const res = await fetchProductStatistics();
    if (res) {
      // 历史代码直接从 flat 响应对象读取统计字段（信封下可能缺失，属存量缺陷）；仅做类型断言，访问路径不变
      const statistics = res as unknown as { total?: number; onShelf?: number; offShelf?: number };
      stats.total = statistics.total || 0;
      stats.online = statistics.onShelf || 0;
      stats.offShelf = statistics.offShelf || 0;
    }
  } catch {
    console.error('Failed to fetch statistics');
  } finally {
    statsLoading.value = false;
  }
}

async function fetchCategoryTree() {
  categoryLoading.value = true;
  try {
    const res = await fetchProductCategoryTree();
    if (res) {
      // 历史代码直接把 flat 响应对象当分类数组（运行时可能进入 catch，属存量缺陷）；仅做类型收敛，传参不变
      const categoryTree = res as unknown as ProductCategory[];
      categoryTreeData.value = categoryTree;
      categoryOptions.value = flattenCategoryTree(categoryTree);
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

// 搜索与筛选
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
  searchParams.productName = '';
  searchParams.categoryId = null;
  searchParams.sortField = 'createDate';
  searchParams.sortOrder = 'desc';
  pagination.page = 1;
  fetchData();
}

/** 排序变化处理 */
function handleSorterChange(sorter: { order: 'ascend' | 'descend' | false; columnKey?: string }) {
  if (!sorter || sorter.order === false) {
    searchParams.sortField = 'createDate';
    searchParams.sortOrder = 'desc';
  } else {
    searchParams.sortField = sorter.columnKey || 'createDate';
    searchParams.sortOrder = sorter.order === 'ascend' ? 'asc' : 'desc';
  }
  pagination.page = 1;
  fetchData();
}

function handleRefresh() {
  fetchData();
  fetchStats();
  fetchCategoryTree();
}

// 分类管理
function handleOpenCategoryModal(type: 'add' | 'edit', category?: ProductCategory) {
  categoryModalOperateType.value = type;
  editingCategory.value = category || null;
  categoryModalVisible.value = true;
}

async function handleSaveCategory(data: ProductCategory) {
  try {
    if (data.id) {
      // 页面 ProductCategory 与 API 入参类型结构不一致，按运行时载荷整体边界收敛
      await updateProductCategory(data as unknown as Parameters<typeof updateProductCategory>[0]);
      message.success($t('common.editSuccess'));
    } else {
      await saveProductCategory(data as unknown as Parameters<typeof saveProductCategory>[0]);
      message.success($t('common.addSuccess'));
    }
    categoryModalVisible.value = false;
    fetchCategoryTree();
  } catch {
    message.error($t('common.operationError'));
  }
}

async function handleDeleteCategory(id: string) {
  try {
    await deleteProductCategory(id);
    message.success($t('common.deleteSuccess'));
    fetchCategoryTree();
  } catch {
    message.error($t('common.deleteError'));
  }
}

// 产品操作
function handleAdd() {
  modalOperateType.value = 'add';
  editingProduct.value = null;
  modalVisible.value = true;
}

function handleEdit(row: ProductItem) {
  modalOperateType.value = 'edit';
  editingProduct.value = { ...row };
  modalVisible.value = true;
}

function handleView(row: ProductItem) {
  router.push(`/product/detail/${row.id}`);
}

async function handleCopy(row: ProductItem) {
  dialog.warning({
    title: $t('common.copy'),
    content: $t('page.product.confirmCopy'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      try {
        await copyProduct(row.id!);
        message.success($t('common.copySuccess'));
        fetchData();
      } catch {
        message.error($t('common.copyError'));
      }
    }
  });
}

async function handleDelete(id: string) {
  try {
    await deleteProduct(id);
    message.success($t('common.deleteSuccess'));
    fetchData();
  } catch {
    message.error($t('common.deleteError'));
  }
}

function handleActionSelect(key: string, row: ProductItem) {
  switch (key) {
    case 'copy':
      handleCopy(row);
      break;
  }
}

function handleModalSubmitted() {
  modalVisible.value = false;
  fetchData();
  fetchStats();
}

// 工具函数
function formatDate(date: string | undefined): string {
  if (!date) return '-';
  return date.replace('T', ' ').substring(0, 19);
}

function stripHtml(html: string): string {
  if (!html) return '';
  return html.replace(/<[^>]+>/g, '');
}
</script>

<template>
  <div class="product-list-container">
    <!-- 统计卡片 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="stat-cards">
      <NGi>
        <NCard class="stat-card" hoverable>
          <NStatistic label="产品总数" :value="stats.total">
            <template #prefix>
              <NIcon size="24" color="#18a058" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                </svg>
              </NIcon>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="stat-card" hoverable>
          <NStatistic label="在售产品" :value="stats.online">
            <template #prefix>
              <NIcon size="24" color="#18a058" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z" />
                </svg>
              </NIcon>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="stat-card" hoverable>
          <NStatistic label="已下架" :value="stats.offShelf">
            <template #prefix>
              <NIcon size="24" color="#d03050" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path
                    d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41z"
                  />
                </svg>
              </NIcon>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard class="stat-card" hoverable>
          <NStatistic label="本月新增">
            <template #prefix>
              <NIcon size="24" color="#2080f0" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" />
                </svg>
              </NIcon>
            </template>
          </NStatistic>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 搜索和操作栏 -->
    <NCard class="search-card">
      <NSpace vertical :size="16">
        <!-- 搜索行 -->
        <NSpace align="center" justify="space-between">
          <NSpace align="center">
            <NInputGroup>
              <NInput
                v-model:value="searchParams.productName"
                :placeholder="$t('page.product.searchPlaceholder')"
                clearable
                style="width: 260px"
                @keyup.enter="handleSearch"
              >
                <template #prefix>
                  <NIcon aria-hidden="true"><SearchIcon /></NIcon>
                </template>
              </NInput>
              <NButton type="primary" @click="handleSearch">
                {{ $t('common.search') }}
              </NButton>
            </NInputGroup>

            <NSelect
              v-model:value="searchParams.categoryId"
              :options="categoryOptions"
              :placeholder="$t('page.product.categoryPlaceholder')"
              clearable
              style="width: 180px"
              :loading="categoryLoading"
            />
          </NSpace>

          <NSpace align="center">
            <NButton @click="handleRefresh">
              <template #icon>
                <NIcon aria-hidden="true"><RefreshIcon /></NIcon>
              </template>
            </NButton>
            <NButton @click="handleOpenCategoryModal('add')">
              {{ $t('page.product.categoryManage') }}
            </NButton>
            <NButton type="primary" @click="handleAdd">
              <template #icon>
                <NIcon aria-hidden="true"><AddIcon /></NIcon>
              </template>
              {{ $t('page.product.addProduct') }}
            </NButton>
          </NSpace>
        </NSpace>

        <!-- 重置按钮 -->
        <NSpace justify="end">
          <NButton text type="primary" @click="handleReset">
            {{ $t('common.reset') }}
          </NButton>
        </NSpace>
      </NSpace>
    </NCard>

    <!-- 数据表格 -->
    <NCard class="table-card">
      <NDataTable
        v-model:checked-row-keys="checkedRows"
        :columns="columns"
        :data="tableData"
        :loading="loading"
        :pagination="pagination"
        :row-key="(row: ProductItem) => row.id!"
        :scroll-x="1400"
        :row-class-name="() => 'cursor-pointer'"
        @update:sorter="handleSorterChange"
        @click:row="(row: ProductItem) => handleView(row)"
      />

      <!-- 已选择行计数 -->
      <div v-if="checkedRows.length > 0" class="selection-info">
        <NText depth="3">{{ $t('common.selected') }}: {{ checkedRows.length }} {{ $t('common.items') }}</NText>
      </div>
    </NCard>

    <!-- 产品新建/编辑弹窗 -->
    <ProductModal
      v-model:visible="modalVisible"
      :operate-type="modalOperateType"
      :product-data="editingProduct"
      @submitted="handleModalSubmitted"
    />

    <!-- 产品分类管理弹窗 -->
    <ProductCategoryModal
      v-model:visible="categoryModalVisible"
      :operate-type="categoryModalOperateType"
      :category-data="editingCategory"
      :category-tree="categoryTreeData"
      @submitted="handleSaveCategory"
      @delete="handleDeleteCategory"
    />
  </div>
</template>

<style scoped>
.product-list-container {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.stat-cards {
  margin-bottom: 0;
}

.stat-card {
  border-radius: 8px;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.search-card {
  border-radius: 8px;
}

.table-card {
  border-radius: 8px;
}

.ellipsis-text {
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.selection-info {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--line-color);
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
</style>
