<script setup lang="ts">
/**
 * 选择产品
 *
 * 20261029-chenweihua：原型《选择产品》的结构逐项照抄：
 * - 左侧「产品分类」三级分类树；
 * - 右侧顶部「已选择 N 个产品」+ 产品名称/编号 搜索框；
 * - 右侧产品表 5 列：产品名称 / 产品编号 / 标准单价 / 产品规格 / 备注信息（前两列可排序）；
 * - 右侧底部分页器；
 * - 整页底部「确认报价 >」。
 *
 * 20261031-chenweihua（BP-13）：产品目录接上真实后端。
 * <p>此前这一页的产品来源只有两个：商机已有的报价行（进页面时灌进候选集）+ 用户手工新增的行 ——
 * 因为 CRM 没有产品主数据表，左侧分类树也只是个位置。
 * 现在产品主数据表与三级分类树建好了（/crm/product/page、/crm/product/category/tree），
 * 所以：
 * - 左侧分类树是真的树，点哪一级右侧就按它过滤（后端会把该分类展开成「自己 + 所有下级」）；
 * - 右侧产品表是主数据，分页与检索都在服务端做；
 * - 「新增产品」真的落库（POST /crm/product），不再只加一条本地候选行。
 */
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NInput, NInputNumber, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  createCrmProduct,
  crmOpportunityApi,
  fetchCrmProductCategoryTree,
  fetchCrmProductPage
} from '@/service/api/crms';
import { useCrmQuoteStore } from '@/store/modules/crms-quote';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import type { CrmOpportunity, CrmProduct, CrmProductCategoryTreeVO, CrmQuoteLine } from '@/types/api/crms';

defineOptions({ name: 'CrmOpportunityQuoteSelect' });

/**
 * 分类树节点。
 *
 * 20261031-chenweihua：用 `type` 而不是 `interface` ——
 * Naive UI 的 TreeOption 带索引签名，TypeScript 只给类型别名隐式索引签名，
 * interface 没有，用 interface 时赋给 `:data` 会类型不兼容。
 */
type ProductTreeNode = {
  key: string;
  label: string;
  children: ProductTreeNode[];
};

const route = useRoute();
const router = useRouter();
const message = useMessage();
const quoteStore = useCrmQuoteStore();

const opportunity = ref<CrmOpportunity | null>(null);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
/** 关键字：产品名称 / 编号 */
const keyword = ref('');
/** 选中的分类 id（为空表示不限分类） */
const categoryId = ref<string | null>(null);
/** 勾选的产品 id */
const checkedKeys = ref<string[]>([]);
/** 产品目录（当前页） */
const products = ref<CrmProduct[]>([]);
/** 产品总数 */
const total = ref(0);
/** 分类树（后端原样） */
const rawCategoryTree = ref<CrmProductCategoryTreeVO[]>([]);
/** 新增产品弹窗 */
const createShow = ref(false);
const createSubmitting = ref(false);
/** 新增产品表单 */
const createForm = ref({
  productNo: '',
  productName: '',
  categoryId: null as string | null,
  unit: '',
  standardPrice: 0,
  spec: '',
  remark: ''
});

const opportunityId = computed(() => String(route.query.id ?? route.query.oppId ?? ''));

/** 分类树（后端返回的是 id / categoryName / children，要转成树组件认的 key / label） */
const treeData = computed<ProductTreeNode[]>(() => {
  function toNode(node: CrmProductCategoryTreeVO): ProductTreeNode {
    return {
      key: String(node.id),
      label: node.categoryName,
      children: (node.children ?? []).map(toNode)
    };
  }
  return rawCategoryTree.value.map(toNode);
});

/** 分类下拉（新增产品时选分类） */
const categoryOptions = computed(() => {
  const options: { label: string; value: string }[] = [];
  function walk(nodes: CrmProductCategoryTreeVO[], depth: number): void {
    nodes.forEach(node => {
      options.push({ label: `${'　'.repeat(depth)}${node.categoryName}`, value: String(node.id) });
      walk(node.children ?? [], depth + 1);
    });
  }
  walk(rawCategoryTree.value, 0);
  return options;
});

/** 当前选中的分类（用于「全部产品」按钮的选中态） */
const treeSelectedKeys = computed(() => (categoryId.value ? [categoryId.value] : []));

