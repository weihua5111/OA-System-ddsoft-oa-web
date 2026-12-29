<script setup lang="ts">
// 20261229-chenweihua：费用使用单详情抽屉（明细行、占用/核销/释放流水、流程实例穿透）。
import { computed, h, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NSpin
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { ExpenseUsage, ExpenseUsageItem } from '@/types/api/expense-control';
import ExpBadge from '../../components/ExpBadge.vue';
import {
  BIZ_TYPE_LABEL,
  BUDGET_SCOPE_LABEL,
  BUDGET_SCOPE_TONE,
  CONTROL_MODE_LABEL,
  CONTROL_MODE_TONE,
  SOURCE_TYPE_LABEL,
  USAGE_STATUS_LABEL,
  USAGE_STATUS_TONE,
  fmtDate
} from '../../components/labels';
import { errorMessageOf, expenseDataSource } from '../../adapter';
import { EXPENSE_ROUTES, formatAmount, formatMoney } from '../../ai-native/semantic';

const props = defineProps<{ show: boolean; usageId: string | null }>();
const emit = defineEmits<{ 'update:show': [value: boolean] }>();

const router = useRouter();
const loading = ref(false);
const error = ref('');
const detail = ref<ExpenseUsage | null>(null);

const FLOW_LABEL: Record<string, string> = {
  OCCUPIED: '预占',
  CONSUMED: '核销',
  RELEASED: '释放'
};
const FLOW_TONE: Record<string, 'warning' | 'success' | 'default'> = {
  OCCUPIED: 'warning',
  CONSUMED: 'success',
  RELEASED: 'default'
};

const itemColumns: DataTableColumns<ExpenseUsageItem> = [
  { title: '行', key: 'lineNo', width: 44 },
  { title: '费用科目', key: 'subjectName', minWidth: 150, ellipsis: { tooltip: true } },
  { title: '承担部门', key: 'deptName', width: 110, ellipsis: { tooltip: true } },
  { title: '金额', key: 'amount', width: 110, align: 'right', render: row => formatAmount(row.amount) },
  {
    title: '预算属性',
    key: 'budgetScope',
    width: 92,
    render: row => h(ExpBadge, { text: BUDGET_SCOPE_LABEL[row.budgetScope], tone: BUDGET_SCOPE_TONE[row.budgetScope] })
  },
  {
    title: '状态',
    key: 'status',
    width: 86,
    render: row => h(ExpBadge, { text: USAGE_STATUS_LABEL[row.status], tone: USAGE_STATUS_TONE[row.status] })
  },
  {
    title: '超预算',
    key: 'overBudget',
    width: 96,
    render: row =>
      row.overBudget
        ? h(ExpBadge, { text: `超 ${formatAmount(row.overAmount)}`, tone: 'error' })
        : h('span', { class: 'ec-muted' }, '否')
  },
  {
    title: '控制方式',
    key: 'controlMode',
    width: 96,
    render: row => h(ExpBadge, { text: CONTROL_MODE_LABEL[row.controlMode], tone: CONTROL_MODE_TONE[row.controlMode] })
  },
  { title: '原因', key: 'reason', minWidth: 140, ellipsis: { tooltip: true } }
];

const flowAmountLabel = computed(() => {
  const u = detail.value;
  if (!u) return '—';
  if (u.status === 'OCCUPIED') return `占用 ${formatMoney(u.amount)}`;
  if (u.status === 'CONSUMED') return `核销 ${formatMoney(u.amount)}`;
  return `已释放 ${formatMoney(u.amount)}`;
});

async function load(): Promise<void> {
  if (!props.usageId) return;
  loading.value = true;
  error.value = '';
  try {
    detail.value = await expenseDataSource.getUsageDetail(props.usageId);
    if (!detail.value) error.value = '未找到该费用使用单，可能已被删除或不在授权数据范围内。';
  } catch (err) {
    error.value = errorMessageOf(err, '加载费用使用单详情失败');
    detail.value = null;
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    detail.value = null;
    load().catch(() => undefined);
  }
);

function openInstance(): void {
  const u = detail.value;
  if (!u) return;
  const keyword = u.flowInstanceId || u.bizNo || u.code;
  emit('update:show', false);
  router.push({ path: EXPENSE_ROUTES.workflowInstances, query: { keyword } }).catch(() => undefined);
}
</script>

<template>
  <NDrawer :show="show" :width="760" placement="right" @update:show="(v: boolean) => emit('update:show', v)">
    <NDrawerContent :title="detail ? `费用使用单 · ${detail.code}` : '费用使用单详情'" closable>
      <div v-if="loading" class="state"><NSpin size="small" description="正在加载使用单详情…" /></div>
      <div v-else-if="error" class="state err" role="alert">
        <p>{{ error }}</p>
        <NButton size="small" @click="load">重试</NButton>
      </div>
      <div v-else-if="detail" class="drawer-body">
        <header class="head-line">
          <h4>{{ detail.title }}</h4>
          <div class="badges">
            <ExpBadge :text="USAGE_STATUS_LABEL[detail.status]" :tone="USAGE_STATUS_TONE[detail.status]" />
            <ExpBadge :text="BUDGET_SCOPE_LABEL[detail.budgetScope]" :tone="BUDGET_SCOPE_TONE[detail.budgetScope]" />
            <ExpBadge v-if="detail.overBudget" :text="`超预算 ${formatAmount(detail.overAmount)}`" tone="error" />
          </div>
        </header>

        <NDescriptions :column="2" label-placement="left" size="small" bordered>
          <NDescriptionsItem label="使用单号">{{ detail.code }}</NDescriptionsItem>
          <NDescriptionsItem label="业务类型">{{ BIZ_TYPE_LABEL[detail.bizType] }}</NDescriptionsItem>
          <NDescriptionsItem label="来源">{{ SOURCE_TYPE_LABEL[detail.sourceType] }}</NDescriptionsItem>
          <NDescriptionsItem label="流程实例 / 业务单号">
            <span class="ec-num">{{ detail.flowInstanceId || detail.bizNo || '—' }}</span>
          </NDescriptionsItem>
          <NDescriptionsItem label="申请人">{{ detail.applicant }}</NDescriptionsItem>
          <NDescriptionsItem label="发生日期">{{ detail.occurDate }}</NDescriptionsItem>
          <NDescriptionsItem label="承担部门">{{ detail.deptName }}</NDescriptionsItem>
          <NDescriptionsItem label="主费用科目">{{ detail.subjectName }}</NDescriptionsItem>
          <NDescriptionsItem label="金额">
            <b class="ec-num">{{ formatMoney(detail.amount) }}</b>
          </NDescriptionsItem>
          <NDescriptionsItem label="占用 / 核销 / 释放">{{ flowAmountLabel }}</NDescriptionsItem>
          <NDescriptionsItem label="控制方式">
            <ExpBadge :text="CONTROL_MODE_LABEL[detail.controlMode]" :tone="CONTROL_MODE_TONE[detail.controlMode]" />
          </NDescriptionsItem>
          <NDescriptionsItem label="当前状态">
            {{ USAGE_STATUS_LABEL[detail.status]
            }}{{ detail.overBudget ? `（超预算 ${formatAmount(detail.overAmount)}）` : '' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="事由 / 原因" :span="2">{{ detail.reason || '—' }}</NDescriptionsItem>
          <NDescriptionsItem label="创建时间" :span="2">{{ fmtDate(detail.createdAt) }}</NDescriptionsItem>
        </NDescriptions>

        <section>
          <h5 class="sec-title">明细行（{{ detail.items.length }}）</h5>
          <NDataTable
            :columns="itemColumns"
            :data="detail.items"
            :row-key="(row: ExpenseUsageItem) => row.id"
            :pagination="false"
            :scroll-x="920"
            size="small"
          />
        </section>

        <section>
          <h5 class="sec-title">占用 / 核销 / 释放流水</h5>
          <ol v-if="detail.flows && detail.flows.length" class="flow-list">
            <li v-for="(flow, index) in detail.flows" :key="`${flow.type}-${index}`" class="flow-item">
              <ExpBadge :text="FLOW_LABEL[flow.type] || flow.type" :tone="FLOW_TONE[flow.type] || 'default'" />
              <span class="flow-amount ec-num">{{ formatMoney(flow.amount) }}</span>
              <span class="flow-meta">{{ fmtDate(flow.at) }} · {{ flow.operator }}</span>
              <span class="flow-remark">{{ flow.remark }}</span>
            </li>
          </ol>
          <NEmpty v-else description="暂无流水记录" size="small" />
        </section>

        <div v-if="detail.sourceType === 'WORKFLOW' && detail.flowInstanceId" class="instance-bar">
          <NButton size="small" type="primary" @click="openInstance">
            查看流程实例（{{ detail.flowInstanceId }}）→
          </NButton>
          <span class="ec-muted">将跳转到流程任务中心并带入实例编号</span>
        </div>
      </div>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 200px;
}
.err p {
  margin: 0;
  color: var(--ec-error);
  font-size: 13px;
}
.drawer-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.head-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.head-line h4 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--ec-text);
}
.badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.sec-title {
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--ec-text);
}
.flow-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.flow-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid var(--ec-border-soft);
  border-radius: var(--ec-radius-sm);
  font-size: 12px;
}
.flow-amount {
  color: var(--ec-text);
  font-weight: 600;
}
.flow-meta {
  color: var(--ec-muted);
}
.flow-remark {
  flex: 1 1 100%;
  color: var(--ec-text-2);
}
.instance-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
:deep(.n-descriptions-table-content) {
  font-size: 12px;
}
</style>
