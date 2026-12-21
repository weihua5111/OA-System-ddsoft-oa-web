// DCIM 动环传感器 3D 实体点位：按监测点类型在机房对应位置生成拟真物件（吊顶烟感、地面漏水绳、
// 机柜温湿度、配电柜、UPS、精密空调、门禁），告警点位叠加红色脉冲光圈 + 光束 + 浮空标签。
// 纯程序化建模，全部为机房常见设施；点位来源为动环监测台账，值为登记/演示，绝不伪造实时采集。
// 被依赖：DcimRoomScene3D.ts。颜色由调色板注入适配浅色主题。
import {
  BoxGeometry,
  CircleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  Vector3
} from 'three';
import type { DcimPalette } from './scene-types';
import { RACK_D, ROW_GAP } from './scene-types';

/** 传感器类型 → 3D 落位分区。与 MONITOR_TYPE_OPTIONS 对齐，未知类型落中性机柜旁。 */
export type SensorKind = '温湿度' | '漏水' | '烟感' | '门禁' | 'UPS' | '电池' | '精密空调' | '配电柜' | 'PDU' | '其他';

/** 单个传感器点位的 3D 展示数据，由动环监测台账映射，不含任何伪造实时值。 */
export interface SensorPoint {
  id: string;
  name: string;
  kind: SensorKind;
  status: string;
  /** 登记值快照，仅作悬浮标签说明，明确标注来源 */
  value: string;
}

export interface SensorPickInfo {
  sensorId: string;
  name: string;
  kind: SensorKind;
  status: string;
  value: string;
}

export interface SensorLayer {
  group: Group;
  /** 可拾取实体，userData.sensor = SensorPickInfo */
  pickTargets: Mesh[];
  /** 告警点位世界坐标，供浮空标签投影 */
  alarmAnchors: { id: string; label: string; position: Vector3 }[];
  update: (elapsed: number, motion: boolean) => void;
  dispose: () => void;
}

const ROOM_W = 16;
const ROOM_D = 12;
const ROOM_H = 3.6;

function mat(color: number, rough = 0.6, metal = 0.2): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}

/** 按类型分配落位：烟感贴吊顶、漏水贴冷通道地面、配电/UPS/电池靠后墙电力区、空调靠侧墙、其余贴机柜列头。 */
function placeFor(kind: SensorKind, index: number, total: number): Vector3 {
  const t = total > 1 ? index / (total - 1) : 0.5;
  const lane = -ROOM_W / 2 + 2 + t * (ROOM_W - 4);
  switch (kind) {
    case '烟感':
      return new Vector3(lane, ROOM_H - 0.55, 0);
    case '漏水':
      return new Vector3(lane, 0.02, 0); // 冷通道中线地面
    case '配电柜':
    case 'UPS':
    case '电池':
      return new Vector3(lane, 0.9, -ROOM_D / 2 + 0.7);
    case '精密空调':
      return new Vector3(-ROOM_W / 2 + 0.7, 1.1, index % 2 === 0 ? -2 : 2);
    case '门禁':
      return new Vector3(ROOM_W / 2 - 0.3, 1.5, index % 2 === 0 ? -ROOM_D / 2 + 1 : ROOM_D / 2 - 1);
    case 'PDU':
    case '温湿度':
    default: {
      // 贴机柜列头：A 排 / B 排交替
      const z = index % 2 === 0 ? -ROW_GAP / 2 - RACK_D / 2 : ROW_GAP / 2 + RACK_D / 2;
      return new Vector3(lane, 1.55, z + RACK_D / 2 + 0.12);
    }
  }
}

