<script setup lang="ts">
/**
 * 回款管理（结构级 1:1 对齐原型《回款管理》）
 *
 * 20261027-chenweihua：这一页的结构逐项照原型抄，差异都写在这里：
 *
 * <p><b>筛选行</b>：搜索关键词 / 审批状态 / 逾期状态 / 付款方式 / 审批完成时间 / 查询 / 重置，
 * 右端是「高级搜索」链接（蓝色文字）。
 * 原型还挂了 10 个条件的高级搜索面板（订单所属人员 / 回款日期 / 回款类型 / 订单所属部门 /
 * 审批提交时间…），在 {@link CrmFinanceAdvancedSearchModal} 里。
 *
 * <p><b>工具栏</b>：添加 / 导入 / 导出 …… 排序 / 列表。
 * 原型没有「批量编辑」，也没有卡片视图，所以关掉这两个入口；
 * 「全选 / 反选 / 更多操作⌄」都在**底栏**（{@link CrmListFooter}），不在工具栏。
 *
 * <p><b>列</b>：系统编号 / 关联订单 / 回款日期 / 回款期次 / 付款方式 / 审批状态 /
 * 回款金额 / 逾期状态 / 操作。
 * 「列表⌄」列设置面板的可选列按 Axure 的「自定义列项」给全 12 项（见 {@link PAYMENT_COLUMN_DEFS}）。
 *
 * <p><b>行内动作</b>：详情 / 删除。
 * 原型行内只有这两个；「提交审批 / 审批通过 / 审批否决」按「原型没有的额外动作挪到
 * 底栏更多操作」的规矩，放到了底栏的「更多操作⌄」下拉里，对勾选行生效。
 *
 * <p><b>已知差距（后端暂无字段/入参）</b>：
 * - 「回款期次」「逾期状态」两列固定显示「—」（`fe_crm_payment` 无对应字段）；
 * - 「审批完成时间」「审批提交时间」两个筛选位控件保留但禁用（表里没有这两个时间列）；
 * - 「回款类型」「订单所属部门」「逾期状态」三个筛选位同理；
 * - 排序只能对当前页生效（后端列表接口没有排序入参）。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { approveCrmPayment, crmOrderApi, crmPaymentApi, submitCrmPayment } from '@/service/api/crms';
import { useCrmStore } from '@/store/modules/crms';
import { useAuth } from '@/hooks/business/auth';
import { crmSortQuery } from '@/views/crms/utils/sort';
import { useCrmTop } from '@/views/crms/utils/top';
import { financeScopeWithoutTabs } from '@/views/crms/finance/components/financeScope';
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmListToolbar from '@/views/crms/components/CrmListToolbar.vue';
import CrmImportWizard from '@/views/crms/components/CrmImportWizard.vue';
import CrmListFooter from '@/views/crms/components/CrmListFooter.vue';
import { useCrmListColumns } from '@/views/crms/utils/list-columns';
import type { CrmApprovalAction, CrmPayment, CrmPaymentCmd } from '@/types/api/crms';
import { fetchCrmCustomerOptions, fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { PAYMENT_PERMS } from '@/views/crms/finance/perms';
import {
  FINANCE_APPROVAL_STATUS_OPTIONS,
  FINANCE_OVERDUE_OPTIONS,
  FINANCE_PAYMENT_METHOD_OPTIONS,
  buildFinanceDeptOptions
} from '@/views/crms/finance/components/financeDict';
import { buildPaymentQuery, createPaymentFilters } from '@/views/crms/finance/components/financeFilters';
import type { PaymentFilters } from '@/views/crms/finance/components/financeFilters';
import type { FinanceOrderOption } from '@/views/crms/finance/components/financeDict';
import CrmFinanceAdvancedSearchModal from '@/views/crms/finance/components/CrmFinanceAdvancedSearchModal.vue';
import FinanceApproveModal from '@/views/crms/finance/components/FinanceApproveModal.vue';
import PaymentFormModal from '@/views/crms/finance/components/PaymentFormModal.vue';
import { useFinanceApprove } from '@/views/crms/finance/components/useFinanceApprove';
import type { CrmSortField, CrmSortState } from '@/views/crms/components/CrmSortPopover.vue';
import { crmScrollX } from '@/views/crms/utils/column';
import {
  PAYMENT_COLUMN_DEFS,
  PAYMENT_DEFAULT_COLUMN_KEYS,
  PAYMENT_FIXED_COLUMN_KEYS,
  PAYMENT_NON_EXPORT_COLUMN_KEYS,
  buildPaymentColumns
} from './paymentColumns';

defineOptions({ name: 'CrmFinancePayment' });

/** 可排序字段（后端无排序入参，这里只对当前页生效） */
const PAYMENT_SORT_FIELDS: CrmSortField[] = [
  { key: 'paymentNo', label: '系统编号' },
  { key: 'paymentDate', label: '回款日期' },
  { key: 'amount', label: '回款金额' },
  { key: 'method', label: '付款方式' },
  { key: 'status', label: '审批状态' }
];

