<script setup lang="ts">
// 网络与连接：端口 / 线缆 / IPAM / 拓扑，复用纯展示组件（PortPanel/IpMatrix/TopoCanvas），写操作直连真实后端。
// 依赖：@/service/api/asset（IDC 端点）、use-dcim-data（loadNetwork）、DcimFormModal。
// 约束：端口/线缆/网段/IP/连线统一维护在 fe_asset_port/cable/ip_subnet/ip_addr/topo_*；删除均二次确认。
import { computed, reactive, ref } from 'vue';
import { NButton, NEmpty, NTab, NTabs, useDialog, useMessage } from 'naive-ui';
import {
  addCable,
  addIp,
  addPort,
  addSubnet,
  addTopoEdge,
  removeCable,
  removeIp,
  removePort,
  removeSubnet,
  removeTopoEdge,
  saveTopoNode,
  updateCable,
  updateIp,
  updatePort,
  updateSubnet
} from '@/service/api/asset';
import type { Cable, Ip, Port, Subnet, TopoEdge, TopoNode } from '../demo/f1-types';
import AsChart from '../components/AsChart.vue';
import AsPanel from '../components/AsPanel.vue';
import IpMatrix from '../components/IpMatrix.vue';
import PortPanel from '../components/PortPanel.vue';
import TopoCanvas from '../components/TopoCanvas.vue';
import { useDcimNetworkCharts } from './dcim-network-charts';
import DcimFormModal from './DcimFormModal.vue';
import { CABLE_TYPE_OPTIONS, type FormField, IP_VERSION_OPTIONS, PORT_TYPE_OPTIONS } from './dcim-model';
import { blockDcimDemoWrite, dcimState, loadNetwork, reloadScope } from './use-dcim-data';

defineOptions({ name: 'DcimNetwork' });

const { portStatusOption, portUseOption, ipSegmentOption, topoOption } = useDcimNetworkCharts();

const message = useMessage();
const dialog = useDialog();
const netTab = ref<'port' | 'ipam' | 'topo'>('port');

type Kind = 'port' | 'cable' | 'subnet' | 'ip' | 'edge';
const modal = reactive<{ show: boolean; kind: Kind; mode: 'add' | 'edit'; saving: boolean; id: string }>({
  show: false,
  kind: 'port',
  mode: 'add',
  saving: false,
  id: ''
});
const formModel = ref<Record<string, any>>({});

const deviceOptions = computed(() =>
  dcimState.devices.map(d => ({ label: `${d.name || '设备'}（${d.code || d.id}）`, value: d.id || '' }))
);
const portOptions = computed(() => dcimState.ports.map(p => ({ label: `${p.assetId} · ${p.portName}`, value: p.id })));
const subnetOptions = computed(() =>
  dcimState.subnets.map(s => ({ label: `${s.subnetCidr} · ${s.subnetName}`, value: s.id }))
);
const topoNodeOptions = computed(() => {
  const fromTopo = dcimState.topoNodes.map(n => ({ label: `${n.assetName}（${n.assetId}）`, value: n.assetId }));
  if (fromTopo.length) return fromTopo;
  return dcimState.devices.map(d => ({ label: `${d.name || '设备'}（${d.id}）`, value: d.id || '' }));
});

