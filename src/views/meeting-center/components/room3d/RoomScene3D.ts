// 20261218-chenweihua：会议室真 3D 场景（three.js 程序化建模 + 站立漫游 / 鸟瞰环绕）。
// 依赖：three、room3d/layout、room3d/textures。被依赖：McRoomTour3D.vue（动态 import，three 单独成片）。
// 约束：几何体全部由会议室数据推算，不引入外部模型；只在画面变化时重绘；dispose() 释放全部 GPU 资源与监听。
import {
  ACESFilmicToneMapping,
  BoxGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PMREMGenerator,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  PointLight,
  Quaternion,
  Raycaster,
  RingGeometry,
  SRGBColorSpace,
  Scene,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderer
} from 'three';
import type { BufferGeometry, Material, WebGLRenderTarget } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MeetingRoom } from '../../demo/types';
import { EYE_HEIGHT, type RoomLayout, type Vec3, type Viewpoint, buildRoomLayout, resolveWalk } from './layout';
import { type RoomTextures, createRoomTextures } from './textures';

export type TourMode = 'walk' | 'orbit';

/** 竖直面的朝向：px / nx = 朝 ±X，pz / nz = 朝 ±Z */
type Facing = 'px' | 'nx' | 'pz' | 'nz';

interface Size {
  w: number;
  h: number;
  d: number;
}

interface Spot {
  x: number;
  y: number;
  z: number;
}

interface FaceOpts {
  len: number;
  h: number;
  at: Spot;
  facing: Facing;
  mat: Material;
  /** 贴图一个循环对应的米数；不填则整张铺一次 */
  tile?: number;
}

interface Mats {
  carpet: MeshStandardMaterial;
  carpetDark: MeshStandardMaterial;
  wall: MeshStandardMaterial;
  ceiling: MeshStandardMaterial;
  soffit: MeshStandardMaterial;
  concrete: MeshStandardMaterial;
  wood: MeshStandardMaterial;
  dark: MeshStandardMaterial;
  metal: MeshStandardMaterial;
  frame: MeshStandardMaterial;
  fabric: MeshStandardMaterial;
  tablet: MeshStandardMaterial;
  glass: MeshStandardMaterial;
  blind: MeshStandardMaterial;
  boothGlass: MeshStandardMaterial;
  screen: MeshBasicMaterial;
  tv: MeshBasicMaterial;
  whiteboard: MeshStandardMaterial;
  projector: MeshStandardMaterial;
  door: MeshStandardMaterial;
  leaf: MeshStandardMaterial;
  pot: MeshStandardMaterial;
  cove: MeshBasicMaterial;
  downlight: MeshBasicMaterial;
  nozzle: MeshStandardMaterial;
  backdrop: MeshBasicMaterial;
  hotspot: MeshBasicMaterial;
}

interface CameraTween {
  from: Vector3;
  to: Vector3;
  fromYaw: number;
  toYaw: number;
  fromPitch: number;
  toPitch: number;
  start: number;
  dur: number;
}

/** 站立视场角对齐实景图的 24mm 镜头，构图才和照片一致 */
const WALK_FOV = 54;
const ORBIT_FOV = 45;
const MIN_FOV = 38;
const MAX_FOV = 80;
/** 拖动环视灵敏度：弧度 / 像素 */
const DRAG_K = 0.0032;
const WALK_SPEED = 2.4;
const CLICK_SLOP = 5;
const MARKER_MS = 900;
const MOVE_KEYS = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift']);
const FACING_ROT: Record<Facing, number> = { px: Math.PI / 2, nx: -Math.PI / 2, pz: 0, nz: Math.PI };

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function easeInOut(k: number): number {
  return k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
}

/** 取最短转向角，避免绕远路转一圈 */
function shortestAngle(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return from + d;
}

function merge(parts: BufferGeometry[], groups = false): BufferGeometry {
  // RoundedBoxGeometry 是非索引几何体，圆柱/方盒是索引几何体，混着合并会直接失败 → 统一转非索引
  const flat = parts.map(p => (p.index ? p.toNonIndexed() : p));
  const merged = mergeGeometries(flat, groups);
  if (!merged) throw new Error('几何体合并失败');
  return merged;
}

/** 平面：UV 按实际尺寸铺贴图（tile = 一个贴图循环对应的米数） */
function tiledPlane(w: number, h: number, tile: number): PlaneGeometry {
  const geo = new PlaneGeometry(w, h);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * (w / tile), uv.getY(i) * (h / tile));
  return geo;
}

/** 椅子：坐垫 + 靠背（织物）、四条腿（金属），报告厅再加右侧写字板与侧板 */
function chairGeometry(withTablet: boolean): BufferGeometry {
  const seat = new RoundedBoxGeometry(0.5, 0.1, 0.48, 3, 0.04);
  seat.translate(0, 0.46, 0.02);
  const back = new RoundedBoxGeometry(0.5, 0.56, 0.075, 4, 0.055);
  back.rotateX(-0.13);
  back.translate(0, 0.8, -0.25);
  const legs: BufferGeometry[] = [];
  for (const [lx, lz] of [
    [-0.22, -0.2],
    [0.22, -0.2],
    [-0.22, 0.22],
    [0.22, 0.22]
  ]) {
    const leg = new CylinderGeometry(0.016, 0.016, 0.44, 8);
    leg.translate(lx, 0.22, lz);
    legs.push(leg);
  }
  const parts = [merge([seat, back]), merge(legs)];
  if (withTablet) {
    // 实景图里写字板与侧板都在坐者右手边（椅子朝 +z，右手边是 -x）
    const arm = new BoxGeometry(0.03, 0.03, 0.34);
    arm.translate(-0.27, 0.66, 0.04);
    const pad = new RoundedBoxGeometry(0.3, 0.022, 0.23, 2, 0.01);
    pad.translate(-0.3, 0.69, 0.16);
    const side = new BoxGeometry(0.035, 0.2, 0.36);
    side.translate(-0.265, 0.61, 0.02);
    parts.push(merge([arm, pad, side]));
  }
  return merge(parts, true);
}

