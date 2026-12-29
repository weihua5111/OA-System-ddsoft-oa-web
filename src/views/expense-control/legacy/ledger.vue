<script setup lang="ts">
// 20261229-chenweihua：预算执行一览表（RPT-01，核心）。
// 口径：分组 部门 → 科目 → 期间；列 预算额/调整额/总额度/占用/已用/可用/执行率/超预算/预算外 + 合计行；
//      合计与各列均来自 adapter 返回的 ExecutionOverviewResult（复用 semantic/metrics），页面不另算一套口径。
import { computed, h, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCheckbox, NDataTable, NEmpty, NSelect, NSpin } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { BudgetScope, ExecutionOverviewResult, ExecutionOverviewRow } from '@/types/api/expense-control';
import ExpPage from '../components/ExpPage.vue';
import ExpBadge from '../components/ExpBadge.vue';
import { PERIOD_STATUS_LABEL } from '../components/labels';
import { type CsvColumn, downloadCsv, fileStamp } from '../components/csv';
import { useExpenseMeta } from '../components/use-expense-meta';
import { demoMode } from '../demo/mode';
import { errorMessageOf, expenseDataSource, pickDefaultPeriodId } from '../adapter';
import {
  EXPENSE_ROUTES,
  buildExpensePageTask,
  executionRateOf,
  formatAmount,
  formatMoney,
  formatPercent,
  round2
} from '../ai-native/semantic';

interface LedgerRow extends ExecutionOverviewRow {
  key: string;
  rowKind: 'dept' | 'subject';
  children?: LedgerRow[];
}

const route = useRoute();
const router = useRouter();
const { periods, periodOptions, deptOptions, subjectOptions, loadMeta } = useExpenseMeta();

const loading = ref(true);
const error = ref('');
const result = ref<ExecutionOverviewResult | null>(null);
const periodId = ref('');
const deptId = ref<string | null>(null);
const subjectId = ref<string | null>(null);
const includeChildren = ref(true);
const budgetScope = ref<BudgetScope | 'ALL'>('ALL');
const expandedRowKeys = ref<Array<string | number>>([]);

const scopeOptions = [
  { label: '全部预算属性', value: 'ALL' },
  { label: '预算内（有预算额度）', value: 'IN_BUDGET' },
  { label: '预算外（含预算外费用）', value: 'OUT_OF_BUDGET' }
];
const currentPeriod = computed(() => periods.value.find(p => p.id === periodId.value) ?? null);
const rows = computed(() => result.value?.rows ?? []);
const totals = computed(() => result.value?.totals ?? null);

function rateTone(rate: number | null): 'success' | 'warning' | 'error' | 'default' {
  if (rate === null) return 'default';
  if (rate >= 100) return 'error';
  if (rate >= 80) return 'warning';
  return 'success';
}

const deptGroups = computed<LedgerRow[]>(() => {
  const map = new Map<string, LedgerRow & { children: LedgerRow[] }>();
  for (const row of rows.value) {
    let group = map.get(row.deptId);
    if (!group) {
      group = {
        key: `dept-${row.deptId}`,
        rowKind: 'dept',
        deptId: row.deptId,
        deptName: row.deptName,
        subjectId: '',
        subjectName: '部门合计',
        periodId: row.periodId,
        periodName: row.periodName,
        budgetAmount: 0,
        adjustAmount: 0,
        totalAmount: 0,
        committedAmount: 0,
        usedAmount: 0,
        availableAmount: 0,
        executionRate: null,
        overAmount: 0,
        outOfBudgetAmount: 0,
        status: row.status,
        children: []
      };
      map.set(row.deptId, group);
    }
    group.children.push({
      ...row,
      key: `sub-${row.deptId}-${row.subjectId}`,
      rowKind: 'subject'
    });
  }
  const list = Array.from(map.values()).map(group => {
    group.budgetAmount = round2(group.children.reduce((s, r) => s + r.budgetAmount, 0));
    group.adjustAmount = round2(group.children.reduce((s, r) => s + r.adjustAmount, 0));
    group.totalAmount = round2(group.children.reduce((s, r) => s + r.totalAmount, 0));
    group.committedAmount = round2(group.children.reduce((s, r) => s + r.committedAmount, 0));
    group.usedAmount = round2(group.children.reduce((s, r) => s + r.usedAmount, 0));
    group.availableAmount = round2(group.children.reduce((s, r) => s + r.availableAmount, 0));
    group.overAmount = round2(group.children.reduce((s, r) => s + r.overAmount, 0));
    group.outOfBudgetAmount = round2(group.children.reduce((s, r) => s + r.outOfBudgetAmount, 0));
    group.executionRate = executionRateOf(group);
    group.status = group.totalAmount > 0 ? 'ACTIVE' : 'NO_BUDGET';
    return group;
  });
  return list.sort((a, b) => a.deptId.localeCompare(b.deptId));
});

