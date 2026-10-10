<script setup lang="ts">
/**
 * OKR 达成分布（三档横向堆叠条）
 * 20261010-chenweihua:用堆叠条而非饼图 —— 三个数量级相近的类别，横向条比扇形面积更容易比较。
 */
import { computed } from 'vue';
import { ACHIEVEMENT_COLOR, ACHIEVEMENT_LABEL } from '@/types/api/okr';
import type { Achievement, AchievementDistribution } from '@/types/api/okr';

const props = withDefaults(
  defineProps<{
    /** 三档分布数据 */
    items: AchievementDistribution[];
    /** 条高（px） */
    height?: number;
    /** 是否显示图例 */
    showLegend?: boolean;
  }>(),
  { height: 16, showLegend: true }
);

const total = computed(() => props.items.reduce((sum, item) => sum + item.count, 0));

/** 段宽按占比；占比 0 但 count>0 时给3px 下限，保证极小值仍可见 */
const segments = computed(() =>
  props.items.map(item => ({
    key: item.achievement,
    label: ACHIEVEMENT_LABEL[item.achievement],
    color: ACHIEVEMENT_COLOR[item.achievement],
    count: item.count,
    percent: total.value === 0 ? 0 : (item.count / total.value) * 100,
    flexGrow: item.count === 0 ? 0 : Math.max(item.count / total.value, 0.03)
  }))
);

function achievementOf(key: string): Achievement {
  return key as Achievement;
}
</script>

<template>
  <div class="okr-achievement-bar">
    <div class="okr-achievement-bar__track" :style="{ height: `${height}px` }">
      <span
        v-for="segment in segments"
        :key="segment.key"
        class="okr-achievement-bar__segment"
        :style="{ background: segment.color, flexGrow: segment.flexGrow }"
        :title="`${segment.label} ${segment.count} 个，占比 ${segment.percent.toFixed(1)}%`"
      />
      <span v-if="total === 0" class="okr-achievement-bar__empty">暂无数据</span>
    </div>
    <ul v-if="showLegend" class="okr-achievement-bar__legend">
      <li v-for="segment in segments" :key="`legend-${segment.key}`" class="okr-achievement-bar__legend-item">
        <i :style="{ background: segment.color }" />
        <span class="okr-achievement-bar__legend-label">{{ ACHIEVEMENT_LABEL[achievementOf(segment.key)] }}</span>
        <span class="okr-achievement-bar__legend-count">{{ segment.count }}</span>
        <span class="okr-achievement-bar__legend-percent">{{ segment.percent.toFixed(1) }}%</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.okr-achievement-bar {
  display: flex;
  flex-direction: column;
  gap: var(--okr-space-field);
}

.okr-achievement-bar__track {
  display: flex;
  gap: 2px;
  border-radius: var(--okr-radius-pill);
  background: var(--okr-surface-muted);
  overflow: hidden;
}

.okr-achievement-bar__segment {
  min-width: 3px;
  transition: flex-grow 0.4s ease;
}

.okr-achievement-bar__empty {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  font-size: 11px;
  color: var(--okr-text-tertiary);
}

.okr-achievement-bar__legend {
  display: flex;
  flex-wrap: wrap;
  gap: var(--okr-space-gap);
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 12px;
  color: var(--okr-text-secondary);
}

.okr-achievement-bar__legend-item {
  display: inline-flex;
  align-items: center;
  gap: var(--okr-space-inline);
}

.okr-achievement-bar__legend-item i {
  width: 8px;
  height: 8px;
  border-radius: 2px;
}

.okr-achievement-bar__legend-count,
.okr-achievement-bar__legend-percent {
  color: var(--okr-text-tertiary);
  font-variant-numeric: tabular-nums;
}
</style>