function createMats(tex: RoomTextures): Mats {
  // 木纹默认沿贴图横向，旋转 90° 让纹理顺着桌面长边走
  tex.wood.center.set(0.5, 0.5);
  tex.wood.rotation = Math.PI / 2;
  return {
    carpet: new MeshStandardMaterial({ map: tex.carpet, normalMap: tex.carpetNormal, roughness: 0.96 }),
    carpetDark: new MeshStandardMaterial({ color: 0x55514c, roughness: 0.95 }),
    wall: new MeshStandardMaterial({ map: tex.wall, roughness: 0.86 }),
    ceiling: new MeshStandardMaterial({
      map: tex.ceiling,
      emissive: 0xffffff,
      emissiveMap: tex.cove,
      emissiveIntensity: 0.75,
      roughness: 0.95
    }),
    // 实景图里跌级是清水混凝土色带，不是白色乳胶漆
    soffit: new MeshStandardMaterial({ color: 0x9a948a, roughness: 0.9 }),
    concrete: new MeshStandardMaterial({ color: 0xa8a49d, roughness: 0.86 }),
    wood: new MeshStandardMaterial({ map: tex.wood, roughness: 0.55 }),
    dark: new MeshStandardMaterial({ color: 0x2c2e31, roughness: 0.45, metalness: 0.55 }),
    metal: new MeshStandardMaterial({ color: 0x8f9092, roughness: 0.35, metalness: 0.85 }),
    frame: new MeshStandardMaterial({ color: 0x9da0a3, roughness: 0.45, metalness: 0.25 }),
    fabric: new MeshStandardMaterial({ map: tex.fabric, normalMap: tex.fabricNormal, roughness: 0.95 }),
    tablet: new MeshStandardMaterial({ color: 0x2e2a27, roughness: 0.5 }),
    glass: new MeshStandardMaterial({
      color: 0xcfe3f2,
      roughness: 0.05,
      transparent: true,
      opacity: 0.16,
      depthWrite: false
    }),
    // 实景图里卷帘是深炭灰，逆光下比墙面暗
    blind: new MeshStandardMaterial({
      color: 0x5b5d60,
      roughness: 0.92,
      transparent: true,
      opacity: 0.94,
      side: DoubleSide
    }),
    boothGlass: new MeshStandardMaterial({
      color: 0xbfd4e6,
      roughness: 0.08,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      side: DoubleSide
    }),
    // 未点亮的幕布在实景图里是一整块均匀的灰：不吃点光源，否则正对的那盏灯会在幕上留下光斑
    screen: new MeshBasicMaterial({ color: 0x7d7a76, toneMapped: false }),
    tv: new MeshBasicMaterial({ color: 0x26282b, toneMapped: false }),
    whiteboard: new MeshStandardMaterial({ color: 0xdfe1df, roughness: 0.5 }),
    projector: new MeshStandardMaterial({ color: 0x2f3032, roughness: 0.45, metalness: 0.3 }),
    door: new MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.6 }),
    leaf: new MeshStandardMaterial({ color: 0x3f7a4a, roughness: 0.8 }),
    pot: new MeshStandardMaterial({ color: 0xe9e6e1, roughness: 0.6 }),
    cove: new MeshBasicMaterial({ color: 0xffdcae }),
    downlight: new MeshBasicMaterial({ color: 0xfff3e0 }),
    nozzle: new MeshStandardMaterial({ map: tex.nozzle, roughness: 0.5 }),
    backdrop: new MeshBasicMaterial({ map: tex.skyline, toneMapped: false }),
    hotspot: new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false })
  };
}

export class RoomScene3D {
  readonly layout: RoomLayout;
  /** 每次重绘后回调，供外层同步站位标签位置 */
  onFrame: (() => void) | null = null;

  private readonly container: HTMLElement;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera: PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly pmrem: PMREMGenerator;
  private readonly envTarget: WebGLRenderTarget;
  private readonly mats: Mats;
  private readonly marker: Mesh;
  private readonly markerMat: MeshBasicMaterial;
  private readonly observer: ResizeObserver;
  private readonly raycaster = new Raycaster();
  private readonly ndc = new Vector2();
  private readonly floorPlane = new Plane(new Vector3(0, 1, 0), 0);
  private readonly tmp = new Vector3();
  private readonly walkPos = new Vector3();
  private readonly keys = new Set<string>();
  /** 吊顶与跌级：鸟瞰时整体隐藏，否则会挡住房间 */
  private readonly ceilingParts: Mesh[] = [];
  private mode: TourMode = 'walk';
  private yaw = 0;
  private pitch = 0;
  private fov = WALK_FOV;
  private orbitBase = 1;
  private tween: CameraTween | null = null;
  private markerAt = 0;
  private dragging = false;
  private moved = 0;
  private lastX = 0;
  private lastY = 0;
  private width = 1;
  private height = 1;
  private dirty = true;
  private lastTick = 0;
  private raf = 0;

