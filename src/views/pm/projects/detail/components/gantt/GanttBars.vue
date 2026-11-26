<script setup lang="ts">
// 20261127-chenweihua：甘特右侧时间轴 SVG——任务条/依赖折线/里程碑菱形/基线灰条/关键路径/今日线/拖拽改期
import { computed, onBeforeUnmount, ref } from 'vue';
import dayjs from 'dayjs';
import type { PmBaselineItem, PmMilestone, PmTaskDep } from '@/types/api/pm';
import { PX_PER_DAY, ROW_H, buildScale, depPath, deviationDays, shiftDate, xOf } from './model';
import type { BarBox, GanttRow, GanttZoom } from './model';

const props = defineProps<{
  rows: GanttRow[];
  deps: PmTaskDep[];
  zoom: GanttZoom;
  rangeStart: string;
  totalDays: number;
  baselineOn: boolean;
  baselineMap: Record<string, PmBaselineItem>;
  milestoneByTask: Record<string, PmMilestone>;
  totalFloat: Record<string, number>;
}>();

const emit = defineEmits<{
  (e: 'taskClick', row: GanttRow): void;
  (e: 'taskMove', payload: { row: GanttRow; deltaDays: number }): void;
}>();

const ppd = computed(() => PX_PER_DAY[props.zoom]);
const chartW = computed(() => props.totalDays * ppd.value);
const chartH = computed(() => Math.max(props.rows.length * ROW_H, ROW_H));
const scale = computed(() => buildScale(props.rangeStart, props.totalDays, props.zoom));
const todayX = computed(() => {
  const x = xOf(dayjs().format('YYYY-MM-DD'), props.rangeStart, props.zoom);
  return x >= 0 && x <= chartW.value ? x : null;
});

interface BarVm {
  row: GanttRow;
  index: number;
  y: number;
  x1: number | null;
  x2: number | null;
  draggable: boolean;
  dev: number | null;
  base: { x1: number; x2: number; start: string; end: string } | null;
}

const bars = computed<BarVm[]>(() =>
  props.rows.map((row, index) => {
    const y = index * ROW_H + 17;
    const hasDates = Boolean(row.start && row.end);
    const x1 = hasDates ? xOf(row.start as string, props.rangeStart, props.zoom) : null;
    // 结束日含当天：条尾 = end + 1 天
    const x2 = hasDates ? xOf(row.end as string, props.rangeStart, props.zoom) + ppd.value : null;
    const bi = props.baselineOn ? props.baselineMap[row.key] : undefined;
    const base =
      bi && bi.plannedStart && bi.plannedEnd
        ? {
            x1: xOf(bi.plannedStart, props.rangeStart, props.zoom),
            x2: xOf(bi.plannedEnd, props.rangeStart, props.zoom) + ppd.value,
            start: bi.plannedStart,
            end: bi.plannedEnd
          }
        : null;
    return {
      row,
      index,
      y,
      x1,
      x2,
      draggable: row.kind === 'task' && !row.isSummary && hasDates,
      dev: props.baselineOn ? deviationDays(row.end, bi?.plannedEnd) : null,
      base
    };
  })
);

const barByKey = computed(() => {
  const m = new Map<string, BarVm>();
  for (const b of bars.value) m.set(b.row.key, b);
  return m;
});

function boxOf(key: string): BarBox | null {
  const b = barByKey.value.get(key);
  if (!b || b.x1 === null || b.x1 === undefined || b.x2 === null || b.x2 === undefined) return null;
  if (b.row.isMilestoneTask || b.row.kind === 'milestone') {
    const cx = (b.x1 + b.x2) / 2;
    return { x1: cx, x2: cx, y: b.y };
  }
  return { x1: b.x1, x2: b.x2, y: b.y };
}

const criticalSet = computed(() => new Set(props.rows.filter(r => r.critical).map(r => r.key)));

