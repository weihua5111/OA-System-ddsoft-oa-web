<script setup lang="ts">
// 20261127-chenweihua：过程图表——CFD 堆叠面积 / 周期时间分布 / 迭代速度（FR-13.3，燃尽图在项目详情迭代页）
import { computed, ref, watch } from 'vue';
import dayjs from 'dayjs';
import type { EChartsOption } from 'echarts';
import { pmIterationApi, pmReportApi } from '@/service/api/pm';
import PmChart from './PmChart.vue';
import { CHART_GRID, categoryAxis, chartTooltip, themeAlpha, useChartColors, valueAxis } from './chart-theme';
import { CATEGORY_LABEL } from './types';
import type { CfdRow, CycleRow, VelocityData } from './types';

const props = defineProps<{ projectId: string }>();
const colors = useChartColors();

/* ---------- CFD ---------- */
const cfdRange = ref<[number, number] | null>([
  dayjs().subtract(29, 'day').startOf('day').valueOf(),
  dayjs().startOf('day').valueOf()
]);
const cfdLoading = ref(false);
const cfdError = ref(false);
const cfdRows = ref<CfdRow[]>([]);

async function loadCfd() {
  if (!props.projectId) return;
  cfdLoading.value = true;
  cfdError.value = false;
  try {
    const from = cfdRange.value ? dayjs(cfdRange.value[0]).format('YYYY-MM-DD') : undefined;
    const to = cfdRange.value ? dayjs(cfdRange.value[1]).format('YYYY-MM-DD') : undefined;
    const data = await pmReportApi.cfd(props.projectId, from, to);
    cfdRows.value = (data as unknown as CfdRow[] | null) || [];
  } catch {
    cfdError.value = true;
  } finally {
    cfdLoading.value = false;
  }
}

const CFD_KEYS = ['todo', 'doing', 'done', 'closed'] as const;

const cfdOption = computed<EChartsOption>(() => {
  const c = colors.value;
  const varOf: Record<(typeof CFD_KEYS)[number], string> = {
    todo: '--info-color',
    doing: '--primary-color',
    done: '--success-color',
    closed: '--base-text-color'
  };
  const rows = cfdRows.value;
  return {
    grid: CHART_GRID,
    tooltip: { trigger: 'axis', ...chartTooltip(c) },
    legend: { top: 0, textStyle: { color: c.muted, fontSize: 11 } },
    xAxis: categoryAxis(
      c,
      rows.map(r => dayjs(r.date).format('MM-DD'))
    ),
    yAxis: valueAxis(c, '任务数'),
    series: CFD_KEYS.map(key => ({
      name: CATEGORY_LABEL[key],
      type: 'line' as const,
      stack: 'total',
      symbol: 'circle',
      symbolSize: 4,
      data: rows.map(r => Number(r[key] ?? 0)),
      itemStyle: { color: key === 'closed' ? c.faint : themeAlpha(varOf[key]) },
      lineStyle: { width: 1, color: key === 'closed' ? c.faint : themeAlpha(varOf[key]) },
      areaStyle: { color: themeAlpha(varOf[key], key === 'closed' ? 0.12 : 0.25) }
    }))
  };
});

/* ---------- 周期时间 ---------- */
const cycleLoading = ref(false);
const cycleError = ref(false);
const cycleRows = ref<CycleRow[]>([]);

async function loadCycle() {
  if (!props.projectId) return;
  cycleLoading.value = true;
  cycleError.value = false;
  try {
    const data = await pmReportApi.cycleTime(props.projectId);
    cycleRows.value = (data as unknown as CycleRow[] | null) || [];
  } catch {
    cycleError.value = true;
  } finally {
    cycleLoading.value = false;
  }
}

const cycleOption = computed<EChartsOption>(() => {
  const c = colors.value;
  const rows = cycleRows.value;
  return {
    grid: CHART_GRID,
    tooltip: { trigger: 'axis', ...chartTooltip(c) },
    xAxis: categoryAxis(
      c,
      rows.map(r => CATEGORY_LABEL[r.category] || r.category)
    ),
    yAxis: valueAxis(c, '平均停留(天)'),
    series: [
      {
        name: '平均停留天数',
        type: 'bar',
        barMaxWidth: 36,
        data: rows.map(r => Number(r.avgDays)),
        itemStyle: { color: c.primary, borderRadius: [4, 4, 0, 0] },
        label: { show: true, position: 'top', color: c.muted, fontSize: 11 }
      }
    ]
  };
});

/* ---------- 速度 ---------- */
const velocityLoading = ref(false);
const velocityError = ref(false);
const velocity = ref<VelocityData | null>(null);

async function loadVelocity() {
  if (!props.projectId) return;
  velocityLoading.value = true;
  velocityError.value = false;
  try {
    const data = await pmIterationApi.velocity(props.projectId);
    velocity.value = data as unknown as VelocityData | null;
  } catch {
    velocityError.value = true;
  } finally {
    velocityLoading.value = false;
  }
}

