<script setup lang="ts">
// 20261227-chenweihua：IT 审计标杆 —— 本地 AI 研判卡（确定性规则基于本页数据：风险提示带数字、证据核验、提纲草稿导出；只读建议）。
import { computed, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { SpecialTypeDef } from '../../../demo/ext/special-expansion-types';
import { downloadItAiOutlineWord } from './it-bench-export';
import { buildItbAi, itbStore } from './it-bench-data';

const props = defineProps<{ cat?: SpecialTypeDef }>();

defineOptions({ name: 'ItbAiJudge' });

const tick = ref(0);
const ai = computed(() => buildItbAi(itbStore, props.cat, tick.value));

const readyEvidence = computed(() => ai.value.evidence.filter(e => e.status === 'READY'));
const missingEvidence = computed(() => ai.value.evidence.filter(e => e.status === 'MISSING'));

function regenerate(): void {
  tick.value += 1;
}

function exportWord(): void {
  downloadItAiOutlineWord(ai.value, props.cat);
}

function riskTagType(level: 'HIGH' | 'MID' | 'LOW'): 'error' | 'warning' | 'success' {
  if (level === 'HIGH') return 'error';
  if (level === 'MID') return 'warning';
  return 'success';
}
</script>

<template>
  <section id="itb-sec-ai" class="itb-panel">
    <div class="itb-panel-head">
      <div class="itb-title-wrap">
        <h3 class="itb-title">本地 AI 研判卡 · 风险提示 / 证据核验 / 报告提纲</h3>
        <span class="itb-sub">
          {{ ai.engine }}；生成时间 {{ ai.generatedAt }}。规则仅读取本页演示数据，不调用后端、不修改业务事实。
        </span>
      </div>
      <div class="itb-actions">
        <NButton size="small" @click="regenerate">重新计算</NButton>
        <NButton size="small" type="primary" @click="exportWord">导出研判提纲 Word</NButton>
      </div>
    </div>

    <div class="itb-ai-grid">
      <div class="itb-ai-card">
        <h4 class="itb-ai-card-title">风险提示（数字来自本页台账与模型）</h4>
        <div v-for="(t, i) in ai.riskTips" :key="i" class="itb-tip" :class="`is-${t.level}`">
          <div class="itb-tip-head">
            <NTag size="small" :bordered="false" :type="riskTagType(t.level)">
              {{ t.level === 'HIGH' ? '高风险' : t.level === 'MID' ? '中风险' : '低风险' }}
            </NTag>
            <span>{{ t.title }}</span>
          </div>
          <p>{{ t.detail }}</p>
          <p class="itb-tip-sug">建议程序：{{ t.suggestion }}</p>
        </div>
      </div>

      <div class="itb-ai-card">
        <h4 class="itb-ai-card-title">
          证据核验清单（已具备 {{ readyEvidence.length }} / 待补充 {{ missingEvidence.length }}）
        </h4>
        <div v-for="e in readyEvidence" :key="e.item" class="itb-evidence-item">
          <NTag size="small" type="success" :bordered="false">已具备</NTag>
          <div class="itb-ev-text">
            {{ e.item }}
            <span class="itb-ev-src">来源：{{ e.source }}</span>
          </div>
        </div>
        <div v-for="e in missingEvidence" :key="e.item" class="itb-evidence-item">
          <NTag size="small" type="warning" :bordered="false">待补充</NTag>
          <div class="itb-ev-text">
            {{ e.item }}
            <span class="itb-ev-src">来源：{{ e.source }}；责任方：{{ e.owner || '—' }}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="itb-ai-card itb-mt-12">
      <h4 class="itb-ai-card-title">底稿 / 报告提纲草稿（可导出 Word）</h4>
      <div class="itb-outline">
        <div v-for="s in ai.outline" :key="s.heading" class="itb-outline-section">
          <h4>{{ s.heading }}</h4>
          <ul>
            <li v-for="(p, i) in s.points" :key="i">{{ p }}</li>
          </ul>
        </div>
      </div>
      <p class="itb-ai-disclaimer">{{ ai.disclaimer }}</p>
    </div>
  </section>
</template>

<style scoped src="./it-bench.css"></style>