  constructor(container: HTMLElement, room: MeetingRoom) {
    this.container = container;
    this.layout = buildRoomLayout(room);

    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.domElement.className = 'rt3d-canvas';
    container.appendChild(this.renderer.domElement);

    this.pmrem = new PMREMGenerator(this.renderer);
    this.envTarget = this.pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envTarget.texture;
    this.scene.environmentIntensity = 0.25;
    // 鸟瞰时窗外没有远景背板可看，底色用天空色，玻璃才不会发黑
    this.scene.background = new Color(0xdbe4ec);

    this.camera = new PerspectiveCamera(WALK_FOV, 1, 0.05, 160);
    this.mats = createMats(createRoomTextures(this.layout));
    this.buildScene();

    this.markerMat = this.mats.hotspot.clone();
    this.marker = new Mesh(new RingGeometry(0.18, 0.24, 40), this.markerMat);
    this.marker.rotation.x = -Math.PI / 2;
    this.marker.visible = false;
    this.scene.add(this.marker);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.minDistance = 2.5;
    this.controls.maxDistance = Math.max(this.layout.width, this.layout.depth) * 1.6;
    this.controls.minPolarAngle = 0.2;
    this.controls.maxPolarAngle = 1.45;
    this.controls.enabled = false;
    this.controls.addEventListener('change', () => {
      this.dirty = true;
    });

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(container);
    this.bindEvents();
    this.resize();
    this.goTo(this.layout.viewpoints[0], true);
    this.lastTick = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  get currentMode(): TourMode {
    return this.mode;
  }

  /** 缩放百分比：站立按视场角，鸟瞰按相机距离 */
  get zoomPercent(): number {
    if (this.mode === 'walk') return Math.round((WALK_FOV / this.fov) * 100);
    return Math.round((this.orbitBase / this.camera.position.distanceTo(this.controls.target)) * 100);
  }

  setMode(mode: TourMode): void {
    if (mode === this.mode) return;
    this.mode = mode;
    this.tween = null;
    for (const part of this.ceilingParts) part.visible = mode === 'walk';
    if (mode === 'orbit') {
      const { width, depth, height } = this.layout;
      this.camera.fov = ORBIT_FOV;
      this.camera.updateProjectionMatrix();
      // 机位对齐实景鸟瞰图：后左上方俯视
      this.camera.position.set(-width * 0.3, height + 1.9, depth * 0.55);
      this.controls.target.set(-0.4, 0.9, -1.2);
      this.controls.enabled = true;
      this.controls.update();
      this.orbitBase = this.camera.position.distanceTo(this.controls.target);
    } else {
      this.controls.enabled = false;
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
      this.applyWalk();
    }
    this.dirty = true;
  }

  /** 走到指定站位并转向它的注视点 */
  goTo(vp: Viewpoint, instant = false): void {
    if (this.mode !== 'walk') this.setMode('walk');
    const { pos, look } = vp;
    const dir = new Vector3(look.x - pos.x, look.y - pos.y, look.z - pos.z).normalize();
    const yaw = Math.atan2(-dir.x, -dir.z);
    const pitch = Math.asin(clamp(dir.y, -1, 1));
    const to = new Vector3(pos.x, pos.y, pos.z);
    if (instant) {
      this.walkPos.copy(to);
      this.yaw = yaw;
      this.pitch = pitch;
      this.applyWalk();
      return;
    }
    this.tween = {
      from: this.walkPos.clone(),
      to,
      fromYaw: this.yaw,
      toYaw: shortestAngle(this.yaw, yaw),
      fromPitch: this.pitch,
      toPitch: pitch,
      start: performance.now(),
      dur: 700
    };
  }

  /** factor > 1 放大：站立改视场角，鸟瞰推近相机 */
  zoomBy(factor: number): void {
    if (this.mode === 'walk') {
      this.fov = clamp(this.fov / factor, MIN_FOV, MAX_FOV);
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    } else {
      const offset = this.camera.position.clone().sub(this.controls.target);
      offset.setLength(clamp(offset.length() / factor, this.controls.minDistance, this.controls.maxDistance));
      this.camera.position.copy(this.controls.target).add(offset);
      this.controls.update();
    }
    this.dirty = true;
  }

  reset(): void {
    this.fov = WALK_FOV;
    this.setMode('walk');
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
    this.goTo(this.layout.viewpoints[0]);
  }

  /** 世界坐标 → 容器内 CSS 像素 */
  project(p: Vec3): { x: number; y: number; visible: boolean } {
    const v = this.tmp.set(p.x, p.y, p.z);
    const dist = v.distanceTo(this.camera.position);
    v.applyMatrix4(this.camera.matrixWorldInverse);
    const inFront = v.z < -0.05;
    v.applyMatrix4(this.camera.projectionMatrix);
    return {
      x: (v.x * 0.5 + 0.5) * this.width,
      y: (-v.y * 0.5 + 0.5) * this.height,
      visible: inFront && dist > 0.9
    };
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onPointerDown);
    el.removeEventListener('pointermove', this.onPointerMove);
    el.removeEventListener('pointerup', this.onPointerUp);
    el.removeEventListener('pointercancel', this.onPointerUp);
    el.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.controls.dispose();

    this.scene.traverse(obj => {
      if (obj instanceof InstancedMesh) obj.dispose();
      const mesh = obj as Mesh;
      mesh.geometry?.dispose();
      let mats: Material[] = [];
      if (Array.isArray(mesh.material)) mats = mesh.material;
      else if (mesh.material) mats = [mesh.material];
      for (const m of mats) {
        for (const value of Object.values(m)) if (value instanceof Texture) value.dispose();
        m.dispose();
      }
    });
    this.envTarget.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
    el.remove();
    this.onFrame = null;
  }

