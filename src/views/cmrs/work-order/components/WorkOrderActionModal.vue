<script setup lang="ts">
/**
 * 工单处理弹窗（完结 / 退回共用）
 *
 * 20261026-chenweihua：处理结果必填 ——
 * 工单完结后是售后追溯的唯一凭据，只留一个「已完结」而不写怎么处理的，
 * 客户再来问时没人能回答；退回不写原因，处理人也不知道要改什么。
 */
import { ref, watch } from 'vue';

interface Props {
  /** 动作类型：完结 / 退回 */
  mode: 'finish' | 'return';
  /** 提交中 */
  submitting: boolean;
}

defineProps<Props>();

const emit = defineEmits<{
  /** 提交处理内容 */
  submit: [content: string];
}>();

const show = defineModel<boolean>('show', { required: true });

const content = ref('');

watch(show, () => {
  if (show.value) content.value = '';
});

function handleSubmit(): void {
  if (!content.value.trim()) return;
  emit('submit', content.value.trim());
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    class="work-order-action"
    :title="mode === 'finish' ? '完结工单' : '退回工单'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm label-placement="left" label-width="88" size="small">
      <NFormItem :label="mode === 'finish' ? '处理结果' : '退回原因'" required>
        <NInput
          :value="content"
          type="textarea"
          :rows="4"
          :placeholder="mode === 'finish' ? '说明处理过程与结果' : '说明需要补充或修正的内容'"
          @update:value="v => (content = v)"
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
.work-order-action :deep(.n-form-item) {
  margin-bottom: 12px;
}
</style>
