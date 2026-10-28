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
import { crmInvoiceApi, crmOrderApi, voidCrmInvoice } from '@/service/api/cmrs';
import { useCrmStore } from '@/store/modules/cmrs';
import { useAuth } from '@/hooks/business/auth';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/cmrs/components/CrmListToolbar.vue';
import CrmListFooter from '@/views/cmrs/components/CrmListFooter.vue';
import { useCrmListColumns } from '@/views/cmrs/utils/list-columns';
import type { CrmInvoice, CrmInvoiceCmd } from '@/types/api/cmrs';
import { fetchCrmCustomerOptions, fetchCrmUserOptions } from '@/views/cmrs/utils/crm-picker';
import type { CrmPickerOption } from '@/views/cmrs/utils/crm-picker';
import { INVOICE_PERMS } from '@/views/cmrs/finance/perms';
import { FINANCE_INVOICE_TYPE_OPTIONS } from '@/views/cmrs/finance/components/financeDict';
import { buildInvoiceQuery, createInvoiceFilters } from '@/views/cmrs/finance/components/financeFilters';
import type { InvoiceFilters } from '@/views/cmrs/finance/components/financeFilters';
import type { FinanceOrderOption } from '@/views/cmrs/finance/components/financeDict';
import InvoiceFormModal from '@/views/cmrs/finance/components/InvoiceFormModal.vue';
import type { CrmSortField, CrmSortState } from '@/views/cmrs/components/CrmSortPopover.vue';
import {
  CRM_INVOICE_SCROLL_X,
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
const { hasAuth } = useAuth();
const store = useCrmStore();

const rows = ref<CrmInvoice[]>([]);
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

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmInvoiceApi.page(
      buildInvoiceQuery(filters.value, { pageNum: page.value, pageSize: pageSize.value })
    );
    rows.value = sortRows(res.rows);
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

/** 按排序状态排当前页（后端列表接口没有排序入参） */
function sortRows(list: CrmInvoice[]): CrmInvoice[] {
  if (!sortState.value.field) return list;
  const field = sortState.value.field;
  const direction = sortState.value.order === 'asc' ? 1 : -1;
  return [...list].sort((left, right) => {
    const a = pickSortValue(left, field);
    const b = pickSortValue(right, field);
    if (a === b) return 0;
    if (a === null) return 1;
    if (b === null) return -1;
    return a > b ? direction : -direction;
  });
}

function pickSortValue(row: CrmInvoice, field: string): number | string | null {
  const value = row[field as keyof CrmInvoice];
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return value;
  return null;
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
      onDetail: row => router.push({ path: '/cmrs/finance/invoice/detail', query: { id: row.id } }),
      onRemove: hasAuth(INVOICE_PERMS.remove.code) ? row => handleRemove(row) : undefined
    },
    { orderNameById: orderNameById.value, orderOwnerById: orderOwnerById.value }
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
  ...buildInvoiceQuery(filters.value, { pageNum: 1, pageSize: 10 })
}));

const rowKey = (row: CrmInvoice): string => row.id;

watch(
  () => store.version,
  () => loadData().catch(() => undefined)
);

watch(
  () => sortState.value.field + sortState.value.order,
  () => {
    rows.value = sortRows(rows.value);
  }
);

onMounted(() => {
  loadData().catch(() => undefined);
  loadOptions().catch(() => undefined);
});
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
        disabled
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
      @import="message.info('批量导入流程尚未接入，导入记录页可查看历史导入')"
    >
      <template #tip>已选 {{ checkedRowKeys.length }} 条 / 共 {{ total }} 条</template>
    </CrmListToolbar>

    <NDataTable
      :checked-row-keys="checkedRowKeys"
      :columns="columns as DataTableColumns<CrmInvoice>"
      :data="rows"
      :loading="loading"
      :row-key="rowKey"
      :scroll-x="CRM_INVOICE_SCROLL_X"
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
