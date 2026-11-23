<script setup lang="ts">
/**
 * 发票新增 / 编辑弹窗
 *
 * 20261026-chenweihua：发票状态不在表单里改 —— 一旦开出就在账上留痕，
 * 只能由「作废」动作终结（后端作废后不允许修改与删除），手改状态等于伪造开票记录。
 */
import { computed, reactive, watch } from 'vue';
import type { CrmInvoice, CrmInvoiceCmd, CrmInvoiceType } from '@/types/api/crms';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import { FINANCE_INVOICE_TYPE_OPTIONS } from './financeDict';
import type { FinanceOrderOption } from './financeDict';

interface Props {
  /** 编辑时的原始发票；为 null 表示新增 */
  invoice: CrmInvoice | null;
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
  submit: [payload: CrmInvoiceCmd];
}>();

const show = defineModel<boolean>('show', { required: true });

const form = reactive({
  invoiceNo: '',
  invoiceCode: '',
  customerId: null as string | null,
  orderId: null as string | null,
  // NInputNumber 清空时回传 null，字段按可空声明，提交时再兜底成 0
  amount: null as number | null,
  taxAmount: null as number | null,
  invoiceType: 'electronic' as CrmInvoiceType,
  invoiceDate: null as string | null,
  ownerId: null as string | null,
  remark: '',
  /** 备注信息：列表里「备注信息」列的来源，与「票据内容」remark 分开两个字段（20261123） */
  remarkInfo: ''
});

const isEdit = computed(() => props.invoice !== null);

/** 订单选项只保留当前客户名下的 */
const visibleOrderOptions = computed(() => {
  if (!form.customerId) return props.orderOptions;
  return props.orderOptions.filter(item => item.customerId === form.customerId);
});

/** 发票自身字段 */
function fillInvoiceBase(source: CrmInvoice | null): void {
  form.invoiceNo = source?.invoiceNo ?? '';
  form.invoiceCode = source?.invoiceCode ?? '';
  form.invoiceType = source?.invoiceType ?? 'electronic';
  form.invoiceDate = source?.invoiceDate ?? null;
  form.remark = source?.remark ?? '';
  form.remarkInfo = source?.remarkInfo ?? '';
}

/** 关联与金额字段 */
function fillInvoiceRelations(source: CrmInvoice | null): void {
  form.customerId = source?.customerId ?? null;
  form.orderId = source?.orderId ?? null;
  form.amount = source?.amount ?? null;
  form.taxAmount = source?.taxAmount ?? null;
  form.ownerId = source?.ownerId ?? null;
}

watch(
  () => [show.value, props.invoice] as const,
  () => {
    if (!show.value) return;
    fillInvoiceBase(props.invoice);
    fillInvoiceRelations(props.invoice);
  },
  { immediate: true }
);

function customerNameOf(customerId: string | null): string | undefined {
  if (!customerId) return undefined;
  const hit = props.customerOptions.find(item => item.value === customerId);
  if (hit) return hit.name ?? hit.label;
  return props.invoice?.customerId === customerId ? (props.invoice.customerName ?? undefined) : undefined;
}

function ownerNameOf(ownerId: string | null): string | undefined {
  if (!ownerId) return undefined;
  const hit = props.userOptions.find(item => item.value === ownerId);
  if (hit) return hit.name ?? hit.label;
  return props.invoice?.ownerId === ownerId ? (props.invoice.ownerName ?? undefined) : undefined;
}

function onTypeChange(value: string | null): void {
  form.invoiceType = (value ?? 'electronic') as CrmInvoiceType;
}

function handleSubmit(): void {
  if (!form.invoiceNo.trim() || form.invoiceDate === null) return;
  const order = props.orderOptions.find(item => item.value === form.orderId);
  const payload: CrmInvoiceCmd = {
    invoiceNo: form.invoiceNo.trim(),
    invoiceCode: form.invoiceCode.trim() || undefined,
    customerId: form.customerId,
    customerName: customerNameOf(form.customerId),
    orderId: form.orderId,
    orderNo: order?.name ?? order?.label,
    amount: form.amount ?? 0,
    taxAmount: form.taxAmount ?? 0,
    invoiceType: form.invoiceType,
    invoiceDate: form.invoiceDate ?? undefined,
    ownerId: form.ownerId ?? undefined,
    ownerName: ownerNameOf(form.ownerId),
    remark: form.remark.trim() || undefined,
    remarkInfo: form.remarkInfo.trim()
  };
  if (props.invoice) payload.id = props.invoice.id;
  emit('submit', payload);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '1120px', maxHeight: '85vh' }"
    class="finance-form"
    :title="isEdit ? '编辑发票' : '新增发票'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="96" size="small">
      <NFormItem label="发票号码" required>
        <NInput :value="form.invoiceNo" placeholder="如 INV-2026-001" @update:value="v => (form.invoiceNo = v)" />
      </NFormItem>
      <NFormItem label="发票代码">
        <NInput :value="form.invoiceCode" placeholder="选填" @update:value="v => (form.invoiceCode = v)" />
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
          placeholder="可选：发票对应哪张订单"
          @update:value="v => (form.orderId = v)"
        />
      </NFormItem>
      <NFormItem label="开票金额" required>
        <NInputNumber
          :value="form.amount"
          :min="0"
          :precision="2"
          class="finance-form__field"
          @update:value="v => (form.amount = v)"
        />
      </NFormItem>
      <NFormItem label="税额">
        <NInputNumber
          :value="form.taxAmount"
          :min="0"
          :precision="2"
          class="finance-form__field"
          @update:value="v => (form.taxAmount = v)"
        />
      </NFormItem>
      <NFormItem label="发票类型">
        <NSelect :value="form.invoiceType" :options="FINANCE_INVOICE_TYPE_OPTIONS" @update:value="onTypeChange" />
      </NFormItem>
      <NFormItem label="开票日期" required>
        <NDatePicker
          :formatted-value="form.invoiceDate"
          type="date"
          value-format="yyyy-MM-dd"
          clearable
          class="finance-form__field"
          @update:formatted-value="v => (form.invoiceDate = v)"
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
      <NFormItem label="备注信息">
        <NInput
          :value="form.remarkInfo"
          type="textarea"
          :rows="2"
          placeholder="选填：开票备注、寄送说明等"
          @update:value="v => (form.remarkInfo = v)"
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
