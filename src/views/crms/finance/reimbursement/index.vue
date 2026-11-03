<script setup lang="ts">
/**
 * 全部报销单（结构级 1:1 对齐原型《全部报销单》）
 *
 * 20261027-chenweihua：这一页的结构逐项照原型抄，差异都写在这里：
 *
 * <p><b>页签</b>：我的报销单 / 全部报销单 / 下属报销单。
 *
 * <p><b>筛选行</b>：搜索关键词 / 提交时间 / 审批状态 / 报销人员 / 报销部门 / 查询 / 重置。
 * 这五个筛选位后端**全部支持**（报销单有 applicant_id 与 dept_id 两列）。
 *
 * <p><b>工具栏</b>：添加 / 导入 / 导出 …… 排序 / 列表。
 * 「全选 / 反选 / 更多操作⌄」在**底栏**（{@link CrmListFooter}），不在工具栏。
 * 「提交审批 / 审批通过 / 审批否决」原来在行内，原型行内只有「详情 / 删除」，挪到「更多操作」。
 *
 * <p><b>列</b>：报销单号 / 报销金额 / 报销人员 / 报销部门 / 提交时间 / 审批状态 / 备注信息 / 操作。
 *
 * <p><b>行内动作</b>：详情 / 删除。
 *
 * <p><b>已知差距</b>：「报销部门」列在前端按人员目录反查成部门名，导出时只有 dept_id（BP 包补冗余列）。
 * 排序只能对当前页生效（后端列表接口没有排序入参）。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  approveCrmReimbursement,
  crmExpenseApi,
  crmReimbursementApi,
  submitCrmReimbursement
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
import type { CrmApprovalAction, CrmReimbursement, CrmReimbursementCmd } from '@/types/api/crms';
import { fetchCrmUserOptions } from '@/views/crms/utils/crm-picker';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { REIMBURSEMENT_PERMS } from '@/views/crms/finance/perms';
import { FINANCE_APPROVAL_STATUS_OPTIONS, buildFinanceDeptOptions } from '@/views/crms/finance/components/financeDict';
import { buildReimbursementQuery, createReimbursementFilters } from '@/views/crms/finance/components/financeFilters';
import type { ReimbursementFilters } from '@/views/crms/finance/components/financeFilters';
import {
  FINANCE_SUBORDINATE_NOTE,
  buildFinanceScopeTabs,
  financeScopeOwnerId,
  financeScopeQuery
} from '@/views/crms/finance/components/financeScope';
import type { FinanceScopeTabKey } from '@/views/crms/finance/components/financeScope';
import FinanceApproveModal from '@/views/crms/finance/components/FinanceApproveModal.vue';
import ReimbursementFormModal from '@/views/crms/finance/components/ReimbursementFormModal.vue';
import { useFinanceApprove } from '@/views/crms/finance/components/useFinanceApprove';
import type { CrmSortField, CrmSortState } from '@/views/crms/components/CrmSortPopover.vue';
import { crmScrollX } from '@/views/crms/utils/column';
import {
  REIMBURSEMENT_COLUMN_DEFS,
  REIMBURSEMENT_DEFAULT_COLUMN_KEYS,
  REIMBURSEMENT_FIXED_COLUMN_KEYS,
  REIMBURSEMENT_NON_EXPORT_COLUMN_KEYS,
  buildReimbursementColumns
} from './reimbursementColumns';

defineOptions({ name: 'CrmFinanceReimbursement' });

/** 可排序字段（后端无排序入参，这里只对当前页生效） */
const REIMBURSEMENT_SORT_FIELDS: CrmSortField[] = [
  { key: 'reimbursementNo', label: '报销单号' },
  { key: 'applyTime', label: '提交时间' },
  { key: 'amount', label: '报销金额' },
  { key: 'status', label: '审批状态' }
];

const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const { hasAuth, hasRole } = useAuth();
const authStore = useAuthStore();
const store = useCrmStore();

const isSuper = hasRole(['superadmin', 'admin']);

const rows = ref<CrmReimbursement[]>([]);
/** 批量导入向导 */
const importShow = ref(false);

