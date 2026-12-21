<script setup lang="ts">
// F1-IDC：按设备展示端口面板，已连线端口标注对端，线缆以下半区明细表呈现。
// 依赖：AsPanel/AsTable/AsChart、chart-theme、f1-types。被依赖：idc.vue。
// 约束：端口状态色走语义变量；对端信息由线缆反查端口得到，查不到时留空不猜。
import { computed, ref, watch } from 'vue';
import { type DataTableColumns, NButton, NSelect } from 'naive-ui';
import type { EChartsOption } from 'echarts';
import type { Cable, Port } from '../demo/f1-types';
import AsChart from './AsChart.vue';
import AsPanel from './AsPanel.vue';
import AsTable from './AsTable.vue';
import { type TagTone, tagCell, toneFrom } from './cell';
import { CHART_GRID, baseTooltip, categoryAxis, useChartColors, valueAxis } from './chart-theme';

const props = defineProps<{ ports: Port[]; cables: Cable[] }>();
const emit = defineEmits<{
  (e: 'addPort'): void;
  (e: 'editPort', row: Port): void;
  (e: 'deletePort', row: Port): void;
  (e: 'addCable'): void;
  (e: 'editCable', row: Cable): void;
  (e: 'deleteCable', row: Cable): void;
}>();
defineOptions({ name: 'PortPanel' });

const colors = useChartColors();
const activeAsset = ref('');
const PORT_CLASS: Record<string, string> = { 已连接: 'connected', 空闲: 'idle', 故障: 'fault' };
const PORT_TONE: Record<string, TagTone> = { 已连接: 'success', 空闲: 'default', 故障: 'error' };
const CABLE_TONE: Record<string, TagTone> = { 在用: 'success', 闲置: 'default' };

watch(
  () => props.ports,
  list => {
    if (!list.some(p => p.assetId === activeAsset.value)) activeAsset.value = list[0]?.assetId || '';
  },
  { immediate: true }
);

const assetOptions = computed(() =>
  [...new Set(props.ports.map(p => p.assetId))].map(id => ({ label: id, value: id }))
);
const devicePorts = computed(() => props.ports.filter(p => p.assetId === activeAsset.value));

// 线缆按端口 ID 双向索引，端口面板才能直接标注对端设备
const cableByPort = computed(() => {
  const map = new Map<string, Cable>();
  props.cables.forEach(cable => {
    map.set(cable.fromPortId, cable);
    map.set(cable.toPortId, cable);
  });
  return map;
});

const portCards = computed(() =>
  devicePorts.value.map(port => {
    const cable = cableByPort.value.get(port.id);
    let peerName = '';
    if (cable) {
      const otherId = cable.fromPortId === port.id ? cable.toPortId : cable.fromPortId;
      const other = props.ports.find(p => p.id === otherId);
      if (other) peerName = `${other.assetId}/${other.portName}`;
    }
    return { ...port, peerName, cls: PORT_CLASS[port.status] || 'idle' };
  })
);

const connectedCount = computed(() => devicePorts.value.filter(p => p.status === '已连接').length);
const faultCount = computed(() => devicePorts.value.filter(p => p.status === '故障').length);

const portColumns: DataTableColumns<Port> = [
  { title: '端口', key: 'portName', width: 100 },
  { title: '类型', key: 'portType', width: 90 },
  { title: '速率', key: 'speed', width: 80 },
  { title: 'MAC', key: 'mac', width: 150 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: Port) => tagCell(r.status, toneFrom(PORT_TONE, r.status))
  }
];

const cableColumns: DataTableColumns<Cable> = [
  { title: '连接', key: 'fromPortId', width: 200, render: (r: Cable) => `${r.fromPortId} → ${r.toPortId}` },
  { title: '类型', key: 'cableType', width: 100 },
  { title: '长度', key: 'lengthM', width: 90, render: (r: Cable) => `${r.lengthM} m` },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: Cable) => tagCell(r.status, toneFrom(CABLE_TONE, r.status))
  }
];

const statusOption = computed<EChartsOption>(() => {
  const c = colors.value;
  const rows = [
    { name: '已连接', key: '已连接', color: c.success },
    { name: '空闲', key: '空闲', color: c.info },
    { name: '故障', key: '故障', color: c.error }
  ].map(row => ({ ...row, value: props.ports.filter(p => p.status === row.key).length }));
  return {
    grid: { ...CHART_GRID, left: 8, right: 24 },
    tooltip: { trigger: 'axis', ...baseTooltip(c), formatter: '{b}：{c} 个' },
    xAxis: valueAxis(c, '个'),
    yAxis: categoryAxis(
      c,
      rows.map(r => r.name)
    ),
    series: [
      {
        name: '端口状态',
        type: 'bar',
        barWidth: 14,
        label: { show: true, position: 'right', color: c.text2, fontSize: 11 },
        data: rows.map(r => ({ value: r.value, itemStyle: { color: r.color, borderRadius: [0, 4, 4, 0] } }))
      }
    ]
  };
});
</script>

