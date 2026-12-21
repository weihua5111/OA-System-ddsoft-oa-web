<script setup lang="ts">
// F1-IDC：IPAM 网段树与 16×16 地址矩阵，颜色区分地址状态。
// 依赖：AsPanel/AsTable/AsChart、chart-theme、f1-types。被依赖：idc.vue。
// 约束：未登记地址按空闲中性显示；超大网段只展示前 256 个地址并注明口径。
import { computed, ref, watch } from 'vue';
import { type DataTableColumns, NButton, NTree } from 'naive-ui';
import type { EChartsOption } from 'echarts';
import type { Ip, Subnet } from '../demo/f1-types';
import AsChart from './AsChart.vue';
import AsPanel from './AsPanel.vue';
import AsTable from './AsTable.vue';
import { type TagTone, numCell, tagCell, toneFrom } from './cell';
import { baseTooltip, useChartColors } from './chart-theme';

const props = defineProps<{ subnets: Subnet[]; ips: Ip[] }>();
const emit = defineEmits<{
  (e: 'addSubnet'): void;
  (e: 'editSubnet', row: Subnet): void;
  (e: 'deleteSubnet', row: Subnet): void;
  (e: 'addIp'): void;
  (e: 'editIp', row: Ip): void;
  (e: 'deleteIp', row: Ip): void;
}>();
defineOptions({ name: 'IpMatrix' });

const colors = useChartColors();
const activeId = ref('');
const selectedKeys = computed<string[]>(() => (activeId.value ? [activeId.value] : []));

watch(
  () => props.subnets,
  list => {
    if (!list.some(s => s.id === activeId.value)) activeId.value = list[0]?.id || '';
  },
  { immediate: true }
);

const STATUS_CODE: Record<string, string> = {
  空闲: 'FREE',
  已用: 'USED',
  预留: 'RESERVED',
  冲突: 'CONFLICT',
  FREE: 'FREE',
  USED: 'USED',
  RESERVED: 'RESERVED',
  CONFLICT: 'CONFLICT'
};
const STATUS_LABEL: Record<string, string> = { FREE: '空闲', USED: '已用', RESERVED: '预留', CONFLICT: '冲突' };
const CLASS_OF: Record<string, string> = { FREE: 'free', USED: 'used', RESERVED: 'reserved', CONFLICT: 'conflict' };
const STATUS_TONE: Record<string, TagTone> = { 空闲: 'default', 已用: 'success', 预留: 'info', 冲突: 'error' };
const legendItems = [
  { code: 'FREE', label: '空闲', cls: 'free' },
  { code: 'USED', label: '已用', cls: 'used' },
  { code: 'RESERVED', label: '预留', cls: 'reserved' },
  { code: 'CONFLICT', label: '冲突', cls: 'conflict' }
];

function codeOf(status: string): string {
  return STATUS_CODE[status] || 'FREE';
}

function ipToLong(ip: string): number {
  return ip.split('.').reduce((sum, part) => sum * 256 + (Number(part) || 0), 0);
}

function longToIp(value: number): string {
  return [
    Math.floor(value / 16777216) % 256,
    Math.floor(value / 65536) % 256,
    Math.floor(value / 256) % 256,
    value % 256
  ].join('.');
}

// 掩码用整数模运算求网络地址，避免位运算；超出 /24 的网段只取前 256 个地址
function baseOf(cidr: string): number {
  const [addr, bits] = cidr.split('/');
  const prefix = Math.min(32, Math.max(0, Number(bits || 24)));
  const size = 2 ** (32 - prefix);
  const value = ipToLong(addr || '0.0.0.0');
  return value - (value % size);
}

const activeSubnet = computed(() => props.subnets.find(s => s.id === activeId.value) || null);

const treeData = computed(() => {
  const groups = new Map<string, typeof props.subnets>();
  props.subnets.forEach(subnet => {
    const key = subnet.subnetCidr.split('.').slice(0, 2).join('.');
    const list = groups.get(key) || [];
    list.push(subnet);
    groups.set(key, list);
  });
  return [...groups.entries()].map(([key, list]) => ({
    label: `${key}.x.x`,
    key,
    children: list.map(s => ({ label: `${s.subnetCidr} · ${s.subnetName}`, key: s.id }))
  }));
});

function onSelect(keys: (string | number)[]): void {
  const picked = keys.find(k => props.subnets.some(s => s.id === String(k)));
  if (picked) activeId.value = String(picked);
}

