<script setup lang="ts">
/**
 * OKR 指标卡
 * 20261010-chenweihua:六个总览指标共用一个组件，避免看板页出现六段几乎一样的样式。
 * 20261107-chenweihua:改为合同列表同款卡片 —— 左侧彩色图标块 + 右侧「数值/标签」两行，
 * 内边距与数值字号一并压小，整块比原来的「标签/数值/hint」三段式矮一截。
 * 图标按标签语义自动选取，8 个 OKR 页面共用本组件，调用点一个都不用改。
 */
import { computed } from 'vue';
import type { Component } from 'vue';
import { NIcon } from 'naive-ui';
import {
  AlertCircleOutline,
  CalendarOutline,
  CheckmarkCircleOutline,
  FlagOutline,
  GitNetworkOutline,
  ListOutline,
  PeopleOutline,
  StatsChartOutline,
  TrendingUpOutline
} from '@vicons/ionicons5';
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
    /** 主题色，影响数值、delta 与图标配色 */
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

/**
 * 20261107-chenweihua:按标签关键词挑图标，命中顺序从具体到宽泛。
 * 「目标」放最前面，是因为「顶层目标」「目标值调整」这类词都该用目标旗标而不是图标兜底。
 */
function pickIcon(label: string): Component {
  if (/风险|异常|未填|未打|无下级|孤立|超期|逾期|告警/.test(label)) return AlertCircleOutline;
  if (/KR|关键结果/.test(label)) return ListOutline;
  if (/目标/.test(label)) return FlagOutline;
  if (/人数|参与|成员|涉及/.test(label)) return PeopleOutline;
  if (/完成|定稿|验收|达标/.test(label)) return CheckmarkCircleOutline;
  if (/周期|周数|天数|日期/.test(label)) return CalendarOutline;
  if (/得分|达成|比例|进度|完成度|平均|趋势/.test(label)) return TrendingUpOutline;
  if (/层级|对齐|下级/.test(label)) return GitNetworkOutline;
  return StatsChartOutline;
}

const iconComponent = computed(() => pickIcon(props.label));
/** 图标主色：有主题色就用主题色，没有则落到 OKR 主色，避免出现灰色图标 */
const iconColor = computed(() => props.accent || 'var(--okr-primary)');
</script>

<template>
  <div class="okr-stat-card">
    <div class="okr-stat-card__icon" :style="{ color: iconColor }">
      <NIcon :component="iconComponent" :size="18" aria-hidden="true" />
    </div>
    <div class="okr-stat-card__info">
      <strong class="okr-stat-card__value" :style="accent ? { color: accent } : undefined">{{ value }}</strong>
      <span class="okr-stat-card__label">{{ label }}</span>
      <span v-if="deltaText" class="okr-stat-card__delta" :class="deltaTone">{{ deltaText }}</span>
      <div v-if="trendPoints.length" class="okr-stat-card__trend" aria-hidden="true">
        <span
          v-for="(point, index) in trendPoints"
          :key="index"
          class="okr-stat-card__trend-bar"
          :style="{ height: `${Math.max(point, 8)}%`, background: accent || 'var(--okr-primary)' }"
        />
      </div>
      <!-- hint 只作辅助说明：单行省略，避免窄卡片里折成两行把整块又撑高 -->
      <span v-if="hint" class="okr-stat-card__hint" :title="hint">{{ hint }}</span>
    </div>
  </div>
</template>

<style scoped>
.okr-stat-card {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  background: var(--okr-surface);
  border: 1px solid var(--okr-border);
  border-radius: var(--okr-radius-card);
  box-shadow: var(--okr-shadow-card);
  transition: border-color 0.2s ease;
}

.okr-stat-card:hover {
  border-color: var(--okr-border-strong);
}

/*
 * 20261107-chenweihua:图标底色用 currentColor 的半透明层，而不是在 JS 里解析主题色再拼 rgba。
 * 主题色是 CSS 变量（如 var(--okr-warning)），JS 拿不到最终色值，用 ::before 叠一层
 * 同色低透明度即可，深浅主题都能自适应。
 */
.okr-stat-card__icon {
  position: relative;
  flex: none;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.okr-stat-card__icon::before {
  content: '';
  position: absolute;
  inset: 0;
  background: currentColor;
  opacity: 0.12;
}

.okr-stat-card__icon :deep(.n-icon) {
  position: relative;
}

.okr-stat-card__info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.okr-stat-card__value {
  font-family: var(--okr-font-family);
  font-size: 20px;
  line-height: 26px;
  font-weight: var(--okr-font-stat-value-weight);
  color: var(--okr-text);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.okr-stat-card__label {
  font-size: 12px;
  line-height: 18px;
  color: var(--okr-text-secondary);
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
  height: 18px;
  margin-top: 2px;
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
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
