<script setup lang="ts">
// 机房空间：统一读 fe_asset_rack / fe_asset_rack_unit（唯一主数据），提供 U 位立面、机房平面图、3D 机房。
// 依赖：RackElevation（U 位立面）、DcimFormModal、DcimRoom3D（异步分包）、@/service/api/asset（IDC 机柜端点）。
// 约束：新增/编辑/删除机柜与 U 位分配全部走真实接口；已占用机柜禁止删除；U 位冲突由后端事务校验。
import { computed, defineAsyncComponent, reactive, ref, watch } from 'vue';
import { NAlert, NButton, NEmpty, NTab, NTabs, useDialog, useMessage } from 'naive-ui';
import { addRack, addRackUnit, removeRack, removeRackUnit, updateRack } from '@/service/api/asset';
import type { RackSaveDTO } from '@/types/api/asset';
import type { Rack, RackUnit } from '../demo/f1-types';
import type { AlertEvent, IdcDevice, RackDetail, RackUnitView } from '../demo/dcim-types';
import AsKpi from '../components/AsKpi.vue';
import RackElevation from '../components/RackElevation.vue';
import DcimFormModal from './DcimFormModal.vue';
import DcimDeviceDrawer from './DcimDeviceDrawer.vue';
import { type FormField, RACK_STATUS_OPTIONS } from './dcim-model';
import { demoRoom3DIndex, useDemoRoom3D } from './use-demo-room3d';
import { useRoom3DIntegration } from './use-room3d-integration';
import { blockDcimDemoWrite, dcimState, isDemoMode, loadSpace, reloadScope, resolveDcimSource } from './use-dcim-data';
import { dcimExtras } from './dcim-extras-store';

const props = defineProps<{ initialView?: 'rack' | 'plan' | 'room3d'; focusDevice?: string; focusRack?: string }>();
const emit = defineEmits<{
  (e: 'focus-consumed', deviceId: string): void;
  (e: 'go', payload: { tab: string; focus?: string }): void;
}>();
defineOptions({ name: 'DcimSpace' });

const DcimRoom3D = defineAsyncComponent(() => import('./DcimRoom3D.vue'));

const message = useMessage();
const dialog = useDialog();
const spaceTab = ref<'rack' | 'plan' | 'room3d'>('rack');
watch(
  () => props.initialView,
  view => {
    if (view) spaceTab.value = view;
  },
  { immediate: true }
);

const STATUS_TO_CODE: Record<string, string> = { 在线: 'ACTIVE', 维护: 'MAINTAIN', 离线: 'OFFLINE' };

const stats = computed(() => {
  const racks = dcimState.racks;
  const totalU = racks.reduce((sum, r) => sum + (r.uTotal || 0), 0);
  const usedU = racks.reduce((sum, r) => sum + Math.min(r.usedU || 0, r.uTotal || 0), 0);
  const power = racks.reduce((sum, r) => sum + (r.powerLimitKw || 0), 0);
  return { count: racks.length, totalU, usedU, rate: totalU ? Math.round((usedU / totalU) * 100) : 0, power };
});

// ---------- 机柜新建/编辑 ----------
const rackEditor = reactive<{ show: boolean; mode: 'add' | 'edit'; saving: boolean; id: string }>({
  show: false,
  mode: 'add',
  saving: false,
  id: ''
});
const rackModel = ref<Record<string, any>>({});

const rackFields: FormField[] = [
  { key: 'rackCode', label: '机柜编码', required: true, placeholder: '如：A01-02' },
  { key: 'rackName', label: '机柜名称', required: true },
  { key: 'uTotal', label: '总 U 数', type: 'number', required: true, min: 1, max: 60 },
  { key: 'status', label: '运行状态', type: 'select', options: RACK_STATUS_OPTIONS },
  { key: 'powerLimitKw', label: '功率上限（kW）', type: 'number', min: 0, step: 0.5 },
  { key: 'weightLimitKg', label: '承重上限（kg）', type: 'number', min: 0 },
  { key: 'rowNo', label: '所在列 / 排', placeholder: '如：A（用于平面图）' },
  { key: 'colNo', label: '列内序号', type: 'number', min: 1, max: 99 },
  {
    key: 'orientation',
    label: '朝向',
    type: 'select',
    options: [
      { label: '正面朝通道', value: 'front' },
      { label: '背面朝通道', value: 'back' }
    ]
  },
  { key: 'remark', label: '备注', type: 'textarea', span: 2 }
];

