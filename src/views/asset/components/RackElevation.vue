<script setup lang="ts">
// F1-IDC：机柜 42U 立面图，U 位占用以格子呈现，空格可发起分配。
// 依赖：AsPanel/AsTable/AsChart、chart-theme、f1-types。被依赖：idc.vue。
// 约束：颜色走主题变量；已用功率字段缺失时不做估算，仅展示功率上限。
import { computed, ref, watch } from 'vue';
import { type DataTableColumns, NButton, NModal, NSelect } from 'naive-ui';
import type { EChartsOption } from 'echarts';
import type { Rack, RackUnit } from '../demo/f1-types';
import AsChart from './AsChart.vue';
import AsPanel from './AsPanel.vue';
import AsTable from './AsTable.vue';
import { type TagTone, tagCell, toneFrom } from './cell';
import { baseTooltip, useChartColors } from './chart-theme';

const props = defineProps<{ racks: Rack[]; units: RackUnit[]; activeId?: string }>();
const emit = defineEmits<{
  (e: 'allocate', rackId: string, uStart: number): void;
  (e: 'release', unit: RackUnit): void;
  (e: 'editRack', rack: Rack): void;
  (e: 'deleteRack', rack: Rack): void;
}>();
defineOptions({ name: 'RackElevation' });

const colors = useChartColors();
const activeRackId = ref('');
const detail = ref<RackUnit | null>(null);
const modalStyle = { width: '460px' };
const detailShow = computed({
  get: () => Boolean(detail.value),
  set: (visible: boolean) => {
    if (!visible) detail.value = null;
  }
});

// 机柜列表变化后保持当前选中有效；首次进入按传入或首柜初始化
watch(
  () => props.racks,
  list => {
    const id = props.activeId || list[0]?.id || '';
    activeRackId.value = list.some(r => r.id === id) ? id : list[0]?.id || '';
  },
  { immediate: true }
);

const rackOptions = computed(() => props.racks.map(r => ({ label: `${r.rackCode} · ${r.rackName}`, value: r.id })));
const currentRack = computed(() => props.racks.find(r => r.id === activeRackId.value) || null);
const currentUnits = computed(() => props.units.filter(u => u.rackId === activeRackId.value));
const totalU = computed(() => Math.max(1, currentRack.value?.uTotal || 42));
const STATUS_TONE: Record<string, TagTone> = { 已占用: 'info', 预留: 'warning' };

// 多 U 设备按区间合并成一格，避免把一台设备拆成多段造成误读
const placed = computed(() =>
  currentUnits.value.map(u => {
    const start = Math.max(1, u.uStart);
    const span = Math.max(1, Math.min(u.uCount, totalU.value - start + 1));
    return { ...u, span, rowStart: totalU.value - start - span + 2, end: start + span - 1 };
  })
);
const occupied = computed(() => {
  const map = new Map<number, RackUnit>();
  currentUnits.value.forEach(u => {
    for (let n = u.uStart; n < u.uStart + u.uCount && n <= totalU.value; n += 1) map.set(n, u);
  });
  return map;
});
const emptySlots = computed(() => {
  const slots: { num: number; row: number }[] = [];
  for (let n = 1; n <= totalU.value; n += 1) {
    if (!occupied.value.has(n)) slots.push({ num: n, row: totalU.value - n + 1 });
  }
  return slots;
});

function shortName(name: string): string {
  const matched = name.match(/[A-Za-z]+[-\d]*/);
  return (matched ? matched[0] : name).slice(0, 12);
}

const unitColumns: DataTableColumns<RackUnit> = [
  {
    title: 'U 位区间',
    key: 'uStart',
    width: 110,
    render: (r: RackUnit) => `U${r.uStart} - U${r.uStart + r.uCount - 1}`
  },
  { title: '设备', key: 'deviceName', minWidth: 180 },
  { title: '资产 ID', key: 'assetId', width: 170 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: RackUnit) => tagCell(r.status, toneFrom(STATUS_TONE, r.status))
  }
];

