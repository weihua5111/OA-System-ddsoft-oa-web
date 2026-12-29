<script setup lang="ts">
// 20261229-chenweihua：报表中心 · 预算调整台账（RPT-03）：期间/类型/状态筛选、导出、来源单据与审批留痕穿透。
import { computed, h, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NSelect, NSpin } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { AdjustStatus, AdjustType, BudgetAdjust } from '@/types/api/expense-control';
import ExpBadge from '../../../components/ExpBadge.vue';
import {
  ADJUST_STATUS_LABEL,
  ADJUST_STATUS_TONE,
  ADJUST_TYPE_LABEL,
  ADJUST_TYPE_TONE
} from '../../../components/labels';
import { type CsvColumn, downloadCsv, fileStamp } from '../../../components/csv';
import { useExpenseMeta } from '../../../components/use-expense-meta';
import { demoMode } from '../../../demo/mode';
import { errorMessageOf, expenseDataSource, pickDefaultPeriodId } from '../../../adapter';
import { EXPENSE_ROUTES, formatAmount, formatMoney } from '../../../ai-native/semantic';

const route = useRoute();
const router = useRouter();
const { periods, periodOptions, loadMeta } = useExpenseMeta();

const loading = ref(true);
const error = ref('');
const rows = ref<BudgetAdjust[]>([]);
const periodId = ref('');
const typeFilter = ref<'ALL' | AdjustType>('ALL');
const statusFilter = ref<'ALL' | AdjustStatus>('ALL');

const typeOptions = [
  { label: '全部类型', value: 'ALL' },
  { label: ADJUST_TYPE_LABEL.ADD, value: 'ADD' },
  { label: ADJUST_TYPE_LABEL.CUT, value: 'CUT' },
  { label: ADJUST_TYPE_LABEL.TRANSFER, value: 'TRANSFER' }
];
const statusOptions = [
  { label: '全部状态', value: 'ALL' },
  { label: ADJUST_STATUS_LABEL.DRAFT, value: 'DRAFT' },
  { label: ADJUST_STATUS_LABEL.PENDING, value: 'PENDING' },
  { label: ADJUST_STATUS_LABEL.APPROVED, value: 'APPROVED' },
  { label: ADJUST_STATUS_LABEL.REJECTED, value: 'REJECTED' },
  { label: ADJUST_STATUS_LABEL.CANCELLED, value: 'CANCELLED' }
];

const currentPeriod = computed(() => periods.value.find(p => p.id === periodId.value) ?? null);
const stats = computed(() => ({
  total: rows.value.length,
  approved: rows.value.filter(r => r.status === 'APPROVED').length,
  approvedAmount: rows.value.filter(r => r.status === 'APPROVED').reduce((s, r) => s + r.amount, 0),
  pending: rows.value.filter(r => r.status === 'PENDING').length
}));

function transferText(row: BudgetAdjust): string {
  if (row.type !== 'TRANSFER')
    return row.type === 'CUT'
      ? `调减：${row.deptName} / ${row.subjectName}`
      : `追加：${row.deptName} / ${row.subjectName}`;
  return `${row.fromDeptName || '—'}/${row.fromSubjectName || '—'} → ${row.deptName}/${row.subjectName}`;
}
function openSource(row: BudgetAdjust): void {
  if (!row.sourceBizNo) return;
  router
    .push({ path: EXPENSE_ROUTES.adjust, query: { keyword: row.sourceBizNo, periodId: row.periodId } })
    .catch(() => undefined);
}
function openApproval(row: BudgetAdjust): void {
  router
    .push({ path: EXPENSE_ROUTES.adjust, query: { keyword: row.code, periodId: row.periodId } })
    .catch(() => undefined);
}

