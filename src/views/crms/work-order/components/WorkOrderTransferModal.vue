<script setup lang="ts">
/**
 * 工单转办弹窗
 *
 * 20261026-chenweihua：处理人必填且只允许从人员目录里选 ——
 * 后端按 handlerId 判定「谁能处理这张工单」，传一个目录里没有的人，工单会直接卡住没人认领。
 */
import { ref, watch } from 'vue';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

interface Props {
  /** 人员下拉选项 */
  userOptions: CrmPickerOption[];
  /** 提交中 */
  submitting: boolean;
}

defineProps<Props>();

const emit = defineEmits<{
  /** 提交转办（处理人姓名由调用方按人员目录补齐） */
  submit: [payload: { handlerId: string; remark: string }];
}>();

const show = defineModel<boolean>('show', { required: true });

const handlerId = ref<string | null>(null);
const remark = ref('');

watch(show, () => {
  if (show.value) {
    handlerId.value = null;
    remark.value = '';
  }
});

function handleSubmit(): void {
  if (!handlerId.value) return;
  emit('submit', { handlerId: handlerId.value, remark: remark.value.trim() });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '760px', maxHeight: '85vh' }"
    class="work-order-transfer"
    title="转办工单"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="88" size="small">
      <NFormItem label="新处理人" required>
        <NSelect
          :value="handlerId"
          :options="userOptions"
          filterable
          placeholder="选择处理人"
          @update:value="v => (handlerId = v)"
        />
      </NFormItem>
      <NFormItem label="转办说明">
        <NInput
          :value="remark"
          type="textarea"
          :rows="3"
          placeholder="选填：说明转办原因"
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
.work-order-transfer :deep(.n-form-item) {
  margin-bottom: 12px;
}
</style>
