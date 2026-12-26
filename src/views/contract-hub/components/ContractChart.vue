<script setup lang="ts">
/**
 * 合同中心轻量 SVG 图表
 *
 * 依赖：vue
 * 被依赖：工作台、洞察报表
 * 约束：不复用伙伴域图表（会带入 pv-* 变量）；折线不用渐变填充，避免装饰性视觉；
 *       颜色只取主题语义色，饼图多色、其余单色，保证色盲可辨。
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

interface Datum {
  label: string;
  value: number;
  color?: string;
}

const props = withDefaults(
  defineProps<{ type: 'donut' | 'bars' | 'funnel' | 'line'; data: Datum[]; height?: number; unit?: string }>(),
  { height: 200, unit: '' }
);

const semantic = ['var(--ch-primary)', 'var(--ch-success)', 'var(--ch-warning)', 'var(--ch-error)', 'var(--ch-info)'];
const palette = computed(() =>
  props.data.map((d, i) => d.color ?? (props.type === 'donut' ? semantic[i % semantic.length] : 'var(--ch-primary)'))
);
const max = computed(() => Math.max(1, ...props.data.map(d => d.value)));
const total = computed(() => props.data.reduce((s, d) => s + d.value, 0));

const container = ref<HTMLElement | null>(null);
const boxW = ref(320);
let ro: ResizeObserver | null = null;

onMounted(() => {
  if (!container.value) return;
  boxW.value = container.value.clientWidth || 320;
  ro = new ResizeObserver(entries => {
    for (const e of entries) boxW.value = e.contentRect.width || 320;
  });
  ro.observe(container.value);
});
onBeforeUnmount(() => ro?.disconnect());

const R = 54;
const C = 2 * Math.PI * R;
const DONUT_GAP = 2;
const segments = computed(() => {
  let acc = 0;
  return props.data.map((d, i) => {
    const frac = total.value ? d.value / total.value : 0;
    const len = frac * C;
    const seg = {
      color: palette.value[i],
      dash: len > DONUT_GAP * 2 ? len - DONUT_GAP : len,
      offset: -acc * C,
      frac,
      label: d.label,
      value: d.value
    };
    acc += frac;
    return seg;
  });
});

const PAD = { top: 18, right: 14, bottom: 26, left: 42 };
const lineW = computed(() => Math.max(200, boxW.value));
const lineH = computed(() => Math.max(80, props.height));
const plotW = computed(() => Math.max(40, lineW.value - PAD.left - PAD.right));
const plotH = computed(() => Math.max(30, lineH.value - PAD.top - PAD.bottom));
const points = computed(() =>
  props.data.map((d, i) => ({
    x: PAD.left + (props.data.length > 1 ? (i * plotW.value) / (props.data.length - 1) : plotW.value / 2),
    y: PAD.top + plotH.value - (d.value / max.value) * plotH.value,
    label: d.label,
    value: d.value
  }))
);
const linePath = computed(() =>
  points.value.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
);
const yTicks = computed(() =>
  [0, 0.5, 1].map(r => ({ y: PAD.top + plotH.value - r * plotH.value, value: Math.round(max.value * r) }))
);
const barW = computed(() => Math.max(120, boxW.value - 150));

const hoverIndex = ref<number | null>(null);
const hoverPoint = computed(() => (hoverIndex.value === null ? null : (points.value[hoverIndex.value] ?? null)));
function onMove(e: PointerEvent): void {
  if (props.type !== 'line' || !points.value.length || !container.value) return;
  const rect = container.value.getBoundingClientRect();
  const x = ((e.clientX - rect.left) * lineW.value) / rect.width;
  const ratio = props.data.length > 1 ? (x - PAD.left) / plotW.value : 0.5;
  hoverIndex.value = Math.min(props.data.length - 1, Math.max(0, Math.round(ratio * (props.data.length - 1))));
}
function clearHover(): void {
  hoverIndex.value = null;
}
</script>

<template>
  <div
    ref="container"
    class="ch-chart"
    :class="{ 'is-donut': type === 'donut' }"
    :style="{ height: `${height}px` }"
    @pointermove="onMove"
    @pointerleave="clearHover"
    @pointercancel="clearHover"
  >
    <svg v-if="type === 'donut'" viewBox="0 0 140 140" class="chart-svg donut">
      <circle cx="70" cy="70" :r="R" fill="none" class="donut-track" stroke-width="16" />
      <circle
        v-for="(s, i) in segments"
        :key="i"
        cx="70"
        cy="70"
        :r="R"
        fill="none"
        :stroke="s.color"
        stroke-width="16"
        :stroke-dasharray="`${s.dash} ${C - s.dash}`"
        :stroke-dashoffset="s.offset"
        transform="rotate(-90 70 70)"
        stroke-linecap="butt"
      />
      <text x="70" y="66" text-anchor="middle" class="donut-total">{{ total }}</text>
      <text x="70" y="84" text-anchor="middle" class="donut-cap">总计</text>
    </svg>

    <svg v-else-if="type === 'bars'" :viewBox="`0 0 ${boxW} ${height}`" class="chart-svg">
      <g v-for="(d, i) in data" :key="i">
        <rect
          :x="80"
          :y="i * (height / data.length) + 6"
          :width="barW * (d.value / max)"
          :height="height / data.length - 12"
          :fill="palette[i]"
          rx="2"
        />
        <text :x="0" :y="i * (height / data.length) + height / data.length / 2 + 4" class="axis-label">
          {{ d.label }}
        </text>
        <text
          :x="boxW - 4"
          :y="i * (height / data.length) + height / data.length / 2 + 4"
          text-anchor="end"
          class="axis-value"
        >
          {{ d.value }}{{ unit }}
        </text>
      </g>
    </svg>

    <svg v-else-if="type === 'funnel'" :viewBox="`0 0 ${boxW} ${height}`" class="chart-svg">
      <g v-for="(d, i) in data" :key="i">
        <rect
          :x="80 + (barW - barW * (d.value / max)) / 2"
          :y="i * (height / data.length) + 6"
          :width="barW * (d.value / max)"
          :height="height / data.length - 12"
          :fill="palette[i]"
          rx="2"
        />
        <text :x="0" :y="i * (height / data.length) + height / data.length / 2 + 4" class="axis-label">
          {{ d.label }}
        </text>
        <text
          :x="boxW - 4"
          :y="i * (height / data.length) + height / data.length / 2 + 4"
          text-anchor="end"
          class="axis-value"
        >
          {{ d.value }}{{ unit }}
        </text>
      </g>
    </svg>

    <svg v-else :viewBox="`0 0 ${lineW} ${lineH}`" class="chart-svg line">
      <g>
        <g v-for="t in yTicks" :key="t.value">
          <line :x1="PAD.left" :y1="t.y" :x2="lineW - PAD.right" :y2="t.y" class="grid-line" />
          <text :x="PAD.left - 8" :y="t.y + 3.5" text-anchor="end" class="axis-text">{{ t.value }}</text>
        </g>
      </g>
      <line
        v-if="hoverPoint"
        :x1="hoverPoint.x"
        :y1="PAD.top"
        :x2="hoverPoint.x"
        :y2="PAD.top + plotH"
        class="hover-guide"
      />
      <path
        :d="linePath"
        fill="none"
        :stroke="palette[0]"
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <circle
        v-for="(p, i) in points"
        :key="i"
        :cx="p.x"
        :cy="p.y"
        r="3.5"
        :fill="palette[0]"
        :stroke="semantic[0]"
        stroke-width="1.5"
        class="line-dot"
      />
      <circle v-if="hoverPoint" :cx="hoverPoint.x" :cy="hoverPoint.y" r="5.5" :fill="palette[0]" class="hover-dot" />
      <text v-for="(p, i) in points" :key="`t${i}`" :x="p.x" :y="lineH - 8" text-anchor="middle" class="axis-text">
        {{ p.label }}
      </text>
    </svg>

    <div
      v-if="type === 'line' && hoverPoint"
      class="tip"
      :style="{ left: `${(hoverPoint.x / lineW) * 100}%`, top: `${(hoverPoint.y / lineH) * 100}%` }"
    >
      <span>{{ hoverPoint.label }}</span>
      <strong>{{ hoverPoint.value }}{{ unit }}</strong>
    </div>

    <div v-if="type === 'donut'" class="legend">
      <div v-for="(s, i) in segments" :key="i" class="legend-item">
        <span class="dot" :style="{ background: s.color }" />
        <span class="legend-label">{{ s.label }}</span>
        <span class="legend-value">
          {{ s.value }}
          <em>{{ Math.round(s.frac * 100) }}%</em>
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ch-chart {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
}
.is-donut {
  justify-content: center;
}
.is-donut .legend {
  flex: 0 1 300px;
}
.chart-svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}
.donut {
  flex: 0 0 150px;
  max-width: 150px;
}
.donut-track {
  stroke: var(--ch-border-soft);
}
.donut-total {
  fill: var(--ch-text);
  font-size: 24px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.donut-cap {
  fill: var(--ch-muted);
  font-size: 11px;
}
.axis-label,
.axis-value,
.axis-text {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.axis-label,
.axis-text {
  fill: var(--ch-muted);
}
.axis-value {
  fill: var(--ch-text-2);
  font-weight: 600;
}
.grid-line {
  stroke: var(--ch-border-soft);
  stroke-width: 1;
  shape-rendering: crispEdges;
}
.hover-guide {
  stroke: var(--ch-border);
  stroke-width: 1;
  stroke-dasharray: 3 3;
}
.line-dot {
  stroke: var(--ch-surface);
}
.hover-dot {
  stroke: var(--ch-surface);
  stroke-width: 2;
}
.tip {
  position: absolute;
  z-index: 2;
  display: flex;
  gap: 6px;
  align-items: center;
  padding: 6px 10px;
  border: 1px solid var(--ch-border);
  border-radius: var(--ch-radius-sm);
  background: var(--ch-surface);
  box-shadow: 0 4px 14px rgb(var(--base-text-color) / 0.12);
  color: var(--ch-text);
  font-size: 12px;
  pointer-events: none;
  white-space: nowrap;
  transform: translate(-50%, calc(-100% - 10px));
}
.tip span {
  color: var(--ch-muted);
}
.legend {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.dot {
  width: 8px;
  height: 8px;
  flex: 0 0 auto;
  border-radius: 2px;
}
.legend-label {
  flex: 1;
  overflow: hidden;
  color: var(--ch-text-2);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.legend-value {
  color: var(--ch-text);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.legend-value em {
  margin-left: 6px;
  color: var(--ch-muted);
  font-size: 11px;
  font-style: normal;
  font-weight: 500;
}
@media (prefers-reduced-motion: reduce) {
  .hover-dot {
    transition: none;
  }
}
</style>
