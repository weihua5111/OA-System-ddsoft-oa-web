<script setup lang="ts">
// 20261127-chenweihua：立项评审弹窗——approved/rejected/hold 三结论，驳回建议填理由
import { ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { pmProjectApi } from '@/service/api/pm';

const props = defineProps<{ show: boolean; projectId: string }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'done'): void }>();

const message = useMessage();
const result = ref<'approved' | 'rejected' | 'hold'>('approved');
const note = ref('');
const submitting = ref(false);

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
  if (result.value !== 'approved' && !note.value.trim()) {
    message.warning('驳回/搁置时请填写评审意见');
    return;
  }
  submitting.value = true;
  try {
    const res = await pmProjectApi.review(props.projectId, result.value, note.value.trim() || undefined);
    if (res !== null) {
      message.success('评审已提交');
      emit('done');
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
    title="立项评审"
    class="review-modal"
    :mask-closable="false"
    @update:show="emit('update:show', $event)"
  >
    <NForm label-placement="top">
      <NFormItem label="评审结论" required>
        <NRadioGroup v-model:value="result">
          <NRadio value="approved">通过</NRadio>
          <NRadio value="rejected">驳回</NRadio>
          <NRadio value="hold">搁置</NRadio>
        </NRadioGroup>
      </NFormItem>
      <NFormItem label="评审意见" :required="result !== 'approved'">
        <NInput
          v-model:value="note"
          type="textarea"
          :rows="3"
          maxlength="1000"
          show-count
          placeholder="评审意见（驳回/搁置必填）"
        />
      </NFormItem>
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
  width: 480px;
  max-width: calc(100vw - 32px);
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