const depVms = computed(() =>
  props.deps.flatMap(d => {
    const p = boxOf(d.predId);
    const s = boxOf(d.succId);
    if (!p || !s) return [];
    const lag = Number(d.lagDays ?? 0);
    return [
      {
        id: d.id,
        path: depPath(p, s, d.depType || 'FS'),
        critical: criticalSet.value.has(d.predId) && criticalSet.value.has(d.succId),
        label: `${d.depType || 'FS'}${lag ? ` ${lag > 0 ? '+' : ''}${lag}d` : ''}`
      }
    ];
  })
);

/** 关联到任务的独立里程碑：在任务行叠加小菱形 */
const msOverlays = computed(() =>
  props.rows.flatMap((row, index) => {
    const m = row.kind === 'task' ? props.milestoneByTask[row.key] : undefined;
    if (!m || !m.plannedDate) return [];
    return [
      {
        id: m.id,
        x: xOf(m.plannedDate, props.rangeStart, props.zoom) + ppd.value / 2,
        y: index * ROW_H + 17,
        accepted: m.acceptanceStatus === 'accepted',
        title: `里程碑：${m.name}（计划 ${m.plannedDate}${m.actualDate ? `，实际 ${m.actualDate}` : ''}）`
      }
    ];
  })
);

function diamond(cx: number, cy: number, r: number): string {
  return `M ${cx} ${cy - r} L ${cx + r} ${cy} L ${cx} ${cy + r} L ${cx - r} ${cy} Z`;
}

function msClass(row: GanttRow): string {
  if (row.kind === 'milestone') {
    const m = row.milestone;
    if (m?.acceptanceStatus === 'accepted') return 'gt-ms-done';
    if (m?.plannedDate && !m.actualDate && dayjs(m.plannedDate).isBefore(dayjs(), 'day')) return 'gt-ms-late';
    return 'gt-ms';
  }
  if (row.critical) return 'gt-ms-late';
  return row.statusCategory === 'done' ? 'gt-ms-done' : 'gt-ms';
}

function barClass(row: GanttRow): string {
  if (row.critical) return 'gt-bar-critical';
  return row.statusCategory === 'done' ? 'gt-bar-done' : 'gt-bar-normal';
}

function devLabel(dev: number): string {
  if (dev > 0) return '（滞后）';
  if (dev < 0) return '（提前）';
  return '（按期）';
}

function barTooltip(b: BarVm): string {
  const lines = [b.row.title, `计划 ${b.row.start ?? '—'} ~ ${b.row.end ?? '—'}`];
  const f = props.totalFloat[b.row.key];
  if (f !== null && f !== undefined) lines.push(`总浮动 ${f} 天${b.row.critical ? '（关键路径）' : ''}`);
  if (b.base) {
    lines.push(`基线 ${b.base.start} ~ ${b.base.end}`);
    if (b.dev !== null && b.dev !== undefined) lines.push(`偏差 ${b.dev > 0 ? '+' : ''}${b.dev} 天${devLabel(b.dev)}`);
  }
  if (b.draggable) lines.push('拖拽可改期，点击查看详情');
  return lines.join('\n');
}

/* ================= 拖拽改期 ================= */
const drag = ref<{ key: string; dx: number; delta: number } | null>(null);
let suppressClick = false;
let activeMove: ((e: MouseEvent) => void) | null = null;
let activeUp: (() => void) | null = null;

function removeDragListeners() {
  if (activeMove) window.removeEventListener('mousemove', activeMove);
  if (activeUp) window.removeEventListener('mouseup', activeUp);
  activeMove = null;
  activeUp = null;
}

function onBarMousedown(ev: MouseEvent, b: BarVm) {
  if (!b.draggable || ev.button !== 0) return;
  ev.preventDefault();
  const startX = ev.clientX;
  const pxPerDay = ppd.value;
  drag.value = { key: b.row.key, dx: 0, delta: 0 };
  activeMove = (e: MouseEvent) => {
    const dx = e.clientX - startX;
    drag.value = { key: b.row.key, dx, delta: Math.round(dx / pxPerDay) };
  };
  activeUp = () => {
    removeDragListeners();
    const d = drag.value;
    drag.value = null;
    if (!d) return;
    if (Math.abs(d.dx) > 3) {
      suppressClick = true;
      setTimeout(() => {
        suppressClick = false;
      }, 0);
      if (d.delta !== 0) emit('taskMove', { row: b.row, deltaDays: d.delta });
    }
  };
  window.addEventListener('mousemove', activeMove);
  window.addEventListener('mouseup', activeUp);
}