function amountCell(value: number, danger = false): ReturnType<typeof h> {
  return h('span', { class: danger && value > 0 ? 'ec-num is-bad' : 'ec-num' }, formatAmount(value));
}

function drillUsage(row: LedgerRow): void {
  router
    .push({
      path: EXPENSE_ROUTES.usage,
      query: { periodId: row.periodId, deptId: row.deptId, ...(row.subjectId ? { subjectId: row.subjectId } : {}) }
    })
    .catch(() => undefined);
}
function drillAdjust(row: LedgerRow): void {
  router
    .push({
      path: EXPENSE_ROUTES.adjust,
      query: { periodId: row.periodId, deptId: row.deptId, ...(row.subjectId ? { subjectId: row.subjectId } : {}) }
    })
    .catch(() => undefined);
}

const columns: DataTableColumns<LedgerRow> = [
  {
    title: '部门 / 科目',
    key: 'name',
    width: 230,
    fixed: 'left',
    render: row =>
      row.rowKind === 'dept'
        ? h('span', { class: 'dept-row-label' }, `${row.deptName}（部门小计）`)
        : h('span', { class: 'sub-row-label' }, row.subjectName)
  },
  { title: '期间', key: 'periodName', width: 96 },
  { title: '预算额', key: 'budgetAmount', width: 116, align: 'right', render: row => amountCell(row.budgetAmount) },
  { title: '调整额', key: 'adjustAmount', width: 108, align: 'right', render: row => amountCell(row.adjustAmount) },
  { title: '总额度', key: 'totalAmount', width: 116, align: 'right', render: row => amountCell(row.totalAmount) },
  { title: '占用', key: 'committedAmount', width: 108, align: 'right', render: row => amountCell(row.committedAmount) },
  { title: '已用', key: 'usedAmount', width: 108, align: 'right', render: row => amountCell(row.usedAmount) },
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
    render: row => h(ExpBadge, { text: formatPercent(row.executionRate), tone: rateTone(row.executionRate) })
  },
  {
    title: '超预算金额',
    key: 'overAmount',
    width: 112,
    align: 'right',
    render: row => amountCell(row.overAmount, true)
  },
  {
    title: '预算外金额',
    key: 'outOfBudgetAmount',
    width: 112,
    align: 'right',
    render: row => amountCell(row.outOfBudgetAmount)
  },
  {
    title: '操作',
    key: 'actions',
    width: 168,
    fixed: 'right',
    render: row =>
      h('div', { class: 'ec-row-actions' }, [
        h(
          NButton,
          { size: 'tiny', quaternary: true, type: 'primary', onClick: () => drillUsage(row) },
          { default: () => '使用明细' }
        ),
        h(NButton, { size: 'tiny', quaternary: true, onClick: () => drillAdjust(row) }, { default: () => '调整台账' })
      ])
  }
];

// 合计行（与页面顶部汇总、导出合计同源：均取 result.totals）
function summaryRow(): Record<string, { value: string }> {
  const t = totals.value;
  if (!t) return {};
  return {
    name: { value: '合计' },
    periodName: { value: currentPeriod.value?.name ?? '' },
    budgetAmount: { value: formatAmount(t.budgetAmount) },
    adjustAmount: { value: formatAmount(t.adjustAmount) },
    totalAmount: { value: formatAmount(t.totalAmount) },
    committedAmount: { value: formatAmount(t.committedAmount) },
    usedAmount: { value: formatAmount(t.usedAmount) },
    availableAmount: { value: formatAmount(t.availableAmount) },
    executionRate: { value: formatPercent(t.executionRate) },
    overAmount: { value: formatAmount(t.overAmount) },
    outOfBudgetAmount: { value: formatAmount(t.outOfBudgetAmount) },
    actions: { value: '' }
  };
}

