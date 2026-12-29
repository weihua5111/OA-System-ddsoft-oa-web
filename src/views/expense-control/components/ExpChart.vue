<script setup lang="ts">
// 20261229-chenweihua：费控通用 SVG 图表（柱线组合 / 横向条形 / 环形），ResizeObserver 自适应宽度。
// 约束：颜色一律取 --ec-chart-* / --ec-* 主题变量（不写死色值）；最小字号 11px；SVG 元素带 title 悬浮读数。
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { formatAmount, formatCount, formatPercent, formatWan } from '../ai-native/semantic';
import type { ExpBarItem, ExpBarTone, ExpComboSeries, ExpDonutSlice } from './chart-types';

const props = withDefaults(
  defineProps<{
    type: 'combo' | 'hbar' | 'donut';
    labels?: string[];
    series?: ExpComboSeries[];
    items?: ExpBarItem[];
    slices?: ExpDonutSlice[];
    height?: number;
    unit?: string;
    emptyText?: string;
  }>(),
  {
    labels: () => [],
    series: () => [],
    items: () => [],
    slices: () => [],
    height: 260,
    unit: '',
    emptyText: '暂无数据'
  }
);

// 20261229-chenweihua：图表下钻回调（看板点击月份/部门/扇区穿透明细），图表本身不依赖路由。
const emit = defineEmits<{
  sliceClick: [label: string, index: number];
  barClick: [label: string, index: number];
}>();

defineOptions({ name: 'ExpChart' });

const CHART_VARS = [
  'var(--ec-chart-1)',
  'var(--ec-chart-2)',
  'var(--ec-chart-3)',
  'var(--ec-chart-4)',
  'var(--ec-chart-5)',
  'var(--ec-chart-6)'
];

const container = ref<HTMLElement | null>(null);
const boxW = ref(520);
let ro: ResizeObserver | null = null;

onMounted(() => {
  if (!container.value) return;
  boxW.value = container.value.clientWidth || 520;
  ro = new ResizeObserver(entries => {
    for (const entry of entries) boxW.value = entry.contentRect.width || 520;
  });
  ro.observe(container.value);
});
onBeforeUnmount(() => ro?.disconnect());

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function colorAt(index: number): string {
  return CHART_VARS[index % CHART_VARS.length];
}

function toneColor(tone?: ExpBarTone): string {
  if (tone === 'primary') return 'var(--ec-primary)';
  if (tone === 'success') return 'var(--ec-success)';
  if (tone === 'warning') return 'var(--ec-warning)';
  if (tone === 'danger') return 'var(--ec-error)';
  if (tone === 'info') return 'var(--ec-info)';
  return 'var(--ec-chart-1)';
}

function formatAxis(value: number): string {
  const v = num(value);
  if (Math.abs(v) >= 100000000) return `${(v / 100000000).toFixed(1)}亿`;
  if (Math.abs(v) >= 10000) return `${(v / 10000).toFixed(1)}万`;
  return Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1);
}

function metricText(value: number): string {
  if (props.unit === '%') return formatPercent(value);
  if (props.unit === 'count') return formatCount(value);
  return `¥${formatAmount(value)}`;
}

