<script setup lang="ts">
/**
 * OKR · 打卡表单（KR 详情 / 打卡页复用）
 *
 * 20261010-chenweihua:
 * - 写入类操作仅前端本地 state（团队决策 #4），组件只emit 事件、不自己发请求，
 *   这样同一份表单既能挂在详情页也能挂在打卡页；
 * - 🔴 提交只上报指标值与信心度，**不**依据任务进度自动推算，
 *   避免绕过 v3.1 §2 的「人工确认后写 currentValue」约定。
 *
 * 20261106-chenweihua：字段名与档位对齐后端 `OkrCheckinInput` ——
 * 周次是 `cycleWeek`（旧 `week` 后端不认，会静默按第 1 周落库），
 * 描述是 `progressDesc`，信心度取 `on_track | at_risk | off_track`
 * （旧默认值 `'MEDIUM'` 不在后端枚举里，保存后必然读回另一个值）。
 * `keyResultId` 改由 props 传入：组件此前 emit 一个空串，调用方还得自己补，
 * 而「谁忘记补」编译期看不出来。
 */
import { ref } from 'vue';
import { CONFIDENCE_NO_PENALTY_HINT, CONFIDENCE_OPTIONS, confidenceLabel } from '@/views/okr/utils/confidence';
import { PLACEHOLDER } from '@/views/okr/utils/format';
import type { Confidence, OkrCheckinInput } from '@/types/api/okr';

const props = withDefaults(
  defineProps<{
    /** 打哪个 KR（提交时原样带上，避免调用方各自补） */
    keyResultId: string;
    /** 周期内第几周（1 起），由调用方按当前打卡日历给出 */
    cycleWeek: number;
    /** 上一次上报的指标值 */
    lastValue?: number | null;
    /** 是否禁用（周期已归档只读） */
    disabled?: boolean;
  }>(),
  { lastValue: null, disabled: false }
);

const emit = defineEmits<{ (e: 'submit', payload: OkrCheckinInput): void }>();

const currentValue = ref<number | null>(null);
const confidence = ref<Confidence>('on_track');
const note = ref('');

// 本仓 ESLint 禁 v-model:value，故每个控件配一个显式 setter（参数类型按 naive-ui 的 emit 签名）
function setCurrentValue(value: number | null): void {
  currentValue.value = value;
}

function setConfidence(value: Confidence | string | number): void {
  confidence.value = value as Confidence;
}

function setNote(value: string): void {
  note.value = value;
}

function submit(): void {
  if (props.disabled || currentValue.value === null) return;
  emit('submit', {
    keyResultId: props.keyResultId,
    cycleWeek: props.cycleWeek,
    currentValue: currentValue.value,
    confidence: confidence.value,
    progressDesc: note.value.trim() || undefined
  });
  currentValue.value = null;
  note.value = '';
}
</script>

<template>
  <div class="okr-checkin-form">
    <label class="okr-checkin-form__label">本周指标值</label>
    <NInputNumber
      class="okr-checkin-form__control"
      :value="currentValue"
      :disabled="disabled"
      @update:value="setCurrentValue"
    />
    <p class="okr-checkin-form__hint">
      上次上报 {{ lastValue ?? PLACEHOLDER }}，本次将上报 {{ currentValue ?? PLACEHOLDER }}
    </p>

    <label class="okr-checkin-form__label">本周信心度</label>
    <NRadioGroup
      :value="confidence"
      class="okr-checkin-form__control"
      :disabled="disabled"
      @update:value="setConfidence"
    >
      <NRadioButton v-for="level in CONFIDENCE_OPTIONS" :key="level" :value="level">
        {{ confidenceLabel(level) }}
      </NRadioButton>
    </NRadioGroup>

    <label class="okr-checkin-form__label">进展描述</label>
    <NInput
      type="textarea"
      :rows="3"
      :value="note"
      :disabled="disabled"
      placeholder="本周做了什么？遇到了什么问题？"
      @update:value="setNote"
    />

    <NSpace align="center">
      <NButton type="primary" :disabled="disabled || currentValue === null" @click="submit">提交打卡</NButton>
      <span class="okr-checkin-form__foot">{{ CONFIDENCE_NO_PENALTY_HINT }}</span>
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