const usageOption = computed<EChartsOption>(() => {
  const c = colors.value;
  const total = totalU.value;
  const used = Math.min(currentRack.value?.usedU || 0, total);
  const rate = Math.round((used / total) * 100);
  return {
    tooltip: { trigger: 'item', ...baseTooltip(c), formatter: '{b}：{c} U（{d}%）' },
    series: [
      {
        type: 'pie',
        radius: ['58%', '76%'],
        center: ['50%', '48%'],
        itemStyle: { borderColor: c.surface, borderWidth: 2 },
        label: { show: false },
        data: [
          { name: '已用 U', value: used, itemStyle: { color: c.primary } },
          { name: '空闲 U', value: Math.max(0, total - used), itemStyle: { color: c.line } }
        ]
      }
    ],
    graphic: [
      {
        type: 'text',
        left: 'center',
        top: '39%',
        style: { text: `${rate}%`, fontSize: 22, fontWeight: 600, fill: c.text1, textAlign: 'center' }
      },
      {
        type: 'text',
        left: 'center',
        top: '57%',
        style: { text: 'U 位使用率', fontSize: 11, fill: c.text3, textAlign: 'center' }
      }
    ]
  };
});
</script>

<template>
  <AsPanel title="机柜 U 位立面" :extra="`自下而上 U1→U${totalU} · 点击空位分配、点击设备查看`">
    <div class="rack-layout">
      <div class="rack-list">
        <button
          v-for="rack in racks"
          :key="rack.id"
          type="button"
          class="rack-item"
          :class="{ active: rack.id === activeRackId }"
          @click="activeRackId = rack.id"
        >
          <span class="rack-code">{{ rack.rackCode }}</span>
          <span class="rack-meta">{{ rack.usedU }}/{{ rack.uTotal }} U</span>
          <span class="rack-status" :class="rack.status === '在线' ? 'on' : 'off'">{{ rack.status }}</span>
        </button>
        <div v-if="!racks.length" class="rack-none">暂无机柜</div>
      </div>
      <div class="elevation">
        <NSelect v-model:value="activeRackId" :options="rackOptions" size="small" class="rack-select" />
        <div class="u-grid" :style="{ gridTemplateRows: `repeat(${totalU}, 18px)` }">
          <button
            v-for="slot in emptySlots"
            :key="`e${slot.num}`"
            type="button"
            class="u-empty"
            :style="{ gridRow: slot.row }"
            :title="`U${slot.num} 空闲 · 点击分配`"
            @click="emit('allocate', activeRackId, slot.num)"
          >
            <span>U{{ slot.num }}</span>
          </button>
          <button
            v-for="unit in placed"
            :key="unit.id"
            type="button"
            class="u-device"
            :class="unit.status === '预留' ? 'is-reserved' : 'is-used'"
            :style="{ gridRow: `${unit.rowStart} / span ${unit.span}` }"
            @click="detail = unit"
          >
            <strong>{{ shortName(unit.deviceName) }}</strong>
            <span>U{{ unit.uStart }}-{{ unit.end }}</span>
          </button>
        </div>
        <div class="elevation-foot">
          <span>U1 · 底部</span>
          <span>共 {{ emptySlots.length }} U 空闲</span>
        </div>
      </div>
    </div>
  </AsPanel>

  <div class="rack-bottom">
    <AsPanel title="容量概览" extra="已用功率字段未提供，不做估算">
      <AsChart :option="usageOption" :height="200" />
      <div class="power-row">
        <span>功率上限</span>
        <strong>{{ currentRack?.powerLimitKw ?? '—' }} kW</strong>
      </div>
      <div class="rack-ops">
        <NButton size="tiny" :disabled="!currentRack" @click="currentRack && emit('editRack', currentRack)">
          编辑机柜
        </NButton>
        <NButton size="tiny" :disabled="!currentRack" @click="currentRack && emit('deleteRack', currentRack)">
          删除机柜
        </NButton>
      </div>
    </AsPanel>
    <AsPanel title="U 位分配明细" extra="次要视图 · 释放操作需二次确认">
      <AsTable
        :rows="currentUnits"
        :columns="unitColumns"
        :search-keys="['deviceName', 'assetId']"
        search-placeholder="搜索设备 / 资产"
        :actions="['edit']"
        :action-labels="{ edit: '释放' }"
        :page-size="8"
        @edit="emit('release', $event)"
      />
    </AsPanel>
  </div>

  <NModal v-model:show="detailShow" preset="card" title="U 位占用详情" :style="modalStyle" :mask-closable="false">
    <template v-if="detail">
      <div class="detail-row">
        <span>设备</span>
        <strong>{{ detail.deviceName }}</strong>
      </div>
      <div class="detail-row">
        <span>资产 ID</span>
        <strong>{{ detail.assetId }}</strong>
      </div>
      <div class="detail-row">
        <span>U 位区间</span>
        <strong>U{{ detail.uStart }} - U{{ detail.uStart + detail.uCount - 1 }}（{{ detail.uCount }} U）</strong>
      </div>
      <div class="detail-row">
        <span>状态</span>
        {{ tagCell(detail.status, toneFrom(STATUS_TONE, detail.status)) }}
      </div>
    </template>
    <template #footer>
      <NButton size="small" @click="detail = null">关闭</NButton>
    </template>
  </NModal>