const columns: DataTableColumns<BudgetAdjust> = [
  { title: '调整单号', key: 'code', width: 132, fixed: 'left' },
  {
    title: '类型',
    key: 'type',
    width: 76,
    render: row => h(ExpBadge, { text: ADJUST_TYPE_LABEL[row.type], tone: ADJUST_TYPE_TONE[row.type] })
  },
  {
    title: '转出 / 转入',
    key: 'transfer',
    minWidth: 230,
    ellipsis: { tooltip: true },
    render: row => transferText(row)
  },
  {
    title: '金额',
    key: 'amount',
    width: 112,
    align: 'right',
    render: row => h('span', { class: 'ec-num' }, formatAmount(row.amount))
  },
  { title: '原因', key: 'reason', minWidth: 170, ellipsis: { tooltip: true } },
  { title: '申请人', key: 'applicant', width: 88 },
  {
    title: '状态',
    key: 'status',
    width: 84,
    render: row => h(ExpBadge, { text: ADJUST_STATUS_LABEL[row.status], tone: ADJUST_STATUS_TONE[row.status] })
  },
  { title: '申请日期', key: 'applyDate', width: 100 },
  {
    title: '审批时间',
    key: 'approvedAt',
    width: 136,
    render: row => row.approvedAt || '—'
  },
  {
    title: '来源单据',
    key: 'sourceBizNo',
    width: 144,
    render: row =>
      row.sourceBizNo
        ? h(
            NButton,
            { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openSource(row) },
            { default: () => row.sourceBizNo }
          )
        : h('span', { class: 'ec-muted' }, '—')
  },
  {
    title: '操作',
    key: 'actions',
    width: 110,
    fixed: 'right',
    render: row =>
      h(
        NButton,
        { size: 'tiny', quaternary: true, onClick: () => openApproval(row) },
        { default: () => '查看单据/审批' }
      )
  }
];

const exportColumns: CsvColumn<BudgetAdjust>[] = [
  { key: 'code', label: '调整单号' },
  { label: '类型', format: row => ADJUST_TYPE_LABEL[row.type] },
  { label: '转出 / 转入', format: row => transferText(row) },
  { label: '金额', format: row => row.amount.toFixed(2) },
  { label: '原因', format: row => row.reason },
  { key: 'applicant', label: '申请人' },
  { label: '状态', format: row => ADJUST_STATUS_LABEL[row.status] },
  { key: 'applyDate', label: '申请日期' },
  { label: '审批人', format: row => row.approver ?? '' },
  { label: '审批时间', format: row => row.approvedAt ?? '' },
  { label: '来源单据', format: row => row.sourceBizNo ?? '' }
];

async function load(): Promise<void> {
  if (!periodId.value) return;
  loading.value = true;
  error.value = '';
  try {
    rows.value = await expenseDataSource.listAdjusts({
      periodId: periodId.value,
      type: typeFilter.value === 'ALL' ? undefined : typeFilter.value,
      status: statusFilter.value === 'ALL' ? undefined : statusFilter.value
    });
  } catch (err) {
    error.value = errorMessageOf(err, '加载预算调整台账失败');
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
    `预算调整台账-RPT-03-${currentPeriod.value?.name ?? '期间'}-${fileStamp()}.csv`,
    exportColumns,
    rows.value
  );
}

watch([typeFilter, statusFilter], () => {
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
        <NSelect v-model:value="typeFilter" :options="typeOptions" style="width: 112px" size="small" />
        <NSelect v-model:value="statusFilter" :options="statusOptions" style="width: 112px" size="small" />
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
        调整单：
        <b>{{ stats.total }}</b>
      </span>
      <span>
        已生效：
        <b>{{ stats.approved }} 单</b>
      </span>
      <span>
        已生效金额：
        <b>{{ formatMoney(stats.approvedAmount) }}</b>
      </span>
      <span>
        审批中：
        <b>{{ stats.pending }} 单</b>
      </span>
    </div>

    <div v-if="loading" class="state no-print"><NSpin size="small" description="正在加载预算调整台账…" /></div>
    <div v-else-if="error" class="state err no-print" role="alert">
      <p>{{ error }}</p>
      <NButton size="small" @click="load">重试</NButton>
    </div>
    <div v-else-if="!rows.length" class="state">
      <NEmpty description="所选期间没有匹配的预算调整单" />
    </div>
    <NDataTable
      v-else
      :columns="columns"
      :data="rows"
      :row-key="(row: BudgetAdjust) => row.id"
      :pagination="{ pageSize: 15 }"
      :scroll-x="1480"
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
</style>
