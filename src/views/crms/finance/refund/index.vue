<script setup lang="ts">
/**
 * 退款管理（结构级 1:1 对齐原型《退款管理》）
 *
 * 20261027-chenweihua：这一页的结构逐项照原型抄，差异都写在这里：
 *
 * <p><b>页签</b>：我的退款 / 全部退款 / 下属退款。
 *
 * <p><b>筛选行</b>：搜索关键词 / 退款日期 / 负责人员 / 提交时间 / 审批状态 / 查询 / 重置。
 *
 * <p><b>工具栏</b>：添加 / 导入 / 导出 …… 排序 / 列表。
 * 「全选 / 反选 / 更多操作⌄」在**底栏**（{@link CrmListFooter}），不在工具栏。
 * 「提交审批 / 审批通过 / 审批否决」原来在行内，原型行内只有「详情 / 删除」，挪到「更多操作」。
 *
 * <p><b>列</b>：退款编号 / 关联客户 / 关联订单 / 退款金额 / 退款方式 / 退款日期 /
 * 审批状态 / 负责人员 / 操作。
 *
 * <p><b>行内动作</b>：详情 / 删除。
 *
 * <p><b>已知差距</b>：「退款方式」列与「提交时间」筛选位后端暂无字段/入参，
 * 分别显示「—」与禁用。排序只能对当前页生效。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { approveCrmRefund, crmOrderApi, crmRefundApi, submitCrmRefund } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuthStore } from '@/store/modules/auth';
import { useAuth } from '@/hooks/business/auth';
import { crmSortQuery } from '@/views/crms/utils/sort';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmImportWizard from '@/views/crms/components/CrmImportWizard.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { useCrmListColumns } from '@/views/crms/utils/list-columns';
import type { CrmApprovalAction, CrmRefund, CrmRefundCmd } from '@/types/api/crms';
import { fetchCrmCustomerOptions, fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { REFUND_PERMS } from '@/views/crms/finance/perms';
import { FINANCE_APPROVAL_STATUS_OPTIONS } from '@/views/crms/finance/components/financeDict';
import { buildRefundQuery, createRefundFilters } from '@/views/crms/finance/components/financeFilters';
import type { RefundFilters } from '@/views/crms/finance/components/financeFilters';
import type { FinanceOrderOption } from '@/views/crms/finance/components/financeDict';
import {
  FINANCE_SUBORDINATE_NOTE,
  buildFinanceScopeTabs,
  financeScopeOwnerId,
  financeScopeQuery
} from '@/views/crms/finance/components/financeScope';
import type { FinanceScopeTabKey } from '@/views/crms/finance/components/financeScope';
import FinanceApproveModal from '@/views/crms/finance/components/FinanceApproveModal.vue';
import RefundFormModal from '@/views/crms/finance/components/RefundFormModal.vue';
import { useFinanceApprove } from '@/views/crms/finance/components/useFinanceApprove';
import type { CrmSortField, CrmSortState } from '@/views/crms/components/CrmSortPopover.vue';
import { crmScrollX } from '@/views/crms/utils/column';
import {
  REFUND_COLUMN_DEFS,
  REFUND_DEFAULT_COLUMN_KEYS,
  REFUND_FIXED_COLUMN_KEYS,
  REFUND_NON_EXPORT_COLUMN_KEYS,
  buildRefundColumns
} from './refundColumns';

defineOptions({ name: 'CrmFinanceRefund' });

/** 可排序字段（后端无排序入参，这里只对当前页生效） */
const REFUND_SORT_FIELDS: CrmSortField[] = [
  { key: 'refundNo', label: '退款编号' },
  { key: 'refundDate', label: '退款日期' },
  { key: 'amount', label: '退款金额' },
  { key: 'status', label: '审批状态' }
];

const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const { hasAuth, hasRole } = useAuth();
const authStore = useAuthStore();
const store = useCrmStore();

const isSuper = hasRole(['superadmin', 'admin']);

