<script setup lang="ts">
// 20261229-chenweihua：预算编制页（部门 × 科目 × 期间，月度分解、草稿→提交→审批生效、导入导出、额度账）。
// 口径：列表数值由 adapter 从使用明细派生（占用/已用/可用），页面不另算；合计复用 semantic/metrics。
import { computed, h, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NPopconfirm, NSelect, NSpin } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { BudgetRow, BudgetStatus } from '@/types/api/expense-control';
import ExpPage from '../components/ExpPage.vue';
import ExpBadge from '../components/ExpBadge.vue';
import { BUDGET_STATUS_LABEL, BUDGET_STATUS_TONE, PERIOD_STATUS_LABEL } from '../components/labels';
import { type CsvColumn, downloadCsv, fileStamp } from '../components/csv';
import { useExpenseMeta } from '../components/use-expense-meta';
import { demoMode } from '../demo/mode';
import { errorMessageOf, expenseDataSource, pickDefaultPeriodId } from '../adapter';
import {
  EXPENSE_ROUTES,
  type ExpenseMetricSnapshot,
  buildExpensePageTask,
  computeExpenseMetrics,
  executionRateOf,
  formatAmount,
  formatMoney,
  formatPercent
} from '../ai-native/semantic';
import BudgetEditModal from './parts/BudgetEditModal.vue';
import BudgetImportModal from './parts/BudgetImportModal.vue';
import BudgetLogModal from './parts/BudgetLogModal.vue';

const route = useRoute();
const router = useRouter();
const { periods, depts, subjects, periodOptions, deptOptions, subjectOptions, loadMeta } = useExpenseMeta();

const loading = ref(true);
const error = ref('');
const rows = ref<BudgetRow[]>([]);
const periodId = ref('');
const deptId = ref<string | null>(null);
const subjectId = ref<string | null>(null);
const statusFilter = ref<'ALL' | BudgetStatus>('ALL');
const keyword = ref('');
const checkedRowKeys = ref<Array<string | number>>([]);
const showEdit = ref(false);
const showImport = ref(false);
const showLogs = ref(false);
const editing = ref<BudgetRow | null>(null);
const logTarget = ref<BudgetRow | null>(null);

const statusOptions = [
  { label: '全部状态', value: 'ALL' },
  { label: BUDGET_STATUS_LABEL.DRAFT, value: 'DRAFT' },
  { label: BUDGET_STATUS_LABEL.SUBMITTED, value: 'SUBMITTED' },
  { label: BUDGET_STATUS_LABEL.ACTIVE, value: 'ACTIVE' }
];

const currentPeriod = computed(() => periods.value.find(p => p.id === periodId.value) ?? null);
const periodClosed = computed(() => currentPeriod.value?.status === 'CLOSED');
const periodName = computed(() => currentPeriod.value?.name ?? '未选择期间');

const filteredRows = computed(() =>
  statusFilter.value === 'ALL' ? rows.value : rows.value.filter(r => r.status === statusFilter.value)
);
const metrics = computed<ExpenseMetricSnapshot>(() =>
  computeExpenseMetrics({
    budgets: filteredRows.value.map(r => ({
      budgetAmount: r.budgetAmount,
      adjustAmount: r.adjustAmount,
      committedAmount: r.committedAmount,
      usedAmount: r.usedAmount
    }))
  })
);
const selectedIds = computed(() => checkedRowKeys.value.map(String));
const selectedRows = computed(() => rows.value.filter(r => selectedIds.value.includes(r.id)));
const canSubmitSelected = computed(
  () => selectedRows.value.length > 0 && selectedRows.value.every(r => r.status === 'DRAFT')
);
const canApproveSelected = computed(
  () => selectedRows.value.length > 0 && selectedRows.value.every(r => r.status === 'SUBMITTED')
);

function rateTone(rate: number | null): 'success' | 'warning' | 'error' | 'default' {
  if (rate === null) return 'default';
  if (rate >= 100) return 'error';
  if (rate >= 80) return 'warning';
  return 'success';
}

