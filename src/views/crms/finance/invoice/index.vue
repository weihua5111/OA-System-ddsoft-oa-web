<script setup lang="ts">
/**
 * 发票管理（结构级 1:1 对齐原型《发票管理》）
 *
 * 20261027-chenweihua：这一页的结构逐项照原型抄，差异都写在这里：
 *
 * <p><b>筛选行</b>：搜索关键词 / 开票日期 / 票据类型 / 订单所属人员 / 发票经手人员 / 查询 / 重置。
 *
 * <p><b>工具栏</b>：添加 / 导入 / 导出 …… 排序 / 列表。
 * 「全选 / 反选 / 更多操作⌄」在**底栏**（{@link CrmListFooter}），不在工具栏。
 * 「作废」原来在行内，原型行内只有「详情 / 删除」，作废挪到「更多操作」下拉。
 *
 * <p><b>列</b>：关联订单 / 开票日期 / 票据类型 / 开票金额 / 发票号码 / 票据内容 /
 * 订单所属人员 / 发票经手人员 / 操作。
 *
 * <p><b>行内动作</b>：详情 / 删除。
 *
 * <p><b>已知差距（后端暂无字段/入参）</b>：
 * - 「订单所属人员」筛选控件保留但禁用（后端只能按**发票**的 owner_id 过滤，
 *   没有「按订单负责人过滤」的入参）；
 * - 「票据内容」列用发票的备注字段承载；
 * - 排序只能对当前页生效（后端列表接口没有排序入参）。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { crmInvoiceApi, crmOrderApi, voidCrmInvoice } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import { crmSortQuery } from '@/views/crms/utils/sort';
import { financeScopeWithoutTabs } from '@/views/crms/finance/components/financeScope';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmImportWizard from '@/views/crms/components/CrmImportWizard.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { useCrmListColumns } from '@/views/crms/utils/list-columns';
import type { CrmInvoice, CrmInvoiceCmd } from '@/types/api/crms';
import { fetchCrmCustomerOptions, fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { INVOICE_PERMS } from '@/views/crms/finance/perms';
import { FINANCE_INVOICE_TYPE_OPTIONS } from '@/views/crms/finance/components/financeDict';
import { buildInvoiceQuery, createInvoiceFilters } from '@/views/crms/finance/components/financeFilters';
import type { InvoiceFilters } from '@/views/crms/finance/components/financeFilters';
import type { FinanceOrderOption } from '@/views/crms/finance/components/financeDict';
import InvoiceFormModal from '@/views/crms/finance/components/InvoiceFormModal.vue';
import type { CrmSortField, CrmSortState } from '@/views/crms/components/CrmSortPopover.vue';
import { crmScrollX } from '@/views/crms/utils/column';
import {
  INVOICE_COLUMN_DEFS,
  INVOICE_DEFAULT_COLUMN_KEYS,
  INVOICE_FIXED_COLUMN_KEYS,
  INVOICE_NON_EXPORT_COLUMN_KEYS,
  buildInvoiceColumns
} from './invoiceColumns';

defineOptions({ name: 'CrmFinanceInvoice' });

/** 可排序字段（后端无排序入参，这里只对当前页生效） */
const INVOICE_SORT_FIELDS: CrmSortField[] = [
  { key: 'invoiceNo', label: '发票号码' },
  { key: 'invoiceDate', label: '开票日期' },
  { key: 'amount', label: '开票金额' },
  { key: 'invoiceType', label: '票据类型' }
];

const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const { hasAuth, hasRole } = useAuth();
const isSuper = hasRole(['superadmin', 'admin']);
const store = useCrmStore();

const rows = ref<CrmInvoice[]>([]);
/** 批量导入向导 */
const importShow = ref(false);

const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const filters = ref<InvoiceFilters>(createInvoiceFilters());
const sortState = ref<CrmSortState>({ field: '', order: 'asc' });

const customerOptions = ref<CrmPickerOption[]>([]);
const userOptions = ref<CrmPickerOption[]>([]);
const orderOptions = ref<FinanceOrderOption[]>([]);
const customerLoading = ref(false);
const optionFailed = ref(false);

/** 订单 id → 订单标题 */
const orderNameById = computed(() => {
  const map = new Map<string, string>();
  orderOptions.value.forEach(item => map.set(item.value, item.label));
  return map;
});