function openRackCreate(): void {
  rackEditor.mode = 'add';
  rackEditor.id = '';
  rackModel.value = { uTotal: 42, status: 'ACTIVE', orientation: 'front', rowNo: '', colNo: null };
  rackEditor.show = true;
}

function openRackEdit(rack: Rack): void {
  rackEditor.mode = 'edit';
  rackEditor.id = rack.id;
  rackModel.value = {
    rackCode: rack.rackCode,
    rackName: rack.rackName,
    uTotal: rack.uTotal,
    status: STATUS_TO_CODE[rack.status] || 'ACTIVE',
    powerLimitKw: rack.powerLimitKw || null,
    weightLimitKg: rack.weightLimitKg || null,
    rowNo: rack.rowNo || '',
    colNo: rack.colNo || null,
    orientation: rack.orientation || 'front',
    remark: rack.remark || ''
  };
  rackEditor.show = true;
}

async function submitRack(payload: Record<string, any>): Promise<void> {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  rackEditor.saving = true;
  try {
    const dto: RackSaveDTO = {
      rackCode: String(payload.rackCode || '').trim(),
      rackName: String(payload.rackName || '').trim(),
      uTotal: Number(payload.uTotal) || 42,
      powerLimitKw: payload.powerLimitKw ?? undefined,
      weightLimitKg: payload.weightLimitKg ?? undefined,
      rowNo: payload.rowNo || undefined,
      colNo: payload.colNo ?? undefined,
      orientation: payload.orientation || 'front',
      status: payload.status || 'ACTIVE',
      remark: payload.remark || undefined
    };
    if (rackEditor.mode === 'add') await addRack(dto);
    else await updateRack(rackEditor.id, dto);
    message.success(rackEditor.mode === 'add' ? '机柜已创建' : '机柜已保存');
    rackEditor.show = false;
    await loadSpace();
  } catch {
    // 请求层已原样提示后端错误
  } finally {
    rackEditor.saving = false;
  }
}

function deleteRack(rack: Rack): void {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  if ((rack.usedU || 0) > 0) {
    message.warning(`机柜 ${rack.rackCode} 仍有 ${rack.usedU} U 被占用，请先释放 U 位后再删除`);
    return;
  }
  dialog.warning({
    title: '删除机柜',
    content: `确认删除机柜「${rack.rackCode}」？删除后不可恢复。`,
    positiveText: '确认删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await removeRack(rack.id);
        message.success('机柜已删除');
        await loadSpace();
      } catch {
        // 请求层已提示
      }
    }
  });
}

// ---------- U 位占用 / 释放 ----------
const unitEditor = reactive<{ show: boolean; saving: boolean }>({ show: false, saving: false });
const unitModel = ref<Record<string, any>>({});

const unitFields = computed<FormField[]>(() => [
  {
    key: 'rackId',
    label: '机柜',
    type: 'select',
    required: true,
    options: dcimState.racks.map(r => ({ label: `${r.rackCode} · ${r.rackName}`, value: r.id }))
  },
  { key: 'uStart', label: '起始 U 位（自下而上）', type: 'number', required: true, min: 1, max: 60 },
  { key: 'uCount', label: '占用 U 数', type: 'number', required: true, min: 1, max: 60 },
  { key: 'deviceName', label: '设备名称', required: true },
  { key: 'assetId', label: '关联资产 ID', placeholder: '可留空，后续在资产台账绑定', span: 2 }
]);

function allocate(rackId: string, uStart: number): void {
  unitModel.value = { rackId, uStart, uCount: 2, deviceName: '', assetId: '' };
  unitEditor.show = true;
}

async function submitUnit(payload: Record<string, any>): Promise<void> {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  unitEditor.saving = true;
  try {
    await addRackUnit({
      rackId: String(payload.rackId || ''),
      uStart: Number(payload.uStart),
      uCount: Number(payload.uCount),
      assetId: payload.assetId ? String(payload.assetId) : '',
      deviceName: payload.deviceName || ''
    });
    message.success('U 位已占用');
    unitEditor.show = false;
    await loadSpace();
  } catch {
    // 后端会校验冲突/越界并原样提示，窗口保持打开
  } finally {
    unitEditor.saving = false;
  }
}

