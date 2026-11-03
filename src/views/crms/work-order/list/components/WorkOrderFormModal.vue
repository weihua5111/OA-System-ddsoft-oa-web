<script setup lang="ts">
/**
 * 工单新增 / 编辑弹窗
 *
 * 20261026-chenweihua：处理状态不在表单里改 ——
 * 工单状态要走「完结 / 退回」两个动作，后端对状态流转有专门判定，
 * 靠编辑接口改状态会绕过「被退回不可直接完结」这类规则。
 */
import { computed, reactive, watch } from 'vue';
import { WORK_ORDER_PRIORITY_OPTIONS, WORK_ORDER_TYPE_OPTIONS } from '@/views/crms/work-order/components/workOrderDict';
import type { WorkOrderContactOption } from '@/views/crms/work-order/components/workOrderDict';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { CrmPriority, CrmWorkOrder, CrmWorkOrderCmd, CrmWorkOrderType } from '@/types/api/crms';

interface Props {
  /** 编辑时的原始工单；为 null 表示新增 */
  workOrder: CrmWorkOrder | null;
  /** 客户下拉选项 */
  customerOptions: CrmPickerOption[];
  /** 人员下拉选项 */
  userOptions: CrmPickerOption[];
  /** 联系人下拉选项 */
  contactOptions: WorkOrderContactOption[];
  /** 提交中 */
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 提交表单 */
  submit: [payload: CrmWorkOrderCmd];
}>();

const show = defineModel<boolean>('show', { required: true });

const form = reactive({
  title: '',
  orderType: 'normal' as CrmWorkOrderType,
  customerId: null as string | null,
  contactId: null as string | null,
  priority: 'normal' as CrmPriority,
  content: '',
  handlerId: null as string | null,
  remark: ''
});

const isEdit = computed(() => props.workOrder !== null);

/** 联系人只保留当前客户名下的，否则容易把工单挂到别家客户的联系人上 */
const visibleContactOptions = computed(() => {
  if (!form.customerId) return props.contactOptions;
  return props.contactOptions.filter(item => item.customerId === form.customerId);
});

watch(
  () => [show.value, props.workOrder] as const,
  () => {
    if (!show.value) return;
    const source = props.workOrder;
    form.title = source?.title ?? '';
    form.orderType = source?.orderType ?? 'normal';
    form.customerId = source?.customerId ?? null;
    form.contactId = source?.contactId ?? null;
    form.priority = source?.priority ?? 'normal';
    form.content = source?.content ?? '';
    form.handlerId = source?.handlerId ?? null;
    form.remark = source?.remark ?? '';
  },
  { immediate: true }
);

function customerNameOf(customerId: string | null): string | undefined {
  if (!customerId) return undefined;
  const hit = props.customerOptions.find(item => item.value === customerId);
  if (hit) return hit.name ?? hit.label;
  return props.workOrder?.customerId === customerId ? (props.workOrder.customerName ?? undefined) : undefined;
}

function contactNameOf(contactId: string | null): string | undefined {
  if (!contactId) return undefined;
  const hit = props.contactOptions.find(item => item.value === contactId);
  if (hit) return hit.name ?? hit.label;
  return props.workOrder?.contactId === contactId ? (props.workOrder.contactName ?? undefined) : undefined;
}

function handlerNameOf(handlerId: string | null): string | undefined {
  if (!handlerId) return undefined;
  const hit = props.userOptions.find(item => item.value === handlerId);
  if (hit) return hit.name ?? hit.label;
  return props.workOrder?.handlerId === handlerId ? (props.workOrder.handlerName ?? undefined) : undefined;
}

function onTypeChange(value: string | null): void {
  form.orderType = (value ?? 'normal') as CrmWorkOrderType;
}

function onPriorityChange(value: string | null): void {
  form.priority = (value ?? 'normal') as CrmPriority;
}

function handleSubmit(): void {
  if (!form.title.trim()) return;
  const payload: CrmWorkOrderCmd = {
    title: form.title.trim(),
    orderType: form.orderType,
    customerId: form.customerId,
    customerName: customerNameOf(form.customerId),
    contactId: form.contactId,
    contactName: contactNameOf(form.contactId),
    priority: form.priority,
    content: form.content.trim() || undefined,
    handlerId: form.handlerId,
    handlerName: handlerNameOf(form.handlerId),
    remark: form.remark.trim() || undefined
  };
  if (props.workOrder) payload.id = props.workOrder.id;
  emit('submit', payload);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '1080px', maxHeight: '85vh' }"
    class="work-order-form"
    :title="isEdit ? '编辑工单' : '新增工单'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="96" size="small">
      <NFormItem label="工单标题" required>
        <NInput :value="form.title" placeholder="一句话说清要处理什么" @update:value="v => (form.title = v)" />
      </NFormItem>
      <NFormItem label="工单类型">
        <NSelect :value="form.orderType" :options="WORK_ORDER_TYPE_OPTIONS" @update:value="onTypeChange" />
      </NFormItem>
      <NFormItem label="优先级">
        <NSelect :value="form.priority" :options="WORK_ORDER_PRIORITY_OPTIONS" @update:value="onPriorityChange" />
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
      <NFormItem label="联系人">
        <NSelect
          :value="form.contactId"
          :options="visibleContactOptions"
          filterable
          clearable
          placeholder="可选：客户的联系人"
          @update:value="v => (form.contactId = v)"
        />
      </NFormItem>
      <NFormItem label="处理人">
        <NSelect
          :value="form.handlerId"
          :options="userOptions"
          filterable
          clearable
          placeholder="选择处理人"
          @update:value="v => (form.handlerId = v)"
        />
      </NFormItem>
      <NFormItem label="问题描述">
        <NInput
          :value="form.content"
          type="textarea"
          :rows="4"
          placeholder="客户反馈的问题与诉求"
          @update:value="v => (form.content = v)"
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
    <NText depth="3" class="work-order-form__hint">
      新建工单状态为「待处理」，处理结果在列表点「完结」或「退回」填写。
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
.work-order-form__hint {
  display: block;
  font-size: 12px;
}
</style>
