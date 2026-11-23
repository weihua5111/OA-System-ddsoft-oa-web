<script setup lang="ts">
/**
 * 费用新增 / 编辑弹窗
 *
 * 20261026-chenweihua：报销状态与关联报销单不在表单里改 ——
 * 它们由「关联报销单」动作推进（后端只允许把未报销的费用挂到审批中的报销单上），
 * 表单里直接填会产生「费用显示已报销、却查不到对应报销单」的错账。
 */
import { computed, reactive, watch } from 'vue';
import type { CrmExpense, CrmExpenseCmd, CrmExpenseType } from '@/types/api/crms';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { FINANCE_EXPENSE_TYPE_OPTIONS } from './financeDict';
import type { FinanceOpportunityOption, FinanceOrderOption } from './financeDict';

interface Props {
  /** 编辑时的原始费用；为 null 表示新增 */
  expense: CrmExpense | null;
  /** 客户下拉选项 */
  customerOptions: CrmPickerOption[];
  /** 人员下拉选项 */
  userOptions: CrmPickerOption[];
  /** 订单下拉选项 */
  orderOptions: FinanceOrderOption[];
  /** 商机下拉选项 */
  opportunityOptions: FinanceOpportunityOption[];
  /** 新增时的默认客户（从商机页带过来） */
  defaultCustomerId?: string | null;
  /** 新增时的默认商机（从商机页带过来） */
  defaultOpportunityId?: string | null;
  /** 提交中 */
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 提交表单 */
  submit: [payload: CrmExpenseCmd];
}>();

const show = defineModel<boolean>('show', { required: true });

const form = reactive({
  expenseNo: '',
  /**
   * 费用名称 / 费用描述。
   *
   * 20261123-chenweihua：这两列是列表默认列（`expenseName`）与明细列（`description`），
   * 后端实体与表早就有，但表单里一直没有输入项、Cmd 也没接 —— 结果列永远显示「—」。
   */
  expenseName: '',
  description: '',
  customerId: null as string | null,
  opportunityId: null as string | null,
  orderId: null as string | null,
  expenseType: 'travel' as CrmExpenseType,
  // NInputNumber 清空时回传 null，字段按可空声明，提交时再兜底成 0
  amount: null as number | null,
  expenseDate: null as string | null,
  ownerId: null as string | null,
  remark: ''
});

const isEdit = computed(() => props.expense !== null);

/** 订单 / 商机选项只保留当前客户名下的 */
const visibleOrderOptions = computed(() => {
  if (!form.customerId) return props.orderOptions;
  return props.orderOptions.filter(item => item.customerId === form.customerId);
});

const visibleOpportunityOptions = computed(() => {
  if (!form.customerId) return props.opportunityOptions;
  return props.opportunityOptions.filter(item => item.customerId === form.customerId);
});

/** 费用自身字段 */
function fillExpenseBase(source: CrmExpense | null): void {
  form.expenseNo = source?.expenseNo ?? '';
  form.expenseName = source?.expenseName ?? '';
  form.description = source?.description ?? '';
  form.expenseType = source?.expenseType ?? 'travel';
  form.amount = source?.amount ?? null;
  form.expenseDate = source?.expenseDate ?? null;
  form.remark = source?.remark ?? '';
}

/** 关联字段：新建时用跳转方带来的上下文 */
function fillExpenseRelations(source: CrmExpense | null): void {
  form.customerId = source?.customerId ?? props.defaultCustomerId ?? null;
  form.opportunityId = source?.opportunityId ?? props.defaultOpportunityId ?? null;
  form.orderId = source?.orderId ?? null;
  form.ownerId = source?.ownerId ?? null;
}

watch(
  () => [show.value, props.expense] as const,
  () => {
    if (!show.value) return;
    fillExpenseBase(props.expense);
    fillExpenseRelations(props.expense);
  },
  { immediate: true }
);

function customerNameOf(customerId: string | null): string | undefined {
  if (!customerId) return undefined;
  const hit = props.customerOptions.find(item => item.value === customerId);
  if (hit) return hit.name ?? hit.label;
  return props.expense?.customerId === customerId ? (props.expense.customerName ?? undefined) : undefined;
}

