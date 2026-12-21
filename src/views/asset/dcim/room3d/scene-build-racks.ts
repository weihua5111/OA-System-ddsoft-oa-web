// DCIM 机柜建模：柜体 + 网孔门 + 侧板 + 顶盖 + 逐 U 位服务器面板 + LED 状态灯 + 把手 + 脚轮 + 编号牌。
// 逐 U 位按 frontView 建模，设备状态色由外层预映射注入，场景不识别中文状态。
// 被依赖：DcimRoomScene3D；依赖：scene-types / scene-textures。
import type { Texture } from 'three';
import {
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry
} from 'three';
import type { DcimPalette, DevicePickInfo, LedKind, PlacedRack } from './scene-types';
import { RACK_BASE, RACK_D, RACK_TOP, RACK_W, U_H } from './scene-types';
import { brushedMetalTexture, meshDoorTexture } from './scene-textures';

export interface RackBuild {
  group: Group;
  pickTargets: Mesh[];
  deviceTargets: Mesh[];
  doorTargets: Mesh[];
  doors: DoorState[];
  leds: { mesh: Mesh; phase: number; base: number; kind: LedKind }[];
}

/** 可开合机柜门：铰链在门左侧（绕 Y 轴），targetAngle 为 0（关）或负值（向外开）。 */
export interface DoorState {
  rackId: string;
  group: Group;
  isOpen: boolean;
  targetAngle: number;
}

function mat(color: number, rough = 0.7, metal = 0.15): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}

interface ServerUnitCtx {
  g: Group;
  leds: RackBuild['leds'];
  deviceTargets: Mesh[];
  y: number;
  x: number;
  z: number;
  color: number;
  p: DcimPalette;
  index: number;
  uCount: number;
  pickInfo: DevicePickInfo | null;
}

/** 单台服务器机身：有深度的立体机箱 + 分组状态灯 + 把手 + 通风孔。
 * 机身沿 -z 方向深入柜内，开门后能看到一台台设备插在机柜里，而非贴在柜体表面的薄片。
 * userData 只写台账字段供射线拾取回传；实时指标由模拟器另行生成，不写入 3D 对象。 */
function buildServerUnit(ctx: ServerUnitCtx): void {
  const { g, leds, deviceTargets, y, x, z, color, p, index, uCount, pickInfo } = ctx;
  const depth = RACK_D * 0.78;
  const bodyH = Math.max(1, uCount) * U_H - 0.006;
  // 机身中心：跨 U 设备从起始 U 向上延伸 (uCount-1)/2 个 U，避免与相邻 U 位重叠。
  const cy = y + ((uCount - 1) / 2) * U_H;
  const frontZ = z + RACK_D / 2 - 0.04;
  const chassisMat = mat(color, 0.68, 0.24);
  // 轻微自发光：机柜内部背光较暗，让设备状态色在开门后依然清晰可辨。
  chassisMat.emissive = chassisMat.color.clone().multiplyScalar(0.18);
  const face = new Mesh(new BoxGeometry(RACK_W * 0.86, bodyH, depth), chassisMat);
  face.position.set(x, cy, frontZ - depth / 2);
  face.castShadow = true;
  if (pickInfo) {
    face.userData = { ...pickInfo };
    deviceTargets.push(face);
  }
  g.add(face);

  // 面板状态灯：电源常亮微呼吸、硬盘高频不规则、网络中频，异常状态额外红闪。
  const specs: { kind: LedKind; dx: number; color: number }[] = [
    { kind: 'power', dx: -0.34, color },
    { kind: 'disk', dx: -0.27, color: p.info },
    { kind: 'net', dx: -0.2, color: p.primary }
  ];
  if (pickInfo && (pickInfo.status === '维修中' || pickInfo.status === '报废')) {
    specs.push({ kind: 'alarm', dx: -0.13, color: p.error });
  }
  const ledGeo = new CylinderGeometry(0.009, 0.009, 0.006, 8);
  specs.forEach((spec, k) => {
    const led = new Mesh(ledGeo, new MeshBasicMaterial({ color: spec.color, transparent: true }));
    led.rotation.x = Math.PI / 2;
    led.position.set(x + RACK_W * spec.dx, cy, frontZ + 0.006);
    g.add(led);
    leds.push({ mesh: led, phase: index * 0.7 + k * 1.1, base: spec.color, kind: spec.kind });
  });

  // 两侧把手 + 中部通风孔阵列：让机箱正面像真实服务器而非纯色块。
  const detailMat = mat(p.metal, 0.5, 0.55);
  for (const dx of [-0.4, 0.4]) {
    const ear = new Mesh(new BoxGeometry(0.035, bodyH * 0.9, 0.02), detailMat);
    ear.position.set(x + RACK_W * dx, cy, frontZ + 0.012);
    g.add(ear);
  }
  const ventMat = new MeshBasicMaterial({ color: p.background });
  for (let vx = 0; vx < 4; vx += 1) {
    const vent = new Mesh(new PlaneGeometry(0.008, bodyH * 0.38), ventMat);
    vent.position.set(x + RACK_W * (0.06 + vx * 0.075), cy, frontZ + 0.008);
    g.add(vent);
  }
}