/** 按类型生成传感器实体几何，返回可拾取主 Mesh。 */
function buildSensorMesh(kind: SensorKind, p: DcimPalette): Mesh {
  const body = mat(p.metal, 0.5, 0.45);
  const active = new MeshBasicMaterial({ color: p.primary });
  switch (kind) {
    case '烟感': {
      const m = new Mesh(new CylinderGeometry(0.09, 0.09, 0.05, 12), body);
      const led = new Mesh(new SphereGeometry(0.02, 8, 6), active);
      led.position.y = -0.035;
      m.add(led);
      return m;
    }
    case '漏水': {
      // 地面绳式：细长方条 + 端点
      const m = new Mesh(new BoxGeometry(1.4, 0.02, 0.06), body);
      const tip = new Mesh(new SphereGeometry(0.035, 8, 6), active);
      tip.position.x = 0.72;
      m.add(tip);
      return m;
    }
    case '温湿度': {
      const m = new Mesh(new BoxGeometry(0.16, 0.22, 0.06), body);
      const screen = new Mesh(new PlaneGeometry(0.12, 0.09), active);
      screen.position.z = 0.031;
      m.add(screen);
      return m;
    }
    case '配电柜':
    case 'UPS':
    case '电池': {
      const m = new Mesh(new BoxGeometry(0.7, 1.7, 0.7), body);
      const panel = new Mesh(new PlaneGeometry(0.4, 0.5), active);
      panel.position.set(0, 0.25, 0.351);
      m.add(panel);
      return m;
    }
    case '精密空调': {
      const m = new Mesh(new BoxGeometry(0.9, 1.9, 0.6), body);
      const grill = new Mesh(new PlaneGeometry(0.6, 0.7), active);
      grill.position.set(0, -0.2, 0.301);
      m.add(grill);
      return m;
    }
    case '门禁': {
      const m = new Mesh(new BoxGeometry(0.12, 0.24, 0.06), body);
      const led = new Mesh(new SphereGeometry(0.025, 8, 6), active);
      led.position.z = 0.04;
      m.add(led);
      return m;
    }
    case 'PDU':
    case '其他':
    default: {
      const m = new Mesh(new BoxGeometry(0.14, 0.5, 0.1), body);
      const led = new Mesh(new SphereGeometry(0.02, 8, 6), active);
      led.position.set(0, 0.18, 0.06);
      m.add(led);
      return m;
    }
  }
}

interface AlarmFx {
  ring: Mesh;
  beam: Mesh;
  phase: number;
}

/** 构建传感器图层：实体 + 告警特效 + 动画更新。 */
export function buildSensorLayer(points: SensorPoint[], p: DcimPalette): SensorLayer {
  const group = new Group();
  group.name = '动环传感器';
  const pickTargets: Mesh[] = [];
  const alarmAnchors: { id: string; label: string; position: Vector3 }[] = [];
  const alarmFx: AlarmFx[] = [];

  const byKind = new Map<SensorKind, SensorPoint[]>();
  for (const pt of points) byKind.set(pt.kind, [...(byKind.get(pt.kind) ?? []), pt]);

  for (const [kind, list] of byKind) {
    list.forEach((pt, index) => {
      const pos = placeFor(kind, index, list.length);
      const mesh = buildSensorMesh(kind, p);
      mesh.position.copy(pos);
      const info: SensorPickInfo = {
        sensorId: pt.id,
        name: pt.name,
        kind: pt.kind,
        status: pt.status,
        value: pt.value
      };
      mesh.userData.sensor = info;
      pickTargets.push(mesh);
      group.add(mesh);

      const isAlarm = pt.status === '越限' || pt.status === '告警';
      if (isAlarm) {
        // 地面脉冲光圈
        const ring = new Mesh(
          new CircleGeometry(0.5, 32),
          new MeshBasicMaterial({ color: p.error, transparent: true, opacity: 0.35, depthWrite: false })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(pos.x, 0.015, pos.z);
        group.add(ring);
        // 垂直光束
        const beam = new Mesh(
          new CylinderGeometry(0.03, 0.03, Math.max(0.6, pos.y - 0.1), 8),
          new MeshBasicMaterial({ color: p.error, transparent: true, opacity: 0.4, depthWrite: false })
        );
        beam.position.set(pos.x, Math.max(0.6, pos.y - 0.1) / 2, pos.z);
        group.add(beam);
        alarmFx.push({ ring, beam, phase: index * 0.9 });
        alarmAnchors.push({
          id: pt.id,
          label: `${pt.name} · ${pt.value || pt.status}`,
          position: new Vector3(pos.x, pos.y + 0.35, pos.z)
        });
      }
    });
  }

  const update = (elapsed: number, motion: boolean): void => {
    for (const fx of alarmFx) {
      const pulse = motion ? (Math.sin(elapsed * 2.6 + fx.phase) + 1) / 2 : 0.5;
      fx.ring.scale.setScalar(0.75 + pulse * 0.7);
      (fx.ring.material as MeshBasicMaterial).opacity = 0.18 + pulse * 0.35;
      (fx.beam.material as MeshBasicMaterial).opacity = 0.22 + pulse * 0.35;
    }
  };

  const dispose = (): void => {
    group.traverse(obj => {
      const m = obj as Mesh;
      m.geometry?.dispose();
      if (Array.isArray(m.material)) m.material.forEach(x => x.dispose());
      else m.material?.dispose();
    });
  };

  return { group, pickTargets, alarmAnchors, update, dispose };
}
