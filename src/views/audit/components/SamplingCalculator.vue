<script setup lang="ts">
// 20261225-chenweihua：样本抽取计算器（FE-W01-08，规则 R-TEST-001）。
// 抽样规则：总体 ≤25 全查；总体 >25 时关键控制样本下限 25、非关键 10；样本量不得超过总体。
// 确定性抽样：同一 seed + 总体 + 样本量得到完全相同的下标（0 基、升序），可复现复核；实际抽取由父页面调 /test/sample/extract。
import { computed, ref, watch } from 'vue';
import { NButton, NInput, NInputNumber, NSelect, NTag } from 'naive-ui';
import { SAMPLING_METHOD_OPTIONS } from '../constants-csa-test';
import type { SampleExtractCmd, SampleExtractResult } from '../types/csa-test';

const props = defineProps<{
  populationSize: number;
  sampleSize: number;
  method: string;
  confidenceLevel: string;
  isKeyControl: number;
  seed: string;
  result?: SampleExtractResult | null;
}>();

const emit = defineEmits<{
  (e: 'extract', cmd: SampleExtractCmd): void;
}>();

const populationSize = ref(props.populationSize);
const sampleSize = ref(props.sampleSize);
const method = ref(props.method || 'RANDOM');
const confidenceLevel = ref(props.confidenceLevel || '95');
const isKeyControl = ref(props.isKeyControl);
const seed = ref(props.seed || '');

watch(
  () => [props.populationSize, props.sampleSize, props.method, props.confidenceLevel, props.isKeyControl, props.seed],
  () => {
    populationSize.value = props.populationSize;
    sampleSize.value = props.sampleSize;
    method.value = props.method || 'RANDOM';
    confidenceLevel.value = props.confidenceLevel || '95';
    isKeyControl.value = props.isKeyControl;
    seed.value = props.seed || '';
  }
);

const minSample = computed(() => {
  const pop = Number(populationSize.value) || 0;
  if (pop <= 25) return pop;
  return isKeyControl.value === 1 ? 25 : 10;
});

const sampleExceedMax = computed(() => sampleSize.value > (populationSize.value || 0));

const hint = computed(() => {
  const pop = Number(populationSize.value) || 0;
  if (pop <= 0) return '请填写总体条数';
  if (pop <= 25) return '总体 ≤25，全查（样本量 = 总体）';
  return `总体 >25，${isKeyControl.value === 1 ? '关键控制' : '非关键控制'}样本下限 ${minSample.value}，上限 ${pop}`;
});

const canExtract = computed(
  () =>
    populationSize.value > 0 &&
    sampleSize.value >= minSample.value &&
    sampleSize.value <= populationSize.value &&
    Boolean(seed.value)
);

function onExtract(): void {
  if (!canExtract.value) return;
  const cmd: SampleExtractCmd = {
    populationSize: Number(populationSize.value),
    method: method.value,
    sampleSize: Number(sampleSize.value),
    seed: seed.value,
    confidenceLevel: confidenceLevel.value,
    isKeyControl: Number(isKeyControl.value)
  };
  emit('extract', cmd);
}

const resultNos = computed(() => props.result?.sampleNos || []);
</script>

<template>
  <div class="sc">
    <div class="sc-grid">
      <div class="sc-field">
        <label>抽样方法</label>
        <NSelect
          v-model:value="method"
          size="small"
          :options="SAMPLING_METHOD_OPTIONS as { label: string; value: string }[]"
        />
      </div>
      <div class="sc-field">
        <label>总体条数</label>
        <NInputNumber v-model:value="populationSize" size="small" :min="0" style="width: 100%" />
      </div>
      <div class="sc-field">
        <label>样本量</label>
        <NInputNumber v-model:value="sampleSize" size="small" :min="0" :max="populationSize" style="width: 100%" />
      </div>
      <div class="sc-field">
        <label>置信水平</label>
        <NSelect
          v-model:value="confidenceLevel"
          size="small"
          :options="[
            { label: '90%', value: '90' },
            { label: '95%', value: '95' },
            { label: '99%', value: '99' }
          ]"
        />
      </div>
      <div class="sc-field">
        <label>抽样种子</label>
        <NInput v-model:value="seed" size="small" placeholder="如 SEED-2026-0005" />
      </div>
      <div class="sc-field">
        <label>关键控制</label>
        <NTag size="small" :bordered="false">{{ isKeyControl === 1 ? '关键' : '非关键' }}</NTag>
      </div>
    </div>
    <div class="sc-hint" :class="{ warn: sampleExceedMax }">{{ hint }}</div>
    <div class="sc-actions">
      <NButton size="small" type="primary" :disabled="!canExtract" @click="onExtract">抽取样本</NButton>
      <span v-if="result" class="sc-result-meta">
        种子
        <b>{{ result.seed }}</b>
        · 抽取 {{ result.sampleSize }} 个 · 同种子可复现
      </span>
    </div>
    <div v-if="result && resultNos.length" class="sc-nos">
      <NTag v-for="no in resultNos.slice(0, 20)" :key="no" size="tiny" :bordered="false" class="sc-no">
        {{ no }}
      </NTag>
      <span v-if="resultNos.length > 20" class="sc-more">… 共 {{ resultNos.length }} 个样本</span>
    </div>
  </div>
</template>

<style scoped>
.sc {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.sc-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px 16px;
}
.sc-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  font-size: 12px;
}
.sc-field label {
  color: var(--pv-muted);
}
.sc-hint {
  font-size: 12px;
  color: var(--pv-text-2);
}
.sc-hint.warn {
  color: var(--pv-error);
}
.sc-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}
.sc-result-meta {
  font-size: 12px;
  color: var(--pv-muted);
}
.sc-result-meta b {
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.sc-nos {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
.sc-no {
  margin: 0;
}
.sc-more {
  font-size: 12px;
  color: var(--pv-muted);
}
</style>