const rows = ref<CrmRefund[]>([]);
/** 批量导入向导 */
const importShow = ref(false);

const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const filters = ref<RefundFilters>(createRefundFilters());
const sortState = ref<CrmSortState>({ field: '', order: 'asc' });

const customerOptions = ref<CrmPickerOption[]>([]);
const userOptions = ref<CrmPickerOption[]>([]);
const orderOptions = ref<FinanceOrderOption[]>([]);
const customerLoading = ref(false);
const optionFailed = ref(false);

/** 原型页签：我的退款 / 全部退款 / 下属退款 */
const scopeTabs = computed(() =>
  buildFinanceScopeTabs({ mine: '我的退款', all: '全部退款', subordinate: '下属退款' }, isSuper)
);
const activeTab = ref<FinanceScopeTabKey>('mine');

/** 当前登录人 id（归属过滤用） */
const currentUserId = computed(() => {
  const userId = authStore.userInfo.user?.userId;
  return userId === undefined || userId === null ? undefined : String(userId);
});

/** 订单 id → 订单标题 */
const orderNameById = computed(() => {
  const map = new Map<string, string>();
  orderOptions.value.forEach(item => map.set(item.value, item.label));
  return map;
});

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const query = buildRefundQuery(filters.value, { pageNum: page.value, pageSize: pageSize.value });
    const scopeOwnerId = financeScopeOwnerId(activeTab.value, currentUserId.value);
    if (scopeOwnerId) query.ownerId = scopeOwnerId;
    // 20261030-chenweihua（BP-11）：页签口径显式传给后端 ——
    // 「下属」按 dept_id 收敛，「全部」超管可见全量（前端与后端各写一份口径迟早分叉）
    query.scope = financeScopeQuery(activeTab.value);
    const res = await crmRefundApi.page({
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
  filters.value = createRefundFilters();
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
const editingRefund = ref<CrmRefund | null>(null);
const submitting = ref(false);

function openCreate(): void {
  editingRefund.value = null;
  formShow.value = true;
}

async function submitForm(payload: CrmRefundCmd): Promise<void> {
  submitting.value = true;
  try {
    if (payload.id) {
      await crmRefundApi.update(payload);
      message.success('退款单已更新');
    } else {
      await crmRefundApi.create(payload);
      message.success('退款单已创建');
    }
    formShow.value = false;
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡，不重复弹一次。
  } finally {
    submitting.value = false;
  }
}

function handleRemove(row: CrmRefund): void {
  dialog.warning({
    title: '删除退款单',
    content: `确认删除退款单「${row.refundNo}」？已提交审批的退款单不允许删除。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmRefundApi.remove(row.id);
        message.success('退款单已删除');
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
  if (hasAuth(REFUND_PERMS.remove.code)) options.push({ label: '删除记录', key: 'remove' });
  if (hasAuth(REFUND_PERMS.submit.code)) options.push({ label: '提交审批', key: 'submit' });
  if (hasAuth(REFUND_PERMS.approve.code)) {
    options.push({ label: '审批通过', key: 'approve' });
    options.push({ label: '审批否决', key: 'reject' });
  }
  return options;
});

function selectedRows(): CrmRefund[] {
  return rows.value.filter(row => checkedRowKeys.value.includes(row.id));
}

async function handleSubmitSelected(): Promise<void> {
  const targets = selectedRows().filter(row => !row.approvalId && row.status === 'approving');
  if (!targets.length) {
    message.warning('请勾选一张未提交审批的退款单');
    return;
  }
  // 20261027-chenweihua：并发提交而不是循环里 await ——
  // 循环里 await 会让第 N 张要等前 N-1 张跑完，用户以为页面卡住了。
  const results = await Promise.allSettled(targets.map(row => submitCrmRefund(row.id)));
  const failed = results.filter(result => result.status === 'rejected').length;
  if (failed) {
    message.warning(`已提交 ${targets.length - failed} 张，${failed} 张失败（原因见全局提示）`);
  } else {
    message.success(`已提交 ${targets.length} 张退款单审批`);
  }
  store.bump();
}

const {
  show: approveShow,
  result: approveResult,
  submitting: approveSubmitting,
  open: openApproveModal,
  submit: doApprove
} = useFinanceApprove(approveCrmRefund);

async function submitApprove(remark: string): Promise<void> {
  await doApprove(remark);
  store.bump();
}

function handleApproveSelected(result: CrmApprovalAction): void {
  const targets = selectedRows().filter(row => row.status === 'approving' && Boolean(row.approvalId));
  if (!targets.length) {
    message.warning('请勾选一张审批中的退款单');
    return;
  }
  openApproveModal(targets[0].id, result);
}

function handleMoreSelect(key: string): void {
  if (key === 'remove') {
    handleRemoveSelected().catch(() => undefined);
    return;
  }
  if (key === 'submit') {
    handleSubmitSelected().catch(() => undefined);
    return;
  }
  if (key === 'approve') {
    handleApproveSelected('approved');
    return;
  }
  if (key === 'reject') {
    handleApproveSelected('rejected');
  }
}

/** 批量删除勾选的退款单 */
async function handleRemoveSelected(): Promise<void> {
  const targets = rows.value.filter(row => checkedRowKeys.value.includes(row.id));
  if (!targets.length) {
    message.warning('至少需选择 1 条数据');
    return;
  }
  dialog.warning({
    title: '删除退款单',
    content: `确认删除勾选的 ${targets.length} 条退款单？`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        // 20261027-chenweihua：并发删除而不是循环里 await ——
        // 循环里 await 会让第 N 条等前 N-1 条跑完，用户以为页面卡住了。
        const results = await Promise.allSettled(targets.map(row => crmRefundApi.remove(row.id)));
        const failed = results.filter(result => result.status === 'rejected').length;
        if (failed) {
          message.warning(`已删除 ${targets.length - failed} 条，${failed} 条失败（原因见全局提示）`);
        } else {
          message.success(`已删除 ${targets.length} 条退款单`);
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
  buildRefundColumns(
    {
      onDetail: row => router.push({ path: '/crms/finance/refund/detail', query: { id: row.id } }),
      onRemove: hasAuth(REFUND_PERMS.remove.code) ? row => handleRemove(row) : undefined
    },
    { orderNameById: orderNameById.value }
  )
);

const {
  columns,
  defs: columnDefs,
  state: columnState
} = useCrmListColumns({
  baseColumns,
  module: 'refund',
  list: 'list',
  defaultKeys: REFUND_DEFAULT_COLUMN_KEYS,
  fixedKeys: REFUND_FIXED_COLUMN_KEYS,
  selection: true,
  columnDefs: REFUND_COLUMN_DEFS
});

/** 导出列：去掉后端还没有的列（「退款方式」导出来是一列空白） */
const exportColumns = computed(() => {
  const visible = new Set(columnState.value.visible);
  return columnDefs.value
    .filter(def => visible.has(def.key) && !REFUND_NON_EXPORT_COLUMN_KEYS.includes(def.key))
    .map(def => ({ key: def.key, title: def.title }));
});

/** 导出用的查询条件：后端按这个范围取数，导出的内容必须与列表看到的一致 */
const exportQuery = computed<Record<string, unknown>>(() => {
  const query = buildRefundQuery(filters.value, { pageNum: 1, pageSize: 10 });
  const scopeOwnerId = financeScopeOwnerId(activeTab.value, currentUserId.value);
  if (scopeOwnerId) query.ownerId = scopeOwnerId;
  // 20261030-chenweihua（BP-11）：页签口径显式传给后端 ——
  // 「下属」按 dept_id 收敛，「全部」超管可见全量（前端与后端各写一份口径迟早分叉）
  query.scope = financeScopeQuery(activeTab.value);
  return { ...query };
});

const rowKey = (row: CrmRefund): string => row.id;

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
  <CrmPageShell title="退款管理" description="登记给客户的退款并提交审批，审批通过后回写对应回款金额">
    <!-- 原型的一层页签 -->
    <NTabs :value="activeTab" type="line" class="crm-finance-refund__tabs" @update:value="handleTabChange">
      <NTabPane v-for="tab in scopeTabs" :key="tab.value" :name="tab.value">
        <template #tab>{{ tab.label }}</template>
      </NTabPane>
    </NTabs>

    <NSpace :size="8" align="center" :wrap="true" class="crm-finance-refund__filter">
      <NInput
        :value="filters.keyword"
        placeholder="搜索关键词"
        clearable
        class="crm-finance-refund__item"
        @update:value="v => (filters.keyword = v)"
        @keyup:enter="handleSearch"
      />
      <NSelect
        :value="filters.status"
        :options="FINANCE_APPROVAL_STATUS_OPTIONS"
        clearable
        placeholder="审批状态"
        class="crm-finance-refund__item"
        @update:value="v => (filters.status = v)"
      />
      <NDatePicker
        :formatted-value="filters.dateRange"
        type="daterange"
        value-format="yyyy-MM-dd"
        clearable
        class="crm-finance-refund__date"
        @update:formatted-value="v => (filters.dateRange = v)"
      />
      <NSelect
        :value="filters.ownerId"
        :options="userOptions"
        filterable
        clearable
        placeholder="负责人员"
        class="crm-finance-refund__item"
        @update:value="v => (filters.ownerId = v)"
      />
      <NDatePicker
        :formatted-value="filters.submitDateRange"
        type="daterange"
        value-format="yyyy-MM-dd"
        class="crm-finance-refund__date"
        @update:formatted-value="v => (filters.submitDateRange = v)"
      />
      <NButton type="primary" @click="handleSearch">查询</NButton>
      <NButton @click="handleReset">重置</NButton>
    </NSpace>

    <NAlert type="info" :bordered="false" size="small" class="crm-finance-refund__tip">
      标灰的「提交时间」筛选位与列表里的「退款方式」列，后端当前没有对应字段或查询入参（随 BP 包补齐）。
      排序只对当前页生效。{{ FINANCE_SUBORDINATE_NOTE }}
    </NAlert>

    <NAlert v-if="optionFailed" type="warning" :bordered="false" size="small" class="crm-finance-refund__tip">
      客户 / 订单 / 人员下拉数据加载失败，筛选与表单中的关联项暂时无法选择。
    </NAlert>

    <CrmListToolbar
      :column-state="columnState"
      :sort-state="sortState"
      module="refund"
      list="list"
      :query="exportQuery"
      :export-columns="exportColumns"
      export-file-name="退款管理"
      :column-defs="columnDefs"
      :sort-fields="REFUND_SORT_FIELDS"
      :default-column-keys="REFUND_DEFAULT_COLUMN_KEYS"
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
      :columns="columns as DataTableColumns<CrmRefund>"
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

    <RefundFormModal
      :show="formShow"
      :refund="editingRefund"
      :customer-options="customerOptions"
      :user-options="userOptions"
      :order-options="orderOptions"
      :submitting="submitting"
      @update:show="v => (formShow = v)"
      @submit="submitForm"
    />

    <FinanceApproveModal
      :show="approveShow"
      :result="approveResult"
      :submitting="approveSubmitting"
      @update:show="v => (approveShow = v)"
      @submit="submitApprove"
    />
    <CrmImportWizard :show="importShow" module="refund" @update:show="v => (importShow = v)" @imported="loadData" />
  </CrmPageShell>
</template>

<style scoped>
.crm-finance-refund__tabs {
  margin-bottom: 12px;
}

.crm-finance-refund__filter {
  margin-bottom: 12px;
}

.crm-finance-refund__item {
  width: 170px;
}

.crm-finance-refund__date {
  width: 260px;
}

.crm-finance-refund__tip {
  margin-bottom: 12px;
}
</style>
