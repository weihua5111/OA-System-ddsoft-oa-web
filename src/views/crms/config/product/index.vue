<script setup lang="ts">
/**
 * 产品主数据（BP-13）
 *
 * 20261123-chenweihua：这一页补的是 P1 缺口 ——
 * 后端 `/crm/product/**` 六个端点（page / list / category/tree / create / update / remove）
 * 早就齐了，前端 `fetchCrmProductPage` 等 API 也写好了，但全仓零引用，
 * 结果「按分类汇总」报表只能在种子的 3 个产品上算，用户既看不到目录也改不了。
 *
 * <p><b>版面</p></b>：左侧分类树（点一级看它下面全部产品）+ 右侧列表。
 * 分类树一次取整棵（后端 `category/tree` 就是整棵返回，条数有限），
 * 点一级时把 id 发给后端，后端自己展开成「自己 + 所有下级」，前端不重复算。
 *
 * <p><b>为什么不按登录人收敛</b>：产品是主数据，商机与订单都要从同一份目录里选。
 * 按录入人收敛会让每个人各建一份重复目录，这块口径与
 * `ProductApplicationService` 的类注释一致。
 *
 * <p><b>编号唯一性</b>：后端只校验产品名称非空，编号唯一由库侧 `uk_crm_product_no` 兜底，
 * 所以前端把「保存失败」的错误原文透出来（重复编号会以数据库唯一约束的形式返回），
 * 不再自己编一个「编号已存在」的前置校验 —— 前端拦一遍、后端拦一遍，两边的规则迟早会分叉。
 */
import { computed, h, onMounted, ref } from 'vue';
import { NButton, NEmpty, NInput, NSelect, NSpin, NTag, useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns, TreeOption } from 'naive-ui';
import {
  createCrmProduct,
  fetchCrmProductCategoryTree,
  fetchCrmProductPage,
  removeCrmProduct,
  updateCrmProduct
} from '@/service/api/crms';
import { useAuth } from '@/hooks/business/auth';
import type { CrmProduct, CrmProductCategoryTreeVO, CrmProductCmd } from '@/types/api/crms';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import CrmProductFormModal from '@/views/crms/config/product/components/CrmProductFormModal.vue';
import { formatCrmAmount, formatCrmText } from '@/views/crms/utils/format';
import { CRM_PRODUCT_PERMS } from '@/views/crms/config/product/perms';

defineOptions({ name: 'CrmConfigProduct' });

const message = useMessage();
const dialog = useDialog();
const { hasAuth } = useAuth();

/** 状态选项：与后端 `active` / `inactive` 对齐 */
const STATUS_OPTIONS = [
  { label: '全部状态', value: '' },
  { label: '启用', value: 'active' },
  { label: '停用', value: 'inactive' }
];

/** 列表数据 */
const rows = ref<CrmProduct[]>([]);
/** 总条数 */
const total = ref(0);
/** 加载中 */
const loading = ref(false);
/** 当前页 */
const page = ref(1);
/** 每页条数 */
const pageSize = ref(10);
/** 筛选条件 */
const keyword = ref('');
const status = ref('');
/** 当前选中的分类 id（空串 = 全部） */
const categoryId = ref<string>('');
/** 分类树 */
const categoryTree = ref<CrmProductCategoryTreeVO[]>([]);
const categoryLoading = ref(false);

const formShow = ref(false);
const editing = ref<CrmProduct | null>(null);
const submitting = ref(false);

const canEdit = computed(() => hasAuth(CRM_PRODUCT_PERMS.edit.code));

/** 分类树 → NTree 需要的格式（key 用 id，label 用分类名） */
function toTreeOptions(nodes: CrmProductCategoryTreeVO[]): TreeOption[] {
  return nodes.map(node => ({
    key: node.id,
    label: node.categoryName,
    children: node.children?.length ? toTreeOptions(node.children) : undefined
  }));
}

const treeData = computed<TreeOption[]>(() => toTreeOptions(categoryTree.value));

/**
 * 展开的层级：默认把一级分类展开（分类只有三级、一级 8 个以内，展开到二级比让用户自己点更省事）。
 *
 * <p>20261123-chenweihua：用受控 `expanded-keys` 而不是 `default-expanded-keys` ——
 * 分类树是异步取的，`default-*` 只在首次渲染生效，数据后到时不会自动展开；
 * 受控写法既能初始展开，也能让用户自己收起。
 */
