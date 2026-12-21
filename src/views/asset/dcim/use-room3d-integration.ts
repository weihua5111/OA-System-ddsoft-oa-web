// DCIM 3D 机房集成层：把设备抽屉状态、监测点告警关联、操作演示反馈从 DcimSpace 抽出。
// 依赖：use-dcim-data 状态、room3d 类型、demo/dcim-types、use-demo-room3d。被依赖：DcimSpace.vue。
// 约束：设备操作只产生本地演示提示，不调用任何带外控制接口；告警按监测点 deviceId 关联，不臆造。
//       后台空库时可从演示种子回退展示，但绝不写回 dcimState。
import { computed, ref, shallowRef } from 'vue';
import type { ComputedRef } from 'vue';
import type { AlertEvent } from '../demo/dcim-types';
import type { DeviceDetail } from './room3d/device-detail-types';
import type { DeviceTelemetry } from './room3d/device-telemetry';
import type { DevicePickInfo } from './room3d/scene-types';
import type { DemoDeviceLike } from './use-demo-room3d';
import { dcimState } from './use-dcim-data';

/** 演示态补充源：仅后台空库时用于补全抽屉展示，绝不写回 dcimState。 */
export interface DemoRoom3DSource {
  enabled: ComputedRef<boolean>;
  devices: ReadonlyMap<string, DemoDeviceLike>;
  rackCodes: ReadonlyMap<string, string>;
  alertPointIds: ReadonlyMap<string, ReadonlySet<string>>;
}

/** 与 DcimRoom3D.defineExpose 对齐的最小句柄，避免依赖异步组件的具体实例类型。
 * 3D 专家新增能力用可选方法声明：未实现时安静跳过，集成方不因并行开发时序报错。 */
export interface Room3DHandle {
  focusRack: (rackId: string) => void;
  highlightDevice: (deviceId: string) => void;
  clearDeviceHighlight: () => void;
  getTelemetry: (deviceId: string) => DeviceTelemetry | null;
  focusDevice?: (deviceId: string) => void;
  highlightImpact?: (deviceIds: string[]) => void;
  clearImpact?: () => void;
  setHeatmap?: (mode: string) => void;
  drillInto?: (level: string, id?: string) => void;
  startPatrol?: (routeId?: string) => void;
  stopPatrol?: () => void;
  simulate?: (type: string, params?: unknown) => void;
}

export type DeviceAction = 'start' | 'stop' | 'restart';
export interface OperatePayload {
  deviceId: string;
  action: DeviceAction;
}

/** 取第一个非空字符串：把展示兜底逻辑集中一处，避免在选择回调里堆短链判断。 */
function pick(...values: Array<string | undefined | null>): string {
  return values.find(v => typeof v === 'string' && v.length > 0) ?? '';
}

interface DetailCtx {
  info: DevicePickInfo;
  unit: (typeof dcimState.units)[number] | undefined;
  dev: DemoDeviceLike | undefined;
  rackCode: string;
}

/** 由台账拼出抽屉展示模型；缺失字段逐级回退到 3D 拾取信息，绝不填造数值。 */
function buildDeviceDetail(ctx: DetailCtx): DeviceDetail {
  const { info, unit, dev, rackCode } = ctx;
  const uStart = unit?.uStart ?? info.uStart;
  const uCount = unit?.uCount ?? info.uCount;
  return {
    deviceId: info.deviceId,
    deviceName: pick(unit?.deviceName, dev?.name, info.deviceName),
    assetId: pick(dev?.assetId, dev?.code, unit?.assetId, info.deviceId),
    rackCode: pick(rackCode, info.rackId),
    uRange: `U${uStart}-U${uStart + Math.max(1, uCount) - 1}`,
    status: pick(dev?.status, unit?.status, info.status),
    category: pick(dev?.category, '设备'),
    model: dev?.model ?? ''
  };
}

/** 机柜编码：真实台账 Map 优先，演示态回退种子索引；都不写状态。 */
function resolveRackCode(
  rackId: string,
  realCodes: ReadonlyMap<string, string>,
  demo: DemoRoom3DSource | undefined
): string {
  const real = realCodes.get(rackId);
  if (real) return real;
  return demo?.enabled.value ? (demo.rackCodes.get(rackId) ?? '') : '';
}

/** 设备台账：真实台账 Map 优先，演示态回退种子；查不到返回 undefined，由 buildDeviceDetail 兜底。 */
function resolveDevice(
  deviceId: string,
  realMap: ReadonlyMap<string, DemoDeviceLike>,
  demo: DemoRoom3DSource | undefined
): DemoDeviceLike | undefined {
  const real = realMap.get(deviceId);
  if (real) return real;
  return demo?.enabled.value ? demo.devices.get(deviceId) : undefined;
}