function ownerNameOf(ownerId: string | null): string | undefined {
  if (!ownerId) return undefined;
  const hit = props.userOptions.find(item => item.value === ownerId);
  if (hit) return hit.name ?? hit.label;
  return props.expense?.ownerId === ownerId ? (props.expense.ownerName ?? undefined) : undefined;
}

function onTypeChange(value: string | null): void {
  form.expenseType = (value ?? 'travel') as CrmExpenseType;
}

function handleSubmit(): void {
  if (!form.expenseNo.trim() || form.expenseDate === null) return;
  const opportunity = props.opportunityOptions.find(item => item.value === form.opportunityId);
  const payload: CrmExpenseCmd = {
    expenseNo: form.expenseNo.trim(),
    expenseName: form.expenseName.trim(),
    description: form.description.trim(),
    customerId: form.customerId,
    customerName: customerNameOf(form.customerId),
    opportunityId: form.opportunityId,
    opportunityName: opportunity?.name ?? opportunity?.label,
    orderId: form.orderId,
    expenseType: form.expenseType,
    amount: form.amount ?? 0,
    expenseDate: form.expenseDate ?? undefined,
    ownerId: form.ownerId ?? undefined,
    ownerName: ownerNameOf(form.ownerId),
    remark: form.remark.trim() || undefined
  };
  if (props.expense) payload.id = props.expense.id;
  emit('submit', payload);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '1080px', maxHeight: '85vh' }"
    class="finance-form"
    :title="isEdit ? '编辑费用' : '新增费用'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="96" size="small">
      <NFormItem label="费用单号" required>
        <NInput :value="form.expenseNo" placeholder="如 EXP-2026-001" @update:value="v => (form.expenseNo = v)" />
      </NFormItem>
      <NFormItem label="费用名称">
        <NInput :value="form.expenseName" placeholder="如 客户拜访差旅费" @update:value="v => (form.expenseName = v)" />
      </NFormItem>
      <NFormItem label="所属客户">
        <NSelect
          :value="form.customerId"
          :options="customerOptions"
          filterable
          clearable
          placeholder="选择客户"
          @update:value="v => (form.customerId = v)"
        />
      </NFormItem>
      <NFormItem label="来源商机">
        <NSelect
          :value="form.opportunityId"
          :options="visibleOpportunityOptions"
          filterable
          clearable
          placeholder="可选：费用挂在哪个商机上"
          @update:value="v => (form.opportunityId = v)"
        />
      </NFormItem>
      <NFormItem label="关联订单">
        <NSelect
          :value="form.orderId"
          :options="visibleOrderOptions"
          filterable
          clearable
          placeholder="可选：费用对应哪张订单"
          @update:value="v => (form.orderId = v)"
        />
      </NFormItem>
      <NFormItem label="费用类型">
        <NSelect :value="form.expenseType" :options="FINANCE_EXPENSE_TYPE_OPTIONS" @update:value="onTypeChange" />
      </NFormItem>
      <NFormItem label="费用金额" required>
        <NInputNumber
          :value="form.amount"
          :min="0"
          :precision="2"
          class="finance-form__field"
          @update:value="v => (form.amount = v)"
        />
      </NFormItem>
      <NFormItem label="发生日期" required>
        <NDatePicker
          :formatted-value="form.expenseDate"
          type="date"
          value-format="yyyy-MM-dd"
          clearable
          class="finance-form__field"
          @update:formatted-value="v => (form.expenseDate = v)"
        />
      </NFormItem>
      <NFormItem label="负责人">
        <NSelect
          :value="form.ownerId"
          :options="userOptions"
          filterable
          clearable
          placeholder="选择负责人"
          @update:value="v => (form.ownerId = v)"
        />
      </NFormItem>
      <NFormItem label="费用描述">
        <NInput
          :value="form.description"
          type="textarea"
          :rows="2"
          placeholder="选填：这笔钱花在什么事上"
          @update:value="v => (form.description = v)"
        />
      </NFormItem>
      <NFormItem label="备注">
        <NInput
          :value="form.remark"
          type="textarea"
          :rows="3"
          placeholder="选填"
          @update:value="v => (form.remark = v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.finance-form__field {
  width: 100%;
}
</style>
