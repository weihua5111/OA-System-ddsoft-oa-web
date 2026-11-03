<script setup lang="ts">
/**
 * 回款单新增 / 编辑弹窗
 *
 * 20261026-chenweihua：审批状态不在表单里改 —— 后端新建即置为「审批中」，
 * 后续由提交审批与审批动作推进（PaymentApplicationService.create / submit / approve），
 * 手改状态会造出「审批中却没审批单」的孤儿单据。
 */
import { computed, reactive, watch } from 'vue';
import type { CrmPayment, CrmPaymentCmd, CrmPaymentMethod } from '@/types/api/crms';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { FINANCE_PAYMENT_METHOD_OPTIONS } from './financeDict';
import type { FinanceOrderOption } from './financeDict';

interface Props {
  /** 编辑时的原始回款单；为 null 表示新增 */
  payment: CrmPayment | null;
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
  submit: [payload: CrmPaymentCmd];
}>();

const show = defineModel<boolean>('show', { required: true });

const form = reactive({
  paymentNo: '',
  customerId: null as string | null,
  orderId: null as string | null,
  // NInputNumber 清空时回传 null，字段按可空声明，提交时再兜底成 0
  amount: null as number | null,
  paymentDate: null as string | null,
  method: 'transfer' as CrmPaymentMethod,
  ownerId: null as string | null,
  /** 回款期次（后端暂无该列，BP-11 补齐后随提交一起落库） */
  period: null as string | null,
  /** 通知人员（后端暂无该列，BP-11 补齐后随提交一起落库） */
  notifyIds: [] as string[],
  remark: ''
});

/**
 * 回款期次选项。
 *
 * 20261029-chenweihua：期次后端没有字段（BP-11），
 * 这里按原型的四段式给占位取值，等接口补齐后换成真实期次列表。
 */
const periodOptions = [
  { label: '1期(共4期)', value: '1' },
  { label: '2期(共4期)', value: '2' },
  { label: '3期(共4期)', value: '3' },
  { label: '4期(共4期)', value: '4' }
];

const isEdit = computed(() => props.payment !== null);

/** 订单选项只保留当前客户名下的 */
const visibleOrderOptions = computed(() => {
  if (!form.customerId) return props.orderOptions;
  return props.orderOptions.filter(item => item.customerId === form.customerId);
});

watch(
  () => [show.value, props.payment] as const,
  () => {
    if (!show.value) return;
    const source = props.payment;
    form.paymentNo = source?.paymentNo ?? '';
    form.customerId = source?.customerId ?? null;
    form.orderId = source?.orderId ?? null;
    form.amount = source?.amount ?? null;
    form.paymentDate = source?.paymentDate ?? null;
    form.method = source?.method ?? 'transfer';
    form.ownerId = source?.ownerId ?? null;
    form.period = null;
    form.notifyIds = [];
    form.remark = source?.remark ?? '';
  },
  { immediate: true }
);

function customerNameOf(customerId: string | null): string | undefined {
  if (!customerId) return undefined;
  const hit = props.customerOptions.find(item => item.value === customerId);
  if (hit) return hit.name ?? hit.label;
  return props.payment?.customerId === customerId ? (props.payment.customerName ?? undefined) : undefined;
}

function ownerNameOf(ownerId: string | null): string | undefined {
  if (!ownerId) return undefined;
  const hit = props.userOptions.find(item => item.value === ownerId);
  if (hit) return hit.name ?? hit.label;
  return props.payment?.ownerId === ownerId ? (props.payment.ownerName ?? undefined) : undefined;
}

function onMethodChange(value: string | null): void {
  form.method = (value ?? 'transfer') as CrmPaymentMethod;
}

function handleSubmit(): void {
  if (!form.paymentNo.trim() || form.paymentDate === null) return;
  const order = props.orderOptions.find(item => item.value === form.orderId);
  const payload: CrmPaymentCmd = {
    paymentNo: form.paymentNo.trim(),
    customerId: form.customerId,
    customerName: customerNameOf(form.customerId),
    orderId: form.orderId,
    orderNo: order?.name ?? order?.label,
    amount: form.amount ?? 0,
    paymentDate: form.paymentDate ?? undefined,
    method: form.method,
    ownerId: form.ownerId ?? undefined,
    ownerName: ownerNameOf(form.ownerId),
    remark: form.remark.trim() || undefined
  };
  if (props.payment) payload.id = props.payment.id;
  emit('submit', payload);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '1120px', maxHeight: '85vh' }"
    class="finance-form"
    :title="isEdit ? '编辑回款单' : '添加回款单'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="96" size="small">
      <NFormItem label="回款单号：" required>
        <NInput :value="form.paymentNo" placeholder="如 PAY-2026-001" @update:value="v => (form.paymentNo = v)" />
      </NFormItem>
      <NFormItem label="关联客户：">
        <NSelect
          :value="form.customerId"
          :options="customerOptions"
          filterable
          clearable
          placeholder="选择客户"
          @update:value="v => (form.customerId = v)"
        />
      </NFormItem>
      <NFormItem label="关联订单：">
        <NSelect
          :value="form.orderId"
          :options="visibleOrderOptions"
          filterable
          clearable
          placeholder="可选：回款对应哪张订单"
          @update:value="v => (form.orderId = v)"
        />
      </NFormItem>
      <NFormItem label="回款金额：" required>
        <NInputNumber
          :value="form.amount"
          :min="0"
          :precision="2"
          class="finance-form__field"
          @update:value="v => (form.amount = v)"
        />
      </NFormItem>
      <NFormItem label="回款日期：" required>
        <NDatePicker
          :formatted-value="form.paymentDate"
          type="date"
          value-format="yyyy-MM-dd"
          clearable
          class="finance-form__field"
          @update:formatted-value="v => (form.paymentDate = v)"
        />
      </NFormItem>
      <NFormItem label="付款方式：">
        <NSelect :value="form.method" :options="FINANCE_PAYMENT_METHOD_OPTIONS" @update:value="onMethodChange" />
      </NFormItem>
      <NFormItem label="回款期次：">
        <NSelect
          :value="form.period"
          :options="periodOptions"
          clearable
          placeholder="选择期次"
          @update:value="v => (form.period = v)"
        />
      </NFormItem>
      <NFormItem label="收款人员：">
        <NSelect
          :value="form.ownerId"
          :options="userOptions"
          filterable
          clearable
          placeholder="选择人员"
          @update:value="v => (form.ownerId = v)"
        />
      </NFormItem>
      <NFormItem label="通知人员：">
        <NSelect
          :value="form.notifyIds"
          :options="userOptions"
          multiple
          filterable
          clearable
          placeholder="选择人员"
          @update:value="v => (form.notifyIds = v)"
        />
        <NText depth="3" class="finance-form__field-tip">注：审批完成后，将自动通知到所选人员。</NText>
      </NFormItem>
      <NFormItem label="备注信息：">
        <NInput
          :value="form.remark"
          type="textarea"
          :rows="3"
          placeholder="请输入备注信息"
          @update:value="v => (form.remark = v)"
        />
        <NText depth="3" class="finance-form__field-tip">已输入{{ form.remark.length }}/300</NText>
      </NFormItem>
    </NForm>
    <NText depth="3" class="finance-form__hint">
      保存后单据状态为「审批中」，需在列表点「提交审批」生成审批单，再由财务审批。
    </NText>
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

.finance-form__hint {
  display: block;
  font-size: 12px;
}
</style>