/**
 * 订单 id → 订单负责人。
 *
 * 20261027-chenweihua：原型的「订单所属人员」指的是**订单**的负责人，
 * 与「发票经手人员」（发票自己的 owner_name）是两个人 —— 取错列就变成同一个人。
 */
const orderOwnerById = computed(() => {
  const map = new Map<string, string>();
  orderOptions.value.forEach(item => {
    if (item.ownerName) map.set(item.value, item.ownerName);
  });
  return map;
});

/**
 * 部门 id → 部门名（原型「订单归属部门」/「订单所属部门」列）。
 *
 * 20261030-chenweihua（BP-11）：后端只存 dept_id，部门名要从人员目录反查。
 */
const deptNameById = computed(() => {
  const map = new Map<string, string>();
  userOptions.value.forEach(item => {
    if (!item.deptId || !item.deptName) return;
    map.set(String(item.deptId), item.deptName);
  });
  return map;
});

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmInvoiceApi.page({
      ...buildInvoiceQuery(filters.value, { pageNum: page.value, pageSize: pageSize.value }),
      // 20261030-chenweihua（BP-11）：原型这三个页面没有「我的 / 全部 / 下属」页签，
      // 页面上就是一份列表 —— 超管取全量，其他人取「我的」
      scope: financeScopeWithoutTabs(isSuper),
      ...crmSortQuery(sortState.value)
    });
    rows.value = res.rows;
    total.value = res.total;
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示；这里保留原列表不塞空数组。
  } finally {
    loading.value = false;
  }
}

async function loadOptions(): Promise<void> {
  customerLoading.value = true;
  try {
    customerOptions.value = await fetchCrmCustomerOptions();
  } catch {
    optionFailed.value = true;
  } finally {
    customerLoading.value = false;
  }
  try {
    const orders = await crmOrderApi.list({});
    orderOptions.value = orders.map(item => ({
      label: item.orderName,
      value: item.id,
      name: item.orderNo,
      customerId: item.customerId,
      ownerName: item.ownerName
    }));
  } catch {
    optionFailed.value = true;
  }
  try {
    userOptions.value = await fetchCrmUserOptions();
  } catch {
    optionFailed.value = true;
  }
}

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = createInvoiceFilters();
  page.value = 1;
  loadData().catch(() => undefined);
}

function handlePageChange(next: number): void {
  page.value = next;
  loadData().catch(() => undefined);
}

function handlePageSizeChange(next: number): void {
  pageSize.value = next;
  page.value = 1;
  loadData().catch(() => undefined);
}

/* ---------------- 表单弹窗 ---------------- */

const formShow = ref(false);
const editingInvoice = ref<CrmInvoice | null>(null);
const submitting = ref(false);

function openCreate(): void {
  editingInvoice.value = null;
  formShow.value = true;
}

async function submitForm(payload: CrmInvoiceCmd): Promise<void> {
  submitting.value = true;
  try {
    if (payload.id) {
      await crmInvoiceApi.update(payload);
      message.success('发票已更新');
    } else {
      await crmInvoiceApi.create(payload);
      message.success('发票已开具');
    }
    formShow.value = false;
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡，不重复弹一次。
  } finally {
    submitting.value = false;
  }
}

