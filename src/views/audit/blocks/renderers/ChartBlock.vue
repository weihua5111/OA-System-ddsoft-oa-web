<script setup lang="ts">
// 20261227-chenweihua：W4 chart 块 —— 零第三方依赖纯 SVG/CSS 图表。
// 支持 bar / line / pie / radar / heatmap，按 data 真实绘制；空数据显示占位，不崩溃。
// 所有文本经 {{ }} 插值；图表容器 role="img" + aria-label，图例/数值同时可见。
import { computed } from 'vue';
import type { ChartBlock, ChartData, ChartSeries } from '../types';
import { type BlockLocale, getBlockMessages } from '../i18n';

const props = withDefaults(
  defineProps<{
    block: ChartBlock;
    locale?: BlockLocale;
    interactive?: boolean;
  }>(),
  { locale: 'zh-CN', interactive: true }
);

const messages = computed(() => getBlockMessages(props.locale));
const data = computed<ChartData>(() => props.block.data ?? ({ chartType: 'bar', categories: [], series: [] } as ChartData));
const chartType = computed(() => data.value.chartType || 'bar');
const categories = computed<string[]>(() => data.value.categories ?? []);
const series = computed<ChartSeries[]>(() => data.value.series ?? []);
const heatRows = computed(() => data.value.rows ?? []);
const unit = computed(() => data.value.unit || '');

const isEmpty = computed(() => {
  if (chartType.value === 'heatmap') return heatRows.value.length === 0;
  if (chartType.value === 'pie') {
    return categories.value.length === 0 || !series.value.some(s => (s.data ?? []).some(v => Number(v) > 0));
  }
  return categories.value.length === 0 || series.value.length === 0;
});

const ariaLabel = computed(() => {
  const parts = [props.block.title || chartType.value, data.value.summary || ''];
  if (unit.value) parts.push(unit.value);
  return parts.filter(Boolean).join(' · ');
});

function toNumber(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function niceMax(max: number): number {
  if (max <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(max));
  const n = max / pow;
  let nice = 10;
  if (n <= 1) nice = 1;
  else if (n <= 2) nice = 2;
  else if (n <= 5) nice = 5;
  return nice * pow;
}

function tickText(v: number): string {
  if (Math.abs(v) >= 10000) return `${Math.round(v / 1000) / 10}k`;
  return String(Math.round(v * 100) / 100);
}

/* ---------------- bar ---------------- */
const barModel = computed(() => {
  const W = 640;
  const H = 300;
  const x0 = 46;
  const y0 = 18;
  const w = 580;
  const h = 214;
  const base = y0 + h;
  const allValues = series.value.flatMap(s => (s.data ?? []).map(toNumber));
  const max = niceMax(Math.max(0, ...allValues));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => ({ y: base - h * f, v: max * f }));
  const catCount = Math.max(1, categories.value.length);
  const groupW = w / catCount;
  const innerW = groupW * 0.62;
  const barW = Math.max(2, innerW / Math.max(1, series.value.length));
  const groups = categories.value.map((cat, ci) => {
    const gx = x0 + ci * groupW + (groupW - innerW) / 2;
    const bars = series.value.map((s, si) => {
      const v = toNumber(s.data?.[ci]);
      const bh = Math.max(v > 0 ? 2 : 0, (h * v) / max);
      return { x: gx + si * barW, y: base - bh, w: Math.max(1, barW - 1), h: bh, v, name: s.name, colorIndex: si % 6 };
    });
    return { cat, cx: x0 + ci * groupW + groupW / 2, bars };
  });
  return { W, H, x0, y0, w, h, base, ticks, groups };
});