export function useRoom3DIntegration(alerts: ComputedRef<AlertEvent[]>, demo?: DemoRoom3DSource) {
  const room3dRef = ref<Room3DHandle | null>(null);
  const drawerShow = ref(false);
  const drawerDevice = ref<DeviceDetail | null>(null);
  const drawerTelemetry = shallowRef<DeviceTelemetry | null>(null);
  const drawerRackId = ref('');

  // 用 Map 预索引，避免在逐设备解析里反复 find（性能纪律：不在循环里做线性查找）。
  const deviceByAsset = computed(() => {
    const m = new Map<string, DemoDeviceLike>();
    for (const d of dcimState.devices) {
      const key = d.assetId || d.id;
      if (key) m.set(key, d);
    }
    return m;
  });
  const rackCodeById = computed(() => {
    const m = new Map<string, string>();
    for (const r of dcimState.racks) if (r.id) m.set(r.id, r.rackCode);
    return m;
  });

  /** 设备告警只取「该设备监测点」关联的事件；演示态回退种子监测点，无关联时为空。 */
  const drawerAlerts = computed<AlertEvent[]>(() => {
    const id = drawerDevice.value?.deviceId;
    if (!id) return [];
    const demoPoints = demo?.enabled.value ? demo.alertPointIds.get(id) : undefined;
    const pointIds = demoPoints ?? new Set(dcimState.monitorPoints.filter(p => p.deviceId === id).map(p => p.id));
    return alerts.value.filter(a => pointIds.has(a.pointId));
  });

  function onSelectDevice3D(info: DevicePickInfo): void {
    const unit = dcimState.units.find(u => (u.assetId || u.id) === info.deviceId);
    const dev = resolveDevice(info.deviceId, deviceByAsset.value, demo);
    const rackCode = resolveRackCode(info.rackId, rackCodeById.value, demo);
    drawerDevice.value = buildDeviceDetail({ info, unit, dev, rackCode });
    drawerRackId.value = info.rackId;
    drawerTelemetry.value = room3dRef.value?.getTelemetry(info.deviceId) ?? null;
    drawerShow.value = true;
  }

  function onTelemetry3D(snap: Map<string, DeviceTelemetry>): void {
    const id = drawerDevice.value?.deviceId;
    if (id) drawerTelemetry.value = snap.get(id) ?? null;
  }

  function onDrawerShowChange(v: boolean): void {
    drawerShow.value = v;
    if (!v) room3dRef.value?.clearDeviceHighlight();
  }

  function onLocateDevice(): void {
    if (drawerRackId.value) room3dRef.value?.focusRack(drawerRackId.value);
    const id = drawerDevice.value?.deviceId;
    if (id) room3dRef.value?.highlightDevice(id);
  }

  function onOperateDevice(payload: OperatePayload): string {
    const labels: Record<DeviceAction, string> = { start: '开机', stop: '关机', restart: '重启' };
    // 诚实边界：当前无带外控制接口，只返回本地演示提示，不写库、不发真实命令。
    return `${labels[payload.action]}指令已提交（演示），未下发到真实设备`;
  }

  /**
   * 告警定位：3D 异步组件挂载后消费 focus deviceId。
   * 方法由 defineExpose 静态暴露，原则上首次即命中；这里做有界重试兜住异步分包时序。
   * 3D 侧 focusDevice 内部缓存 pendingFocus，scene 未 ready 也不会丢定位。
   * @returns 是否成功调用（false=超时仍未拿到方法，调用方保留 query 以便下次重试）
   */
  function delay(ms: number): Promise<void> {
    return new Promise(resolve => {
      setTimeout(resolve, ms);
    });
  }

  async function consumeFocus(deviceId: string, attempt = 0): Promise<boolean> {
    if (!deviceId) return false;
    const handle = room3dRef.value;
    const focus = handle?.focusDevice;
    if (typeof focus === 'function') {
      focus.call(handle, deviceId);
      // 影响范围高亮优先用 3D 新能力；未实现时 focusDevice 自身已高亮目标设备
      handle?.highlightImpact?.([deviceId]);
      return true;
    }
    // 异步分包时序兜底：最多重试 15 次（约 1.5s），仍拿不到则不清理 query
    if (attempt >= 15) return false;
    await delay(100);
    return consumeFocus(deviceId, attempt + 1);
  }

  return {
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
  };
}