const fields = computed<FormField[]>(() => {
  if (modal.kind === 'port') {
    return [
      { key: 'assetId', label: '所属设备', type: 'select', required: true, options: deviceOptions.value },
      { key: 'portName', label: '端口名', required: true, placeholder: '如：GE1/0/1' },
      { key: 'portType', label: '端口类型', type: 'select', required: true, options: PORT_TYPE_OPTIONS },
      { key: 'speed', label: '速率', placeholder: '如：10G' },
      { key: 'mac', label: 'MAC 地址', span: 2 }
    ];
  }
  if (modal.kind === 'cable') {
    return [
      { key: 'fromPortId', label: '起点端口', type: 'select', required: true, options: portOptions.value },
      { key: 'toPortId', label: '终点端口', type: 'select', required: true, options: portOptions.value },
      { key: 'cableType', label: '线缆类型', type: 'select', required: true, options: CABLE_TYPE_OPTIONS },
      { key: 'lengthM', label: '长度（米）', type: 'number', min: 0, step: 0.5 }
    ];
  }
  if (modal.kind === 'subnet') {
    return [
      { key: 'subnetCidr', label: '网段 CIDR', required: true, placeholder: '如：10.10.0.0/24' },
      { key: 'subnetName', label: '网段名称', required: true, placeholder: '如：生产业务网' },
      { key: 'gateway', label: '网关' },
      { key: 'vlanId', label: 'VLAN ID', type: 'number', min: 1, max: 4094 },
      { key: 'ipVersion', label: 'IP 版本', type: 'select', options: IP_VERSION_OPTIONS }
    ];
  }
  if (modal.kind === 'ip') {
    return [
      { key: 'subnetId', label: '所属网段', type: 'select', required: true, options: subnetOptions.value },
      { key: 'ip', label: 'IP 地址', required: true, placeholder: '如：10.10.0.21' },
      { key: 'mac', label: 'MAC 地址' },
      { key: 'bindPort', label: '绑定端口' },
      { key: 'bindAssetId', label: '绑定资产 ID', span: 2 },
      { key: 'isPrimary', label: '主 IP', type: 'checkbox' }
    ];
  }
  return [
    { key: 'fromAssetId', label: '起点节点', type: 'select', required: true, options: topoNodeOptions.value },
    { key: 'toAssetId', label: '终点节点', type: 'select', required: true, options: topoNodeOptions.value },
    {
      key: 'edgeType',
      label: '链路类型',
      type: 'select',
      options: ['业务', '存储', '备份'].map(v => ({ label: v, value: v }))
    },
    { key: 'label', label: '链路标注', placeholder: '如：10G 主链路' }
  ];
});

const FIRST_SUBNET_ID = (): string | null => dcimState.subnets[0]?.id || null;

const FORM_BUILDERS: Record<Kind, (row?: any) => Record<string, any>> = {
  port: row => ({
    assetId: row?.assetId || null,
    portName: row?.portName || '',
    portType: row?.portType || '光口',
    speed: row?.speed || '',
    mac: row?.mac || ''
  }),
  cable: row => ({
    fromPortId: row?.fromPortId || null,
    toPortId: row?.toPortId || null,
    cableType: row?.cableType || '光纤',
    lengthM: row?.lengthM ?? null
  }),
  subnet: row => ({
    subnetCidr: row?.subnetCidr || '',
    subnetName: row?.subnetName || '',
    gateway: row?.gateway || '',
    vlanId: row?.vlanId || null,
    ipVersion: row?.ipVersion || 'IPv4'
  }),
  ip: row => ({
    subnetId: row?.subnetId || FIRST_SUBNET_ID(),
    ip: row?.ip || '',
    mac: row?.mac || '',
    bindAssetId: row?.bindAssetId || '',
    bindPort: row?.bindPort || '',
    isPrimary: Boolean(row?.isPrimary)
  }),
  edge: () => ({ fromAssetId: null, toAssetId: null, edgeType: '业务', label: '' })
};

function openModal(kind: Kind, mode: 'add' | 'edit', row?: any): void {
  modal.kind = kind;
  modal.mode = mode;
  modal.id = row?.id || '';
  formModel.value = FORM_BUILDERS[kind](row);
  modal.show = true;
}

const MODAL_TITLE: Record<Kind, string> = {
  port: '端口',
  cable: '线缆',
  subnet: '网段',
  ip: 'IP 地址',
  edge: '拓扑连线'
};

