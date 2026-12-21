// DCIM 机房运行动效：分组 LED、空调风扇与下送风、告警扫光/呼吸光晕、双向链路光点、巡检人员移动。
// 全部由台账数据驱动（告警取未关闭项、负载取 U 位占用率），是"演示动效"而非真实采集值——界面须标注。
// 被依赖：DcimRoomScene3D；依赖：scene-types。
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Points,
  PointsMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3
} from 'three';
import type { AlertEvent } from '../../demo/dcim-types';
import { RACK_BASE, RACK_D, RACK_W, ROW_GAP } from './scene-types';
import type { DcimPalette, LedKind, PlacedRack } from './scene-types';

export interface Animated {
  group: Group;
  update: (elapsed: number, motion: boolean) => void;
  dispose: () => void;
}

interface Fan {
  mesh: Mesh;
  speed: number;
}
interface Pulse {
  mesh: Mesh;
  phase: number;
  base: number;
}
interface Flow {
  mesh: Mesh;
  curve: CatmullRomCurve3;
  phase: number;
  speed: number;
}
interface Sweep {
  mesh: Mesh;
  yTop: number;
  yBottom: number;
  phase: number;
}

function mat(color: number, emissive = false): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color,
    emissive: emissive ? color : 0x000000,
    emissiveIntensity: emissive ? 0.6 : 0
  });
}

/** 空调风扇：四叶转子，绕出风面中心旋转 */
function buildFans(g: Group, p: DcimPalette): Fan[] {
  const fans: Fan[] = [];
  const bladeGeo = new BoxGeometry(0.5, 0.02, 0.09);
  for (const x of [-5.4, -2.2, 1, 4.2]) {
    const rotor = new Group();
    for (let i = 0; i < 4; i += 1) {
      const blade = new Mesh(bladeGeo, mat(p.metal, false));
      blade.rotation.y = (i * Math.PI) / 2;
      blade.position.set(Math.cos((i * Math.PI) / 2) * 0.26, 0, Math.sin((i * Math.PI) / 2) * 0.26);
      rotor.add(blade);
    }
    rotor.position.set(x, 2.26, -12 / 2 + 0.9);
    g.add(rotor);
    fans.push({ mesh: rotor as unknown as Mesh, speed: 1.2 + Math.abs(x) * 0.05 });
  }
  return fans;
}

/** 气流粒子：从地板下送风口向上穿过冷通道的点云，到顶后回风并重新从送风口分布 */
function buildAirflow(p: DcimPalette): { points: Points; positions: Float32Array } {
  const count = 220;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = -6 + Math.random() * 12;
    positions[i * 3 + 1] = Math.random() * 2.8;
    positions[i * 3 + 2] = -4 + Math.random() * 8;
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(positions, 3));
  const points = new Points(
    geo,
    new PointsMaterial({
      color: p.primary,
      size: 0.035,
      transparent: true,
      opacity: 0.35,
      blending: AdditiveBlending,
      depthWrite: false
    })
  );
  return { points, positions };
}

interface PulseCtx {
  g: Group;
  placed: PlacedRack[];
  alerts: AlertEvent[];
  p: DcimPalette;
}

/** 告警呼吸光晕：按未关闭告警数量在高负载机柜顶部生成脉冲球 */
function buildPulses(ctx: PulseCtx): Pulse[] {
  const { g, placed, alerts, p } = ctx;
  const active = alerts.filter(a => a.status !== '已关闭').length;
  if (!active) return [];
  const hot = [...placed].sort((a, b) => b.loadRatio - a.loadRatio).slice(0, Math.min(active, placed.length));
  const geo = new SphereGeometry(0.11, 12, 8);
  return hot.map((item, i) => {
    const color = item.loadRatio > 0.8 ? p.error : p.warning;
    const mesh = new Mesh(geo, new MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false }));
    mesh.position.set(item.x, item.h + 0.32, item.z);
    g.add(mesh);
    return { mesh, phase: i * 0.9, base: color };
  });
}

/** 告警扫光：告警机柜正面一道自上而下的半透明红色光带，比单纯呼吸球更接近真实告警灯带。 */
function buildSweeps(ctx: { g: Group; placed: PlacedRack[]; alerts: AlertEvent[]; p: DcimPalette }): Sweep[] {
  const { g, placed, alerts, p } = ctx;
  const active = alerts.filter(a => a.status !== '已关闭').length;
  if (!active) return [];
  const hot = [...placed].sort((a, b) => b.loadRatio - a.loadRatio).slice(0, Math.min(active, placed.length));
  const geo = new PlaneGeometry(RACK_W * 0.92, 0.16);
  return hot.map((item, i) => {
    const mesh = new Mesh(
      geo,
      new MeshBasicMaterial({ color: p.error, transparent: true, opacity: 0.28, depthWrite: false, side: DoubleSide })
    );
    mesh.position.set(item.x, item.h, item.z + RACK_D / 2 + 0.075);
    g.add(mesh);
    return { mesh, yTop: item.h - 0.1, yBottom: RACK_BASE + 0.1, phase: i * 0.55 };
  });
}