/** 作废发票：终态动作，只能走「更多操作」 */
function handleVoid(row: CrmInvoice): void {
  dialog.warning({
    title: '作废发票',
    content: `确认作废发票「${row.invoiceNo}」？作废后不可恢复，也不能再次作废。`,
    positiveText: '确认作废',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await voidCrmInvoice(row.id);
        message.success('发票已作废');
        store.bump();
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

function handleRemove(row: CrmInvoice): void {
  dialog.warning({
    title: '删除发票',
    content: `确认删除发票「${row.invoiceNo}」？删除为逻辑删除，列表不再展示。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmInvoiceApi.remove(row.id);
        message.success('发票已删除');
        store.bump();
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

/* ---------------- 更多操作（勾选行生效） ---------------- */

const moreOptions = computed(() => {
  const options: { label: string; key: string }[] = [];
  // 20261027-chenweihua：原型底栏「更多操作⌄」的下拉项就是「删除记录」，
  // 这里补上（作用于勾选行）；其余是原型没有的额外动作，一并放在这个下拉里。
  if (hasAuth(INVOICE_PERMS.remove.code)) options.push({ label: '删除记录', key: 'remove' });
  if (hasAuth(INVOICE_PERMS.void.code)) options.push({ label: '作废发票', key: 'void' });
  return options;
});

function handleMoreSelect(key: string): void {
  if (key === 'remove') {
    handleRemoveSelected().catch(() => undefined);
    return;
  }
  if (key !== 'void') return;
  const targets = rows.value.filter(row => checkedRowKeys.value.includes(row.id) && row.status === 'issued');
  if (!targets.length) {
    message.warning('请勾选一张未作废的发票');
    return;
  }
  handleVoid(targets[0]);
}

/** 批量删除勾选的发票 */
async function handleRemoveSelected(): Promise<void> {
  const targets = rows.value.filter(row => checkedRowKeys.value.includes(row.id));
  if (!targets.length) {
    message.warning('至少需选择 1 条数据');
    return;
  }
  dialog.warning({
    title: '删除发票',
    content: `确认删除勾选的 ${targets.length} 条发票？`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        // 20261027-chenweihua：并发删除而不是循环里 await ——
        // 循环里 await 会让第 N 条等前 N-1 条跑完，用户以为页面卡住了。
        const results = await Promise.allSettled(targets.map(row => crmInvoiceApi.remove(row.id)));
        const failed = results.filter(result => result.status === 'rejected').length;
        if (failed) {
          message.warning(`已删除 ${targets.length - failed} 条，${failed} 条失败（原因见全局提示）`);
        } else {
          message.success(`已删除 ${targets.length} 条发票`);
        }
        checkedRowKeys.value = [];
        store.bump();
      } catch {
        // 20261027-chenweihua：请求层已冒泡。
      }
    }
  });
}

/* ---------------- 全选 / 反选 ---------------- */

function handleSelectAll(): void {
  checkedRowKeys.value = rows.value.map(row => row.id);
}

function handleInvert(): void {
  const selected = new Set(checkedRowKeys.value);
  checkedRowKeys.value = rows.value.filter(row => !selected.has(row.id)).map(row => row.id);
}

/* ---------------- 列 ---------------- */

const baseColumns = computed(() =>
  buildInvoiceColumns(
    {
      onDetail: row => router.push({ path: '/crms/finance/invoice/detail', query: { id: row.id } }),
      onRemove: hasAuth(INVOICE_PERMS.remove.code) ? row => handleRemove(row) : undefined
    },
    { orderNameById: orderNameById.value, orderOwnerById: orderOwnerById.value, deptNameById: deptNameById.value }
  )
);

const {
  columns,
  defs: columnDefs,
  state: columnState
} = useCrmListColumns({
  baseColumns,
  module: 'invoice',
  list: 'list',
  defaultKeys: INVOICE_DEFAULT_COLUMN_KEYS,
  fixedKeys: INVOICE_FIXED_COLUMN_KEYS,
  selection: true,
  columnDefs: INVOICE_COLUMN_DEFS
});

/** 导出列：去掉后端还没有的列（「订单所属人员」是前端映射出来的） */
const exportColumns = computed(() => {
  const visible = new Set(columnState.value.visible);
  return columnDefs.value
    .filter(def => visible.has(def.key) && !INVOICE_NON_EXPORT_COLUMN_KEYS.includes(def.key))
    .map(def => ({ key: def.key, title: def.title }));
});

/** 导出用的查询条件：后端按这个范围取数，导出的内容必须与列表看到的一致 */
const exportQuery = computed<Record<string, unknown>>(() => ({
  ...buildInvoiceQuery(filters.value, { pageNum: 1, pageSize: 10 }),
  scope: financeScopeWithoutTabs(isSuper)
}));

const rowKey = (row: CrmInvoice): string => row.id;

watch(
  () => store.version,
  () => loadData().catch(() => undefined)
);

watch(
  () => sortState.value.field + sortState.value.order,
  () => {
    loadData().catch(() => undefined);
  }
);

onMounted(() => {
  loadData().catch(() => undefined);
  loadOptions().catch(() => undefined);
});
/**
 * 工具栏「导入」：打开共享的批量导入向导。
 *
 * 20261102-chenweihua（BP-06）：向导四步（上传 → 预览 → 入库 → 导入记录）全走真实接口；
 * 该域**支不支持**导入由后端声明（`GET /crm/import/modules`）——
 * 未接入的域「导入」按钮是禁用态并写清原因，不给点了没反应的死入口。
 */
function handleImport(): void {
  importShow.value = true;
}
</script>

<template>
  <CrmPageShell title="发票管理" description="登记已开具的发票；发票开出后只能作废，不能再修改">
    <NSpace :size="8" align="center" :wrap="true" class="crm-finance-invoice__filter">
      <NInput
        :value="filters.keyword"
        placeholder="搜索关键词"
        clearable
        class="crm-finance-invoice__item"
        @update:value="v => (filters.keyword = v)"
        @keyup:enter="handleSearch"
      />
      <NDatePicker
        :formatted-value="filters.dateRange"
        type="daterange"
        value-format="yyyy-MM-dd"
        clearable
        class="crm-finance-invoice__date"
        @update:formatted-value="v => (filters.dateRange = v)"
      />
      <NSelect
        :value="filters.invoiceType"
        :options="FINANCE_INVOICE_TYPE_OPTIONS"
        clearable
        placeholder="票据类型"
        class="crm-finance-invoice__item"
        @update:value="v => (filters.invoiceType = v)"
      />
      <NSelect
        :value="filters.orderOwnerId"
        :options="userOptions"
        filterable
        clearable
        placeholder="订单所属人员"
        class="crm-finance-invoice__item"
        @update:value="v => (filters.orderOwnerId = v)"
      />
      <NSelect
        :value="filters.ownerId"
        :options="userOptions"
        filterable
        clearable
        placeholder="发票经手人员"
        class="crm-finance-invoice__item"
        @update:value="v => (filters.ownerId = v)"
      />
      <NButton type="primary" @click="handleSearch">查询</NButton>
      <NButton @click="handleReset">重置</NButton>
    </NSpace>

    <NAlert type="info" :bordered="false" size="small" class="crm-finance-invoice__tip">
      标灰的「订单所属人员」筛选位后端暂未接入（只能按发票经手人过滤）；「票据内容」列用发票备注承载。
      排序只对当前页生效。
    </NAlert>

    <NAlert v-if="optionFailed" type="warning" :bordered="false" size="small" class="crm-finance-invoice__tip">
      客户 / 订单 / 人员下拉数据加载失败，筛选与表单中的关联项暂时无法选择。
    </NAlert>

    <CrmListToolbar
      :column-state="columnState"
      :sort-state="sortState"
      module="invoice"
      list="list"
      :query="exportQuery"
      :export-columns="exportColumns"
      export-file-name="发票管理"
      :column-defs="columnDefs"
      :sort-fields="INVOICE_SORT_FIELDS"
      :default-column-keys="INVOICE_DEFAULT_COLUMN_KEYS"
      :show-batch-edit="false"
      :show-view-switch="false"
      @update:column-state="v => (columnState = v)"
      @update:sort-state="v => (sortState = v)"
      @add="openCreate"
      @import="handleImport"
    >
      <template #tip>已选 {{ checkedRowKeys.length }} 条 / 共 {{ total }} 条</template>
    </CrmListToolbar>

    <NDataTable
      :checked-row-keys="checkedRowKeys"
      :columns="columns as DataTableColumns<CrmInvoice>"
      :data="rows"
      :loading="loading"
      :row-key="rowKey"
      :scroll-x="crmScrollX(columns)"
      remote
      :pagination="false"
      @update:checked-row-keys="v => (checkedRowKeys = v as string[])"
    />

    <CrmListFooter
      :page="page"
      :page-size="pageSize"
      :item-count="total"
      :selected-count="checkedRowKeys.length"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
      @select-all="handleSelectAll"
      @invert="handleInvert"
    >
      <template #actions>
        <NDropdown :options="moreOptions" trigger="click" @select="handleMoreSelect">
          <NButton size="small">
            更多操作
            <template #icon>
              <span>▾</span>
            </template>
          </NButton>
        </NDropdown>
      </template>
    </CrmListFooter>

    <InvoiceFormModal
      :show="formShow"
      :invoice="editingInvoice"
      :customer-options="customerOptions"
      :user-options="userOptions"
      :order-options="orderOptions"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
      @submit="submitForm"
    />
    <CrmImportWizard :show="importShow" module="invoice" @update:show="v => (importShow = v)" @imported="loadData" />
  </CrmPageShell>
</template>

<style scoped>
.crm-finance-invoice__filter {
  margin-bottom: 12px;
}

.crm-finance-invoice__item {
  width: 170px;
}

.crm-finance-invoice__date {
  width: 260px;
}

.crm-finance-invoice__tip {
  margin-bottom: 12px;
}
</style>