const exportColumns: CsvColumn<ExecutionOverviewRow>[] = [
  { key: 'deptName', label: '部门' },
  { key: 'subjectName', label: '费用科目' },
  { key: 'periodName', label: '期间' },
  { label: '预算额', format: row => row.budgetAmount.toFixed(2) },
  { label: '调整额', format: row => row.adjustAmount.toFixed(2) },
  { label: '总额度', format: row => row.totalAmount.toFixed(2) },
  { label: '占用', format: row => row.committedAmount.toFixed(2) },
  { label: '已用', format: row => row.usedAmount.toFixed(2) },
  { label: '可用', format: row => row.availableAmount.toFixed(2) },
  { label: '执行率(%)', format: row => (row.executionRate === null ? '' : String(row.executionRate)) },
  { label: '超预算金额', format: row => row.overAmount.toFixed(2) },
  { label: '预算外金额', format: row => row.outOfBudgetAmount.toFixed(2) }
];

async function load(): Promise<void> {
  if (!periodId.value) return;
  loading.value = true;
  error.value = '';
  try {
    result.value = await expenseDataSource.getExecutionOverview({
      periodId: periodId.value,
      deptId: deptId.value || undefined,
      subjectId: subjectId.value || undefined,
      includeChildren: includeChildren.value,
      budgetScope: budgetScope.value
    });
    expandedRowKeys.value = deptGroups.value.map(g => g.key);
  } catch (err) {
    error.value = errorMessageOf(err, '加载预算执行一览表失败');
    result.value = null;
  } finally {
    loading.value = false;
  }
}

function exportCsv(): void {
  const list: ExecutionOverviewRow[] = [...rows.value];
  const t = totals.value;
  const totalRow: ExecutionOverviewRow | null = t
    ? {
        deptId: '',
        deptName: '合计',
        subjectId: '',
        subjectName: '',
        periodId: periodId.value,
        periodName: currentPeriod.value?.name ?? '',
        budgetAmount: t.budgetAmount,
        adjustAmount: t.adjustAmount,
        totalAmount: t.totalAmount,
        committedAmount: t.committedAmount,
        usedAmount: t.usedAmount,
        availableAmount: t.availableAmount,
        executionRate: t.executionRate,
        overAmount: t.overAmount,
        outOfBudgetAmount: t.outOfBudgetAmount,
        status: 'ACTIVE'
      }
    : null;
  if (totalRow) list.push(totalRow);
  downloadCsv(`预算执行一览表-${currentPeriod.value?.name ?? '期间'}-${fileStamp()}.csv`, exportColumns, list);
}
function doPrint(): void {
  window.print();
}
function goAi(prefix: '解读' | '分析' | '草稿'): void {
  router
    .push({
      path: EXPENSE_ROUTES.workspace,
      query: { task: buildExpensePageTask(prefix, EXPENSE_ROUTES.ledger), from: EXPENSE_ROUTES.ledger }
    })
    .catch(() => undefined);
}

watch([deptId, subjectId, includeChildren, budgetScope], () => {
  if (periodId.value) load();
});
watch(demoMode, () => {
  loadMeta().catch(() => undefined);
  load();
});

onMounted(async () => {
  try {
    await loadMeta();
    const q = route.query;
    const qp = String(q.periodId ?? '');
    periodId.value = periods.value.some(p => p.id === qp) ? qp : pickDefaultPeriodId(periods.value);
    deptId.value = typeof q.deptId === 'string' && q.deptId ? q.deptId : null;
    subjectId.value = typeof q.subjectId === 'string' && q.subjectId ? q.subjectId : null;
    await load();
  } catch (err) {
    error.value = errorMessageOf(err, '加载基础数据失败');
    loading.value = false;
  }
});
</script>

