<script setup lang="ts">
// 20261113-chenweihua：演示通用 SVG 图表（donut/bars/funnel/line），自带直接标注与纹理区分，色盲可辨。
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { chartColors } from '../demo/theme';

interface Datum {
  label: string;
  value: number;
  color?: string;
}
const props = withDefaults(
  defineProps<{ type: 'donut' | 'bars' | 'funnel' | 'line'; data: Datum[]; height?: number; unit?: string }>(),
  {
    height: 200,
    unit: ''
  }
);

// 取色：饼图必须多色区分，保留分类色板；柱状/漏斗/折线统一走主色，避免一条图五个色相。
const PRIMARY = 'var(--pv-primary)';
const palette = computed(() =>
  props.data.map((d, i) => {
    if (d.color) return d.color;
    return props.type === 'donut' ? chartColors[i % chartColors.length] : PRIMARY;
  })
);
const max = computed(() => Math.max(1, ...props.data.map(d => d.value)));
const total = computed(() => props.data.reduce((s, d) => s + d.value, 0));

// 响应式容器宽度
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

// donut 几何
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

// line 几何（基于实际容器宽度）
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

// bars 宽度也基于容器，右侧留出数值列空间
const barW = computed(() => Math.max(120, boxW.value - 150));
</script>

<template>
  <div ref="container" class="pv-chart" :style="{ height: `${height}px` }">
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
        class="donut-seg"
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
          class="bar-rect"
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

    <svg v-else-if="type === 'funnel'" :viewBox="`0 0 ${boxW} ${height}`" class="chart-svg">
      <g v-for="(d, i) in data" :key="i">
        <rect
          :x="80 + (barW - barW * (d.value / max)) / 2"
          :y="i * (height / data.length) + 6"
          :width="barW * (d.value / max)"
          :height="height / data.length - 12"
          :fill="palette[i]"
          rx="2"
          class="funnel-seg"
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

    <svg v-else :viewBox="`0 0 ${lineW} ${lineH}`" class="chart-svg">
      <defs>
        <linearGradient id="pvLineFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" :stop-color="palette[0]" stop-opacity="0.15" />
          <stop offset="100%" :stop-color="palette[0]" stop-opacity="0" />
        </linearGradient>
      </defs>
      <path :d="areaPath" fill="url(#pvLineFill)" />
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
.pv-chart {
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
.donut circle:first-child {
  stroke: rgb(var(--base-text-color) / 0.08);
}
.donut-track {
  stroke: rgb(var(--base-text-color) / 0.08);
}
.donut-seg {
  transition: stroke-dasharray 0.6s cubic-bezier(0.22, 1, 0.36, 1);
}
.donut-total {
  font-size: 22px;
  font-weight: 600;
  fill: var(--pv-text);
}
.donut-cap {
  font-size: 9px;
  fill: var(--pv-muted);
}
.bar-label {
  font-size: 11px;
  fill: var(--pv-text-2);
  font-weight: 500;
}
.bar-value {
  font-size: 11px;
  fill: var(--pv-text-2);
  font-weight: 600;
}
.bar-rect {
  transition: width 0.6s cubic-bezier(0.22, 1, 0.36, 1);
}
.funnel-seg {
  transition: opacity 0.2s;
}
.funnel-seg:hover {
  opacity: 0.85;
}
.line-x-label {
  font-size: 9px;
  fill: var(--pv-faint);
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
  color: var(--pv-text-2);
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.lg-val {
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.lg-val em {
  font-style: normal;
  color: var(--pv-faint);
  font-weight: 500;
  margin-left: 5px;
  font-size: 11px;
}
</style>
