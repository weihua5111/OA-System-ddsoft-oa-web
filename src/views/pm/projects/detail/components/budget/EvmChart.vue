<script setup lang="ts">
// 20261127-chenweihua：挣值三线——有每日快照历史（/pm/budget/evm-trend）画 PV/EV/AC 折线，
// 无历史时回落当前值三柱对比，不造假数据。
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { pmBudgetApi } from '@/service/api/pm';
import { useThemeStore } from '@/store/modules/theme';
import * as echarts from '@/utils/echarts';
import { fmtAmount } from './budgetShared';

const props = defineProps<{ pv?: number | null; ev?: number | null; ac?: number | null; projectId?: string }>();

const themeStore = useThemeStore();
const chartRef = ref<HTMLDivElement | null>(null);
let chart: echarts.ECharts | null = null;
let observer: ResizeObserver | null = null;

interface TrendPoint {
  date: string;
  pv: number | null;
  ev: number | null;
  ac: number | null;
}
const trend = ref<TrendPoint[]>([]);

const BARS = [
  { name: 'PV 计划价值', varName: '--info-color', pick: () => Number(props.pv ?? 0) },
  { name: 'EV 挣值', varName: '--primary-color', pick: () => Number(props.ev ?? 0) },
  { name: 'AC 实际成本', varName: '--warning-color', pick: () => Number(props.ac ?? 0) }
];

function hasData(): boolean {
  return trend.value.length > 0 || BARS.some(b => b.pick() !== 0);
}

function cssValue(varName: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(varName).trim() || 'inherit';
}

function themeColor(varName: string): string {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return raw ? `rgb(${raw})` : 'rgb(128 128 128)';
}

async function loadTrend() {
  if (!props.projectId) return;
  try {
    const rows = await pmBudgetApi.evmTrend(props.projectId);
    trend.value = (rows || []).filter(r => r.pv !== null || r.ev !== null || r.ac !== null);
  } catch {
    trend.value = [];
  }
}

function render() {
  if (!chart) return;
  const base = {
    tooltip: {
      trigger: 'axis',
      valueFormatter: (v: unknown) => `¥${fmtAmount(Number(v ?? 0))}`
    },
    grid: { left: 8, right: 16, top: 32, bottom: 8, containLabel: true },
    yAxis: {
      type: 'value',
      axisLabel: { fontSize: 11, color: cssValue('--text-3'), formatter: (v: number) => fmtAmount(v) },
      splitLine: { lineStyle: { color: cssValue('--line-color') } }
    }
  };
  if (trend.value.length >= 2) {
    chart.setOption(
      {
        ...base,
        legend: { top: 0, textStyle: { fontSize: 11, color: cssValue('--text-2') } },
        xAxis: {
          type: 'category',
          data: trend.value.map(r => r.date),
          axisLabel: { fontSize: 11, color: cssValue('--text-2') },
          axisLine: { lineStyle: { color: cssValue('--line-color') } }
        },
        series: BARS.map((b, i) => ({
          name: b.name,
          type: 'line',
          smooth: true,
          symbolSize: 5,
          data: trend.value.map(r => {
            let v = r.ac;
            if (i === 0) v = r.pv;
            else if (i === 1) v = r.ev;
            return Number(v ?? 0);
          }),
          lineStyle: { color: themeColor(b.varName), width: 2 },
          itemStyle: { color: themeColor(b.varName) }
        }))
      },
      true
    );
    return;
  }
  chart.setOption(
    {
      ...base,
      tooltip: { ...base.tooltip, axisPointer: { type: 'shadow' } },
      xAxis: {
        type: 'category',
        data: BARS.map(b => b.name),
        axisLabel: { fontSize: 11, color: cssValue('--text-2'), interval: 0 },
        axisLine: { lineStyle: { color: cssValue('--line-color') } },
        axisTick: { show: false }
      },
      series: [
        {
          type: 'bar',
          barMaxWidth: 56,
          data: BARS.map(b => ({
            value: b.pick(),
            itemStyle: { color: themeColor(b.varName), borderRadius: [3, 3, 0, 0] }
          })),
          label: {
            show: true,
            position: 'top',
            fontSize: 11,
            color: cssValue('--text-2'),
            formatter: (p: { value?: unknown }) => fmtAmount(Number(p.value ?? 0))
          }
        }
      ]
    },
    true
  );
}

function init() {
  if (!chartRef.value) return;
  const { clientWidth, clientHeight } = chartRef.value;
  if (!clientWidth || !clientHeight) return;
  chart = echarts.init(chartRef.value);
  render();
  observer = new ResizeObserver(() => chart?.resize());
  observer.observe(chartRef.value);
}

onMounted(() =>
  nextTick(async () => {
    await loadTrend();
    init();
  })
);

onBeforeUnmount(() => {
  observer?.disconnect();
  chart?.dispose();
  chart = null;
  observer = null;
});

watch(
  () => [props.pv, props.ev, props.ac],
  () => nextTick(() => (chart ? render() : init()))
);
watch(
  () => themeStore.darkMode,
  () => nextTick(() => render())
);
</script>

<template>
  <div class="evm-chart-wrap">
    <div v-if="!hasData()" class="evm-chart-empty">
      <NEmpty description="暂无挣值数据" size="small" />
    </div>
    <div v-show="hasData()" ref="chartRef" class="evm-chart" />
  </div>
</template>

<style scoped>
.evm-chart-wrap {
  height: 240px;
}
.evm-chart {
  width: 100%;
  height: 100%;
}
.evm-chart-empty {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
