// DCIM 3D 演示机房：后台空库/降级时以富种子驱动 3D 展示层，解决空态下 3D 改造完全不可见的问题。
// 依赖：demo/dcim-data 静态种子、vue、use-dcim-data 的 isDemoMode。被依赖：DcimSpace.vue、use-room3d-integration.ts。
// 硬约束：只读种子，绝不写 dcimState、不调用后端写接口；界面须标注「演示模拟 · 非真实采集」。
import { computed, ref, watch } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import type { AlertEvent, IdcDevice, RackDetail } from '../demo/dcim-types';
import { alertEvents, idcDevices, monitorPoints, rackDetails } from '../demo/dcim-data';

/** 演示设备的最小展示形状：与 DcimDeviceExtVO / IdcDevice 结构兼容，只取抽屉需要的字段。 */
export interface DemoDeviceLike {
  id?: string;
  assetId?: string;
  code?: string;
  name?: string;
  status?: string;
  category?: string;
  model?: string;
}

/** 演示态补充索引：仅用于补全抽屉展示与告警关联，不写回任何后台状态。 */
function buildDemoIndex(): {
  devices: ReadonlyMap<string, DemoDeviceLike>;
  rackCodes: ReadonlyMap<string, string>;
  alertPointIds: ReadonlyMap<string, ReadonlySet<string>>;
} {
  const devices = new Map<string, DemoDeviceLike>();
  for (const d of idcDevices) devices.set(d.id, d);
  const rackCodes = new Map<string, string>();
  for (const r of rackDetails) rackCodes.set(r.id, r.rackCode);
  const alertPointIds = new Map<string, Set<string>>();
  for (const p of monitorPoints) {
    if (p.deviceId && p.id) {
      const set = alertPointIds.get(p.deviceId) ?? new Set<string>();
      set.add(p.id);
      alertPointIds.set(p.deviceId, set);
    }
  }
  return { devices, rackCodes, alertPointIds };
}

export const demoRoom3DIndex = buildDemoIndex();

interface RealSources {
  racks: ComputedRef<RackDetail[]>;
  devices: ComputedRef<IdcDevice[]>;
  alerts: ComputedRef<AlertEvent[]>;
  hasRealRacks: ComputedRef<boolean>;
}

/**
 * 3D 展示源：isDemoMode=true（显式演示或空库降级）自动切到富种子；
 * demo3dOn 为手动入口（真实空库但尚未降级时，用户主动载入演示机房）。
 * 后台一旦有真实机柜且非演示态，手动演示自动退出，避免遮盖真实台账。
 */
export function useDemoRoom3D(real: RealSources, isDemoMode: Ref<boolean>) {
  const demo3dOn = ref(false);
  const canEnterDemo = computed(() => isDemoMode.value || !real.hasRealRacks.value);
  /** 是否使用富演示种子：自动降级态或手动载入 */
  const useDemoSeed = computed(() => isDemoMode.value || demo3dOn.value);
  const showRacks = computed(() => (useDemoSeed.value ? rackDetails : real.racks.value));
  const showDevices = computed(() => (useDemoSeed.value ? idcDevices : real.devices.value));
  const showAlerts = computed(() => (useDemoSeed.value ? alertEvents : real.alerts.value));

  function enterDemo(): void {
    if (canEnterDemo.value) demo3dOn.value = true;
  }

  function exitDemo(): void {
    // 自动降级态下退出手动开关不改变 isDemoMode，3D 仍走演示种子（真实为空，无真实可切）
    demo3dOn.value = false;
  }

  watch(real.hasRealRacks, hasReal => {
    if (hasReal && !isDemoMode.value) demo3dOn.value = false;
  });

  return { demo3dOn, canEnterDemo, useDemoSeed, showRacks, showDevices, showAlerts, enterDemo, exitDemo };
}