/** 机柜建模依赖：调色板 + 设备状态色 + 设备拾取信息 */
export interface RackBuildOptions {
  p: DcimPalette;
  deviceColors: Map<string, number>;
  deviceInfo: Map<string, DevicePickInfo>;
}

/** 单个机柜：柜体、网孔门、侧板、顶盖、底座、脚轮、逐 U 位面板、编号牌 */
function buildOne(placed: PlacedRack, deps: RackBuildOptions): RackBuild {
  const { p, deviceColors, deviceInfo } = deps;
  const { rack, x, z, h, bodyColor } = placed;
  const g = new Group();
  g.name = `机柜 ${rack.rackCode}`;
  const pickTargets: Mesh[] = [];
  const deviceTargets: Mesh[] = [];
  const doorTargets: Mesh[] = [];
  const doors: DoorState[] = [];
  const leds: RackBuild['leds'] = [];

  // 柜体改框架：四角立柱 + 背板 + 顶底，内部中空，开门后能看到一台台立体设备。
  // 负载率热力色改由前立柱表达，仍一眼可辨；拾取用一个不可见的整柜代理盒承载 rackId。
  const innerH = h - RACK_BASE - RACK_TOP;
  const cy = innerH / 2 + RACK_BASE;
  const postMat = mat(bodyColor.getHex(), 0.72, 0.18);
  for (const px of [-1, 1]) {
    for (const pz of [-1, 1]) {
      const post = new Mesh(new BoxGeometry(0.035, innerH, 0.035), postMat);
      post.position.set(x + px * (RACK_W / 2 - 0.02), cy, z + pz * (RACK_D / 2 - 0.02));
      post.castShadow = true;
      g.add(post);
    }
  }
  // 背板：深色金属薄板，封住机柜后部，避免从背后看穿。
  const back = new Mesh(new BoxGeometry(RACK_W, innerH, 0.02), mat(p.metal, 0.7, 0.3));
  back.position.set(x, cy, z - RACK_D / 2 + 0.01);
  g.add(back);
  // 拾取代理：覆盖整柜的透明盒，仅承载 rackId，不渲染。
  const pickProxy = new Mesh(new BoxGeometry(RACK_W, h, RACK_D), new MeshBasicMaterial({ visible: false }));
  pickProxy.position.set(x, h / 2, z);
  pickProxy.userData.rackId = rack.id;
  g.add(pickProxy);
  pickTargets.push(pickProxy);

  // 底座与顶盖：深色金属，界定机柜上下边界。
  const base = new Mesh(new BoxGeometry(RACK_W, RACK_BASE, RACK_D), mat(p.metal, 0.6, 0.4));
  base.position.set(x, RACK_BASE / 2, z);
  const top = new Mesh(new BoxGeometry(RACK_W + 0.02, RACK_TOP, RACK_D + 0.02), mat(bodyColor.getHex(), 0.6, 0.4));
  top.position.set(x, h - RACK_TOP / 2, z);
  g.add(base, top);

  // 可开合网孔前门：铰链在柜体左前角，整组绕 Y 轴向外旋转；开门后露出内部逐 U 位服务器面板。
  // 门板用 DoubleSide，旋转过程中从侧面也能看见；半透明网孔保留"关门可见设备轮廓"的真实感。
  const doorTex: Texture = meshDoorTexture(p);
  const doorMat = new MeshStandardMaterial({
    map: doorTex,
    color: 0xffffff,
    roughness: 0.8,
    metalness: 0.35,
    transparent: true,
    opacity: 0.55,
    side: DoubleSide
  });
  const doorH = h - RACK_BASE - RACK_TOP - 0.1;
  const doorW = RACK_W * 0.9;
  const doorCenterY = (h - RACK_BASE - RACK_TOP) / 2 + RACK_BASE;
  // 铰链组原点在门左侧，门板相对原点向右延伸 doorW；绕 Y 轴负向旋转即向外（+z）开门。
  const doorGroup = new Group();
  const hingeX = x - RACK_W / 2 + 0.02;
  doorGroup.position.set(hingeX, doorCenterY, z + RACK_D / 2 + 0.055);

  const doorPanel = new Mesh(new PlaneGeometry(doorW, doorH), doorMat);
  doorPanel.position.set(doorW / 2, 0, 0);
  doorPanel.userData = { rackId: rack.id, isDoor: true };
  doorGroup.add(doorPanel);
  doorTargets.push(doorPanel);

  // 门框上下沿 + 竖向把手 + 锁扣：跟随门组旋转，增强实体机柜质感。
  const frameMat = mat(p.metal, 0.6, 0.4);
  for (const fy of [-doorH / 2, doorH / 2]) {
    const rail = new Mesh(new BoxGeometry(doorW, 0.022, 0.022), frameMat);
    rail.position.set(doorW / 2, fy, 0);
    doorGroup.add(rail);
  }
  const handle = new Mesh(new BoxGeometry(0.02, 0.26, 0.03), mat(p.metal, 0.4, 0.6));
  handle.position.set(doorW - 0.05, 0, 0.032);
  const lock = new Mesh(new BoxGeometry(0.05, 0.05, 0.02), mat(p.metal, 0.5, 0.5));
  lock.position.set(doorW - 0.05, 0, 0.048);
  doorGroup.add(handle, lock);

  g.add(doorGroup);
  doors.push({ rackId: rack.id, group: doorGroup, isOpen: false, targetAngle: 0 });

  // 侧板拉丝纹理：减弱纯色塑料感。
  const sideTex: Texture = brushedMetalTexture(p);
  const sideMat = new MeshStandardMaterial({ map: sideTex, color: 0xffffff, roughness: 0.6, metalness: 0.35 });
  for (const sx of [-1, 1]) {
    const side = new Mesh(new PlaneGeometry(RACK_D, h - RACK_BASE - RACK_TOP - 0.1), sideMat);
    side.rotation.y = Math.PI / 2;
    side.position.set(x + sx * (RACK_W / 2 + 0.001), (h - RACK_BASE - RACK_TOP) / 2 + RACK_BASE, z);
    g.add(side);
  }

  // 逐 U 位服务器面板：只画 frontView 里已占用的 U 位，预留用警示色、空闲留空。
  rack.frontView.forEach((unit, i) => {
    if (unit.status === '空闲') return;
    const color = unit.deviceId ? (deviceColors.get(unit.deviceId) ?? p.idle) : p.warning;
    // 预留位没有资产，不做设备拾取；已占用位优先取资产台账的 U 数与名称，缺失时回退立面快照。
    const pickInfo: DevicePickInfo | null = unit.deviceId
      ? (deviceInfo.get(unit.deviceId) ?? {
          deviceId: unit.deviceId,
          rackId: rack.id,
          uStart: unit.u,
          uCount: 1,
          deviceName: unit.deviceName,
          status: unit.status
        })
      : null;
    buildServerUnit({
      g,
      leds,
      deviceTargets,
      y: RACK_BASE + (unit.u - 0.5) * U_H,
      x,
      z,
      color,
      p,
      index: i,
      uCount: pickInfo?.uCount ?? 1,
      pickInfo
    });
  });

  // 脚轮：四个小圆柱，暗示机柜可移动。
  const wheelGeo = new CylinderGeometry(0.04, 0.04, 0.03, 10);
  const wheelMat = mat(p.metal, 0.5, 0.5);
  for (const wx of [-1, 1]) {
    for (const wz of [-1, 1]) {
      const wheel = new Mesh(wheelGeo, wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x + wx * (RACK_W / 2 - 0.08), 0.02, z + wz * (RACK_D / 2 - 0.08));
      g.add(wheel);
    }
  }

  // 编号牌交由 DOM 标签层渲染（可点击联动聚焦），避免 3D 精灵与 DOM 标签重复。

  return { group: g, pickTargets, deviceTargets, doorTargets, doors, leds };
}

export function buildRacks(
  placed: PlacedRack[],
  deps: RackBuildOptions
): {
  group: Group;
  pickTargets: Mesh[];
  deviceTargets: Mesh[];
  doorTargets: Mesh[];
  doors: DoorState[];
  leds: RackBuild['leds'];
} {
  const g = new Group();
  g.name = '机柜阵列';
  const pickTargets: Mesh[] = [];
  const deviceTargets: Mesh[] = [];
  const doorTargets: Mesh[] = [];
  const doors: DoorState[] = [];
  const leds: RackBuild['leds'] = [];
  for (const item of placed) {
    const built = buildOne(item, deps);
    g.add(built.group);
    pickTargets.push(...built.pickTargets);
    deviceTargets.push(...built.deviceTargets);
    doorTargets.push(...built.doorTargets);
    doors.push(...built.doors);
    leds.push(...built.leds);
  }
  return { group: g, pickTargets, deviceTargets, doorTargets, doors, leds };
}