<template>
  <AsPanel title="设备端口面板" :extra="`${devicePorts.length} 个端口 · ${connectedCount} 已连接 · ${faultCount} 故障`">
    <template #extra>
      <NSelect v-model:value="activeAsset" :options="assetOptions" size="small" class="asset-select" />
    </template>
    <div class="port-grid">
      <button
        v-for="port in portCards"
        :key="port.id"
        type="button"
        class="port-cell"
        :class="port.cls"
        :title="`${port.portName} · ${port.portType} · ${port.speed} · ${port.mac || '无 MAC'}${port.peerName ? ` · 对端 ${port.peerName}` : ''}`"
        @click="emit('editPort', port)"
      >
        <strong>{{ port.portName }}</strong>
        <span>{{ port.speed }}</span>
        <span v-if="port.peerName" class="peer">→ {{ port.peerName }}</span>
      </button>
      <div v-if="!portCards.length" class="port-none">该设备暂无端口记录</div>
    </div>
    <div class="port-legend">
      <span>
        <i class="connected" />
        已连接
      </span>
      <span>
        <i class="idle" />
        空闲
      </span>
      <span>
        <i class="fault" />
        故障
      </span>
      <span class="legend-note">箭头标注线缆对端端口</span>
    </div>
    <div class="port-ops">
      <NButton size="tiny" @click="emit('addPort')">＋ 端口</NButton>
      <NButton size="tiny" @click="emit('addCable')">＋ 线缆</NButton>
    </div>
    <div class="port-table">
      <AsTable
        :rows="devicePorts"
        :columns="portColumns"
        :search-keys="['portName', 'mac']"
        search-placeholder="搜索端口 / MAC"
        :actions="['view', 'edit']"
        :action-labels="{ view: '编辑', edit: '删除' }"
        :page-size="5"
        @view="emit('editPort', $event)"
        @edit="emit('deletePort', $event)"
      />
    </div>
  </AsPanel>

  <div class="port-bottom">
    <AsPanel title="端口状态分布" extra="按全部端口统计 · 不含线缆">
      <AsChart :option="statusOption" :height="200" />
    </AsPanel>
    <AsPanel title="线缆连接明细" extra="次要视图 · 起点端口 → 终点端口">
      <AsTable
        :rows="cables"
        :columns="cableColumns"
        :search-keys="['fromPortId', 'toPortId', 'cableType']"
        search-placeholder="搜索端口 / 类型"
        :actions="['view', 'edit']"
        :action-labels="{ view: '编辑', edit: '删除' }"
        :page-size="8"
        @view="emit('editCable', $event)"
        @edit="emit('deleteCable', $event)"
      />
    </AsPanel>
  </div>
</template>

<!-- prettier-ignore -->
<style scoped>
.asset-select { width: 210px; }
.port-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px; }
.port-cell { display: flex; flex-direction: column; gap: 2px; min-width: 0; padding: 10px; text-align: left; cursor: pointer; border: 1px solid var(--line-color); border-radius: 6px; background: var(--surface-bg-color); }
.port-cell strong { overflow: hidden; font-size: 12px; color: var(--text-1); white-space: nowrap; text-overflow: ellipsis; }
.port-cell span { font-size: 11px; color: var(--text-3); font-variant-numeric: tabular-nums; }
.port-cell .peer { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.port-cell.connected { border-left: 3px solid rgb(var(--success-color)); }
.port-cell.idle { border-left: 3px solid var(--line-color); }
.port-cell.fault { border-left: 3px solid rgb(var(--error-color)); }
.port-cell:hover { border-color: rgb(var(--primary-color)); }
.port-none { grid-column: 1 / -1; padding: 20px; font-size: 12px; color: var(--text-3); text-align: center; }
.port-legend { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 12px; font-size: 11px; color: var(--text-3); }
.port-legend span { display: inline-flex; align-items: center; gap: 5px; }
.port-legend i { width: 9px; height: 9px; border-radius: 2px; }
.port-legend i.connected { background: rgb(var(--success-color)); }
.port-legend i.idle { background: var(--line-color); }
.port-legend i.fault { background: rgb(var(--error-color)); }
.legend-note { margin-left: auto; }
.port-ops { display: flex; gap: 8px; margin-top: 12px; }
.port-bottom { display: grid; grid-template-columns: minmax(280px, 1fr) minmax(0, 2fr); gap: 16px; }
@media (max-width: 1180px) { .port-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } .port-bottom { grid-template-columns: minmax(0, 1fr); } }
</style>
