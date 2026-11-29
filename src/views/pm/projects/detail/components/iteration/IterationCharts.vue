<script setup lang="ts">
// 20261127-chenweihua：迭代燃尽（快照实际线+理想线，工时/点数切换）+ 速度柱状（近3个已关闭迭代）。
// 理想线单位=容量口径（点数优先），切到另一单位时隐藏理想线避免误读；明暗切换重绘
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { pmIterationApi } from '@/service/api/pm';
import { useThemeStore } from '@/store/modules/theme';
import * as echarts from '@/utils/echarts';
import type { PmIteration } from '@/types/api/pm';
import { pmCall } from '../f7Request';

const props = defineProps<{ projectId: string; iteration: PmIteration | null }>();

interface BurndownPoint {
  date: string;
  remainingHours?: number;
  remainingPoints?: number;
}
interface IdealPoint {
  date: string;
  remaining: number;
}
interface BurndownData {
  snapshots?: BurndownPoint[];
  ideal?: IdealPoint[];
  capacity?: number;
}
interface VelocityItem {
  iterationId: string;
  name: string;
  completedPoints: number;
}
interface VelocityData {
  items?: VelocityItem[];
  average?: number;
}

const themeStore = useThemeStore();
const unit = ref<'hours' | 'points'>('points');

function onUnitChange(v: string | number | boolean) {
  unit.value = v === 'hours' ? 'hours' : 'points';
}
const burndown = ref<BurndownData | null>(null);
const bdLoading = ref(false);
const bdError = ref(false);
const velocity = ref<VelocityData | null>(null);
const velLoading = ref(false);
const velError = ref(false);

const bdRef = ref<HTMLDivElement | null>(null);
const velRef = ref<HTMLDivElement | null>(null);
let bdChart: echarts.ECharts | null = null;
let velChart: echarts.ECharts | null = null;
let observer: ResizeObserver | null = null;

/** 容量口径：点数>0 用点数，否则工时（与后端 burndown 理想线同口径） */
const capacityUnit = computed<'hours' | 'points'>(() =>
  Number(props.iteration?.capacityPoints || 0) > 0 ? 'points' : 'hours'
);
const unitLabel = computed(() => (unit.value === 'hours' ? '工时（h）' : '点数'));
const showIdeal = computed(() => unit.value === capacityUnit.value);

const bdEmpty = computed(() => !(burndown.value?.snapshots?.length || burndown.value?.ideal?.length));
const velItems = computed(() => [...(velocity.value?.items || [])].reverse());
const velAverage = computed(() => Number(velocity.value?.average || 0));

function themeColor(varName: string, alpha = 1): string {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  if (!raw) return `rgb(128 128 128 / ${alpha})`;
  return alpha >= 1 ? `rgb(${raw})` : `rgb(${raw} / ${alpha})`;
}
function cssValue(varName: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(varName).trim() || 'inherit';
}

async function loadBurndown() {
  if (!props.iteration) {
    burndown.value = null;
    return;
  }
  bdLoading.value = true;
  bdError.value = false;
  try {
    burndown.value = await pmCall<BurndownData>(pmIterationApi.burndown(props.iteration.id));
    unit.value = capacityUnit.value;
  } catch {
    bdError.value = true;
  } finally {
    bdLoading.value = false;
  }
}

async function loadVelocity() {
  velLoading.value = true;
  velError.value = false;
  try {
    velocity.value = await pmCall<VelocityData>(pmIterationApi.velocity(props.projectId));
  } catch {
    velError.value = true;
  } finally {
    velLoading.value = false;
  }
}