/** 产品表列 */
const columns: DataTableColumns<CrmProduct> = [
  { type: 'selection', width: 40 },
  { title: '产品名称', key: 'productName', width: 160 },
  { title: '产品编号', key: 'productNo', width: 140, render: row => row.productNo || '—' },
  {
    title: '标准单价',
    key: 'standardPrice',
    width: 140,
    align: 'right',
    render: row => `¥ ${Number(row.standardPrice ?? 0).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`
  },
  { title: '产品规格', key: 'spec', width: 140, render: row => row.spec || '—' },
  { title: '备注信息', key: 'remark', width: 160, render: row => row.remark || '—' }
];

/** 产品主数据 → 报价行（页面编辑态） */
function toQuoteLine(product: CrmProduct): CrmQuoteLine {
  const price = Number(product.standardPrice ?? 0);
  return {
    productNo: product.productNo ?? '',
    productName: product.productName ?? '',
    standardPrice: price,
    price,
    quantity: 1,
    discount: 0,
    spec: product.spec ?? '',
    gift: '',
    remark: product.remark ?? ''
  };
}

/** 取产品目录 */
async function loadProducts(): Promise<void> {
  loading.value = true;
  try {
    const res = await fetchCrmProductPage({
      pageNum: page.value,
      pageSize: pageSize.value,
      keyword: keyword.value.trim() || undefined,
      categoryId: categoryId.value
    });
    products.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261031-chenweihua：请求层已冒泡，页面保持原数据不塞假数据。
  } finally {
    loading.value = false;
  }
}

/** 取分类树 */
async function loadCategories(): Promise<void> {
  try {
    rawCategoryTree.value = await fetchCrmProductCategoryTree();
  } catch {
    // 20261031-chenweihua：失败已冒泡，分类树暂时为空（产品仍可按关键字检索）。
  }
}

/** 点分类：右侧按该分类过滤（后端把分类展开成「自己 + 所有下级」） */
function handleCategorySelect(keys: Array<string | number>): void {
  const next = keys[0];
  categoryId.value = next === undefined || next === null ? null : String(next);
  page.value = 1;
  loadProducts().catch(() => undefined);
}

/** 搜索 */
function handleSearch(): void {
  page.value = 1;
  loadProducts().catch(() => undefined);
}

/** 确认报价：把勾选的候选带回报价表 */
function handleConfirm(): void {
  if (!checkedKeys.value.length) {
    message.warning('请先选择产品');
    return;
  }
  const picked = products.value.filter(item => checkedKeys.value.includes(String(item.id))).map(toQuoteLine);
  if (!picked.length) {
    message.warning('勾选的产品不在当前页，请重新选择');
    return;
  }
  quoteStore.append(picked);
  message.success(`已选择 ${picked.length} 个产品`);
  router.push({ path: '/crms/opportunity/quote/confirm', query: { id: opportunityId.value } });
}

/** 新增产品 */
function openCreate(): void {
  createForm.value = {
    productNo: '',
    productName: '',
    categoryId: categoryId.value,
    unit: '',
    standardPrice: 0,
    spec: '',
    remark: ''
  };
  createShow.value = true;
}

async function handleCreate(): Promise<void> {
  if (!createForm.value.productName.trim()) {
    message.warning('请填写产品名称');
    return;
  }
  createSubmitting.value = true;
  try {
    await createCrmProduct({
      productNo: createForm.value.productNo.trim() || null,
      productName: createForm.value.productName.trim(),
      categoryId: createForm.value.categoryId,
      unit: createForm.value.unit.trim() || null,
      standardPrice: createForm.value.standardPrice,
      spec: createForm.value.spec.trim() || null,
      remark: createForm.value.remark.trim() || null
    });
    createShow.value = false;
    message.success('产品已新增');
    await loadProducts();
  } catch {
    // 20261031-chenweihua：请求层已冒泡，弹窗保持打开让用户改。
  } finally {
    createSubmitting.value = false;
  }
}

async function loadDetail(): Promise<void> {
  if (!opportunityId.value) {
    message.warning('缺少商机参数，无法加载产品');
    return;
  }
  try {
    opportunity.value = await crmOpportunityApi.detail(opportunityId.value);
  } catch {
    // 20261029-chenweihua：请求层已冒泡，页面保持空态不塞假数据。
  }
}

