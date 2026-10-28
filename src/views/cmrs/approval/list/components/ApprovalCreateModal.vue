<script setup lang="ts">
/**
 * 发起申请弹窗
 *
 * 20261026-chenweihua：申请人是当前登录人（后端要求 applicantId 非空），
 * 审批单编号与申请时间由服务端生成，前端不传。
 */
import { reactive, watch } from 'vue';
import { CRM_APPROVAL_BIZ_TYPE_LABEL } from '@/types/api/cmrs';
import { buildCrmOptions } from '@/views/cmrs/utils/dict';
import type { CrmApprovalBizType, CrmApprovalCmd } from '@/types/api/cmrs';

interface Props {
  /** 提交中 */
  submitting: boolean;
}

defineProps<Props>();

const emit = defineEmits<{
  /** 提交申请 */
  submit: [payload: CrmApprovalCmd];
}>();

const show = defineModel<boolean>('show', { required: true });

const bizTypeOptions = buildCrmOptions(CRM_APPROVAL_BIZ_TYPE_LABEL);

const form = reactive({
  bizType: 'leave' as CrmApprovalBizType,
  bizName: '',
  bizAmount: null as number | null,
  remark: ''
});

watch(show, () => {
  if (!show.value) return;
  form.bizType = 'leave';
  form.bizName = '';
  form.bizAmount = null;
  form.remark = '';
});

function handleSubmit(): void {
  if (!form.bizName.trim()) return;
  const payload: CrmApprovalCmd = {
    bizType: form.bizType,
    bizName: form.bizName.trim(),
    bizAmount: form.bizAmount,
    formData: form.remark.trim() ? { remark: form.remark.trim() } : {}
  };
  emit('submit', payload);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    class="approval-create"
    title="发起申请"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm label-placement="left" label-width="88" size="small">
      <NFormItem label="申请类型" required>
        <NSelect :value="form.bizType" :options="bizTypeOptions" @update:value="v => (form.bizType = v)" />
      </NFormItem>
      <NFormItem label="业务名称" required>
        <NInput
          :value="form.bizName"
          placeholder="例如：9 月市场活动费用报销"
          @update:value="v => (form.bizName = v)"
        />
      </NFormItem>
      <NFormItem label="金额">
        <NInputNumber
          :value="form.bizAmount"
          :min="0"
          :precision="2"
          class="approval-create__field"
          @update:value="v => (form.bizAmount = v)"
        />
      </NFormItem>
      <NFormItem label="申请说明">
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
        <NButton type="primary" :loading="submitting" @click="handleSubmit">提交申请</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.approval-create__field {
  width: 100%;
}

.approval-create :deep(.n-form-item) {
  margin-bottom: 12px;
}
</style>