function onBarClick(b: BarVm) {
  if (suppressClick) return;
  emit('taskClick', b.row);
}

const dragPreview = computed(() => {
  if (!drag.value || !drag.value.delta) return null;
  const b = barByKey.value.get(drag.value.key);
  if (!b || !b.row.start || !b.row.end || b.x1 === null || b.x1 === undefined) return null;
  const s = shiftDate(b.row.start, drag.value.delta);
  const e = shiftDate(b.row.end, drag.value.delta);
  return { x: b.x1 + drag.value.dx, y: b.index * ROW_H + 6, text: `${s} ~ ${e}` };
});

onBeforeUnmount(removeDragListeners);
</script>

<template>
  <svg class="gt-bars" :class="{ 'is-dragging': drag }" :width="chartW" :height="chartH">
    <defs>
      <marker id="gt-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
        <path d="M0,0 L7,3.5 L0,7 Z" class="gt-arrow-head" />
      </marker>
      <marker id="gt-arrow-crit" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
        <path d="M0,0 L7,3.5 L0,7 Z" class="gt-arrow-head-crit" />
      </marker>
    </defs>
    <!-- 网格与周末底纹 -->
    <g>
      <rect
        v-for="(w, i) in scale.weekends"
        :key="`w${i}`"
        :x="w.x"
        y="0"
        :width="w.width"
        :height="chartH"
        class="gt-weekend"
      />
      <line v-for="(t, i) in scale.bottom" :key="`g${i}`" :x1="t.x" y1="0" :x2="t.x" :y2="chartH" class="gt-grid" />
      <line
        v-for="i in props.rows.length"
        :key="`r${i}`"
        x1="0"
        :y1="i * ROW_H"
        :x2="chartW"
        :y2="i * ROW_H"
        class="gt-grid"
      />
    </g>
    <!-- 依赖折线 -->
    <g>
      <path
        v-for="d in depVms"
        :key="d.id"
        :d="d.path"
        class="gt-dep"
        :class="{ 'gt-dep-crit': d.critical }"
        :marker-end="d.critical ? 'url(#gt-arrow-crit)' : 'url(#gt-arrow)'"
      >
        <title>{{ d.label }}</title>
      </path>
    </g>
    <!-- 任务条 / 基线条 / 里程碑 -->
    <g v-for="b in bars" :key="b.row.key">
      <rect
        v-if="b.base"
        :x="b.base.x1"
        :y="b.index * ROW_H + 28"
        :width="Math.max(b.base.x2 - b.base.x1, 2)"
        :height="5"
        rx="2"
        class="gt-baseline"
      >
        <title>基线 {{ b.base.start }} ~ {{ b.base.end }}</title>
      </rect>
      <g
        v-if="b.x1 != null && b.x2 != null"
        :transform="drag && drag.key === b.row.key ? `translate(${drag.dx},0)` : undefined"
        :class="{ 'gt-draggable': b.draggable }"
        @mousedown="onBarMousedown($event, b)"
        @click="onBarClick(b)"
      >
        <title>{{ barTooltip(b) }}</title>
        <template v-if="b.row.isMilestoneTask || b.row.kind === 'milestone'">
          <path :d="diamond((b.x1 + b.x2) / 2, b.y, 7)" :class="msClass(b.row)" />
        </template>
        <template v-else-if="b.row.isSummary">
          <rect :x="b.x1" :y="b.index * ROW_H + 12" :width="Math.max(b.x2 - b.x1, 2)" :height="6" class="gt-summary" />
          <path :d="`M ${b.x1} ${b.index * ROW_H + 18} l 5 0 l -5 5 z`" class="gt-summary" />
          <path :d="`M ${b.x2} ${b.index * ROW_H + 18} l -5 0 l 5 5 z`" class="gt-summary" />
        </template>
        <template v-else>
          <rect
            :x="b.x1"
            :y="b.index * ROW_H + 9"
            :width="Math.max(b.x2 - b.x1, 2)"
            :height="16"
            rx="3"
            :class="barClass(b.row)"
          />
          <rect
            v-if="b.row.progress > 0"
            :x="b.x1"
            :y="b.index * ROW_H + 9"
            :width="Math.max(((b.x2 - b.x1) * Math.min(b.row.progress, 100)) / 100, 0)"
            :height="16"
            rx="3"
            class="gt-progress"
          />
        </template>
      </g>
      <text
        v-if="b.dev != null && b.dev !== 0 && b.x2 != null"
        :x="b.x2 + 6"
        :y="b.y + 4"
        class="gt-dev"
        :class="{ 'gt-dev-ahead': b.dev < 0 }"
      >
        {{ b.dev > 0 ? '+' : '' }}{{ b.dev }}d
      </text>
    </g>
    <!-- 关联里程碑叠加菱形 -->
    <path v-for="m in msOverlays" :key="m.id" :d="diamond(m.x, m.y, 5)" :class="m.accepted ? 'gt-ms-done' : 'gt-ms'">
      <title>{{ m.title }}</title>
    </path>
    <!-- 今日线 -->
    <line v-if="todayX != null" :x1="todayX" y1="0" :x2="todayX" :y2="chartH" class="gt-today" />
    <!-- 拖拽日期预览 -->
    <text v-if="dragPreview" :x="dragPreview.x" :y="dragPreview.y" class="gt-drag-label">{{ dragPreview.text }}</text>
  </svg>
