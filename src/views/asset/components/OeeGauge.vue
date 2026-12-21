<script setup lang="ts">
/* eslint-disable prettier/prettier */
// TPM 综合效率视图：仪表盘 + 三因子对标 + 按日趋势 + 设备对比，只做展示不参与计算。
// 依赖：AsChart、chart-theme、f1-types。被依赖：制造效能页 OEE 页签。
// 约束：效率值由引擎落库，前端只做聚合；基准线是行业参考值，不冒充实际记录。
import { computed } from 'vue';
import type { EChartsOption } from 'echarts';
import type { OeeRecord } from '../demo/f1-types';
import AsChart from './AsChart.vue';
import { CHART_GRID, baseTooltip, categoryAxis, seriesColors, useChartColors, valueAxis } from './chart-theme';

const props = withDefaults(defineProps<{ records: OeeRecord[]; height?: number }>(), { height: 240 });
const colors = useChartColors();
type OeeKey = 'availability' | 'performance' | 'quality' | 'oee';
type TrendRow = { date: string; availability: number; performance: number; quality: number; oee: number; n: number };

function avg(key: OeeKey): number {
  const rows = props.records;
  return rows.length ? rows.reduce((s, r) => s + r[key], 0) / rows.length : 0;
}
function pct(value: number): number {
  return Math.min(100, Math.max(0, value * 100));
}

// 第二根细指针专门画 85% 基准，避免用 markLine 在仪表盘坐标系里算角度。
const gaugeOption = computed<EChartsOption>(() => {
  const c = colors.value;
  const base = { startAngle: 210, endAngle: -30, min: 0, max: 100, radius: '82%', center: ['50%', '60%'] };
  return {
    series: [
      {
        ...base, type: 'gauge',
        axisLine: { lineStyle: { width: 14, color: [[0.6, c.warning], [0.85, c.info], [1, c.success]] } },
        pointer: { width: 4, length: '62%', itemStyle: { color: c.text1 } },
        anchor: { show: true, size: 8, itemStyle: { color: c.text1 } },
        axisTick: { distance: -14, length: 4, lineStyle: { color: c.line, width: 1 } },
        splitLine: { distance: -14, length: 10, lineStyle: { color: c.line, width: 1 } },
        axisLabel: { distance: -4, color: c.text3, fontSize: 10 },
        title: { offsetCenter: [0, '32%'], color: c.text3, fontSize: 11 },
        detail: { offsetCenter: [0, '8%'], color: c.text1, fontSize: 26, fontWeight: 600, formatter: (v: number) => `${v.toFixed(1)}%` },
        data: [{ value: pct(avg('oee')), name: '综合 OEE' }]
      },
      {
        ...base, type: 'gauge', silent: true,
        axisLine: { show: false }, axisTick: { show: false }, splitLine: { show: false }, axisLabel: { show: false },
        pointer: { width: 2, length: '96%', itemStyle: { color: c.text2 } },
        anchor: { show: false }, title: { show: false }, detail: { show: false }, data: [{ value: 85 }]
      }
    ],
    graphic: [{ type: 'text', left: 'center', top: 0, style: { text: '世界级基准 85%', fill: c.text3, fontSize: 11, textAlign: 'center' } }]
  };
});

// 三因子参考值来自 TPM 常用对标口径，只用于提示差距，不参与 OEE 乘积计算。
const factors = computed(() => [
  { label: '时间利用率', value: avg('availability'), base: 0.9 },
  { label: '性能效率', value: avg('performance'), base: 0.95 },
  { label: '质量合格率', value: avg('quality'), base: 0.99 }
]);

const trend = computed<TrendRow[]>(() => {
  const map = new Map<string, TrendRow>();
  props.records.forEach(r => {
    const cur = map.get(r.statDate) ?? { date: r.statDate, availability: 0, performance: 0, quality: 0, oee: 0, n: 0 };
    cur.availability += r.availability; cur.performance += r.performance; cur.quality += r.quality; cur.oee += r.oee; cur.n += 1;
    map.set(r.statDate, cur);
  });
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date)).map(r => ({
    date: r.date, availability: r.availability / r.n, performance: r.performance / r.n, quality: r.quality / r.n, oee: r.oee / r.n, n: r.n
  }));
});

// 设备对比取最新一天的记录，避免同一设备多条记录被重复计入排名。
const latest = computed(() => {
  const map = new Map<string, OeeRecord>();
  props.records.forEach(r => {
    const cur = map.get(r.assetName);
    if (!cur || r.statDate > cur.statDate) map.set(r.assetName, r);
  });
  return [...map.values()].sort((a, b) => b.oee - a.oee);
});

function line(o: { name: string; data: number[]; color: string; width?: number }) {
  return { name: o.name, type: 'line' as const, smooth: false, symbol: 'circle' as const, symbolSize: 5, lineStyle: { width: o.width ?? 2, color: o.color }, itemStyle: { color: o.color }, data: o.data };
}

