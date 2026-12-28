<script setup lang="ts">
// 20261225-chenweihua：5×5 风险热力矩阵（可能性 × 影响）。
// 纵轴：可能性 5→1（上高下低）；横轴：影响 1→5（左低右高）；格内为落在该格的风险数。
// 配色按 分值=可能性×影响 分级：>=20 重大 / >=12 较大 / >=6 一般 / 其余低；无数据格为浅底。
// 纯 CSS Grid 实现，无图表库依赖；点击格子上报 (likelihood, impact) 供上层筛选明细。
import { computed } from 'vue';
import { heatCellClass } from '../constants';
import type { HeatmapCell } from '../types';

const props = defineProps<{
  cells: HeatmapCell[];
  /** 选中格（高亮描边） */
  active?: { likelihood: number; impact: number } | null;
  /** 各格超容忍风险数，用于偏好叠加 */
  breachMap?: Record<string, number>;
  showBreach?: boolean;
}>();

const emit = defineEmits<{
  (e: 'cell', likelihood: number, impact: number): void;
}>();

const cntMap = computed(() => {
  const m = new Map<string, number>();
  (props.cells || []).forEach(c => m.set(`${c.likelihood}-${c.impact}`, Number(c.cnt) || 0));
  return m;
});

const rows = [5, 4, 3, 2, 1];
const cols = [1, 2, 3, 4, 5];

function cnt(l: number, i: number): number {
  return cntMap.value.get(`${l}-${i}`) || 0;
}

function isActive(l: number, i: number): boolean {
  return Boolean(props.active) && props.active?.likelihood === l && props.active?.impact === i;
}

function breach(l: number, i: number): number {
  return props.breachMap?.[`${l}-${i}`] || 0;
}
</script>

<template>
  <div class="hm">
    <div class="hm-corner">可能性＼影响</div>
    <div v-for="i in cols" :key="`c${i}`" class="hm-axis hm-axis-x">{{ i }}</div>

    <template v-for="l in rows" :key="`r${l}`">
      <div class="hm-axis hm-axis-y">{{ l }}</div>
      <button
        v-for="i in cols"
        :key="`${l}-${i}`"
        type="button"
        class="hm-cell"
        :class="[cnt(l, i) > 0 ? heatCellClass(l, i) : 'lv-empty', { active: isActive(l, i) }]"
        :title="`可能性 ${l} × 影响 ${i} = ${l * i} 分，风险 ${cnt(l, i)} 项${showBreach ? `，超容忍 ${breach(l, i)} 项` : ''}`"
        @click="emit('cell', l, i)"
      >
        <span class="hm-num">{{ cnt(l, i) || '' }}</span>
        <span v-if="showBreach && breach(l, i) > 0" class="hm-breach">超 {{ breach(l, i) }}</span>
      </button>
    </template>
  </div>
</template>

<style scoped>
.hm {
  display: grid;
  grid-template-columns: 74px repeat(5, minmax(0, 1fr));
  grid-auto-rows: 46px;
  gap: 4px;
  width: 100%;
  min-width: 0;
}
.hm-corner {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: var(--pv-faint);
  white-space: nowrap;
}
.hm-axis {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
}
.hm-cell {
  position: relative;
  display: grid;
  place-items: center;
  padding: 0;
  border: 1px solid transparent;
  border-radius: var(--pv-radius-sm);
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    transform 0.15s ease;
}
.hm-cell:hover {
  border-color: var(--pv-primary);
}
.hm-cell.active {
  border-color: var(--pv-primary);
  box-shadow: 0 0 0 2px var(--pv-primary-soft);
}
.hm-num {
  font-size: 16px;
  font-weight: 600;
  color: #fff;
  line-height: 1;
  text-shadow: 0 1px 1px rgb(0 0 0 / 0.18);
}
.hm-breach {
  position: absolute;
  right: 3px;
  bottom: 3px;
  padding: 0 3px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-surface);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
/* 风险等级色阶（语义色，非渐变） */
.lv-empty {
  background: var(--pv-fill);
}
.lv-low {
  background: #2f9e6e;
}
.lv-medium {
  background: #d99a1c;
}
.lv-high {
  background: #d9622b;
}
.lv-critical {
  background: #c0392b;
}
</style>