const expandedKeys = ref<Array<string | number>>([]);

/** 加载分类树 */
async function loadCategories() {
  categoryLoading.value = true;
  try {
    const data = await fetchCrmProductCategoryTree();
    categoryTree.value = data ?? [];
    expandedKeys.value = categoryTree.value.map(node => node.id);
  } catch {
    // 20261123-chenweihua：请求层已把失败冒到全局提示，这里不重复弹一次。
  } finally {
    categoryLoading.value = false;
  }
}

/** 加载列表 */
async function loadRows() {
  loading.value = true;
  try {
    const data = await fetchCrmProductPage({
      categoryId: categoryId.value || null,
      keyword: keyword.value.trim() || null,
      pageNum: page.value,
      pageSize: pageSize.value,
      status: status.value || null
    });
    rows.value = data?.rows ?? [];
    total.value = Number(data?.total ?? 0);
  } catch {
    // 同上：失败保持原数据，不塞空数组（塞空数组会让用户以为是「真的没有产品」）
  } finally {
    loading.value = false;
  }
}

/** 查询：条件变了页码必须回到第 1 页 */
function handleSearch() {
  page.value = 1;
  loadRows();
}

/** 重置筛选 */
function handleReset() {
  keyword.value = '';
  status.value = '';
  categoryId.value = '';
  handleSearch();
}

/** 点分类节点（再点一次取消选中 = 回到全部） */
function handleCategorySelect(keys: Array<string | number>) {
  const picked = keys[0] === undefined ? '' : String(keys[0]);
  categoryId.value = picked;
  handleSearch();
}

function handlePageChange(value: number) {
  page.value = value;
  loadRows();
}

function handlePageSizeChange(value: number) {
  pageSize.value = value;
  page.value = 1;
  loadRows();
}

function handleCreate() {
  editing.value = null;
  formShow.value = true;
}

function handleEdit(row: CrmProduct) {
  editing.value = row;
  formShow.value = true;
}

/** 保存：新建与修改走同一条出口；编号重复由库唯一约束拦，错误原文由请求层提示 */
async function handleSubmit(cmd: CrmProductCmd) {
  submitting.value = true;
  try {
    const editingId = editing.value?.id;
    if (editingId) {
      await updateCrmProduct({ ...cmd, id: editingId });
    } else {
      await createCrmProduct(cmd);
    }
    message.success(editingId ? '产品已更新' : '产品已新增');
    formShow.value = false;
    await loadRows();
  } catch {
    // 请求层已提示失败原因（含库侧唯一约束返回的编号冲突），这里保持弹窗打开让用户改
  } finally {
    submitting.value = false;
  }
}

/** 删除（逻辑删除） */
function handleRemove(row: CrmProduct) {
  dialog.warning({
    title: '删除产品',
    content: `确认删除「${row.productName}」？删除后商机与订单将无法再选到该产品。`,
    positiveText: '删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await removeCrmProduct(row.id);
        message.success('已删除');
        // 当前页删光了要回退一页，否则停在一张空白页上
        if (rows.value.length === 1 && page.value > 1) page.value -= 1;
        await loadRows();
      } catch {
        // 请求层已提示
      }
    }
  });
}

const columns = computed<DataTableColumns<CrmProduct>>(() => [
  {
    key: 'productNo',
    title: '产品编号',
    width: 140,
    render: row => formatCrmText(row.productNo)
  },
  {
    key: 'productName',
    title: '产品名称',
    minWidth: 180,
    ellipsis: { tooltip: true }
  },
  {
    key: 'categoryName',
    title: '所属分类',
    width: 140,
    render: row => formatCrmText(row.categoryName)
  },
  {
    key: 'spec',
    title: '规格',
    width: 120,
    render: row => formatCrmText(row.spec)
  },
  {
    key: 'unit',
    title: '单位',
    width: 80,
    render: row => formatCrmText(row.unit)
  },
  {
    key: 'standardPrice',
    title: '标准单价',
    width: 120,
    align: 'right',
    render: row => formatCrmAmount(row.standardPrice)
  },
  {
    key: 'costPrice',
    title: '成本单价',
    width: 120,
    align: 'right',
    render: row => formatCrmAmount(row.costPrice)
  },
  {
    key: 'status',
    title: '状态',
    width: 90,
    render: row =>
      h(
        NTag,
        { size: 'small', type: row.status === 'inactive' ? 'default' : 'success', bordered: false },
        { default: () => (row.status === 'inactive' ? '停用' : '启用') }
      )
  },
  {
    key: 'actions',
    title: '操作',
    width: 140,
    fixed: 'right',
    render: row => {
      // 后端只有 crm:product:edit 一个写权限，没权限时整列按只读处理
      if (!canEdit.value) return h('span', { class: 'crm-product__muted' }, '—');
      return h('div', { class: 'crm-product__ops' }, [
        h(
          NButton,
          { size: 'tiny', text: true, type: 'primary', onClick: () => handleEdit(row) },
          { default: () => '编辑' }
        ),
        h(
          NButton,
          { size: 'tiny', text: true, type: 'error', onClick: () => handleRemove(row) },
          { default: () => '删除' }
        )
      ]);
    }
  }
]);

