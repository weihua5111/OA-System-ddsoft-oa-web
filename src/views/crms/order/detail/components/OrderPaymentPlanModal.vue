<script setup lang="ts">
/**
 * 订单详情 · 回款计划弹窗
 *
 * 20261029-chenweihua：原型《订单详情_已通过_》里有两块回款计划 ——
 * 一块是**回款计划表**（期次 / 计划回款日期 / 计划回款占比(%) / 计划回款金额(元)，
 *   底下是「总计划期次：/ 总回款占比：/ 总回款金额：」三个汇总），
 * 一块是**生成回款计划**（首次回款日期：/ 回款间隔时间：/ 总回款期数： + 下一步）。
 * 两块合成一个组件的两个模式，省得页面上摆两个弹窗状态。
 */
import { computed, h, ref, watch } from 'vue';
import { NButton, NDataTable, NDatePicker, NForm, NFormItem, NInputNumber, NModal, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type { CrmPaymentPlan } from '@/types/api/crms';
import { formatCrmAmount, formatCrmDate } from '@/views/crms/utils/format';

interface Props {
  /** 是否显示 */
  show: boolean;
  /** 模式：list = 回款计划表；generate = 生成回款计划 */
  mode?: 'list' | 'generate';
  /** 回款计划 */
  plans: CrmPaymentPlan[];
  /** 订单总金额（算占比用） */
  orderAmount?: number;
  /** 提交中 */
  submitting?: boolean;
}

const props = withDefaults(defineProps<Props>(), { mode: 'list', orderAmount: 0, submitting: false });

const emit = defineEmits<{
  'update:show': [value: boolean];
  /** 提交生成表单 */
  submit: [payload: { firstDate: string; interval: number; periods: number }];
  /** 删除某一期 */
  removePlan: [planId: string];
}>();

/** 首次回款日期 */
const firstDate = ref<string | null>(null);
/** 回款间隔（月） */
const interval = ref(1);
/** 总回款期数 */
const periods = ref(1);

/** 打开时重置表单 */
watch(
  () => props.show,
  () => {
    if (!props.show) return;
    firstDate.value = null;
    interval.value = 1;
    periods.value = 1;
  }
);

/** 占比（%） */
function ratioOf(plan: CrmPaymentPlan): string {
  if (!props.orderAmount) return '—';
  return `${((plan.planAmount / props.orderAmount) * 100).toFixed(2)}%`;
}

/** 回款计划表的列 */
const columns = computed<DataTableColumns<CrmPaymentPlan>>(() => [
  { title: '期次', key: 'period', width: 80, render: (_row, index) => `第${index + 1}期` },
  { title: '计划回款日期', key: 'planDate', width: 140, render: row => formatCrmDate(row.planDate) },
  { title: '计划回款占比(%)', key: 'ratio', width: 140, render: row => ratioOf(row) },
  {
    title: '计划回款金额(元)',
    key: 'planAmount',
    width: 140,
    align: 'right',
    render: row => formatCrmAmount(row.planAmount)
  },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    render: row =>
      h(NButton, { text: true, type: 'error', onClick: () => emit('removePlan', row.id) }, { default: () => '删除' })
  }
]);

/** 汇总 */
const summary = computed(() => {
  const total = props.plans.reduce((sum, item) => sum + (item.planAmount ?? 0), 0);
  const ratio = props.orderAmount ? `${((total / props.orderAmount) * 100).toFixed(2)}%` : '—';
  return [
    { label: '总计划期次：', value: `${props.plans.length}期` },
    { label: '总回款占比：', value: ratio },
    { label: '总回款金额：', value: `¥ ${formatCrmAmount(total)}` }
  ];
});

/** 提交生成表单 */
function handleSubmit(): void {
  emit('submit', { firstDate: firstDate.value ?? '', interval: interval.value, periods: periods.value });
}
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    :style="{ width: '960px', maxHeight: '85vh' }"
    class="order-payment-plan"
    :title="props.mode === 'generate' ? '生成回款计划' : '回款计划'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => emit('update:show', v)"
  >
    <template v-if="props.mode === 'list'">
      <NDataTable
        size="small"
        :bordered="false"
        :columns="columns"
        :data="props.plans"
        :pagination="false"
        :row-key="row => row.id"
      />
      <div class="order-payment-plan__summary">
        <span v-for="item in summary" :key="item.label" class="order-payment-plan__summary-item">
          {{ item.label }}
          <strong>{{ item.value }}</strong>
        </span>
      </div>
    </template>

    <template v-else>
      <NForm class="crm-form-grid" label-placement="left" label-width="96" size="small">
        <NFormItem label="首次回款日期：" required>
          <NDatePicker
            :formatted-value="firstDate"
            value-format="yyyy-MM-dd"
            type="date"
            size="small"
            clearable
            @update:formatted-value="v => (firstDate = v)"
          />
        </NFormItem>
        <NFormItem label="回款间隔时间：">
          <NSpace align="center">
            <NInputNumber :value="interval" :show-button="false" @update:value="v => (interval = v ?? 1)" />
            <span>月</span>
          </NSpace>
        </NFormItem>
        <NFormItem label="总回款期数：">
          <NInputNumber :value="periods" :show-button="false" @update:value="v => (periods = v ?? 1)" />
        </NFormItem>
      </NForm>
    </template>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="props.submitting" @click="handleSubmit">
          {{ props.mode === 'generate' ? '下一步' : '生成回款计划' }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.order-payment-plan__summary {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 12px;
  font-size: 13px;
  color: rgb(var(--n-text-color-2));
}

.order-payment-plan__summary-item strong {
  color: rgb(var(--n-text-color-1));
}
</style>