// ---------- combo ----------
const comboLabels = computed(() => (Array.isArray(props.labels) ? props.labels : []));
const comboSeries = computed(() => (Array.isArray(props.series) ? props.series : []));
const comboHasData = computed(
  () => comboLabels.value.length > 0 && comboSeries.value.some(item => item.values.some(value => num(value) !== 0))
);
const comboWidth = computed(() => Math.max(300, Math.round(boxW.value)));
const comboPad = { left: 54, right: 14, top: 16, bottom: 26 };
const comboInnerW = computed(() => Math.max(80, comboWidth.value - comboPad.left - comboPad.right));
const comboInnerH = computed(() => Math.max(60, props.height - comboPad.top - comboPad.bottom));
const comboMax = computed(() => {
  let max = 0;
  for (const item of comboSeries.value) {
    for (const value of item.values) max = Math.max(max, num(value));
  }
  return max > 0 ? max * 1.1 : 1;
});
const comboGroupW = computed(() => comboInnerW.value / Math.max(1, comboLabels.value.length));
function comboY(value: number): number {
  return comboPad.top + comboInnerH.value - (Math.max(0, num(value)) / comboMax.value) * comboInnerH.value;
}
function comboX(index: number): number {
  return comboPad.left + comboGroupW.value * (index + 0.5);
}
const comboGrid = computed(() =>
  [0, 0.25, 0.5, 0.75, 1].map(ratio => ({
    y: comboPad.top + comboInnerH.value - ratio * comboInnerH.value,
    label: formatAxis(comboMax.value * ratio)
  }))
);
const comboBars = computed(() => {
  const barSeries = comboSeries.value.filter(item => item.type === 'bar');
  if (!barSeries.length) return [];
  const slot = comboGroupW.value * 0.62;
  const barW = Math.max(2, slot / barSeries.length - 1.5);
  const list: Array<{
    key: string;
    x: number;
    y: number;
    w: number;
    h: number;
    color: string;
    title: string;
    label: string;
    labelIndex: number;
  }> = [];
  comboLabels.value.forEach((label, labelIndex) => {
    const groupLeft = comboX(labelIndex) - slot / 2;
    barSeries.forEach((item, seriesIndex) => {
      const value = num(item.values[labelIndex]);
      const y = comboY(value);
      const h = Math.max(0, comboPad.top + comboInnerH.value - y);
      list.push({
        key: `bar-${seriesIndex}-${labelIndex}`,
        x: groupLeft + seriesIndex * (barW + 1.5),
        y,
        w: barW,
        h,
        color: item.color || colorAt(seriesIndex),
        title: `${label} · ${item.name}：${metricText(value)}`,
        label,
        labelIndex
      });
    });
  });
  return list;
});
const comboLines = computed(() => {
  const lineSeries = comboSeries.value.filter(item => item.type === 'line');
  return lineSeries.map((item, idx) => {
    const color = item.color || colorAt(comboSeries.value.indexOf(item) || idx);
    const points = comboLabels.value.map((label, labelIndex) => ({
      cx: comboX(labelIndex),
      cy: comboY(num(item.values[labelIndex])),
      title: `${label} · ${item.name}：${metricText(num(item.values[labelIndex]))}`,
      key: `dot-${idx}-${labelIndex}`
    }));
    return {
      key: `line-${idx}`,
      color,
      points,
      polyline: points.map(p => `${p.cx.toFixed(1)},${p.cy.toFixed(1)}`).join(' ')
    };
  });
});
const comboXLabels = computed(() => {
  const step = comboLabels.value.length > 12 ? Math.ceil(comboLabels.value.length / 12) : 1;
  return comboLabels.value
    .map((label, index) => ({ label, x: comboX(index), show: index % step === 0 }))
    .filter(item => item.show);
});
const comboLegend = computed(() =>
  comboSeries.value.map((item, index) => ({
    name: item.name,
    color: item.color || colorAt(index),
    type: item.type === 'line' ? '折线' : '柱形'
  }))
);

// ---------- hbar ----------
const barItems = computed(() => (Array.isArray(props.items) ? props.items : []));
function hbarDisplayOf(value: number): string {
  if (props.unit === '%') return formatPercent(value);
  if (props.unit === 'count') return formatCount(value);
  return formatWan(value);
}
const hbarHasData = computed(() => barItems.value.some(item => num(item.value) > 0));
const hbarWidth = computed(() => Math.max(260, Math.round(boxW.value)));
const hbarRowH = 30;
const hbarHeight = computed(() => Math.max(64, barItems.value.length * hbarRowH + 10));
const hbarLabelW = computed(() => Math.min(150, Math.max(72, Math.round(hbarWidth.value * 0.3))));
const hbarValueW = 92;
const hbarTrackW = computed(() => Math.max(40, hbarWidth.value - hbarLabelW.value - hbarValueW - 14));
const hbarMax = computed(() => Math.max(1, ...barItems.value.map(item => num(item.value))));
const hbarRows = computed(() => {
  const maxChars = Math.max(4, Math.floor(hbarLabelW.value / 12));
  return barItems.value.map((item, index) => {
    const value = num(item.value);
    const label = item.label.length > maxChars ? `${item.label.slice(0, maxChars)}…` : item.label;
    const y = 6 + index * hbarRowH;
    const barW = Math.max(2, (hbarTrackW.value * Math.max(0, value)) / hbarMax.value);
    return {
      key: `hbar-${index}`,
      label,
      fullLabel: item.label,
      index,
      y,
      barW,
      value,
      display: item.display || hbarDisplayOf(value),
      tone: toneColor(item.tone),
      title: `${item.label}：${item.display || metricText(value)}${item.sub ? ` · ${item.sub}` : ''}`,
      sub: item.sub || ''
    };
  });
});