const columns: DataTableColumns<BudgetRow> = [
  { title: '部门', key: 'deptName', width: 110, fixed: 'left', ellipsis: { tooltip: true } },
  { title: '费用科目', key: 'subjectName', width: 170, fixed: 'left', ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 86,
    render: row => h(ExpBadge, { text: BUDGET_STATUS_LABEL[row.status], tone: BUDGET_STATUS_TONE[row.status] })
  },
  {
    title: '预算额',
    key: 'budgetAmount',
    width: 118,
    align: 'right',
    render: row => h('span', { class: 'ec-num' }, formatAmount(row.budgetAmount))
  },
  {
    title: '调整额',
    key: 'adjustAmount',
    width: 108,
    align: 'right',
    render: row => h('span', { class: 'ec-num' }, formatAmount(row.adjustAmount))
  },
  {
    title: '总额度',
    key: 'totalAmount',
    width: 118,
    align: 'right',
    render: row => h('span', { class: 'ec-num' }, formatAmount(row.totalAmount))
  },
  {
    title: '占用',
    key: 'committedAmount',
    width: 108,
    align: 'right',
    render: row => h('span', { class: 'ec-num' }, formatAmount(row.committedAmount))
  },
  {
    title: '已用',
    key: 'usedAmount',
    width: 108,
    align: 'right',
    render: row => h('span', { class: 'ec-num' }, formatAmount(row.usedAmount))
  },
  {
    title: '可用',
    key: 'availableAmount',
    width: 112,
    align: 'right',
    render: row => h('span', { class: 'ec-num' }, formatAmount(row.availableAmount))
  },
  {
    title: '执行率',
    key: 'executionRate',
    width: 96,
    align: 'right',
    render: row => h(ExpBadge, { text: formatPercent(executionRateOf(row)), tone: rateTone(executionRateOf(row)) })
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: row => {
      const buttons = [] as ReturnType<typeof h>[];
      if (row.status === 'DRAFT') {
        buttons.push(
          h(
            NButton,
            { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEdit(row) },
            { default: () => '编辑' }
          )
        );
        buttons.push(
          h(
            NPopconfirm,
            { positiveText: '确认提交', negativeText: '取消', onPositiveClick: () => submitRows([row.id]) },
            {
              trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'success' }, { default: () => '提交' }),
              default: () => `提交「${row.deptName} / ${row.subjectName}」预算进入审批，提交后不可直接编辑，确认提交？`
            }
          )
        );
      }
      if (row.status === 'SUBMITTED') {
        buttons.push(
          h(
            NPopconfirm,
            { positiveText: '审批通过', negativeText: '取消', onPositiveClick: () => approveRows([row.id], 'APPROVE') },
            {
              trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'success' }, { default: () => '通过' }),
              default: () => `审批通过后「${row.deptName} / ${row.subjectName}」预算正式生效并计入总额度，确认通过？`
            }
          )
        );
        buttons.push(
          h(
            NPopconfirm,
            { positiveText: '确认驳回', negativeText: '取消', onPositiveClick: () => approveRows([row.id], 'REJECT') },
            {
              trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, { default: () => '驳回' }),
              default: () => '驳回后该预算行退回草稿状态，需重新编辑提交，确认驳回？'
            }
          )
        );
      }
      buttons.push(
        h(NButton, { size: 'tiny', quaternary: true, onClick: () => openLogs(row) }, { default: () => '流水' })
      );
      return h('div', { class: 'ec-row-actions' }, buttons);
    }
  }
];

const exportColumns: CsvColumn<BudgetRow>[] = [
  { key: 'deptName', label: '部门' },
  { key: 'subjectName', label: '费用科目' },
  { key: 'periodName', label: '期间' },
  { label: '状态', format: row => BUDGET_STATUS_LABEL[row.status] },
  { label: '预算额', format: row => row.budgetAmount.toFixed(2) },
  { label: '调整额', format: row => row.adjustAmount.toFixed(2) },
  { label: '总额度', format: row => row.totalAmount.toFixed(2) },
  { label: '占用', format: row => row.committedAmount.toFixed(2) },
  { label: '已用', format: row => row.usedAmount.toFixed(2) },
  { label: '可用', format: row => row.availableAmount.toFixed(2) },
  { label: '执行率(%)', format: row => (executionRateOf(row) === null ? '' : String(executionRateOf(row))) },
  ...Array.from({ length: 12 }, (_, index) => ({
    label: `${index + 1}月预算`,
    format: (row: BudgetRow) => (row.monthly[index] ?? 0).toFixed(2)
  }))
];

