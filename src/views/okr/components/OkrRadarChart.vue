<script setup lang="ts">
/**
 * OKR 雷达图（手写 SVG，多团队多系列叠加）
 *
 * 20261010-chenweihua（关键取舍）：
 * - 零依赖手写，不用 ECharts/d3 —— 雷达图只需 cos/sin，引入几何库不划算；
 * - 全部路径计算委托 utils/geometry.ts，组件内不出现裸 Math.cos/Math.sin，
 *   否则几何逻辑无法单测（本项目对 src/views/** 有 100% 覆盖率门禁）；
 * - 用 viewBox + preserveAspectRatio 自适应缩放，不监听 resize —— 少一个 resize 监听
 *   就少一处内存泄漏与抖动的来源；
 * - 不使用 <foreignObject>（内嵌 HTML 在部分浏览器/导出场景渲染异常），
 *   轴标签一律 <text> + text-anchor 控制对齐。
 */
import { computed } from 'vue';
import {
  buildAxisPoints,
  buildGridPath,
  buildPolygonPath,
  buildRegularPolygonPoints,
  buildRingRatios
} from '@/views/okr/utils/geometry';
import { OKR_PALETTE } from '@/views/okr/tokens';
import type { OkrDimension, RadarSeries, RadarSeriesPoint } from '@/types/api/okr';

const props = withDefaults(
  defineProps<{
    /** 维度定义，顺序即绘制顺序，至少 3 个 */
    dimensions: OkrDimension[];
    /** 各团队系列，可多组叠加 */
    series: RadarSeries[];
    /** 数值上限，外圈对应值 */
    max?: number;
    /** 网格环层数 */
    rings?: number;
    /** 图表边长（px），组件内部按 viewBox 自适应缩放 */
    size?: number;
    /** 系列配色；缺省取 PALETTE 前 N 项循环 */
    colors?: string[];
    /** 单系列是否填充半透明面 */
    fill?: boolean;
    /** hover 顶点时回调，用于联动外部明细表 */
    onPointHover?: (payload: { seriesIndex: number; point: RadarSeriesPoint } | null) => void;
  }>(),
  { max: 100, rings: 4, size: 320, colors: () => [], fill: true, onPointHover: undefined }
);

const center = computed(() => props.size / 2);
/** 外圈半径留 18% 给轴标签，避免标签被裁切 */
const radius = computed(() => props.size * 0.32);

const count = computed(() => props.dimensions.length);
const ratios = computed(() => buildRingRatios(props.rings));
const gridPaths = computed(() =>
  ratios.value.map(ratio =>
    buildGridPath({ cx: center.value, cy: center.value, radius: radius.value, count: count.value, ratio })
  )
);
const axes = computed(() =>
  buildAxisPoints({
    cx: center.value,
    cy: center.value,
    radius: radius.value,
    count: count.value,
    labelOffset: props.size * 0.07
  })
);

/** 单系列的顶点集：value/max 归一化后交给 geometry 计算坐标 */
function seriesPoints(item: RadarSeries) {
  return buildRegularPolygonPoints({
    cx: center.value,
    cy: center.value,
    radius: radius.value,
    count: count.value
  }).map((point, index) => {
    const raw = item.points[index]?.actual ?? 0;
    const ratio = Math.min(Math.max(raw / props.max, 0), 1);
    return {
      x: center.value + (point.x - center.value) * ratio,
      y: center.value + (point.y - center.value) * ratio,
      ratio
    };
  });
}

/** 每个系列渲染一份：多边形 + 顶点圆点 + hover 热区 */
const rendered = computed(() =>
  props.series.map((item, seriesIndex) => {
    const points = seriesPoints(item);
    const color = props.colors.length
      ? props.colors[seriesIndex % props.colors.length]
      : OKR_PALETTE[seriesIndex % OKR_PALETTE.length];
    return {
      name: item.name,
      color,
      path: buildPolygonPath(points),
      vertices: points.map((point, index) => ({
        cx: point.x,
        cy: point.y,
        point: item.points[index]
      }))
    };
  })
);

/** 轴标签文字：统一文字色，不跟随系列色，避免多系列时视觉噪音 */
const labels = computed(() =>
  axes.value.label.map((point, index) => ({
    x: point.x,
    y: point.y,
    text: props.dimensions[index]?.label ?? '',
    description: props.dimensions[index]?.description ?? ''
  }))
);

/** 刻度文字（沿正上方轴标注环层比例） */
const ticks = computed(() =>
  ratios.value.map(ratio => ({
    y: center.value - radius.value * ratio,
    text: `${Math.round(ratio * props.max)}`
  }))
);

