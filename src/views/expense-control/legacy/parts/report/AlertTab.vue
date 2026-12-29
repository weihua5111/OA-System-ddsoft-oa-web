<script setup lang="ts">
// 20261229-chenweihua：报表中心 · 预警清单（RPT-06）：阈值预警/超限预警、确认处理、穿透预算执行一览表。
import { computed, h, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NPopconfirm, NSelect, NSpin } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { ExpenseAlert } from '@/types/api/expense-control';
import ExpBadge from '../../../components/ExpBadge.vue';
import {
  ALERT_LEVEL_LABEL,
  ALERT_LEVEL_TONE,
  ALERT_STATUS_LABEL,
  ALERT_STATUS_TONE,
  CONTROL_MODE_LABEL,
  CONTROL_MODE_TONE,
  fmtDate
} from '../../../components/labels';
import { type CsvColumn, downloadCsv, fileStamp } from '../../../components/csv';
import { useExpenseMeta } from '../../../components/use-expense-meta';
import { demoMode } from '../../../demo/mode';
import { errorMessageOf, expenseDataSource, pickDefaultPeriodId } from '../../../adapter';
import { EXPENSE_ROUTES, formatPercent } from '../../../ai-native/semantic';

const route = useRoute();
const router = useRouter();
const { periods, periodOptions, deptOptions, loadMeta } = useExpenseMeta();

const loading = ref(true);
const busy = ref(false);
const error = ref('');
const rows = ref<ExpenseAlert[]>([]);
const periodId = ref('');
const deptId = ref<string | null>(null);
const levelFilter = ref<'ALL' | 'WARN' | 'OVER'>('ALL');
const statusFilter = ref<'ALL' | 'PENDING' | 'ACKED'>('ALL');

const levelOptions = [
  { label: '全部级别', value: 'ALL' },
  { label: ALERT_LEVEL_LABEL.WARN, value: 'WARN' },
  { label: ALERT_LEVEL_LABEL.OVER, value: 'OVER' }
];
const statusOptions = [
  { label: '全部处理状态', value: 'ALL' },
  { label: ALERT_STATUS_LABEL.PENDING, value: 'PENDING' },
  { label: ALERT_STATUS_LABEL.ACKED, value: 'ACKED' }
];

const currentPeriod = computed(() => periods.value.find(p => p.id === periodId.value) ?? null);
const stats = computed(() => ({
  total: rows.value.length,
  pending: rows.value.filter(a => a.status === 'PENDING').length,
  over: rows.value.filter(a => a.level === 'OVER').length,
  warn: rows.value.filter(a => a.level === 'WARN').length
}));

function openBudgetRow(row: ExpenseAlert): void {
  router
    .push({
      path: EXPENSE_ROUTES.ledger,
      query: { periodId: row.periodId, deptId: row.deptId, subjectId: row.subjectId }
    })
    .catch(() => undefined);
}

async function ackOne(row: ExpenseAlert): Promise<void> {
  busy.value = true;
  error.value = '';
  try {
    await expenseDataSource.ackAlert(row.id);
    await load();
  } catch (err) {
    error.value = errorMessageOf(err, '确认处理预警失败');
  } finally {
    busy.value = false;
  }
}

