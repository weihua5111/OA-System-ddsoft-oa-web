<script setup lang="ts">
// 20261229-chenweihua：预算额度账流水弹窗（append-only 变动流水，账实可核对）。
import { computed, h, ref, watch } from 'vue';
import { NButton, NDataTable, NEmpty, NModal, NSpace, NSpin } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { BudgetLog, BudgetLogType, BudgetRow } from '@/types/api/expense-control';
import { errorMessageOf, expenseDataSource } from '../../adapter';
import { formatAmount, formatMoney } from '../../ai-native/semantic';
import ExpBadge from '../../components/ExpBadge.vue';
import { type BadgeTone, fmtDate } from '../../components/labels';

const props = defineProps<{ show: boolean; budget: BudgetRow | null }>();
const emit = defineEmits<{ 'update:show': [value: boolean] }>();

const loading = ref(false);
const error = ref('');
const logs = ref<BudgetLog[]>([]);

const LOG_TYPE_LABEL: Record<BudgetLogType, string> = {
  COMPILE: '预算编制',
  ADJUST: '预算调整',
  COMMIT: '费用占用',
  CONFIRM: '费用核销',
  RELEASE: '费用释放'
};
const LOG_TYPE_TONE: Record<BudgetLogType, BadgeTone> = {
  COMPILE: 'primary',
  ADJUST: 'info',
  COMMIT: 'warning',
  CONFIRM: 'success',
  RELEASE: 'default'
};

const columns: DataTableColumns<BudgetLog> = [
  { title: '时间', key: 'createdAt', width: 136, render: row => fmtDate(row.createdAt) },
  {
    title: '类型',
    key: 'type',
    width: 96,
    render: row => h(ExpBadge, { text: LOG_TYPE_LABEL[row.type], tone: LOG_TYPE_TONE[row.type] })
  },
  { title: '变动金额', key: 'amount', width: 120, align: 'right', render: row => formatAmount(row.amount) },
  {
    title: '变动前可用',
    key: 'beforeAvailable',
    width: 120,
    align: 'right',
    render: row => formatAmount(row.beforeAvailable)
  },
  {
    title: '变动后可用',
    key: 'afterAvailable',
    width: 120,
    align: 'right',
    render: row => formatAmount(row.afterAvailable)
  },
  { title: '关联单号', key: 'refNo', width: 160, ellipsis: { tooltip: true } },
  { title: '备注', key: 'remark', minWidth: 150, ellipsis: { tooltip: true } },
  { title: '操作人', key: 'operator', width: 130 }
];

const title = computed(() =>
  props.budget ? `额度账流水 · ${props.budget.deptName} / ${props.budget.subjectName}` : '额度账流水'
);

async function loadLogs(): Promise<void> {
  if (!props.budget) return;
  loading.value = true;
  error.value = '';
  try {
    logs.value = await expenseDataSource.listBudgetLogs(props.budget.id);
  } catch (err) {
    error.value = errorMessageOf(err, '加载额度账流水失败');
    logs.value = [];
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.show,
  visible => {
    if (visible) loadLogs().catch(() => undefined);
  }
);
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="title"
    style="width: 900px; max-width: 96vw"
    @update:show="(v: boolean) => emit('update:show', v)"
  >
    <div v-if="budget" class="ec-summary-row">
      <span>
        预算额：
        <b>{{ formatMoney(budget.budgetAmount) }}</b>
      </span>
      <span>
        调整额：
        <b>{{ formatMoney(budget.adjustAmount) }}</b>
      </span>
      <span>
        总额度：
        <b>{{ formatMoney(budget.totalAmount) }}</b>
      </span>
      <span>
        占用：
        <b>{{ formatMoney(budget.committedAmount) }}</b>
      </span>
      <span>
        已用：
        <b>{{ formatMoney(budget.usedAmount) }}</b>
      </span>
      <span>
        可用：
        <b>{{ formatMoney(budget.availableAmount) }}</b>
      </span>
    </div>
    <div v-if="loading" class="state"><NSpin size="small" description="正在加载流水…" /></div>
    <div v-else-if="error" class="state err" role="alert">
      <p>{{ error }}</p>
      <NButton size="small" @click="loadLogs">重试</NButton>
    </div>
    <NDataTable
      v-else-if="logs.length"
      :columns="columns"
      :data="logs"
      :row-key="(row: BudgetLog) => row.id"
      :pagination="{ pageSize: 10 }"
      :scroll-x="1000"
      size="small"
    />
    <NEmpty v-else description="暂无额度变动流水" size="small" />
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">关闭</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 140px;
}
.err p {
  margin: 0;
  color: var(--ec-error);
  font-size: 13px;
}
</style>
