// DCIM 机房环境构建：架空地板、墙体、天花板灯带、精密空调、配电柜、走线桥架、冷通道标识。
// 全部程序化建模，无外部模型依赖；颜色走注入调色板以适配浅色主题。
// 被依赖：DcimRoomScene3D；依赖：scene-types / scene-textures。
import type { Texture } from 'three';
import {
  BackSide,
  BoxGeometry,
  Color,
  DoubleSide,
  FrontSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry
} from 'three';
import type { DcimPalette } from './scene-types';
import { ROW_GAP } from './scene-types';
import { brushedMetalTexture, floorTexture } from './scene-textures';
import { buildFacilities } from './scene-build-facilities';

const ROOM_W = 16;
const ROOM_D = 12;
const ROOM_H = 3.6;

function mat(color: number, rough = 0.8, metal = 0.05): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}

interface ShellCtx {
  g: Group;
  p: DcimPalette;
  floor: Texture;
}

/** 架空地板 + 三面墙（无天花板：俯视视角下天花板会遮挡机柜，用悬浮灯带表达吊顶） */
function buildShell(ctx: ShellCtx): void {
  const { g, p, floor } = ctx;
  const floorMesh = new Mesh(
    new PlaneGeometry(ROOM_W, ROOM_D),
    new MeshStandardMaterial({ map: floor, color: 0xffffff, roughness: 0.95, metalness: 0.02 })
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  g.add(floorMesh);

  // 墙体用单面 Plane + FrontSide：法线朝机房内侧，从内部看墙完整；相机环绕到墙外侧时背面被剔除，
  // 不会再出现"背光外表面把整个机房盖黑"的问题（旧实现用 BoxGeometry 双面渲染，绕到墙外就是一整块黑板）。
  // 关键：浅色主题下 p.wall（line-color）很深，且后墙背对主光源，用受光材质会被照成纯黑一大片。
  // 故墙体内侧改用不受光的 MeshBasicMaterial + 浅色（floor 与 background 混合），保证任何光照角度都不黑。
  // 外侧再叠一层 BackSide 半透明壳：从机房外看是淡淡玻璃感，仍能透视内部机柜，兼顾空间感与可见性。
  const wallColor = new Color(p.floor).lerp(new Color(p.background), 0.55);
  const wallMat = new MeshBasicMaterial({ color: wallColor, side: FrontSide });
  const shellMat = new MeshBasicMaterial({
    color: wallColor,
    side: BackSide,
    transparent: true,
    opacity: 0.16,
    depthWrite: false
  });
  // 后墙在 -z，法线朝 +z（房内）：Plane 默认法线 +z，无需旋转。
  const back = new Mesh(new PlaneGeometry(ROOM_W, ROOM_H), wallMat);
  back.position.set(0, ROOM_H / 2, -ROOM_D / 2);
  const backShell = new Mesh(new PlaneGeometry(ROOM_W, ROOM_H), shellMat);
  backShell.position.copy(back.position);
  // 左墙在 -x，法线朝 +x：绕 Y 轴 +90°。
  const left = new Mesh(new PlaneGeometry(ROOM_D, ROOM_H), wallMat);
  left.rotation.y = Math.PI / 2;
  left.position.set(-ROOM_W / 2, ROOM_H / 2, 0);
  const leftShell = new Mesh(new PlaneGeometry(ROOM_D, ROOM_H), shellMat);
  leftShell.rotation.y = left.rotation.y;
  leftShell.position.copy(left.position);
  // 右墙在 +x，法线朝 -x：绕 Y 轴 -90°。
  const right = new Mesh(new PlaneGeometry(ROOM_D, ROOM_H), wallMat);
  right.rotation.y = -Math.PI / 2;
  right.position.set(ROOM_W / 2, ROOM_H / 2, 0);
  const rightShell = new Mesh(new PlaneGeometry(ROOM_D, ROOM_H), shellMat);
  rightShell.rotation.y = right.rotation.y;
  rightShell.position.copy(right.position);
  g.add(back, left, right, backShell, leftShell, rightShell);
}

/** 天花板 LED 灯带：沿机柜排方向布置，用自发光材质模拟常亮 */
function buildLights(g: Group, p: DcimPalette): void {
  const strip = new MeshBasicMaterial({ color: new Color(p.background).lerp(new Color(0xffffff), 0.85) });
  for (const z of [-3.2, 0, 3.2]) {
    for (const x of [-4, -1.5, 1.5, 4]) {
      const bar = new Mesh(new BoxGeometry(2.2, 0.05, 0.16), strip);
      bar.position.set(x, ROOM_H - 0.06, z);
      g.add(bar);
    }
  }
}

/** 精密空调：立方体机身 + 顶部出风格栅 + 侧面检修门，沿后墙排列 */
function buildAirConditioners(g: Group, p: DcimPalette): void {
  const body = mat(p.metal, 0.6, 0.25);
  const grid = mat(p.wall, 0.9);
  for (const x of [-5.4, -2.2, 1, 4.2]) {
    const unit = new Group();
    const box = new Mesh(new BoxGeometry(1.5, 2.2, 0.8), body);
    box.position.y = 1.1;
    box.castShadow = true;
    const vent = new Mesh(new BoxGeometry(1.3, 0.06, 0.6), grid);
    vent.position.set(0, 2.22, 0);
    const door = new Mesh(new BoxGeometry(0.03, 1.9, 0.6), grid);
    door.position.set(0.76, 1.15, 0);
    unit.add(box, vent, door);
    unit.position.set(x, 0, -ROOM_D / 2 + 0.9);
    g.add(unit);
  }
}

/** 配电柜与 UPS：沿侧墙排列，用警示色条区分强电区域 */
function buildPowerCabinets(g: Group, p: DcimPalette, brushed: Texture): void {
  const body = new MeshStandardMaterial({ map: brushed, color: 0xffffff, roughness: 0.6, metalness: 0.2 });
  const warn = new MeshBasicMaterial({ color: p.warning });
  for (const z of [-2.4, 0, 2.4]) {
    const cab = new Group();
    const box = new Mesh(new BoxGeometry(0.7, 2, 1.1), body);
    box.position.y = 1;
    box.castShadow = true;
    const stripe = new Mesh(new BoxGeometry(0.72, 0.06, 1.12), warn);
    stripe.position.y = 1.85;
    cab.add(box, stripe);
    cab.position.set(-ROOM_W / 2 + 0.7, 0, z);
    g.add(cab);
  }
}

/** 走线桥架：天花板下网格桥架 + 竖向 offenders，给场景增加纵深与真实感 */
function buildCableTrays(g: Group, p: DcimPalette): void {
  const trayMat = mat(p.metal, 0.7, 0.3);
  for (const z of [-ROW_GAP / 2, ROW_GAP / 2]) {
    const tray = new Mesh(new BoxGeometry(ROOM_W - 2, 0.06, 0.45), trayMat);
    tray.position.set(0, ROOM_H - 0.5, z);
    g.add(tray);
    for (let x = -6; x <= 6; x += 3) {
      const hanger = new Mesh(new BoxGeometry(0.04, 0.5, 0.04), trayMat);
      hanger.position.set(x, ROOM_H - 0.25, z);
      g.add(hanger);
    }
  }
}

/** 冷通道标识：地面两条浅色带 + 箭头方向，说明气流组织 */
function buildColdAisle(g: Group, p: DcimPalette): void {
  const mark = new MeshBasicMaterial({ color: new Color(p.primary).lerp(new Color(p.background), 0.6) });
  const strip = new Mesh(new PlaneGeometry(ROOM_W - 3, 0.5), mark);
  strip.rotation.x = -Math.PI / 2;
  strip.position.y = 0.012;
  g.add(strip);
  const arrowMat = new MeshBasicMaterial({ color: p.primary });
  for (let x = -5; x <= 5; x += 2) {
    const arrow = new Mesh(new PlaneGeometry(0.5, 0.18), arrowMat);
    arrow.rotation.x = -Math.PI / 2;
    arrow.position.set(x, 0.014, 0);
    g.add(arrow);
  }
  // 冷通道封闭玻璃端门：两排机柜之间的通道两端各一扇半透明玻璃门，给场景明确的"封闭冷通道"实体感。
  // 用极低透明度 + depthWrite:false，俯视时不遮挡机柜，也从侧面看得出通道边界。
  const glassMat = new MeshStandardMaterial({
    color: p.glass,
    roughness: 0.15,
    metalness: 0.1,
    transparent: true,
    opacity: 0.22,
    side: DoubleSide,
    depthWrite: false
  });
  const frameMat = mat(p.metal, 0.5, 0.4);
  for (const gx of [-(ROOM_W - 3) / 2, (ROOM_W - 3) / 2]) {
    const glass = new Mesh(new PlaneGeometry(ROW_GAP - 0.3, 2.3), glassMat);
    glass.rotation.y = Math.PI / 2;
    glass.position.set(gx, 1.15, 0);
    g.add(glass);
    // 端门立框：左右两根，强化门体轮廓。
    for (const gz of [-(ROW_GAP - 0.3) / 2, (ROW_GAP - 0.3) / 2]) {
      const post = new Mesh(new BoxGeometry(0.04, 2.3, 0.04), frameMat);
      post.position.set(gx, 1.15, gz);
      g.add(post);
    }
  }
}

/** 墙面分区标识带 + 机柜列导向地贴：后墙与侧墙的横向色带 + 地面编号分区线，提升机房秩序感。 */
function buildWayfinding(g: Group, p: DcimPalette): void {
  const bandMat = new MeshBasicMaterial({ color: new Color(p.primary).lerp(new Color(p.background), 0.45) });
  // 后墙腰线：一条横向色带，打破大片素墙的单调。
  const band = new Mesh(new PlaneGeometry(ROOM_W * 0.9, 0.14), bandMat);
  band.position.set(0, 1.5, -ROOM_D / 2 + 0.02);
  g.add(band);
  // 地面机柜列导向线：两排机柜正前方各一条细线，暗示检修通道边界。
  const guideMat = new MeshBasicMaterial({ color: new Color(p.warning).lerp(new Color(p.background), 0.65) });
  for (const gz of [-ROW_GAP / 2 - 0.9, ROW_GAP / 2 + 0.9]) {
    const guide = new Mesh(new PlaneGeometry(ROOM_W - 3, 0.04), guideMat);
    guide.rotation.x = -Math.PI / 2;
    guide.position.set(0, 0.013, gz);
    g.add(guide);
  }
}

export function buildRoom(p: DcimPalette): Group {
  const g = new Group();
  g.name = '机房环境';
  buildShell({ g, p, floor: floorTexture(p) });
  buildLights(g, p);
  buildAirConditioners(g, p);
  buildPowerCabinets(g, p, brushedMetalTexture(p));
  buildCableTrays(g, p);
  buildColdAisle(g, p);
  buildWayfinding(g, p);
  g.add(buildFacilities(p));
  return g;
}
