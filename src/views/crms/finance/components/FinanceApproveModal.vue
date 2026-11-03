<script setup lang="ts">
/**
 * 财务单据审批意见弹窗（回款 / 退款 / 报销共用）
 *
 * 20261026-chenweihua：意见必填 —— 财务单据被否决不写理由，申请人无法知道要补什么材料，
 * 单子会在财务与申请人之间反复打转；三个单据的审批命令结构一致（result + remark），共用一个弹窗。
 */
import { ref, watch } from 'vue';
import type { CrmApprovalAction } from '@/types/api/crms';

interface Props {
  /** 审批结果：通过 / 否决 / 驳回 */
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
    :style="{ width: '760px', maxHeight: '85vh' }"
    class="finance-approve"
    :title="result === 'approved' ? '审批通过' : result === 'rejected' ? '审批否决' : '驳回审批'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="80" size="small">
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
.finance-approve :deep(.n-form-item) {
  margin-bottom: 12px;
}
</style>