  /* ---------- 建模 ---------- */

  private addBox(size: Size, at: Spot, mat: Material): Mesh {
    const mesh = new Mesh(new BoxGeometry(size.w, size.h, size.d), mat);
    mesh.position.set(at.x, at.y, at.z);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    return mesh;
  }

  /** 朝向房间内侧的竖直面：墙面、吊顶跌级立面 */
  private addFace(o: FaceOpts): Mesh {
    const geo = o.tile ? tiledPlane(o.len, o.h, o.tile) : new PlaneGeometry(o.len, o.h);
    const face = new Mesh(geo, o.mat);
    face.position.set(o.at.x, o.at.y, o.at.z);
    face.rotation.y = FACING_ROT[o.facing];
    face.receiveShadow = true;
    this.scene.add(face);
    return face;
  }

  /** 朝下的水平面：吊顶、跌级底面（鸟瞰时从上方看不到） */
  private addCeilingFace(size: Size, at: Spot, mat: Material): Mesh {
    const face = new Mesh(new PlaneGeometry(size.w, size.d), mat);
    face.rotation.x = Math.PI / 2;
    face.position.set(at.x, at.y, at.z);
    this.scene.add(face);
    this.ceilingParts.push(face);
    return face;
  }

  private buildScene(): void {
    this.buildShell();
    this.buildWindows();
    this.buildScreen();
    this.buildProjector();
    this.buildTable();
    this.buildPodium();
    this.buildCabinet();
    this.buildBench();
    this.buildWhiteboard();
    this.buildBooth();
    this.buildPlants();
    this.buildDoor();
    this.buildCeilingLights();
    this.buildSeats();
    this.buildLights();
    this.buildHotspots();
  }

  private buildShell(): void {
    const { width: W, depth: D, height: H, soffit } = this.layout;
    const floor = new Mesh(tiledPlane(W, D, 1), this.mats.carpet);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    this.addCeilingFace({ w: W, h: 0, d: D }, { x: 0, y: H, z: 0 }, this.mats.ceiling);

    const wall = { mat: this.mats.wall, tile: 2.4 };
    this.addFace({ len: W, h: H, at: { x: 0, y: H / 2, z: -D / 2 }, facing: 'pz', ...wall });
    this.addFace({ len: W, h: H, at: { x: 0, y: H / 2, z: D / 2 }, facing: 'nz', ...wall });
    this.addFace({ len: D, h: H, at: { x: W / 2, y: H / 2, z: 0 }, facing: 'nx', ...wall });

    this.addBox({ w: W, h: 0.1, d: 0.02 }, { x: 0, y: 0.05, z: -D / 2 + 0.011 }, this.mats.dark);
    this.addBox({ w: W, h: 0.1, d: 0.02 }, { x: 0, y: 0.05, z: D / 2 - 0.011 }, this.mats.dark);
    this.addBox({ w: 0.02, h: 0.1, d: D }, { x: W / 2 - 0.011, y: 0.05, z: 0 }, this.mats.dark);
    this.addBox({ w: 0.3, h: H, d: 0.3 }, { x: -W / 2 + 0.15, y: H / 2, z: -D / 2 + 0.15 }, this.mats.concrete);
    this.addBox({ w: 0.3, h: H, d: 0.3 }, { x: -W / 2 + 0.15, y: H / 2, z: D / 2 - 0.15 }, this.mats.concrete);

    // 吊顶跌级：底面 + 朝内立面，灯槽压在立面上沿
    const { w: sw, h: sh } = soffit;
    const y = H - sh;
    this.addCeilingFace({ w: sw, h: 0, d: D }, { x: -W / 2 + sw / 2, y, z: 0 }, this.mats.soffit);
    this.addCeilingFace({ w: sw, h: 0, d: D }, { x: W / 2 - sw / 2, y, z: 0 }, this.mats.soffit);
    this.addCeilingFace({ w: W - sw * 2, h: 0, d: sw }, { x: 0, y, z: -D / 2 + sw / 2 }, this.mats.soffit);
    this.addCeilingFace({ w: W - sw * 2, h: 0, d: sw }, { x: 0, y, z: D / 2 - sw / 2 }, this.mats.soffit);
    const face = { h: sh, mat: this.mats.soffit };
    const inner = [
      this.addFace({ len: D, at: { x: -W / 2 + sw, y: y + sh / 2, z: 0 }, facing: 'px', ...face }),
      this.addFace({ len: D, at: { x: W / 2 - sw, y: y + sh / 2, z: 0 }, facing: 'nx', ...face }),
      this.addFace({ len: W - sw * 2, at: { x: 0, y: y + sh / 2, z: -D / 2 + sw }, facing: 'pz', ...face }),
      this.addFace({ len: W - sw * 2, at: { x: 0, y: y + sh / 2, z: D / 2 - sw }, facing: 'nz', ...face })
    ];
    this.ceilingParts.push(...inner);
  }

