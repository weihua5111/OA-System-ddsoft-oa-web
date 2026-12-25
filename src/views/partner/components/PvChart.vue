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
/** 20261229-chenweihua：后端 Long 以字符串下发时 Number 兜底，防止 sum/除法/格式化成字符串拼接 */
function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}
const max = computed(() => Math.max(1, ...props.data.map(d => num(d.value))));
const total = computed(() => props.data.reduce((s, d) => s + num(d.value), 0));

/*
 * 20261229-chenweihua：大数值紧凑格式化（万/亿/万亿），避免环形图中心总量与图例数值撑破卡片；
 * 悬浮 title 仍保留完整数值，不影响精确读数。
 */
function compactNumber(value: number | string): string {
  const n = num(value);
  const abs = Math.abs(n);
  const units: [number, string][] = [
    [1e12, '万亿'],
    [1e8, '亿'],
    [1e4, '万']
  ];
  for (const [base, unit] of units) {
    if (abs >= base) {
      const scaled = n / base;
      // 缩放后绝对值越大保留小数越少：>=100 取整、>=10 一位、其余两位，并去掉多余的 0
      const absScaled = Math.abs(scaled);
      let digits = 2;
      if (absScaled >= 100) digits = 0;
      else if (absScaled >= 10) digits = 1;
      return `${Number(scaled.toFixed(digits))}${unit}`;
    }
  }
  // 极大数量（万亿以上仍很长）退回科学计数，保证始终在圆环内可读
  return abs >= 1e16 ? n.toExponential(1).replace('e+', 'e') : String(n);
}

const totalText = computed(() => compactNumber(total.value));
/** 环形图中心字号按字符数自适应：数字越长字号越小，避免横向溢出圆环 */
const totalFontSize = computed(() => {
  const len = totalText.value.length;
  if (len <= 4) return 24;
  if (len <= 6) return 17;
  return 13;
});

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
/*
  20261116-chenweihua：相邻弧段留 2 个弧长单位的间隙。
  原来 dash 取满（frac*C），段与段首尾相接，颜色接近的两段（如 teal 与 outsourcer 灰青）
  会糊成一段，读者分不清起点。单段弧长不足间隙时不再扣减，否则会出现负 dash 导致整段消失。
*/
const DONUT_GAP = 2;
const segments = computed(() => {
  let acc = 0;
  return props.data.map((d, i) => {
    // 20261229-chenweihua：统一转成数值，避免字符串值导致弧长、占比与图例显示异常
    const value = num(d.value);
    const frac = total.value ? value / total.value : 0;
    const len = frac * C;
    const seg = {
      color: palette.value[i],
      dash: len > DONUT_GAP * 2 ? len - DONUT_GAP : len,
      offset: -acc * C,
      frac,
      label: d.label,
      value
    };
    acc += frac;
    return seg;
  });
});

/*
  20261116-chenweihua：折线几何改用「容器高度」，不再写死 lineH = 100。
  原来 viewBox 高 100 而容器高 220，SVG 等比缩放后上下各留白约 60px，整张图又扁又空，
  浪费半个面板；同时补了绘图区四边留白（上给悬浮数值、下给 X 轴标签、左给 Y 轴刻度）。
*/
const PAD = { top: 18, right: 14, bottom: 26, left: 40 };
const lineW = computed(() => Math.max(200, boxW.value));
const lineH = computed(() => Math.max(80, props.height));
const plotW = computed(() => Math.max(40, lineW.value - PAD.left - PAD.right));
const plotH = computed(() => Math.max(30, lineH.value - PAD.top - PAD.bottom));
const linePoints = computed(() => {
  const n = props.data.length;
  return props.data.map((d, i) => {
    const value = num(d.value);
    const x = PAD.left + (n > 1 ? (i * plotW.value) / (n - 1) : plotW.value / 2);
    const y = PAD.top + plotH.value - (value / max.value) * plotH.value;
    return { x, y, label: d.label, value };
  });
});
const linePath = computed(() =>
  linePoints.value.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
);
const areaPath = computed(
  () =>
    `${linePath.value} L${linePoints.value[linePoints.value.length - 1]?.x ?? 0},${(PAD.top + plotH.value).toFixed(1)} L${linePoints.value[0]?.x ?? 0},${(PAD.top + plotH.value).toFixed(1)} Z`
);
/** Y 轴刻度：0 / 半程 / 满量程三档，值取整避免出现 3.333 这类读不出的刻度 */
const yTicks = computed(() =>
  [0, 0.5, 1].map(r => ({ y: PAD.top + plotH.value - r * plotH.value, value: Math.round(max.value * r) }))
);