// ---------- donut ----------
const donutSlices = computed(() =>
  Array.isArray(props.slices) ? props.slices.filter(item => num(item.value) > 0) : []
);
const donutTotal = computed(() => donutSlices.value.reduce((sum, item) => sum + num(item.value), 0));
const donutHasData = computed(() => donutTotal.value > 0);
const donutSize = computed(() => Math.min(180, Math.max(132, Math.round(boxW.value * 0.44))));
const DONUT_R = 54;
const DONUT_C = 2 * Math.PI * DONUT_R;
const DONUT_GAP = 2;
const donutSegments = computed(() => {
  let acc = 0;
  return donutSlices.value.map((item, index) => {
    const value = num(item.value);
    const frac = donutTotal.value > 0 ? value / donutTotal.value : 0;
    const length = frac * DONUT_C;
    const dash = length > DONUT_GAP * 2 ? length - DONUT_GAP : length;
    const offset = -acc * DONUT_C;
    acc += frac;
    return {
      key: `seg-${index}`,
      label: item.label,
      index,
      color: item.color || colorAt(index),
      dash,
      offset,
      title: `${item.label}：${metricText(value)}（${formatPercent(frac * 100)}）`
    };
  });
});
const donutCenterText = computed(() => {
  if (props.unit === '%') return formatPercent(donutTotal.value);
  if (props.unit === 'count') return formatCount(donutTotal.value);
  return formatWan(donutTotal.value);
});
const donutCenterSize = computed(() => (donutCenterText.value.length <= 6 ? 20 : 14));
const donutLegend = computed(() =>
  donutSlices.value.map((item, index) => {
    const value = num(item.value);
    return {
      key: `legend-${index}`,
      label: item.label,
      index,
      color: item.color || colorAt(index),
      valueText: `${formatPercent(donutTotal.value > 0 ? (value / donutTotal.value) * 100 : 0)} · ${formatWan(value)}`
    };
  })
);
</script>

