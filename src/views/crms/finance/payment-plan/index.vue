<script setup lang="ts">
/**
 * 回款计划（结构级 1:1 对齐原型《回款计划》）
 *
 * 20261027-chenweihua：这一页的结构逐项照原型抄，差异都写在这里：
 *
 * <p><b>筛选行</b>：搜索关键词 / 回款状态 / 计划回款日期 / 订单所属人员 / 订单所属部门 / 查询 / 重置。
 * 原型没有「客户名称」筛选位（原来给的是那个），改成原型的「订单所属人员 / 订单所属部门」。
 *
 * <p><b>工具栏</b>：添加 / 导入 / 导出 …… 排序 / 列表。
 * 「全选 / 反选 / 更多操作⌄」在**底栏**（{@link CrmListFooter}），不在工具栏。
 * 「逾期计划」原来挂在页面右上角，不在原型工具栏里，挪到「更多操作」下拉。
 *
 * <p><b>列</b>：关联订单 / 订单归属人 / 回款期次 / 计划回款金额 / 已回款金额 /
 * 计划回款日期 / 回款状态 / 操作。
 *
 * <p><b>行内动作</b>：详情 / 删除。
 *
 * <p><b>已知差距（后端暂无字段/入参）</b>：
 * - 「回款期次」列固定显示「—」（`fe_crm_payment_plan` 无对应字段）；
 * - 「订单所属部门」筛选控件保留但禁用（该表无 dept_id 列）；
 * - 原型的「回款状态」取值是 已完成 / 已逾期 / 未完成，
 *   后端真实枚举是 待回款 / 部分回款 / 已回款 / 逾期，页面按后端口径渲染；
 * - 排序只能对当前页生效（后端列表接口没有排序入参）。
 */
