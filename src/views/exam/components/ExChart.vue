<script setup lang="ts">
// 20261115-chenweihua：考试通用 SVG 图表（donut/bars/columns/line），ResizeObserver 自适应，直接标注。
// 饼图多色分类；柱状/折线统一主色（UI 规范 §8 / 反模式 #7：禁 preserveAspectRatio="none"）。
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { CHART_COLORS } from '../demo/theme';

interface Datum {
  label: string;
  value: number;
  color?: string;
}
const props = withDefaults(
  defineProps<{ type: 'donut' | 'bars' | 'columns' | 'line'; data: Datum[]; height?: number; unit?: string }>(),
  { height: 200, unit: '' }
);

const PRIMARY = 'var(--ex-primary)';
const palette = computed(() =>
  props.data.map((d, i) => d.color ?? (props.type === 'donut' ? CHART_COLORS[i % CHART_COLORS.length] : PRIMARY))
);
const max = computed(() => Math.max(1, ...props.data.map(d => d.value)));
const total = computed(() => props.data.reduce((s, d) => s + d.value, 0));

const container = ref<HTMLElement | null>(null);
const boxW = ref(320);
let ro: ResizeObserver | null = null;
onMounted(() => {
  if (container.value) {
    boxW.value = container.value.clientWidth || 320;
    ro = new ResizeObserver(entries => {
      for (const e of entries) boxW.value = e.contentRect.width || 320;
    });
    ro.observe(container.value);
  }
});
onBeforeUnmount(() => {
  ro?.disconnect();
});

// donut
const R = 54;
const C = 2 * Math.PI * R;
const segments = computed(() => {
  let acc = 0;
  return props.data.map((d, i) => {
    const frac = total.value ? d.value / total.value : 0;
    const seg = { color: palette.value[i], dash: frac * C, offset: -acc * C, frac, label: d.label, value: d.value };
    acc += frac;
    return seg;
  });
});

// line
const lineW = computed(() => Math.max(200, boxW.value - 8));
const lineH = computed(() => 100);
const linePoints = computed(() => {
  const n = props.data.length;
  const w = lineW.value;
  const h = lineH.value;
  const pad = 8;
  return props.data.map((d, i) => {
    const x = pad + (i * (w - pad * 2)) / Math.max(1, n - 1);
    const y = h - pad - (d.value / max.value) * (h - pad * 2);
    return { x, y, label: d.label, value: d.value };
  });
});
const linePath = computed(() =>
  linePoints.value.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
);
const areaPath = computed(
  () =>
    `${linePath.value} L${linePoints.value[linePoints.value.length - 1]?.x ?? 0},${lineH.value} L${linePoints.value[0]?.x ?? 0},${lineH.value} Z`
);

// bars（横向）
const barW = computed(() => Math.max(120, boxW.value - 150));

// columns（纵向，分数段分布用）
const colPad = 28;
const colGap = computed(() => Math.max(8, ((boxW.value - colPad * 2) / Math.max(1, props.data.length)) * 0.3));
const colW = computed(() =>
  Math.max(12, (boxW.value - colPad * 2 - colGap.value * (props.data.length - 1)) / Math.max(1, props.data.length))
);
const colH = computed(() => props.height - 40);
</script>

<template>
  <div ref="container" class="ex-chart" :style="{ height: `${height}px` }">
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
      <text x="70" y="84" text-anchor="middle" class="donut-cap">总计{{ unit }}</text>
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
        <text :x="0" :y="i * (height / data.length) + height / data.length / 2 + 4" class="bar-label">
          {{ d.label }}
        </text>
        <text
          :x="boxW - 4"
          :y="i * (height / data.length) + height / data.length / 2 + 4"
          text-anchor="end"
          class="bar-value"
        >
          {{ d.value }}{{ unit }}
        </text>
      </g>
    </svg>

    <svg v-else-if="type === 'columns'" :viewBox="`0 0 ${boxW} ${height}`" class="chart-svg">
      <g v-for="(d, i) in data" :key="i">
        <rect
          :x="colPad + i * (colW + colGap)"
          :y="colH - (d.value / max) * (colH - 16) + 8"
          :width="colW"
          :height="(d.value / max) * (colH - 16)"
          :fill="palette[i]"
          rx="2"
        />
        <text
          :x="colPad + i * (colW + colGap) + colW / 2"
          :y="colH - (d.value / max) * (colH - 16) + 2"
          text-anchor="middle"
          class="bar-value"
        >
          {{ d.value }}
        </text>
        <text :x="colPad + i * (colW + colGap) + colW / 2" :y="height - 8" text-anchor="middle" class="line-x-label">
          {{ d.label }}
        </text>
      </g>
    </svg>

    <svg v-else :viewBox="`0 0 ${lineW} ${lineH}`" class="chart-svg">
      <defs>
        <linearGradient id="exLineFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" :stop-color="palette[0]" stop-opacity="0.15" />
          <stop offset="100%" :stop-color="palette[0]" stop-opacity="0" />
        </linearGradient>
      </defs>
      <path :d="areaPath" fill="url(#exLineFill)" />
      <path
        :d="linePath"
        fill="none"
        :stroke="palette[0]"
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <circle
        v-for="(p, i) in linePoints"
        :key="i"
        :cx="p.x"
        :cy="p.y"
        r="3.5"
        :fill="palette[0]"
        stroke="#fff"
        stroke-width="1.5"
      />
      <text
        v-for="(p, i) in linePoints"
        :key="'t' + i"
        :x="p.x"
        :y="lineH - 2"
        text-anchor="middle"
        class="line-x-label"
      >
        {{ p.label }}
      </text>
    </svg>

    <div v-if="type === 'donut'" class="legend">
      <div v-for="(s, i) in segments" :key="i" class="legend-item">
        <span class="dot" :style="{ background: s.color }" />
        <span class="lg-label">{{ s.label }}</span>
        <span class="lg-val">
          {{ s.value }}
          <em>{{ Math.round(s.frac * 100) }}%</em>
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ex-chart {
  display: flex;
  gap: 12px;
  align-items: center;
  width: 100%;
}
.chart-svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}
.donut {
  max-width: 150px;
  flex: 0 0 150px;
}
.donut-track {
  stroke: rgb(var(--base-text-color) / 0.08);
}
.donut-total {
  font-size: 22px;
  font-weight: 600;
  fill: var(--ex-text);
}
.donut-cap {
  font-size: 9px;
  fill: var(--ex-muted);
}
.bar-label {
  font-size: 11px;
  fill: var(--ex-text-2);
  font-weight: 500;
}
.bar-value {
  font-size: 11px;
  fill: var(--ex-text-2);
  font-weight: 600;
}
.line-x-label {
  font-size: 9px;
  fill: var(--ex-faint);
}
.legend {
  flex: 1;
  display: flex;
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
  border-radius: 2px;
  flex: 0 0 auto;
}
.lg-label {
  color: var(--ex-text-2);
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.lg-val {
  font-weight: 600;
  color: var(--ex-text);
  font-variant-numeric: tabular-nums;
}
.lg-val em {
  font-style: normal;
  color: var(--ex-faint);
  font-weight: 500;
  margin-left: 5px;
  font-size: 11px;
}
</style>
