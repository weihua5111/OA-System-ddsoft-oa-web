<script setup lang="ts">
// 20261127-chenweihua：任务状态类别环图——四类别固定色走主题变量，明暗切换重绘
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useThemeStore } from '@/store/modules/theme';
import * as echarts from '@/utils/echarts';

const props = defineProps<{ counts: Record<string, number> }>();

const themeStore = useThemeStore();
const chartRef = ref<HTMLDivElement | null>(null);
let chart: echarts.ECharts | null = null;
let observer: ResizeObserver | null = null;

const CATEGORIES = [
  { key: 'todo', name: '待处理', varName: '--info-color', alpha: 0.55 },
  { key: 'doing', name: '进行中', varName: '--primary-color', alpha: 1 },
  { key: 'done', name: '已完成', varName: '--success-color', alpha: 1 },
  { key: 'closed', name: '已关闭', varName: '--base-text-color', alpha: 0.35 }
];

/** 主题变量是 "r g b" 三元组，运行时解析成 rgb()，避免硬编码色值 */
function themeColor(varName: string, alpha: number): string {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  if (!raw) return `rgb(128 128 128 / ${alpha})`;
  return alpha >= 1 ? `rgb(${raw})` : `rgb(${raw} / ${alpha})`;
}

function cssValue(varName: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(varName).trim() || 'inherit';
}

function total(): number {
  return CATEGORIES.reduce((s, c) => s + Number(props.counts?.[c.key] || 0), 0);
}

function render() {
  if (!chart) return;
  const data = CATEGORIES.map(c => ({
    name: c.name,
    value: Number(props.counts?.[c.key] || 0),
    itemStyle: { color: themeColor(c.varName, c.alpha) }
  }));
  chart.setOption(
    {
      tooltip: { trigger: 'item', formatter: '{b}: {c}（{d}%）' },
      legend: {
        bottom: 0,
        icon: 'circle',
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { color: cssValue('--text-2'), fontSize: 12 }
      },
      title: {
        text: String(total()),
        subtext: '任务总数',
        left: 'center',
        top: '34%',
        textStyle: { color: cssValue('--text-1'), fontSize: 24, fontWeight: 600 },
        subtextStyle: { color: cssValue('--text-3'), fontSize: 12 }
      },
      series: [
        {
          type: 'pie',
          radius: ['58%', '78%'],
          center: ['50%', '44%'],
          avoidLabelOverlap: true,
          label: { show: false },
          itemStyle: { borderColor: cssValue('--surface-bg-color'), borderWidth: 2 },
          data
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

onMounted(() => {
  nextTick(() => init());
});

onBeforeUnmount(() => {
  observer?.disconnect();
  chart?.dispose();
  chart = null;
  observer = null;
});

watch(
  () => props.counts,
  () => nextTick(() => (chart ? render() : init())),
  { deep: true }
);
watch(
  () => themeStore.darkMode,
  () => nextTick(() => render())
);
</script>

<template>
  <div class="donut-wrap">
    <div v-if="!total()" class="donut-empty">
      <NEmpty description="暂无任务" size="small" />
    </div>
    <div v-show="total()" ref="chartRef" class="donut-chart" />
  </div>
</template>

<style scoped>
.donut-wrap {
  height: 260px;
}
.donut-chart {
  width: 100%;
  height: 100%;
}
.donut-empty {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
