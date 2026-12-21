// DCIM 场景相机与交互控制：从主场景抽离，负责 OrbitControls、相机定位/补间、射线拾取与缩放投影。
// 依赖：three、three/addons/controls/OrbitControls、scene-types(DevicePickInfo)。被依赖：DcimRoomScene3D。
// 约束：只做交互与拾取，不做业务判断；门→设备→机柜的拾取优先级与原实现保持一致。
import { Raycaster, Vector2, Vector3 } from 'three';
import type { Mesh, PerspectiveCamera, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { DevicePickInfo } from './scene-types';
import type { SensorPickInfo } from './scene-sensors';
import type { ExtraPickInfo } from './scene-extras';

interface CameraTween {
  from: Vector3;
  to: Vector3;
  fromTarget: Vector3;
  toTarget: Vector3;
  start: number;
}

export interface InteractorCtx {
  container: HTMLElement;
  renderer: WebGLRenderer;
  camera: PerspectiveCamera;
  centers: Map<string, Vector3>;
  rackMeshes: Mesh[];
  deviceMeshes: Mesh[];
  doorMeshes: Mesh[];
  sensorMeshes: Mesh[];
  extraMeshes: Mesh[];
  span: number;
  toggleDoor: (rackId: string) => boolean | null;
}

export class SceneInteractor {
  onSelectRack: ((rackId: string) => void) | null = null;
  onSelectDevice: ((info: DevicePickInfo) => void) | null = null;
  onSelectSensor: ((info: SensorPickInfo) => void) | null = null;
  onSelectExtra: ((info: ExtraPickInfo) => void) | null = null;
  onDoorToggle: ((rackId: string, opened: boolean) => void) | null = null;
  readonly controls: OrbitControls;
  private readonly raycaster = new Raycaster();
  private readonly ndc = new Vector2();
  private readonly tmp = new Vector3();
  private tween: CameraTween | null = null;
  private down = { x: 0, y: 0 };
  private currentRackId = '';
  private width = 1;
  private height = 1;

  constructor(private readonly ctx: InteractorCtx) {
    const { renderer, camera } = ctx;
    this.controls = new OrbitControls(camera, renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.minDistance = 2;
    // 最大距离按机房尺寸收紧，避免镜头拉到墙外叠加背光外壳形成黑屏。
    this.controls.maxDistance = 24;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.1;
    this.bindEvents();
    this.reset();
  }

  reset(): void {
    this.tween = null;
    this.currentRackId = '';
    this.controls.enabled = true;
    const s = this.ctx.span;
    this.ctx.camera.position.set(s * 0.16, s * 0.42, s * 0.92);
    this.controls.target.set(0, 1.1, 0);
    this.controls.update();
  }

  goTo(rackId: string): void {
    const center = this.ctx.centers.get(rackId);
    if (!center) return;
    this.currentRackId = rackId;
    this.controls.enabled = false;
    this.tween = {
      from: this.ctx.camera.position.clone(),
      to: center.clone().add(new Vector3(0.85, 1.05, 1.6)),
      fromTarget: this.controls.target.clone(),
      toTarget: center.clone(),
      start: performance.now()
    };
  }

  setMode(mode: 'orbit' | 'focus'): void {
    if (mode === 'orbit') this.reset();
    else if (this.currentRackId) this.goTo(this.currentRackId);
  }

  zoomBy(factor: number): void {
    const offset = this.ctx.camera.position.clone().sub(this.controls.target);
    offset.setLength(Math.min(24, Math.max(2, offset.length() / factor)));
    this.ctx.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
  }

  /** 巡检巡航逐帧设置相机位姿，并禁用用户拖拽避免与插值冲突。 */
  setView(pos: Vector3, target: Vector3): void {
    this.controls.enabled = false;
    this.ctx.camera.position.copy(pos);
    this.controls.target.copy(target);
    this.controls.update();
  }

  setEnabled(on: boolean): void {
    this.controls.enabled = on;
  }

  resize(w: number, h: number): void {
    if (!w || !h) return;
    this.width = w;
    this.height = h;
    this.ctx.renderer.setSize(w, h, false);
    this.ctx.camera.aspect = w / h;
    this.ctx.camera.updateProjectionMatrix();
  }

  project(v: Vector3): { x: number; y: number; visible: boolean } {
    const p = this.tmp.copy(v);
    p.applyMatrix4(this.ctx.camera.matrixWorldInverse);
    const inFront = p.z < -0.05;
    p.applyMatrix4(this.ctx.camera.projectionMatrix);
    return { x: (p.x * 0.5 + 0.5) * this.width, y: (-p.y * 0.5 + 0.5) * this.height, visible: inFront };
  }

  /** 每帧先推进补间再更新控制器；补间用 easeInOutCubic，无弹跳。 */
  update(now: number): void {
    const t = this.tween;
    if (t) {
      const k = Math.min(1, (now - t.start) / 650);
      const e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
      this.ctx.camera.position.lerpVectors(t.from, t.to, e);
      this.controls.target.lerpVectors(t.fromTarget, t.toTarget, e);
      if (k >= 1) {
        this.tween = null;
        this.controls.enabled = true;
      }
    }
    this.controls.update();
  }

  dispose(): void {
    const el = this.ctx.renderer.domElement;
    el.removeEventListener('pointerdown', this.onPointerDown);
    el.removeEventListener('pointerup', this.onPointerUp);
    el.removeEventListener('wheel', this.onWheel);
    this.controls.dispose();
    this.onSelectRack = null;
    this.onSelectDevice = null;
    this.onSelectSensor = null;
    this.onSelectExtra = null;
    this.onDoorToggle = null;
  }

  private bindEvents(): void {
    const el = this.ctx.renderer.domElement;
    el.addEventListener('pointerdown', this.onPointerDown);
    el.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('wheel', this.onWheel, { passive: false });
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.down = { x: e.clientX, y: e.clientY };
    this.ctx.renderer.domElement.setPointerCapture(e.pointerId);
  };

  private onPointerUp = (e: PointerEvent): void => {
    const el = this.ctx.renderer.domElement;
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    if (Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 5) return;
    const rect = el.getBoundingClientRect();
    this.ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.ctx.camera);
    // 传感器实体最小，优先拾取；其后门 → 设备 → 机柜。
    const sensorHit = this.raycaster.intersectObjects(this.ctx.sensorMeshes, false)[0];
    if (sensorHit) {
      const info = sensorHit.object.userData.sensor as SensorPickInfo | undefined;
      if (info?.sensorId) {
        this.onSelectSensor?.(info);
        return;
      }
    }
    const extraHit = this.raycaster.intersectObjects(this.ctx.extraMeshes, false)[0];
    if (extraHit) {
      const info = extraHit.object.userData.extra as ExtraPickInfo | undefined;
      if (info?.extraId) {
        this.onSelectExtra?.(info);
        return;
      }
    }
    const doorHit = this.raycaster.intersectObjects(this.ctx.doorMeshes, false)[0];
    if (doorHit) {
      const rackId = doorHit.object.userData.rackId as string;
      const opened = this.ctx.toggleDoor(rackId);
      this.onDoorToggle?.(rackId, opened ?? false);
      return;
    }
    const deviceHit = this.raycaster.intersectObjects(this.ctx.deviceMeshes, false)[0];
    if (deviceHit) {
      const info = deviceHit.object.userData as DevicePickInfo;
      if (info.deviceId) {
        this.onSelectDevice?.(info);
        this.goTo(info.rackId);
        return;
      }
    }
    const hit = this.raycaster.intersectObjects(this.ctx.rackMeshes, false)[0];
    if (!hit) return;
    const rackId = hit.object.userData.rackId as string;
    this.onSelectRack?.(rackId);
    this.goTo(rackId);
  };

  private onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.zoomBy(e.deltaY > 0 ? 0.92 : 1.08);
  };
}