  private buildWindows(): void {
    const { width: W, depth: D, height: H, soffit } = this.layout;
    const head = H - soffit.h;
    const glass = new Mesh(new PlaneGeometry(D, head), this.mats.glass);
    glass.rotation.y = Math.PI / 2;
    glass.position.set(-W / 2, head / 2, 0);
    this.scene.add(glass);

    const bays = Math.max(3, Math.round(D / 1.5));
    const bay = D / bays;
    for (let i = 0; i <= bays; i += 1) {
      const z = -D / 2 + i * bay;
      this.addBox({ w: 0.07, h: head, d: 0.09 }, { x: -W / 2 + 0.035, y: head / 2, z }, this.mats.frame).castShadow =
        true;
    }
    this.addBox({ w: 0.05, h: 0.07, d: D }, { x: -W / 2 + 0.03, y: 1.05, z: 0 }, this.mats.frame).castShadow = true;
    this.addBox({ w: 0.14, h: 0.12, d: D }, { x: -W / 2 + 0.07, y: 0.06, z: 0 }, this.mats.frame);

    // 卷帘：遮住窗上部约三成，底边带配重杆
    const blindH = Math.min(1, head * 0.32);
    for (let i = 0; i < bays; i += 1) {
      const z = -D / 2 + (i + 0.5) * bay;
      const blind = new Mesh(new PlaneGeometry(bay - 0.12, blindH), this.mats.blind);
      blind.rotation.y = Math.PI / 2;
      blind.position.set(-W / 2 + 0.09, head - 0.04 - blindH / 2, z);
      this.scene.add(blind);
      this.addBox(
        { w: 0.035, h: 0.035, d: bay - 0.12 },
        { x: -W / 2 + 0.09, y: head - 0.04 - blindH, z },
        this.mats.frame
      );
    }

    const backdrop = new Mesh(new PlaneGeometry(D * 3, H * 3.2), this.mats.backdrop);
    backdrop.rotation.y = Math.PI / 2;
    backdrop.position.set(-W / 2 - 14, H * 0.75, 0);
    this.scene.add(backdrop);
  }

  private buildScreen(): void {
    const { screen, depth, hasVideoConf, kind } = this.layout;
    if (screen.kind === 'none') return;
    const y = screen.bottom + screen.height / 2;
    const z = -depth / 2 + 0.07;
    const bezel = screen.kind === 'tv' ? 0.05 : 0.025;
    this.addBox(
      { w: screen.width + bezel * 2, h: screen.height + bezel * 2, d: 0.05 },
      { x: 0, y, z: z - 0.03 },
      this.mats.dark
    );
    const panel = new Mesh(
      new PlaneGeometry(screen.width, screen.height),
      screen.kind === 'tv' ? this.mats.tv : this.mats.screen
    );
    panel.position.set(0, y, z);
    this.scene.add(panel);
    // 报告厅按实景图不挂视频会议条，其余房型挂在屏幕下方
    if (hasVideoConf && kind !== 'hall') {
      this.addBox({ w: 0.52, h: 0.08, d: 0.09 }, { x: 0, y: screen.bottom - 0.12, z: z + 0.03 }, this.mats.dark);
    }
  }

  private buildProjector(): void {
    const { projectorPos: p, height } = this.layout;
    if (!p) return;
    const rodLen = height - p.y - 0.08;
    const rod = new Mesh(new CylinderGeometry(0.018, 0.018, rodLen, 10), this.mats.dark);
    rod.position.set(p.x, p.y + 0.08 + rodLen / 2, p.z);
    this.scene.add(rod);

    const body = new Mesh(new RoundedBoxGeometry(0.42, 0.14, 0.34, 3, 0.025), this.mats.projector);
    body.position.set(p.x, p.y, p.z);
    body.castShadow = true;
    this.scene.add(body);

    const lens = new Mesh(new CylinderGeometry(0.05, 0.05, 0.06, 20), this.mats.metal);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(p.x, p.y, p.z - 0.19);
    this.scene.add(lens);
  }

  private buildTable(): void {
    const t = this.layout.table;
    if (!t) return;
    const top = new Mesh(new RoundedBoxGeometry(t.hw * 2, 0.05, t.hd * 2, 4, 0.02), this.mats.wood);
    top.position.set(t.cx, 0.74, t.cz);
    top.castShadow = true;
    top.receiveShadow = true;
    this.scene.add(top);
    for (const sign of [-1, 1]) {
      const z = t.cz + sign * (t.hd - 0.55);
      this.addBox({ w: t.hw * 1.2, h: 0.72, d: 0.07 }, { x: t.cx, y: 0.36, z }, this.mats.dark).castShadow = true;
    }
    this.addBox({ w: 0.12, h: 0.12, d: Math.max(0.4, t.hd * 2 - 1.3) }, { x: t.cx, y: 0.5, z: t.cz }, this.mats.dark);
    if (this.layout.hasVideoConf) {
      const puck = new Mesh(new CylinderGeometry(0.09, 0.1, 0.035, 24), this.mats.dark);
      puck.position.set(t.cx, 0.785, t.cz);
      this.scene.add(puck);
    }
  }