function renderBurndown() {
  if (!bdChart) return;
  const snapshots = burndown.value?.snapshots || [];
  const ideal = showIdeal.value ? burndown.value?.ideal || [] : [];
  const dates = [...new Set([...snapshots.map(s => s.date), ...ideal.map(p => p.date)])].sort();
  const actualMap = new Map(
    snapshots.map(s => [s.date, Number(unit.value === 'hours' ? s.remainingHours : s.remainingPoints) || 0])
  );
  const idealMap = new Map(ideal.map(p => [p.date, Number(p.remaining) || 0]));
  bdChart.setOption(
    {
      grid: { left: 52, right: 16, top: 36, bottom: 26 },
      tooltip: { trigger: 'axis', textStyle: { fontSize: 12 } },
      legend: {
        top: 0,
        right: 0,
        icon: 'circle',
        itemWidth: 8,
        itemHeight: 8,
        textStyle: { color: cssValue('--text-2'), fontSize: 12 }
      },
      xAxis: {
        type: 'category',
        data: dates.map(d => d.slice(5)),
        axisLabel: { fontSize: 11, color: cssValue('--text-3') },
        axisLine: { lineStyle: { color: cssValue('--line-color') } },
        axisTick: { show: false }
      },
      yAxis: {
        type: 'value',
        name: unitLabel.value,
        nameTextStyle: { fontSize: 11, color: cssValue('--text-3') },
        axisLabel: { fontSize: 11, color: cssValue('--text-3') },
        splitLine: { lineStyle: { color: cssValue('--line-color') } }
      },
      series: [
        {
          name: `实际剩余${unit.value === 'hours' ? '工时' : '点数'}`,
          type: 'line',
          data: dates.map(d => (actualMap.has(d) ? actualMap.get(d) : null)),
          symbolSize: 4,
          itemStyle: {
            color: themeColor('--primary-color'),
            borderColor: cssValue('--surface-bg-color'),
            borderWidth: 1.5
          },
          lineStyle: { width: 2, color: themeColor('--primary-color') },
          emphasis: { scale: 1.6 }
        },
        {
          name: '理想线',
          type: 'line',
          data: dates.map(d => (idealMap.has(d) ? idealMap.get(d) : null)),
          symbol: 'none',
          lineStyle: { width: 1.5, type: 'dashed', color: themeColor('--base-text-color', 0.35) },
          itemStyle: { color: themeColor('--base-text-color', 0.35) }
        }
      ]
    },
    true
  );
}

function renderVelocity() {
  if (!velChart) return;
  const items = velItems.value;
  velChart.setOption(
    {
      grid: { left: 44, right: 16, top: 32, bottom: 26 },
      tooltip: { trigger: 'axis', textStyle: { fontSize: 12 } },
      xAxis: {
        type: 'category',
        data: items.map(i => i.name),
        axisLabel: { fontSize: 11, color: cssValue('--text-3'), interval: 0 },
        axisLine: { lineStyle: { color: cssValue('--line-color') } },
        axisTick: { show: false }
      },
      yAxis: {
        type: 'value',
        name: '完成点数',
        nameTextStyle: { fontSize: 11, color: cssValue('--text-3') },
        axisLabel: { fontSize: 11, color: cssValue('--text-3') },
        splitLine: { lineStyle: { color: cssValue('--line-color') } }
      },
      series: [
        {
          name: '完成点数',
          type: 'bar',
          data: items.map(i => Number(i.completedPoints) || 0),
          barMaxWidth: 32,
          itemStyle: { color: themeColor('--primary-color'), borderRadius: [3, 3, 0, 0] },
          label: { show: true, position: 'top', fontSize: 11, color: cssValue('--text-2') },
          markLine: {
            symbol: 'none',
            lineStyle: { type: 'dashed', color: themeColor('--warning-color') },
            label: { formatter: `均值 ${velAverage.value}`, fontSize: 11, color: cssValue('--text-2') },
            data: [{ yAxis: velAverage.value }]
          }
        }
      ]
    },
    true
  );
}

function initCharts() {
  if (bdRef.value && !bdChart && bdRef.value.clientWidth) {
    bdChart = echarts.init(bdRef.value);
    renderBurndown();
  }
  if (velRef.value && !velChart && velRef.value.clientWidth) {
    velChart = echarts.init(velRef.value);
    renderVelocity();
  }
  if (!observer && (bdRef.value || velRef.value)) {
    observer = new ResizeObserver(() => {
      bdChart?.resize();
      velChart?.resize();
    });
    if (bdRef.value) observer.observe(bdRef.value);
    if (velRef.value) observer.observe(velRef.value);
  }
}

