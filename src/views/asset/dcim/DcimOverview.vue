<script setup lang="ts">
// 运维总览：大屏式 KPI + 告警趋势 / 容量分布 / 能效趋势专业视图 + 最新告警。
// 依赖：AsKpi/AsChart/AsPanel、dcim-overview-charts、use-dcim-data、naive-ui。
// 约束：所有指标与图表只来自 dcimState 已登记数据；空数据走空态，不填假值。
import { computed, h } from 'vue';
import { type DataTableColumns, NButton, NDataTable, NEmpty, NTag } from 'naive-ui';
import type { DcimAlertEventVO } from '@/types/api/asset';
import AsChart from '../components/AsChart.vue';
import AsKpi from '../components/AsKpi.vue';
import AsPanel from '../components/AsPanel.vue';
import { useDcimOverviewCharts } from './dcim-overview-charts';
import { ALERT_LEVEL_TONE, ALERT_STATUS_TONE, numberText } from './dcim-model';
import { dcimState } from './use-dcim-data';

const emit = defineEmits<{ (e: 'go', tab: string): void }>();

defineOptions({ name: 'DcimOverview' });

const {
  categoryOption,
  statusOption,
  rackOption,
  activeAlertLevelOption,
  alertTrendOption,
  capacityOption,
  energyTrendOption
} = useDcimOverviewCharts();

const deviceCount = computed(() => dcimState.devices.length);
const inUseCount = computed(() => dcimState.devices.filter(d => d.status === '在用').length);
const rackCount = computed(() => dcimState.racks.length);
const uStats = computed(() => {
  const total = dcimState.racks.reduce((s, r) => s + (r.uTotal || 0), 0);
  const used = dcimState.racks.reduce((s, r) => s + Math.min(r.usedU || 0, r.uTotal || 0), 0);
  return { total, used, rate: total ? Math.round((used / total) * 100) : 0 };
});
const activeAlerts = computed(() => dcimState.alerts.filter(a => a.status !== '已关闭'));
const latestPue = computed(() => {
  const list = [...dcimState.energyMetrics].sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  const hit = list.filter(r => r.pue !== null && r.pue !== undefined).slice(-1)[0];
  return hit ? numberText(hit.pue) : '—';
});
const recentAlerts = computed(() =>
  [...dcimState.alerts]
    .sort((a, b) => String(b.triggerTime || '').localeCompare(String(a.triggerTime || '')))
    .slice(0, 6)
);

const alertColumns: DataTableColumns<DcimAlertEventVO> = [
  { title: '编号', key: 'alertNo', width: 150, render: (r: DcimAlertEventVO) => r.alertNo || '—' },
  {
    title: '级别',
    key: 'level',
    width: 74,
    render: (r: DcimAlertEventVO) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: ALERT_LEVEL_TONE[r.level || ''] || 'default' },
        { default: () => r.level || '—' }
      )
  },
  { title: '告警内容', key: 'message', ellipsis: { tooltip: true }, render: (r: DcimAlertEventVO) => r.message || '—' },
  { title: '触发时间', key: 'triggerTime', width: 160, render: (r: DcimAlertEventVO) => r.triggerTime || '—' },
  {
    title: '状态',
    key: 'status',
    width: 84,
    render: (r: DcimAlertEventVO) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: ALERT_STATUS_TONE[r.status || ''] || 'default' },
        { default: () => r.status || '未确认' }
      )
  }
];
</script>

<template>
  <div class="dcim-domain">
    <div class="kpi-row">
      <AsKpi
        label="设备总数"
        :value="deviceCount"
        icon="mdi:server-outline"
        tone="primary"
        :sub="`在用 ${inUseCount} 台`"
      />
      <AsKpi
        label="机柜总数"
        :value="rackCount"
        icon="mdi:view-grid-outline"
        tone="info"
        :sub="`U 位使用率 ${uStats.rate}%（${uStats.used}/${uStats.total} U）`"
      />
      <AsKpi
        label="活动告警"
        :value="activeAlerts.length"
        icon="mdi:alert-circle-outline"
        :tone="activeAlerts.length ? 'danger' : 'success'"
        :sub="`共登记 ${dcimState.alerts.length} 条`"
      />
      <AsKpi
        label="最新 PUE"
        :value="latestPue"
        icon="mdi:leaf-circle-outline"
        tone="success"
        sub="取自能效台账最近记录"
      />
    </div>

    <div class="pro-grid">
      <AsPanel title="告警趋势" extra="按触发日期聚合 · 无采样则无数据点">
        <AsChart v-if="dcimState.alerts.length" :option="alertTrendOption" :height="220" />
        <NEmpty v-else size="small" description="暂无告警记录" />
      </AsPanel>
      <AsPanel title="容量分布" extra="按已登记机柜 U 位占用分桶">
        <AsChart v-if="dcimState.racks.length" :option="capacityOption" :height="220" />
        <NEmpty v-else size="small" description="暂无机柜数据" />
      </AsPanel>
      <AsPanel title="能耗趋势" extra="PUE 与碳排登记序列">
        <AsChart v-if="dcimState.energyMetrics.length" :option="energyTrendOption" :height="220" />
        <NEmpty v-else size="small" description="暂无能效记录" />
      </AsPanel>
    </div>

    <div class="chart-grid">
      <AsPanel title="设备品类分布" extra="按设备台账统计 · Top 8">
        <AsChart v-if="dcimState.devices.length" :option="categoryOption" :height="230" />
        <NEmpty v-else size="small" description="暂无设备数据" />
      </AsPanel>
      <AsPanel title="设备状态分布" extra="按使用状态统计">
        <AsChart v-if="dcimState.devices.length" :option="statusOption" :height="230" />
        <NEmpty v-else size="small" description="暂无设备数据" />
      </AsPanel>
      <AsPanel title="机柜 U 位使用率" extra="Top 10 · 超过 85% 标黄预警">
        <AsChart v-if="dcimState.racks.length" :option="rackOption" :height="230" />
        <NEmpty v-else size="small" description="暂无机柜数据" />
      </AsPanel>
      <AsPanel title="活动告警级别分布" extra="未关闭告警">
        <AsChart v-if="activeAlerts.length" :option="activeAlertLevelOption" :height="230" />
        <NEmpty v-else size="small" description="当前没有活动告警" />
      </AsPanel>
    </div>

    <AsPanel title="最新告警" :extra="`共 ${dcimState.alerts.length} 条`">
      <template #extra>
        <NButton size="small" @click="emit('go', 'alerts')">进入告警中心</NButton>
      </template>
      <NDataTable
        v-if="recentAlerts.length"
        :columns="alertColumns"
        :data="recentAlerts"
        :row-key="(r: DcimAlertEventVO) => r.id || ''"
        size="small"
        :bordered="false"
      />
      <NEmpty v-else size="small" description="暂无告警记录" />
    </AsPanel>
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

.chart-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 1180px) {
  .kpi-row,
  .pro-grid,
  .chart-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 760px) {
  .kpi-row,
  .pro-grid,
  .chart-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