function releaseUnit(unit: RackUnit): void {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  dialog.warning({
    title: '释放 U 位',
    content: `确认释放「${unit.deviceName || '未命名设备'}」占用的 U${unit.uStart}-U${unit.uStart + unit.uCount - 1}？`,
    positiveText: '确认释放',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await removeRackUnit(unit.id);
        message.success('U 位已释放');
        await loadSpace();
      } catch {
        // 请求层已提示
      }
    }
  });
}

// ---------- 机房平面图 ----------
interface PlanCell {
  key: string;
  rack: Rack | null;
}

const plan = computed(() => {
  const located = dcimState.racks.filter(r => r.rowNo && (r.colNo || 0) > 0);
  const unlocated = dcimState.racks.filter(r => !r.rowNo || !(r.colNo || 0));
  const rowList = [...new Set(located.map(r => r.rowNo))].sort();
  const colCount = Math.max(1, ...located.map(r => r.colNo || 1));
  const colList = Array.from({ length: colCount }, (_, i) => i + 1);
  const grid = rowList.map(rowNo => ({
    rowNo,
    cells: colList.map<PlanCell>(colNo => ({
      key: `${rowNo}-${colNo}`,
      rack: located.find(r => r.rowNo === rowNo && r.colNo === colNo) || null
    }))
  }));
  return { rowList, colList, grid, unlocated };
});

function usageRate(rack: Rack): number {
  return rack.uTotal ? Math.min(100, Math.round(((rack.usedU || 0) / rack.uTotal) * 100)) : 0;
}

// ---------- 3D 机房（真实台账映射） ----------
const rackDetails3D = computed<RackDetail[]>(() =>
  dcimState.racks.map(rack => {
    const units = dcimState.units.filter(u => u.rackId === rack.id);
    const views: RackUnitView[] = units.map(u => ({
      u: u.uStart,
      deviceId: u.assetId || u.id,
      deviceName: u.deviceName || '设备',
      status: u.status === '预留' ? '预留' : '已占用'
    }));
    return {
      id: rack.id,
      rackCode: rack.rackCode,
      uTotal: rack.uTotal || 42,
      uUsed: rack.usedU || 0,
      powerBudgetKw: rack.powerLimitKw || 0,
      powerUsedKw: 0,
      weightLimitKg: rack.weightLimitKg || 0,
      weightUsedKg: 0,
      frontView: views,
      rearView: views.map(v => ({ ...v }))
    };
  })
);

const devices3D = computed(
  () =>
    dcimState.units.map(u => ({
      id: u.assetId || u.id,
      code: u.assetId || u.id,
      name: u.deviceName || '设备',
      rackId: u.rackId,
      uStart: u.uStart,
      uCount: u.uCount,
      status: '在用'
    })) as unknown as IdcDevice[]
);

const alerts3D = computed(
  () => dcimState.alerts.map(a => ({ ...a, status: a.status || '未确认' })) as unknown as AlertEvent[]
);

// 动环监测点 → 3D 传感器实体（登记/演示数据，非实时采集）
const monitorPoints3D = computed(() =>
  dcimState.monitorPoints.map(p => ({
    id: p.id || '',
    pointName: p.pointName || '监测点',
    type: p.type || '其他',
    status: p.status || '待接入',
    value: p.value || ''
  }))
);

/** 点击 3D 扩展物件 → 回图纸页并定位到来源图元 */
function onSelectExtra3D(sourceItemId: string): void {
  emit('go', { tab: 'floorplan', focus: sourceItemId });
}

function onSelectRack3D(rackId: string): void {
  // 演示态机柜不在后台台账中，不做编辑；仅真实台账机柜可打开编辑框。
  const rack = dcimState.racks.find(r => r.id === rackId);
  if (rack) openRackEdit(rack);
}