onMounted(() => nextTick(initCharts));
onBeforeUnmount(() => {
  observer?.disconnect();
  bdChart?.dispose();
  velChart?.dispose();
  bdChart = null;
  velChart = null;
  observer = null;
});

watch(
  () => props.projectId,
  () => loadVelocity(),
  { immediate: true }
);
watch(
  () => [props.iteration?.id, props.iteration?.status],
  () => {
    loadBurndown();
    loadVelocity();
  },
  { immediate: true }
);
watch([burndown, unit], () => nextTick(() => (bdChart ? renderBurndown() : initCharts())));
watch(velocity, () => nextTick(() => (velChart ? renderVelocity() : initCharts())));
watch(
  () => themeStore.darkMode,
  () =>
    nextTick(() => {
      renderBurndown();
      renderVelocity();
    })
);
</script>

<template>
  <div class="charts-grid">
    <div class="chart-panel">
      <div class="panel-head">
        <h3 class="panel-title">燃尽图{{ iteration ? ` · ${iteration.name}` : '' }}</h3>
        <NRadioGroup :value="unit" size="small" :disabled="!iteration" @update:value="onUnitChange">
          <NRadioButton value="hours">工时</NRadioButton>
          <NRadioButton value="points">点数</NRadioButton>
        </NRadioGroup>
      </div>
      <NSpin v-if="bdLoading" class="chart-spin" />
      <NAlert v-else-if="bdError" type="error" title="燃尽数据加载失败">
        <NButton size="tiny" @click="loadBurndown">重试</NButton>
      </NAlert>
      <NEmpty v-else-if="!iteration" description="点击上方迭代卡片的「燃尽」查看" size="small" class="chart-empty" />
      <NEmpty v-else-if="bdEmpty" description="暂无燃尽快照（每日快照任务生成）" size="small" class="chart-empty" />
      <div v-show="iteration && !bdEmpty && !bdLoading && !bdError" ref="bdRef" class="bd-chart" />
      <div v-if="iteration && !showIdeal && !bdEmpty" class="chart-note">
        理想线按容量口径（{{ capacityUnit === 'points' ? '点数' : '工时' }}）绘制，当前单位下不显示
      </div>
    </div>
    <div class="chart-panel">
      <div class="panel-head">
        <h3 class="panel-title">速度图</h3>
        <span class="panel-extra">近 3 个已关闭迭代 · 均值 {{ velAverage }} 点</span>
      </div>
      <NSpin v-if="velLoading" class="chart-spin" />
      <NAlert v-else-if="velError" type="error" title="速度数据加载失败">
        <NButton size="tiny" @click="loadVelocity">重试</NButton>
      </NAlert>
      <NEmpty v-else-if="!velItems.length" description="暂无已关闭迭代" size="small" class="chart-empty" />
      <div v-show="velItems.length && !velLoading && !velError" ref="velRef" class="vel-chart" />
    </div>
  </div>
</template>

<style scoped>
.charts-grid {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 12px;
  align-items: start;
}
@media (max-width: 960px) {
  .charts-grid {
    grid-template-columns: 1fr;
  }
}
.chart-panel {
  background: rgb(var(--container-bg-color));
  border: 1px solid rgb(var(--base-text-color) / 0.08);
  border-radius: 6px;
  padding: 14px 16px;
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}
.panel-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}
.panel-extra {
  font-size: 12px;
  color: var(--text-3);
}
.bd-chart {
  width: 100%;
  height: 240px;
}
.vel-chart {
  width: 100%;
  height: 200px;
}
.chart-spin {
  display: flex;
  justify-content: center;
  padding: 60px 0;
}
.chart-empty {
  padding: 48px 0;
}
.chart-note {
  margin-top: 6px;
  font-size: 12px;
  color: var(--text-3);
}
</style>