/* ---------------- line ---------------- */
const lineModel = computed(() => {
  const W = 640;
  const H = 300;
  const x0 = 46;
  const y0 = 18;
  const w = 580;
  const h = 214;
  const base = y0 + h;
  const allValues = series.value.flatMap(s => (s.data ?? []).map(toNumber));
  const max = niceMax(Math.max(0, ...allValues));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => ({ y: base - h * f, v: max * f }));
  const catCount = Math.max(1, categories.value.length);
  const stepX = catCount > 1 ? w / (catCount - 1) : 0;
  const xAt = (i: number): number => (catCount > 1 ? x0 + i * stepX : x0 + w / 2);
  const yAt = (v: number): number => base - (h * toNumber(v)) / max;
  const lines = series.value.map((s, si) => {
    const points = (s.data ?? []).map((v, i) => ({ x: xAt(i), y: yAt(v), v: toNumber(v) }));
    return {
      name: s.name,
      colorIndex: si % 6,
      points,
      polyline: points.map(p => `${p.x},${p.y}`).join(' ')
    };
  });
  const xLabels = categories.value.map((cat, i) => ({ cat, x: xAt(i) }));
  return { W, H, x0, y0, w, h, base, ticks, lines, xLabels };
});

/* ---------------- pie ---------------- */
const pieModel = computed(() => {
  const cx = 170;
  const cy = 150;
  const r = 108;
  const source = series.value[0]?.data ?? [];
  const items = categories.value.map((cat, i) => ({ name: cat, value: toNumber(source[i]) })).filter(it => it.value > 0);
  const total = items.reduce((sum, it) => sum + it.value, 0);
  let angle = 0;
  const slices = items.map((it, i) => {
    const start = angle;
    const sweep = total > 0 ? (it.value / total) * 360 : 0;
    angle += sweep;
    return { ...it, start, end: angle, colorIndex: i % 6, percent: total > 0 ? (it.value / total) * 100 : 0 };
  });
  return { cx, cy, r, slices, total };
});

interface CirclePointOptions {
  cx: number;
  cy: number;
  r: number;
  angle: number;
}