// 演示态只覆盖展示层 props，绝不写 dcimState；后台有机柜时自动退出演示。
const {
  demo3dOn,
  showRacks: displayRacks3D,
  showDevices: displayDevices3D,
  showAlerts: displayAlerts3D,
  enterDemo: enterDemo3D,
  exitDemo: exitDemo3D,
  useDemoSeed
} = useDemoRoom3D(
  {
    racks: rackDetails3D,
    devices: devices3D,
    alerts: alerts3D,
    hasRealRacks: computed(() => dcimState.racks.length > 0)
  },
  isDemoMode
);

// 设备抽屉与实时指标的集成状态抽到 composable，本页只保留 3D 视图接线。
// 演示源只用于补全抽屉展示（设备详情/机柜编码/告警关联），不写回台账。
const {
  room3dRef,
  drawerShow,
  drawerDevice,
  drawerTelemetry,
  drawerAlerts,
  onSelectDevice3D,
  onTelemetry3D,
  onDrawerShowChange,
  onLocateDevice,
  onOperateDevice,
  consumeFocus
} = useRoom3DIntegration(displayAlerts3D, {
  enabled: computed(() => useDemoSeed.value),
  devices: demoRoom3DIndex.devices,
  rackCodes: demoRoom3DIndex.rackCodes,
  alertPointIds: demoRoom3DIndex.alertPointIds
});

async function refreshAll(): Promise<void> {
  await Promise.all([reloadScope('space'), reloadScope('monitor')]);
}

/** 告警定位：3D 就绪或 focus prop 变化时消费一次，成功后通知外壳清理 query，避免重复触发。 */
async function applyFocus(): Promise<void> {
  const id = props.focusDevice;
  if (!id) return;
  // eslint-disable-next-line vue/custom-event-name-casing
  if (await consumeFocus(id)) emit('focus-consumed', id);
}

watch(
  () => props.focusDevice,
  () => {
    applyFocus();
  },
  { immediate: true, flush: 'post' }
);

/** 图纸同步 3D：把机柜编码解析为台账 id（演示态回退种子），再复用 3D 句柄聚焦。 */
async function applyRackFocus(attempt = 0): Promise<void> {
  const code = props.focusRack;
  if (!code) return;
  const real = dcimState.racks.find(r => r.rackCode === code || r.id === code)?.id;
  let rackId = real;
  if (!rackId && useDemoSeed.value) {
    for (const [id, demoCode] of demoRoom3DIndex.rackCodes) {
      if (demoCode === code) {
        rackId = id;
        break;
      }
    }
  }
  const focus = room3dRef.value?.focusRack;
  if (!rackId || typeof focus !== 'function') {
    if (attempt >= 15) return;
    setTimeout(() => applyRackFocus(attempt + 1), 100);
    return;
  }
  focus.call(room3dRef.value, rackId);
  // eslint-disable-next-line vue/custom-event-name-casing
  emit('focus-consumed', code);
}

watch(
  () => props.focusRack,
  () => {
    applyRackFocus();
  },
  { immediate: true, flush: 'post' }
);
</script>

