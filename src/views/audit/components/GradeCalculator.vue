<script setup lang="ts">
// 20261225-chenweihua：三维定级计算器（R-DEF-001）。金额 / 性质 / 可能性三维输入，
// 实时调 grade 接口取后端定级分、等级与计算明细；结果与规则口径一致，可一键回填缺陷等级。
import { computed, onMounted, ref, watch } from 'vue';
import { NButton, NInputNumber, NSelect, NTag } from 'naive-ui';
import { defEvalExtApi } from '../api/def-eval-ext-api';
import { errText } from '../feedback';
import type { DeficiencyGradeResult } from '../types/def-eval-ext';

const props = defineProps<{
  initial?: { impactAmount?: number | null; natureScore?: number | null; likelihoodScore?: number | null };
  readonly?: boolean;
}>();

const emit = defineEmits<{ apply: [result: DeficiencyGradeResult] }>();

const amount = ref<number | null>(props.initial?.impactAmount ?? null);
const nature = ref<number | null>(props.initial?.natureScore ?? null);
const likelihood = ref<number | null>(props.initial?.likelihoodScore ?? null);
const result = ref<DeficiencyGradeResult | null>(null);
const loading = ref(false);
const err = ref('');

const scoreOptions = [1, 2, 3, 4, 5].map(v => ({ value: v, label: `${v} 分` }));

const levelTagType = computed<'error' | 'warning' | 'info' | 'default'>(() => {
  const code = result.value?.levelCode;
  if (code === 'MAJOR') return 'error';
  if (code === 'IMPORTANT') return 'warning';
  if (code === 'GENERAL') return 'info';
  return 'default';
});

async function run(): Promise<void> {
  if (amount.value == null || nature.value == null || likelihood.value == null) {
    result.value = null;
    return;
  }
  loading.value = true;
  err.value = '';
  try {
    const r = await defEvalExtApi.deficiency.grade({
      impactAmount: Number(amount.value),
      natureScore: Number(nature.value),
      likelihoodScore: Number(likelihood.value)
    });
    result.value = r;
  } catch (e) {
    err.value = errText(e, '定级计算失败');
    result.value = null;
  } finally {
    loading.value = false;
  }
}

watch([amount, nature, likelihood], () => run());

onMounted(run);

function apply(): void {
  if (result.value) emit('apply', result.value);
}
</script>

<template>
  <div class="gc">
    <div class="gc-inputs">
      <div class="g-row">
        <label>影响金额（元）</label>
        <NInputNumber
          v-model:value="amount"
          :disabled="readonly"
          size="small"
          :min="0"
          :precision="2"
          placeholder="如 1200000"
          style="width: 150px"
        />
      </div>
      <div class="g-row">
        <label>性质分</label>
        <NSelect
          v-model:value="nature"
          :disabled="readonly"
          size="small"
          :options="scoreOptions"
          placeholder="1~5"
          style="width: 110px"
        />
      </div>
      <div class="g-row">
        <label>可能性分</label>
        <NSelect
          v-model:value="likelihood"
          :disabled="readonly"
          size="small"
          :options="scoreOptions"
          placeholder="1~5"
          style="width: 110px"
        />
      </div>
    </div>

    <div v-if="err" class="gc-err">{{ err }}</div>

    <div v-if="loading" class="gc-hint">定级计算中…</div>
    <div v-else-if="!result && !err" class="gc-hint">填写影响金额、性质分与可能性分后自动定级</div>

    <div v-if="result" class="gc-result">
      <div class="gc-score">
        <span class="num">{{ result.totalScore }}</span>
        <span class="label">定级总分</span>
        <NTag size="small" :bordered="false" :type="levelTagType">{{ result.levelLabel }}</NTag>
      </div>
      <div class="gc-detail">
        <span>金额档：第 {{ result.amountBand }} 档（得分 {{ result.amountScore }}）</span>
        <span>性质：{{ result.nature }} 分</span>
        <span>可能性：{{ result.likelihood }} 分</span>
        <span class="rule">规则：{{ result.ruleCode }}</span>
      </div>
      <NButton v-if="!readonly" size="small" type="primary" :disabled="!result" @click="apply">回填缺陷等级</NButton>
    </div>
  </div>
</template>

<style scoped>
.gc {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.gc-inputs {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 16px;
}
.g-row {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.gc-err {
  font-size: 12px;
  color: var(--pv-error);
}
.gc-hint {
  font-size: 12px;
  color: var(--pv-muted);
  padding: 8px 12px;
  border: 1px dashed var(--pv-border);
  border-radius: var(--pv-radius-sm);
}
.gc-result {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 12px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.gc-score {
  display: flex;
  align-items: center;
  gap: 8px;
}
.gc-score .num {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.gc-score .label {
  font-size: 12px;
  color: var(--pv-muted);
}
.gc-detail {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  flex: 1 1 auto;
  font-size: 12px;
  color: var(--pv-text-2);
}
.gc-detail .rule {
  color: var(--pv-muted);
}
</style>
