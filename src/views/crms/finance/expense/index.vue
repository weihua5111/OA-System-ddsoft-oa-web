<script setup lang="ts">
/**
 * 费用管理（结构级 1:1 对齐原型《费用管理》）
 *
 * 20261027-chenweihua：这一页的结构逐项照原型抄，差异都写在这里：
 *
 * <p><b>页签</b>：我的费用 / 全部费用 / 下属费用。
 *
 * <p><b>筛选行</b>：搜索关键词 / 发生时间 / 费用类型 / 负责人员 / 报销状态 / 查询 / 重置。
 * 这五个筛选位后端**全部支持**，是财务域里后端最齐的一个页面。
 *
 * <p><b>工具栏</b>：添加 / 导入 / 导出 …… 排序 / 列表。
 * 「全选 / 反选 / 更多操作⌄」在**底栏**（{@link CrmListFooter}），不在工具栏。
 * 「关联报销单」原来在行内，原型行内只有「详情 / 删除」，关联动作挪到「更多操作」下拉。
 *
 * <p><b>列</b>：费用编号 / 费用名称 / 关联客户 / 费用金额 / 费用类型 /
 * 发生时间 / 报销状态 / 负责人员 / 操作。
 *
 * <p><b>行内动作</b>：详情 / 删除。
 *
 * <p><b>已知差距</b>：「费用名称」列后端暂无字段，显示「—」（BP 包补）。
 * 排序只能对当前页生效（后端列表接口没有排序入参）。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  crmExpenseApi,
  crmOpportunityApi,
  crmOrderApi,
  crmReimbursementApi,
  reimburseCrmExpense
} from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import { crmSortQuery } from '@/views/crms/utils/sort';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmImportWizard from '@/views/crms/components/CrmImportWizard.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { useCrmListColumns } from '@/views/crms/utils/list-columns';
import type { CrmExpense, CrmExpenseCmd } from '@/types/api/crms';
import { fetchCrmCustomerOptions, fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { EXPENSE_PERMS } from '@/views/crms/finance/perms';
import {
  FINANCE_EXPENSE_STATUS_OPTIONS,
  FINANCE_EXPENSE_TYPE_OPTIONS
} from '@/views/crms/finance/components/financeDict';
import { buildExpenseQuery, createExpenseFilters } from '@/views/crms/finance/components/financeFilters';
import type { ExpenseFilters } from '@/views/crms/finance/components/financeFilters';
import type { FinanceOpportunityOption, FinanceOrderOption } from '@/views/crms/finance/components/financeDict';
import {
  FINANCE_SUBORDINATE_NOTE,
  buildFinanceScopeTabs,
  financeScopeOwnerId,
  financeScopeQuery
} from '@/views/crms/finance/components/financeScope';
import type { FinanceScopeTabKey } from '@/views/crms/finance/components/financeScope';
import ExpenseFormModal from '@/views/crms/finance/components/ExpenseFormModal.vue';
import type { CrmSortField, CrmSortState } from '@/views/crms/components/CrmSortPopover.vue';
import { crmScrollX } from '@/views/crms/utils/column';
import ExpenseReimburseModal from './components/ExpenseReimburseModal.vue';
import {
  EXPENSE_COLUMN_DEFS,
  EXPENSE_DEFAULT_COLUMN_KEYS,
  EXPENSE_FIXED_COLUMN_KEYS,
  EXPENSE_NON_EXPORT_COLUMN_KEYS,
  buildExpenseColumns
} from './expenseColumns';

defineOptions({ name: 'CrmFinanceExpense' });

/** 可排序字段（后端无排序入参，这里只对当前页生效） */
const EXPENSE_SORT_FIELDS: CrmSortField[] = [
  { key: 'expenseNo', label: '费用编号' },
  { key: 'expenseDate', label: '发生时间' },
  { key: 'amount', label: '费用金额' },
  { key: 'expenseType', label: '费用类型' },
  { key: 'status', label: '报销状态' }
];

const router = useRouter();
const route = useRoute();
const message = useMessage();
const dialog = useDialog();
const { hasAuth, hasRole } = useAuth();
const authStore = useAuthStore();
const store = useCrmStore();

const isSuper = hasRole(['superadmin', 'admin']);

const rows = ref<CrmExpense[]>([]);
/** 批量导入向导 */
const importShow = ref(false);

const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const filters = ref<ExpenseFilters>(createExpenseFilters());
const sortState = ref<CrmSortState>({ field: '', order: 'asc' });