<template>
  <div class="dcim-domain">
    <div class="kpi-row">
      <AsKpi
        label="机柜总数"
        :value="stats.count"
        icon="mdi:server-outline"
        tone="primary"
        sub="fe_asset_rack 在册机柜"
      />
      <AsKpi
        label="U 位使用率"
        :value="`${stats.rate}%`"
        icon="mdi:view-grid-outline"
        tone="success"
        :sub="`已用 ${stats.usedU} U / 共 ${stats.totalU} U`"
      />
      <AsKpi label="已用 U 位" :value="stats.usedU" unit="U" icon="mdi:layers-outline" tone="info" sub="占用记录合计" />
      <AsKpi
        label="功率上限合计"
        :value="stats.power"
        unit="kW"
        icon="mdi:flash-outline"
        tone="warning"
        sub="各机柜功率上限之和"
      />
    </div>

    <div class="space-head">
      <div>
        <h3 class="space-title">空间与机柜</h3>
        <span class="space-sub">机柜与 U 位统一读写 fe_asset_rack / fe_asset_rack_unit</span>
      </div>
      <div class="toolbar">
        <NTabs v-model:value="spaceTab" class="space-tabs" type="segment" size="small">
          <NTab name="rack">U 位立面</NTab>
          <NTab name="plan">机房平面图</NTab>
          <NTab name="room3d">3D 机房</NTab>
        </NTabs>
        <NButton size="small" type="primary" @click="openRackCreate">＋ 新增机柜</NButton>
      </div>
    </div>

    <div v-if="spaceTab === 'rack'">
      <RackElevation
        v-if="dcimState.racks.length"
        :racks="dcimState.racks"
        :units="dcimState.units"
        @allocate="allocate"
        @release="releaseUnit"
        @edit-rack="openRackEdit"
        @delete-rack="deleteRack"
      />
      <NEmpty v-else description="暂无机柜，先新增机柜再分配 U 位">
        <template #extra>
          <NButton size="small" type="primary" @click="openRackCreate">新增机柜</NButton>
        </template>
      </NEmpty>
    </div>

    <div v-else-if="spaceTab === 'plan'" class="plan-wrap">
      <NAlert v-if="dcimState.racks.length && !plan.rowList.length" type="info" :bordered="false">
        尚未设置机柜的「所在列 / 列内序号」，请在机柜编辑中补充后自动生成机房平面图。
      </NAlert>
      <div v-if="plan.grid.length" class="plan-grid-wrap">
        <div
          class="plan-cols"
          :style="{ gridTemplateColumns: `64px repeat(${plan.colList.length}, minmax(118px, 1fr))` }"
        >
          <div class="plan-corner">列 \ 序号</div>
          <div v-for="col in plan.colList" :key="`h-${col}`" class="plan-col-head">#{{ col }}</div>
          <template v-for="row in plan.grid" :key="row.rowNo">
            <div class="plan-row-head">{{ row.rowNo }} 列</div>
            <div v-for="cell in row.cells" :key="cell.key" class="plan-cell" :class="{ empty: !cell.rack }">
              <button v-if="cell.rack" type="button" class="plan-rack" @click="openRackEdit(cell.rack!)">
                <div class="plan-rack-top">
                  <strong>{{ cell.rack.rackCode }}</strong>
                  <span class="plan-status" :class="{ warn: cell.rack.status !== '在线' }">{{ cell.rack.status }}</span>
                </div>
                <div class="plan-rack-name">{{ cell.rack.rackName }}</div>
                <div class="plan-bar"><i :style="{ width: `${usageRate(cell.rack)}%` }" /></div>
                <div class="plan-meta">
                  {{ cell.rack.usedU || 0 }}/{{ cell.rack.uTotal }} U · {{ cell.rack.powerLimitKw || 0 }} kW
                </div>
              </button>
              <span v-else class="plan-empty">空闲</span>
            </div>
          </template>
        </div>
        <div class="plan-legend">
          <span>
            <i class="lg-active" />
            在线
          </span>
          <span>
            <i class="lg-warn" />
            维护 / 离线
          </span>
          <span>点击机柜可编辑列/序号、功率与承重</span>
        </div>
      </div>
      <div v-if="plan.unlocated.length" class="plan-unlocated">
        <h4>未定位机柜（{{ plan.unlocated.length }}）</h4>
        <div class="unlocated-list">
          <NButton v-for="rack in plan.unlocated" :key="rack.id" size="small" secondary @click="openRackEdit(rack)">
            {{ rack.rackCode }} · {{ rack.usedU || 0 }}/{{ rack.uTotal }} U
          </NButton>
        </div>
      </div>
      <NEmpty v-if="!dcimState.racks.length" description="暂无机柜" />
    </div>

    <div v-else class="room3d-wrap">
      <DcimRoom3D
        v-if="dcimState.racks.length || demo3dOn"
        ref="room3dRef"
        :rack-details="displayRacks3D"
        :devices="displayDevices3D"
        :alerts="displayAlerts3D"
        :monitor-points="monitorPoints3D"
        :extras="dcimExtras"
        @select-rack="onSelectRack3D"
        @select-extra="onSelectExtra3D"
        @select-device="onSelectDevice3D"
        @telemetry="onTelemetry3D"
        @ready="applyFocus"
      />
      <template v-else>
        <NAlert type="info" :bordered="false">
          后台台账暂无机柜，3D 机房需要至少一个机柜才能渲染。可载入演示机房查看完整效果。
        </NAlert>
        <div class="room3d-demo-entry">
          <NButton size="small" type="primary" @click="enterDemo3D">载入演示机房</NButton>
        </div>
      </template>
      <div v-if="useDemoSeed" class="room3d-demo-bar">
        <NAlert type="warning" :bordered="false">
          演示模拟 ·
          非真实采集：机柜、设备、告警均来自本地种子数据，非后台真实台账；实时指标为前端模拟，操作不会下发到真实设备。
        </NAlert>
        <NButton v-if="demo3dOn && !isDemoMode" size="small" @click="exitDemo3D">退出演示</NButton>
        <NButton v-else size="small" @click="resolveDcimSource">重试真实数据</NButton>
      </div>
      <div class="room3d-actions">
        <NButton size="small" @click="refreshAll">刷新机柜台账</NButton>
      </div>
    </div>

    <DcimDeviceDrawer
      :show="drawerShow"
      :device="drawerDevice"
      :telemetry="drawerTelemetry"
      :alerts="drawerAlerts"
      @update:show="onDrawerShowChange"
      @locate="onLocateDevice"
      @operate="payload => message.info(onOperateDevice(payload))"
    />

    <DcimFormModal
      v-model:show="rackEditor.show"
      :title="rackEditor.mode === 'add' ? '新增机柜' : '编辑机柜'"
      :fields="rackFields"
      :model="rackModel"
      :saving="rackEditor.saving"
      width="720px"
      @submit="submitRack"
    />

    <DcimFormModal
      v-model:show="unitEditor.show"
      title="分配 U 位"
      :fields="unitFields"
      :model="unitModel"
      :saving="unitEditor.saving"
      @submit="submitUnit"
    />
  </div>