async function submit(payload: Record<string, any>): Promise<void> {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  const text = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
  modal.saving = true;
  try {
    if (modal.kind === 'port') {
      const dto = {
        assetId: text(payload.assetId),
        portName: text(payload.portName),
        portType: text(payload.portType),
        speed: text(payload.speed),
        mac: text(payload.mac)
      };
      if (modal.mode === 'add') await addPort(dto);
      else await updatePort(modal.id, dto);
    } else if (modal.kind === 'cable') {
      const dto = {
        fromPortId: text(payload.fromPortId),
        toPortId: text(payload.toPortId),
        cableType: text(payload.cableType),
        lengthM: payload.lengthM ?? undefined
      };
      if (modal.mode === 'add') await addCable(dto);
      else await updateCable(modal.id, dto);
    } else if (modal.kind === 'subnet') {
      const dto = {
        subnetCidr: text(payload.subnetCidr),
        subnetName: text(payload.subnetName),
        gateway: text(payload.gateway),
        vlanId: payload.vlanId ?? undefined,
        ipVersion: text(payload.ipVersion)
      };
      if (modal.mode === 'add') await addSubnet(dto);
      else await updateSubnet(modal.id, dto);
    } else if (modal.kind === 'ip') {
      const dto = {
        subnetId: text(payload.subnetId),
        ip: text(payload.ip),
        mac: text(payload.mac),
        bindAssetId: text(payload.bindAssetId),
        bindPort: text(payload.bindPort),
        isPrimary: payload.isPrimary ? 1 : 0
      };
      if (modal.mode === 'add') await addIp(dto);
      else await updateIp(modal.id, dto);
    } else {
      await addTopoEdge({
        fromAssetId: text(payload.fromAssetId),
        toAssetId: text(payload.toAssetId),
        edgeType: text(payload.edgeType),
        label: text(payload.label)
      });
    }
    message.success(`${MODAL_TITLE[modal.kind]}已${modal.mode === 'add' ? '创建' : '保存'}`);
    modal.show = false;
    await loadNetwork();
  } catch {
    // 请求层已原样提示后端错误
  } finally {
    modal.saving = false;
  }
}

async function doRemove(run: () => Promise<void>, label: string): Promise<void> {
  try {
    await run();
    message.success(`${label}已删除`);
    await loadNetwork();
  } catch {
    // 请求层已提示
  }
}

