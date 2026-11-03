<script setup lang="ts">
/**
 * 商机转移弹窗
 *
 * 20261026-chenweihua：转移原因必填 —— 后端会把原因写进商机备注留痕，
 * 原因留空等于事后无法追溯这次转交是谁因为什么做的。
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
  /** 提交转移：负责人姓名由页面按选项回填，选项里带部门后缀，直接当姓名存会脏 */
  submit: [payload: { ownerId: string; reason: string }];
}>();

const show = defineModel<boolean>('show', { required: true });

const ownerId = ref<string | null>(null);
const reason = ref('');

watch(show, () => {
  if (show.value) {
    ownerId.value = null;
    reason.value = '';
  }
});

function handleSubmit(): void {
  if (!ownerId.value || !reason.value.trim()) return;
  emit('submit', { ownerId: ownerId.value, reason: reason.value.trim() });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '760px', maxHeight: '85vh' }"
    class="opportunity-transfer"
    title="转移商机"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="80" size="small">
      <NFormItem label="新负责人" required>
        <NSelect
          :value="ownerId"
          :options="userOptions"
          filterable
          placeholder="选择接收人"
          @update:value="v => (ownerId = v)"
        />
      </NFormItem>
      <NFormItem label="转移原因" required>
        <NInput
          :value="reason"
          type="textarea"
          :rows="3"
          placeholder="例如：原负责人离职，客户转由区域团队跟进"
          @update:value="v => (reason = v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">确定转移</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.opportunity-transfer :deep(.n-form-item) {
  margin-bottom: 12px;
}
</style>