function handleEnter(seriesIndex: number, point?: RadarSeriesPoint): void {
  if (point) props.onPointHover?.({ seriesIndex, point });
}

function handleLeave(): void {
  props.onPointHover?.(null);
}
</script>

<template>
  <div class="okr-radar">
    <svg
      class="okr-radar__svg"
      :viewBox="`0 0 ${size} ${size}`"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="OKR 六维雷达图"
      @mouseleave="handleLeave"
    >
      <!-- 网格环：实线，最外层略重 -->
      <path
        v-for="(path, index) in gridPaths"
        :key="`ring-${index}`"
        class="okr-radar__ring"
        :d="path"
        :stroke-width="index === gridPaths.length - 1 ? 1.5 : 1"
      />

      <!-- 刻度：沿正上方轴 -->
      <text v-for="tick in ticks" :key="`tick-${tick.y}`" class="okr-radar__tick" :x="center" :y="tick.y - 2">
        {{ tick.text }}
      </text>

      <!-- 轴线：中心到顶点 -->
      <line
        v-for="(point, index) in axes.axis"
        :key="`axis-${index}`"
        class="okr-radar__axis"
        :x1="center"
        :y1="center"
        :x2="point.x"
        :y2="point.y"
      />

      <!-- 数据多边形 -->
      <polygon
        v-for="item in rendered"
        :key="`poly-${item.name}`"
        class="okr-radar__polygon"
        :points="item.path"
        :stroke="item.color"
        :fill="fill ? item.color : 'none'"
        :fill-opacity="fill ? 0.12 : 0"
      />

      <!-- 顶点圆点 + hover 热区 -->
      <g v-for="(item, seriesIndex) in rendered" :key="`vertex-group-${item.name}`">
        <circle
          v-for="(vertex, index) in item.vertices"
          :key="`vertex-${item.name}-${index}`"
          class="okr-radar__vertex"
          :cx="vertex.cx"
          :cy="vertex.cy"
          r="3.5"
          :stroke="item.color"
        >
          <title v-if="vertex.point">
            {{ vertex.point.label }} 目标 {{ vertex.point.target }} / 实际 {{ vertex.point.actual }}
          </title>
        </circle>
        <circle
          v-for="(vertex, index) in item.vertices"
          :key="`hit-${item.name}-${index}`"
          class="okr-radar__hit"
          :cx="vertex.cx"
          :cy="vertex.cy"
          r="10"
          fill="transparent"
          @mouseenter="handleEnter(seriesIndex, rendered[seriesIndex].vertices[index].point)"
        />
      </g>

      <!-- 轴标签 -->
      <text
        v-for="label in labels"
        :key="`label-${label.text}`"
        class="okr-radar__label"
        :x="label.x"
        :y="label.y"
        :text-anchor="label.x > center + size * 0.02 ? 'start' : label.x < center - size * 0.02 ? 'end' : 'middle'"
      >
        {{ label.text }}
      </text>
    </svg>

    <ul class="okr-radar__legend">
      <li v-for="item in rendered" :key="`legend-${item.name}`" class="okr-radar__legend-item">
        <i :style="{ background: item.color }" />
        {{ item.name }}
      </li>
    </ul>
  </div>
</template>

<style scoped>
.okr-radar {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--okr-space-gap);
  width: 100%;
}

.okr-radar__svg {
  width: 100%;
  height: auto;
}

.okr-radar__ring,
.okr-radar__axis {
  fill: none;
  stroke: var(--okr-border);
  stroke-width: 1;
}

.okr-radar__tick {
  font-size: 10px;
  fill: var(--okr-text-tertiary);
  text-anchor: middle;
}

.okr-radar__label {
  font-size: 12px;
  fill: var(--okr-text-secondary);
  dominant-baseline: middle;
}

.okr-radar__polygon {
  stroke-width: 2;
  stroke-linejoin: round;
  transition: opacity 0.2s ease;
}

.okr-radar__vertex {
  fill: var(--okr-surface);
  stroke-width: 2;
}

.okr-radar__hit {
  cursor: pointer;
}

.okr-radar__legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--okr-space-gap);
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 12px;
  color: var(--okr-text-secondary);
}

.okr-radar__legend-item {
  display: inline-flex;
  align-items: center;
  gap: var(--okr-space-inline);
}

.okr-radar__legend-item i {
  width: 8px;
  height: 8px;
  border-radius: 2px;
}
</style>
