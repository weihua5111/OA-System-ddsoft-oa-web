<script setup lang="ts">
// 20261127-chenweihua：组合仪表盘——RAG 分布 / 加权进度 / 预算执行率 / 未来 30 天里程碑 / 资源热力（FR-13.2）
import { computed, onMounted, ref, watch } from 'vue';
import type { EChartsOption } from 'echarts';
import { pmProgramApi, pmReportApi } from '@/service/api/pm';
import type { PmProgram } from '@/types/api/pm';
import PmHealthBadge from '@/views/pm/components/PmHealthBadge.vue';
import PmChart from './PmChart.vue';
import HealthDetailModal from './HealthDetailModal.vue';
import { chartTooltip, useChartColors } from './chart-theme';
import { ACCEPTANCE_LABEL } from './types';
import type { PortfolioData } from './types';

const loading = ref(false);
const loadError = ref(false);
const data = ref<PortfolioData | null>(null);
const colors = useChartColors();

const programId = ref<string | null>(null);
const programOptions = ref<{ label: string; value: string }[]>([]);

const showHealth = ref(false);
const healthProjectId = ref('');

function flattenPrograms(nodes: PmProgram[], depth = 0, out: { label: string; value: string }[] = []) {
  for (const n of nodes) {
    out.push({ label: `${'　'.repeat(depth)}${n.name}`, value: String(n.id) });
    if (n.children?.length) flattenPrograms(n.children, depth + 1, out);
  }
  return out;
}

onMounted(async () => {
  try {
    const tree = await pmProgramApi.tree();
    programOptions.value = flattenPrograms(tree || []);
  } catch {
    // 组合树加载失败不阻塞仪表盘主数据，选择器留空即可
  }
});

async function load() {
  loading.value = true;
  loadError.value = false;
  try {
    const res = await pmReportApi.portfolioDashboard(programId.value || undefined);
    data.value = res as unknown as PortfolioData | null;
    if (!res) loadError.value = true;
  } catch {
    loadError.value = true;
  } finally {
    loading.value = false;
  }
}

watch(programId, load, { immediate: true });

const rag = computed(() => data.value?.ragDistribution || {});

const kpis = computed(() => [
  { label: '项目数', value: data.value?.projectCount ?? '—', sub: '可见范围内' },
  {
    label: '加权进度',
    value:
      data.value?.weightedProgress === null || data.value?.weightedProgress === undefined
        ? '—'
        : `${data.value.weightedProgress}%`,
    sub: '按预算加权'
  },
  {
    label: '预算执行率',
    value:
      data.value?.budgetExecutionRate === null || data.value?.budgetExecutionRate === undefined
        ? '—'
        : `${data.value.budgetExecutionRate}%`,
    sub: `AC ${data.value?.totalAc ?? 0} / BAC ${data.value?.totalBac ?? 0}`
  },
  { label: '红灯项目', value: rag.value.red ?? 0, sub: '需立即干预' }
]);

const pieOption = computed<EChartsOption>(() => {
  const c = colors.value;
  const items = [
    { name: '红（风险）', value: rag.value.red ?? 0, color: c.error },
    { name: '黄（预警）', value: rag.value.yellow ?? 0, color: c.warning },
    { name: '绿（健康）', value: rag.value.green ?? 0, color: c.success }
  ];
  return {
    tooltip: { trigger: 'item', ...chartTooltip(c) },
    legend: {
      orient: 'vertical',
      right: 8,
      top: 'middle',
      icon: 'circle',
      itemWidth: 8,
      itemHeight: 8,
      textStyle: { color: c.muted, fontSize: 11 }
    },
    series: [
      {
        type: 'pie',
        radius: ['45%', '70%'],
        center: ['35%', '50%'],
        padAngle: 2,
        label: { show: false },
        data: items.map(i => ({ name: i.name, value: i.value, itemStyle: { color: i.color } }))
      }
    ]
  };
});

const hasRag = computed(() => (rag.value.red ?? 0) + (rag.value.yellow ?? 0) + (rag.value.green ?? 0) > 0);

function openHealth(id: string) {
  healthProjectId.value = id;
  showHealth.value = true;
}

function fmtDate(v?: string | null): string {
  return v ? String(v).slice(0, 10) : '—';
}
</script>

