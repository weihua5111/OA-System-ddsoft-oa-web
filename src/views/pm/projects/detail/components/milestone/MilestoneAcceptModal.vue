<script setup lang="ts">
// 20261127-chenweihua：里程碑验收弹窗——accepted 写实际日期（后端记当天）；rejected 必填意见
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import { pmMilestoneApi } from '@/service/api/pm';
import type { PmMilestone } from '@/types/api/pm';
import { pmCall } from '../f7Request';

const props = defineProps<{ show: boolean; milestone: PmMilestone | null }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'done'): void }>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const submitting = ref(false);

const form = ref<{ result: 'accepted' | 'rejected'; note: string }>({ result: 'accepted', note: '' });

function onResultChange(v: string | number | boolean) {
  form.value.result = v === 'rejected' ? 'rejected' : 'accepted';
}

watch(
  () => props.show,
  v => {
    if (v) form.value = { result: 'accepted', note: '' };
  }
);

const rules = computed<FormRules>(() => ({
  note: {
    required: form.value.result === 'rejected',
    message: '验收不通过必须填写意见',
    trigger: ['blur', 'input']
  }
}));

function close() {
  emit('update:show', false);
}

async function submit() {
  if (!props.milestone) return;
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }
  submitting.value = true;
  try {
    await pmCall(pmMilestoneApi.accept(props.milestone.id, form.value.result, form.value.note.trim() || undefined));
    message.success(form.value.result === 'accepted' ? '验收通过，里程碑已达成' : '已记录验收不通过');
    close();
    emit('done');
  } catch {
    // 错误全局已提示（如已通过不可重复验收）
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
    :title="`里程碑验收：${milestone?.name || ''}`"
    class="milestone-accept-modal"
    :mask-closable="false"
    @update:show="emit('update:show', $event)"
  >
    <div class="accept-meta">
      <span>计划日期 {{ milestone?.plannedDate || '—' }}</span>
      <span v-if="milestone?.ownerName">负责人 {{ milestone.ownerName }}</span>
    </div>
    <NForm ref="formRef" :model="form" :rules="rules" label-placement="top" require-mark-placement="left">
      <NFormItem label="验收结论" path="result">
        <NRadioGroup :value="form.result" @update:value="onResultChange">
          <NRadio value="accepted">通过（达成）</NRadio>
          <NRadio value="rejected">不通过</NRadio>
        </NRadioGroup>
      </NFormItem>
      <NFormItem label="验收意见" path="note">
        <NInput
          v-model:value="form.note"
          type="textarea"
          :rows="3"
          :maxlength="500"
          :placeholder="form.result === 'rejected' ? '不通过原因（必填）' : '验收意见（可选）'"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <div class="modal-footer">
        <NButton @click="close">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="submit">提交验收</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.milestone-accept-modal {
  width: 460px;
  max-width: calc(100vw - 32px);
}
.accept-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 12px;
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
