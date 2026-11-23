<script setup lang="ts">
/**
 * 退款单新增 / 编辑弹窗
 *
 * 20261026-chenweihua：退款原因必填 —— 退款是唯一会「把钱退回去」的动作，
 * 没有原因的单据在财务复核时无法判断该不该退，事后也没有追溯依据。
 * 审批状态不在表单里改，由提交审批与审批动作推进。
 */
import { computed, reactive, watch } from 'vue';
import type { CrmPaymentMethod, CrmRefund, CrmRefundCmd } from '@/types/api/crms';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { FINANCE_PAYMENT_METHOD_OPTIONS } from './financeDict';
import type { FinanceOrderOption } from './financeDict';

interface Props {
  /** 编辑时的原始退款单；为 null 表示新增 */
  refund: CrmRefund | null;
  /** 客户下拉选项 */
  customerOptions: CrmPickerOption[];
  /** 人员下拉选项 */
  userOptions: CrmPickerOption[];
  /** 订单下拉选项 */
  orderOptions: FinanceOrderOption[];
  /** 提交中 */
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 提交表单 */
  submit: [payload: CrmRefundCmd];
}>();

const show = defineModel<boolean>('show', { required: true });

const form = reactive({
  refundNo: '',
  customerId: null as string | null,
  orderId: null as string | null,
  // NInputNumber 清空时回传 null，字段按可空声明，提交时再兜底成 0
  amount: null as number | null,
  refundDate: null as string | null,
  reason: '',
  /**
   * 退款方式 / 联系人 / 退款描述。
   *
   * 20261123-chenweihua：这三列列表里都有（`refundColumns.ts` 的「退款方式」「联系人」「退款描述」），
   * 但表单没输入项、Cmd 也没字段 —— 列永远显示「—」。
   */
  method: 'transfer' as CrmPaymentMethod,
  contactName: '',
  description: '',
  ownerId: null as string | null,
  remark: ''
});

const isEdit = computed(() => props.refund !== null);

/** 订单选项只保留当前客户名下的 */
const visibleOrderOptions = computed(() => {
  if (!form.customerId) return props.orderOptions;
  return props.orderOptions.filter(item => item.customerId === form.customerId);
});

watch(
  () => [show.value, props.refund] as const,
  () => {
    if (!show.value) return;
    const source = props.refund;
    form.refundNo = source?.refundNo ?? '';
    form.customerId = source?.customerId ?? null;
    form.orderId = source?.orderId ?? null;
    form.amount = source?.amount ?? null;
    form.refundDate = source?.refundDate ?? null;
    form.reason = source?.reason ?? '';
    form.method = (source?.method ?? 'transfer') as CrmPaymentMethod;
    form.contactName = source?.contactName ?? '';
    form.description = source?.description ?? '';
    form.ownerId = source?.ownerId ?? null;
    form.remark = source?.remark ?? '';
  },
  { immediate: true }
);

function customerNameOf(customerId: string | null): string | undefined {
  if (!customerId) return undefined;
  const hit = props.customerOptions.find(item => item.value === customerId);
  if (hit) return hit.name ?? hit.label;
  return props.refund?.customerId === customerId ? (props.refund.customerName ?? undefined) : undefined;
}

function ownerNameOf(ownerId: string | null): string | undefined {
  if (!ownerId) return undefined;
  const hit = props.userOptions.find(item => item.value === ownerId);
  if (hit) return hit.name ?? hit.label;
  return props.refund?.ownerId === ownerId ? (props.refund.ownerName ?? undefined) : undefined;
}

function handleSubmit(): void {
  if (!form.refundNo.trim() || form.refundDate === null || !form.reason.trim()) return;
  const order = props.orderOptions.find(item => item.value === form.orderId);
  const payload: CrmRefundCmd = {
    refundNo: form.refundNo.trim(),
    customerId: form.customerId,
    customerName: customerNameOf(form.customerId),
    orderId: form.orderId,
    orderNo: order?.name ?? order?.label,
    amount: form.amount ?? 0,
    refundDate: form.refundDate ?? undefined,
    reason: form.reason.trim(),
    method: form.method,
    contactName: form.contactName.trim(),
    description: form.description.trim(),
    ownerId: form.ownerId ?? undefined,
    ownerName: ownerNameOf(form.ownerId),
    remark: form.remark.trim() || undefined
  };
  if (props.refund) payload.id = props.refund.id;
  emit('submit', payload);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '1080px', maxHeight: '85vh' }"
    class="finance-form"
    :title="isEdit ? '编辑退款单' : '新增退款单'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="96" size="small">
      <NFormItem label="退款单号" required>
        <NInput :value="form.refundNo" placeholder="如 REF-2026-001" @update:value="v => (form.refundNo = v)" />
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
      <NFormItem label="关联订单">
        <NSelect
          :value="form.orderId"
          :options="visibleOrderOptions"
          filterable
          clearable
          placeholder="可选：退款对应哪张订单"
          @update:value="v => (form.orderId = v)"
        />
      </NFormItem>
      <NFormItem label="退款金额" required>
        <NInputNumber
          :value="form.amount"
          :min="0"
          :precision="2"
          class="finance-form__field"
          @update:value="v => (form.amount = v)"
        />
      </NFormItem>
      <NFormItem label="退款日期" required>
        <NDatePicker
          :formatted-value="form.refundDate"
          type="date"
          value-format="yyyy-MM-dd"
          clearable
          class="finance-form__field"
          @update:formatted-value="v => (form.refundDate = v)"
        />
      </NFormItem>
      <NFormItem label="退款原因" required>
        <NInput
          :value="form.reason"
          type="textarea"
          :rows="3"
          placeholder="如：客户取消订单 / 质量问题"
          @update:value="v => (form.reason = v)"
        />
      </NFormItem>
      <NFormItem label="退款方式">
        <NSelect
          :value="form.method"
          :options="FINANCE_PAYMENT_METHOD_OPTIONS"
          placeholder="选择退款方式"
          @update:value="v => (form.method = (v ?? 'transfer') as CrmPaymentMethod)"
        />
      </NFormItem>
      <NFormItem label="联系人">
        <NInput
          :value="form.contactName"
          placeholder="选填：对接退款的人"
          @update:value="v => (form.contactName = v)"
        />
      </NFormItem>
      <NFormItem label="退款描述">
        <NInput
          :value="form.description"
          type="textarea"
          :rows="2"
          placeholder="选填：退款明细说明"
          @update:value="v => (form.description = v)"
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