</template>

<!-- prettier-ignore -->
<style scoped>
.rack-layout { display: grid; grid-template-columns: 190px minmax(0, 1fr); gap: 16px; }
.rack-list { display: flex; flex-direction: column; gap: 6px; }
.rack-item { display: grid; grid-template-columns: 1fr auto; gap: 2px 8px; padding: 8px 10px; text-align: left; cursor: pointer; background: var(--surface-bg-color); border: 1px solid var(--line-color); border-radius: 6px; }
.rack-item.active { border-color: rgb(var(--primary-color)); }
.rack-code { font-size: 13px; font-weight: 600; color: var(--text-1); }
.rack-meta { font-size: 12px; color: var(--text-3); font-variant-numeric: tabular-nums; }
.rack-status { grid-column: 1 / -1; font-size: 11px; color: var(--text-3); }
.rack-status.on { color: rgb(var(--success-color)); }
.rack-none { font-size: 12px; color: var(--text-3); }
.elevation { min-width: 0; }
.rack-select { max-width: 280px; margin-bottom: 10px; }
.u-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2px; padding: 8px; background: var(--card-bg-color, var(--surface-bg-color)); border: 1px solid var(--line-color); border-radius: 6px; }
.u-empty, .u-device { display: flex; gap: 10px; align-items: center; justify-content: center; min-width: 0; padding: 0 10px; overflow: hidden; text-align: left; cursor: pointer; border: 1px dashed var(--line-color); border-radius: 3px; }
.u-empty { font-size: 11px; color: var(--text-3); background: transparent; }
.u-empty:hover { color: rgb(var(--primary-color)); border-color: rgb(var(--primary-color)); }
.u-device { flex-direction: column; gap: 0; border-style: solid; border-color: rgb(var(--primary-color)); background: color-mix(in srgb, rgb(var(--primary-color)) 10%, transparent); }
.u-device.is-reserved { border-color: rgb(var(--warning-color)); background: color-mix(in srgb, rgb(var(--warning-color)) 10%, transparent); }
.u-device strong { max-width: 100%; overflow: hidden; font-size: 11px; font-weight: 600; color: var(--text-1); white-space: nowrap; text-overflow: ellipsis; }
.u-device span { font-size: 10px; color: var(--text-3); font-variant-numeric: tabular-nums; }
.elevation-foot { display: flex; justify-content: space-between; margin-top: 6px; font-size: 11px; color: var(--text-3); }
.rack-bottom { display: grid; grid-template-columns: minmax(280px, 1fr) minmax(0, 2fr); gap: 16px; }
.power-row { display: flex; align-items: center; justify-content: space-between; padding-top: 10px; border-top: 1px solid var(--line-color); font-size: 12px; color: var(--text-2); }
.power-row strong { color: var(--text-1); font-variant-numeric: tabular-nums; }
.rack-ops { display: flex; gap: 8px; margin-top: 10px; }
.detail-row { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; font-size: 13px; color: var(--text-1); border-bottom: 1px solid var(--line-color); }
.detail-row > span { color: var(--text-3); }
@media (max-width: 1180px) { .rack-layout, .rack-bottom { grid-template-columns: minmax(0, 1fr); } }
</style>