const total = ref(0);
const loading = ref(false);
const page = ref(1);
const pageSize = ref(10);
const checkedRowKeys = ref<string[]>([]);
const filters = ref<ReimbursementFilters>(createReimbursementFilters());
const sortState = ref<CrmSortState>({ field: '', order: 'asc' });

const userOptions = ref<CrmPickerOption[]>([]);
const expenseOptions = ref<CrmPickerOption[]>([]);
const expenseAmounts = ref<Record<string, number>>({});
const optionFailed = ref(false);

/** 原型页签：我的报销单 / 全部报销单 / 下属报销单 */
const scopeTabs = computed(() =>
  buildFinanceScopeTabs({ mine: '我的报销单', all: '全部报销单', subordinate: '下属报销单' }, isSuper)
);
const activeTab = ref<FinanceScopeTabKey>('mine');

/** 当前登录人 id（归属过滤用） */
const currentUserId = computed(() => {
  const userId = authStore.userInfo.user?.userId;
  return userId === undefined || userId === null ? undefined : String(userId);
});

/** 申请人 → 部门：报销单表没有部门名称冗余列，只能借人员目录反查 */
const deptNameByUserId = computed(() => {
  const map = new Map<string, string>();
  userOptions.value.forEach(item => {
    if (item.deptName) map.set(item.value, item.deptName);
  });
  return map;
});