onMounted(() => {
  loadCategories();
  loadRows();
});
</script>

<template>
  <CrmPageShell
    title="产品主数据"
    description="商机与订单的产品目录来源：这一份目录被全公司共用，新增/停用都会直接影响下单可选范围。"
  >
    <template #extra>
      <NButton v-if="canEdit" type="primary" @click="handleCreate">新增产品</NButton>
    </template>

    <div class="crm-product">
      <!-- 左侧分类树：主数据是共享目录，按分类定位比在列表里翻页快 -->
      <aside class="crm-product__aside">
        <div class="crm-product__aside-title">产品分类</div>
        <NButton
          class="crm-product__all"
          :type="categoryId ? 'default' : 'primary'"
          size="small"
          block
          @click="handleCategorySelect([])"
        >
          全部分类
        </NButton>
        <NSpin :show="categoryLoading">
          <NTree
            block-line
            selectable
            :data="treeData"
            :selected-keys="categoryId ? [categoryId] : []"
            :expanded-keys="expandedKeys"
            @update:selected-keys="handleCategorySelect"
            @update:expanded-keys="keys => (expandedKeys = keys)"
          />
          <NEmpty v-if="!categoryLoading && !treeData.length" size="small" description="暂无分类" />
        </NSpin>
      </aside>

      <!-- 右侧列表 -->
      <section class="crm-product__main">
        <div class="crm-product__filters">
          <NInput
            v-model:value="keyword"
            class="crm-product__keyword"
            clearable
            placeholder="产品名称 / 编号"
            @keyup.enter="handleSearch"
          />
          <NSelect v-model:value="status" class="crm-product__status" :options="STATUS_OPTIONS" />
          <NButton type="primary" @click="handleSearch">查询</NButton>
          <NButton @click="handleReset">重置</NButton>
        </div>

        <NDataTable
          remote
          :columns="columns"
          :data="rows"
          :loading="loading"
          :pagination="false"
          :row-key="(row: CrmProduct) => row.id"
          :scroll-x="1100"
          size="small"
          class="crm-product__table"
        />

        <CrmListFooter
          :page="page"
          :page-size="pageSize"
          :item-count="total"
          :show-select="false"
          @update:page="handlePageChange"
          @update:page-size="handlePageSizeChange"
        />
      </section>
    </div>

    <CrmProductFormModal
      :show="formShow"
      :product="editing"
      :submitting="submitting"
      :category-tree="categoryTree"
      @update:show="value => (formShow = value)"
      @submit="handleSubmit"
    />
  </CrmPageShell>
</template>

<style scoped lang="scss">
.crm-product {
  display: flex;
  gap: 16px;
  align-items: stretch;
  min-height: 480px;
}

.crm-product__aside {
  flex: 0 0 220px;
  padding-right: 16px;
  /* 发丝线分隔「分类树」与「列表」，比给树加一层卡片更轻 */
  border-right: 1px solid var(--line-color);
}

.crm-product__aside-title {
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-2);
}

.crm-product__all {
  margin-bottom: 8px;
}

.crm-product__main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  gap: 12px;
}

.crm-product__filters {
  display: flex;
  gap: 12px;
  align-items: center;
}

.crm-product__keyword {
  width: 240px;
}

.crm-product__status {
  width: 130px;
}

.crm-product__table {
  flex: 1;
  min-height: 0;
}

.crm-product__ops {
  display: flex;
  gap: 12px;
  align-items: center;
}

.crm-product__muted {
  color: var(--text-3);
}
</style>
