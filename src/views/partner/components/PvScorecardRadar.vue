<script setup lang="ts">
// 20261114-chenweihua：五维绩效雷达图（纯 SVG 实现，不引新图表库）。
// 依赖：无（仅 Vue 计算属性）。被依赖：scorecard.vue。
// 约束：量程固定 0-100；本期与上期两套多边形必须共用同一坐标系，否则两期无法对比。
import { computed } from 'vue';
// 20261226-chenweihua：图例口径说明收成问号悬停提示
import PvHelpTip from './PvHelpTip.vue';

export interface RadarPoint {
  label: string;
  value: number;
}

const props = withDefaults(
  defineProps<{
    points: RadarPoint[];
    previous?: RadarPoint[];
    max?: number;
    height?: number;
  }>(),
  { previous: () => [], max: 100, height: 260 }
);

const SIZE = 240;
const CENTER = SIZE / 2;
const RADIUS = 88;

/** 五维（也兼容少于五维）的轴角度：从正上方开始顺时针均分 */
const angles = computed(() =>
  props.points.map((_, i) => (Math.PI * 2 * i) / Math.max(1, props.points.length) - Math.PI / 2)
);

function pointAt(index: number, ratio: number): { x: number; y: number } {
  const a = angles.value[index] ?? 0;
  return { x: CENTER + Math.cos(a) * RADIUS * ratio, y: CENTER + Math.sin(a) * RADIUS * ratio };
}

function polygonPath(values: number[]): string {
  return values
    .map((v, i) => {
      const p = pointAt(i, Math.max(0, Math.min(1, v / props.max)));
      return `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');
}

/** 网格环：量程 0-max 分五档 */
const rings = computed(() => [0.2, 0.4, 0.6, 0.8, 1]);

const currentPath = computed(() => polygonPath(props.points.map(p => p.value)));
const previousPath = computed(() => polygonPath(props.previous.map(p => p.value)));

/** 轴线终点与标签位置 */
const axes = computed(() =>
  props.points.map((p, i) => {
    const end = pointAt(i, 1);
    const label = pointAt(i, 1.24);
    return { label: p.label, x1: CENTER, y1: CENTER, x2: end.x, y2: end.y, lx: label.x, ly: label.y };
  })
);

/** 数据点圆心（本期实心点，上期空心点） */
const dots = computed(() => {
  const cur = props.points.map((p, i) => ({
    ...pointAt(i, Math.max(0, Math.min(1, p.value / props.max))),
    key: `c${i}`
  }));
  const prev = props.previous.map((p, i) => ({
    ...pointAt(i, Math.max(0, Math.min(1, p.value / props.max))),
    key: `p${i}`
  }));
  return { cur, prev };
});
</script>

<template>
  <div class="radar">
    <svg :viewBox="`0 0 ${SIZE} ${SIZE}`" class="radar-svg" :style="{ height: `${height}px` }">
      <!-- 网格环 -->
      <polygon
        v-for="r in rings"
        :key="`ring${r}`"
        :points="points.map((_, i) => `${pointAt(i, r).x.toFixed(1)},${pointAt(i, r).y.toFixed(1)}`).join(' ')"
        class="radar-ring"
      />
      <!-- 轴线 -->
      <line v-for="(a, i) in axes" :key="`axis${i}`" :x1="a.x1" :y1="a.y1" :x2="a.x2" :y2="a.y2" class="radar-axis" />
      <!-- 上期（虚线） -->
      <polygon v-if="previous.length" :points="previousPath" class="radar-prev" />
      <!-- 本期 -->
      <polygon :points="currentPath" class="radar-current" />
      <circle v-for="d in dots.prev" :key="d.key" :cx="d.x" :cy="d.y" r="3" class="radar-dot-prev" />
      <circle v-for="d in dots.cur" :key="d.key" :cx="d.x" :cy="d.y" r="3.5" class="radar-dot-cur" />
      <!-- 维度标签 -->
      <text
        v-for="(a, i) in axes"
        :key="`label${i}`"
        :x="a.lx"
        :y="a.ly"
        text-anchor="middle"
        dominant-baseline="middle"
        class="radar-label"
      >
        {{ a.label }}
      </text>
    </svg>
    <div class="radar-legend">
      <span class="legend-item">
        <i class="dot dot-cur" />
        本期
      </span>
      <span v-if="previous.length" class="legend-item">
        <i class="dot dot-prev" />
        上期
      </span>
      <!-- 20261226-chenweihua：图例量程说明收成问号悬停提示，不再占版面 -->
      <span class="legend-tip">
        <PvHelpTip>量程 0-{{ max }}</PvHelpTip>
      </span>
    </div>
  </div>
</template>

<style scoped>
.radar {
  display: flex;
  gap: 12px;
  align-items: center;
  width: 100%;
}
.radar-svg {
  flex: 0 0 auto;
  width: 100%;
  max-width: 260px;
  overflow: visible;
}
.radar-ring {
  fill: none;
  stroke: var(--pv-border);
  stroke-width: 1;
}
.radar-axis {
  stroke: var(--pv-border);
  stroke-width: 1;
}
.radar-current {
  fill: color-mix(in srgb, var(--pv-primary) 22%, transparent);
  stroke: var(--pv-primary);
  stroke-width: 2;
}
.radar-prev {
  fill: none;
  stroke: var(--pv-faint);
  stroke-width: 1.5;
  stroke-dasharray: 4 3;
}
.radar-dot-cur {
  fill: var(--pv-primary);
  stroke: var(--pv-surface);
  stroke-width: 1.5;
}
.radar-dot-prev {
  fill: var(--pv-surface);
  stroke: var(--pv-faint);
  stroke-width: 1.5;
}
.radar-label {
  font-size: 11px;
  fill: var(--pv-text-2);
}
.radar-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  font-size: 12px;
  color: var(--pv-text-2);
}
.legend-item {
  display: inline-flex;
  gap: 5px;
  align-items: center;
}
.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
}
.dot-cur {
  background: var(--pv-primary);
}
.dot-prev {
  background: transparent;
  border: 1px dashed var(--pv-faint);
}
/* 20261226-chenweihua：量程说明只留问号，留在图例末尾 */
.legend-tip {
  display: inline-flex;
  align-items: center;
}
</style>
