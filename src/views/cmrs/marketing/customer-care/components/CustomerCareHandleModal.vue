<script setup lang="ts">
/**
 * 客户关怀处理弹窗
 *
 * 20261026-chenweihua：
 * - 候选状态按后端的状态机渲染（customerCareStatusFlow.ts）：未处理可以处理或忽略，
 *   已处理可以撤销回未处理，已忽略与已过期是终态；
 * - 祝福语必填：处理了却没留下说什么，这条记录对下一个接手的人没有任何价值；
 *   撤销处理时后端会把处理痕迹一并清空，所以祝福语也一并清掉。
 */
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { CRM_CARE_STATUS_LABEL } from '@/types/api/cmrs';
import { buildCrmOptions } from '@/views/cmrs/utils/dict';
import { allowedCustomerCareTransitions } from '@/views/cmrs/marketing/customer-care/customerCareStatusFlow';
import type { CrmCareStatus } from '@/types/api/cmrs';

interface Props {
  /** 待处理的关怀记录；为 null 表示弹窗未打开 */
  care: {
    id: string;
    customerName?: string | null;
    contactName?: string | null;
    status: CrmCareStatus;
  } | null;
  /** 提交中 */
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  submit: [payload: { status: CrmCareStatus; wishContent: string | null; sendChannel: string | null }];
}>();

const show = defineModel<boolean>('show', { required: true });

const message = useMessage();

/** 目标状态 */
const status = ref<CrmCareStatus | null>(null);
/** 祝福语 */
const wishContent = ref('');
/** 发送渠道 */
const sendChannel = ref<string | null>(null);

/** 常见渠道：契约没有定义枚举，这里给常见值并允许自行输入 */
const channelOptions = ['短信', '电话', '微信', '邮件', '上门拜访'].map(item => ({ label: item, value: item }));

/** 候选项：只列状态机允许的目标 */
const statusOptions = computed(() => {
  const allowed = props.care ? allowedCustomerCareTransitions(props.care.status) : [];
  return buildCrmOptions(CRM_CARE_STATUS_LABEL).filter(item => allowed.includes(item.value as CrmCareStatus));
});

/** 是否是撤销处理（撤销时不需要祝福语） */
const isRevoke = computed(() => status.value === 'unhandled');

watch(
  () => [show.value, props.care] as const,
  () => {
    if (!show.value) return;
    const source = props.care;
    const allowed = source ? allowedCustomerCareTransitions(source.status) : [];
    status.value = allowed[0] ?? null;
    wishContent.value = '';
    sendChannel.value = null;
  },
  { immediate: true }
);

function handleSubmit(): void {
  if (!status.value) {
    message.warning('请选择处理结果');
    return;
  }
  if (!isRevoke.value && !wishContent.value.trim()) {
    message.warning('请填写祝福语');
    return;
  }
  emit('submit', {
    status: status.value,
    wishContent: isRevoke.value ? null : wishContent.value.trim(),
    sendChannel: sendChannel.value
  });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    class="customer-care-handle"
    :title="care?.customerName ? `处理关怀：${care.customerName}` : '处理关怀'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NAlert v-if="!statusOptions.length" type="warning" :bordered="false" size="small">
      当前状态已是终态，没有可变更的处理结果。
    </NAlert>
    <NForm v-else label-placement="left" label-width="72" size="small">
      <NFormItem label="处理结果">
        <NSelect
          :value="status"
          :options="statusOptions"
          class="customer-care-handle__field"
          @update:value="v => (status = v)"
        />
      </NFormItem>
      <NFormItem label="祝福语" :required="!isRevoke">
        <NInput
          :value="wishContent"
          type="textarea"
          :rows="3"
          placeholder="送给客户的祝福语"
          @update:value="v => (wishContent = v)"
        />
      </NFormItem>
      <NFormItem label="发送渠道">
        <NSelect
          :value="sendChannel"
          tag
          filterable
          :options="channelOptions"
          clearable
          placeholder="选择或输入渠道"
          class="customer-care-handle__field"
          @update:value="v => (sendChannel = v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" :disabled="!statusOptions.length" @click="handleSubmit">
          提交
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.customer-care-handle {
  width: 520px;
}

.customer-care-handle__field {
  width: 100%;
}
</style>