<template>
  <div ref="container" class="ec-chart" :class="`ec-chart--${type}`">
    <!-- 柱线组合 -->
    <template v-if="type === 'combo'">
      <div v-if="comboLegend.length" class="ec-chart-legend">
        <span v-for="item in comboLegend" :key="item.name" class="ec-legend-item">
          <i class="ec-legend-dot" :style="{ background: item.color }" />
          {{ item.name }}
          <small>{{ item.type }}</small>
        </span>
      </div>
      <div v-if="!comboHasData" class="ec-chart-empty">{{ emptyText }}</div>
      <svg
        v-else
        class="ec-chart-svg"
        :width="comboWidth"
        :height="height"
        :viewBox="`0 0 ${comboWidth} ${height}`"
        role="img"
        :aria-label="`柱线组合图，共 ${comboLabels.length} 个分类`"
      >
        <g v-for="line in comboGrid" :key="`grid-${line.y}`">
          <line
            :x1="comboPad.left"
            :x2="comboWidth - comboPad.right"
            :y1="line.y"
            :y2="line.y"
            stroke="var(--ec-border-soft)"
            stroke-width="1"
          />
          <text :x="comboPad.left - 6" :y="line.y + 4" text-anchor="end" class="ec-axis-text">{{ line.label }}</text>
        </g>
        <rect
          v-for="bar in comboBars"
          :key="bar.key"
          class="ec-clickable"
          :x="bar.x"
          :y="bar.y"
          :width="bar.w"
          :height="bar.h"
          :fill="bar.color"
          rx="2"
          @click="emit('barClick', bar.label, bar.labelIndex)"
        >
          <title>{{ bar.title }}</title>
        </rect>
        <g v-for="line in comboLines" :key="line.key">
          <polyline :points="line.polyline" fill="none" :stroke="line.color" stroke-width="2" stroke-linejoin="round" />
          <circle v-for="dot in line.points" :key="dot.key" :cx="dot.cx" :cy="dot.cy" r="3.2" :fill="line.color">
            <title>{{ dot.title }}</title>
          </circle>
        </g>
        <text
          v-for="item in comboXLabels"
          :key="`x-${item.label}-${item.x}`"
          :x="item.x"
          :y="height - 8"
          text-anchor="middle"
          class="ec-axis-text"
        >
          {{ item.label }}
        </text>
      </svg>
    </template>

    <!-- 横向条形 -->
    <template v-else-if="type === 'hbar'">
      <div v-if="!hbarHasData" class="ec-chart-empty">{{ emptyText }}</div>
      <svg
        v-else
        class="ec-chart-svg"
        :width="hbarWidth"
        :height="hbarHeight"
        :viewBox="`0 0 ${hbarWidth} ${hbarHeight}`"
        role="img"
        :aria-label="`横向条形图，共 ${barItems.length} 项`"
      >
        <g
          v-for="row in hbarRows"
          :key="row.key"
          class="ec-clickable"
          @click="emit('barClick', row.fullLabel, row.index)"
        >
          <title>{{ row.title }}</title>
          <text :x="0" :y="row.y + 13" class="ec-axis-text ec-hbar-label">{{ row.label }}</text>
          <rect :x="hbarLabelW" :y="row.y + 3" :width="hbarTrackW" height="10" rx="5" fill="var(--ec-fill)" />
          <rect :x="hbarLabelW" :y="row.y + 3" :width="row.barW" height="10" rx="5" :fill="row.tone" />
          <text :x="hbarWidth - 2" :y="row.y + 13" text-anchor="end" class="ec-axis-text ec-hbar-value">
            {{ row.display }}
          </text>
        </g>
      </svg>
    </template>

    <!-- 环形 -->
    <template v-else>
      <div v-if="!donutHasData" class="ec-chart-empty">{{ emptyText }}</div>
      <div v-else class="ec-donut-wrap">
        <svg
          class="ec-donut-svg"
          :width="donutSize"
          :height="donutSize"
          viewBox="0 0 160 160"
          role="img"
          :aria-label="`环形图，共 ${donutSlices.length} 个扇区`"
        >
          <circle cx="80" cy="80" :r="DONUT_R" fill="none" stroke="var(--ec-fill)" stroke-width="18" />
          <circle
            v-for="seg in donutSegments"
            :key="seg.key"
            class="ec-clickable"
            cx="80"
            cy="80"
            :r="DONUT_R"
            fill="none"
            :stroke="seg.color"
            stroke-width="18"
            :stroke-dasharray="`${seg.dash} ${DONUT_C - seg.dash}`"
            :stroke-dashoffset="seg.offset"
            transform="rotate(-90 80 80)"
            @click="emit('sliceClick', seg.label, seg.index)"
          >
            <title>{{ seg.title }}</title>
          </circle>
          <text x="80" y="78" text-anchor="middle" class="ec-donut-total" :style="{ fontSize: `${donutCenterSize}px` }">
            {{ donutCenterText }}
          </text>
          <text x="80" y="96" text-anchor="middle" class="ec-donut-sub">合计</text>
        </svg>
        <ul class="ec-donut-legend">
          <li
            v-for="item in donutLegend"
            :key="item.key"
            class="ec-clickable"
            @click="emit('sliceClick', item.label, item.index)"
          >
            <i class="ec-legend-dot" :style="{ background: item.color }" />
            <span class="ec-donut-label">{{ item.label }}</span>
            <span class="ec-donut-value">{{ item.valueText }}</span>
          </li>
        </ul>
      </div>
    </template>
  </div>
</template>

<style scoped src="./exp-chart.css"></style>