</template>

<style scoped>
.gt-bars {
  display: block;
  flex: none;
}
.gt-bars.is-dragging {
  cursor: grabbing;
  user-select: none;
}
.gt-weekend {
  fill: rgb(var(--base-text-color) / 0.035);
}
.gt-grid {
  stroke: rgb(var(--base-text-color) / 0.06);
  stroke-width: 1;
}
.gt-dep {
  fill: none;
  stroke: rgb(var(--base-text-color) / 0.45);
  stroke-width: 1.5;
}
.gt-dep-crit {
  stroke: rgb(var(--error-color));
}
.gt-arrow-head {
  fill: rgb(var(--base-text-color) / 0.45);
}
.gt-arrow-head-crit {
  fill: rgb(var(--error-color));
}
.gt-draggable {
  cursor: grab;
}
.gt-bar-normal {
  fill: rgb(var(--primary-color));
}
.gt-bar-critical {
  fill: rgb(var(--error-color));
}
.gt-bar-done {
  fill: rgb(var(--success-color));
}
.gt-progress {
  fill: rgb(var(--base-text-color) / 0.28);
  pointer-events: none;
}
.gt-summary {
  fill: rgb(var(--base-text-color) / 0.65);
}
.gt-baseline {
  fill: rgb(var(--base-text-color) / 0.25);
}
.gt-ms {
  fill: rgb(var(--warning-color));
}
.gt-ms-done {
  fill: rgb(var(--success-color));
}
.gt-ms-late {
  fill: rgb(var(--error-color));
}
.gt-dev {
  font-size: 11px;
  fill: rgb(var(--warning-color));
  user-select: none;
}
.gt-dev-ahead {
  fill: rgb(var(--success-color));
}
.gt-today {
  stroke: rgb(var(--error-color) / 0.7);
  stroke-width: 1.5;
  stroke-dasharray: 4 3;
  pointer-events: none;
}
.gt-drag-label {
  font-size: 11px;
  fill: rgb(var(--base-text-color));
  stroke: rgb(var(--container-bg-color));
  stroke-width: 3;
  paint-order: stroke;
  pointer-events: none;
}
</style>
