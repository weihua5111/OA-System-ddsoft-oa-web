<script setup lang="ts">
// 20261229-chenweihua：费用使用台账（RPT-04）：使用明细、预算内/外与状态筛选、详情流水、流程穿透、预算试算。
import { computed, h, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NInput, NSelect, NSpin } from 'naive-ui';
import type { DataTableColumns, PaginationProps } from 'naive-ui';
import type {
  BudgetScope,
  ExpenseBizType,
  ExpenseUsage,
  ExpenseUsageStatus,
  UsageSourceType
} from '@/types/api/expense-control';
import ExpPage from '../components/ExpPage.vue';
import ExpBadge from '../components/ExpBadge.vue';
import {
  BIZ_TYPE_LABEL,
  BUDGET_SCOPE_LABEL,
  BUDGET_SCOPE_TONE,
  SOURCE_TYPE_LABEL,
  USAGE_STATUS_LABEL,
  USAGE_STATUS_TONE,
  selectOptionsOf
} from '../components/labels';
import { type CsvColumn, downloadCsv, fileStamp } from '../components/csv';
import { useExpenseMeta } from '../components/use-expense-meta';
import { demoMode } from '../demo/mode';
import { errorMessageOf, expenseDataSource, pickDefaultPeriodId } from '../adapter';
import { EXPENSE_ROUTES, buildExpensePageTask, formatAmount, formatMoney, round2 } from '../ai-native/semantic';
import UsageDetailDrawer from './parts/UsageDetailDrawer.vue';
import PrecheckModal from './parts/PrecheckModal.vue';
import type { PrecheckAdjustPayload } from './parts/types';

const route = useRoute();
const router = useRouter();
const { periods, depts, subjects, periodOptions, deptOptions, subjectOptions, loadMeta } = useExpenseMeta();

const loading = ref(true);
const error = ref('');
const rows = ref<ExpenseUsage[]>([]);
const periodId = ref('');
const deptId = ref<string | null>(null);
const subjectId = ref<string | null>(null);
const scopeFilter = ref<'ALL' | BudgetScope>('ALL');
const statusFilter = ref<'ALL' | ExpenseUsageStatus>('ALL');
const sourceFilter = ref<'ALL' | UsageSourceType>('ALL');
const bizFilter = ref<'ALL' | ExpenseBizType>('ALL');
const monthFilter = ref<'ALL' | string>('ALL');
const keyword = ref('');
const showDetail = ref(false);
const detailId = ref<string | null>(null);
const showPrecheck = ref(false);

const scopeOptions = [
  { label: '全部预算属性', value: 'ALL' },
  { label: '预算内', value: 'IN_BUDGET' },
  { label: '预算外', value: 'OUT_OF_BUDGET' }
];
const statusOptions = [
  { label: '全部状态', value: 'ALL' },
  { label: USAGE_STATUS_LABEL.OCCUPIED, value: 'OCCUPIED' },
  { label: USAGE_STATUS_LABEL.CONSUMED, value: 'CONSUMED' },
  { label: USAGE_STATUS_LABEL.RELEASED, value: 'RELEASED' }
];
const sourceOptions = [{ label: '全部来源', value: 'ALL' }, ...selectOptionsOf(SOURCE_TYPE_LABEL)];
const bizOptions = [{ label: '全部类型', value: 'ALL' }, ...selectOptionsOf(BIZ_TYPE_LABEL)];
const monthOptions = [
  { label: '全部月份', value: 'ALL' },
  ...Array.from({ length: 12 }, (_, i) => ({ label: `${i + 1} 月`, value: String(i + 1).padStart(2, '0') }))
];

const pagination = reactive<PaginationProps>({
  page: 1,
  pageSize: 15,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  onChange: (page: number) => {
    pagination.page = page;
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.pageSize = pageSize;
    pagination.page = 1;
  }
});