const columns = computed<DataTableColumns<ExpenseAlert>>(() => [
  {
    title: '预算行',
    key: 'budget',
    minWidth: 200,
    fixed: 'left',
    render: row =>
      h('div', { class: 'budget-cell' }, [
        h('span', { class: 'budget-name' }, `${row.deptName} · ${row.subjectName}`),
        row.controlMode
          ? h(ExpBadge, { text: CONTROL_MODE_LABEL[row.controlMode], tone: CONTROL_MODE_TONE[row.controlMode] })
          : null
      ])
  },
  { title: '期间', key: 'periodName', width: 100 },
  {
    title: '当前执行率',
    key: 'executionRate',
    width: 116,
    align: 'right',
    render: row =>
      h(ExpBadge, { text: formatPercent(row.executionRate), tone: row.level === 'OVER' ? 'error' : 'warning' })
  },
  {
    title: '阈值',
    key: 'threshold',
    width: 80,
    align: 'right',
    render: row => h('span', { class: 'ec-num' }, `${row.threshold}%`)
  },
  {
    title: '级别',
    key: 'level',
    width: 100,
    render: row => h(ExpBadge, { text: ALERT_LEVEL_LABEL[row.level], tone: ALERT_LEVEL_TONE[row.level] })
  },
  { title: '触发时间', key: 'createdAt', width: 136, render: row => fmtDate(row.createdAt) },
  {
    title: '处理状态',
    key: 'status',
    width: 100,
    render: row => h(ExpBadge, { text: ALERT_STATUS_LABEL[row.status], tone: ALERT_STATUS_TONE[row.status] })
  },
  {
    title: '处理人 / 时间',
    key: 'acked',
    width: 170,
    render: row => (row.status === 'ACKED' ? `${row.ackedBy || '—'} · ${fmtDate(row.ackedAt)}` : '—')
  },
  {
    title: '操作',
    key: 'actions',
    width: 190,
    fixed: 'right',
    render: row =>
      h('div', { class: 'ec-row-actions' }, [
        row.status === 'PENDING'
          ? h(
              NPopconfirm,
              { positiveText: '确认处理', negativeText: '取消', onPositiveClick: () => ackOne(row) },
              {
                trigger: () =>
                  h(
                    NButton,
                    { size: 'tiny', quaternary: true, type: 'success', disabled: busy.value },
                    { default: () => '确认处理' }
                  ),
                default: () =>
                  '确认处理后将标记为「已处理」并从未处理预警数中移除，但预算执行率与预警历史保留，确认处理？'
              }
            )
          : null,
        h(
          NButton,
          { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openBudgetRow(row) },
          { default: () => '查看预算行' }
        )
      ])
  }
]);

const exportColumns: CsvColumn<ExpenseAlert>[] = [
  { key: 'deptName', label: '部门' },
  { key: 'subjectName', label: '费用科目' },
  { key: 'periodName', label: '期间' },
  { label: '当前执行率(%)', format: row => row.executionRate.toFixed(2) },
  { label: '阈值(%)', format: row => String(row.threshold) },
  { label: '级别', format: row => ALERT_LEVEL_LABEL[row.level] },
  { key: 'createdAt', label: '触发时间' },
  { label: '处理状态', format: row => ALERT_STATUS_LABEL[row.status] },
  { label: '处理人', format: row => row.ackedBy ?? '' },
  { label: '处理时间', format: row => row.ackedAt ?? '' }
];

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  try {
    rows.value = await expenseDataSource.listAlerts({
      periodId: periodId.value || undefined,
      deptId: deptId.value || undefined,
      level: levelFilter.value === 'ALL' ? undefined : levelFilter.value,
      status: statusFilter.value === 'ALL' ? undefined : statusFilter.value
    });
  } catch (err) {
    error.value = errorMessageOf(err, '加载预警清单失败');
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

function doPrint(): void {
  window.print();
}
function exportCsv(): void {
  downloadCsv(`预警清单-RPT-06-${currentPeriod.value?.name ?? '期间'}-${fileStamp()}.csv`, exportColumns, rows.value);
}

watch([deptId, levelFilter, statusFilter], () => {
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
        <NSelect v-model:value="levelFilter" :options="levelOptions" style="width: 130px" size="small" />
        <NSelect v-model:value="statusFilter" :options="statusOptions" style="width: 136px" size="small" />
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
        预警总数：
        <b>{{ stats.total }}</b>
      </span>
      <span>
        待处理：
        <b>{{ stats.pending }}</b>
      </span>
      <span>
        阈值预警：
        <b>{{ stats.warn }}</b>
      </span>
      <span>
        超限预警：
        <b>{{ stats.over }}</b>
      </span>
      <span class="ec-muted">口径：执行率 ≥ 阈值的预算行触发预警；预警数统计未处理预警</span>
    </div>

    <div v-if="error" class="state err no-print" role="alert">
      <p>{{ error }}</p>
      <NButton size="small" @click="load">重试</NButton>
    </div>
    <div v-else-if="loading" class="state no-print"><NSpin size="small" description="正在加载预警清单…" /></div>
    <div v-else-if="!rows.length" class="state">
      <NEmpty description="所选筛选条件下没有预警记录" />
    </div>
    <NDataTable
      v-else
      :columns="columns"
      :data="rows"
      :row-key="(row: ExpenseAlert) => row.id"
      :pagination="{ pageSize: 15 }"
      :scroll-x="1320"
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
:deep(.budget-cell) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
:deep(.budget-name) {
  font-weight: 500;
  color: var(--ec-text);
}
:deep(.ec-row-actions) {
  display: flex;
  flex-wrap: nowrap;
  gap: 2px;
  align-items: center;
}
</style>