/** 链路流动光点：沿机柜间 CatmullRom 曲线运动的小球，模拟网络流量（演示） */
function buildFlows(g: Group, placed: PlacedRack[], p: DcimPalette): Flow[] {
  const flows: Flow[] = [];
  const sphere = new SphereGeometry(0.035, 8, 6);
  for (let i = 0; i < placed.length - 1; i += 1) {
    const a = placed[i];
    const b = placed[i + 1];
    const curve = new CatmullRomCurve3([
      new Vector3(a.x, a.h * 0.7, a.z + RACK_D / 2 + 0.08),
      new Vector3((a.x + b.x) / 2, a.h * 0.95, (a.z + b.z) / 2 + ROW_GAP / 2),
      new Vector3(b.x, b.h * 0.7, b.z + RACK_D / 2 + 0.08)
    ]);
    const tube = new Mesh(
      new TubeGeometry(curve, 24, 0.006, 5, false),
      new MeshBasicMaterial({ color: p.info, transparent: true, opacity: 0.35 })
    );
    g.add(tube);
    // 每条链路 3 个光点：两个正向一个反向，呈现双向流量而不是单向流水灯。
    for (let k = 0; k < 3; k += 1) {
      const forward = k < 2;
      const mesh = new Mesh(
        sphere,
        new MeshBasicMaterial({ color: forward ? p.primary : p.info, transparent: true, opacity: 0.9 })
      );
      g.add(mesh);
      flows.push({
        mesh,
        curve,
        phase: i * 0.4 + k / 3,
        speed: (0.18 + i * 0.02) * (forward ? 1 : -1)
      });
    }
  }
  return flows;
}

/** 巡检人员：胶囊体沿冷通道来回移动，纯属演示动效，不代表真实人员位置 */
function buildPatrol(g: Group, p: DcimPalette): { body: Mesh; phase: number } {
  const body = new Mesh(new CapsuleGeometry(0.11, 0.34, 4, 8), mat(p.warning, false));
  body.position.set(0, 0.5, 0);
  g.add(body);
  return { body, phase: 0 };
}

export interface EffectsCtx {
  placed: PlacedRack[];
  alerts: AlertEvent[];
  p: DcimPalette;
  leds: { mesh: Mesh; phase: number; base: number; kind: LedKind }[];
}

/** 单个 LED 在某一帧的透明度：按灯型与相位计算 */
function ledOpacity(kind: LedKind, elapsed: number, phase: number): number {
  switch (kind) {
    case 'power':
      return 0.82 + 0.18 * Math.sin(elapsed * 1.1 + phase);
    case 'disk':
      return Math.sin(elapsed * 9.3 + phase) * Math.sin(elapsed * 3.7 + phase * 0.3) > 0.25 ? 1 : 0.22;
    case 'net':
      return 0.4 + 0.6 * Math.abs(Math.sin(elapsed * 3.6 + phase));
    case 'alarm':
      return Math.sin(elapsed * 12 + phase) > 0 ? 1 : 0.12;
    default:
      return 0.8;
  }
}

export function buildEffects(ctx: EffectsCtx): Animated {
  const { placed, alerts, p, leds } = ctx;
  const g = new Group();
  g.name = '运行动效';
  const fans = buildFans(g, p);
  const airflow = buildAirflow(p);
  g.add(airflow.points);
  const pulses = buildPulses({ g, placed, alerts, p });
  const sweeps = buildSweeps({ g, placed, alerts, p });
  const flows = buildFlows(g, placed, p);
  const patrol = buildPatrol(g, p);

  const update = (elapsed: number, motion: boolean): void => {
    // 分组 LED：电源常亮微呼吸、硬盘高频不规则、网络中频、告警红闪；关闭动效时常亮静止。
    for (const led of leds) {
      const m = led.mesh.material as MeshBasicMaterial;
      m.opacity = motion ? ledOpacity(led.kind, elapsed, led.phase) : 1;
    }
    for (const fan of fans) fan.mesh.rotation.y = motion ? elapsed * fan.speed : 0;
    // 下送风：粒子从地板向上，到顶后回风并重新分布，避免长期聚集在一条线。
    if (motion) {
      for (let i = 0; i < airflow.positions.length; i += 3) {
        airflow.positions[i + 1] += 0.006;
        if (airflow.positions[i + 1] > 2.8) {
          airflow.positions[i + 1] = 0.02;
          airflow.positions[i] = -6 + Math.random() * 12;
          airflow.positions[i + 2] = -4 + Math.random() * 8;
        }
      }
      (airflow.points.geometry.getAttribute('position') as BufferAttribute).needsUpdate = true;
    }
    for (const pulse of pulses) {
      const k = motion ? (Math.sin(elapsed * 2 + pulse.phase) + 1) / 2 : 0.5;
      pulse.mesh.scale.setScalar(0.7 + k * 0.7);
      (pulse.mesh.material as MeshBasicMaterial).opacity = 0.25 + k * 0.45;
    }
    for (const sweep of sweeps) {
      const t = (elapsed * 0.35 + sweep.phase) % 1;
      sweep.mesh.position.y = sweep.yTop - t * (sweep.yTop - sweep.yBottom);
      (sweep.mesh.material as MeshBasicMaterial).opacity = motion ? 0.18 + 0.22 * Math.sin(Math.PI * t) : 0;
    }
    for (const flow of flows) {
      const raw = elapsed * flow.speed + flow.phase;
      // 反向光点的 raw 可能为负，归一化到 0~1 防止 getPoint 越界。
      const t = motion ? ((raw % 1) + 1) % 1 : 0.5;
      flow.mesh.position.copy(flow.curve.getPoint(t));
    }
    const px = motion ? Math.sin(elapsed * 0.18 + patrol.phase) * 5 : 0;
    patrol.body.position.set(px, 0.5, 0);
  };

  const dispose = (): void => {
    g.traverse(obj => {
      const mesh = obj as Mesh;
      mesh.geometry?.dispose();
      const m = mesh.material;
      if (Array.isArray(m)) m.forEach(x => x.dispose());
      else m?.dispose();
    });
  };

  return { group: g, update, dispose };
}