const monthRows = computed(() =>
  monthFilter.value === 'ALL' ? rows.value : rows.value.filter(u => u.occurDate.slice(5, 7) === monthFilter.value)
);
const summary = computed(() => {
  let inBudget = 0;
  let outBudget = 0;
  let occupied = 0;
  let consumed = 0;
  let released = 0;
  for (const u of monthRows.value) {
    for (const item of u.items) {
      if (item.status === 'RELEASED') {
        released = round2(released + item.amount);
      } else if (item.budgetScope === 'OUT_OF_BUDGET') {
        outBudget = round2(outBudget + item.amount);
        if (item.status === 'CONSUMED') consumed = round2(consumed + item.amount);
      } else {
        inBudget = round2(inBudget + item.amount);
        if (item.status === 'OCCUPIED') occupied = round2(occupied + item.amount);
        else if (item.status === 'CONSUMED') consumed = round2(consumed + item.amount);
      }
    }
  }
  return { count: monthRows.value.length, inBudget, outBudget, occupied, consumed, released };
});

function flowCell(row: ExpenseUsage): string {
  if (row.status === 'OCCUPIED') return `占用 ${formatAmount(row.amount)}`;
  if (row.status === 'CONSUMED') return `核销 ${formatAmount(row.amount)}`;
  return `释放 ${formatAmount(row.amount)}`;
}
function openDetail(row: ExpenseUsage): void {
  detailId.value = row.id;
  showDetail.value = true;
}
function openInstance(row: ExpenseUsage): void {
  const kw = row.flowInstanceId || row.bizNo || row.code;
  router.push({ path: EXPENSE_ROUTES.workflowInstances, query: { keyword: kw } }).catch(() => undefined);
}

const columns: DataTableColumns<ExpenseUsage> = [
  { title: '使用单号', key: 'code', width: 140, fixed: 'left' },
  {
    title: '来源',
    key: 'sourceType',
    width: 84,
    render: row =>
      h(ExpBadge, { text: SOURCE_TYPE_LABEL[row.sourceType], tone: row.sourceType === 'WORKFLOW' ? 'info' : 'default' })
  },
  {
    title: '流程实例 / 业务单号',
    key: 'biz',
    width: 150,
    render: row => h('span', { class: 'ec-num' }, row.flowInstanceId || row.bizNo || '—')
  },
  { title: '类型', key: 'bizType', width: 86, render: row => BIZ_TYPE_LABEL[row.bizType] },
  { title: '事由', key: 'title', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '申请人', key: 'applicant', width: 86 },
  { title: '部门', key: 'deptName', width: 104, ellipsis: { tooltip: true } },
  { title: '科目', key: 'subjectName', width: 150, ellipsis: { tooltip: true } },
  {
    title: '金额',
    key: 'amount',
    width: 110,
    align: 'right',
    render: row => h('span', { class: 'ec-num' }, formatAmount(row.amount))
  },
  {
    title: '预算属性',
    key: 'budgetScope',
    width: 92,
    render: row => h(ExpBadge, { text: BUDGET_SCOPE_LABEL[row.budgetScope], tone: BUDGET_SCOPE_TONE[row.budgetScope] })
  },
  {
    title: '状态',
    key: 'status',
    width: 92,
    render: row => h(ExpBadge, { text: USAGE_STATUS_LABEL[row.status], tone: USAGE_STATUS_TONE[row.status] })
  },
  { title: '发生日期', key: 'occurDate', width: 104 },
  {
    title: '占用 / 核销 / 释放',
    key: 'flow',
    width: 136,
    align: 'right',
    render: row => h('span', { class: 'ec-num' }, flowCell(row))
  },
  {
    title: '操作',
    key: 'actions',
    width: 176,
    fixed: 'right',
    render: row => {
      const buttons = [] as ReturnType<typeof h>[];
      buttons.push(
        h(
          NButton,
          { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openDetail(row) },
          { default: () => '详情' }
        )
      );
      if (row.sourceType === 'WORKFLOW' && row.flowInstanceId) {
        buttons.push(
          h(
            NButton,
            { size: 'tiny', quaternary: true, onClick: () => openInstance(row) },
            { default: () => '流程实例' }
          )
        );
      }
      return h('div', { class: 'ec-row-actions' }, buttons);
    }
  }
];