/*
  20261116-chenweihua：折线悬浮提示。
  只按 X 轴就近取点（不做图元命中测试），鼠标在绘图区移动时定位到最近的数据点，
  渲染竖辅助线 + 高亮圆点 + 数值气泡；离开容器即清除，不改变任何数据口径。
*/
const hoverIndex = ref<number | null>(null);
const hoverPoint = computed(() => (hoverIndex.value === null ? null : (linePoints.value[hoverIndex.value] ?? null)));
function onPlotMove(e: PointerEvent): void {
  if (props.type !== 'line' || !props.data.length || !container.value) return;
  const rect = container.value.getBoundingClientRect();
  // SVG 用 viewBox 等比缩放，需把 CSS 像素换算回 viewBox 单位再取最近点
  const x = ((e.clientX - rect.left) * lineW.value) / rect.width;
  const n = props.data.length;
  const ratio = n > 1 ? (x - PAD.left) / plotW.value : 0.5;
  hoverIndex.value = Math.min(n - 1, Math.max(0, Math.round(ratio * (n - 1))));
}
function clearHover(): void {
  hoverIndex.value = null;
}

// bars 宽度也基于容器，右侧留出数值列空间
const barW = computed(() => Math.max(120, boxW.value - 150));
</script>

<template>
  <div
    ref="container"
    class="pv-chart"
    :class="{ 'is-donut': type === 'donut' }"
    :style="{ height: `${height}px` }"
    @pointermove="onPlotMove"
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
        class="donut-seg"
      />
      <text x="70" y="66" text-anchor="middle" class="donut-total" :font-size="totalFontSize">
        <title>{{ total }}{{ unit ? ` ${unit}` : '' }}</title>
        {{ totalText }}
      </text>
      <text x="70" y="84" text-anchor="middle" class="donut-cap">总计{{ unit ? `（${unit}）` : '' }}</text>
    </svg>

    <svg v-else-if="type === 'bars'" :viewBox="`0 0 ${boxW} ${height}`" class="chart-svg">
      <g v-for="(d, i) in data" :key="i">
        <rect
          :x="80"
          :y="i * (height / data.length) + 6"
          :width="barW * (num(d.value) / max)"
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
          :x="80 + (barW - barW * (num(d.value) / max)) / 2"
          :y="i * (height / data.length) + 6"
          :width="barW * (num(d.value) / max)"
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

    <svg v-else :viewBox="`0 0 ${lineW} ${lineH}`" class="chart-svg line">
      <defs>
        <linearGradient id="pvLineFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" :stop-color="palette[0]" stop-opacity="0.15" />
          <stop offset="100%" :stop-color="palette[0]" stop-opacity="0" />
        </linearGradient>
      </defs>
      <!-- Y 轴刻度与横向网格：给曲线一个可估读的参照，不再是一根悬空的线 -->
      <g class="grid">
        <g v-for="t in yTicks" :key="t.value">
          <line :x1="PAD.left" :y1="t.y" :x2="lineW - PAD.right" :y2="t.y" class="grid-line" />
          <text :x="PAD.left - 8" :y="t.y + 3.5" text-anchor="end" class="axis-text">{{ t.value }}</text>
        </g>
      </g>
      <!-- 悬浮竖辅助线画在面积填充之前，避免压住曲线 -->
      <line
        v-if="hoverPoint"
        :x1="hoverPoint.x"
        :y1="PAD.top"
        :x2="hoverPoint.x"
        :y2="PAD.top + plotH"
        class="hover-guide"
      />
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
      <!-- 高亮点后画，盖在普通数据点之上 -->
      <circle
        v-if="hoverPoint"
        :cx="hoverPoint.x"
        :cy="hoverPoint.y"
        r="5"
        :fill="palette[0]"
        stroke="#fff"
        stroke-width="2"
        class="hover-dot"
      />
      <text
        v-for="(p, i) in linePoints"
        :key="'t' + i"
        :x="p.x"
        :y="lineH - 8"
        text-anchor="middle"
        class="line-x-label"
      >
        {{ p.label }}
      </text>
    </svg>

    <!-- 折线数值气泡：位置用 viewBox 比例百分比，缩放时跟随数据点 -->
    <div
      v-if="type === 'line' && hoverPoint"
      class="tip"
      :style="{ left: `${(hoverPoint.x / lineW) * 100}%`, top: `${(hoverPoint.y / lineH) * 100}%` }"
    >
      <span class="tip-label">{{ hoverPoint.label }}</span>
      <strong class="tip-value">{{ hoverPoint.value }}{{ unit }}</strong>
    </div>

    <div v-if="type === 'donut'" class="legend">
      <div
        v-for="(s, i) in segments"
        :key="i"
        class="legend-item"
        :title="`${s.label}：${s.value}${unit ? ` ${unit}` : ''}（${Math.round(s.frac * 100)}%）`"
      >
        <span class="dot" :style="{ background: s.color }" />
        <span class="lg-label">{{ s.label }}</span>
        <span class="lg-val">
          {{ compactNumber(s.value) }}
          <em>{{ Math.round(s.frac * 100) }}%</em>
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pv-chart {
  position: relative;
  display: flex;
  gap: 12px;
  align-items: center;
  width: 100%;
  min-width: 0;
}
/* donut 与图例居中，且图例限宽：宽面板下不再被 flex:1 拉到最右侧 */
.is-donut {
  justify-content: center;
  overflow: hidden;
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
  max-width: 150px;
  flex: 0 0 150px;
  overflow: hidden;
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
  font-weight: 600;
  fill: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.donut-cap {
  font-size: 11px;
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
  font-size: 11px;
  fill: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
/* 折线新增：网格线 / 轴刻度 / 悬浮辅助线与气泡 */
.grid-line {
  stroke: rgb(var(--base-text-color) / 0.08);
  stroke-width: 1;
  shape-rendering: crispEdges;
}
.axis-text {
  font-size: 11px;
  fill: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.hover-guide {
  stroke: rgb(var(--base-text-color) / 0.18);
  stroke-width: 1;
  stroke-dasharray: 3 3;
}
.tip {
  position: absolute;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  white-space: nowrap;
  pointer-events: none;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius-sm);
  box-shadow: 0 4px 14px rgb(var(--base-text-color) / 0.12);
  font-size: 12px;
  transform: translate(-50%, calc(-100% - 10px));
}
.tip-label {
  color: var(--pv-muted);
}
.tip-value {
  color: var(--pv-text);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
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
  min-width: 0;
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
  flex: 0 1 auto;
  min-width: 0;
  max-width: 58%;
  overflow: hidden;
  font-weight: 600;
  color: var(--pv-text);
  white-space: nowrap;
  text-overflow: ellipsis;
  font-variant-numeric: tabular-nums;
}
.lg-val em {
  font-style: normal;
  color: var(--pv-muted);
  font-weight: 500;
  margin-left: 6px;
  font-size: 11px;
}
/* 尊重系统「减少动态效果」设置：图表过渡直接取消，避免眩晕 */
@media (prefers-reduced-motion: reduce) {
  .donut-seg,
  .bar-rect,
  .funnel-seg {
    transition: none;
  }
}
</style>
