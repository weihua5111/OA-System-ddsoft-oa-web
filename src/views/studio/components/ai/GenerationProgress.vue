<script setup lang="ts">
/**
 * 流式生成进度（STUDIO-FE-04）：阶段步/阶段文案/delta 文本/校验与修复/视觉指标/token 用量/容错诊断。
 * 所有模型文本以纯文本插值展示，不注入 HTML/脚本/外链。
 * 20261228-chenweihua STUDIO-FE-04
 */
import { computed } from 'vue';
import type {
  GenerationDiagnostic,
  GenerationEventName,
  GenerationSirPayload,
  GenerationUsage,
  GenerationValidationIssue,
  GenerationVisualDiffPayload
} from '../../core/ai/generationTypes';

const props = defineProps<{
  busy: boolean;
  stageText: string;
  steps: { key: GenerationEventName; label: string; reached: boolean }[];
  deltaText: string;
  validationOk: boolean | null;
  validationErrors: GenerationValidationIssue[];
  repairs: { round: number; errors: GenerationValidationIssue[] }[];
  sir: GenerationSirPayload | null;
  visualDiffs: GenerationVisualDiffPayload[];
  usage: GenerationUsage | null;
  runId: string;
  runStatus: string;
  diagnostics: GenerationDiagnostic[];
  maxOutputTokens: number;
  budgetNotice: string;
}>();

defineEmits<{
  (e: 'stop'): void;
}>();

const showProgress = computed(() => props.busy || Boolean(props.stageText) || props.steps.some(step => step.reached));
const latestVisualDiff = computed(() => props.visualDiffs[props.visualDiffs.length - 1] ?? null);
const errorPreview = computed(() => props.validationErrors.slice(0, 5));
</script>

<template>
  <section v-if="showProgress" class="wb-progress" data-role="generation-progress">
    <header class="wb-progress__head">
      <strong>生成进度</strong>
      <span v-if="runStatus" class="wb-progress__meta">状态 {{ runStatus }}</span>
      <button v-if="busy" type="button" class="wb-btn" @click="$emit('stop')">停止生成</button>
    </header>

    <p v-if="stageText" class="wb-progress__stage">{{ stageText }}</p>
    <p v-if="runId" class="wb-progress__meta">runId {{ runId }} · 输出预算 {{ maxOutputTokens }}</p>

    <ol class="wb-progress__steps">
      <li v-for="step in steps" :key="step.key" class="wb-progress__step" :class="{ 'is-reached': step.reached }">
        {{ step.label }}
      </li>
    </ol>

    <p v-if="budgetNotice" class="wb-progress__notice" data-role="budget-notice">{{ budgetNotice }}</p>

    <p v-if="validationOk !== null" class="wb-progress__meta">
      严格校验：{{ validationOk ? '通过' : `未通过（${validationErrors.length} 条问题）` }}
    </p>
    <ul v-if="!validationOk && errorPreview.length" class="wb-progress__issues">
      <li v-for="(issue, index) in errorPreview" :key="`e-${index}`">
        [{{ issue.code }}] {{ issue.path || '-' }}：{{ issue.message }}
      </li>
    </ul>
    <p v-if="repairs.length" class="wb-progress__meta">
      自动修复 {{ repairs.length }} 轮：
      <span v-for="(item, index) in repairs" :key="`r-${index}`">
        第 {{ item.round }} 轮（{{ item.errors.length }} 条）{{ index < repairs.length - 1 ? '，' : '' }}
      </span>
    </p>

    <p v-if="sir" class="wb-progress__meta">
      视觉解析：{{ sir.source }} · 视口 {{ sir.viewport }} · 区块 {{ sir.sections.length }} · 图表
      {{ sir.charts.length }} · 置信度 {{ Math.round(sir.confidence * 100) }}%
    </p>
    <p v-if="latestVisualDiff" class="wb-progress__meta">
      视觉对比第 {{ latestVisualDiff.round }} 轮：SSIM {{ latestVisualDiff.ssim.toFixed(3) }} · 区块一致
      {{ latestVisualDiff.blockConsistency.toFixed(3) }} · 文本准确 {{ latestVisualDiff.textAccuracy.toFixed(3) }}
    </p>

    <pre v-if="deltaText" class="wb-progress__delta">{{ deltaText }}</pre>

    <p v-if="usage" class="wb-progress__meta">
      token 用量：prompt {{ usage.promptTokens }} · completion {{ usage.completionTokens }} · 耗时
      {{ usage.latencyMs }} ms
    </p>

    <details v-if="diagnostics.length" class="wb-progress__diag">
      <summary>容错诊断 {{ diagnostics.length }} 条</summary>
      <ul>
        <li v-for="(item, index) in diagnostics" :key="`g-${index}`">
          [{{ item.kind }}]{{ item.event ? ` ${item.event}` : '' }} {{ item.message }}
        </li>
      </ul>
    </details>
  </section>
</template>

<style scoped>
.wb-progress {
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 8px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
}
.wb-progress__head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.wb-progress__head .wb-btn {
  margin-left: auto;
}
.wb-progress__stage {
  margin: 0;
  font-weight: 600;
}
.wb-progress__meta {
  margin: 0;
  color: var(--studio-fg-muted, #64748b);
}
.wb-progress__steps {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.wb-progress__step {
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 999px;
  padding: 1px 8px;
  color: var(--studio-fg-muted, #94a3b8);
}
.wb-progress__step.is-reached {
  background: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color));
  color: #fff;
}
.wb-progress__notice {
  margin: 0;
  padding: 6px 8px;
  border-radius: 6px;
  background: #fffbeb;
  color: #92400e;
}
.wb-progress__issues {
  margin: 0;
  padding-left: 16px;
  color: #b45309;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.wb-progress__delta {
  margin: 0;
  max-height: 160px;
  overflow: auto;
  font-size: 11px;
  white-space: pre-wrap;
  background: var(--studio-muted, #f8fafc);
  border-radius: 6px;
  padding: 8px;
}
.wb-progress__diag {
  color: var(--studio-fg-muted, #64748b);
}
.wb-progress__diag ul {
  margin: 4px 0 0;
  padding-left: 16px;
}
.wb-btn {
  border: 1px solid var(--studio-border, #e2e8f0);
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  border-radius: 6px;
  padding: 4px 10px;
  font-size: 12px;
  cursor: pointer;
}
</style>
