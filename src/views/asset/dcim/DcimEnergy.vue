<script setup lang="ts">
// 能效管理：PUE / 负载率 / 碳排趋势与机柜能耗排行，读写 fe_dcim_energy_metric。
// 依赖：dcim-energy-charts、dcim-chart-kit、use-dcim-data、DcimFormModal、AsChart/AsKpi/AsPanel。
// 约束：趋势只画已登记序列；负载率统一归一到百分数；空值断线不补零。
import { computed, reactive } from 'vue';
import { type DataTableColumns, NButton, NDataTable, NEmpty, useMessage } from 'naive-ui';
import { dcimEnergyCreate } from '@/service/api/asset';
import type { DcimEnergyMetricVO } from '@/types/api/asset';
import AsChart from '../components/AsChart.vue';
import AsKpi from '../components/AsKpi.vue';
import AsPanel from '../components/AsPanel.vue';
import { percentOf } from './dcim-chart-kit';
import { useDcimEnergyCharts } from './dcim-energy-charts';
import DcimFormModal from './DcimFormModal.vue';
import { type FormField, numberText, today } from './dcim-model';
import { blockDcimDemoWrite, dcimState, rackName, reloadScope } from './use-dcim-data';

defineOptions({ name: 'DcimEnergy' });

const message = useMessage();
const { trendOption, carbonOption, rackRankOption, sorted } = useDcimEnergyCharts();

const latest = computed(() => sorted.value[sorted.value.length - 1] || null);
const kpiPue = computed(() =>
  latest.value?.pue === null || latest.value?.pue === undefined ? '—' : numberText(latest.value?.pue)
);
const kpiLoad = computed(() => {
  const pct = percentOf(latest.value?.loadRate);
  return pct === null ? '—' : `${pct}%`;
});
const kpiCarbon = computed(() =>
  latest.value?.carbon === null || latest.value?.carbon === undefined ? '—' : numberText(latest.value?.carbon)
);

const editor = reactive({ show: false, saving: false });
const fields: FormField[] = [
  { key: 'statDate', label: '统计日期', type: 'date', required: true },
  {
    key: 'rackId',
    label: '机柜（可选）',
    type: 'select',
    options: dcimState.racks.map(r => ({ label: `${r.rackCode} · ${r.rackName}`, value: r.id }))
  },
  { key: 'loadRate', label: '负载率（%）', type: 'number', min: 0, max: 100, step: 0.1 },
  { key: 'pue', label: 'PUE', type: 'number', min: 1, step: 0.01 },
  { key: 'carbon', label: '碳排放（kgCO₂）', type: 'number', min: 0, step: 0.1 }
];

async function submit(payload: Record<string, any>): Promise<void> {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  editor.saving = true;
  try {
    await dcimEnergyCreate({
      statDate: payload.statDate || today(),
      rackId: payload.rackId || undefined,
      loadRate: payload.loadRate ?? undefined,
      pue: payload.pue ?? undefined,
      carbon: payload.carbon ?? undefined
    });
    message.success('能效记录已新增');
    editor.show = false;
    await reloadScope('energy');
  } catch {
    // 请求层已提示
  } finally {
    editor.saving = false;
  }
}

const columns: DataTableColumns<DcimEnergyMetricVO> = [
  { title: '日期', key: 'date', width: 120, render: (r: DcimEnergyMetricVO) => r.date || '—' },
  { title: '机柜', key: 'rackId', width: 150, render: (r: DcimEnergyMetricVO) => rackName(r.rackId) },
  {
    title: '负载率',
    key: 'loadRate',
    width: 110,
    render: (r: DcimEnergyMetricVO) => {
      const pct = percentOf(r.loadRate);
      return pct === null ? '—' : `${pct}%`;
    }
  },
  { title: 'PUE', key: 'pue', width: 100, render: (r: DcimEnergyMetricVO) => numberText(r.pue) },
  { title: '碳排放（kgCO₂）', key: 'carbon', width: 150, render: (r: DcimEnergyMetricVO) => numberText(r.carbon) }
];
</script>

<template>
  <div class="dcim-domain">
    <div class="kpi-row">
      <AsKpi label="最新 PUE" :value="kpiPue" icon="mdi:leaf-circle-outline" tone="success" sub="最近一条能效记录" />
      <AsKpi label="最新负载率" :value="kpiLoad" icon="mdi:speedometer" tone="primary" sub="最近一条能效记录" />
      <AsKpi
        label="最新碳排放"
        :value="kpiCarbon"
        unit="kg"
        icon="mdi:molecule-co2"
        tone="warning"
        sub="最近一条能效记录"
      />
      <AsKpi
        label="能效记录数"
        :value="dcimState.energyMetrics.length"
        icon="mdi:chart-timeline-variant"
        tone="info"
        sub="日级登记记录"
      />
    </div>

    <div class="pro-grid">
      <AsPanel title="PUE / 负载率趋势" :extra="latest ? `最新日期 ${latest.date || '—'}` : '暂无数据'">
        <AsChart v-if="sorted.length" :option="trendOption" :height="240" />
        <NEmpty v-else size="small" description="暂无趋势数据，请先新增能效记录" />
      </AsPanel>
      <AsPanel title="碳排序列" extra="按登记日期展示">
        <AsChart v-if="sorted.length" :option="carbonOption" :height="240" />
        <NEmpty v-else size="small" description="暂无碳排记录" />
      </AsPanel>
      <AsPanel title="机柜能耗排行" extra="按已登记机柜碳排求和">
        <AsChart v-if="dcimState.energyMetrics.some(r => r.rackId)" :option="rackRankOption" :height="240" />
        <NEmpty v-else size="small" description="暂无关联机柜的能耗记录" />
      </AsPanel>
    </div>

    <AsPanel title="能效指标台账" :extra="`共 ${dcimState.energyMetrics.length} 条`">
      <template #extra>
        <NButton size="small" type="primary" @click="editor.show = true">＋ 新增记录</NButton>
      </template>
      <NDataTable
        v-if="dcimState.energyMetrics.length"
        :columns="columns"
        :data="sorted.slice().reverse()"
        :row-key="(r: DcimEnergyMetricVO) => r.id || ''"
        :pagination="{ pageSize: 6 }"
        size="small"
      />
      <NEmpty v-else description="暂无能效记录">
        <template #extra>
          <NButton size="small" type="primary" @click="editor.show = true">新增记录</NButton>
        </template>
      </NEmpty>
    </AsPanel>

    <DcimFormModal
      v-model:show="editor.show"
      title="新增能效记录"
      :fields="fields"
      :model="{ statDate: today(), rackId: null, loadRate: null, pue: null, carbon: null }"
      :saving="editor.saving"
      width="620px"
      @submit="submit"
    />
  </div>
</template>

<style scoped>
.dcim-domain {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.kpi-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}

.pro-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 1180px) {
  .kpi-row,
  .pro-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 760px) {
  .kpi-row,
  .pro-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
