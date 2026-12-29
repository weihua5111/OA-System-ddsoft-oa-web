<script setup lang="ts">
// 20261229-chenweihua：报表中心 · 超预算与预算外费用清单（RPT-05）。
// 口径：kind=OVER 取超预算标记行（柔性放行/超预算），kind=OUT 取预算外明细；两类分开统计，不混算。
import { computed, h, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NSelect, NSpin } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { BudgetScope, OverBudgetRow } from '@/types/api/expense-control';
import ExpBadge from '../../../components/ExpBadge.vue';
import {
  BUDGET_SCOPE_LABEL,
  CONTROL_MODE_LABEL,
  CONTROL_MODE_TONE,
  USAGE_STATUS_LABEL,
  USAGE_STATUS_TONE
} from '../../../components/labels';
import { type CsvColumn, downloadCsv, fileStamp } from '../../../components/csv';
import { useExpenseMeta } from '../../../components/use-expense-meta';
import { demoMode } from '../../../demo/mode';
import { errorMessageOf, expenseDataSource, pickDefaultPeriodId } from '../../../adapter';
import { EXPENSE_ROUTES, formatAmount, formatMoney } from '../../../ai-native/semantic';

type KindFilter = 'ALL' | 'OVER' | 'OUT';

const route = useRoute();
const router = useRouter();
const { periods, periodOptions, deptOptions, subjectOptions, loadMeta } = useExpenseMeta();

const loading = ref(true);
const error = ref('');
const rows = ref<OverBudgetRow[]>([]);
const periodId = ref('');
const deptId = ref<string | null>(null);
const subjectId = ref<string | null>(null);
const kindFilter = ref<KindFilter>('ALL');

const kindOptions = [
  { label: '全部（超预算 + 预算外）', value: 'ALL' },
  { label: '仅超预算（柔性放行）', value: 'OVER' },
  { label: '仅预算外费用', value: 'OUT' }
];
const currentPeriod = computed(() => periods.value.find(p => p.id === periodId.value) ?? null);
const stats = computed(() => {
  const over = rows.value.filter(r => r.kind === 'OVER');
  const out = rows.value.filter(r => r.kind === 'OUT');
  return {
    overCount: over.length,
    outCount: out.length,
    overSum: over.reduce((s, r) => s + r.overAmount, 0),
    outSum: out.reduce((s, r) => s + r.amount, 0),
    totalAmount: rows.value.reduce((s, r) => s + r.amount, 0)
  };
});

function scopeParamOf(kind: KindFilter): BudgetScope | undefined {
  if (kind === 'OVER') return 'IN_BUDGET';
  if (kind === 'OUT') return 'OUT_OF_BUDGET';
  return undefined;
}

function openUsage(row: OverBudgetRow): void {
  router
    .push({ path: EXPENSE_ROUTES.usage, query: { keyword: row.usageCode, periodId: periodId.value } })
    .catch(() => undefined);
}

const columns: DataTableColumns<OverBudgetRow> = [
  {
    title: '标记',
    key: 'kind',
    width: 92,
    render: row =>
      h(ExpBadge, { text: row.kind === 'OUT' ? '预算外' : '超预算', tone: row.kind === 'OUT' ? 'warning' : 'error' })
  },
  { title: '使用单号', key: 'usageCode', width: 138, fixed: 'left' },
  { title: '事由', key: 'usageTitle', minWidth: 170, ellipsis: { tooltip: true } },
  { title: '部门', key: 'deptName', width: 104, ellipsis: { tooltip: true } },
  { title: '科目', key: 'subjectName', width: 150, ellipsis: { tooltip: true } },
  {
    title: '金额',
    key: 'amount',
    width: 108,
    align: 'right',
    render: row => h('span', { class: 'ec-num' }, formatAmount(row.amount))
  },
  {
    title: '超额金额',
    key: 'overAmount',
    width: 108,
    align: 'right',
    render: row => h('span', { class: row.overAmount > 0 ? 'ec-num is-bad' : 'ec-num' }, formatAmount(row.overAmount))
  },
  { title: '原因', key: 'reason', minWidth: 160, ellipsis: { tooltip: true }, render: row => row.reason || '—' },
  {
    title: '控制模式',
    key: 'controlMode',
    width: 96,
    render: row => h(ExpBadge, { text: CONTROL_MODE_LABEL[row.controlMode], tone: CONTROL_MODE_TONE[row.controlMode] })
  },
  { title: '处理方式', key: 'handling', minWidth: 150, ellipsis: { tooltip: true } },
  { title: '发生日期', key: 'occurDate', width: 100 },
  {
    title: '状态',
    key: 'status',
    width: 86,
    render: row => h(ExpBadge, { text: USAGE_STATUS_LABEL[row.status], tone: USAGE_STATUS_TONE[row.status] })
  },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    fixed: 'right',
    render: row =>
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openUsage(row) },
        { default: () => '查看使用单' }
      )
  }
];

