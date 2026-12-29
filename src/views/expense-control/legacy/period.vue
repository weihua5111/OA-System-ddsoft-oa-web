<script setup lang="ts">
// 20261229-chenweihua：预算期间维护（编制中 → 生效中 → 已关闭）。
// 状态流转：只有编制中可编辑/激活；只有生效中可关闭；同一年度只允许一个期间。
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NPopconfirm, NSpin } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { BudgetPeriod } from '@/types/api/expense-control';
import ExpPage from '../components/ExpPage.vue';
import ExpBadge from '../components/ExpBadge.vue';
import { PERIOD_STATUS_LABEL, PERIOD_STATUS_TONE, fmtDate } from '../components/labels';
import { errorMessageOf, expenseDataSource } from '../adapter';
import { EXPENSE_ROUTES, buildExpensePageTask } from '../ai-native/semantic';
import PeriodEditModal from './parts/PeriodEditModal.vue';

const router = useRouter();
const loading = ref(true);
const error = ref('');
const periods = ref<BudgetPeriod[]>([]);
const showModal = ref(false);
const editing = ref<BudgetPeriod | null>(null);

const activeCount = computed(() => periods.value.filter(p => p.status === 'ACTIVE').length);

const columns: DataTableColumns<BudgetPeriod> = [
  { title: '年度', key: 'year', width: 84 },
  { title: '期间名称', key: 'name', minWidth: 140 },
  { title: '开始日期', key: 'startDate', width: 116 },
  { title: '结束日期', key: 'endDate', width: 116 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row => h(ExpBadge, { text: PERIOD_STATUS_LABEL[row.status], tone: PERIOD_STATUS_TONE[row.status] })
  },
  { title: '备注', key: 'remark', minWidth: 150, ellipsis: { tooltip: true } },
  { title: '更新时间', key: 'updatedAt', width: 130, render: row => fmtDate(row.updatedAt) },
  {
    title: '操作',
    key: 'actions',
    width: 240,
    fixed: 'right',
    render: row =>
      h('div', { class: 'ec-row-actions' }, [
        row.status === 'DRAFT'
          ? h(
              NButton,
              { size: 'tiny', quaternary: true, type: 'primary', onClick: () => openEdit(row) },
              { default: () => '编辑' }
            )
          : null,
        row.status === 'DRAFT'
          ? h(
              NPopconfirm,
              { positiveText: '确认激活', negativeText: '取消', onPositiveClick: () => activate(row) },
              {
                trigger: () =>
                  h(NButton, { size: 'tiny', quaternary: true, type: 'success' }, { default: () => '激活' }),
                default: () =>
                  `激活「${row.name}」后进入生效状态，可开始办理预算与费用业务；同一年度只能有一个生效期间，确认激活？`
              }
            )
          : null,
        row.status === 'ACTIVE'
          ? h(
              NPopconfirm,
              { positiveText: '确认关闭', negativeText: '取消', onPositiveClick: () => close(row) },
              {
                trigger: () => h(NButton, { size: 'tiny', quaternary: true, type: 'error' }, { default: () => '关闭' }),
                default: () =>
                  `关闭「${row.name}」后将禁止该期间所有预算编制与费用变动（含调整单），且不可重新激活，确认关闭？`
              }
            )
          : null,
        h(
          NButton,
          {
            size: 'tiny',
            quaternary: true,
            onClick: () =>
              router.push({ path: EXPENSE_ROUTES.budget, query: { periodId: row.id } }).catch(() => undefined)
          },
          { default: () => '查看预算' }
        )
      ])
  }
];

function openCreate(): void {
  editing.value = null;
  showModal.value = true;
}
function openEdit(row: BudgetPeriod): void {
  editing.value = row;
  showModal.value = true;
}

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  try {
    periods.value = (await expenseDataSource.listPeriods()).sort((a, b) => b.year - a.year);
  } catch (err) {
    error.value = errorMessageOf(err, '加载预算期间失败');
  } finally {
    loading.value = false;
  }
}

async function activate(row: BudgetPeriod): Promise<void> {
  error.value = '';
  try {
    await expenseDataSource.activatePeriod(row.id);
    await load();
  } catch (err) {
    error.value = errorMessageOf(err, '激活预算期间失败');
  }
}
async function close(row: BudgetPeriod): Promise<void> {
  error.value = '';
  try {
    await expenseDataSource.closePeriod(row.id);
    await load();
  } catch (err) {
    error.value = errorMessageOf(err, '关闭预算期间失败');
  }
}

function goAi(): void {
  router
    .push({
      path: EXPENSE_ROUTES.workspace,
      query: { task: buildExpensePageTask('解读', EXPENSE_ROUTES.period), from: EXPENSE_ROUTES.period }
    })
    .catch(() => undefined);
}

onMounted(() => {
  load().catch(() => undefined);
});
</script>

<template>
  <ExpPage
    title="预算期间"
    desc="维护财年预算期间：编制中 → 生效中 → 已关闭。关闭后禁止任何预算与费用变动；同一年度只允许一个生效期间。"
  >
    <template #actions>
      <NButton size="small" class="no-print" @click="goAi">AI 本页解读</NButton>
      <NButton size="small" type="primary" class="no-print" @click="openCreate">＋ 新增期间</NButton>
    </template>

    <div class="ec-summary-row no-print">
      <span>
        期间总数：
        <b>{{ periods.length }}</b>
      </span>
      <span>
        生效中：
        <b>{{ activeCount }}</b>
      </span>
      <span class="ec-muted">口径：关闭后该期间的历史预算与使用记录只读保留，不再接受新变动。</span>
    </div>

    <NAlert v-if="error" type="error" closable class="no-print" @close="error = ''">{{ error }}</NAlert>

    <div v-if="loading" class="ec-panel ec-state no-print"><NSpin size="small" description="正在加载预算期间…" /></div>
    <template v-else>
      <div v-if="!periods.length" class="ec-panel ec-state">
        <NEmpty description="暂无预算期间，点击右上角「新增期间」创建首个财年。">
          <template #extra>
            <NButton size="small" type="primary" @click="openCreate">新增期间</NButton>
          </template>
        </NEmpty>
      </div>
      <NDataTable
        v-else
        :columns="columns"
        :data="periods"
        :row-key="(row: BudgetPeriod) => row.id"
        :pagination="false"
        :scroll-x="1000"
        size="small"
      />
    </template>

    <PeriodEditModal v-model:show="showModal" :period="editing" @saved="load" />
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
:deep(.ec-row-actions) {
  display: flex;
  flex-wrap: nowrap;
  gap: 2px;
  align-items: center;
}
</style>
