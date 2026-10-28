<script setup lang="ts">
/**
 * 转他人审批弹窗
 *
 * 20261026-chenweihua：转交的是「当前审批人」这一个字段（后端 update 支持 currentApproverId），
 * 不是新建审批单；理由写进备注会污染审批单的表单快照，所以这里只留交接说明在前端提示里。
 */
import { ref, watch } from 'vue';
import type { CrmPickerOption } from '@/views/cmrs/utils/crm-picker';

interface Props {
  /** 人员下拉选项 */
  userOptions: CrmPickerOption[];
  /** 提交中 */
  submitting: boolean;
}

defineProps<Props>();

const emit = defineEmits<{
  /** 提交转交目标 */
  submit: [payload: { approverId: string; approverName: string }];
}>();

const show = defineModel<boolean>('show', { required: true });

const approverId = ref<string | null>(null);

watch(show, () => {
  if (show.value) approverId.value = null;
});

function handleSubmit(): void {
  if (!approverId.value) return;
  emit('submit', { approverId: approverId.value, approverName: '' });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    class="approval-transfer"
    title="转他人审批"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm label-placement="left" label-width="88" size="small">
      <NFormItem label="转交给" required>
        <NSelect
          :value="approverId"
          :options="userOptions"
          filterable
          placeholder="选择审批人"
          @update:value="v => (approverId = v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">确定转交</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.approval-transfer :deep(.n-form-item) {
  margin-bottom: 12px;
}
</style>
