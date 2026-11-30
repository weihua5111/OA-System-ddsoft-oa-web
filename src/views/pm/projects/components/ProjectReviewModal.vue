<script setup lang="ts">
// 20261127-chenweihua：立项评审弹窗——approved/rejected/hold 三结论，驳回必填意见（需求 §2.1）
import { computed, nextTick, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import { pmProjectApi } from '@/service/api/pm';
import { focusFirstFormError } from '@/views/pm/composables/form-error';
import { pmData } from './pm-data';

const props = defineProps<{ show: boolean; projectId: string | null; projectName?: string }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'done'): void }>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const result = ref<string>('approved');
const note = ref('');
const submitting = ref(false);

const model = computed(() => ({ result: result.value, note: note.value }));

const rules = computed<FormRules>(() => ({
  note:
    result.value === 'rejected' ? { required: true, message: '驳回时必须填写评审意见', trigger: ['blur', 'input'] } : {}
}));

watch(
  () => props.show,
  v => {
    if (v) {
      result.value = 'approved';
      note.value = '';
    }
  }
);

async function submit() {
  if (!props.projectId) return;
  try {
    await formRef.value?.validate();
  } catch {
    nextTick(() => focusFirstFormError('.review-modal'));
    return;
  }
  submitting.value = true;
  try {
    const ok = await pmData(pmProjectApi.review(props.projectId, result.value, note.value.trim() || undefined));
    if (ok !== null) {
      message.success('评审已提交');
      emit('done');
      emit('update:show', false);
    }
  } finally {
    submitting.value = false;
  }
}
const modalStyle = { width: '720px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="modalStyle"
    :title="`立项评审${projectName ? ` · ${projectName}` : ''}`"
    class="review-modal"
    :mask-closable="false"
    @update:show="emit('update:show', $event)"
  >
    <NForm ref="formRef" :model="model" :rules="rules" label-placement="top">
      <NFormItem label="评审结论" required>
        <NRadioGroup v-model:value="result">
          <NRadio value="approved">通过</NRadio>
          <NRadio value="rejected">驳回</NRadio>
          <NRadio value="hold">搁置</NRadio>
        </NRadioGroup>
      </NFormItem>
      <NFormItem label="评审意见" path="note" :required="result === 'rejected'">
        <NInput
          v-model:value="note"
          type="textarea"
          :rows="3"
          maxlength="500"
          show-count
          :placeholder="result === 'rejected' ? '请说明驳回理由（必填）' : '评审意见（留痕）'"
        />
      </NFormItem>
      <p class="review-hint">通过后可在列表「启动」进入项目工作区；搁置回到评审中，驳回退回草稿可修改后重新提交。</p>
    </NForm>
    <template #footer>
      <div class="modal-footer">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="submit">提交评审</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.review-modal {
  width: 520px;
  max-width: calc(100vw - 32px);
}
.review-hint {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-3);
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