const velocityOption = computed<EChartsOption>(() => {
  const c = colors.value;
  const items = velocity.value?.items || [];
  const avg = Number(velocity.value?.average ?? 0);
  return {
    grid: CHART_GRID,
    tooltip: { trigger: 'axis', ...chartTooltip(c) },
    xAxis: categoryAxis(
      c,
      items.map(i => i.name)
    ),
    yAxis: valueAxis(c, '完成故事点'),
    series: [
      {
        name: '完成故事点',
        type: 'bar',
        barMaxWidth: 36,
        data: items.map(i => Number(i.completedPoints)),
        itemStyle: { color: c.success, borderRadius: [4, 4, 0, 0] },
        label: { show: true, position: 'top', color: c.muted, fontSize: 11 },
        markLine: {
          symbol: 'none',
          lineStyle: { type: 'dashed', color: c.warning },
          label: { formatter: `平均 ${avg}`, color: c.warning, fontSize: 11 },
          data: [{ yAxis: avg }]
        }
      }
    ]
  };
});

function loadAll() {
  loadCfd();
  loadCycle();
  loadVelocity();
}

watch(() => props.projectId, loadAll, { immediate: true });
watch(cfdRange, loadCfd);

function distributionText(row: CycleRow): string {
  return (
    (row.distribution || [])
      .filter(b => b.count > 0)
      .map(b => `${b.range}×${b.count}`)
      .join(' · ') || '—'
  );
}
</script>

<template>
  <div class="process">
    <section class="pv-panel">
      <header class="panel-head">
        <h3 class="panel-title">累积流图（CFD）</h3>
        <span class="panel-extra">按状态类别每日存量，数据源快照表</span>
        <NDatePicker v-model:value="cfdRange" class="cfd-range" type="daterange" size="small" clearable />
      </header>
      <NSpin :show="cfdLoading">
        <NAlert v-if="cfdError" type="error" title="CFD 加载失败">
          <NButton size="tiny" @click="loadCfd">重试</NButton>
        </NAlert>
        <PmChart v-else-if="cfdRows.length" :option="cfdOption" :height="260" />
        <NEmpty v-else-if="!cfdLoading" class="panel-empty" description="区间内暂无快照数据，每日定时任务生成后可见" />
      </NSpin>
    </section>

    <div class="process-grid">
      <section class="pv-panel">
        <header class="panel-head">
          <h3 class="panel-title">周期时间（状态停留时长）</h3>
        </header>
        <NSpin :show="cycleLoading">
          <NAlert v-if="cycleError" type="error" title="周期时间加载失败">
            <NButton size="tiny" @click="loadCycle">重试</NButton>
          </NAlert>
          <template v-else-if="cycleRows.length">
            <PmChart :option="cycleOption" :height="200" />
            <table class="pv-table">
              <thead>
                <tr>
                  <th>类别</th>
                  <th>样本</th>
                  <th>均值(天)</th>
                  <th>最短</th>
                  <th>最长</th>
                  <th>分布</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in cycleRows" :key="r.category">
                  <td>{{ CATEGORY_LABEL[r.category] || r.category }}</td>
                  <td>{{ r.samples }}</td>
                  <td>{{ r.avgDays }}</td>
                  <td>{{ r.minDays }}</td>
                  <td>{{ r.maxDays }}</td>
                  <td class="dist-cell">{{ distributionText(r) }}</td>
                </tr>
              </tbody>
            </table>
          </template>
          <NEmpty v-else-if="!cycleLoading" class="panel-empty" description="暂无状态流转记录，任务流转后可统计" />
        </NSpin>
      </section>

      <section class="pv-panel">
        <header class="panel-head">
          <h3 class="panel-title">迭代速度</h3>
          <span class="panel-extra">最近 3 个已关闭迭代</span>
        </header>
        <NSpin :show="velocityLoading">
          <NAlert v-if="velocityError" type="error" title="速度图加载失败">
            <NButton size="tiny" @click="loadVelocity">重试</NButton>
          </NAlert>
          <PmChart v-else-if="velocity?.items?.length" :option="velocityOption" :height="200" />
          <NEmpty v-else-if="!velocityLoading" class="panel-empty" description="暂无已关闭迭代" />
        </NSpin>
      </section>
    </div>
  </div>
</template>

<style scoped>
.process {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.pv-panel {
  background: rgb(var(--container-bg-color));
  border: 1px solid rgb(var(--base-text-color) / 0.08);
  border-radius: var(--app-radius);
  padding: 16px;
}
.panel-head {
  display: flex;
  align-items: center;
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
.cfd-range {
  margin-left: auto;
  max-width: 280px;
}
.panel-empty {
  padding: 24px 0;
}
.process-grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 16px;
}
.pv-table {
  width: 100%;
  margin-top: 12px;
  border-collapse: collapse;
  font-size: 12px;
}
.pv-table th {
  padding: 8px 10px;
  text-align: left;
  font-weight: 600;
  color: var(--text-2);
  background: var(--fill-3);
  border-bottom: 1px solid var(--line-color);
}
.pv-table td {
  padding: 10px;
  height: 44px;
  color: var(--text-1);
  border-bottom: 1px solid var(--line-color);
}
.pv-table tr:last-child td {
  border-bottom: none;
}
.dist-cell {
  color: var(--text-2);
}
@media (max-width: 980px) {
  .process-grid {
    grid-template-columns: 1fr;
  }
}
</style>
