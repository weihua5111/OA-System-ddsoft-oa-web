// DCIM 机房 3D 视图主组合式逻辑：场景生命周期、遥测、HUD 与渲染标签；专业能力委托 use-dcim-pro-controls。
// 依赖：vue、device-telemetry、DcimRoomScene3D(动态)、use-dcim-pro-controls、demo/dcim-types。被依赖：DcimRoom3D.vue。
// 约束：颜色取自 CSS 变量；focusDevice 在 scene 未就绪时缓存目标，ready 后自动聚焦，避免告警定位丢失。
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import type { AlertEvent, IdcDevice, RackDetail } from '../../demo/dcim-types';
import type { DeviceTelemetry, TelemetrySimulator } from './device-telemetry';
import { createTelemetrySimulator } from './device-telemetry';
import type { DcimRoomScene3D, DevicePickInfo, RackSlot } from './DcimRoomScene3D';
import type { SensorPickInfo } from './scene-sensors';
import type { ExtraPickInfo } from './scene-extras';
import type { DcimLevel, PatrolStep } from './pro-types';
import { useDcimProControls } from './use-dcim-pro-controls';

export interface Room3DProps {
  rackDetails: RackDetail[];
  devices: IdcDevice[];
  alerts?: AlertEvent[];
  /** 动环监测点（登记/演示），用于生成 3D 传感器实体与告警定位 */
  monitorPoints?: Array<{
    id: string;
    pointName: string;
    type: string;
    status: string;
    value: string;
  }>;
  extras?: Array<{
    id: string;
    symbolId: string;
    label: string;
    status: '正常' | '告警' | '离线' | '维护';
    x: number;
    z: number;
    w: number;
    d: number;
    h: number;
    sourceItemId: string;
  }>;
}

export interface Room3DEmits {
  (e: 'select-rack', rackId: string): void;
  (e: 'select-device', info: DevicePickInfo): void;
  (e: 'select-extra', sourceItemId: string): void;
  (e: 'telemetry', snapshot: Map<string, DeviceTelemetry>): void;
  (e: 'drill-change', level: DcimLevel, id: string): void;
  (e: 'patrol-step', id: string): void;
  (e: 'ready'): void;
}

function readRgb(name: string): number {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '255 255 255';
  const nums = raw.match(/\b\d{1,3}\b/g)?.map(Number) ?? [];
  const [r = 255, g = 255, b = 255] = nums;
  return Math.round(r) * 65536 + Math.round(g) * 256 + Math.round(b);
}

function buildPalette() {
  return {
    primary: readRgb('--primary-color'),
    warning: readRgb('--warning-color'),
    error: readRgb('--error-color'),
    success: readRgb('--success-color'),
    info: readRgb('--info-color'),
    idle: readRgb('--text-3'),
    floor: readRgb('--fill-2'),
    background: readRgb('--surface-bg-color'),
    wall: readRgb('--line-color'),
    metal: readRgb('--text-3'),
    glass: readRgb('--fill-1')
  };
}

