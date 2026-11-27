<script setup lang="ts">
// 20261127-chenweihua：交付物验收弹窗（accepted/rejected）
import { ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { request } from '@/service/request';
import type { PmDocument } from '@/types/api/pm';

const props = defineProps<{
  show: boolean;
  doc: PmDocument | null;
}>();

const emit = defineEmits<{
  (e: 'update:show', v: boolean): void;
  (e: 'saved'): void;
}>();

const message = useMessage();
const result = ref<'accepted' | 'rejected'>('accepted');
const submitting = ref(false);

watch(
  () => props.show,
  v => {
    if (v) result.value = 'accepted';
  }
);

async function submit() {
  if (!props.doc) return;
  submitting.value = true;
  try {
    // 20261127-chenweihua：契约缺口——共享 pmDocApi.accept 传 {result}，
    // 后端 PmDocController.accept 读 cmd.get("status")，直接调用必然验收失败。
    // 共享 api 文件不可改，此处按后端真实契约直发 {status}；共享 api 修正后应切回 pmDocApi.accept。
    await request<undefined>({
      url: `/pm/doc/${props.doc.id}/accept`,
      method: 'post',
      data: { status: result.value }
    });
    message.success(result.value === 'accepted' ? '验收已通过' : '验收已驳回');
    emit('saved');
    emit('update:show', false);
  } catch {
    // 全局已提示
  } finally {
    submitting.value = false;
  }
}
const modalStyle = { width: '520px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="modalStyle"
    :title="`交付物验收：${doc?.name ?? ''}`"
    class="doc-accept-modal"
    :mask-closable="false"
    @update:show="emit('update:show', $event)"
  >
    <p class="accept-hint">当前 v{{ doc?.currentVersion ?? 1 }}，验收结果将通知上传者。</p>
    <NRadioGroup v-model:value="result">
      <NSpace vertical>
        <NRadio value="accepted">通过验收</NRadio>
        <NRadio value="rejected">驳回（需重新提交新版本）</NRadio>
      </NSpace>
    </NRadioGroup>
    <template #footer>
      <div class="modal-footer">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="submit">提交验收结果</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.doc-accept-modal {
  width: 420px;
}
.accept-hint {
  margin: 0 0 12px;
  font-size: 12px;
  color: var(--text-2);
}
.modal-footer {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
</style>
