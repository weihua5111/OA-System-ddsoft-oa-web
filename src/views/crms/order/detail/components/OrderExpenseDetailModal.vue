<script setup lang="ts">
/**
 * 订单详情 · 费用详情弹窗
 *
 * 20261029-chenweihua：原型的「费用详情」面板里有费用编号 / 报销状态，
 * 还有一个「发起报销」的入口 —— 后端有报销单（fe_crm_reimbursement），
 * 这里把「发起报销」接到报销域的页面，费用本身没有编号列时按后端单号显示。
 */
import { computed } from 'vue';
import { NButton, NSpace } from 'naive-ui';
import { CRM_EXPENSE_STATUS_LABEL, CRM_EXPENSE_TYPE_LABEL } from '@/types/api/crms';
import type { CrmExpense } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmAmount, formatCrmDate, formatCrmText } from '@/views/crms/utils/format';
import { ORDER_MODAL_SPECS } from '../detailModalSpecs';
import OrderFieldModal from './OrderFieldModal.vue';

interface Props {
  /** 是否显示 */
  show: boolean;
  /** 当前费用记录 */
  expense: CrmExpense | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  /** 发起报销 */
  reimburse: [expenseId: string];
}>();

/** 字段定义 */
const spec = computed(() => ORDER_MODAL_SPECS.expenseDetail ?? null);

/** 字段的当前值 */
const values = computed(() => {
  const row = props.expense;
  return {
    expenseNo: formatCrmText(row?.expenseNo),
    expenseName: formatCrmText(row?.remark),
    amount: row?.amount === undefined ? '—' : `¥ ${formatCrmAmount(row.amount)}`,
    expenseType: crmLabel(CRM_EXPENSE_TYPE_LABEL, row?.expenseType),
    expenseDate: formatCrmDate(row?.expenseDate),
    ownerName: formatCrmText(row?.ownerName),
    status: crmLabel(CRM_EXPENSE_STATUS_LABEL, row?.status)
  };
});
</script>

<template>
  <OrderFieldModal
    :show="props.show"
    :spec="spec"
    :initial-values="values"
    readonly
    @update:show="v => emit('update:show', v)"
  >
    <template #extra>
      <NSpace justify="end" :size="8" class="order-expense-detail__actions">
        <NButton size="small" type="primary" @click="emit('reimburse', props.expense?.id ?? '')">发起报销</NButton>
      </NSpace>
    </template>
  </OrderFieldModal>
</template>

<style scoped>
.order-expense-detail__actions {
  margin-top: 12px;
}
</style>