  private buildPodium(): void {
    const p = this.layout.podium;
    if (!p) return;
    const body = new Mesh(new RoundedBoxGeometry(p.hw * 2, 1.05, p.hd * 2, 3, 0.02), this.mats.wood);
    body.position.set(p.cx, 0.525, p.cz);
    body.castShadow = true;
    body.receiveShadow = true;
    const cap = new Mesh(new RoundedBoxGeometry(p.hw * 2 + 0.1, 0.05, p.hd * 2 + 0.08, 3, 0.02), this.mats.wood);
    cap.position.set(p.cx, 1.075, p.cz);
    cap.castShadow = true;
    const mic = new Mesh(new CylinderGeometry(0.012, 0.012, 0.2, 8), this.mats.dark);
    mic.position.set(p.cx + 0.12, 1.2, p.cz - 0.05);
    this.scene.add(body, cap, mic);
  }

  /** 靠窗矮柜：柜体 + 抽屉缝 + 台面设备 */
  private buildCabinet(): void {
    const c = this.layout.cabinet;
    if (!c) return;
    this.addBox({ w: c.hw * 2, h: 0.86, d: c.hd * 2 }, { x: c.cx, y: 0.43, z: c.cz }, this.mats.wood).castShadow = true;
    for (const y of [0.29, 0.58]) {
      this.addBox({ w: 0.012, h: 0.01, d: c.hd * 2 - 0.06 }, { x: c.cx + c.hw + 0.004, y, z: c.cz }, this.mats.dark);
    }
    this.addBox({ w: 0.3, h: 0.13, d: 0.42 }, { x: c.cx, y: 0.925, z: c.cz - c.hd * 0.45 }, this.mats.dark);
  }

  private buildBench(): void {
    const b = this.layout.bench;
    if (!b) return;
    this.addBox({ w: b.hw * 2, h: 0.44, d: b.hd * 2 }, { x: b.cx, y: 0.22, z: b.cz }, this.mats.wood).castShadow = true;
  }

  private buildWhiteboard(): void {
    const { hasWhiteboard, width, depth, kind } = this.layout;
    if (!hasWhiteboard) return;
    const z = kind === 'hall' ? -depth / 2 + 2.6 : 0;
    this.addBox({ w: 0.02, h: 1.3, d: 2.5 }, { x: width / 2 - 0.012, y: 1.5, z }, this.mats.dark);
    this.addBox({ w: 0.03, h: 1.2, d: 2.4 }, { x: width / 2 - 0.035, y: 1.5, z }, this.mats.whiteboard);
    this.addBox({ w: 0.09, h: 0.03, d: 2 }, { x: width / 2 - 0.07, y: 0.86, z }, this.mats.metal);
  }

  private buildBooth(): void {
    const b = this.layout.booth;
    if (!b) return;
    const h = 2.3;
    this.addBox({ w: b.hw * 2, h: 0.1, d: b.hd * 2 }, { x: b.cx, y: 0.05, z: b.cz }, this.mats.carpetDark);
    for (const [sx, sz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1]
    ]) {
      const at = { x: b.cx + sx * b.hw, y: 0.1 + h / 2, z: b.cz + sz * b.hd };
      this.addBox({ w: 0.06, h, d: 0.06 }, at, this.mats.dark);
    }
    this.addBox({ w: b.hw * 2, h: 0.06, d: 0.06 }, { x: b.cx, y: 0.1 + h, z: b.cz - b.hd }, this.mats.dark);
    this.addBox({ w: 0.06, h: 0.06, d: b.hd * 2 }, { x: b.cx - b.hw, y: 0.1 + h, z: b.cz }, this.mats.dark);

    const side = new Mesh(new PlaneGeometry(b.hd * 2, h), this.mats.boothGlass);
    side.rotation.y = -Math.PI / 2;
    side.position.set(b.cx - b.hw, 0.1 + h / 2, b.cz);
    const front = new Mesh(new PlaneGeometry(b.hw * 2, h), this.mats.boothGlass);
    front.rotation.y = Math.PI;
    front.position.set(b.cx, 0.1 + h / 2, b.cz - b.hd);
    this.scene.add(side, front);