<template>
  <ExpPage
    title="预算执行一览表"
    desc="核心执行报表（RPT-01）：按部门 → 科目 → 期间分组查看预算额、调整额、总额度、占用、已用、可用、执行率、超预算金额、预算外金额与合计行；可下钻使用明细与调整台账。"
  >
    <template #nav>
      <div class="ec-toolbar no-print">
        <NSelect
          v-model:value="periodId"
          :options="periodOptions"
          style="width: 172px"
          size="small"
          @update:value="load"
        />
        <NSelect
          v-model:value="deptId"
          :options="deptOptions"
          clearable
          filterable
          placeholder="全部部门"
          style="width: 136px"
          size="small"
        />
        <NSelect
          v-model:value="subjectId"
          :options="subjectOptions"
          clearable
          filterable
          placeholder="全部科目"
          style="width: 164px"
          size="small"
        />
        <NSelect v-model:value="budgetScope" :options="scopeOptions" style="width: 168px" size="small" />
        <NCheckbox v-model:checked="includeChildren">含下级部门/科目</NCheckbox>
        <NButton size="small" @click="load">刷新</NButton>
      </div>
    </template>
    <template #actions>
      <NButton size="small" @click="goAi('解读')">AI 解读</NButton>
      <NButton size="small" @click="goAi('分析')">AI 分析</NButton>
      <NButton size="small" @click="goAi('草稿')">AI 报告草稿</NButton>
      <NButton size="small" class="no-print" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" class="no-print" @click="doPrint">打印</NButton>
    </template>

    <div v-if="totals" class="ec-summary-row">
      <span>
        期间：
        <b>{{ result?.periodName }}</b>
      </span>
      <span v-if="currentPeriod">
        状态：
        <b>{{ PERIOD_STATUS_LABEL[currentPeriod.status] }}</b>
      </span>
      <span>
        预算额：
        <b>{{ formatMoney(totals.budgetAmount) }}</b>
      </span>
      <span>
        调整额：
        <b>{{ formatMoney(totals.adjustAmount) }}</b>
      </span>
      <span>
        总额度：
        <b>{{ formatMoney(totals.totalAmount) }}</b>
      </span>
      <span>
        占用：
        <b>{{ formatMoney(totals.committedAmount) }}</b>
      </span>
      <span>
        已用：
        <b>{{ formatMoney(totals.usedAmount) }}</b>
      </span>
      <span>
        可用：
        <b>{{ formatMoney(totals.availableAmount) }}</b>
      </span>
      <span>
        执行率：
        <b>{{ formatPercent(totals.executionRate) }}</b>
      </span>
      <span>
        超预算：
        <b>{{ formatMoney(totals.overAmount) }}</b>
      </span>
      <span>
        预算外：
        <b>{{ formatMoney(totals.outOfBudgetAmount) }}</b>
      </span>
      <span class="ec-muted">口径：总额度 = 预算额 + 调整额；可用 = 总额度 − 占用 − 已用</span>
    </div>

    <div v-if="loading" class="ec-panel ec-state no-print">
      <NSpin size="small" description="正在汇总预算执行数据…" />
    </div>
    <div v-else-if="error" class="ec-panel ec-state ec-error no-print" role="alert">
      <p>{{ error }}</p>
      <NButton size="small" @click="load">重试</NButton>
    </div>
    <template v-else-if="result">
      <div v-if="!rows.length" class="ec-panel ec-state">
        <NEmpty description="当前筛选条件下没有生效预算或预算外费用数据，可调整期间/部门/科目/预算属性后重试。" />
      </div>
      <NDataTable
        v-else
        :columns="columns"
        :data="deptGroups"
        :row-key="(row: LedgerRow) => row.key"
        :expanded-row-keys="expandedRowKeys"
        :pagination="false"
        :scroll-x="1560"
        :max-height="620"
        size="small"
        :summary="summaryRow"
        summary-placement="bottom"
        @update:expanded-row-keys="(keys: Array<string | number>) => (expandedRowKeys = keys)"
      />
      <p class="foot-note no-print">
        生成时间：{{ result.generatedAt }} · 共 {{ rows.length }} 条预算行明细 · 合计行与顶部汇总同源（adapter :
        ExecutionOverviewResult.totals）
      </p>
    </template>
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
:deep(.ec-num.is-bad) {
  color: var(--ec-error);
  font-weight: 600;
}
:deep(.dept-row-label) {
  font-weight: 600;
  color: var(--ec-text);
}
:deep(.sub-row-label) {
  color: var(--ec-text-2);
}
:deep(.ec-row-actions) {
  display: flex;
  flex-wrap: nowrap;
  gap: 2px;
  align-items: center;
}
:deep(.n-data-table-summary) {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}
</style>
