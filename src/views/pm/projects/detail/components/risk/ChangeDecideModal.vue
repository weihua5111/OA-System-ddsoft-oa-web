<script setup lang="ts">
// 20261127-chenweihua：CCB 决议弹窗——approved/rejected/deferred；
// 驳回/搁置必须填意见（动态校验），批准后可去基线 tab 重设（父级提示）。
import { reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import { pmChangeApi } from '@/service/api/pm';
import { requestErrorText } from '@/utils/info';
import type { PmChange } from '@/types/api/pm';
import { pmSettle } from '../../../components/pm-data';
import { CHANGE_DECISION_OPTIONS } from './riskShared';

const props = defineProps<{ show: boolean; change: PmChange | null }>();
const emit = defineEmits<{
  (e: 'update:show', v: boolean): void;
  (e: 'decided', result: string): void;
}>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const submitting = ref(false);

const form = reactive({ result: 'approved', note: '' });

const rules: FormRules = {
  result: { required: true, message: '请选择决议结论', trigger: ['change'] },
  note: {
    key: 'note',
    validator: () => {
      if (form.result !== 'approved' && !form.note.trim()) {
        return new Error('驳回/搁置必须填写意见');
      }
      return true;
    },
    trigger: ['blur', 'input']
  }
};

watch(
  () => props.show,
  v => {
    if (!v) return;
    form.result = 'approved';
    form.note = '';
  }
);

async function submit() {
  if (!props.change) return;
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }
  submitting.value = true;
  const res = await pmSettle(() =>
    pmChangeApi.decide(String(props.change?.id), form.result, form.note.trim() || undefined)
  );
  submitting.value = false;
  if (!res.ok) {
    message.error(requestErrorText(res.error, '决议提交失败'));
    return;
  }
  message.success('决议已提交');
  emit('update:show', false);
  emit('decided', form.result);
}
const modalStyle = { width: '480px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="modalStyle"
    :title="`决议变更 ${change?.changeCode ?? ''}`"
    class="change-decide-modal"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <div class="decide-title">{{ change?.title }}</div>
    <NForm ref="formRef" :model="form" :rules="rules" label-placement="top">
      <NFormItem label="决议结论" path="result">
        <NRadioGroup v-model:value="form.result">
          <NRadioButton v-for="opt in CHANGE_DECISION_OPTIONS" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </NRadioButton>
        </NRadioGroup>
      </NFormItem>
      <NFormItem :label="form.result === 'approved' ? '意见（可选）' : '意见（必填）'" path="note">
        <NInput v-model:value="form.note" type="textarea" :rows="3" maxlength="1000" placeholder="决议意见与理由" />
      </NFormItem>
      <NAlert v-if="form.result === 'approved'" type="info" :bordered="false">
        批准后涉及范围/进度变化的，可去「基线」tab 重设基线留痕（版本 +1）。
      </NAlert>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="submit">提交决议</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.change-decide-modal {
  width: 560px;
  max-width: calc(100vw - 32px);
}
.decide-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
  margin-bottom: 12px;
}
</style>
