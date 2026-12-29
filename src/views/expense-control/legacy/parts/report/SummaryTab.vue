<script setup lang="ts">
// 20261229-chenweihua：报表中心 · 预算编制汇总表（RPT-02）：部门 × 科目 × 12 个月 + 年度合计 + 合计行。
import { computed, h, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { NButton, NCheckbox, NDataTable, NEmpty, NSelect, NSpin } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { BudgetSummaryRow } from '@/types/api/expense-control';
import ExpBadge from '../../../components/ExpBadge.vue';
import { BUDGET_STATUS_LABEL, BUDGET_STATUS_TONE } from '../../../components/labels';
import { type CsvColumn, downloadCsv, fileStamp } from '../../../components/csv';
import { useExpenseMeta } from '../../../components/use-expense-meta';
import { demoMode } from '../../../demo/mode';
import { errorMessageOf, expenseDataSource, pickDefaultPeriodId } from '../../../adapter';
import { formatAmount, formatMoney, round2 } from '../../../ai-native/semantic';

const route = useRoute();
const { periods, periodOptions, deptOptions, subjectOptions, loadMeta } = useExpenseMeta();

const loading = ref(true);
const error = ref('');
const rows = ref<BudgetSummaryRow[]>([]);
const periodId = ref('');
const deptId = ref<string | null>(null);
const subjectId = ref<string | null>(null);
const includeChildren = ref(true);

const currentPeriod = computed(() => periods.value.find(p => p.id === periodId.value) ?? null);
const totals = computed(() => {
  const months = Array.from({ length: 12 }, (_, index) =>
    round2(rows.value.reduce((s, r) => s + (r.months[index] ?? 0), 0))
  );
  return {
    months,
    annualTotal: round2(rows.value.reduce((s, r) => s + r.annualTotal, 0)),
    adjustAmount: round2(rows.value.reduce((s, r) => s + r.adjustAmount, 0)),
    totalAmount: round2(rows.value.reduce((s, r) => s + r.totalAmount, 0))
  };
});
const monthlyMismatch = computed(
  () => rows.value.filter(r => Math.abs(round2(r.months.reduce((s, v) => s + v, 0)) - r.annualTotal) > 0.01).length
);

const columns = computed<DataTableColumns<BudgetSummaryRow>>(() => [
  { title: '部门', key: 'deptName', width: 110, fixed: 'left', ellipsis: { tooltip: true } },
  { title: '费用科目', key: 'subjectName', width: 160, fixed: 'left', ellipsis: { tooltip: true } },
  ...Array.from({ length: 12 }, (_, index) => ({
    title: `${index + 1}月`,
    key: `m${index + 1}`,
    width: 92,
    align: 'right' as const,
    render: (row: BudgetSummaryRow) => h('span', { class: 'ec-num' }, formatAmount(row.months[index] ?? 0))
  })),
  {
    title: '年度合计',
    key: 'annualTotal',
    width: 112,
    align: 'right',
    render: row => h('span', { class: 'ec-num' }, formatAmount(row.annualTotal))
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
    width: 112,
    align: 'right',
    render: row => h('span', { class: 'ec-num' }, formatAmount(row.totalAmount))
  },
  {
    title: '状态',
    key: 'status',
    width: 86,
    fixed: 'right',
    render: row => h(ExpBadge, { text: BUDGET_STATUS_LABEL[row.status], tone: BUDGET_STATUS_TONE[row.status] })
  }
]);

const exportColumns = computed<CsvColumn<BudgetSummaryRow>[]>(() => [
  { key: 'deptName', label: '部门' },
  { key: 'subjectName', label: '费用科目' },
  ...Array.from({ length: 12 }, (_, index) => ({
    label: `${index + 1}月`,
    format: (row: BudgetSummaryRow) => (row.months[index] ?? 0).toFixed(2)
  })),
  { label: '年度合计', format: row => row.annualTotal.toFixed(2) },
  { label: '调整额', format: row => row.adjustAmount.toFixed(2) },
  { label: '总额度', format: row => row.totalAmount.toFixed(2) },
  { label: '状态', format: row => BUDGET_STATUS_LABEL[row.status] }
]);

function summaryRow(): Record<string, { value: string }> {
  const t = totals.value;
  const result: Record<string, { value: string }> = {
    deptName: { value: '合计' },
    subjectName: { value: '' },
    annualTotal: { value: formatAmount(t.annualTotal) },
    adjustAmount: { value: formatAmount(t.adjustAmount) },
    totalAmount: { value: formatAmount(t.totalAmount) },
    status: { value: '' }
  };
  t.months.forEach((value, index) => {
    result[`m${index + 1}`] = { value: formatAmount(value) };
  });
  return result;
}

async function load(): Promise<void> {
  if (!periodId.value) return;
  loading.value = true;
  error.value = '';
  try {
    const result = await expenseDataSource.getBudgetSummary({
      periodId: periodId.value,
      deptId: deptId.value || undefined,
      subjectId: subjectId.value || undefined,
      includeChildren: includeChildren.value
    });
    rows.value = result.rows;
  } catch (err) {
    error.value = errorMessageOf(err, '加载预算编制汇总表失败');
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

function doPrint(): void {
  window.print();
}
function exportCsv(): void {
  const list = [...rows.value];
  const t = totals.value;
  list.push({
    deptId: '',
    deptName: '合计',
    subjectId: '',
    subjectName: '',
    months: t.months,
    annualTotal: t.annualTotal,
    adjustAmount: t.adjustAmount,
    totalAmount: t.totalAmount,
    status: 'ACTIVE'
  });
  downloadCsv(
    `预算编制汇总表-RPT-02-${currentPeriod.value?.name ?? '期间'}-${fileStamp()}.csv`,
    exportColumns.value,
    list
  );
}

watch([deptId, subjectId, includeChildren], () => {
  if (periodId.value) load();
});
watch(demoMode, () => {
  loadMeta().catch(() => undefined);
  load();
});

onMounted(async () => {
  try {
    await loadMeta();
    const qp = String(route.query.periodId ?? '');
    periodId.value = periods.value.some(p => p.id === qp) ? qp : pickDefaultPeriodId(periods.value);
    if (typeof route.query.deptId === 'string') deptId.value = route.query.deptId || null;
    if (typeof route.query.subjectId === 'string') subjectId.value = route.query.subjectId || null;
    await load();
  } catch (err) {
    error.value = errorMessageOf(err, '加载基础数据失败');
    loading.value = false;
  }
});
</script>

<template>
  <div class="tab-body">
    <div class="tab-bar no-print">
      <div class="ec-toolbar">
        <NSelect
          v-model:value="periodId"
          :options="periodOptions"
          style="width: 170px"
          size="small"
          @update:value="load"
        />
        <NSelect
          v-model:value="deptId"
          :options="deptOptions"
          clearable
          filterable
          placeholder="全部部门"
          style="width: 132px"
          size="small"
        />
        <NSelect
          v-model:value="subjectId"
          :options="subjectOptions"
          clearable
          filterable
          placeholder="全部科目"
          style="width: 160px"
          size="small"
        />
        <NCheckbox v-model:checked="includeChildren">含下级部门/科目</NCheckbox>
      </div>
      <div class="tab-actions no-print">
        <NButton size="small" @click="exportCsv">导出 CSV</NButton>
        <NButton size="small" @click="doPrint">打印</NButton>
      </div>
    </div>

    <div class="ec-summary-row">
      <span>
        期间：
        <b>{{ currentPeriod?.name ?? '—' }}</b>
      </span>
      <span>
        预算行：
        <b>{{ rows.length }}</b>
      </span>
      <span>
        年度合计：
        <b>{{ formatMoney(totals.annualTotal) }}</b>
      </span>
      <span>
        调整额：
        <b>{{ formatMoney(totals.adjustAmount) }}</b>
      </span>
      <span>
        总额度：
        <b>{{ formatMoney(totals.totalAmount) }}</b>
      </span>
      <span v-if="monthlyMismatch > 0" class="is-bad">
        注意：{{ monthlyMismatch }} 行月度合计与年度合计不一致，请到预算编制页核对。
      </span>
    </div>

    <div v-if="loading" class="state no-print"><NSpin size="small" description="正在加载预算编制汇总表…" /></div>
    <div v-else-if="error" class="state err no-print" role="alert">
      <p>{{ error }}</p>
      <NButton size="small" @click="load">重试</NButton>
    </div>
    <div v-else-if="!rows.length" class="state">
      <NEmpty description="所选期间/部门/科目暂无预算编制数据" />
    </div>
    <NDataTable
      v-else
      :columns="columns"
      :data="rows"
      :row-key="(row: BudgetSummaryRow) => `${row.deptId}-${row.subjectId}`"
      :pagination="false"
      :scroll-x="1900"
      :max-height="560"
      size="small"
      :summary="summaryRow"
      summary-placement="bottom"
    />
  </div>
</template>

<style scoped>
.tab-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.tab-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.tab-actions {
  display: flex;
  gap: 8px;
}
.state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 160px;
}
.err p {
  margin: 0;
  color: var(--ec-error);
  font-size: 13px;
}
.is-bad {
  color: var(--ec-error);
}
:deep(.n-data-table-summary) {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}
</style>