const customerOptions = ref<CrmPickerOption[]>([]);
const userOptions = ref<CrmPickerOption[]>([]);
const orderOptions = ref<FinanceOrderOption[]>([]);
const opportunityOptions = ref<FinanceOpportunityOption[]>([]);
const reimbursementOptions = ref<CrmPickerOption[]>([]);
const customerLoading = ref(false);
const optionFailed = ref(false);

/** 原型页签：我的费用 / 全部费用 / 下属费用 */
const scopeTabs = computed(() =>
  buildFinanceScopeTabs({ mine: '我的费用', all: '全部费用', subordinate: '下属费用' }, isSuper)
);
const activeTab = ref<FinanceScopeTabKey>('mine');

/** 当前登录人 id（归属过滤用） */
const currentUserId = computed(() => {
  const userId = authStore.userInfo.user?.userId;
  return userId === undefined || userId === null ? undefined : String(userId);
});

/** 商机页「添加费用」跳过来时带的业务上下文：用于预填新建表单并默认筛出该商机下的费用 */
const linkedOpportunityId = computed<string | null>(() => {
  const raw = route.query.opportunityId;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' && value ? value : null;
});

const linkedCustomerId = computed<string | null>(() => {
  const raw = route.query.customerId;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' && value ? value : null;
});