const exportColumns: CsvColumn<OverBudgetRow>[] = [
  { label: '标记', format: row => (row.kind === 'OUT' ? '预算外' : '超预算') },
  { key: 'usageCode', label: '使用单号' },
  { key: 'usageTitle', label: '事由' },
  { key: 'deptName', label: '部门' },
  { key: 'subjectName', label: '科目' },
  { label: '金额', format: row => row.amount.toFixed(2) },
  { label: '超额金额', format: row => row.overAmount.toFixed(2) },
  { key: 'reason', label: '原因' },
  { label: '控制模式', format: row => CONTROL_MODE_LABEL[row.controlMode] },
  { key: 'handling', label: '处理方式' },
  { key: 'occurDate', label: '发生日期' },
  { label: '状态', format: row => USAGE_STATUS_LABEL[row.status] },
  { label: '预算属性', format: row => BUDGET_SCOPE_LABEL[row.budgetScope] }
];

async function load(): Promise<void> {
  if (!periodId.value) return;
  loading.value = true;
  error.value = '';
  try {
    rows.value = await expenseDataSource.listOverAndOutBudget({
      periodId: periodId.value,
      deptId: deptId.value || undefined,
      subjectId: subjectId.value || undefined,
      budgetScope: scopeParamOf(kindFilter.value)
    });
  } catch (err) {
    error.value = errorMessageOf(err, '加载超预算与预算外清单失败');
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

function doPrint(): void {
  window.print();
}
function exportCsv(): void {
  downloadCsv(
    `超预算与预算外清单-RPT-05-${currentPeriod.value?.name ?? '期间'}-${fileStamp()}.csv`,
    exportColumns,
    rows.value
  );
}

watch([deptId, subjectId, kindFilter], () => {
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
    if (typeof q.deptId === 'string') deptId.value = q.deptId || null;
    if (typeof q.subjectId === 'string') subjectId.value = q.subjectId || null;
    if (q.kind === 'OVER' || q.kind === 'OUT') kindFilter.value = q.kind;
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
        <NSelect v-model:value="kindFilter" :options="kindOptions" style="width: 190px" size="small" />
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
        超预算：
        <b>{{ stats.overCount }} 笔 · 超额 {{ formatMoney(stats.overSum) }}</b>
      </span>
      <span>
        预算外：
        <b>{{ stats.outCount }} 笔 · 金额 {{ formatMoney(stats.outSum) }}</b>
      </span>
      <span>
        涉及金额合计：
        <b>{{ formatMoney(stats.totalAmount) }}</b>
      </span>
      <span class="ec-muted">口径：超预算金额 = max(0, 已用 + 占用 − 总额度)；预算外不扣减预算额度、单独统计</span>
    </div>

    <div v-if="loading" class="state no-print"><NSpin size="small" description="正在加载超预算与预算外清单…" /></div>
    <div v-else-if="error" class="state err no-print" role="alert">
      <p>{{ error }}</p>
      <NButton size="small" @click="load">重试</NButton>
    </div>
    <div v-else-if="!rows.length" class="state">
      <NEmpty description="所选筛选条件下没有超预算或预算外费用记录" />
    </div>
    <NDataTable
      v-else
      :columns="columns"
      :data="rows"
      :row-key="(row: OverBudgetRow) => row.id"
      :pagination="{ pageSize: 15 }"
      :scroll-x="1620"
      size="small"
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
:deep(.ec-num.is-bad) {
  color: var(--ec-error);
  font-weight: 600;
}
</style>
