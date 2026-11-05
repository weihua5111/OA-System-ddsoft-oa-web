<script setup lang="ts">
/**
 * OKR · 评分定稿区
 *
 * 20261010-chenweihua:
 * - 两阶段定稿（v3.1 §M6）：引擎给建议分，人工给最终分 + 理由；
 * - 🔴 调整分值必须填理由（不足 4 字即禁用提交），否则「扣分无依据」无从追溯。
 * 20261104-chenweihua:定稿 emit 给父组件，由父组件调 finalizeScore 接口落库。
 */
import { computed } from 'vue';
import { formatPercent } from '@/views/okr/utils/format';
import type { OkrScore } from '@/types/api/okr';

const props = defineProps<{
  /** 该 KR 的评分记录；无记录时组件展示空态 */
  score?: OkrScore | null;
  /** 周期是否已归档（归档只读，禁止定稿） */
  readOnly?: boolean;
}>();

const emit = defineEmits<{
  (e: 'finalize', payload: { scoreId: string; finalScore: number; finalReason: string }): void;
}>();

/** 定稿值由父级传入初始值、本地state 保存，便于跨区块展示 */
const finalScore = defineModel<number | null>('finalScore', { default: null });
const finalReason = defineModel<string>('finalReason', { default: '' });

/** 🔴 no-eq-null：0 是合法分数，必须用 === null 判未定稿 */
const isFinalized = computed(
  () => props.score !== null && props.score !== undefined && props.score.finalScore !== null
);

const currentScore = computed(() => {
  if (finalScore.value !== null) return finalScore.value;
  if (props.score && props.score.finalScore !== null) return props.score.finalScore;
  return props.score?.suggestScore ?? 0;
});

/** 目标区判定：0.7~0.9 不奖不罚，>0.9 超额，<0.7 需说明 */
const zoneText = computed(() => {
  const value = currentScore.value;
  if (value >= 1.1) return '显著超额：需部门负责人复核';
  if (value > 0.9) return '超出预期：按超额系数加权奖励';
  if (value >= 0.7) return '目标区：完成度合格，评分系数 1.0（不奖不罚）';
  return '低于 70%：需说明扣分原因，扣减部门均分';
});

const canSubmit = computed(() => finalScore.value !== null && finalReason.value.trim().length >= 4);

function submit(): void {
  if (!props.score || !canSubmit.value || props.readOnly) return;
  emit('finalize', {
    scoreId: props.score.id,
    finalScore: finalScore.value as number,
    finalReason: finalReason.value.trim()
  });
}
</script>

<template>
  <div class="okr-score-final">
    <NEmpty v-if="!score" description="该 KR 暂无评分记录" size="small" />
    <template v-else>
      <p class="okr-score-final__summary">
        建议分
        <strong>{{ formatPercent(score.suggestScore, 1) }}</strong>
        · 当前分
        <strong>{{ formatPercent(currentScore, 1) }}</strong>
        <em v-if="isFinalized" class="okr-score-final__tag">已定稿</em>
        <em v-else class="okr-score-final__tag okr-score-final__tag--pending">未定稿</em>
      </p>
      <p class="okr-score-final__zone">{{ zoneText }}</p>
      <p v-if="score.finalReason" class="okr-score-final__reason">定稿理由：{{ score.finalReason }}</p>

      <label class="okr-score-final__label">人工定稿分（0-1）</label>
      <NInputNumber v-model:value="finalScore" :min="0" :max="1" :step="0.01" :disabled="readOnly" />
      <label class="okr-score-final__label">定稿理由</label>
      <NInput
        v-model:value="finalReason"
        type="textarea"
        :rows="2"
        :disabled="readOnly"
        placeholder="调整分值时必填：说明扣分或加分依据"
      />
      <NButton type="primary" :disabled="readOnly || !canSubmit" @click="submit">确认定稿</NButton>
      <p class="okr-score-final__foot">
        KR 最终分 = clamp(建议分 × 调整系数, 0, 1)；O 最终分 = Σ(KR 最终分 × KR 权重)。
      </p>
    </template>
  </div>
</template>

<style scoped>
.okr-score-final {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
}

.okr-score-final__summary,
.okr-score-final__zone,
.okr-score-final__reason,
.okr-score-final__foot {
  margin: 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}

.okr-score-final__summary {
  font-size: 13px;
  color: var(--okr-text-secondary);
}

.okr-score-final__zone {
  color: var(--okr-text-secondary);
}

.okr-score-final__tag {
  margin-left: var(--okr-space-field);
  padding: 1px 6px;
  border-radius: var(--okr-radius-badge);
  background: var(--okr-success-subtle);
  color: var(--okr-success);
  font-style: normal;
}

.okr-score-final__tag--pending {
  background: var(--okr-surface-muted);
  color: var(--okr-text-tertiary);
}

.okr-score-final__label {
  font-size: 12px;
  color: var(--okr-text-secondary);
}
</style>