const exportColumns: CsvColumn<ExpenseUsage>[] = [
  { key: 'code', label: '使用单号' },
  { label: '来源', format: row => SOURCE_TYPE_LABEL[row.sourceType] },
  { label: '流程实例/业务单号', format: row => row.flowInstanceId ?? row.bizNo ?? '' },
  { label: '类型', format: row => BIZ_TYPE_LABEL[row.bizType] },
  { key: 'applicant', label: '申请人' },
  { key: 'deptName', label: '部门' },
  { key: 'subjectName', label: '科目' },
  { label: '金额', format: row => row.amount.toFixed(2) },
  { label: '预算属性', format: row => BUDGET_SCOPE_LABEL[row.budgetScope] },
  { label: '状态', format: row => USAGE_STATUS_LABEL[row.status] },
  { key: 'occurDate', label: '发生日期' },
  { label: '占用/核销/释放金额', format: row => flowCell(row) },
  { label: '超预算', format: row => (row.overBudget ? `是（${row.overAmount.toFixed(2)}）` : '否') },
  { label: '原因', format: row => row.reason ?? '' }
];

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  try {
    rows.value = await expenseDataSource.listUsages({
      periodId: periodId.value || undefined,
      deptId: deptId.value || undefined,
      subjectId: subjectId.value || undefined,
      budgetScope: scopeFilter.value === 'ALL' ? undefined : scopeFilter.value,
      status: statusFilter.value === 'ALL' ? undefined : statusFilter.value,
      sourceType: sourceFilter.value === 'ALL' ? undefined : sourceFilter.value,
      bizType: bizFilter.value === 'ALL' ? undefined : bizFilter.value,
      keyword: keyword.value.trim() || undefined
    });
    pagination.page = 1;
  } catch (err) {
    error.value = errorMessageOf(err, '加载费用使用台账失败');
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

function exportCsv(): void {
  downloadCsv(`费用使用明细-${fileStamp()}.csv`, exportColumns, monthRows.value);
}
function goAi(prefix: '解读' | '分析'): void {
  router
    .push({
      path: EXPENSE_ROUTES.workspace,
      query: { task: buildExpensePageTask(prefix, EXPENSE_ROUTES.usage), from: EXPENSE_ROUTES.usage }
    })
    .catch(() => undefined);
}
function onPrecheckAdjust(payload: PrecheckAdjustPayload): void {
  router
    .push({
      path: EXPENSE_ROUTES.adjust,
      query: {
        create: '1',
        periodId: payload.periodId,
        deptId: payload.deptId,
        subjectId: payload.subjectId,
        amount: String(payload.amount),
        reason: payload.reason
      }
    })
    .catch(() => undefined);
}

function applyQuery(): void {
  const q = route.query;
  if (typeof q.keyword === 'string') keyword.value = q.keyword;
  if (typeof q.periodId === 'string' && periods.value.some(p => p.id === q.periodId)) periodId.value = q.periodId;
  if (typeof q.deptId === 'string' && q.deptId) deptId.value = q.deptId;
  if (typeof q.subjectId === 'string' && q.subjectId) subjectId.value = q.subjectId;
  if (q.budgetScope === 'IN_BUDGET' || q.budgetScope === 'OUT_OF_BUDGET') scopeFilter.value = q.budgetScope;
  if (typeof q.month === 'string') monthFilter.value = q.month === 'ALL' ? 'ALL' : q.month.padStart(2, '0');
}

watch([deptId, subjectId, scopeFilter, statusFilter, sourceFilter, bizFilter, monthFilter], () => {
  if (periodId.value) load();
});
watch([keyword], () => {
  if (periodId.value) load();
});
watch(demoMode, () => {
  loadMeta().catch(() => undefined);
  load();
});
watch(
  () => route.query,
  () => {
    applyQuery();
    load();
  }
);

onMounted(async () => {
  try {
    await loadMeta();
    const q = route.query;
    const qp = String(q.periodId ?? '');
    periodId.value = periods.value.some(p => p.id === qp) ? qp : pickDefaultPeriodId(periods.value);
    applyQuery();
    await load();
  } catch (err) {
    error.value = errorMessageOf(err, '加载基础数据失败');
    loading.value = false;
  }
});
</script>

<template>
  <ExpPage
    title="费用使用台账"
    desc="统一记录来源流程实例与业务模块的费用使用：单号、科目、部门、金额、预算属性、状态与占用/核销/释放流水；支持预算内/外筛选、详情穿透与提交前预算试算。"
  >
    <template #nav>
      <div class="ec-toolbar no-print">
        <NSelect
          v-model:value="periodId"
          :options="periodOptions"
          style="width: 164px"
          size="small"
          @update:value="load"
        />
        <NSelect
          v-model:value="deptId"
          :options="deptOptions"
          clearable
          filterable
          placeholder="全部部门"
          style="width: 118px"
          size="small"
        />
        <NSelect
          v-model:value="subjectId"
          :options="subjectOptions"
          clearable
          filterable
          placeholder="全部科目"
          style="width: 144px"
          size="small"
        />
        <NSelect v-model:value="scopeFilter" :options="scopeOptions" style="width: 120px" size="small" />
        <NSelect v-model:value="statusFilter" :options="statusOptions" style="width: 108px" size="small" />
        <NSelect v-model:value="sourceFilter" :options="sourceOptions" style="width: 108px" size="small" />
        <NSelect v-model:value="bizFilter" :options="bizOptions" style="width: 108px" size="small" />
        <NSelect v-model:value="monthFilter" :options="monthOptions" style="width: 104px" size="small" />
        <NInput
          v-model:value="keyword"
          clearable
          placeholder="单号/事由/申请人/流程实例"
          style="width: 190px"
          size="small"
        />
      </div>
    </template>
    <template #actions>
      <NButton size="small" @click="goAi('解读')">AI 解读</NButton>
      <NButton size="small" @click="goAi('分析')">AI 分析</NButton>
      <NButton size="small" class="no-print" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" class="no-print" @click="router.push(EXPENSE_ROUTES.dashboard)">驾驶舱</NButton>
      <NButton size="small" type="primary" @click="showPrecheck = true">预算试算</NButton>
    </template>

    <div class="ec-summary-row no-print">
      <span>
        使用单：
        <b>{{ summary.count }}</b>
      </span>
      <span>
        预算内：
        <b>{{ formatMoney(summary.inBudget) }}</b>
      </span>
      <span>
        预算外：
        <b>{{ formatMoney(summary.outBudget) }}</b>
      </span>
      <span>
        占用中：
        <b>{{ formatMoney(summary.occupied) }}</b>
      </span>
      <span>
        已核销：
        <b>{{ formatMoney(summary.consumed) }}</b>
      </span>
      <span>
        已释放：
        <b>{{ formatMoney(summary.released) }}</b>
      </span>
      <span class="ec-muted">口径：预算外费用不扣减预算可用额度，单独统计；已释放金额已从占用中扣回</span>
    </div>

    <div v-if="loading" class="ec-panel ec-state no-print">
      <NSpin size="small" description="正在加载费用使用台账…" />
    </div>
    <div v-else-if="error" class="ec-panel ec-state ec-error no-print" role="alert">
      <p>{{ error }}</p>
      <NButton size="small" @click="load">重试</NButton>
    </div>
    <template v-else>
      <div v-if="!monthRows.length" class="ec-panel ec-state">
        <NEmpty description="当前筛选条件下没有费用使用记录，可清空关键字或切换预算属性/状态/月份后重试。" />
      </div>
      <NDataTable
        v-else
        :columns="columns"
        :data="monthRows"
        :row-key="(row: ExpenseUsage) => row.id"
        :pagination="pagination"
        :scroll-x="1640"
        :max-height="620"
        size="small"
      />
      <p class="foot-note no-print">
        共 {{ monthRows.length }} 条 · 金额单位：元 · 流程实例可跳转流程任务中心查看
        <span v-if="route.query.keyword">· 当前按关键字「{{ route.query.keyword }}」筛选</span>
      </p>
    </template>

    <UsageDetailDrawer v-model:show="showDetail" :usage-id="detailId" />
    <PrecheckModal
      v-model:show="showPrecheck"
      :periods="periods"
      :depts="depts"
      :subjects="subjects"
      @create-adjust="onPrecheckAdjust"
    />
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
.foot-note {
  margin: 0;
  font-size: 12px;
  color: var(--ec-muted);
}
:deep(.ec-row-actions) {
  display: flex;
  flex-wrap: nowrap;
  gap: 2px;
  align-items: center;
}
</style>
