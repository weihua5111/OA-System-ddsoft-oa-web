<script setup lang="ts">
/**
 * OKR · 最大亮点 / 最大遗憾对比卡
 *
 * 20261010-chenweihua:
 * - 抽出原因有二：一是 review/index.vue 接入新建弹窗后已逼近 500 行硬门禁，
 *   这段「亮点/遗憾」卡是块语义自足的展示区，抽出去最自然；
 *   二是同一套「极值项 + 达成率」的呈现方式在目标详情页也有复用需求，
 *   留在页面里会各写一份。
 * - 亮点与遗憾都允许为空（该周期还没数据），故用 nullable prop 而非必填。
 */
import OkrTitleLink from '@/views/okr/components/OkrTitleLink.vue';
import type { OkrKeyResult } from '@/types/api/okr';

defineProps<{
  highlight: OkrKeyResult | null;
  regret: OkrKeyResult | null;
  /** 由父级传入现算好的达成度，避免本组件重复引 score.ts */
  highlightPercent: number | null;
  regretPercent: number | null;
}>();
</script>

<template>
  <div class="okr-extreme">
    <div class="okr-extreme__item">
      <p class="okr-extreme__tag okr-extreme__tag--best">最大亮点</p>
      <OkrTitleLink
        v-if="highlight"
        :id="highlight.id"
        :label="highlight.title"
        type="kr"
        link-class="okr-extreme__text"
      />
      <p v-else class="okr-extreme__text">暂无数据</p>
      <p v-if="highlight" class="okr-extreme__meta">达成 {{ highlightPercent?.toFixed(1) }}%</p>
    </div>
    <div class="okr-extreme__item">
      <p class="okr-extreme__tag okr-extreme__tag--worst">最大遗憾</p>
      <OkrTitleLink v-if="regret" :id="regret.id" :label="regret.title" type="kr" link-class="okr-extreme__text" />
      <p v-else class="okr-extreme__text">暂无数据</p>
      <p v-if="regret" class="okr-extreme__meta">仅达成 {{ regretPercent?.toFixed(1) }}%</p>
    </div>
  </div>
</template>

<style scoped>
.okr-extreme {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--okr-space-gap);
}

.okr-extreme__item {
  padding: var(--okr-space-field);
  border-radius: var(--okr-radius-control);
  background: var(--okr-surface-muted);
}

.okr-extreme__tag {
  margin: 0 0 4px;
  font-size: 12px;
  font-weight: 600;
}

/* 语义色走 token，不硬编码 hex */
.okr-extreme__tag--best {
  color: var(--okr-success);
}

.okr-extreme__tag--worst {
  color: var(--okr-danger);
}

.okr-extreme__text {
  margin: 0;
  font-size: 13px;
  color: var(--okr-text-secondary);
}

.okr-extreme__meta {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--okr-text-tertiary);
}
</style>
