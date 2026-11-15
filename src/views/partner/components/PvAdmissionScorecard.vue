<script setup lang="ts">
// 20261115-chenweihua：准入评分卡面板（六维加权 + 财务健康度 + 样品结论引用）。
// 依赖：demo/admission-score（维度/权重/评分卡）、demo/finance（财务健康度明细）。
// 被依赖：admission.vue。约束：只读展示，不改判定；阻断项由数据层给出，页面原样列出。
import { computed } from 'vue';
import { NProgress, NTag } from 'naive-ui';
import {
  ADMISSION_PASS_SCORE,
  type AdmissionScorecard,
  admissionGradeLabel,
  admissionScorecardOf,
  admissionScorecardRows,
  admissionVerdict
} from '../demo/admission-score';
import { financeHealthOf } from '../demo/finance';

const props = defineProps<{ partnerId: string }>();

const card = computed<AdmissionScorecard>(() => admissionScorecardOf(props.partnerId));
const rows = computed(() => admissionScorecardRows(card.value));
const verdict = computed(() => admissionVerdict(card.value));
const health = computed(() => financeHealthOf(props.partnerId));

/** 维度分配色：>=80 绿 / >=60 蓝 / 其余红，阈值与准入通过线同源 */
function scoreColor(score: number): string {
  if (score >= 80) return 'var(--pv-success)';
  if (score >= 60) return 'var(--pv-primary)';
  return 'var(--pv-error)';
}
</script>

<template>
  <section class="asc">
    <div class="asc-head">
      <h4>准入评分卡</h4>
      <span class="asc-grade">{{ admissionGradeLabel[card.grade] }}</span>
    </div>

    <div class="asc-total">
      <div class="asc-total-bar">
        <span :style="{ width: `${card.total}%`, background: scoreColor(card.total) }" />
      </div>
      <p class="asc-total-text">
        加权总分
        <strong>{{ card.total }}</strong>
        / 100 · 通过线 {{ ADMISSION_PASS_SCORE }} 分 ·
        {{ verdict.pass ? '建议通过' : '建议补充材料后再审' }}
      </p>
      <p class="asc-total-note">{{ verdict.reason }}</p>
    </div>

    <ul class="asc-dims">
      <li v-for="r in rows" :key="r.key" class="asc-dim">
        <div class="asc-dim-head">
          <span class="asc-dim-name">{{ r.label }}</span>
          <span class="asc-dim-weight">权重 {{ (r.weight * 100).toFixed(0) }}%</span>
          <span class="asc-dim-score" :style="{ color: scoreColor(r.score) }">{{ r.score }} 分</span>
        </div>
        <NProgress
          type="line"
          :percentage="r.score"
          :height="6"
          :show-indicator="false"
          :color="scoreColor(r.score)"
          rail-color="var(--pv-fill)"
        />
        <p class="asc-dim-desc">{{ r.desc }}</p>
        <p class="asc-dim-note">{{ r.note }}</p>
      </li>
    </ul>

    <div v-if="health" class="asc-fin">
      <h4>财务健康度（X4）</h4>
      <div class="asc-fin-grid">
        <span>资产负债率</span>
        <b>{{ (health.debtRatio * 100).toFixed(1) }}%</b>
        <span>经营现金流</span>
        <b>{{ health.finance.operatingCashFlow }} 万元</b>
        <span>营业收入</span>
        <b>{{ health.finance.revenue }} 万元</b>
        <span>净利润</span>
        <b>{{ health.finance.netProfit }} 万元</b>
        <span>审计意见</span>
        <b>{{ health.finance.auditOpinion }}</b>
        <span>财务维度得分</span>
        <b>{{ health.score }} 分</b>
      </div>
      <p class="asc-fin-advice">{{ health.advice }}</p>
      <ul v-if="health.issues.length" class="asc-issues">
        <li v-for="(t, i) in health.issues" :key="i">{{ t }}</li>
      </ul>
    </div>

    <div v-if="card.blockers.length" class="asc-block">
      <NTag type="error" size="small" :bordered="false">需关注</NTag>
      <ul>
        <li v-for="(t, i) in card.blockers" :key="i">{{ t }}</li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.asc {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius);
}
.asc h4 {
  margin: 0;
  font-size: 13px;
  color: var(--pv-primary);
}
.asc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.asc-grade {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.asc-total-bar {
  height: 8px;
  background: var(--pv-surface);
  border-radius: 2px;
  overflow: hidden;
}
.asc-total-bar span {
  display: block;
  height: 100%;
  border-radius: 2px;
}
.asc-total-text {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--pv-text-2);
}
.asc-total-note {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--pv-muted);
  line-height: 1.6;
}
.asc-dims {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.asc-dim {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.asc-dim-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.asc-dim-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.asc-dim-weight {
  font-size: 11px;
  color: var(--pv-faint);
}
.asc-dim-score {
  margin-left: auto;
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.asc-dim-desc,
.asc-dim-note {
  margin: 0;
  font-size: 11px;
  color: var(--pv-faint);
  line-height: 1.5;
}
.asc-fin-grid {
  display: grid;
  grid-template-columns: auto 1fr auto 1fr;
  gap: 4px 10px;
  margin-top: 6px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.asc-fin-grid b {
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.asc-fin-advice {
  margin: 8px 0 0;
  font-size: 12px;
  color: var(--pv-muted);
}
.asc-issues {
  margin: 6px 0 0;
  padding-left: 18px;
  font-size: 12px;
  color: var(--pv-warning);
}
.asc-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px;
  background: color-mix(in srgb, var(--pv-error) 8%, transparent);
  border-radius: var(--pv-radius-sm);
}
.asc-block ul {
  margin: 0;
  padding-left: 18px;
  font-size: 12px;
  color: var(--pv-error);
  line-height: 1.7;
}
</style>
