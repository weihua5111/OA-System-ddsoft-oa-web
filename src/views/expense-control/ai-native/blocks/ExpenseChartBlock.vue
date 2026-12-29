<script setup lang="ts">
// 20261229-chenweihua：受控块 chart 渲染器（趋势 / 条形 / 环形 / 组合），数据只来自块的 data。
import { computed } from 'vue';
import { formatWan } from '../semantic/metrics';
import type { ExpenseChartData, ExpenseChartSlice } from './types';

const props = defineProps<{ data: ExpenseChartData; interactive?: boolean }>();

const emit = defineEmits<{
  sliceClick: [label: string, index: number];
  barClick: [label: string, index: number];
}>();

defineOptions({ name: 'ExpenseChartBlock' });

const chartType = computed(() => props.data.chartType || 'bar');
const unit = computed(() => props.data.unit || 'money');
const slices = computed<ExpenseChartSlice[]>(() =>
  Array.isArray(props.data.items) ? props.data.items.filter(item => Number.isFinite(Number(item.value))) : []
);
const sliceTotal = computed(() => slices.value.reduce((sum, item) => sum + Math.max(0, Number(item.value) || 0), 0));

function fmt(value: number): string {
  return formatWan(value);
}

function pctOf(value: number): string {
  if (sliceTotal.value <= 0) return '0%';
  return `${((Math.max(0, value) / sliceTotal.value) * 100).toFixed(1)}%`;
}

const DONUT_R = 42;
const DONUT_C = 2 * Math.PI * DONUT_R;

interface DonutArc {
  label: string;
  value: number;
  index: number;
  cls: string;
  dash: string;
  offset: number;
  pct: string;
}

const donutArcs = computed<DonutArc[]>(() => {
  let acc = 0;
  return slices.value.map((item, index) => {
    const value = Math.max(0, Number(item.value) || 0);
    const frac = sliceTotal.value > 0 ? value / sliceTotal.value : 0;
    const arc: DonutArc = {
      label: item.label,
      value,
      index,
      cls: `slice-${index % 6}`,
      dash: `${frac * DONUT_C} ${DONUT_C - frac * DONUT_C}`,
      offset: -acc * DONUT_C,
      pct: pctOf(value)
    };
    acc += frac;
    return arc;
  });
});

const hbarItems = computed(() =>
  slices.value
    .map((item, index) => ({ label: item.label, value: Math.max(0, Number(item.value) || 0), index }))
    .sort((a, b) => b.value - a.value)
);
const hbarMax = computed(() => Math.max(1, ...hbarItems.value.map(item => item.value)));

interface BarRect {
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
  cls: string;
  seriesName: string;
}

interface LinePath {
  name: string;
  points: string;
  cls: string;
}

interface ComboLayout {
  width: number;
  height: number;
  slot: number;
  bars: BarRect[];
  lines: LinePath[];
  labels: Array<{ text: string; x: number }>;
  yMax: number;
}

const CHART_W = 600;
const CHART_H = 200;
const PAD_BOTTOM = 24;
const PAD_TOP = 12;

const categories = computed(() => (Array.isArray(props.data.categories) ? props.data.categories : []));
const seriesList = computed(() => (Array.isArray(props.data.series) ? props.data.series : []));