function confirmDelete(label: string, run: () => Promise<void>): void {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  dialog.warning({
    title: `删除${label}`,
    content: `确认删除该${label}？删除后不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: () => doRemove(run, label)
  });
}

function onDeletePort(row: Port): void {
  confirmDelete('端口', () => removePort(row.id));
}
function onDeleteCable(row: Cable): void {
  confirmDelete('线缆', () => removeCable(row.id));
}
function onDeleteSubnet(row: Subnet): void {
  confirmDelete('网段', () => removeSubnet(row.id));
}
function onDeleteIp(row: Ip): void {
  confirmDelete('IP 地址', () => removeIp(row.id));
}
function onDeleteEdge(row: TopoEdge): void {
  confirmDelete('拓扑连线', () => removeTopoEdge(row.id));
}

async function onSaveNode(node: TopoNode): Promise<void> {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  try {
    await saveTopoNode({
      id: node.id,
      assetId: node.assetId,
      posX: Math.round(node.posX),
      posY: Math.round(node.posY)
    });
    message.success('节点坐标已保存');
  } catch {
    // 请求层已提示
  }
}

async function refreshNetwork(): Promise<void> {
  await reloadScope('network');
  message.success('连接数据已刷新');
}
</script>

<template>
  <div class="dcim-domain">
    <div class="net-head">
      <NTabs v-model:value="netTab" class="net-tabs" type="line" size="small">
        <NTab name="port">端口与线缆（{{ dcimState.ports.length }} / {{ dcimState.cables.length }}）</NTab>
        <NTab name="ipam">IPAM 地址管理（{{ dcimState.subnets.length }} 网段 / {{ dcimState.ips.length }} IP）</NTab>
        <NTab name="topo">
          网络拓扑（{{ dcimState.topoNodes.length }} 节点 / {{ dcimState.topoEdges.length }} 链路）
        </NTab>
      </NTabs>
      <NButton size="small" @click="refreshNetwork">刷新</NButton>
    </div>

    <div class="pro-grid">
      <AsPanel title="端口状态分布" extra="按端口台账登记状态">
        <AsChart v-if="dcimState.ports.length" :option="portStatusOption" :height="200" />
        <NEmpty v-else size="small" description="暂无端口数据" />
      </AsPanel>
      <AsPanel title="端口占用率" extra="已连接 + 故障计入占用">
        <AsChart v-if="dcimState.ports.length" :option="portUseOption" :height="200" />
        <NEmpty v-else size="small" description="暂无端口数据" />
      </AsPanel>
      <AsPanel title="IP 段分布" extra="按网段 CIDR 归属统计">
        <AsChart v-if="dcimState.ips.length" :option="ipSegmentOption" :height="200" />
        <NEmpty v-else size="small" description="暂无 IP 数据" />
      </AsPanel>
      <AsPanel title="拓扑节点状态" extra="已登记节点在线/离线">
        <AsChart v-if="dcimState.topoNodes.length" :option="topoOption" :height="200" />
        <NEmpty v-else size="small" description="暂无拓扑节点" />
      </AsPanel>
    </div>

    <template v-if="netTab === 'port'">
      <PortPanel
        v-if="dcimState.ports.length || dcimState.cables.length"
        :ports="dcimState.ports"
        :cables="dcimState.cables"
        @add-port="openModal('port', 'add')"
        @edit-port="row => openModal('port', 'edit', row)"
        @delete-port="onDeletePort"
        @add-cable="openModal('cable', 'add')"
        @edit-cable="row => openModal('cable', 'edit', row)"
        @delete-cable="onDeleteCable"
      />
      <NEmpty v-else description="暂无端口与线缆台账">
        <template #extra>
          <div class="empty-actions">
            <NButton size="small" type="primary" @click="openModal('port', 'add')">新增端口</NButton>
            <NButton size="small" @click="openModal('cable', 'add')">新增线缆</NButton>
          </div>
        </template>
      </NEmpty>
    </template>

    <template v-else-if="netTab === 'ipam'">
      <IpMatrix
        v-if="dcimState.subnets.length || dcimState.ips.length"
        :subnets="dcimState.subnets"
        :ips="dcimState.ips"
        @add-subnet="openModal('subnet', 'add')"
        @edit-subnet="row => openModal('subnet', 'edit', row)"
        @delete-subnet="onDeleteSubnet"
        @add-ip="openModal('ip', 'add')"
        @edit-ip="row => openModal('ip', 'edit', row)"
        @delete-ip="onDeleteIp"
      />
      <NEmpty v-else description="暂无网段与 IP 台账">
        <template #extra>
          <div class="empty-actions">
            <NButton size="small" type="primary" @click="openModal('subnet', 'add')">新增网段</NButton>
            <NButton size="small" @click="openModal('ip', 'add')">新增 IP</NButton>
          </div>
        </template>
      </NEmpty>
    </template>

    <template v-else>
      <TopoCanvas
        v-if="dcimState.topoNodes.length"
        :nodes="dcimState.topoNodes"
        :edges="dcimState.topoEdges"
        @add="openModal('edge', 'add')"
        @save-node="onSaveNode"
        @delete-edge="onDeleteEdge"
      />
      <NEmpty v-else description="暂无拓扑节点。拓扑节点引用设备台账，请先维护设备并在拓扑中登记节点">
        <template #extra>
          <NButton size="small" type="primary" @click="openModal('edge', 'add')">新增拓扑连线</NButton>
        </template>
      </NEmpty>
    </template>

    <DcimFormModal
      v-model:show="modal.show"
      :title="`${modal.mode === 'add' ? '新增' : '编辑'}${MODAL_TITLE[modal.kind]}`"
      :fields="fields"
      :model="formModel"
      :saving="modal.saving"
      width="680px"
      @submit="submit"
    />
  </div>
</template>

<style scoped>
.net-tabs {
  flex: 1;
}
.dcim-domain {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.net-head {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--line-color);
  padding-bottom: 2px;
}

.empty-actions {
  display: flex;
  gap: 8px;
  justify-content: center;
}

.pro-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 1180px) {
  .pro-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