import { computed, h, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { crmOrderApi, crmPaymentPlanApi, fetchOverdueCrmPaymentPlans } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import { crmSortQuery } from '@/views/crms/utils/sort';
import { financeScopeWithoutTabs } from '@/views/crms/finance/components/financeScope';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmImportWizard from '@/views/crms/components/CrmImportWizard.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { useCrmListColumns } from '@/views/crms/utils/list-columns';
import CrmStatusTag from '@/views/crms/components/CrmStatusTag.vue';
import { CRM_PAYMENT_PLAN_STATUS_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmAmount, formatCrmDate } from '@/views/crms/utils/format';
import { fetchCrmCustomerOptions, fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { CrmPaymentPlan, CrmPaymentPlanCmd } from '@/types/api/crms';
import { PAYMENT_PLAN_PERMS } from '@/views/crms/finance/perms';
import {
  FINANCE_PAYMENT_PLAN_STATUS_OPTIONS,
  buildFinanceDeptOptions
} from '@/views/crms/finance/components/financeDict';
import { buildPaymentPlanQuery, createPaymentPlanFilters } from '@/views/crms/finance/components/financeFilters';
import type { PaymentPlanFilters } from '@/views/crms/finance/components/financeFilters';
import type { FinanceOrderOption } from '@/views/crms/finance/components/financeDict';
import PaymentPlanFormModal from '@/views/crms/finance/components/PaymentPlanFormModal.vue';
import type { CrmSortField, CrmSortState } from '@/views/crms/components/CrmSortPopover.vue';
import { crmScrollX } from '@/views/crms/utils/column';
import {
  PAYMENT_PLAN_COLUMN_DEFS,
  PAYMENT_PLAN_DEFAULT_COLUMN_KEYS,
  PAYMENT_PLAN_FIXED_COLUMN_KEYS,
  PAYMENT_PLAN_NON_EXPORT_COLUMN_KEYS,
  buildPaymentPlanColumns
} from './paymentPlanColumns';
import { resolvePaymentPlanPeriodIndexes } from './paymentPlanPeriod';

defineOptions({ name: 'CrmFinancePaymentPlan' });

/** 可排序字段（后端无排序入参，这里只对当前页生效） */
const PAYMENT_PLAN_SORT_FIELDS: CrmSortField[] = [
  { key: 'planNo', label: '计划单号' },
  { key: 'planDate', label: '计划回款日期' },
  { key: 'planAmount', label: '计划回款金额' },
  { key: 'receivedAmount', label: '已回款金额' },
  { key: 'status', label: '回款状态' }
];

const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const { hasAuth, hasRole } = useAuth();
const isSuper = hasRole(['superadmin', 'admin']);
const store = useCrmStore();

const rows = ref<CrmPaymentPlan[]>([]);
/** 批量导入向导 */
const importShow = ref(false);

const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const filters = ref<PaymentPlanFilters>(createPaymentPlanFilters());
const sortState = ref<CrmSortState>({ field: '', order: 'asc' });

const userOptions = ref<CrmPickerOption[]>([]);
const customerOptions = ref<CrmPickerOption[]>([]);
const orderOptions = ref<FinanceOrderOption[]>([]);
const optionFailed = ref(false);

const deptOptions = computed(() => buildFinanceDeptOptions(userOptions.value));

/** 订单 id → 订单标题（原型「关联订单」列显示订单标题） */
const orderNameById = computed(() => {
  const map = new Map<string, string>();
  orderOptions.value.forEach(item => map.set(item.value, item.label));
  return map;
});

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const res = await crmPaymentPlanApi.page({
      ...buildPaymentPlanQuery(filters.value, { pageNum: page.value, pageSize: pageSize.value }),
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

/** 下拉选项：客户 / 订单 / 人员分开装载，任一失败只影响对应下拉 */
async function loadOptions(): Promise<void> {
  try {
    customerOptions.value = await fetchCrmCustomerOptions();
  } catch {
    optionFailed.value = true;
  }
  try {
    const orders = await crmOrderApi.list({});
    orderOptions.value = orders.map(item => ({
      label: item.orderName,
      value: item.id,
      name: item.orderNo,
      customerId: item.customerId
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
  filters.value = createPaymentPlanFilters();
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
const editingPlan = ref<CrmPaymentPlan | null>(null);
const submitting = ref(false);

function openCreate(): void {
  editingPlan.value = null;
  formShow.value = true;
}

async function submitForm(payload: CrmPaymentPlanCmd): Promise<void> {
  submitting.value = true;
  try {
    if (payload.id) {
      await crmPaymentPlanApi.update(payload);
      message.success('回款计划已更新');
    } else {
      await crmPaymentPlanApi.create(payload);
      message.success('回款计划已创建');
    }
    formShow.value = false;
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡，不重复弹一次。
  } finally {
    submitting.value = false;
  }
}

function handleRemove(row: CrmPaymentPlan): void {
  dialog.warning({
    title: '删除回款计划',
    content: `确认删除计划「${row.planNo}」？已有回款金额的计划不允许删除。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmPaymentPlanApi.remove(row.id);
        message.success('回款计划已删除');
        store.bump();
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

/* ---------------- 列 ---------------- */

/** 期次序号（按同订单内计划日期升序推导） */
const periodIndexById = computed(() => resolvePaymentPlanPeriodIndexes(rows.value));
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

const baseColumns = computed(() =>
  buildPaymentPlanColumns(
    {
      onDetail: row => router.push({ path: '/crms/finance/payment-plan/detail', query: { id: row.id } }),
      onRemove: hasAuth(PAYMENT_PLAN_PERMS.remove.code) ? row => handleRemove(row) : undefined
    },
    { orderNameById: orderNameById.value, periodIndexById: periodIndexById.value, deptNameById: deptNameById.value }
  )
);

const {
  columns,
  defs: columnDefs,
  state: columnState
} = useCrmListColumns({
  baseColumns,
  module: 'payment-plan',
  list: 'list',
  defaultKeys: PAYMENT_PLAN_DEFAULT_COLUMN_KEYS,
  fixedKeys: PAYMENT_PLAN_FIXED_COLUMN_KEYS,
  selection: true,
  columnDefs: PAYMENT_PLAN_COLUMN_DEFS
});

/** 导出列：去掉后端还没有的列（「回款期次」导出来是一列空白） */
const exportColumns = computed(() => {
  const visible = new Set(columnState.value.visible);
  return columnDefs.value
    .filter(def => visible.has(def.key) && !PAYMENT_PLAN_NON_EXPORT_COLUMN_KEYS.includes(def.key))
    .map(def => ({ key: def.key, title: def.title }));
});

/** 导出用的查询条件：后端按这个范围取数，导出的内容必须与列表看到的一致 */
const exportQuery = computed<Record<string, unknown>>(() => ({
  ...buildPaymentPlanQuery(filters.value, { pageNum: 1, pageSize: 10 }),
  scope: financeScopeWithoutTabs(isSuper)
}));

const rowKey = (row: CrmPaymentPlan): string => row.id;

/* ---------------- 逾期计划（更多操作里） ---------------- */

const overdueShow = ref(false);
const overdueRows = ref<CrmPaymentPlan[]>([]);
const overdueLoading = ref(false);

const overdueColumns: DataTableColumns<CrmPaymentPlan> = [
  { title: '计划单号', key: 'planNo', width: 160 },
  { title: '客户名称', key: 'customerName', width: 160 },
  {
    title: '未回金额',
    key: 'remain',
    width: 120,
    align: 'right',
    render: (row: CrmPaymentPlan) => formatCrmAmount((row.planAmount ?? 0) - (row.receivedAmount ?? 0))
  },
  { title: '计划回款日', key: 'planDate', width: 120, render: (row: CrmPaymentPlan) => formatCrmDate(row.planDate) },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (row: CrmPaymentPlan) =>
      h(CrmStatusTag, { code: row.status, label: crmLabel(CRM_PAYMENT_PLAN_STATUS_LABEL, row.status) })
  }
];

async function openOverdue(): Promise<void> {
  overdueShow.value = true;
  overdueLoading.value = true;
  try {
    overdueRows.value = await fetchOverdueCrmPaymentPlans(financeScopeWithoutTabs(isSuper));
  } catch {
    // 20261026-chenweihua：请求层已冒泡，弹窗保持打开以便用户重试。
  } finally {
    overdueLoading.value = false;
  }
}

/* ---------------- 更多操作（勾选行生效） ---------------- */

const moreOptions = computed(() => {
  const options: { label: string; key: string }[] = [];
  // 20261027-chenweihua：原型底栏「更多操作⌄」的下拉项就是「删除记录」，
  // 这里补上（作用于勾选行）；「逾期计划」是原型没有的额外动作，一并放在这个下拉里。
  if (hasAuth(PAYMENT_PLAN_PERMS.remove.code)) options.push({ label: '删除记录', key: 'remove' });
  options.push({ label: '逾期计划', key: 'overdue' });
  return options;
});

/** 批量删除勾选的回款计划 */
async function handleRemoveSelected(): Promise<void> {
  const targets = rows.value.filter(row => checkedRowKeys.value.includes(row.id));
  if (!targets.length) {
    message.warning('至少需选择 1 条数据');
    return;
  }
  dialog.warning({
    title: '删除回款计划',
    content: `确认删除勾选的 ${targets.length} 条回款计划？`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        // 20261027-chenweihua：并发删除而不是循环里 await ——
        // 循环里 await 会让第 N 条等前 N-1 条跑完，用户以为页面卡住了。
        const results = await Promise.allSettled(targets.map(row => crmPaymentPlanApi.remove(row.id)));
        const failed = results.filter(result => result.status === 'rejected').length;
        if (failed) {
          message.warning(`已删除 ${targets.length - failed} 条，${failed} 条失败（原因见全局提示）`);
        } else {
          message.success(`已删除 ${targets.length} 条回款计划`);
        }
        checkedRowKeys.value = [];
        store.bump();
      } catch {
        // 20261027-chenweihua：请求层已冒泡。
      }
    }
  });
}

function handleMoreSelect(key: string): void {
  if (key === 'remove') {
    handleRemoveSelected().catch(() => undefined);
    return;
  }
  if (key === 'overdue') {
    openOverdue().catch(() => undefined);
  }
}

/* ---------------- 全选 / 反选 ---------------- */

function handleSelectAll(): void {
  checkedRowKeys.value = rows.value.map(row => row.id);
}

function handleInvert(): void {
  const selected = new Set(checkedRowKeys.value);
  checkedRowKeys.value = rows.value.filter(row => !selected.has(row.id)).map(row => row.id);
}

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
  <CrmPageShell title="回款计划" description="按客户与计划回款日排期，实际回款在回款管理里登记后回写已回金额">
    <NSpace :size="8" align="center" :wrap="true" class="crm-finance-plan__filter">
      <NInput
        :value="filters.keyword"
        placeholder="搜索关键词"
        clearable
        class="crm-finance-plan__item"
        @update:value="v => (filters.keyword = v)"
        @keyup:enter="handleSearch"
      />
      <NSelect
        :value="filters.status"
        :options="FINANCE_PAYMENT_PLAN_STATUS_OPTIONS"
        clearable
        placeholder="回款状态"
        class="crm-finance-plan__item"
        @update:value="v => (filters.status = v)"
      />
      <NDatePicker
        :formatted-value="filters.dateRange"
        type="daterange"
        value-format="yyyy-MM-dd"
        clearable
        class="crm-finance-plan__date"
        @update:formatted-value="v => (filters.dateRange = v)"
      />
      <NSelect
        :value="filters.ownerId"
        :options="userOptions"
        filterable
        clearable
        placeholder="订单所属人员"
        class="crm-finance-plan__item"
        @update:value="v => (filters.ownerId = v)"
      />
      <NSelect
        :value="filters.deptId"
        :options="deptOptions"
        clearable
        placeholder="订单所属部门"
        class="crm-finance-plan__item"
        @update:value="v => (filters.deptId = v)"
      />
      <NButton type="primary" @click="handleSearch">查询</NButton>
      <NButton @click="handleReset">重置</NButton>
    </NSpace>

    <NAlert type="info" :bordered="false" size="small" class="crm-finance-plan__tip">
      「订单所属部门」筛选位后端当前没有对应字段或查询入参（随 BP 包补齐），当前显示为「—」，不是漏做。
      「回款期次」按同订单内计划回款日期的先后推导（库里没有 period 列，随 BP 包补齐后直接读列）。 排序只对当前页生效。
    </NAlert>

    <NAlert v-if="optionFailed" type="warning" :bordered="false" size="small" class="crm-finance-plan__tip">
      订单 / 人员下拉数据加载失败，筛选与表单中的关联项暂时无法选择。
    </NAlert>

    <CrmListToolbar
      :column-state="columnState"
      :sort-state="sortState"
      module="payment-plan"
      list="list"
      :query="exportQuery"
      :export-columns="exportColumns"
      export-file-name="回款计划"
      :column-defs="columnDefs"
      :sort-fields="PAYMENT_PLAN_SORT_FIELDS"
      :default-column-keys="PAYMENT_PLAN_DEFAULT_COLUMN_KEYS"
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
      :columns="columns as DataTableColumns<CrmPaymentPlan>"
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

    <PaymentPlanFormModal
      :show="formShow"
      :plan="editingPlan"
      :customer-options="customerOptions"
      :user-options="userOptions"
      :order-options="orderOptions"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
      @submit="submitForm"
    />

    <NModal
      :show="overdueShow"
      preset="card"
      :style="{ width: '720px', maxHeight: '85vh' }"
      title="逾期计划"
      class="crm-finance-plan__overdue"
      @update:show="v => (overdueShow = v)"
    >
      <NDataTable
        size="small"
        :bordered="false"
        :columns="overdueColumns"
        :data="overdueRows"
        :loading="overdueLoading"
        :row-key="rowKey"
        :scroll-x="crmScrollX(overdueColumns)"
      />
    </NModal>
    <CrmImportWizard
      :show="importShow"
      module="payment-plan"
      @update:show="v => (importShow = v)"
      @imported="loadData"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-finance-plan__filter {
  margin-bottom: 12px;
}

.crm-finance-plan__item {
  width: 170px;
}

.crm-finance-plan__date {
  width: 260px;
}

.crm-finance-plan__tip {
  margin-bottom: 12px;
}
</style>