<template>
  <div class="portfolio">
    <div class="toolbar">
      <span class="toolbar-label">项目组合</span>
      <NSelect
        v-model:value="programId"
        class="program-select"
        :options="programOptions"
        placeholder="全部可见项目"
        clearable
        filterable
        size="small"
      />
    </div>
    <NSpin :show="loading">
      <NResult v-if="loadError" status="error" title="组合仪表盘加载失败" description="无权限或后端服务异常">
        <template #footer>
          <NButton size="small" @click="load">重试</NButton>
        </template>
      </NResult>
      <div v-else-if="data" class="dash">
        <section class="pv-panel kpi-panel">
          <div v-for="k in kpis" :key="k.label" class="kpi-item">
            <span class="kpi-label">{{ k.label }}</span>
            <span class="kpi-value">{{ k.value }}</span>
            <span class="kpi-sub">{{ k.sub }}</span>
          </div>
        </section>

        <div class="dash-grid">
          <section class="pv-panel">
            <header class="panel-head">
              <h3 class="panel-title">子项目 RAG 分布</h3>
            </header>
            <PmChart v-if="hasRag" :option="pieOption" :height="180" />
            <NEmpty v-else class="panel-empty" description="范围内暂无项目" />
          </section>
          <section class="pv-panel">
            <header class="panel-head">
              <h3 class="panel-title">资源热力</h3>
              <span class="panel-extra">未来 7 日过载成员</span>
            </header>
            <div class="heat-sum">
              过载
              <b>{{ data.resourceHeat?.redUsers ?? 0 }}</b>
              人
            </div>
            <ul v-if="data.resourceHeat?.heat?.length" class="heat-list">
              <li v-for="h in data.resourceHeat.heat" :key="h.userId">
                <span class="heat-name">{{ h.userName || h.userId }}</span>
                <span class="heat-days">红 {{ h.redDays }} 天</span>
              </li>
            </ul>
            <NEmpty v-else class="panel-empty" description="未来 7 日无过载成员" />
          </section>
        </div>

        <section class="pv-panel">
          <header class="panel-head">
            <h3 class="panel-title">未来 30 天里程碑</h3>
            <span class="panel-extra">未达成的跨项目里程碑</span>
          </header>
          <table v-if="data.milestones?.length" class="pv-table">
            <thead>
              <tr>
                <th>项目</th>
                <th>里程碑</th>
                <th>计划日期</th>
                <th>负责人</th>
                <th>验收</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="m in data.milestones" :key="m.id">
                <td>{{ m.projectName || m.projectId }}</td>
                <td>{{ m.name }}</td>
                <td>{{ fmtDate(m.plannedDate) }}</td>
                <td>{{ m.ownerName || '—' }}</td>
                <td>{{ ACCEPTANCE_LABEL[m.acceptanceStatus || ''] || '—' }}</td>
              </tr>
            </tbody>
          </table>
          <NEmpty v-else class="panel-empty" description="未来 30 天无待达成里程碑" />
        </section>

        <section class="pv-panel">
          <header class="panel-head">
            <h3 class="panel-title">项目清单</h3>
            <span class="panel-extra">健康度可点击查看触发指标</span>
          </header>
          <table v-if="data.projects?.length" class="pv-table">
            <thead>
              <tr>
                <th>项目</th>
                <th>健康度</th>
                <th>进度</th>
                <th>项目经理</th>
                <th>计划完成</th>
                <th>预算 BAC</th>
                <th>实际 AC</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="p in data.projects" :key="p.id">
                <td>{{ p.name }}</td>
                <td><PmHealthBadge :health="p.health" @detail="openHealth(p.id)" /></td>
                <td>{{ p.progress == null ? '—' : `${p.progress}%` }}</td>
                <td>{{ p.managerName || '—' }}</td>
                <td>{{ fmtDate(p.plannedEnd) }}</td>
                <td>{{ p.bac ?? '—' }}</td>
                <td>{{ p.ac ?? '—' }}</td>
              </tr>
            </tbody>
          </table>
          <NEmpty v-else class="panel-empty" description="范围内暂无项目" />
        </section>
      </div>
      <NEmpty v-else-if="!loading" description="暂无数据" />
    </NSpin>
    <HealthDetailModal v-model:show="showHealth" :project-id="healthProjectId" />
  </div>
</template>

<style scoped>
.portfolio {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
}
.toolbar-label {
  font-size: 12px;
  color: var(--text-2);
}
.program-select {
  width: 260px;
}
.dash {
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
  align-items: baseline;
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
.panel-empty {
  padding: 24px 0;
}
.kpi-panel {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  padding: 12px 0;
}
.kpi-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 4px 16px;
  border-left: 1px solid var(--line-color);
}
.kpi-item:first-child {
  border-left: none;
}
.kpi-label {
  font-size: 12px;
  color: var(--text-2);
}
.kpi-value {
  font-size: 22px;
  font-weight: 600;
  color: var(--text-1);
}
.kpi-sub {
  font-size: 11px;
  color: var(--text-3);
}
.dash-grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 16px;
}
.heat-sum {
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 8px;
}
.heat-sum b {
  color: rgb(var(--error-color));
}
.heat-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.heat-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 32px;
  font-size: 12px;
  border-bottom: 1px solid var(--line-color);
}
.heat-list li:last-child {
  border-bottom: none;
}
.heat-name {
  color: var(--text-1);
}
.heat-days {
  color: rgb(var(--error-color));
}
.pv-table {
  width: 100%;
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
@media (max-width: 980px) {
  .dash-grid {
    grid-template-columns: 1fr;
  }
}
</style>