function polar({ cx, cy, r, angle }: CirclePointOptions): { x: number; y: number } {
  const a = ((angle - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

/** 扇形弧只需圆心/半径与起止角；angle 仅 polar 内部使用，不要求调用方传入。 */
interface PieArcOptions extends Omit<CirclePointOptions, 'angle'> {
  start: number;
  end: number;
}

function pieArcPath({ cx, cy, r, start, end }: PieArcOptions): string {
  if (end - start >= 359.999) {
    // 整圆：用两个半圆拼出，避免 arc 起止点重合
    const p1 = polar({ cx, cy, r, angle: 0 });
    const p2 = polar({ cx, cy, r, angle: 180 });
    return `M ${cx} ${cy} L ${p1.x} ${p1.y} A ${r} ${r} 0 1 1 ${p2.x} ${p2.y} A ${r} ${r} 0 1 1 ${p1.x} ${p1.y} Z`;
  }
  const p0 = polar({ cx, cy, r, angle: start });
  const p1 = polar({ cx, cy, r, angle: end });
  const large = end - start > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${p0.x} ${p0.y} A ${r} ${r} 0 ${large} 1 ${p1.x} ${p1.y} Z`;
}

/* ---------------- radar ---------------- */
const radarModel = computed(() => {
  const cx = 200;
  const cy = 152;
  const r = 104;
  const n = Math.max(3, categories.value.length);
  const allValues = series.value.flatMap(s => (s.data ?? []).map(toNumber));
  const max = niceMax(Math.max(0, ...allValues));
  const axisPoint = (i: number, ratio: number): { x: number; y: number } => {
    const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
    return { x: cx + r * ratio * Math.cos(angle), y: cy + r * ratio * Math.sin(angle) };
  };
  const gridLevels = [0.25, 0.5, 0.75, 1].map(ratio =>
    categories.value.map((_, i) => {
      const p = axisPoint(i, ratio);
      return `${p.x},${p.y}`;
    }).join(' ')
  );
  const axes = categories.value.map((cat, i) => {
    const end = axisPoint(i, 1);
    const label = axisPoint(i, 1.16);
    return { cat, x1: cx, y1: cy, x2: end.x, y2: end.y, lx: label.x, ly: label.y };
  });
  const polygons = series.value.map((s, si) => {
    const points = categories.value.map((_, i) => {
      const v = toNumber(s.data?.[i]);
      const p = axisPoint(i, Math.max(0.02, v / max));
      return `${p.x},${p.y}`;
    }).join(' ');
    return { name: s.name, points, colorIndex: si % 6 };
  });
  return { cx, cy, r, gridLevels, axes, polygons };
});

/* ---------------- heatmap ---------------- */
const heatModel = computed(() => {
  const cols = categories.value.length || Math.max(0, ...heatRows.value.map(r => r.values?.length ?? 0));
  const allValues = heatRows.value.flatMap(r => (r.values ?? []).map(toNumber));
  const max = Math.max(1, ...allValues);
  return { cols, max };
});

function heatAlpha(v: number): number {
  const ratio = Math.min(1, Math.max(0, toNumber(v) / heatModel.value.max));
  return 0.08 + ratio * 0.72;
}

function heatTextColor(v: number): string {
  return toNumber(v) / heatModel.value.max > 0.62 ? '#ffffff' : 'var(--pv-text, #1f2329)';
}

const legendItems = computed(() =>
  chartType.value === 'pie'
    ? pieModel.value.slices.map(s => ({ name: s.name, colorIndex: s.colorIndex }))
    : series.value.map((s, i) => ({ name: s.name, colorIndex: i % 6 }))
);
</script>

<template>
  <div class="ab-block-body ab-chart-block">
    <div v-if="isEmpty" class="ab-chart-empty" role="status">{{ messages.block.chartNoData }}</div>

    <template v-else>
      <!-- 柱状图 -->
      <div v-if="chartType === 'bar'" class="ab-chart">
        <div class="ab-chart-svg-wrap">
          <svg class="ab-chart-svg" viewBox="0 0 640 300" role="img" :aria-label="ariaLabel">
            <g v-for="(tick, ti) in barModel.ticks" :key="`tick-${ti}`">
              <line :x1="barModel.x0" :x2="barModel.x0 + barModel.w" :y1="tick.y" :y2="tick.y" class="ab-chart-grid" />
              <text :x="barModel.x0 - 6" :y="tick.y + 3" text-anchor="end" class="ab-chart-tick">{{ tickText(tick.v) }}</text>
            </g>
            <g v-for="(group, gi) in barModel.groups" :key="`g-${gi}`">
              <rect
                v-for="(bar, bi) in group.bars"
                :key="`b-${gi}-${bi}`"
                :x="bar.x"
                :y="bar.y"
                :width="bar.w"
                :height="bar.h"
                rx="2"
                :style="{ fill: `var(--cs${bar.colorIndex})` }"
              >
                <title>{{ `${group.cat} · ${bar.name}：${bar.v}${unit}` }}</title>
              </rect>
              <text :x="group.cx" :y="barModel.base + 16" text-anchor="middle" class="ab-chart-xlabel">{{ group.cat }}</text>
            </g>
          </svg>
        </div>
        <div v-if="legendItems.length > 1" class="ab-chart-legend">
          <span v-for="item in legendItems" :key="item.name" class="ab-chart-legend-item">
            <i class="ab-chart-legend-swatch" :style="{ background: `var(--cs${item.colorIndex})` }" aria-hidden="true" />
            {{ item.name }}
          </span>
        </div>
        <p v-if="data.summary" class="ab-chart-summary">{{ data.summary }}</p>
      </div>

      <!-- 折线图 -->
      <div v-else-if="chartType === 'line'" class="ab-chart">
        <div class="ab-chart-svg-wrap">
          <svg class="ab-chart-svg" viewBox="0 0 640 300" role="img" :aria-label="ariaLabel">
            <g v-for="(tick, ti) in lineModel.ticks" :key="`lt-${ti}`">
              <line :x1="lineModel.x0" :x2="lineModel.x0 + lineModel.w" :y1="tick.y" :y2="tick.y" class="ab-chart-grid" />
              <text :x="lineModel.x0 - 6" :y="tick.y + 3" text-anchor="end" class="ab-chart-tick">{{ tickText(tick.v) }}</text>
            </g>
            <g v-for="(line, li) in lineModel.lines" :key="`line-${li}`">
              <polyline
                :points="line.polyline"
                fill="none"
                :style="{ stroke: `var(--cs${line.colorIndex})` }"
                stroke-width="2"
              />
              <circle
                v-for="(p, pi) in line.points"
                :key="`pt-${li}-${pi}`"
                :cx="p.x"
                :cy="p.y"
                r="3"
                :style="{ fill: `var(--cs${line.colorIndex})` }"
              >
                <title>{{ `${categories[pi]} · ${line.name}：${p.v}${unit}` }}</title>
              </circle>
            </g>
            <text
              v-for="(label, xi) in lineModel.xLabels"
              :key="`lx-${xi}`"
              :x="label.x"
              :y="lineModel.base + 16"
              text-anchor="middle"
              class="ab-chart-xlabel"
            >
              {{ label.cat }}
            </text>
          </svg>
        </div>
        <div v-if="legendItems.length > 1" class="ab-chart-legend">
          <span v-for="item in legendItems" :key="item.name" class="ab-chart-legend-item">
            <i class="ab-chart-legend-swatch" :style="{ background: `var(--cs${item.colorIndex})` }" aria-hidden="true" />
            {{ item.name }}
          </span>
        </div>
        <p v-if="data.summary" class="ab-chart-summary">{{ data.summary }}</p>
      </div>

      <!-- 饼图 -->
      <div v-else-if="chartType === 'pie'" class="ab-chart">
        <div class="ab-chart-svg-wrap">
          <svg class="ab-chart-svg" viewBox="0 0 640 300" role="img" :aria-label="ariaLabel">
            <path
              v-for="(slice, si) in pieModel.slices"
              :key="`pie-${si}`"
              :d="pieArcPath({ cx: pieModel.cx, cy: pieModel.cy, r: pieModel.r, start: slice.start, end: slice.end })"
              :style="{ fill: `var(--cs${slice.colorIndex})` }"
              stroke="var(--pv-surface, #fff)"
              stroke-width="1.5"
            >
              <title>{{ `${slice.name}：${slice.value}${unit}（${slice.percent.toFixed(1)}%）` }}</title>
            </path>
            <text :x="pieModel.cx" :y="pieModel.cy - 4" text-anchor="middle" class="ab-pie-total">{{ tickText(pieModel.total) }}</text>
            <text :x="pieModel.cx" :y="pieModel.cy + 14" text-anchor="middle" class="ab-chart-tick">{{ unit || messages.block.value }}</text>
          </svg>
        </div>
        <ul class="ab-pie-legend">
          <li v-for="slice in pieModel.slices" :key="`pl-${slice.name}`" class="ab-chart-legend-item">
            <i class="ab-chart-legend-swatch" :style="{ background: `var(--cs${slice.colorIndex})` }" aria-hidden="true" />
            <span class="ab-pie-name">{{ slice.name }}</span>
            <span class="ab-pie-value">{{ slice.value }}{{ unit }} · {{ slice.percent.toFixed(1) }}%</span>
          </li>
        </ul>
        <p v-if="data.summary" class="ab-chart-summary">{{ data.summary }}</p>
      </div>

      <!-- 雷达图 -->
      <div v-else-if="chartType === 'radar'" class="ab-chart">
        <div class="ab-chart-svg-wrap">
          <svg class="ab-chart-svg" viewBox="0 0 400 300" role="img" :aria-label="ariaLabel">
            <polygon
              v-for="(level, li) in radarModel.gridLevels"
              :key="`rg-${li}`"
              :points="level"
              fill="none"
              class="ab-chart-grid"
            />
            <line
              v-for="(axis, ai) in radarModel.axes"
              :key="`ra-${ai}`"
              :x1="axis.x1"
              :y1="axis.y1"
              :x2="axis.x2"
              :y2="axis.y2"
              class="ab-chart-grid"
            />
            <polygon
              v-for="(poly, pi) in radarModel.polygons"
              :key="`rp-${pi}`"
              :points="poly.points"
              :style="{ fill: `var(--cs${poly.colorIndex})`, stroke: `var(--cs${poly.colorIndex})` }"
              fill-opacity="0.16"
              stroke-width="2"
            />
            <text
              v-for="(axis, ai) in radarModel.axes"
              :key="`rl-${ai}`"
              :x="axis.lx"
              :y="axis.ly"
              text-anchor="middle"
              dominant-baseline="middle"
              class="ab-chart-xlabel"
            >
              {{ axis.cat }}
            </text>
          </svg>
        </div>
        <div v-if="legendItems.length > 1" class="ab-chart-legend">
          <span v-for="item in legendItems" :key="item.name" class="ab-chart-legend-item">
            <i class="ab-chart-legend-swatch" :style="{ background: `var(--cs${item.colorIndex})` }" aria-hidden="true" />
            {{ item.name }}
          </span>
        </div>
        <p v-if="data.summary" class="ab-chart-summary">{{ data.summary }}</p>
      </div>

      <!-- 热力图 -->
      <div v-else-if="chartType === 'heatmap'" class="ab-chart">
        <div
          class="ab-heatmap"
          role="img"
          :aria-label="ariaLabel"
          :style="{ gridTemplateColumns: `minmax(88px, 1.3fr) repeat(${heatModel.cols}, minmax(46px, 1fr))` }"
        >
          <div class="ab-heatmap-axis"></div>
          <div v-for="(cat, ci) in categories" :key="`hc-${ci}`" class="ab-heatmap-axis" :title="cat">{{ cat }}</div>
          <template v-for="(row, ri) in heatRows" :key="`hr-${ri}`">
            <div class="ab-heatmap-axis" :title="row.label">{{ row.label }}</div>
            <div
              v-for="(value, vi) in row.values"
              :key="`hc-${ri}-${vi}`"
              class="ab-heatmap-cell"
              :style="{ background: `color-mix(in srgb, var(--pv-primary, #2080f0) ${Math.round(heatAlpha(value) * 100)}%, var(--pv-surface, #fff))`, color: heatTextColor(value) }"
              :title="`${row.label} · ${categories[vi] || vi + 1}：${value}${unit}`"
            >
              {{ value }}
            </div>
          </template>
        </div>
        <p v-if="data.summary" class="ab-chart-summary">{{ data.summary }}</p>
      </div>

      <!-- 未知图表类型兜底 -->
      <div v-else class="ab-chart-empty" role="status">{{ messages.block.chartNoData }}</div>
    </template>
  </div>
</template>

<style scoped>
.ab-chart-block {
  --cs0: var(--pv-primary, #2080f0);
  --cs1: var(--pv-success, #18a058);
  --cs2: var(--pv-warning, #f0a020);
  --cs3: var(--pv-error, #d03050);
  --cs4: var(--pv-info, #2080f0);
  --cs5: #7c3aed;
  min-width: 0;
}
.ab-chart-grid {
  stroke: var(--pv-border-soft, rgba(31, 35, 41, 0.1));
  stroke-width: 1;
}
.ab-chart-tick {
  font-size: 10px;
  fill: var(--pv-muted, rgba(31, 35, 41, 0.55));
}
.ab-chart-xlabel {
  font-size: 10.5px;
  fill: var(--pv-text-2, rgba(31, 35, 41, 0.72));
}
.ab-pie-total {
  font-size: 20px;
  font-weight: 700;
  fill: var(--pv-text, #1f2329);
}
.ab-pie-legend {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ab-pie-name {
  color: var(--pv-text-2, rgba(31, 35, 41, 0.72));
}
.ab-pie-value {
  margin-left: auto;
  color: var(--pv-muted, rgba(31, 35, 41, 0.55));
  font-variant-numeric: tabular-nums;
}
</style>