const trendOption = computed<EChartsOption>(() => {
  const c = colors.value;
  return {
    grid: { ...CHART_GRID, bottom: 30 }, legend: { bottom: 0, itemWidth: 8, itemHeight: 8, textStyle: { color: c.text2, fontSize: 11 } },
    tooltip: { trigger: 'axis', ...baseTooltip(c), valueFormatter: (v: unknown) => `${String(v)}%` },
    xAxis: categoryAxis(c, trend.value.map(r => r.date)), yAxis: { ...valueAxis(c, '%'), min: 0, max: 100 },
    series: [
      line({ name: 'OEE', data: trend.value.map(r => Number((r.oee * 100).toFixed(1))), color: c.primary, width: 3 }),
      line({ name: '时间利用率', data: trend.value.map(r => Number((r.availability * 100).toFixed(1))), color: seriesColors[0] }),
      line({ name: '性能效率', data: trend.value.map(r => Number((r.performance * 100).toFixed(1))), color: seriesColors[1] }),
      line({ name: '质量合格率', data: trend.value.map(r => Number((r.quality * 100).toFixed(1))), color: seriesColors[2] })
    ]
  };
});

const compareOption = computed<EChartsOption>(() => {
  const c = colors.value;
  return {
    grid: { ...CHART_GRID, right: 36 }, tooltip: { trigger: 'axis', ...baseTooltip(c), valueFormatter: (v: unknown) => `${String(v)}%` },
    xAxis: { ...valueAxis(c, '%'), max: 100 }, yAxis: { ...categoryAxis(c, latest.value.map(r => r.assetName)), inverse: true },
    series: [{
      type: 'bar', barWidth: 14, itemStyle: { color: seriesColors[0], borderRadius: [0, 4, 4, 0] },
      label: { show: true, position: 'right', color: c.text2, fontSize: 11, formatter: (p: unknown) => `${String((p as { value: number }).value)}%` },
      markLine: { symbol: 'none', label: { formatter: '基准 85%', color: c.text3, fontSize: 11 }, lineStyle: { color: c.warning, type: 'dashed' }, data: [{ xAxis: 85 }] },
      data: latest.value.map(r => Number((r.oee * 100).toFixed(1)))
    }]
  };
});
</script>

<template>
  <!-- eslint-disable prettier/prettier -->
  <div class="oee-view">
    <div class="top">
      <AsChart :option="gaugeOption" :height="height" />
      <div class="factor-list">
        <div v-for="f in factors" :key="f.label" class="factor">
          <div class="factor-head"><span class="factor-name">{{ f.label }}</span><span class="factor-value">{{ pct(f.value).toFixed(1) }}% <small>/ 参考 {{ pct(f.base).toFixed(0) }}%</small></span></div>
          <div class="factor-track">
            <div class="factor-fill" :class="{ 'is-below': f.value < f.base }" :style="{ width: `${pct(f.value)}%` }" />
            <span class="factor-base" :style="{ left: `${pct(f.base)}%` }" />
          </div>
        </div>
        <p class="factor-note">参考线仅表示常见对标水平；OEE = 时间利用率 × 性能效率 × 质量合格率。</p>
      </div>
    </div>
    <div class="charts">
      <div class="chart-box"><h4>OEE 按日趋势</h4><AsChart :option="trendOption" :height="230" /><p>按统计日期聚合，四条效率线同轴对比。</p></div>
      <div class="chart-box"><h4>设备 OEE 对比</h4><AsChart :option="compareOption" :height="230" /><p>每台设备取最新一天记录，虚线为世界级基准。</p></div>
    </div>
  </div>
</template>

<style scoped>
/* eslint-disable prettier/prettier */
.top { display: grid; grid-template-columns: minmax(260px, 1fr) minmax(240px, 1fr); gap: 16px; align-items: center; }
.charts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin-top: 12px; }
.chart-box { min-width: 0; padding: 8px 12px; border: 1px solid var(--line-color); border-radius: 6px; }
.chart-box h4 { margin: 0 0 4px; font-size: 13px; font-weight: 600; color: var(--text-2); }
.chart-box p { margin: 0; font-size: 11px; color: var(--text-3); }
.factor-list { display: flex; flex-direction: column; gap: 18px; min-width: 0; }
.factor-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
.factor-name { font-size: 13px; color: var(--text-2); }
.factor-value { font-size: 15px; font-weight: 600; color: var(--text-1); font-variant-numeric: tabular-nums; }
.factor-value small { font-size: 11px; font-weight: 400; color: var(--text-3); }
.factor-track { position: relative; height: 10px; background: var(--hover-bg-color); border-radius: 5px; }
.factor-fill { height: 100%; background: rgb(var(--primary-color)); border-radius: 5px; }
.factor-fill.is-below { background: rgb(var(--warning-color)); }
.factor-base { position: absolute; top: -3px; width: 2px; height: 16px; background: var(--text-2); transform: translateX(-1px); }
.factor-note { margin: 0; font-size: 11px; line-height: 1.5; color: var(--text-3); }
@media (max-width: 1100px) { .top, .charts { grid-template-columns: minmax(0, 1fr); } }
</style>