const deptOptions = computed(() => buildFinanceDeptOptions(userOptions.value));

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const query = buildReimbursementQuery(filters.value, { pageNum: page.value, pageSize: pageSize.value });
    // 20261027-chenweihua：页签决定归属过滤 —— 报销单按 applicant_id 过滤，不是 owner_id
    const scopeOwnerId = financeScopeOwnerId(activeTab.value, currentUserId.value);
    if (scopeOwnerId) query.applicantId = scopeOwnerId;
    // 20261030-chenweihua（BP-11）：页签口径显式传给后端 ——
    // 「下属」按 dept_id 收敛，「全部」超管可见全量（前端与后端各写一份口径迟早分叉）
    query.scope = financeScopeQuery(activeTab.value);
    const res = await crmReimbursementApi.page({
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

function handleSearch(): void {
  page.value = 1;
  loadData().catch(() => undefined);
}

function handleReset(): void {
  filters.value = createReimbursementFilters();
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
const editingReimbursement = ref<CrmReimbursement | null>(null);
const submitting = ref(false);

function openCreate(): void {
  editingReimbursement.value = null;
  formShow.value = true;
}

async function submitForm(payload: CrmReimbursementCmd): Promise<void> {
  submitting.value = true;
  try {
    if (payload.id) {
      await crmReimbursementApi.update(payload);
      message.success('报销单已更新');
    } else {
      await crmReimbursementApi.create(payload);
      message.success('报销单已提交');
    }
    formShow.value = false;
    store.bump();
  } catch {
    // 20261026-chenweihua：请求层已冒泡，不重复弹一次。
  } finally {
    submitting.value = false;
  }
}

function handleRemove(row: CrmReimbursement): void {
  dialog.warning({
    title: '删除报销单',
    content: `确认删除报销单「${row.reimbursementNo}」？已提交审批的报销单不允许删除。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await crmReimbursementApi.remove(row.id);
        message.success('报销单已删除');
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
  if (hasAuth(REIMBURSEMENT_PERMS.remove.code)) options.push({ label: '删除记录', key: 'remove' });
  if (hasAuth(REIMBURSEMENT_PERMS.submit.code)) options.push({ label: '提交审批', key: 'submit' });
  if (hasAuth(REIMBURSEMENT_PERMS.approve.code)) {
    options.push({ label: '审批通过', key: 'approve' });
    options.push({ label: '审批否决', key: 'reject' });
  }
  return options;
});

function selectedRows(): CrmReimbursement[] {
  return rows.value.filter(row => checkedRowKeys.value.includes(row.id));
}

async function handleSubmitSelected(): Promise<void> {
  const targets = selectedRows().filter(row => !row.approvalId && row.status === 'approving');
  if (!targets.length) {
    message.warning('请勾选一张未提交审批的报销单');
    return;
  }
  // 20261027-chenweihua：并发提交而不是循环里 await ——
  // 循环里 await 会让第 N 张要等前 N-1 张跑完，用户以为页面卡住了。
  const results = await Promise.allSettled(targets.map(row => submitCrmReimbursement(row.id)));
  const failed = results.filter(result => result.status === 'rejected').length;
  if (failed) {
    message.warning(`已提交 ${targets.length - failed} 张，${failed} 张失败（原因见全局提示）`);
  } else {
    message.success(`已提交 ${targets.length} 张报销单审批`);
  }
  store.bump();
}

const {
  show: approveShow,
  result: approveResult,
  submitting: approveSubmitting,
  open: openApproveModal,
  submit: doApprove
} = useFinanceApprove(approveCrmReimbursement);

async function submitApprove(remark: string): Promise<void> {
  await doApprove(remark);
  store.bump();
}

function handleApproveSelected(result: CrmApprovalAction): void {
  const targets = selectedRows().filter(row => row.status === 'approving' && Boolean(row.approvalId));
  if (!targets.length) {
    message.warning('请勾选一张审批中的报销单');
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

/** 批量删除勾选的报销单 */
async function handleRemoveSelected(): Promise<void> {
  const targets = rows.value.filter(row => checkedRowKeys.value.includes(row.id));
  if (!targets.length) {
    message.warning('至少需选择 1 条数据');
    return;
  }
  dialog.warning({
    title: '删除报销单',
    content: `确认删除勾选的 ${targets.length} 条报销单？`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        // 20261027-chenweihua：并发删除而不是循环里 await ——
        // 循环里 await 会让第 N 条等前 N-1 条跑完，用户以为页面卡住了。
        const results = await Promise.allSettled(targets.map(row => crmReimbursementApi.remove(row.id)));
        const failed = results.filter(result => result.status === 'rejected').length;
        if (failed) {
          message.warning(`已删除 ${targets.length - failed} 条，${failed} 条失败（原因见全局提示）`);
        } else {
          message.success(`已删除 ${targets.length} 条报销单`);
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
  buildReimbursementColumns(
    {
      onDetail: row => router.push({ path: '/crms/finance/reimbursement/detail', query: { id: row.id } }),
      onRemove: hasAuth(REIMBURSEMENT_PERMS.remove.code) ? row => handleRemove(row) : undefined
    },
    { deptNameByUserId: deptNameByUserId.value }
  )
);

const {
  columns,
  defs: columnDefs,
  state: columnState
} = useCrmListColumns({
  baseColumns,
  module: 'reimbursement',
  list: 'list',
  defaultKeys: REIMBURSEMENT_DEFAULT_COLUMN_KEYS,
  fixedKeys: REIMBURSEMENT_FIXED_COLUMN_KEYS,
  selection: true,
  columnDefs: REIMBURSEMENT_COLUMN_DEFS
});

/** 导出列：去掉后端还没有的列（「报销部门」导出来只有 dept_id） */
const exportColumns = computed(() => {
  const visible = new Set(columnState.value.visible);
  return columnDefs.value
    .filter(def => visible.has(def.key) && !REIMBURSEMENT_NON_EXPORT_COLUMN_KEYS.includes(def.key))
    .map(def => ({ key: def.key, title: def.title }));
});

/** 导出用的查询条件：后端按这个范围取数，导出的内容必须与列表看到的一致 */
const exportQuery = computed<Record<string, unknown>>(() => {
  const query = buildReimbursementQuery(filters.value, { pageNum: 1, pageSize: 10 });
  const scopeOwnerId = financeScopeOwnerId(activeTab.value, currentUserId.value);
  if (scopeOwnerId) query.applicantId = scopeOwnerId;
  // 20261030-chenweihua（BP-11）：页签口径显式传给后端 ——
  // 「下属」按 dept_id 收敛，「全部」超管可见全量（前端与后端各写一份口径迟早分叉）
  query.scope = financeScopeQuery(activeTab.value);
  return { ...query };
});

const rowKey = (row: CrmReimbursement): string => row.id;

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
  fetchCrmUserOptions()
    .then(list => {
      userOptions.value = list;
    })
    .catch(() => {
      optionFailed.value = true;
    });
  crmExpenseApi
    .list({ status: 'unreimbursed' })
    .then(list => {
      expenseOptions.value = list.map(item => ({
        label: item.expenseNo,
        value: item.id,
        name: item.customerName ?? ''
      }));
      const amounts: Record<string, number> = {};
      list.forEach(item => {
        amounts[item.id] = item.amount;
      });
      expenseAmounts.value = amounts;
    })
    .catch(() => {
      optionFailed.value = true;
    });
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
  <CrmPageShell title="全部报销单" description="报销单提交审批后，通过时自动把关联费用置为已报销">
    <!-- 原型的一层页签 -->
    <NTabs :value="activeTab" type="line" class="crm-finance-reimbursement__tabs" @update:value="handleTabChange">
      <NTabPane v-for="tab in scopeTabs" :key="tab.value" :name="tab.value">
        <template #tab>{{ tab.label }}</template>
      </NTabPane>
    </NTabs>

    <NSpace :size="8" align="center" :wrap="true" class="crm-finance-reimbursement__filter">
      <NInput
        :value="filters.keyword"
        placeholder="搜索关键词"
        clearable
        class="crm-finance-reimbursement__item"
        @update:value="v => (filters.keyword = v)"
        @keyup:enter="handleSearch"
      />
      <NSelect
        :value="filters.status"
        :options="FINANCE_APPROVAL_STATUS_OPTIONS"
        clearable
        placeholder="审批状态"
        class="crm-finance-reimbursement__item"
        @update:value="v => (filters.status = v)"
      />
      <NSelect
        :value="filters.applicantId"
        :options="userOptions"
        filterable
        clearable
        placeholder="报销人员"
        class="crm-finance-reimbursement__item"
        @update:value="v => (filters.applicantId = v)"
      />
      <NSelect
        :value="filters.deptId"
        :options="deptOptions"
        clearable
        placeholder="报销部门"
        class="crm-finance-reimbursement__item"
        @update:value="v => (filters.deptId = v)"
      />
      <NDatePicker
        :formatted-value="filters.dateRange"
        type="daterange"
        value-format="yyyy-MM-dd"
        clearable
        class="crm-finance-reimbursement__date"
        @update:formatted-value="v => (filters.dateRange = v)"
      />
      <NButton type="primary" @click="handleSearch">查询</NButton>
      <NButton @click="handleReset">重置</NButton>
    </NSpace>

    <NAlert type="info" :bordered="false" size="small" class="crm-finance-reimbursement__tip">
      「报销部门」列在页面上按人员目录反查成部门名（导出时只有部门 id，随 BP 包补冗余列）。 排序只对当前页生效。{{
        FINANCE_SUBORDINATE_NOTE
      }}
    </NAlert>

    <NAlert v-if="optionFailed" type="warning" :bordered="false" size="small" class="crm-finance-reimbursement__tip">
      人员 / 费用下拉数据加载失败，筛选与表单中的关联项暂时无法选择。
    </NAlert>

    <CrmListToolbar
      :column-state="columnState"
      :sort-state="sortState"
      module="reimbursement"
      list="list"
      :query="exportQuery"
      :export-columns="exportColumns"
      export-file-name="全部报销单"
      :column-defs="columnDefs"
      :sort-fields="REIMBURSEMENT_SORT_FIELDS"
      :default-column-keys="REIMBURSEMENT_DEFAULT_COLUMN_KEYS"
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
      :columns="columns as DataTableColumns<CrmReimbursement>"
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

    <ReimbursementFormModal
      :show="formShow"
      :reimbursement="editingReimbursement"
      :expense-options="expenseOptions"
      :expense-amounts="expenseAmounts"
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
    <CrmImportWizard
      :show="importShow"
      module="reimbursement"
      @update:show="v => (importShow = v)"
      @imported="loadData"
    />
  </CrmPageShell>
</template>

<style scoped>
.crm-finance-reimbursement__tabs {
  margin-bottom: 12px;
}

.crm-finance-reimbursement__filter {
  margin-bottom: 12px;
}

.crm-finance-reimbursement__item {
  width: 170px;
}

.crm-finance-reimbursement__date {
  width: 260px;
}

.crm-finance-reimbursement__tip {
  margin-bottom: 12px;
}
</style>