</template>

<style scoped>
.space-tabs {
  width: 300px;
}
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

.space-head {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 16px;
  align-items: center;
  justify-content: space-between;
}

.space-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}

.space-sub {
  font-size: 12px;
  color: var(--text-3);
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

.plan-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.plan-grid-wrap {
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-x: auto;
}

.plan-cols {
  display: grid;
  gap: 8px;
  min-width: 660px;
}

.plan-corner,
.plan-col-head,
.plan-row-head {
  display: grid;
  place-items: center;
  min-height: 28px;
  font-size: 11px;
  color: var(--text-3);
  background: var(--fill-1);
  border-radius: 4px;
}

.plan-cell {
  display: flex;
  align-items: stretch;
  min-height: 96px;
}

.plan-cell.empty {
  align-items: center;
  justify-content: center;
  border: 1px dashed var(--line-color);
  border-radius: 6px;
}

.plan-empty {
  font-size: 11px;
  color: var(--text-4);
}

.plan-rack {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 5px;
  padding: 10px;
  text-align: left;
  cursor: pointer;
  background: var(--surface-bg-color);
  border: 1px solid var(--line-color);
  border-left: 3px solid rgb(var(--success-color));
  border-radius: 6px;
  transition: border-color 0.15s;
}

.plan-rack:hover {
  border-color: rgb(var(--primary-color));
}

.plan-rack-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.plan-rack-top strong {
  font-size: 13px;
  color: var(--text-1);
}

.plan-status {
  font-size: 11px;
  color: rgb(var(--success-color));
}

.plan-status.warn {
  color: rgb(var(--warning-color));
}

.plan-rack-name {
  overflow: hidden;
  font-size: 11px;
  color: var(--text-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.plan-bar {
  height: 5px;
  overflow: hidden;
  background: var(--fill-2);
  border-radius: 3px;
}

.plan-bar i {
  display: block;
  height: 100%;
  background: rgb(var(--primary-color));
  border-radius: 3px;
}

.plan-meta {
  font-size: 11px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.plan-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  font-size: 11px;
  color: var(--text-3);
}

.plan-legend span {
  display: inline-flex;
  gap: 5px;
  align-items: center;
}

.plan-legend i {
  width: 9px;
  height: 9px;
  border-radius: 2px;
}

.lg-active {
  background: rgb(var(--success-color));
}

.lg-warn {
  background: rgb(var(--warning-color));
}

.plan-unlocated h4 {
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.unlocated-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.room3d-wrap {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.room3d-actions {
  display: flex;
  justify-content: flex-end;
}

.room3d-demo-entry {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
}

.room3d-demo-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border: 1px solid var(--line-color);
  border-radius: 6px;
  background: var(--fill-1);
}

@media (max-width: 1180px) {
  .kpi-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
