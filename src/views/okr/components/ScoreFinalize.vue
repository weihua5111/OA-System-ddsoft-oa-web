<script setup lang="ts">
/**
 * OKR · 评分定稿区
 *
 * 20261010-chenweihua:
 * - 两阶段定稿（v3.1 §M6）：引擎给建议分，人工给最终分 + 理由；
 * - 🔴 调整分值必须填理由（不足 4 字即禁用提交），否则「扣分无依据」无从追溯。
 * 20261104-chenweihua:定稿 emit 给父组件，由父组件调 finalizeScore 接口落库。
 *
 * 20261106-chenweihua：两处对齐后端 ——
 * 1. 理由字段是 `adjustReason`（后端列名 adjust_reason），不是 `finalReason`；
 *    旧 emit 的键名会让调用方以为传了理由，实际后端收到 undefined。
 * 2. 档位改用后端 `scoreLevel`（excellent ≥0.7 / good ≥0.4 / poor <0.4）。
 *    旧的「0.9~1.1 超额 / ≥1.1 复核」四段区间**在本仓不可能出现**：
 *    `ScoringEngine.calcScore` 把分数夹在 0-1，1.1 那两档永远命中不到，
 *    留着等于在界面上承诺一套后端没有的规则。
 * 3. 已锁定（`lockedFlag='1'`）只读：后端 finalize 会拒，界面先把话说清楚。
 */
import { computed, ref, watch } from 'vue';
import { formatScore, formatScoreLevel, scoreLevelColor } from '@/views/okr/utils/format';
import type { OkrScore } from '@/types/api/okr';

const props = withDefaults(
  defineProps<{
    /** 该 KR 的评分记录；无记录时组件展示空态 */
    score?: OkrScore | null;
    /** 周期已归档或评分已锁定（只读，禁止定稿） */
    readOnly?: boolean;
  }>(),
  { score: null, readOnly: false }
);

const emit = defineEmits<{
  (e: 'finalize', payload: { scoreId: string; finalScore: number; adjustReason: string }): void;
}>();

/** 定稿分与理由：随评分记录变化重置，避免上一周期的残值被当成新的输入 */
const finalScore = ref<number | null>(null);
const adjustReason = ref('');

watch(
  () => props.score,
  score => {
    finalScore.value = score?.finalScore ?? null;
    adjustReason.value = '';
  },
  { immediate: true }
);

/** 🔴 no-eq-null：0 是合法分数，必须用 === null 判未定稿 */
const isFinalized = computed(() => props.score !== null && props.score?.finalScore !== null);

const isLocked = computed(() => props.score?.lockedFlag === '1');

const displayScore = computed(() => props.score?.finalScore ?? props.score?.suggestScore ?? null);

/** 档位文案与配色都取后端的 scoreLevel；未评分时不给档位 */
const levelText = computed(() => formatScoreLevel(props.score?.scoreLevel));

const levelColor = computed(() => scoreLevelColor(props.score?.scoreLevel));

/** 后端允许 adjustReason 选填，但人工分≠建议分时不填就无从追溯，故前端也拦 */
const needReason = computed(() => {
  if (finalScore.value === null || !props.score) return false;
  return finalScore.value !== props.score.suggestScore;
});

const canSubmit = computed(
  () => finalScore.value !== null && (!needReason.value || adjustReason.value.trim().length >= 4)
);

function setFinalScore(value: number | null): void {
  finalScore.value = value;
}

function setAdjustReason(value: string): void {
  adjustReason.value = value;
}

function submit(): void {
  if (!props.score || !canSubmit.value || props.readOnly || isLocked.value) return;
  emit('finalize', {
    scoreId: props.score.id,
    finalScore: finalScore.value as number,
    adjustReason: adjustReason.value.trim()
  });
}
</script>

<template>
  <div class="okr-score-final">
    <NEmpty v-if="!score" description="该 KR 暂无评分记录" size="small" />
    <template v-else>
      <p class="okr-score-final__summary">
        建议分
        <strong>{{ formatScore(score.suggestScore) }}</strong>
        · 当前分
        <strong>{{ formatScore(displayScore) }}</strong>
        · 档位
        <strong :style="{ color: levelColor }">{{ levelText }}</strong>
        <em v-if="isFinalized" class="okr-score-final__tag">已定稿</em>
        <em v-else class="okr-score-final__tag okr-score-final__tag--pending">未定稿</em>
        <em v-if="isLocked" class="okr-score-final__tag okr-score-final__tag--locked">已锁定</em>
      </p>
      <p v-if="score.scoreBasis" class="okr-score-final__zone">评分依据：{{ score.scoreBasis }}</p>
      <p v-if="score.adjustReason" class="okr-score-final__reason">定稿理由：{{ score.adjustReason }}</p>

      <label class="okr-score-final__label">人工定稿分（0-1）</label>
      <NInputNumber
        :value="finalScore"
        :min="0"
        :max="1"
        :step="0.01"
        :disabled="readOnly || isLocked"
        @update:value="setFinalScore"
      />
      <label class="okr-score-final__label">定稿理由{{ needReason ? '（与建议分不一致，必填）' : '' }}</label>
      <NInput
        type="textarea"
        :rows="2"
        :value="adjustReason"
        :disabled="readOnly || isLocked"
        placeholder="调整分值时必填：说明扣分或加分依据"
        @update:value="setAdjustReason"
      />
      <NButton type="primary" :disabled="readOnly || isLocked || !canSubmit" @click="submit">确认定稿</NButton>
      <p class="okr-score-final__foot">O 最终分 = Σ(KR 最终分 × KR 权重)，KR 分与建议分之差须由定稿理由说明。</p>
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

.okr-score-final__tag--locked {
  background: var(--okr-warning-subtle);
  color: var(--okr-warning);
}

.okr-score-final__label {
  font-size: 12px;
  color: var(--okr-text-secondary);
}
</style>