/** 新建表单的预填值（编辑时以原记录为准，这里不参与） */
const createDefaults = ref<{ customerId: string | null; opportunityId: string | null }>({
  customerId: null,
  opportunityId: null
});

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const query = buildExpenseQuery(filters.value, { pageNum: page.value, pageSize: pageSize.value });
    // 20261027-chenweihua：页签决定归属过滤（我的 / 下属按 owner_id，全部不按人过滤）
    const scopeOwnerId = financeScopeOwnerId(activeTab.value, currentUserId.value);
    if (scopeOwnerId) query.ownerId = scopeOwnerId;
    // 20261030-chenweihua（BP-11）：页签口径显式传给后端 ——
    // 「下属」按 dept_id 收敛，「全部」超管可见全量（前端与后端各写一份口径迟早分叉）
    query.scope = financeScopeQuery(activeTab.value);
    const res = await crmExpenseApi.page({
      ...query,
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
      customerId: item.customerId
    }));
  } catch {
    optionFailed.value = true;
  }
  try {
    const opportunities = await crmOpportunityApi.list({});
    opportunityOptions.value = opportunities.map(item => ({
      label: item.oppName,
      value: item.id,
      customerId: item.customerId
    }));
  } catch {
    optionFailed.value = true;
  }
  try {
    const reimbursements = await crmReimbursementApi.list({ status: 'approving' });
    reimbursementOptions.value = reimbursements.map(item => ({
      label: item.reimbursementNo,
      value: item.id,
      name: item.applicantName ?? ''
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
  filters.value = createExpenseFilters();
  page.value = 1;
  loadData().catch(() => undefined);
}

/** 切页签：只改归属口径，其余筛选条件保留 */
function handleTabChange(value: string): void {
  activeTab.value = value as FinanceScopeTabKey;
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
const editingExpense = ref<CrmExpense | null>(null);
const submitting = ref(false);

function openCreate(): void {
  editingExpense.value = null;
  createDefaults.value = { customerId: linkedCustomerId.value, opportunityId: linkedOpportunityId.value };
  formShow.value = true;
}

async function submitForm(payload: CrmExpenseCmd): Promise<void> {
  submitting.value = true;
  try {
    if (payload.id) {
      await crmExpenseApi.update(payload);
      message.success('费用已更新');
    } else {
      await crmExpenseApi.create(payload);
      message.success('费用已创建');
    }
    formShow.value = false;
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡，不重复弹一次。
  } finally {
    submitting.value = false;
  }
}

function handleRemove(row: CrmExpense): void {
  dialog.warning({
    title: '删除费用',
    content: `确认删除费用「${row.expenseNo}」？已报销的费用不允许删除。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmExpenseApi.remove(row.id);
        message.success('费用已删除');
        store.bump();
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

/* ---------------- 关联报销单 ---------------- */

const reimburseShow = ref(false);
const reimbursingExpense = ref<CrmExpense | null>(null);

function openReimburse(row: CrmExpense): void {
  reimbursingExpense.value = row;
  reimburseShow.value = true;
}

async function submitReimburse(reimbursementId: string): Promise<void> {
  const target = reimbursingExpense.value;
  if (!target) return;
  submitting.value = true;
  try {
    await reimburseCrmExpense(target.id, reimbursementId);
    message.success('费用已关联报销单');
    reimburseShow.value = false;
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡。
  } finally {
    submitting.value = false;
  }
}

/* ---------------- 更多操作（勾选行生效） ---------------- */

const moreOptions = computed(() => {
  const options: { label: string; key: string }[] = [];
  // 20261027-chenweihua：原型底栏「更多操作⌄」的下拉项就是「删除记录」，
  // 这里补上（作用于勾选行）；其余是原型没有的额外动作，一并放在这个下拉里。
  if (hasAuth(EXPENSE_PERMS.remove.code)) options.push({ label: '删除记录', key: 'remove' });
  if (hasAuth(EXPENSE_PERMS.reimburse.code)) options.push({ label: '关联报销单', key: 'reimburse' });
  return options;
});

function handleMoreSelect(key: string): void {
  if (key === 'remove') {
    handleRemoveSelected().catch(() => undefined);
    return;
  }
  if (key !== 'reimburse') return;
  const targets = rows.value.filter(row => checkedRowKeys.value.includes(row.id) && row.status === 'unreimbursed');
  if (!targets.length) {
    message.warning('请勾选一张未报销的费用');
    return;
  }
  openReimburse(targets[0]);
}

/** 批量删除勾选的费用 */
async function handleRemoveSelected(): Promise<void> {
  const targets = rows.value.filter(row => checkedRowKeys.value.includes(row.id));
  if (!targets.length) {
    message.warning('至少需选择 1 条数据');
    return;
  }
  dialog.warning({
    title: '删除费用',
    content: `确认删除勾选的 ${targets.length} 条费用？`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        // 20261027-chenweihua：并发删除而不是循环里 await ——
        // 循环里 await 会让第 N 条等前 N-1 条跑完，用户以为页面卡住了。
        const results = await Promise.allSettled(targets.map(row => crmExpenseApi.remove(row.id)));
        const failed = results.filter(result => result.status === 'rejected').length;
        if (failed) {
          message.warning(`已删除 ${targets.length - failed} 条，${failed} 条失败（原因见全局提示）`);
        } else {
          message.success(`已删除 ${targets.length} 条费用`);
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
  buildExpenseColumns({
    onDetail: row => router.push({ path: '/crms/finance/expense/detail', query: { id: row.id } }),
    onRemove: hasAuth(EXPENSE_PERMS.remove.code) ? row => handleRemove(row) : undefined
  })
);

const {
  columns,
  defs: columnDefs,
  state: columnState
} = useCrmListColumns({
  baseColumns,
  module: 'expense',
  list: 'list',
  defaultKeys: EXPENSE_DEFAULT_COLUMN_KEYS,
  fixedKeys: EXPENSE_FIXED_COLUMN_KEYS,
  selection: true,
  columnDefs: EXPENSE_COLUMN_DEFS
});

/** 导出列：去掉后端还没有的列（「费用名称」导出来是一列空白） */
const exportColumns = computed(() => {
  const visible = new Set(columnState.value.visible);
  return columnDefs.value
    .filter(def => visible.has(def.key) && !EXPENSE_NON_EXPORT_COLUMN_KEYS.includes(def.key))
    .map(def => ({ key: def.key, title: def.title }));
});

/** 导出用的查询条件：后端按这个范围取数，导出的内容必须与列表看到的一致 */
const exportQuery = computed<Record<string, unknown>>(() => {
  const query = buildExpenseQuery(filters.value, { pageNum: 1, pageSize: 10 });
  const scopeOwnerId = financeScopeOwnerId(activeTab.value, currentUserId.value);
  if (scopeOwnerId) query.ownerId = scopeOwnerId;
  // 20261030-chenweihua（BP-11）：页签口径显式传给后端 ——
  // 「下属」按 dept_id 收敛，「全部」超管可见全量（前端与后端各写一份口径迟早分叉）
  query.scope = financeScopeQuery(activeTab.value);
  return { ...query };
});

const rowKey = (row: CrmExpense): string => row.id;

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
  // 从商机页「添加费用」跳过来时：默认筛出该商机下的费用，并直接打开新建表单
  if (linkedOpportunityId.value) {
    filters.value = {
      ...filters.value,
      customerId: linkedCustomerId.value,
      opportunityId: linkedOpportunityId.value
    };
  }
  loadData().catch(() => undefined);
  loadOptions().catch(() => undefined);
  if (linkedOpportunityId.value) openCreate();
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
  <CrmPageShell title="费用管理" description="登记业务发生的费用，并挂到报销单上走报销流程">
    <!-- 原型的一层页签 -->
    <NTabs :value="activeTab" type="line" class="crm-finance-expense__tabs" @update:value="handleTabChange">
      <NTabPane v-for="tab in scopeTabs" :key="tab.value" :name="tab.value">
        <template #tab>{{ tab.label }}</template>
      </NTabPane>
    </NTabs>

    <NSpace :size="8" align="center" :wrap="true" class="crm-finance-expense__filter">
      <NInput
        :value="filters.keyword"
        placeholder="搜索关键词"
        clearable
        class="crm-finance-expense__item"
        @update:value="v => (filters.keyword = v)"
        @keyup:enter="handleSearch"
      />
      <NSelect
        :value="filters.expenseType"
        :options="FINANCE_EXPENSE_TYPE_OPTIONS"
        clearable
        placeholder="费用类型"
        class="crm-finance-expense__item"
        @update:value="v => (filters.expenseType = v)"
      />
      <NDatePicker
        :formatted-value="filters.dateRange"
        type="daterange"
        value-format="yyyy-MM-dd"
        clearable
        class="crm-finance-expense__date"
        @update:formatted-value="v => (filters.dateRange = v)"
      />
      <NSelect
        :value="filters.ownerId"
        :options="userOptions"
        filterable
        clearable
        placeholder="负责人员"
        class="crm-finance-expense__item"
        @update:value="v => (filters.ownerId = v)"
      />
      <NSelect
        :value="filters.status"
        :options="FINANCE_EXPENSE_STATUS_OPTIONS"
        clearable
        placeholder="报销状态"
        class="crm-finance-expense__item"
        @update:value="v => (filters.status = v)"
      />
      <NButton type="primary" @click="handleSearch">查询</NButton>
      <NButton @click="handleReset">重置</NButton>
    </NSpace>

    <NAlert v-if="linkedOpportunityId" type="info" :bordered="false" size="small" class="crm-finance-expense__tip">
      本页从商机「添加费用」进入，列表默认只显示该商机下的费用，新建表单也已预填客户与商机。
    </NAlert>

    <NAlert type="info" :bordered="false" size="small" class="crm-finance-expense__tip">
      列表里的「费用名称」列后端暂无字段，显示「—」（随 BP 包补齐）；排序只对当前页生效。{{ FINANCE_SUBORDINATE_NOTE }}
    </NAlert>

    <NAlert v-if="optionFailed" type="warning" :bordered="false" size="small" class="crm-finance-expense__tip">
      客户 / 订单 / 商机 / 报销单 / 人员下拉数据加载失败，筛选与表单中的关联项暂时无法选择。
    </NAlert>

    <CrmListToolbar
      :column-state="columnState"
      :sort-state="sortState"
      module="expense"
      list="list"
      :query="exportQuery"
      :export-columns="exportColumns"
      export-file-name="费用管理"
      :column-defs="columnDefs"
      :sort-fields="EXPENSE_SORT_FIELDS"
      :default-column-keys="EXPENSE_DEFAULT_COLUMN_KEYS"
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
      :columns="columns as DataTableColumns<CrmExpense>"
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

    <ExpenseFormModal
      :show="formShow"
      :expense="editingExpense"
      :customer-options="customerOptions"
      :user-options="userOptions"
      :order-options="orderOptions"
      :opportunity-options="opportunityOptions"
      :default-customer-id="createDefaults.customerId"
      :default-opportunity-id="createDefaults.opportunityId"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
      @submit="submitForm"
    />

    <ExpenseReimburseModal
      :show="reimburseShow"
      :reimbursement-options="reimbursementOptions"
      :submitting="submitting"
      @update:show="v => (reimburseShow = v)"
      @submit="submitReimburse"
    />
    <CrmImportWizard :show="importShow" module="expense" @update:show="v => (importShow = v)" @imported="loadData" />
  </CrmPageShell>
</template>

<style scoped>
.crm-finance-expense__tabs {
  margin-bottom: 12px;
}

.crm-finance-expense__filter {
  margin-bottom: 12px;
}

.crm-finance-expense__item {
  width: 170px;
}

.crm-finance-expense__date {
  width: 260px;
}

.crm-finance-expense__tip {
  margin-bottom: 12px;
}
</style>