onMounted(() => {
  loadDetail().catch(() => undefined);
  loadCategories().catch(() => undefined);
  loadProducts().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell title="选择产品" :description="opportunity?.oppName">
    <template #extra>
      <NSpace :size="12" align="center">
        <NText depth="2">
          已选择
          <NText type="primary">{{ checkedKeys.length }}</NText>
          个产品
        </NText>
        <NButton size="small" @click="openCreate">新增产品</NButton>
      </NSpace>
    </template>

    <NSpin :show="loading">
      <div class="crm-quote-select">
        <aside class="crm-quote-select__tree">
          <div class="crm-quote-select__tree-title">产品分类</div>
          <NTree
            :data="treeData"
            :selected-keys="treeSelectedKeys"
            :default-expanded-keys="treeSelectedKeys"
            block-line
            show-line
            class="crm-quote-select__tree-body"
            @update:selected-keys="handleCategorySelect"
          />
          <NButton size="tiny" quaternary class="crm-quote-select__tree-all" @click="handleCategorySelect([])">
            全部产品
          </NButton>
        </aside>

        <section class="crm-quote-select__main">
          <div class="crm-quote-select__toolbar">
            <NInput
              :value="keyword"
              clearable
              placeholder="产品名称/编号"
              class="crm-quote-select__search"
              @update:value="v => (keyword = v)"
              @keyup:enter="handleSearch"
            />
            <NButton size="small" @click="handleSearch">查询</NButton>
          </div>

          <NDataTable
            size="small"
            :bordered="false"
            :columns="columns"
            :data="products"
            :pagination="false"
            :loading="loading"
            :row-key="(row: CrmProduct) => String(row.id)"
            :checked-row-keys="checkedKeys"
            @update:checked-row-keys="v => (checkedKeys = v.map(key => String(key)))"
          />

          <CrmListFooter
            :page="page"
            :page-size="pageSize"
            :item-count="total"
            :show-select="false"
            @update:page="v => ((page = v), loadProducts())"
            @update:page-size="v => ((pageSize = v), (page = 1), loadProducts())"
          />
        </section>
      </div>

      <div class="crm-quote-select__footer">
        <NButton type="primary" @click="handleConfirm">
          确认报价
          <template #icon>
            <span>›</span>
          </template>
        </NButton>
      </div>
    </NSpin>

    <NModal
      :show="createShow"
      preset="card"
      :style="{ width: '1080px', maxHeight: '85vh' }"
      title="新增产品"
      class="crm-quote-select__create"
      :bordered="false"
      :segmented="{ content: true }"
      @update:show="v => (createShow = v)"
    >
      <NForm class="crm-form-grid" label-placement="left" :label-width="90">
        <NFormItem label="产品名称" required>
          <NInput
            :value="createForm.productName"
            placeholder="请输入产品名称"
            @update:value="v => (createForm.productName = v)"
          />
        </NFormItem>
        <NFormItem label="产品编号">
          <NInput
            :value="createForm.productNo"
            placeholder="请输入产品编号"
            @update:value="v => (createForm.productNo = v)"
          />
        </NFormItem>
        <NFormItem label="所属分类">
          <NSelect
            :value="createForm.categoryId"
            :options="categoryOptions"
            clearable
            placeholder="请选择产品分类"
            @update:value="v => (createForm.categoryId = v)"
          />
        </NFormItem>
        <NFormItem label="标准单价">
          <NInputNumber
            :value="createForm.standardPrice"
            :min="0"
            :precision="2"
            :show-button="false"
            class="crm-quote-select__field"
            @update:value="v => (createForm.standardPrice = v ?? 0)"
          />
        </NFormItem>
        <NFormItem label="产品规格">
          <NInput :value="createForm.spec" placeholder="请输入产品规格" @update:value="v => (createForm.spec = v)" />
        </NFormItem>
        <NFormItem label="备注信息">
          <NInput
            :value="createForm.remark"
            placeholder="请输入备注信息"
            @update:value="v => (createForm.remark = v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="createShow = false">取消</NButton>
          <NButton type="primary" :loading="createSubmitting" @click="handleCreate">确定</NButton>
        </NSpace>
      </template>
    </NModal>
  </CrmPageShell>
</template>

<style scoped>
.crm-quote-select {
  display: grid;
  grid-template-columns: 240px 1fr;
  gap: 16px;
}

.crm-quote-select__tree-title {
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: 500;
}

.crm-quote-select__tree-body {
  max-height: 420px;
  overflow: auto;
}

.crm-quote-select__tree-all {
  margin-top: 4px;
}

.crm-quote-select__toolbar {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-bottom: 8px;
}

.crm-quote-select__search {
  width: 220px;
}

.crm-quote-select__footer {
  display: flex;
  justify-content: center;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid rgba(128, 128, 128, 0.2);
}

.crm-quote-select__field {
  width: 100%;
}
</style>
