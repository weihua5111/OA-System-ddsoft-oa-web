// DCIM 机房补充设施：消防管道与喷淋头、监控摄像头、环境传感器屏、网络配线架、地面送风板。
// 纯程序化建模，全部为机房常见基础设施，增强场景真实感与密度；不伪造任何台账设备。
// 颜色由调色板注入以适配浅色主题。被依赖：scene-build-room。
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry
} from 'three';
import type { DcimPalette } from './scene-types';
import { RACK_D, RACK_W, ROW_GAP } from './scene-types';

const ROOM_W = 16;
const ROOM_D = 12;
const ROOM_H = 3.6;

function mat(color: number, rough = 0.7, metal = 0.2): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}

/** 消防系统：顶部红色主管 + 分支喷淋头，沿机柜排上方布置。 */
function buildFire(g: Group, p: DcimPalette): void {
  const pipeMat = mat(p.error, 0.65, 0.3);
  const headMat = mat(p.metal, 0.5, 0.5);
  for (const z of [-ROW_GAP / 2, ROW_GAP / 2]) {
    const pipe = new Mesh(new CylinderGeometry(0.05, 0.05, ROOM_W - 2, 10), pipeMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0, ROOM_H - 0.28, z);
    g.add(pipe);
    for (let x = -5.5; x <= 5.5; x += 2.75) {
      const drop = new Mesh(new CylinderGeometry(0.014, 0.014, 0.14, 8), pipeMat);
      drop.position.set(x, ROOM_H - 0.37, z);
      const head = new Mesh(new ConeGeometry(0.05, 0.07, 8), headMat);
      head.position.set(x, ROOM_H - 0.46, z);
      g.add(drop, head);
    }
  }
}

/** 监控摄像头：墙体四角球机 + 支架，球体内嵌深色镜头。 */
function buildCameras(g: Group, p: DcimPalette): void {
  const bodyMat = mat(p.metal, 0.5, 0.45);
  const lensMat = new MeshBasicMaterial({ color: p.background });
  const spots: [number, number][] = [
    [-ROOM_W / 2 + 0.5, -ROOM_D / 2 + 0.6],
    [ROOM_W / 2 - 0.5, -ROOM_D / 2 + 0.6],
    [-ROOM_W / 2 + 0.5, ROOM_D / 2 - 0.6],
    [ROOM_W / 2 - 0.5, ROOM_D / 2 - 0.6]
  ];
  for (const [x, z] of spots) {
    const cam = new Group();
    const arm = new Mesh(new BoxGeometry(0.03, 0.03, 0.3), bodyMat);
    arm.position.set(0, 0, 0.15);
    const dome = new Mesh(new SphereGeometry(0.11, 12, 8), bodyMat);
    dome.position.set(0, -0.06, 0.3);
    const lens = new Mesh(new SphereGeometry(0.045, 10, 6), lensMat);
    lens.position.set(0, -0.09, 0.38);
    cam.add(arm, dome, lens);
    cam.position.set(x, ROOM_H - 0.35, z);
    g.add(cam);
  }
}

/** 环境传感器屏：后墙挂两块温湿度显示屏，屏面自发光主题色。 */
function buildSensorPanels(g: Group, p: DcimPalette): void {
  const frameMat = mat(p.metal, 0.6, 0.4);
  const screenMat = new MeshBasicMaterial({ color: p.info });
  for (const x of [-2.5, 2.5]) {
    const panel = new Group();
    const frame = new Mesh(new BoxGeometry(0.62, 0.42, 0.04), frameMat);
    const screen = new Mesh(new PlaneGeometry(0.54, 0.34), screenMat);
    screen.position.z = 0.021;
    panel.add(frame, screen);
    panel.position.set(x, 1.9, -ROOM_D / 2 + 0.04);
    g.add(panel);
  }
}

/** 网络配线架：机柜列头的小型配线柜，顶部理线环 + 端口阵列，增加设备密度。 */
function buildPatchPanels(g: Group, p: DcimPalette): void {
  const boxMat = mat(p.metal, 0.6, 0.35);
  const portMat = new MeshBasicMaterial({ color: p.primary });
  for (const x of [-(ROW_GAP + RACK_W), ROW_GAP + RACK_W]) {
    const cabinet = new Group();
    const box = new Mesh(new BoxGeometry(RACK_W * 0.8, 1.6, RACK_D * 0.8), boxMat);
    box.position.y = 0.8;
    box.castShadow = true;
    cabinet.add(box);
    // 端口阵列：正面 4 行 x 8 列的小方格，模拟配线架端口。
    for (let row = 0; row < 4; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        const port = new Mesh(new PlaneGeometry(0.03, 0.02), portMat);
        port.position.set(-RACK_W * 0.32 + col * 0.045, 0.5 + row * 0.11, RACK_D * 0.4 + 0.002);
        cabinet.add(port);
      }
    }
    cabinet.position.set(x, 0, 0);
    g.add(cabinet);
  }
}

/** 地面送风板：冷通道内地板的穿孔方板（浅色框 + 深色孔点阵），呼应下送风。 */
function buildFloorVents(g: Group, p: DcimPalette): void {
  const frameMat = new MeshBasicMaterial({ color: p.metal });
  const holeMat = new MeshBasicMaterial({ color: p.background });
  for (const x of [-4, -2, 0, 2, 4]) {
    const tile = new Group();
    const frame = new Mesh(new PlaneGeometry(0.58, 0.58), frameMat);
    frame.rotation.x = -Math.PI / 2;
    tile.add(frame);
    for (let hx = -2; hx <= 2; hx += 1) {
      for (let hz = -2; hz <= 2; hz += 1) {
        const hole = new Mesh(new PlaneGeometry(0.06, 0.06), holeMat);
        hole.rotation.x = -Math.PI / 2;
        hole.position.set(hx * 0.11, 0.001, hz * 0.11);
        tile.add(hole);
      }
    }
    tile.position.set(x, 0.009, 0);
    g.add(tile);
  }
}

export function buildFacilities(p: DcimPalette): Group {
  const g = new Group();
  g.name = '机房设施';
  buildFire(g, p);
  buildCameras(g, p);
  buildSensorPanels(g, p);
  buildPatchPanels(g, p);
  buildFloorVents(g, p);
  return g;
}
