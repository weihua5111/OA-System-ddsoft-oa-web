<script setup lang="ts">
// F1-IDC：机柜 U 位 / IPAM / 端口线缆 / 拓扑四页签。拓扑画布自研 SVG 渲染与拖拽，不引入第三方图库。
// 依赖：AsPage/AsKpi/AsPanel/AsTable、demo/index、demo/f1-map、demo/source、service/api/asset、cell、各弹框。
// 被依赖：路由 /asset/idc。
// 约束：删除/释放 U 位/删连线均二次确认；后台态失败只置空，绝不拿演示种子冒充后台数据。
import { computed, h, onMounted, reactive, ref, watch } from 'vue';
import { type DataTableColumns, NButton, useDialog, useMessage } from 'naive-ui';
import {
  getCablePage,
  getIpPage,
  getPortPage,
  getRackPage,
  getRackUnits,
  getSubnetPage,
  getTopoData,
  removeCable,
  removeIp,
  removePort,
  removeRack,
  removeRackUnit,
  removeSubnet,
  removeTopoEdge,
  saveTopoNode
} from '@/service/api/asset';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import CableModal from './components/CableModal.vue';
import IpModal from './components/IpModal.vue';
import PortModal from './components/PortModal.vue';
import RackModal from './components/RackModal.vue';
import RackUnitModal from './components/RackUnitModal.vue';
import SubnetModal from './components/SubnetModal.vue';
import TopoCanvas from './components/TopoCanvas.vue';
import TopoEdgeModal from './components/TopoEdgeModal.vue';
import { type TagTone, numCell, tagCell, toneFrom, twoLineCell } from './components/cell';
import { db } from './demo';
import {
  mapCableVO,
  mapIpVO,
  mapPortVO,
  mapRackUnitVO,
  mapRackVO,
  mapSubnetVO,
  mapTopoEdgeVO,
  mapTopoNodeVO
} from './demo/f1-map';
import { isBackendMode } from './demo/source';
import type { Cable, Ip, Port, Rack, RackUnit, Subnet, TopoEdge, TopoNode } from './demo/f1-types';

defineOptions({ name: 'AssetIdc' });

const message = useMessage();
const dialog = useDialog();
const activeTab = ref('rack');

const backendRacks = ref<Rack[]>([]);
const backendUnits = ref<RackUnit[]>([]);
const backendSubnets = ref<Subnet[]>([]);
const backendIps = ref<Ip[]>([]);
const backendPorts = ref<Port[]>([]);
const backendCables = ref<Cable[]>([]);
const backendNodes = ref<TopoNode[]>([]);
const backendEdges = ref<TopoEdge[]>([]);

const rackRows = computed(() => (isBackendMode() ? backendRacks.value : db.racks));
const subnetRows = computed(() => (isBackendMode() ? backendSubnets.value : db.subnets));
const ipRows = computed(() => (isBackendMode() ? backendIps.value : db.ips));
const portRows = computed(() => (isBackendMode() ? backendPorts.value : db.ports));
const cableRows = computed(() => (isBackendMode() ? backendCables.value : db.cables));
const nodes = computed(() => (isBackendMode() ? backendNodes.value : db.topoNodes));
const edges = computed(() => (isBackendMode() ? backendEdges.value : db.topoEdges));

const editor = reactive({
  rack: { show: false, mode: 'add' as 'add' | 'edit', row: null as Rack | null },
  unit: { show: false, rackId: '' },
  subnet: { show: false, mode: 'add' as 'add' | 'edit', row: null as Subnet | null },
  ip: { show: false, mode: 'add' as 'add' | 'edit', row: null as Ip | null },
  port: { show: false, mode: 'add' as 'add' | 'edit', row: null as Port | null },
  cable: { show: false, mode: 'add' as 'add' | 'edit', row: null as Cable | null },
  edge: { show: false }
});

