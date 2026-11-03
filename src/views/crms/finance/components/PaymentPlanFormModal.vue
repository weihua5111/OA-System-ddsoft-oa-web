<script setup lang="ts">
/**
 * 回款计划新增 / 编辑弹窗
 *
 * 20261026-chenweihua：状态与「已回金额」不在表单里改 ——
 * 后端只认回款审批推进这两个字段（PaymentPlanApplicationService.update 明确不采信前端传值），
 * 表单里放了也是摆设，还会让人以为能直接把计划标成已回款。
 */
import { computed, reactive, watch } from 'vue';
import type { CrmPaymentPlan, CrmPaymentPlanCmd } from '@/types/api/crms';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { FinanceOrderOption } from './financeDict';

interface Props {
  /** 编辑时的原始计划；为 null 表示新增 */
  plan: CrmPaymentPlan | null;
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
  submit: [payload: CrmPaymentPlanCmd];
}>();

const show = defineModel<boolean>('show', { required: true });

const form = reactive({
  planNo: '',
  customerId: null as string | null,
  orderId: null as string | null,
  // NInputNumber 清空时回传 null，字段按可空声明，提交时再兜底成 0
  planAmount: null as number | null,
  planDate: null as string | null,
  ownerId: null as string | null,
  remark: ''
});

const isEdit = computed(() => props.plan !== null);

/** 订单选项只保留当前客户名下的，否则容易把计划挂到别人的订单上 */
const visibleOrderOptions = computed(() => {
  if (!form.customerId) return props.orderOptions;
  return props.orderOptions.filter(item => item.customerId === form.customerId);
});

watch(
  () => [show.value, props.plan] as const,
  () => {
    if (!show.value) return;
    const source = props.plan;
    form.planNo = source?.planNo ?? '';
    form.customerId = source?.customerId ?? null;
    form.orderId = source?.orderId ?? null;
    form.planAmount = source?.planAmount ?? null;
    form.planDate = source?.planDate ?? null;
    form.ownerId = source?.ownerId ?? null;
    form.remark = source?.remark ?? '';
  },
  { immediate: true }
);

function customerNameOf(customerId: string | null): string | undefined {
  if (!customerId) return undefined;
  const hit = props.customerOptions.find(item => item.value === customerId);
  if (hit) return hit.name ?? hit.label;
  return props.plan?.customerId === customerId ? (props.plan.customerName ?? undefined) : undefined;
}

function ownerNameOf(ownerId: string | null): string | undefined {
  if (!ownerId) return undefined;
  const hit = props.userOptions.find(item => item.value === ownerId);
  if (hit) return hit.name ?? hit.label;
  return props.plan?.ownerId === ownerId ? (props.plan.ownerName ?? undefined) : undefined;
}

function handleSubmit(): void {
  if (!form.planNo.trim() || !form.customerId || form.planDate === null) return;
  const order = props.orderOptions.find(item => item.value === form.orderId);
  const payload: CrmPaymentPlanCmd = {
    planNo: form.planNo.trim(),
    customerId: form.customerId ?? undefined,
    customerName: customerNameOf(form.customerId),
    orderId: form.orderId,
    orderNo: order?.name ?? order?.label,
    planAmount: form.planAmount ?? 0,
    planDate: form.planDate ?? undefined,
    ownerId: form.ownerId ?? undefined,
    ownerName: ownerNameOf(form.ownerId),
    remark: form.remark.trim() || undefined
  };
  if (props.plan) payload.id = props.plan.id;
  emit('submit', payload);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '1080px', maxHeight: '85vh' }"
    class="finance-form"
    :title="isEdit ? '编辑回款计划' : '新增回款计划'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="96" size="small">
      <NFormItem label="计划单号" required>
        <NInput :value="form.planNo" placeholder="如 PP-2026-001" @update:value="v => (form.planNo = v)" />
      </NFormItem>
      <NFormItem label="所属客户" required>
        <NSelect
          :value="form.customerId"
          :options="customerOptions"
          filterable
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
          placeholder="可选：计划对应哪张订单"
          @update:value="v => (form.orderId = v)"
        />
      </NFormItem>
      <NFormItem label="计划金额" required>
        <NInputNumber
          :value="form.planAmount"
          :min="0"
          :precision="2"
          class="finance-form__field"
          @update:value="v => (form.planAmount = v)"
        />
      </NFormItem>
      <NFormItem label="计划回款日" required>
        <NDatePicker
          :formatted-value="form.planDate"
          type="date"
          value-format="yyyy-MM-dd"
          clearable
          class="finance-form__field"
          @update:formatted-value="v => (form.planDate = v)"
        />
      </NFormItem>
      <NFormItem label="责任人">
        <NSelect
          :value="form.ownerId"
          :options="userOptions"
          filterable
          clearable
          placeholder="选择责任人"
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
    <NText depth="3" class="finance-form__hint">
      新建计划的「已回金额」从 0 起算，实际回款在回款管理里登记并走审批后回写。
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
