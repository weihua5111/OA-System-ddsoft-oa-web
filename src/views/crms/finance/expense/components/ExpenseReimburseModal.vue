<script setup lang="ts">
/**
 * 费用关联报销单弹窗
 *
 * 20261026-chenweihua：只列「审批中」的报销单 ——
 * 后端只允许把费用挂到审批中的报销单（ExpenseApplicationService.reimburse），
 * 这里提前把已出结果的单据挡在选择之外，省掉一次必然失败的请求。
 */
import { ref, watch } from 'vue';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

interface Props {
  /** 可选报销单（仅审批中） */
  reimbursementOptions: CrmPickerOption[];
  /** 提交中 */
  submitting: boolean;
}

defineProps<Props>();

const emit = defineEmits<{
  /** 提交选中的报销单 id */
  submit: [reimbursementId: string];
}>();

const show = defineModel<boolean>('show', { required: true });

const reimbursementId = ref<string | null>(null);

watch(show, () => {
  if (show.value) reimbursementId.value = null;
});

function handleSubmit(): void {
  if (!reimbursementId.value) return;
  emit('submit', reimbursementId.value);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '760px', maxHeight: '85vh' }"
    class="expense-reimburse"
    title="关联报销单"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="96" size="small">
      <NFormItem label="报销单" required>
        <NSelect
          :value="reimbursementId"
          :options="reimbursementOptions"
          filterable
          placeholder="选择审批中的报销单"
          @update:value="v => (reimbursementId = v)"
        />
      </NFormItem>
    </NForm>
    <NText depth="3" class="expense-reimburse__hint">关联后费用状态变为「已报销」，不能再修改或删除。</NText>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.expense-reimburse__hint {
  display: block;
  font-size: 12px;
}
</style>