async function load(): Promise<void> {
  if (!periodId.value) return;
  loading.value = true;
  error.value = '';
  try {
    rows.value = await expenseDataSource.listBudgets({
      periodId: periodId.value,
      deptId: deptId.value || undefined,
      subjectId: subjectId.value || undefined,
      keyword: keyword.value.trim() || undefined
    });
    checkedRowKeys.value = checkedRowKeys.value.filter(key => rows.value.some(r => r.id === key));
  } catch (err) {
    error.value = errorMessageOf(err, '加载预算编制列表失败');
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

function openCreate(): void {
  editing.value = null;
  showEdit.value = true;
}
function openEdit(row: BudgetRow): void {
  editing.value = row;
  showEdit.value = true;
}
function openImport(): void {
  showImport.value = true;
}
function openLogs(row: BudgetRow): void {
  logTarget.value = row;
  showLogs.value = true;
}

async function submitRows(ids: string[]): Promise<void> {
  error.value = '';
  try {
    await expenseDataSource.submitBudgets(ids);
    await load();
  } catch (err) {
    error.value = errorMessageOf(err, '提交预算失败');
  }
}
async function approveRows(ids: string[], action: 'APPROVE' | 'REJECT'): Promise<void> {
  error.value = '';
  try {
    await expenseDataSource.approveBudgets(ids, action);
    await load();
  } catch (err) {
    error.value = errorMessageOf(err, '审批预算失败');
  }
}

function exportCsv(): void {
  downloadCsv(`预算编制-${periodName.value}-${fileStamp()}.csv`, exportColumns, filteredRows.value);
}
function goAi(prefix: '解读' | '分析' | '草稿'): void {
  router
    .push({
      path: EXPENSE_ROUTES.workspace,
      query: { task: buildExpensePageTask(prefix, EXPENSE_ROUTES.budget), from: EXPENSE_ROUTES.budget }
    })
    .catch(() => undefined);
}

watch([deptId, subjectId], () => {
  if (periodId.value) load();
});
watch(demoMode, () => {
  loadMeta().catch(() => undefined);
  load();
});

onMounted(async () => {
  try {
    await loadMeta();
    const fromQuery = String(route.query.periodId ?? '');
    periodId.value = periods.value.some(p => p.id === fromQuery) ? fromQuery : pickDefaultPeriodId(periods.value);
    await load();
  } catch (err) {
    error.value = errorMessageOf(err, '加载基础数据失败');
    loading.value = false;
  }
});
</script>

<template>
  <ExpPage
    title="预算编制"
    desc="按部门 × 费用科目 × 期间编制年度预算并分解到 12 个月；草稿保存 → 提交审批 → 生效计入额度账。已生效预算请到预算调整页发起调整单。"
  >
    <template #nav>
      <div class="ec-toolbar no-print">
        <NSelect
          v-model:value="periodId"
          :options="periodOptions"
          style="width: 180px"
          size="small"
          @update:value="load"
        />
        <NSelect
          v-model:value="deptId"
          :options="deptOptions"
          clearable
          filterable
          placeholder="全部部门"
          style="width: 140px"
          size="small"
        />
        <NSelect
          v-model:value="subjectId"
          :options="subjectOptions"
          clearable
          filterable
          placeholder="全部科目"
          style="width: 170px"
          size="small"
        />
        <NSelect v-model:value="statusFilter" :options="statusOptions" style="width: 120px" size="small" />
        <NInput
          v-model:value="keyword"
          clearable
          placeholder="搜索部门/科目"
          style="width: 160px"
          size="small"
          @keyup.enter="load"
        />
        <NButton size="small" @click="load">查询</NButton>
      </div>
    </template>
    <template #actions>
      <NButton size="small" @click="goAi('解读')">AI 解读</NButton>
      <NButton size="small" @click="goAi('分析')">AI 分析</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" :disabled="periodClosed" @click="openImport">导入预算</NButton>
      <NButton size="small" type="primary" :disabled="periodClosed" @click="openCreate">＋ 新增预算</NButton>
    </template>

    <div class="ec-summary-row no-print">
      <span>
        期间：
        <b>{{ periodName }}</b>
      </span>
      <span v-if="currentPeriod">
        状态：
        <b>{{ PERIOD_STATUS_LABEL[currentPeriod.status] }}</b>
      </span>
      <span>
        预算行：
        <b>{{ filteredRows.length }}</b>
      </span>
      <span>
        总额度：
        <b>{{ formatMoney(metrics.total) }}</b>
      </span>
      <span>
        占用：
        <b>{{ formatMoney(metrics.committed) }}</b>
      </span>
      <span>
        已用：
        <b>{{ formatMoney(metrics.used) }}</b>
      </span>
      <span>
        可用：
        <b>{{ formatMoney(metrics.available) }}</b>
      </span>
      <span>
        执行率：
        <b>{{ formatPercent(metrics.executionRate) }}</b>
      </span>
      <span v-if="periodClosed" class="ec-warn">该期间已关闭，不能新增、编辑、提交或审批预算。</span>
    </div>

    <div v-if="selectedIds.length" class="ec-panel batch-bar no-print">
      <span>
        已选
        <b>{{ selectedIds.length }}</b>
        行
      </span>
      <NPopconfirm @positive-click="submitRows(selectedIds)">
        <template #trigger>
          <NButton size="small" :disabled="!canSubmitSelected">批量提交</NButton>
        </template>
        仅草稿状态的预算行可以提交，确认提交所选 {{ selectedIds.length }} 行？
      </NPopconfirm>
      <NPopconfirm @positive-click="approveRows(selectedIds, 'APPROVE')">
        <template #trigger>
          <NButton size="small" type="success" :disabled="!canApproveSelected">批量通过</NButton>
        </template>
        仅待审批状态的预算行可以审批，确认通过所选 {{ selectedIds.length }} 行？
      </NPopconfirm>
      <NPopconfirm @positive-click="approveRows(selectedIds, 'REJECT')">
        <template #trigger>
          <NButton size="small" type="error" :disabled="!canApproveSelected">批量驳回</NButton>
        </template>
        驳回后所选 {{ selectedIds.length }} 行退回草稿，确认驳回？
      </NPopconfirm>
      <NButton size="small" quaternary @click="checkedRowKeys = []">取消选择</NButton>
    </div>

    <div v-if="error" class="ec-panel ec-state ec-error no-print" role="alert">
      <p>{{ error }}</p>
      <NButton size="small" @click="load">重试</NButton>
    </div>
    <div v-else-if="loading" class="ec-panel ec-state no-print">
      <NSpin size="small" description="正在加载预算编制数据…" />
    </div>
    <template v-else>
      <div v-if="!filteredRows.length" class="ec-panel ec-state">
        <NEmpty description="该期间暂无匹配的预算行，可点击「新增预算」或「导入预算」开始编制。" />
      </div>
      <NDataTable
        v-else
        v-model:checked-row-keys="checkedRowKeys"
        :columns="columns"
        :data="filteredRows"
        :row-key="(row: BudgetRow) => row.id"
        :pagination="{ pageSize: 20 }"
        :scroll-x="1460"
        size="small"
      />
    </template>

    <BudgetEditModal
      v-model:show="showEdit"
      :budget="editing"
      :period-id="periodId"
      :period-name="periodName"
      :depts="depts"
      :subjects="subjects"
      @saved="load"
    />
    <BudgetImportModal
      v-model:show="showImport"
      :period-id="periodId"
      :period-name="periodName"
      :depts="depts"
      :subjects="subjects"
      @imported="load"
    />
    <BudgetLogModal v-model:show="showLogs" :budget="logTarget" />
  </ExpPage>
</template>

<style scoped>
.ec-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 180px;
}
.ec-error p {
  margin: 0;
  color: var(--ec-error);
  font-size: 13px;
}
.batch-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  font-size: 12px;
}
.ec-warn {
  color: var(--ec-warning);
}
:deep(.ec-row-actions) {
  display: flex;
  flex-wrap: nowrap;
  gap: 2px;
  align-items: center;
}
</style>
