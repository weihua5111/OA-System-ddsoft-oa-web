<script setup lang="ts">
/**
 * 任务完成弹窗
 *
 * 20261026-chenweihua：完成结果必填 ——
 * 任务完成后要统计耗时与产出，只留一个「已完成」的话，
 * 主管看到的只有状态没有内容，任务管理就退化成了打卡。
 */
import { ref, watch } from 'vue';

interface Props {
  /** 提交中 */
  submitting: boolean;
}

defineProps<Props>();

const emit = defineEmits<{
  /** 提交完成结果 */
  submit: [result: string];
}>();

const show = defineModel<boolean>('show', { required: true });

const result = ref('');

watch(show, () => {
  if (show.value) result.value = '';
});

function handleSubmit(): void {
  if (!result.value.trim()) return;
  emit('submit', result.value.trim());
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '760px', maxHeight: '85vh' }"
    class="office-task-finish"
    title="完成任务"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="88" size="small">
      <NFormItem label="完成结果" required>
        <NInput
          :value="result"
          type="textarea"
          :rows="4"
          placeholder="说明完成情况与交付物"
          @update:value="v => (result = v)"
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
.office-task-finish :deep(.n-form-item) {
  margin-bottom: 12px;
}
</style>