const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const { hasAuth, hasRole } = useAuth();
const isSuper = hasRole(['superadmin', 'admin']);
const store = useCrmStore();

const rows = ref<CrmPayment[]>([]);
/** 批量导入向导 */
const importShow = ref(false);

const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const filters = ref<PaymentFilters>(createPaymentFilters());
const sortState = ref<CrmSortState>({ field: '', order: 'asc' });

const customerOptions = ref<CrmPickerOption[]>([]);
const userOptions = ref<CrmPickerOption[]>([]);
const orderOptions = ref<FinanceOrderOption[]>([]);
const customerLoading = ref(false);
const optionFailed = ref(false);
const advancedShow = ref(false);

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
    const res = await crmPaymentApi.page({
      ...buildPaymentQuery(filters.value, { pageNum: page.value, pageSize: pageSize.value }),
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
  filters.value = createPaymentFilters();
  page.value = 1;
  loadData().catch(() => undefined);
}

/** 高级搜索面板回填 */
function handleAdvancedSearch(next: PaymentFilters): void {
  filters.value = next;
  handleSearch();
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
const editingPayment = ref<CrmPayment | null>(null);
const submitting = ref(false);

function openCreate(): void {
  editingPayment.value = null;
  formShow.value = true;
}

async function submitForm(payload: CrmPaymentCmd): Promise<void> {
  submitting.value = true;
  try {
    if (payload.id) {
      await crmPaymentApi.update(payload);
      message.success('回款单已更新');
    } else {
      await crmPaymentApi.create(payload);
      message.success('回款单已创建');
    }
    formShow.value = false;
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡，不重复弹一次。
  } finally {
    submitting.value = false;
  }
}

function handleRemove(row: CrmPayment): void {
  dialog.warning({
    title: '删除回款单',
    content: `确认删除回款单「${row.paymentNo}」？已提交审批的回款单不允许删除。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmPaymentApi.remove(row.id);
        message.success('回款单已删除');
        store.bump();
      } catch {
        // 20261026-chenweihua：请求层已冒泡。
      }
    }
  });
}

/* ---------------- 更多操作（勾选行生效） ---------------- */

/**
 * 置顶动作（BP-14）。
 *
 * 20261105-chenweihua：底栏「置顶记录」与行内「置顶」是同一个动作，
 * 逻辑放在 {@link useCrmTop} 里共用。
 */
const topActions = useCrmTop({ domain: 'payment', label: '回款单', onWrite: () => store.bump() });

const moreOptions = computed(() => {
  const options: { label: string; key: string }[] = [];
  // 20261027-chenweihua：原型底栏「更多操作⌄」的下拉项是「置顶记录 / 删除记录」。
  // 20261105-chenweihua（BP-14）：后端补了 is_top 标记列，「置顶记录」接上真接口。
  if (hasAuth(PAYMENT_PERMS.edit.code)) options.push({ label: '置顶记录', key: 'top' });
  if (hasAuth(PAYMENT_PERMS.remove.code)) options.push({ label: '删除记录', key: 'remove' });
  if (hasAuth(PAYMENT_PERMS.submit.code)) options.push({ label: '提交审批', key: 'submit' });
  if (hasAuth(PAYMENT_PERMS.approve.code)) {
    options.push({ label: '审批通过', key: 'approve' });
    options.push({ label: '审批否决', key: 'reject' });
  }
  return options;
});

/** 勾选行里可执行该动作的那些（已出审批结果的单据不能再改判） */
function selectedRows(): CrmPayment[] {
  return rows.value.filter(row => checkedRowKeys.value.includes(row.id));
}

async function handleSubmitSelected(): Promise<void> {
  const targets = selectedRows().filter(row => !row.approvalId && row.status === 'approving');
  if (!targets.length) {
    message.warning('请勾选一张未提交审批的回款单');
    return;
  }
  // 20261027-chenweihua：并发提交而不是循环里 await ——
  // 循环里 await 会让第 N 张要等前 N-1 张跑完，用户以为页面卡住了。
  const results = await Promise.allSettled(targets.map(row => submitCrmPayment(row.id)));
  const failed = results.filter(result => result.status === 'rejected').length;
  if (failed) {
    message.warning(`已提交 ${targets.length - failed} 张，${failed} 张失败（原因见全局提示）`);
  } else {
    message.success(`已提交 ${targets.length} 张回款单审批`);
  }
  store.bump();
}

const {
  show: approveShow,
  result: approveResult,
  submitting: approveSubmitting,
  open: openApproveModal,
  submit: doApprove
} = useFinanceApprove(approveCrmPayment);

function openApprove(result: CrmApprovalAction, row: CrmPayment): void {
  openApproveModal(row.id, result);
}

async function submitApprove(remark: string): Promise<void> {
  await doApprove(remark);
  store.bump();
}

/** 审批通过 / 否决：对勾选行逐条处理 */
async function handleApproveSelected(result: CrmApprovalAction): Promise<void> {
  const targets = selectedRows().filter(row => row.status === 'approving' && Boolean(row.approvalId));
  if (!targets.length) {
    message.warning('请勾选一张审批中的回款单');
    return;
  }
  // 审批弹窗一次处理一张单据 —— 多张一起批需要后端批量审批接口（BP 包）
  openApprove(result, targets[0]);
}

/** 批量删除勾选的回款单 */
async function handleRemoveSelected(): Promise<void> {
  const targets = selectedRows();
  if (!targets.length) {
    message.warning('至少需选择 1 条数据');
    return;
  }
  dialog.warning({
    title: '删除回款单',
    content: `确认删除勾选的 ${targets.length} 张回款单？已提交审批的回款单不允许删除。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        // 20261027-chenweihua：并发删除而不是循环里 await ——
        // 循环里 await 会让第 N 张等前 N-1 张跑完，用户以为页面卡住了。
        const results = await Promise.allSettled(targets.map(row => crmPaymentApi.remove(row.id)));
        const failed = results.filter(result => result.status === 'rejected').length;
        if (failed) {
          message.warning(`已删除 ${targets.length - failed} 张，${failed} 张失败（原因见全局提示）`);
        } else {
          message.success(`已删除 ${targets.length} 张回款单`);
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
  if (key === 'top') {
    // 20261105-chenweihua（BP-14）：后端补了 is_top 标记列，「置顶记录」接上真接口。
    topActions.topSelected(checkedRowKeys.value);
    return;
  }
  if (key === 'remove') {
    handleRemoveSelected().catch(() => undefined);
    return;
  }
  if (key === 'submit') {
    handleSubmitSelected().catch(() => undefined);
    return;
  }
  if (key === 'approve') {
    handleApproveSelected('approved').catch(() => undefined);
    return;
  }
  if (key === 'reject') {
    handleApproveSelected('rejected').catch(() => undefined);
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

/* ---------------- 列 ---------------- */

const baseColumns = computed(() =>
  buildPaymentColumns(
    {
      onDetail: row => router.push({ path: '/crms/finance/payment/detail', query: { id: row.id } }),
      onRemove: hasAuth(PAYMENT_PERMS.remove.code) ? row => handleRemove(row) : undefined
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
  module: 'payment',
  list: 'list',
  defaultKeys: PAYMENT_DEFAULT_COLUMN_KEYS,
  fixedKeys: PAYMENT_FIXED_COLUMN_KEYS,
  selection: true,
  columnDefs: PAYMENT_COLUMN_DEFS
});

/**
 * 导出列：去掉后端还没有的列。
 * 20261027-chenweihua：`useCrmListColumns` 自带的 exportColumns 会把全部可见列都带上，
 * 而「回款期次」「逾期状态」在后端实体上没有属性，导出会多出两列空白 —— 这里自己算一份。
 */
const exportColumns = computed(() => {
  const visible = new Set(columnState.value.visible);
  return columnDefs.value
    .filter(def => visible.has(def.key) && !PAYMENT_NON_EXPORT_COLUMN_KEYS.includes(def.key))
    .map(def => ({ key: def.key, title: def.title }));
});

const rowKey = (row: CrmPayment): string => row.id;

/** 导出用的查询条件：后端按这个范围取数，导出的内容必须与列表看到的一致 */
const exportQuery = computed<Record<string, unknown>>(() => ({
  ...buildPaymentQuery(filters.value, { pageNum: 1, pageSize: 10 }),
  scope: financeScopeWithoutTabs(isSuper)
}));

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
  <CrmPageShell title="回款管理" description="登记客户回款并提交审批，审批通过后金额自动回写回款计划">
    <div class="crm-finance-payment__filter-row crm-filter-row">
      <NSpace :size="8" align="center" :wrap="true">
        <NInput
          :value="filters.keyword"
          placeholder="搜索关键词"
          clearable
          class="crm-finance-payment__item"
          @update:value="v => (filters.keyword = v)"
          @keyup:enter="handleSearch"
        />
        <NSelect
          :value="filters.status"
          :options="FINANCE_APPROVAL_STATUS_OPTIONS"
          clearable
          placeholder="审批状态"
          class="crm-finance-payment__item"
          @update:value="v => (filters.status = v)"
        />
        <NSelect
          :value="filters.overdueStatus"
          :options="FINANCE_OVERDUE_OPTIONS"
          placeholder="逾期状态"
          class="crm-finance-payment__item"
          @update:value="v => (filters.overdueStatus = v)"
        />
        <NSelect
          :value="filters.method"
          :options="FINANCE_PAYMENT_METHOD_OPTIONS"
          clearable
          placeholder="付款方式"
          class="crm-finance-payment__item"
          @update:value="v => (filters.method = v)"
        />
        <NDatePicker
          :formatted-value="filters.approveFinishRange"
          type="daterange"
          value-format="yyyy-MM-dd"
          class="crm-finance-payment__date"
          @update:formatted-value="v => (filters.approveFinishRange = v)"
        />
        <NButton type="primary" @click="handleSearch">查询</NButton>
        <NButton @click="handleReset">重置</NButton>
      </NSpace>
      <NButton text type="primary" class="crm-finance-payment__advanced" @click="advancedShow = true">高级搜索</NButton>
    </div>

    <NAlert type="info" :bordered="false" size="small" class="crm-finance-payment__tip">
      标灰的筛选位与列表里的「回款期次 / 逾期状态」两列，后端当前没有对应字段或查询入参（随 BP 包补齐），
      当前显示为「—」，不是漏做。排序只对当前页生效。
    </NAlert>

    <NAlert v-if="optionFailed" type="warning" :bordered="false" size="small" class="crm-finance-payment__tip">
      客户 / 订单 / 人员下拉数据加载失败，筛选与表单中的关联项暂时无法选择。
    </NAlert>

    <CrmListToolbar
      :column-state="columnState"
      :sort-state="sortState"
      module="payment"
      list="list"
      :query="exportQuery"
      :export-columns="exportColumns"
      export-file-name="回款管理"
      :column-defs="columnDefs"
      :sort-fields="PAYMENT_SORT_FIELDS"
      :default-column-keys="PAYMENT_DEFAULT_COLUMN_KEYS"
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
      :columns="columns as DataTableColumns<CrmPayment>"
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

    <CrmFinanceAdvancedSearchModal
      :show="advancedShow"
      :filters="filters"
      :user-options="userOptions"
      :dept-options="deptOptions"
      @update:show="v => (advancedShow = v)"
      @search="handleAdvancedSearch"
      @reset="handleReset"
    />

    <PaymentFormModal
      :show="formShow"
      :payment="editingPayment"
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
    <CrmImportWizard :show="importShow" module="payment" @update:show="v => (importShow = v)" @imported="loadData" />
  </CrmPageShell>
</template>

<style scoped>
.crm-finance-payment__filter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.crm-finance-payment__advanced {
  white-space: nowrap;
}

.crm-finance-payment__item {
  width: 170px;
}

.crm-finance-payment__date {
  width: 260px;
}

.crm-finance-payment__tip {
  margin-bottom: 12px;
}
</style>