export function useDcimRoom3D(props: Room3DProps, emit: Room3DEmits) {
  const host = ref<HTMLDivElement | null>(null);
  const ready = ref(false);
  const unsupported = ref(false);
  const motion = ref(true);
  const activeRackId = ref('');
  const slots = ref<RackSlot[]>([]);
  const labelEls = new Map<string, HTMLElement>();
  const sensorLabelEls = new Map<string, HTMLElement>();
  const sensorAnchors = ref<{ id: string; label: string }[]>([]);
  const selectedSensor = ref<SensorPickInfo | null>(null);
  const telemetry = shallowRef(new Map<string, DeviceTelemetry>());
  const clockText = ref('');
  let simulator: TelemetrySimulator | null = null;
  let clockTimer: ReturnType<typeof setInterval> | null = null;
  let scene: DcimRoomScene3D | null = null;
  let disposed = false;
  let pendingFocus = '';

  const activeAlerts = computed(() => (props.alerts ?? []).filter(a => a.status !== '已关闭').length);
  const activeRack = computed(() => props.rackDetails.find(r => r.id === activeRackId.value) ?? null);
  const hud = computed(() => {
    const list = [...telemetry.value.values()];
    const avg = list.length ? list.reduce((s, t) => s + t.tempC, 0) / list.length : 0;
    const power = list.reduce((s, t) => s + t.powerW, 0);
    return {
      online: list.length,
      total: props.devices.length,
      avgTemp: (Math.round(avg * 10) / 10).toFixed(1),
      totalPower: power.toLocaleString('zh-CN'),
      alertCount: activeAlerts.value
    };
  });

  const pro = useDcimProControls({ props, emit, telemetry, activeRackId, getScene: () => scene });

  function updateClock(): void {
    clockText.value = new Date().toLocaleTimeString('zh-CN', { hour12: false });
  }

  function syncLabels(): void {
    if (!scene) return;
    for (const slot of slots.value) {
      const el = labelEls.get(slot.rackId);
      if (el) {
        const p = scene.project(slot.position);
        el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
        el.style.opacity = p.visible ? '1' : '0';
        el.style.pointerEvents = p.visible ? 'auto' : 'none';
        el.classList.toggle('on', slot.rackId === activeRackId.value);
      }
    }
    // 告警传感器浮空标签：投影世界坐标到 DOM
    for (const anchor of scene.sensorAlarmAnchors) {
      const el = sensorLabelEls.get(anchor.id);
      if (el) {
        const p = scene.project(anchor.position);
        el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
        el.style.opacity = p.visible ? '1' : '0';
        el.style.pointerEvents = p.visible ? 'auto' : 'none';
      }
    }
  }

  function focusRack(rackId: string): void {
    activeRackId.value = rackId;
    scene?.clearDeviceHighlight();
    scene?.goTo(rackId);
  }

  function toggleMotion(): void {
    motion.value = !motion.value;
    scene?.setMotion(motion.value);
  }

  const doorsOpen = ref(false);
  function toggleDoors(): void {
    doorsOpen.value = scene?.toggleAllDoors() ?? !doorsOpen.value;
  }

  function focusDevice(deviceId: string): void {
    const rackId = props.devices.find(d => d.id === deviceId)?.rackId ?? '';
    if (!scene || !ready.value) {
      pendingFocus = deviceId;
      return;
    }
    scene.focusDevice(deviceId, rackId);
    activeRackId.value = rackId;
  }

  function flushPendingFocus(): void {
    if (!pendingFocus) return;
    const target = pendingFocus;
    pendingFocus = '';
    focusDevice(target);
  }

  onMounted(async () => {
    updateClock();
    clockTimer = setInterval(updateClock, 1000);
    simulator = createTelemetrySimulator(props.devices);
    simulator.start(snap => {
      if (disposed) return;
      telemetry.value = snap;
      emit('telemetry', snap);
      if (pro.heatMode.value !== 'none') pro.setHeatmap(pro.heatMode.value);
    });
    const el = host.value;
    if (!el) return;
    try {
      const mod = await import('./DcimRoomScene3D');
      if (disposed) return;
      scene = new mod.DcimRoomScene3D(el, {
        rackDetails: props.rackDetails,
        devices: props.devices,
        alerts: props.alerts ?? [],
        monitorPoints: props.monitorPoints,
        extras: props.extras,
        palette: buildPalette()
      });
      scene.onFrame = syncLabels;
      scene.onSelectRack = rackId => {
        activeRackId.value = rackId;
        scene?.clearDeviceHighlight();
        // eslint-disable-next-line vue/custom-event-name-casing
        emit('select-rack', rackId);
      };
      scene.onSelectDevice = info => {
        activeRackId.value = info.rackId;
        scene?.highlightDevice(info.deviceId);
        // eslint-disable-next-line vue/custom-event-name-casing
        emit('select-device', info);
      };
      scene.onPatrolStep = (step: PatrolStep) => pro.onPatrolStep(step);
      scene.onSelectSensor = info => {
        selectedSensor.value = info;
      };
      scene.onSelectExtra = (info: ExtraPickInfo) => {
        // eslint-disable-next-line vue/custom-event-name-casing
        emit('select-extra', info.sourceItemId);
      };
      sensorAnchors.value = scene.sensorAlarmAnchors.map(a => ({ id: a.id, label: a.label }));
      slots.value = scene.slots;
      ready.value = true;
      flushPendingFocus();
      emit('ready');
    } catch (err) {
      // WebGL 初始化失败保留诊断信息；能力入口保持静默降级，不抛给集成方。
      // eslint-disable-next-line no-console
      console.warn('[DcimRoom3D] WebGL 不可用：', err);
      unsupported.value = true;
    }
  });

  onBeforeUnmount(() => {
    disposed = true;
    if (clockTimer) clearInterval(clockTimer);
    clockTimer = null;
    simulator?.stop();
    simulator = null;
    scene?.dispose();
    scene = null;
    labelEls.clear();
  });

  return {
    host,
    ready,
    unsupported,
    motion,
    activeRackId,
    slots,
    telemetry,
    clockText,
    activeAlerts,
    activeRack,
    hud,
    doorsOpen,
    bindLabel: (rackId: string, el: unknown): void => {
      if (el instanceof HTMLElement) labelEls.set(rackId, el);
      else labelEls.delete(rackId);
    },
    bindSensorLabel: (id: string, el: unknown): void => {
      if (el instanceof HTMLElement) sensorLabelEls.set(id, el);
      else sensorLabelEls.delete(id);
    },
    sensorAnchors,
    selectedSensor,
    clearSelectedSensor: () => {
      selectedSensor.value = null;
    },
    focusRack,
    toggleMotion,
    toggleDoors,
    focusDevice,
    ...pro,
    highlightDevice: (id: string) => scene?.highlightDevice(id),
    clearDeviceHighlight: () => scene?.clearDeviceHighlight(),
    getTelemetry: (id: string) => telemetry.value.get(id) ?? null,
    toggleDoor: (id: string) => scene?.toggleDoor(id) ?? null,
    setOrbitView: () => scene?.setMode('orbit'),
    zoomIn: () => scene?.zoomBy(1.18),
    zoomOut: () => scene?.zoomBy(0.85),
    resetView: () => scene?.reset()
  };
}