const cells = computed(() => {
  const base = baseOf(activeSubnet.value?.subnetCidr || '0.0.0.0/24');
  const byIp = new Map(props.ips.filter(i => i.subnetId === activeId.value).map(i => [i.ip, i]));
  return Array.from({ length: 256 }, (_, index) => {
    const ip = longToIp(base + index);
    const row = byIp.get(ip);
    const code = row ? codeOf(row.status) : 'FREE';
    let tip = `${ip} · ${STATUS_LABEL[code]}`;
    if (row) {
      tip += row.bindAssetId ? ` · ${row.bindAssetId}` : '';
      tip += row.bindPort ? `/${row.bindPort}` : '';
    } else {
      tip += ' · 未登记';
    }
    return { ip, row, code, cls: CLASS_OF[code], unrecorded: !row, tip, octet: index % 256 };
  });
});

const stats = computed(() => {
  const rows = props.ips.filter(i => i.subnetId === activeId.value);
  const count = (code: string) => rows.filter(i => codeOf(i.status) === code).length;
  const used = count('USED');
  const reserved = count('RESERVED');
  const conflict = count('CONFLICT');
  return { used, reserved, conflict, free: count('FREE'), total: rows.length, occupied: used + reserved + conflict };
});

const ipColumns: DataTableColumns<Ip> = [
  { title: 'IP 地址', key: 'ip', width: 130, render: (r: Ip) => numCell(r.ip) },
  { title: 'MAC', key: 'mac', width: 150 },
  {
    title: '绑定',
    key: 'bindAssetId',
    width: 170,
    render: (r: Ip) => `${r.bindAssetId || '—'} ${r.bindPort ? `/ ${r.bindPort}` : ''}`
  },
  { title: '状态', key: 'status', width: 90, render: (r: Ip) => tagCell(r.status, toneFrom(STATUS_TONE, r.status)) }
];

const usageOption = computed<EChartsOption>(() => {
  const c = colors.value;
  const s = stats.value;
  const rate = s.total ? Math.round((s.occupied / s.total) * 100) : 0;
  return {
    tooltip: { trigger: 'item', ...baseTooltip(c), formatter: '{b}：{c} 个（{d}%）' },
    legend: { bottom: 0, itemWidth: 8, itemHeight: 8, textStyle: { color: c.text2, fontSize: 11 } },
    series: [
      {
        type: 'pie',
        radius: ['50%', '70%'],
        center: ['50%', '43%'],
        itemStyle: { borderColor: c.surface, borderWidth: 2 },
        label: { show: false },
        data: [
          { name: '已用', value: s.used, itemStyle: { color: c.success } },
          { name: '预留', value: s.reserved, itemStyle: { color: c.warning } },
          { name: '冲突', value: s.conflict, itemStyle: { color: c.error } },
          { name: '空闲', value: s.free, itemStyle: { color: c.line } }
        ].filter(d => d.value > 0)
      }
    ],
    graphic: [
      {
        type: 'text',
        left: 'center',
        top: '36%',
        style: { text: `${rate}%`, fontSize: 22, fontWeight: 600, fill: c.text1, textAlign: 'center' }
      },
      {
        type: 'text',
        left: 'center',
        top: '52%',
        style: { text: '地址占用率', fontSize: 11, fill: c.text3, textAlign: 'center' }
      }
    ]
  };
});
</script>

