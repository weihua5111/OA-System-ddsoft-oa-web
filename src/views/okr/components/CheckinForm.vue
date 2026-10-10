<script setup lang="ts">
/**
 * OKR · 打卡表单（KR 详情 / 打卡页复用）
 *
 * 20261010-chenweihua:
 * - 写入类操作仅前端本地 state（团队决策 #4），组件只emit 事件、不自己发请求，
 *   这样同一份表单既能挂在详情页也能挂在打卡页；
 * - 🔴 提交只上报指标值与信心度，**不**依据任务进度自动推算，
 *   避免绕过 v3.1 §2 的「人工确认后写 currentValue」约定。
 */
import { ref } from 'vue';
import { CONFIDENCE_OPTIONS, confidenceLabel } from '@/views/okr/utils/confidence';
import type { Confidence, OkrCheckinInput } from '@/types/api/okr';

const props = withDefaults(
  defineProps<{
    /** 上一次上报的指标值 */
    lastValue?: number | null;
    /** 本周周次 */
    week?: number;
    /** 是否禁用（周期已归档只读） */
    disabled?: boolean;
  }>(),
  { lastValue: null, week: 1, disabled: false }
);

const emit = defineEmits<{ (e: 'submit', payload: OkrCheckinInput): void }>();

const currentValue = ref<number | null>(null);
const confidence = ref<Confidence>('MEDIUM');
const note = ref('');

function submit(): void {
  if (props.disabled || currentValue.value === null) return;
  emit('submit', {
    keyResultId: '',
    week: props.week,
    currentValue: currentValue.value,
    confidence: confidence.value,
    progressNote: note.value
  });
  currentValue.value = null;
  note.value = '';
}
</script>

<template>
  <div class="okr-checkin-form">
    <label class="okr-checkin-form__label">本周指标值</label>
    <NInputNumber v-model:value="currentValue" class="okr-checkin-form__control" :disabled="disabled" />
    <p class="okr-checkin-form__hint">上次上报 {{ lastValue ?? '--' }}，本次将上报 {{ currentValue ?? '--' }}</p>

    <label class="okr-checkin-form__label">本周信心度</label>
    <NRadioGroup v-model:value="confidence" class="okr-checkin-form__control" :disabled="disabled">
      <NRadioButton v-for="level in CONFIDENCE_OPTIONS" :key="level" :value="level">
        {{ confidenceLabel(level) }}
      </NRadioButton>
    </NRadioGroup>

    <label class="okr-checkin-form__label">进展描述</label>
    <NInput
      v-model:value="note"
      type="textarea"
      :rows="3"
      :disabled="disabled"
      placeholder="本周做了什么？遇到了什么问题？"
    />

    <NSpace align="center">
      <NButton type="primary" :disabled="disabled || currentValue === null" @click="submit">提交打卡</NButton>
      <span class="okr-checkin-form__foot">信心度不参与评分，仅用于风险识别与干预触发。</span>
    </NSpace>
  </div>
</template>

<style scoped>
.okr-checkin-form {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
}

.okr-checkin-form__label {
  font-size: 12px;
  color: var(--okr-text-secondary);
}

.okr-checkin-form__control {
  max-width: 320px;
}

.okr-checkin-form__hint,
.okr-checkin-form__foot {
  margin: 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}
</style>