async function loadAll(): Promise<void> {
  if (!isBackendMode()) return;
  const [racks, subnets, ips, ports, cables, topo] = await Promise.allSettled([
    getRackPage({ pageNum: 1, pageSize: 200 }),
    getSubnetPage({ pageNum: 1, pageSize: 200 }),
    getIpPage({ pageNum: 1, pageSize: 200 }),
    getPortPage({ pageNum: 1, pageSize: 200 }),
    getCablePage({ pageNum: 1, pageSize: 200 }),
    getTopoData()
  ]);
  backendRacks.value = racks.status === 'fulfilled' ? racks.value.rows.map(mapRackVO) : [];
  backendSubnets.value = subnets.status === 'fulfilled' ? subnets.value.rows.map(mapSubnetVO) : [];
  backendIps.value = ips.status === 'fulfilled' ? ips.value.rows.map(mapIpVO) : [];
  backendPorts.value = ports.status === 'fulfilled' ? ports.value.rows.map(mapPortVO) : [];
  backendCables.value = cables.status === 'fulfilled' ? cables.value.rows.map(mapCableVO) : [];
  backendNodes.value = topo.status === 'fulfilled' ? (topo.value.nodes ?? []).map(mapTopoNodeVO) : [];
  backendEdges.value = topo.status === 'fulfilled' ? (topo.value.edges ?? []).map(mapTopoEdgeVO) : [];
}

onMounted(loadAll);
watch(isBackendMode, loadAll);

const activeRack = ref<Rack | null>(null);
const unitShow = ref(false);
const unitRows = computed(() =>
  isBackendMode() ? backendUnits.value : db.rackUnits.filter(u => u.rackId === activeRack.value?.id)
);

async function openUnits(row: Rack): Promise<void> {
  activeRack.value = row;
  if (isBackendMode()) {
    try {
      backendUnits.value = (await getRackUnits(row.id)).map(mapRackUnitVO);
    } catch {
      backendUnits.value = [];
    }
  }
  unitShow.value = true;
}

function openRack(mode: 'add' | 'edit', row?: Rack): void {
  editor.rack.mode = mode;
  editor.rack.row = row ?? null;
  editor.rack.show = true;
}
function openSubnet(mode: 'add' | 'edit', row?: Subnet): void {
  editor.subnet.mode = mode;
  editor.subnet.row = row ?? null;
  editor.subnet.show = true;
}
function openIp(mode: 'add' | 'edit', row?: Ip): void {
  editor.ip.mode = mode;
  editor.ip.row = row ?? null;
  editor.ip.show = true;
}
function openPort(mode: 'add' | 'edit', row?: Port): void {
  editor.port.mode = mode;
  editor.port.row = row ?? null;
  editor.port.show = true;
}
function openCable(mode: 'add' | 'edit', row?: Cable): void {
  editor.cable.mode = mode;
  editor.cable.row = row ?? null;
  editor.cable.show = true;
}

function addCurrent(): void {
  if (activeTab.value === 'rack') openRack('add');
  else if (activeTab.value === 'subnet') openSubnet('add');
  else if (activeTab.value === 'ip') openIp('add');
  else if (activeTab.value === 'port') openPort('add');
  else if (activeTab.value === 'cable') openCable('add');
  else editor.edge.show = true;
}

async function reloadUnits(): Promise<void> {
  if (activeRack.value) await openUnits(activeRack.value);
}

