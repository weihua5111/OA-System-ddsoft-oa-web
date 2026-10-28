<script setup lang="ts">
/**
 * 订单审批意见弹窗
 *
 * 20261026-chenweihua：审批意见必填 —— 否决/驳回不写理由，审批人下次根本不知道要改什么，
 * 订单就会在同一批注上反复打转。
 */
import { ref, watch } from 'vue';
import type { CrmApprovalAction } from '@/types/api/cmrs';

interface Props {
  /** 审批结果 */
  result: CrmApprovalAction;
  /** 提交中 */
  submitting: boolean;
}

defineProps<Props>();

const emit = defineEmits<{
  /** 提交审批意见 */
  submit: [remark: string];
}>();

const show = defineModel<boolean>('show', { required: true });

const remark = ref('');

watch(show, () => {
  if (show.value) remark.value = '';
});

function handleSubmit(): void {
  if (!remark.value.trim()) return;
  emit('submit', remark.value.trim());
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    class="order-approve"
    :title="result === 'approved' ? '审批通过' : result === 'rejected' ? '审批否决' : '驳回审批'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm label-placement="left" label-width="80" size="small">
      <NFormItem label="审批意见" required>
        <NInput
          :value="remark"
          type="textarea"
          :rows="4"
          placeholder="说明结论依据"
          @update:value="v => (remark = v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.order-approve :deep(.n-form-item) {
  margin-bottom: 12px;
}
</style>