    this.addBox({ w: 1.5, h: 0.04, d: 0.5 }, { x: b.cx, y: 0.78, z: b.cz + b.hd - 0.35 }, this.mats.wood);
    for (const sx of [-0.4, 0.4]) {
      this.addBox({ w: 0.42, h: 0.26, d: 0.02 }, { x: b.cx + sx, y: 1.02, z: b.cz + b.hd - 0.5 }, this.mats.dark);
    }
  }

  private buildPlants(): void {
    const { hasPlants, width, depth, kind } = this.layout;
    // 报告厅按实景图不摆绿植（鲜花绿植是会务服务，不是固定陈设）
    if (!hasPlants || kind === 'hall') return;
    const leaves = [
      { x: 0, y: 0.95, z: 0, r: 0.3 },
      { x: 0.16, y: 1.2, z: 0.08, r: 0.24 },
      { x: -0.15, y: 1.15, z: -0.1, r: 0.25 },
      { x: 0.05, y: 1.4, z: -0.05, r: 0.2 },
      { x: -0.08, y: 0.85, z: 0.14, r: 0.22 }
    ];
    for (const [px, pz] of [
      [-width / 2 + 0.65, -depth / 2 + 0.65],
      [width / 2 - 0.65, -depth / 2 + 0.65]
    ]) {
      const pot = new Mesh(new CylinderGeometry(0.2, 0.15, 0.42, 20), this.mats.pot);
      pot.position.set(px, 0.21, pz);
      pot.castShadow = true;
      this.scene.add(pot);
      for (const leaf of leaves) {
        const mesh = new Mesh(new IcosahedronGeometry(leaf.r, 1), this.mats.leaf);
        mesh.position.set(px + leaf.x, leaf.y, pz + leaf.z);
        mesh.castShadow = true;
        this.scene.add(mesh);
      }
    }
  }

  private buildDoor(): void {
    const { width, depth } = this.layout;
    const x = -width / 2 + 1.1;
    this.addBox({ w: 1.08, h: 2.2, d: 0.03 }, { x, y: 1.1, z: depth / 2 - 0.015 }, this.mats.dark);
    this.addBox({ w: 0.95, h: 2.1, d: 0.05 }, { x, y: 1.05, z: depth / 2 - 0.04 }, this.mats.door);
    this.addBox({ w: 0.12, h: 0.03, d: 0.06 }, { x: x + 0.36, y: 1.02, z: depth / 2 - 0.09 }, this.mats.metal);
  }

  private buildCeilingLights(): void {
    const { width: W, depth: D, height: H, soffit } = this.layout;
    const { w: sw, h: sh } = soffit;
    const innerW = W - sw * 2;
    const innerD = D - sw * 2;

    // 灯槽发光条：贴在跌级立面上沿，吊顶上的暖光晕染由自发光贴图完成
    const strips = [
      this.addBox({ w: 0.035, h: 0.04, d: innerD }, { x: -W / 2 + sw + 0.018, y: H - 0.03, z: 0 }, this.mats.cove),
      this.addBox({ w: 0.035, h: 0.04, d: innerD }, { x: W / 2 - sw - 0.018, y: H - 0.03, z: 0 }, this.mats.cove),
      this.addBox({ w: innerW, h: 0.04, d: 0.035 }, { x: 0, y: H - 0.03, z: -D / 2 + sw + 0.018 }, this.mats.cove),
      this.addBox({ w: innerW, h: 0.04, d: 0.035 }, { x: 0, y: H - 0.03, z: D / 2 - sw - 0.018 }, this.mats.cove)
    ];
    this.ceilingParts.push(...strips);

    // 窗侧跌级立面上的一排圆形风口
    const count = Math.max(2, Math.round(innerD / 1.7));
    for (let i = 0; i < count; i += 1) {
      const nozzle = new Mesh(new CircleGeometry(0.13, 28), this.mats.nozzle);
      nozzle.rotation.y = Math.PI / 2;
      nozzle.position.set(-W / 2 + sw + 0.003, H - sh / 2, -innerD / 2 + ((i + 0.5) * innerD) / count);
      this.scene.add(nozzle);
      this.ceilingParts.push(nozzle);
    }

    const nx = Math.max(2, Math.round(W / 2.6));
    const nz = Math.max(2, Math.round(D / 2.4));
    const lamps = new InstancedMesh(new CircleGeometry(0.05, 16), this.mats.downlight, nx * nz);
    const m = new Matrix4();
    let k = 0;
    for (let i = 0; i < nx; i += 1) {
      for (let j = 0; j < nz; j += 1) {
        m.makeRotationX(Math.PI / 2);
        m.setPosition(-innerW / 2 + ((i + 0.5) * innerW) / nx, H - 0.004, -innerD / 2 + ((j + 0.5) * innerD) / nz);
        lamps.setMatrixAt(k, m);
        k += 1;
      }
    }
    lamps.instanceMatrix.needsUpdate = true;
    this.scene.add(lamps);
    this.ceilingParts.push(lamps);
  }

  private buildSeats(): void {
    const { seats, kind } = this.layout;
    if (!seats.length) return;
    const withTablet = kind === 'hall';
    const mats: Material[] = withTablet
      ? [this.mats.fabric, this.mats.metal, this.mats.tablet]
      : [this.mats.fabric, this.mats.metal];
    const mesh = new InstancedMesh(chairGeometry(withTablet), mats, seats.length);
    const m = new Matrix4();
    const q = new Quaternion();
    const up = new Vector3(0, 1, 0);
    const one = new Vector3(1, 1, 1);
    const p = new Vector3();
    seats.forEach((s, i) => {
      q.setFromAxisAngle(up, s.rotY);
      mesh.setMatrixAt(i, m.compose(p.set(s.x, 0, s.z), q, one));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.scene.add(mesh);
  }

  private buildLights(): void {
    const { width: W, depth: D, height: H } = this.layout;
    // 环境贴图只留一点反射，照明主要靠下面几盏灯，房间才有方向感
    this.scene.add(new HemisphereLight(0xffffff, 0xcfcac2, 0.75));

    // 窗外日光：从窗侧斜射进房间，窗棂与家具在地面投下软阴影
    const sun = new DirectionalLight(0xfff6ea, 1.8);
    sun.position.set(-W / 2 - 7, H + 5, -D * 0.2);
    sun.target.position.set(0, 0, D * 0.05);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const r = Math.max(W, D) / 2 + 2;
    const cam = sun.shadow.camera;
    cam.left = -r;
    cam.right = r;
    cam.top = r;
    cam.bottom = -r;
    cam.near = 1;
    cam.far = 40;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target);

    // 窗侧漫射天光：不投影，把靠窗一侧整体提亮
    const sky = new DirectionalLight(0xe8f0ff, 0.7);
    sky.position.set(-W, 2.4, 0);
    sky.target.position.set(W, 1, 0);
    this.scene.add(sky, sky.target);

    // 灯槽暖光：放在房间半高，照墙和椅子，不在天花板上留下光斑
    for (const k of [-0.28, 0.28]) {
      const warm = new PointLight(0xffd7a6, 3, 0, 2);
      warm.position.set(0, H * 0.5, D * k);
      this.scene.add(warm);
    }
  }

  private buildHotspots(): void {
    for (const vp of this.layout.viewpoints) {
      for (const geo of [new RingGeometry(0.17, 0.23, 40), new CircleGeometry(0.08, 24)]) {
        const mark = new Mesh(geo, this.mats.hotspot);
        mark.rotation.x = -Math.PI / 2;
        mark.position.set(vp.pos.x, 0.012, vp.pos.z);
        this.scene.add(mark);
      }
    }
  }

  /* ---------- 交互 ---------- */

  private bindEvents(): void {
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onPointerDown);
    el.addEventListener('pointermove', this.onPointerMove);
    el.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('pointercancel', this.onPointerUp);
    el.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (this.mode !== 'walk' || (e.pointerType === 'mouse' && e.button !== 0)) return;
    this.dragging = true;
    this.moved = 0;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.renderer.domElement.setPointerCapture(e.pointerId);
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.moved += Math.abs(dx) + Math.abs(dy);
    if (this.moved < CLICK_SLOP) return;
    // 抓着场景拖：向右拖，视线左转
    this.yaw += dx * DRAG_K;
    this.pitch = clamp(this.pitch + dy * DRAG_K, -1.2, 1.2);
    this.tween = null;
    this.applyWalk();
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (!this.dragging) return;
    this.dragging = false;
    const el = this.renderer.domElement;
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    if (this.moved < CLICK_SLOP) this.walkToPointer(e);
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.mode !== 'walk') return;
    e.preventDefault();
    this.zoomBy(e.deltaY > 0 ? 0.94 : 1.06);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const target = e.target;
    if (target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    const key = e.key.toLowerCase();
    if (!MOVE_KEYS.has(key)) return;
    this.keys.add(key);
    if (key !== 'shift') e.preventDefault();
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.key.toLowerCase());
  };

  /** 点击地面：走到落点（落点在家具内时由 resolveWalk 推到最近的可行走位置） */
  private walkToPointer(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.floorPlane, this.tmp);
    if (!hit) return;
    const p = resolveWalk(this.layout, hit.x, hit.z);
    if (Math.hypot(p.x - this.walkPos.x, p.z - this.walkPos.z) < 0.3) return;
    this.marker.position.set(p.x, 0.014, p.z);
    this.marker.visible = true;
    this.markerAt = performance.now();
    this.tween = {
      from: this.walkPos.clone(),
      to: new Vector3(p.x, EYE_HEIGHT, p.z),
      fromYaw: this.yaw,
      toYaw: this.yaw,
      fromPitch: this.pitch,
      toPitch: this.pitch,
      start: performance.now(),
      dur: 650
    };
  }

  private applyWalk(): void {
    this.camera.position.copy(this.walkPos);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    this.dirty = true;
  }

  private stepWalk(dt: number): void {
    if (this.mode !== 'walk' || !this.keys.size) return;
    let f = 0;
    let r = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) f += 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) f -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) r += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) r -= 1;
    if (!f && !r) return;
    const len = Math.hypot(f, r);
    const speed = (WALK_SPEED * (this.keys.has('shift') ? 1.8 : 1) * dt) / len;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const nx = this.walkPos.x + (-sin * f + cos * r) * speed;
    const nz = this.walkPos.z + (-cos * f - sin * r) * speed;
    const p = resolveWalk(this.layout, nx, nz);
    this.walkPos.set(p.x, EYE_HEIGHT, p.z);
    this.tween = null;
    this.applyWalk();
  }

  private stepTween(now: number): void {
    const t = this.tween;
    if (!t) return;
    const k = clamp((now - t.start) / t.dur, 0, 1);
    const e = easeInOut(k);
    this.walkPos.lerpVectors(t.from, t.to, e);
    this.yaw = t.fromYaw + (t.toYaw - t.fromYaw) * e;
    this.pitch = t.fromPitch + (t.toPitch - t.fromPitch) * e;
    if (k >= 1) this.tween = null;
    this.applyWalk();
  }

  private stepMarker(now: number): void {
    if (!this.marker.visible) return;
    const k = (now - this.markerAt) / MARKER_MS;
    if (k >= 1) {
      this.marker.visible = false;
    } else {
      this.markerMat.opacity = 0.9 * (1 - k);
      this.marker.scale.setScalar(0.6 + k * 1.1);
    }
    this.dirty = true;
  }

  private resize(): void {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  private tick = (now: number): void => {
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, (now - this.lastTick) / 1000);
    this.lastTick = now;
    this.stepWalk(dt);
    this.stepTween(now);
    this.stepMarker(now);
    const orbitMoved = this.mode === 'orbit' && this.controls.update();
    if (!this.dirty && !orbitMoved) return;
    this.renderer.render(this.scene, this.camera);
    this.dirty = false;
    this.onFrame?.();
  };
}
