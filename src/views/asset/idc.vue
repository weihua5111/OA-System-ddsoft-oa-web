<script setup lang="ts">
// F1-IDC：四页签编排与双态数据桥接，领域视图由 RackElevation/IpMatrix/PortPanel/TopoCanvas 承担。
// 依赖：AsPage/AsKpi/各领域组件、demo 映射、API、弹框组件。被依赖：路由 /asset/idc。
// 约束：后台态失败一律置空；删除/释放/删连线二次确认；表格下沉为次要视图。
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { NButton, useDialog, useMessage } from 'naive-ui';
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
import CableModal from './components/CableModal.vue';
import IpMatrix from './components/IpMatrix.vue';
import IpModal from './components/IpModal.vue';
import PortModal from './components/PortModal.vue';
import PortPanel from './components/PortPanel.vue';
import RackElevation from './components/RackElevation.vue';
import RackModal from './components/RackModal.vue';
import RackUnitModal from './components/RackUnitModal.vue';
import SubnetModal from './components/SubnetModal.vue';
import TopoCanvas from './components/TopoCanvas.vue';
import TopoEdgeModal from './components/TopoEdgeModal.vue';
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
// 演示态直接读 db，后台态只读接口回填；失败置空，绝不拿种子冒充后台数据
const rackRows = computed(() => (isBackendMode() ? backendRacks.value : db.racks));
const subnetRows = computed(() => (isBackendMode() ? backendSubnets.value : db.subnets));
const ipRows = computed(() => (isBackendMode() ? backendIps.value : db.ips));
const portRows = computed(() => (isBackendMode() ? backendPorts.value : db.ports));
const cableRows = computed(() => (isBackendMode() ? backendCables.value : db.cables));
const nodes = computed(() => (isBackendMode() ? backendNodes.value : db.topoNodes));
const edges = computed(() => (isBackendMode() ? backendEdges.value : db.topoEdges));
type Mode = 'add' | 'edit';
const editor = reactive({
  rack: { show: false, mode: 'add' as Mode, row: null as Rack | null },
  unit: { show: false, rackId: '' },
  subnet: { show: false, mode: 'add' as Mode, row: null as Subnet | null },
  ip: { show: false, mode: 'add' as Mode, row: null as Ip | null },
  port: { show: false, mode: 'add' as Mode, row: null as Port | null },
  cable: { show: false, mode: 'add' as Mode, row: null as Cable | null },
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
  // U 位明细依赖机柜列表，逐柜拉取；单柜失败不影响其它机柜
  const results = await Promise.allSettled(backendRacks.value.map(rack => getRackUnits(rack.id)));
  backendUnits.value = results.flatMap(result =>
    result.status === 'fulfilled' ? result.value.map(mapRackUnitVO) : []
  );
}
onMounted(loadAll);
watch(isBackendMode, loadAll);
function open(key: 'rack' | 'subnet' | 'ip' | 'port' | 'cable', mode: Mode, row?: unknown): void {
  const target = editor[key] as { show: boolean; mode: Mode; row: unknown };
  Object.assign(target, { show: true, mode, row: row ?? null });
}
function addCurrent(): void {
  if (activeTab.value === 'rack') open('rack', 'add');
  else if (activeTab.value === 'subnet') open('subnet', 'add');
  else if (activeTab.value === 'port') open('port', 'add');
  else editor.edge.show = true;
}
const allocateUnit = (rackId: string): void => {
  editor.unit.rackId = rackId;
  editor.unit.show = true;
};
type DeleteKind = 'rack' | 'subnet' | 'ip' | 'port' | 'cable' | 'edge';
const DEMO = { rack: db.racks, subnet: db.subnets, ip: db.ips, port: db.ports, cable: db.cables, edge: db.topoEdges };
async function callRemove(kind: DeleteKind, id: string): Promise<void> {
  if (kind === 'rack') await removeRack(id);
  else if (kind === 'subnet') await removeSubnet(id);
  else if (kind === 'ip') await removeIp(id);
  else if (kind === 'port') await removePort(id);
  else if (kind === 'cable') await removeCable(id);
  else await removeTopoEdge(id);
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
function removeRow(kind: DeleteKind, id: string, name: string): void {
  confirmDelete(name, async () => {
    try {
      if (isBackendMode()) await callRemove(kind, id);
      else {
        const list = DEMO[kind];
        const index = list.findIndex(row => row.id === id);
        if (index >= 0) list.splice(index, 1);
      }
    } catch {
      return;
    }
    const scope = isBackendMode() ? '已同步后台' : '演示数据仅存于当前会话';
    message.success(`${name} 已删除（${scope}）`);
    await loadAll();
  });
}
function releaseUnit(row: RackUnit): void {
  confirmDelete(`${row.deviceName} 占用的 U${row.uStart}-${row.uStart + row.uCount - 1}`, async () => {
    try {
      if (isBackendMode()) await removeRackUnit(row.id);
      else {
        const index = db.rackUnits.findIndex(unit => unit.id === row.id);
        if (index >= 0) db.rackUnits.splice(index, 1);
        const rack = db.racks.find(item => item.id === row.rackId);
        if (rack) rack.usedU = Math.max(0, rack.usedU - row.uCount);
      }
    } catch {
      return;
    }
    message.success(isBackendMode() ? 'U 位已释放（已同步后台）' : 'U 位已释放（演示数据仅存于当前会话）');
    await loadAll();
  });
}
async function onNodeSave(node: TopoNode): Promise<void> {
  const target = isBackendMode()
    ? backendNodes.value.find(n => n.id === node.id)
    : db.topoNodes.find(n => n.id === node.id);
  if (target) Object.assign(target, { posX: node.posX, posY: node.posY });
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
const totalU = computed(() => rackRows.value.reduce((sum, rack) => sum + rack.uTotal, 0));
const usedU = computed(() => rackRows.value.reduce((sum, rack) => sum + rack.usedU, 0));
const conflictIps = computed(() => ipRows.value.filter(ip => ip.status === '冲突').length);
const usedCables = computed(() => cableRows.value.filter(cable => cable.status === '在用').length);
</script>

<template>
  <AsPage
    title="IDC 机房资产"
    desc="机柜 U 位立面 / IPAM 地址矩阵 / 设备端口面板 / 分层网络拓扑；领域视图为主，台账表格下沉为次要视图。"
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
    <NTabs v-model:value="activeTab" type="line" size="small" class="idc-tabs">
      <NTabPane name="rack" tab="机柜 U 位">
        <RackElevation
          :racks="rackRows"
          :units="isBackendMode() ? backendUnits : db.rackUnits"
          @allocate="allocateUnit"
          @release="releaseUnit"
          @edit-rack="open('rack', 'edit', $event)"
          @delete-rack="removeRow('rack', $event.id, $event.rackName)"
        />
      </NTabPane>
      <NTabPane name="subnet" tab="IPAM 网段">
        <IpMatrix
          :subnets="subnetRows"
          :ips="ipRows"
          @add-subnet="open('subnet', 'add')"
          @edit-subnet="open('subnet', 'edit', $event)"
          @delete-subnet="removeRow('subnet', $event.id, $event.subnetName)"
          @add-ip="open('ip', 'add')"
          @edit-ip="open('ip', 'edit', $event)"
          @delete-ip="removeRow('ip', $event.id, $event.ip)"
        />
      </NTabPane>
      <NTabPane name="port" tab="端口线缆">
        <PortPanel
          :ports="portRows"
          :cables="cableRows"
          @add-port="open('port', 'add')"
          @edit-port="open('port', 'edit', $event)"
          @delete-port="removeRow('port', $event.id, `${$event.assetId} · ${$event.portName}`)"
          @add-cable="open('cable', 'add')"
          @edit-cable="open('cable', 'edit', $event)"
          @delete-cable="removeRow('cable', $event.id, `${$event.fromPortId} → ${$event.toPortId}`)"
        />
      </NTabPane>
      <NTabPane name="topo" tab="网络拓扑">
        <TopoCanvas
          :nodes="nodes"
          :edges="edges"
          @add="editor.edge.show = true"
          @save-node="onNodeSave"
          @delete-edge="removeRow('edge', $event.id, `${$event.fromAssetId} → ${$event.toAssetId}`)"
        />
      </NTabPane>
    </NTabs>
    <RackModal v-model:show="editor.rack.show" :mode="editor.rack.mode" :record="editor.rack.row" @saved="loadAll" />
    <RackUnitModal
      v-model:show="editor.unit.show"
      :racks="rackRows"
      :default-rack-id="editor.unit.rackId"
      @saved="loadAll"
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
  </AsPage>
</template>

<!-- prettier-ignore -->
<style scoped>
.kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; }
/* 页签内容区的面板/栅格统一垂直间距，避免上下面板贴在一起 */
.idc-tabs :deep(.n-tab-pane) { display: flex; flex-direction: column; gap: 16px; }
</style>