<template>
  <AsPanel
    title="IPAM 地址矩阵"
    :extra="`当前 ${activeSubnet?.subnetCidr || '—'} · VLAN ${activeSubnet?.vlanId ?? '—'} · 网关 ${activeSubnet?.gateway || '—'}`"
  >
    <div class="ipam-layout">
      <div class="cidr-tree">
        <div class="tree-head">
          <span>网段目录</span>
          <NButton size="tiny" @click="emit('addSubnet')">＋ 网段</NButton>
        </div>
        <NTree
          :data="treeData"
          :selected-keys="selectedKeys"
          :default-expand-all="true"
          block-line
          @update:selected-keys="onSelect"
        />
        <div v-if="activeSubnet" class="subnet-ops">
          <NButton size="tiny" @click="emit('editSubnet', activeSubnet)">编辑</NButton>
          <NButton size="tiny" @click="emit('deleteSubnet', activeSubnet)">删除</NButton>
        </div>
      </div>
      <div class="matrix-wrap">
        <div class="matrix-head">
          <strong>16 × 16 地址矩阵</strong>
          <span>悬停查看 IP 与绑定设备 · 点击已登记格编辑</span>
        </div>
        <div class="ip-grid">
          <button
            v-for="cell in cells"
            :key="cell.ip"
            type="button"
            class="ip-cell"
            :class="[cell.cls, { unrecorded: cell.unrecorded }]"
            :title="cell.tip"
            @click="cell.row ? emit('editIp', cell.row) : emit('addIp')"
          >
            <span>{{ cell.octet }}</span>
          </button>
        </div>
        <div class="legend">
          <span v-for="item in legendItems" :key="item.code">
            <i :class="item.cls" />
            {{ item.label }}
          </span>
          <span class="legend-note">浅色描边格为未登记地址，按空闲中性显示</span>
        </div>
      </div>
    </div>
  </AsPanel>

  <div class="ipam-bottom">
    <AsPanel title="网段使用率" extra="分母为已登记 IP 数，未登记地址不计入">
      <AsChart :option="usageOption" :height="200" />
      <div class="stat-row">
        <span>已登记 {{ stats.total }}</span>
        <span>已用 {{ stats.used }}</span>
        <span>冲突 {{ stats.conflict }}</span>
      </div>
    </AsPanel>
    <AsPanel title="IP 明细" extra="次要视图 · 仅当前网段">
      <AsTable
        :rows="props.ips.filter(i => i.subnetId === activeId)"
        :columns="ipColumns"
        :search-keys="['ip', 'mac', 'bindAssetId']"
        search-placeholder="搜索 IP / MAC / 资产"
        :actions="['view', 'edit']"
        :action-labels="{ view: '编辑', edit: '删除' }"
        :page-size="8"
        @view="emit('editIp', $event)"
        @edit="emit('deleteIp', $event)"
      >
        <template #toolbar>
          <NButton size="small" @click="emit('addIp')">＋ IP</NButton>
        </template>
      </AsTable>
    </AsPanel>
  </div>
</template>

<!-- prettier-ignore -->
<style scoped>
.ipam-layout { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 16px; }
.cidr-tree { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.tree-head { display: flex; align-items: center; justify-content: space-between; font-size: 12px; color: var(--text-2); }
.subnet-ops { display: flex; gap: 8px; }
.matrix-wrap { min-width: 0; }
.matrix-head { display: flex; justify-content: space-between; gap: 10px; margin-bottom: 8px; font-size: 12px; color: var(--text-3); }
.matrix-head strong { color: var(--text-1); font-size: 13px; }
.ip-grid { display: grid; grid-template-columns: repeat(16, minmax(0, 1fr)); gap: 3px; }
.ip-cell { display: grid; place-items: center; height: 24px; padding: 0; font-size: 10px; cursor: pointer; border: 1px solid transparent; border-radius: 3px; font-variant-numeric: tabular-nums; }
.ip-cell.free { color: var(--text-3); background: var(--hover-bg-color); }
.ip-cell.used { color: rgb(var(--success-color)); background: color-mix(in srgb, rgb(var(--success-color)) 14%, transparent); }
.ip-cell.reserved { color: rgb(var(--warning-color)); background: color-mix(in srgb, rgb(var(--warning-color)) 14%, transparent); }
.ip-cell.conflict { color: rgb(var(--error-color)); background: color-mix(in srgb, rgb(var(--error-color)) 14%, transparent); }
.ip-cell.unrecorded { border-style: dashed; border-color: var(--line-color); background: transparent; }
.ip-cell:hover { outline: 1px solid rgb(var(--primary-color)); }
.legend { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 10px; font-size: 11px; color: var(--text-3); }
.legend span { display: inline-flex; align-items: center; gap: 5px; }
.legend i { width: 9px; height: 9px; border-radius: 2px; }
.legend i.free { background: var(--hover-bg-color); }
.legend i.used { background: rgb(var(--success-color)); }
.legend i.reserved { background: rgb(var(--warning-color)); }
.legend i.conflict { background: rgb(var(--error-color)); }
.legend-note { margin-left: auto; }
.ipam-bottom { display: grid; grid-template-columns: minmax(280px, 1fr) minmax(0, 2fr); gap: 16px; }
.stat-row { display: flex; justify-content: space-between; padding-top: 10px; border-top: 1px solid var(--line-color); font-size: 12px; color: var(--text-2); font-variant-numeric: tabular-nums; }
@media (max-width: 1180px) { .ipam-layout, .ipam-bottom { grid-template-columns: minmax(0, 1fr); } }
</style>
