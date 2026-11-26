<script setup lang="ts">
// 20261127-chenweihua：5×5 风险矩阵热力格——颜色按评分阈值（与后端 RiskMatrix 同口径），
// 格内为风险数；点击格子向父组件抛出筛选条件（再点一次取消）。
import { computed } from 'vue';
import type { PmRisk } from '@/types/api/pm';
import { riskLevelOf } from './riskShared';

const props = defineProps<{
  risks: PmRisk[];
  red: number;
  yellow: number;
  selected: { probability: number; impact: number } | null;
}>();

const emit = defineEmits<{
  (e: 'select', cell: { probability: number; impact: number } | null): void;
}>();

const AXIS = [1, 2, 3, 4, 5];
const PROB_ROWS = [5, 4, 3, 2, 1];

const counts = computed(() => {
  const map = new Map<string, number>();
  for (const r of props.risks) {
    const p = Number(r.probability ?? 0);
    const i = Number(r.impact ?? 0);
    if (!(p < 1 || p > 5 || i < 1 || i > 5)) {
      const key = `${p}-${i}`;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
  }
  return map;
});

function countOf(p: number, i: number): number {
  return counts.value.get(`${p}-${i}`) ?? 0;
}

function levelClass(p: number, i: number): string {
  return `cell--${riskLevelOf(p * i, props.red, props.yellow)}`;
}

function isSelected(p: number, i: number): boolean {
  return (
    props.selected !== null &&
    props.selected !== undefined &&
    props.selected.probability === p &&
    props.selected.impact === i
  );
}

function toggle(p: number, i: number) {
  emit('select', isSelected(p, i) ? null : { probability: p, impact: i });
}
</script>

<template>
  <div class="matrix-wrap">
    <div class="matrix-y-title">概率</div>
    <div class="matrix-main">
      <div v-for="p in PROB_ROWS" :key="p" class="matrix-row">
        <span class="axis-tick axis-tick--y">{{ p }}</span>
        <button
          v-for="i in AXIS"
          :key="i"
          type="button"
          class="cell"
          :class="[levelClass(p, i), { 'cell--active': isSelected(p, i), 'cell--empty': countOf(p, i) === 0 }]"
          :title="`概率${p} × 影响${i} = ${p * i}（${countOf(p, i)} 项）`"
          @click="toggle(p, i)"
        >
          {{ countOf(p, i) }}
        </button>
      </div>
      <div class="matrix-row matrix-row--x">
        <span class="axis-tick axis-tick--y"></span>
        <span v-for="i in AXIS" :key="i" class="axis-tick">{{ i }}</span>
      </div>
      <div class="matrix-x-title">影响</div>
    </div>
    <div class="matrix-legend">
      <span class="legend-item legend-item--red">高 ≥{{ red }}</span>
      <span class="legend-item legend-item--yellow">中 {{ yellow }}–{{ red - 1 }}</span>
      <span class="legend-item legend-item--green">低 ≤{{ yellow - 1 }}</span>
      <span class="legend-hint">评分 = 概率 × 影响，点击格子筛选登记册</span>
    </div>
  </div>
</template>

<style scoped>
.matrix-wrap {
  display: flex;
  gap: 8px;
  align-items: stretch;
}
.matrix-y-title {
  writing-mode: vertical-lr;
  text-align: center;
  font-size: 12px;
  color: var(--text-2);
  letter-spacing: 4px;
}
.matrix-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.matrix-row {
  display: grid;
  grid-template-columns: 20px repeat(5, 52px);
  gap: 4px;
  align-items: center;
}
.axis-tick {
  font-size: 12px;
  color: var(--text-3);
  text-align: center;
}
.matrix-x-title {
  font-size: 12px;
  color: var(--text-2);
  text-align: center;
  letter-spacing: 4px;
  padding-left: 24px;
}
.cell {
  height: 40px;
  border-radius: var(--app-radius);
  border: 1px solid transparent;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color 0.15s,
    border-color 0.15s;
}
.cell--green {
  background: rgb(var(--success-color) / 0.12);
  border-color: rgb(var(--success-color) / 0.25);
  color: rgb(var(--success-color));
}
.cell--green:hover {
  background: rgb(var(--success-color) / 0.22);
}
.cell--yellow {
  background: rgb(var(--warning-color) / 0.12);
  border-color: rgb(var(--warning-color) / 0.25);
  color: rgb(var(--warning-color));
}
.cell--yellow:hover {
  background: rgb(var(--warning-color) / 0.22);
}
.cell--red {
  background: rgb(var(--error-color) / 0.12);
  border-color: rgb(var(--error-color) / 0.25);
  color: rgb(var(--error-color));
}
.cell--red:hover {
  background: rgb(var(--error-color) / 0.22);
}
.cell--empty {
  font-weight: 400;
  opacity: 0.55;
}
.cell--active {
  border-color: rgb(var(--primary-color));
  box-shadow: 0 0 0 1px rgb(var(--primary-color));
  opacity: 1;
}
.matrix-legend {
  display: flex;
  flex-direction: column;
  gap: 8px;
  justify-content: center;
  margin-left: 16px;
}
.legend-item {
  font-size: 12px;
  font-weight: 500;
  padding: 1px 7px;
  border-radius: 4px;
  border: 1px solid;
  white-space: nowrap;
  width: fit-content;
}
.legend-item--red {
  color: rgb(var(--error-color));
  background: rgb(var(--error-color) / 0.12);
  border-color: rgb(var(--error-color) / 0.18);
}
.legend-item--yellow {
  color: rgb(var(--warning-color));
  background: rgb(var(--warning-color) / 0.12);
  border-color: rgb(var(--warning-color) / 0.18);
}
.legend-item--green {
  color: rgb(var(--success-color));
  background: rgb(var(--success-color) / 0.12);
  border-color: rgb(var(--success-color) / 0.18);
}
.legend-hint {
  font-size: 12px;
  color: var(--text-3);
  max-width: 160px;
}
</style>
