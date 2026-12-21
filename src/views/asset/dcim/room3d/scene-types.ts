// DCIM 机房 3D 场景的共享类型、真实尺寸常量、布局与着色工具。
// 被依赖：scene-textures / scene-build-room / scene-build-racks / scene-effects / DcimRoomScene3D。
// 尺寸按真实机柜（0.6m 宽 / 1.1m 深 / 42U≈2.2m 高）建模，避免"方块比例失真"。
import type { Vector3 } from 'three';
import { Color } from 'three';
import type { AlertEvent, IdcDevice, RackDetail } from '../../demo/dcim-types';

export interface DcimPalette {
  primary: number;
  warning: number;
  error: number;
  success: number;
  info: number;
  idle: number;
  floor: number;
  background: number;
  wall: number;
  metal: number;
  glass: number;
}

export interface DcimSceneProps {
  rackDetails: RackDetail[];
  devices: IdcDevice[];
  alerts: AlertEvent[];
  palette: DcimPalette;
  /** 动环监测点：映射为 3D 传感器实体与告警定位点位（可选，缺省不渲染） */
  monitorPoints?: Array<{
    id: string;
    pointName: string;
    type: string;
    status: string;
    value: string;
  }>;
  /** 图纸同步的扩展物件（可选，缺省不渲染） */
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

export interface RackSlot {
  rackId: string;
  code: string;
  position: Vector3;
  loadRatio: number;
}

/** 设备面板被点击时回传的拾取信息：只含台账字段，不含任何实时采集值。 */
export interface DevicePickInfo {
  deviceId: string;
  rackId: string;
  uStart: number;
  uCount: number;
  deviceName: string;
  status: string;
}

/** 面板状态灯种类：不同种类用不同闪烁规律，让运行态有层次而不是整齐划一地呼吸。 */
export type LedKind = 'power' | 'disk' | 'net' | 'alarm';

export interface PlacedRack {
  rack: RackDetail;
  x: number;
  z: number;
  h: number;
  loadRatio: number;
  bodyColor: Color;
}

// 真实机柜尺寸（米）。机柜宽 0.6、深 1.1，42U 高约 2.2（每 U 0.045 + 底座与顶盖）。
export const RACK_W = 0.62;
export const RACK_D = 1.1;
export const U_H = 0.045;
export const RACK_BASE = 0.12;
export const RACK_TOP = 0.08;
export const RACK_GAP = 0.06;
export const ROW_GAP = 2.6;

// U 位占用率 → 机柜柜体颜色：低载偏主题浅色、中载主题色、高载警示色。
export function heatColor(ratio: number, p: DcimPalette): Color {
  if (ratio <= 0.5) return new Color(p.primary).lerp(new Color(p.floor), (0.5 - ratio) * 0.85);
  if (ratio <= 0.8) return new Color(p.primary).lerp(new Color(p.warning), (ratio - 0.5) / 0.3);
  return new Color(p.warning).lerp(new Color(p.error), Math.min(1, (ratio - 0.8) / 0.2));
}

// 按机柜编码首字母分区成排：A 区在前、B 区在后，两排面对面形成冷通道。
// 不伪造额外机柜位——只摆放台账里真实存在的机柜，空位由机房环境（空地板）自然体现。
export function layoutRacks(racks: RackDetail[], p: DcimPalette): PlacedRack[] {
  const zones = new Map<string, RackDetail[]>();
  for (const rack of racks) {
    const key = rack.rackCode.charAt(0) || 'A';
    zones.set(key, [...(zones.get(key) ?? []), rack]);
  }
  const keys = [...zones.keys()].sort();
  const result: PlacedRack[] = [];
  keys.forEach((key, row) => {
    const list = zones.get(key) ?? [];
    list.sort((a, b) => a.rackCode.localeCompare(b.rackCode));
    const span = (list.length - 1) * (RACK_W + RACK_GAP);
    const z = row === 0 ? -ROW_GAP / 2 - RACK_D / 2 : ROW_GAP / 2 + RACK_D / 2;
    list.forEach((rack, i) => {
      const h = RACK_BASE + Math.max(1, rack.uTotal) * U_H + RACK_TOP;
      const ratio = rack.uTotal > 0 ? Math.min(1, rack.uUsed / rack.uTotal) : 0;
      result.push({
        rack,
        x: i * (RACK_W + RACK_GAP) - span / 2,
        z,
        h,
        loadRatio: ratio,
        bodyColor: heatColor(ratio, p)
      });
    });
  });
  return result;
}

// 设备状态 → 状态色（供 LED 与面板使用）；未知状态落中性色，不臆造。
export function statusColor(status: string, p: DcimPalette): number {
  if (status === '在架运行') return p.success;
  if (status === '维修中' || status === '调拨中') return p.warning;
  if (status === '报废') return p.error;
  if (status === '待上架' || status === '入库' || status === '采购中') return p.info;
  return p.idle;
}