function confirmDelete(name: string, action: () => Promise<void>): void {
  dialog.warning({
    title: '删除确认',
    content: `确认删除「${name}」？删除后不可恢复，请确认无在用关联。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: action
  });
}

function applyDemoDelete(list: { id: string }[], id: string): void {
  const index = list.findIndex(row => row.id === id);
  if (index >= 0) list.splice(index, 1);
}

function deleteRack(row: Rack): void {
  confirmDelete(row.rackName, async () => {
    if (isBackendMode()) {
      try {
        await removeRack(row.id);
      } catch {
        return;
      }
    } else {
      applyDemoDelete(db.racks, row.id);
    }
    message.success(isBackendMode() ? '机柜已删除（已同步后台）' : '机柜已删除（演示数据仅存于当前会话）');
    await loadAll();
  });
}
function deleteSubnet(row: Subnet): void {
  confirmDelete(row.subnetName, async () => {
    if (isBackendMode()) {
      try {
        await removeSubnet(row.id);
      } catch {
        return;
      }
    } else {
      applyDemoDelete(db.subnets, row.id);
    }
    message.success(isBackendMode() ? '网段已删除（已同步后台）' : '网段已删除（演示数据仅存于当前会话）');
    await loadAll();
  });
}
function deleteIp(row: Ip): void {
  confirmDelete(row.ip, async () => {
    if (isBackendMode()) {
      try {
        await removeIp(row.id);
      } catch {
        return;
      }
    } else {
      applyDemoDelete(db.ips, row.id);
    }
    message.success(isBackendMode() ? 'IP 已删除（已同步后台）' : 'IP 已删除（演示数据仅存于当前会话）');
    await loadAll();
  });
}
function deletePort(row: Port): void {
  confirmDelete(`${row.assetId} · ${row.portName}`, async () => {
    if (isBackendMode()) {
      try {
        await removePort(row.id);
      } catch {
        return;
      }
    } else {
      applyDemoDelete(db.ports, row.id);
    }
    message.success(isBackendMode() ? '端口已删除（已同步后台）' : '端口已删除（演示数据仅存于当前会话）');
    await loadAll();
  });
}
function deleteCable(row: Cable): void {
  confirmDelete(`${row.fromPortId} → ${row.toPortId}`, async () => {
    if (isBackendMode()) {
      try {
        await removeCable(row.id);
      } catch {
        return;
      }
    } else {
      applyDemoDelete(db.cables, row.id);
    }
    message.success(isBackendMode() ? '线缆已删除（已同步后台）' : '线缆已删除（演示数据仅存于当前会话）');
    await loadAll();
  });
}
function releaseUnit(row: RackUnit): void {
  confirmDelete(`${row.deviceName} 占用的 U${row.uStart}-${row.uStart + row.uCount - 1}`, async () => {
    if (isBackendMode()) {
      try {
        await removeRackUnit(row.id);
      } catch {
        return;
      }
    } else {
      applyDemoDelete(db.rackUnits, row.id);
      const rack = db.racks.find(r => r.id === row.rackId);
      if (rack) rack.usedU = Math.max(0, rack.usedU - row.uCount);
    }
    message.success(isBackendMode() ? 'U 位已释放（已同步后台）' : 'U 位已释放（演示数据仅存于当前会话）');
    await reloadUnits();
  });
}
function deleteEdge(row: TopoEdge): void {
  confirmDelete(`${row.fromAssetId} → ${row.toAssetId}`, async () => {
    if (isBackendMode()) {
      try {
        await removeTopoEdge(row.id);
      } catch {
        return;
      }
    } else {
      applyDemoDelete(db.topoEdges, row.id);
    }
    message.success(isBackendMode() ? '连线已删除（已同步后台）' : '连线已删除（演示数据仅存于当前会话）');
    await loadAll();
  });
}

const stateTone: Record<string, TagTone> = {
  在线: 'success',
  离线: 'default',
  维护: 'warning',
  启用: 'success',
  停用: 'default',
  空闲: 'default',
  已用: 'success',
  预留: 'info',
  冲突: 'error',
  已连接: 'success',
  故障: 'error',
  在用: 'success',
  闲置: 'default',
  已占用: 'info'
};

const rackColumns: DataTableColumns<Rack> = [
  { title: '机柜', key: 'rackCode', width: 190, render: (r: Rack) => twoLineCell(r.rackName, r.rackCode) },
  { title: '位置', key: 'locationId', width: 130 },
  {
    title: 'U 位使用',
    key: 'usedU',
    width: 110,
    render: (r: Rack) => numCell(`${r.usedU}/${r.uTotal}`)
  },
  { title: '功率上限', key: 'powerLimitKw', width: 100, render: (r: Rack) => `${r.powerLimitKw} kW` },
  { title: '状态', key: 'status', width: 90, render: (r: Rack) => tagCell(r.status, toneFrom(stateTone, r.status)) },
  {
    title: '',
    key: '__units',
    width: 64,
    render: (r: Rack) =>
      h(NButton, { size: 'tiny', text: true, type: 'primary', onClick: () => openUnits(r) }, { default: () => 'U 位' })
  }
];
const unitColumns: DataTableColumns<RackUnit> = [
  {
    title: 'U 位区间',
    key: 'uStart',
    width: 120,
    render: (r: RackUnit) => `U${r.uStart} - U${r.uStart + r.uCount - 1}`
  },
  { title: '设备', key: 'deviceName', minWidth: 180 },
  { title: '资产 ID', key: 'assetId', width: 170 },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: (r: RackUnit) => tagCell(r.status, toneFrom(stateTone, r.status))
  },
  {
    title: '操作',
    key: '__release',
    width: 72,
    render: (r: RackUnit) =>
      h(
        NButton,
        { size: 'tiny', text: true, type: 'primary', onClick: () => releaseUnit(r) },
        { default: () => '释放' }
      )
  }
];
const subnetColumns: DataTableColumns<Subnet> = [
  { title: '网段', key: 'subnetCidr', width: 190, render: (r: Subnet) => twoLineCell(r.subnetCidr, r.subnetName) },
  { title: '网关', key: 'gateway', width: 140 },
  { title: 'VLAN', key: 'vlanId', width: 80, render: (r: Subnet) => numCell(r.vlanId) },
  { title: '版本', key: 'ipVersion', width: 80 },
  { title: '状态', key: 'status', width: 90, render: (r: Subnet) => tagCell(r.status, toneFrom(stateTone, r.status)) }
];
const ipColumns: DataTableColumns<Ip> = [
  { title: 'IP 地址', key: 'ip', width: 140, render: (r: Ip) => numCell(r.ip) },
  { title: '网段 ID', key: 'subnetId', width: 90 },
  { title: 'MAC', key: 'mac', width: 160 },
  {
    title: '绑定',
    key: 'bindAssetId',
    width: 190,
    render: (r: Ip) => `${r.bindAssetId || '—'} ${r.bindPort ? `/ ${r.bindPort}` : ''}`
  },
  {
    title: '主 IP',
    key: 'isPrimary',
    width: 80,
    render: (r: Ip) => tagCell(r.isPrimary ? '主' : '备', r.isPrimary ? 'info' : 'default')
  },
  { title: '状态', key: 'status', width: 90, render: (r: Ip) => tagCell(r.status, toneFrom(stateTone, r.status)) }
];
const portColumns: DataTableColumns<Port> = [
  { title: '资产 ID', key: 'assetId', width: 170 },
  { title: '端口名', key: 'portName', width: 100 },
  { title: '类型', key: 'portType', width: 90 },
  { title: '速率', key: 'speed', width: 80 },
  { title: 'MAC', key: 'mac', width: 160 },
  { title: '状态', key: 'status', width: 90, render: (r: Port) => tagCell(r.status, toneFrom(stateTone, r.status)) }
];
const cableColumns: DataTableColumns<Cable> = [
  { title: '连接', key: 'fromPortId', width: 180, render: (r: Cable) => `${r.fromPortId} → ${r.toPortId}` },
  { title: '类型', key: 'cableType', width: 100 },
  { title: '长度', key: 'lengthM', width: 90, render: (r: Cable) => `${r.lengthM} m` },
  { title: '状态', key: 'status', width: 90, render: (r: Cable) => tagCell(r.status, toneFrom(stateTone, r.status)) }
];
const totalU = computed(() => rackRows.value.reduce((sum, r) => sum + r.uTotal, 0));
const usedU = computed(() => rackRows.value.reduce((sum, r) => sum + r.usedU, 0));
const conflictIps = computed(() => ipRows.value.filter(i => i.status === '冲突').length);
const usedCables = computed(() => cableRows.value.filter(c => c.status === '在用').length);

/* 画布拖拽只在松手时落库，避免拖动过程反复打接口 */
async function onNodeSave(node: TopoNode): Promise<void> {
  if (!isBackendMode()) {
    message.success('节点坐标已保存（演示数据仅存于当前会话）');
    return;
  }
  try {
    await saveTopoNode({
      id: node.id,
      assetId: node.assetId,
      posX: Math.round(node.posX),
      posY: Math.round(node.posY)
    });
    message.success('节点坐标已保存（已同步后台）');
  } catch {
    // 请求层已原样弹出后端错误
  }
}
</script>

<template>
  <AsPage
    title="IDC 机房资产"
    desc="机柜 U 位占用校验 / IPAM 网段与地址 / 端口线缆台账 / 自研拓扑画布；拓扑坐标持久化在应用层，删除资产不级联删边。"
  >
    <template #actions>
      <NButton size="small" type="primary" @click="addCurrent">＋ 新增</NButton>
    </template>

    <div class="kpi-grid">
      <AsKpi label="机柜总数" :value="rackRows.length" sub="在册机柜" icon="mdi:server-rack" tone="primary" />
      <AsKpi
        label="U 位使用率"
        :value="totalU ? Math.round((usedU / totalU) * 100) : 0"
        unit="%"
        sub="按已占用 U 数汇总"
        icon="mdi:view-grid"
        tone="info"
      />
      <AsKpi label="IP 冲突" :value="conflictIps" sub="同网段重复地址" icon="mdi:ip-network" tone="danger" />
      <AsKpi label="在用线缆" :value="usedCables" sub="已连接端口链路" icon="mdi:cable-data" tone="success" />
    </div>

    <AsPanel
      title="IDC 三赛道数据"
      :extra="`机柜 ${rackRows.length} · 网段 ${subnetRows.length} · IP ${ipRows.length} · 端口 ${portRows.length} · 线缆 ${cableRows.length}`"
    >
      <NTabs v-model:value="activeTab" type="line" size="small">
        <NTabPane name="rack" tab="机柜 U 位">
          <AsTable
            :rows="rackRows"
            :columns="rackColumns"
            :search-keys="['rackCode', 'rackName', 'locationId']"
            search-placeholder="搜索机柜 / 位置"
            :filters="[
              { key: 'status', label: '状态', options: ['在线', '离线', '维护'].map(v => ({ label: v, value: v })) }
            ]"
            :actions="['view', 'edit']"
            :action-labels="{ view: '编辑', edit: '删除' }"
            :page-size="10"
            @view="openRack('edit', $event)"
            @edit="deleteRack"
          >
            <template #toolbar>
              <NButton size="small" @click="openRack('add')">＋ 机柜</NButton>
            </template>
          </AsTable>
        </NTabPane>

        <NTabPane name="subnet" tab="IPAM 网段">
          <AsTable
            :rows="subnetRows"
            :columns="subnetColumns"
            :search-keys="['subnetCidr', 'subnetName', 'gateway']"
            search-placeholder="搜索网段 / 网关"
            :actions="['view', 'edit']"
            :action-labels="{ view: '编辑', edit: '删除' }"
            :page-size="10"
            @view="openSubnet('edit', $event)"
            @edit="deleteSubnet"
          >
            <template #toolbar>
              <NButton size="small" @click="openSubnet('add')">＋ 网段</NButton>
            </template>
          </AsTable>
          <div class="sub-section">IP 地址台账</div>
          <AsTable
            :rows="ipRows"
            :columns="ipColumns"
            :search-keys="['ip', 'mac', 'bindAssetId']"
            search-placeholder="搜索 IP / MAC / 资产"
            :filters="[
              {
                key: 'status',
                label: '状态',
                options: ['空闲', '已用', '预留', '冲突'].map(v => ({ label: v, value: v }))
              }
            ]"
            :actions="['view', 'edit']"
            :action-labels="{ view: '编辑', edit: '删除' }"
            :page-size="10"
            @view="openIp('edit', $event)"
            @edit="deleteIp"
          >
            <template #toolbar>
              <NButton size="small" @click="openIp('add')">＋ IP</NButton>
            </template>
          </AsTable>
        </NTabPane>

        <NTabPane name="port" tab="端口线缆">
          <AsTable
            :rows="portRows"
            :columns="portColumns"
            :search-keys="['assetId', 'portName', 'mac']"
            search-placeholder="搜索资产 / 端口 / MAC"
            :actions="['view', 'edit']"
            :action-labels="{ view: '编辑', edit: '删除' }"
            :page-size="10"
            @view="openPort('edit', $event)"
            @edit="deletePort"
          >
            <template #toolbar>
              <NButton size="small" @click="openPort('add')">＋ 端口</NButton>
            </template>
          </AsTable>
          <div class="sub-section">线缆台账</div>
          <AsTable
            :rows="cableRows"
            :columns="cableColumns"
            :search-keys="['fromPortId', 'toPortId', 'cableType']"
            search-placeholder="搜索端口 / 线缆类型"
            :actions="['view', 'edit']"
            :action-labels="{ view: '编辑', edit: '删除' }"
            :page-size="10"
            @view="openCable('edit', $event)"
            @edit="deleteCable"
          >
            <template #toolbar>
              <NButton size="small" @click="openCable('add')">＋ 线缆</NButton>
            </template>
          </AsTable>
        </NTabPane>

        <NTabPane name="topo" tab="网络拓扑">
          <TopoCanvas
            :nodes="nodes"
            :edges="edges"
            @add="editor.edge.show = true"
            @save-node="onNodeSave"
            @delete-edge="deleteEdge"
          />
        </NTabPane>
      </NTabs>
    </AsPanel>

    <RackModal v-model:show="editor.rack.show" :mode="editor.rack.mode" :record="editor.rack.row" @saved="loadAll" />
    <RackUnitModal
      v-model:show="editor.unit.show"
      :racks="rackRows"
      :default-rack-id="editor.unit.rackId"
      @saved="reloadUnits"
    />
    <SubnetModal
      v-model:show="editor.subnet.show"
      :mode="editor.subnet.mode"
      :record="editor.subnet.row"
      @saved="loadAll"
    />
    <IpModal
      v-model:show="editor.ip.show"
      :mode="editor.ip.mode"
      :record="editor.ip.row"
      :subnets="subnetRows"
      @saved="loadAll"
    />
    <PortModal v-model:show="editor.port.show" :mode="editor.port.mode" :record="editor.port.row" @saved="loadAll" />
    <CableModal
      v-model:show="editor.cable.show"
      :mode="editor.cable.mode"
      :record="editor.cable.row"
      :ports="portRows"
      @saved="loadAll"
    />
    <TopoEdgeModal v-model:show="editor.edge.show" :nodes="nodes" @saved="loadAll" />

    <NDrawer v-model:show="unitShow" :width="620" placement="right">
      <NDrawerContent :title="`U 位占用 · ${activeRack?.rackName ?? ''}`" closable>
        <NDataTable size="small" :bordered="false" :columns="unitColumns" :data="unitRows" row-key="id" />
        <NEmpty v-if="!unitRows.length" description="该机柜暂无 U 位占用" size="small" />
        <template #footer>
          <NSpace>
            <NButton
              size="small"
              type="primary"
              @click="
                editor.unit.rackId = activeRack?.id ?? '';
                editor.unit.show = true;
              "
            >
              ＋ 占用 U 位
            </NButton>
            <NButton size="small" @click="openRack('edit', activeRack!)">编辑机柜</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AsPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}
.sub-section {
  margin: 16px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-2);
}
</style>
