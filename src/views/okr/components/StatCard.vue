<script setup lang="ts">
/**
 * OKR 指标卡
 * 20261010-chenweihua:六个总览指标共用一个组件，避免看板页出现六段几乎一样的样式。
 */
import { computed } from 'vue';
import { formatSigned } from '@/views/okr/utils/format';

const props = withDefaults(
  defineProps<{
    /** 指标标签 */
    label: string;
    /** 主数值（已格式化字符串） */
    value: string;
    /** 环比变化，正数绿负数红；不传则不渲染该行 */
    delta?: number;
    /** 变化文案后缀 */
    deltaSuffix?: string;
    /** 辅助说明 */
    hint?: string;
    /** 主题色，影响数值与 delta 配色 */
    accent?: string;
    /** 是否展示迷你趋势条（数据为 0-100 的若干点） */
    trend?: number[];
  }>(),
  { delta: undefined, deltaSuffix: '%', hint: '', accent: '', trend: () => [] }
);

const deltaTone = computed(() => {
  if (props.delta === undefined || props.delta === 0) return '';
  return props.delta > 0 ? 'okr-stat-card__delta--up' : 'okr-stat-card__delta--down';
});

const deltaText = computed(() => (props.delta === undefined ? '' : `${formatSigned(props.delta)}${props.deltaSuffix}`));

/** 迷你趋势条：用 flex 子元素宽度表达，避免为了 8px 高的条再引一个 SVG */
const trendPoints = computed(() => props.trend.map(v => Math.min(Math.max(v, 0), 100)));
</script>

<template>
  <div class="okr-stat-card">
    <span class="okr-stat-card__label">{{ label }}</span>
    <strong class="okr-stat-card__value" :style="accent ? { color: accent } : undefined">{{ value }}</strong>
    <span v-if="deltaText" class="okr-stat-card__delta" :class="deltaTone">{{ deltaText }}</span>
    <div v-if="trendPoints.length" class="okr-stat-card__trend" aria-hidden="true">
      <span
        v-for="(point, index) in trendPoints"
        :key="index"
        class="okr-stat-card__trend-bar"
        :style="{ height: `${Math.max(point, 8)}%`, background: accent || 'var(--okr-primary)' }"
      />
    </div>
    <span v-if="hint" class="okr-stat-card__hint">{{ hint }}</span>
  </div>
</template>

<style scoped>
.okr-stat-card {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
  padding: var(--okr-space-card);
  background: var(--okr-surface);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-card);
  box-shadow: var(--okr-shadow-card);
  transition: border-color 0.2s ease;
}

.okr-stat-card:hover {
  border-color: var(--okr-border-strong);
}

.okr-stat-card__label {
  font-size: 12px;
  line-height: 18px;
  color: var(--okr-text-tertiary);
}

.okr-stat-card__value {
  font-family: var(--okr-font-family);
  font-size: var(--okr-font-stat-value-size);
  line-height: var(--okr-font-stat-value-line);
  font-weight: var(--okr-font-stat-value-weight);
  color: var(--okr-text);
  font-variant-numeric: tabular-nums;
}

.okr-stat-card__delta {
  font-size: 12px;
  line-height: 18px;
  color: var(--okr-text-tertiary);
}

.okr-stat-card__delta--up {
  color: var(--okr-success);
}

.okr-stat-card__delta--down {
  color: var(--okr-danger);
}

.okr-stat-card__trend {
  display: flex;
  align-items: flex-end;
  gap: 3px;
  height: 24px;
}

.okr-stat-card__trend-bar {
  flex: 1;
  min-width: 3px;
  border-radius: 2px 2px 0 0;
  opacity: 0.65;
}

.okr-stat-card__hint {
  font-size: 11px;
  line-height: var(--okr-font-micro-line);
  color: var(--okr-text-tertiary);
}
</style>