const comboLayout = computed<ComboLayout>(() => {
  const cats = categories.value;
  const bars = seriesList.value.filter(item => (item.kind || 'bar') === 'bar');
  const lines = seriesList.value.filter(item => item.kind === 'line');
  const allValues = seriesList.value.flatMap(item => (Array.isArray(item.data) ? item.data : []));
  const yMax = Math.max(1, ...allValues.map(v => Number(v) || 0));
  const slot = cats.length ? (CHART_W - 16) / cats.length : CHART_W;
  const plotH = CHART_H - PAD_TOP - PAD_BOTTOM;
  const barW = bars.length ? Math.min(12, (slot * 0.7) / bars.length) : 0;
  const barsOut: BarRect[] = [];
  cats.forEach((_, catIndex) => {
    bars.forEach((serie, serieIndex) => {
      const value = Number(serie.data?.[catIndex] ?? 0) || 0;
      const h = (value / yMax) * plotH;
      const groupW = bars.length * barW;
      const x = 8 + catIndex * slot + slot / 2 - groupW / 2 + serieIndex * barW;
      barsOut.push({
        key: `b-${catIndex}-${serieIndex}`,
        x,
        y: CHART_H - PAD_BOTTOM - h,
        w: Math.max(2, barW - 1),
        h: Math.max(0, h),
        cls: `bar-serie-${serieIndex % 6}`,
        seriesName: serie.name
      });
    });
  });
  const linesOut: LinePath[] = lines.map((serie, serieIndex) => {
    const points = cats
      .map((_, catIndex) => {
        const value = Number(serie.data?.[catIndex] ?? 0) || 0;
        const x = 8 + catIndex * slot + slot / 2;
        const y = CHART_H - PAD_BOTTOM - (value / yMax) * plotH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
    return { name: serie.name, points, cls: `line-serie-${serieIndex % 3}` };
  });
  const labels = cats.map((label, catIndex) => ({ text: label, x: 8 + catIndex * slot + slot / 2 }));
  return { width: CHART_W, height: CHART_H, slot, bars: barsOut, lines: linesOut, labels, yMax };
});

function onSliceClick(item: ExpenseChartSlice, index: number): void {
  if (props.interactive === false) return;
  emit('sliceClick', item.label, index);
}

function onBarClick(label: string, index: number): void {
  if (props.interactive === false) return;
  emit('barClick', label, index);
}

function onSvgClick(catIndex: number): void {
  const label = categories.value[catIndex];
  if (label) onBarClick(label, catIndex);
}
</script>

<template>
  <div class="ec-chart-block" :data-chart-type="chartType">
    <template v-if="chartType === 'donut'">
      <div v-if="sliceTotal <= 0" class="ec-chart-empty">暂无图表数据</div>
      <div v-else class="ec-donut-wrap">
        <svg viewBox="0 0 104 104" width="160" height="160" role="img" aria-label="占比环形图">
          <circle cx="52" cy="52" :r="DONUT_R" fill="none" class="donut-track" stroke-width="14" />
          <circle
            v-for="arc in donutArcs"
            :key="arc.label"
            cx="52"
            cy="52"
            :r="DONUT_R"
            fill="none"
            stroke-width="14"
            class="donut-arc"
            :class="[arc.cls]"
            :stroke-dasharray="arc.dash"
            :stroke-dashoffset="arc.offset"
            transform="rotate(-90 52 52)"
            role="button"
            tabindex="0"
            :aria-label="`${arc.label} ${fmt(arc.value)} 占比 ${arc.pct}`"
            @click="onSliceClick(slices[arc.index], arc.index)"
            @keydown.enter.prevent="onSliceClick(slices[arc.index], arc.index)"
          >
            <title>{{ arc.label }}：{{ fmt(arc.value) }}（{{ arc.pct }}）</title>
          </circle>
        </svg>
        <ul class="ec-donut-legend">
          <li v-for="arc in donutArcs" :key="`legend-${arc.label}`">
            <button type="button" class="ec-legend-btn" @click="onSliceClick(slices[arc.index], arc.index)">
              <span class="ec-legend-dot" :class="arc.cls" />
              <span class="ec-legend-label">{{ arc.label }}</span>
              <strong>{{ fmt(arc.value) }}</strong>
              <small>{{ arc.pct }}</small>
            </button>
          </li>
        </ul>
      </div>
    </template>

    <template v-else-if="chartType === 'hbar'">
      <div v-if="!hbarItems.length" class="ec-chart-empty">暂无图表数据</div>
      <ul v-else class="ec-hbar-list">
        <li v-for="item in hbarItems" :key="item.label">
          <button
            type="button"
            class="ec-hbar-row"
            :aria-label="`${item.label} ${fmt(item.value)}`"
            @click="onBarClick(item.label, item.index)"
          >
            <span class="ec-hbar-label">{{ item.label }}</span>
            <span class="ec-hbar-track">
              <span class="ec-hbar-fill" :style="{ width: `${Math.max(2, (item.value / hbarMax) * 100)}%` }" />
            </span>
            <strong class="ec-hbar-value">{{ fmt(item.value) }}</strong>
          </button>
        </li>
      </ul>
    </template>

    <template v-else>
      <div v-if="!categories.length || !seriesList.length" class="ec-chart-empty">暂无图表数据</div>
      <div v-else class="ec-combo-wrap">
        <div class="ec-combo-legend">
          <span v-for="(serie, idx) in seriesList" :key="serie.name" class="ec-combo-legend-item">
            <i :class="serie.kind === 'line' ? `line-serie-${idx % 3}` : `bar-serie-${idx % 6}`" />
            {{ serie.name }}
          </span>
          <span class="ec-combo-unit">单位：{{ unit === 'money' ? '元' : unit }}</span>
        </div>
        <svg :viewBox="`0 0 ${CHART_W} ${CHART_H}`" class="ec-combo-svg" role="img" aria-label="趋势组合图">
          <line x1="8" :y1="CHART_H - PAD_BOTTOM" :x2="CHART_W - 8" :y2="CHART_H - PAD_BOTTOM" class="chart-axis" />
          <rect
            v-for="bar in comboLayout.bars"
            :key="bar.key"
            :x="bar.x"
            :y="bar.y"
            :width="bar.w"
            :height="bar.h"
            class="combo-bar"
            :class="[bar.cls]"
          >
            <title>
              {{ bar.seriesName }}：{{
                fmt(bar.h > 0 ? (bar.h / (CHART_H - PAD_TOP - PAD_BOTTOM)) * comboLayout.yMax : 0)
              }}
            </title>
          </rect>
          <polyline
            v-for="line in comboLayout.lines"
            :key="line.name"
            :points="line.points"
            fill="none"
            stroke-width="2"
            class="combo-line"
            :class="[line.cls]"
          />
          <g v-for="(label, idx) in comboLayout.labels" :key="label.text">
            <rect
              v-if="interactive !== false"
              :x="label.x - comboLayout.slot / 2"
              y="0"
              :width="comboLayout.slot"
              :height="CHART_H"
              class="combo-hit"
              @click="onSvgClick(idx)"
            />
            <text :x="label.x" :y="CHART_H - 6" text-anchor="middle" class="chart-label">{{ label.text }}</text>
          </g>
        </svg>
        <p v-if="data.clickHint" class="ec-chart-hint">{{ data.clickHint }}</p>
      </div>
    </template>
  </div>
</template>

<style src="./expense-blocks.css"></style>
