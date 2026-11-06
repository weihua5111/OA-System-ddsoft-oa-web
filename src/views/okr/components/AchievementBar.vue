<script setup lang="ts">
/**
 * OKR 达成分布（横向堆叠条）
 * 20261010-chenweihua:用堆叠条而非饼图 —— 三个数量级相近的类别，横向条比扇形面积更容易比较。
 *
 * 20261106-chenweihua：数据源换成后端 `GET /okr/stat/distribution` 的 `Map<code, count>`。
 * 后端用 LinkedHashMap 固定返回 `excellent / good / poor / unscored` 四桶，
 * 🔴 `unscored`（score 为 null 的 KR）不是三档之一，必须单独配色，
 * 否则「还没评分」会被画进「未达标」里，读成「评了且很差」。
 * 条子只画 count>0 的桶（0 计数会留一根 3px 的无意义色块），图例仍列全四桶。
 */
import { computed } from 'vue';
import { SCORE_LEVEL_COLOR, SCORE_LEVEL_LABEL } from '@/types/api/okr';
import { OKR_FALLBACK_COLOR } from '@/views/okr/tokens';
import type { OkrDistribution, ScoreLevel } from '@/types/api/okr';

const props = withDefaults(
  defineProps<{
    /** 后端分布：`Map<scoreLevel | 'unscored', 数量>` */
    distribution?: OkrDistribution | null;
    /** 条高（px） */
    height?: number;
    /** 是否显示图例 */
    showLegend?: boolean;
  }>(),
  { distribution: null, height: 16, showLegend: true }
);

/** 后端 `StatAggregator.BUCKET_UNSCORED` */
const UNSCORED_KEY = 'unscored';
const UNSCORED_LABEL = '未评分';
/** 未评分用中性灰，与三档语义色区分开 */
const UNSCORED_COLOR = OKR_FALLBACK_COLOR;

interface Bucket {
  key: string;
  label: string;
  color: string;
  count: number;
}

function labelOf(key: string): string {
  if (key === UNSCORED_KEY) return UNSCORED_LABEL;
  return SCORE_LEVEL_LABEL[key as ScoreLevel] ?? key;
}

function colorOf(key: string): string {
  if (key === UNSCORED_KEY) return UNSCORED_COLOR;
  return SCORE_LEVEL_COLOR[key as ScoreLevel] ?? UNSCORED_COLOR;
}

const buckets = computed<Bucket[]>(() =>
  Object.entries(props.distribution ?? {}).map(([key, count]) => ({
    key,
    label: labelOf(key),
    color: colorOf(key),
    count: Number(count) || 0
  }))
);

const total = computed(() => buckets.value.reduce((sum, bucket) => sum + bucket.count, 0));

/** 条上只画有数量的桶；占比 0 但 count>0 时给 3px 下限（样式里的 min-width），保证极小值仍可见 */
const segments = computed(() =>
  buckets.value
    .filter(bucket => bucket.count > 0)
    .map(bucket => ({
      ...bucket,
      percent: total.value === 0 ? 0 : (bucket.count / total.value) * 100,
      flexGrow: Math.max(bucket.count / total.value, 0.03)
    }))
);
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
      <li v-for="bucket in buckets" :key="`legend-${bucket.key}`" class="okr-achievement-bar__legend-item">
        <i :style="{ background: bucket.color }" />
        <span class="okr-achievement-bar__legend-label">{{ bucket.label }}</span>
        <span class="okr-achievement-bar__legend-count">{{ bucket.count }}</span>
        <span class="okr-achievement-bar__legend-percent">
          {{ total === 0 ? '0.0' : ((bucket.count / total) * 100).toFixed(1) }}%
        </span>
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
