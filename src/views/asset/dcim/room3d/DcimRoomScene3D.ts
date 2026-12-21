// DCIM 机房 3D 主场景：编排机房环境/机柜阵列/运行动效，负责渲染循环与资源释放；交互与专业能力分派给独立模块。
// 依赖 three、scene-* 模块；被依赖 DcimRoom3D.vue（动态 import，three 单独成片）。
// 业务色外部注入，场景不识别中文状态；动效、热力、巡检、推演均为演示，非真实采集或控制。
import {
  AmbientLight,
  Clock,
  Color,
  DirectionalLight,
  HemisphereLight,
  PCFSoftShadowMap,
  PerspectiveCamera,
  SRGBColorSpace,
  Scene,
  Vector3,
  WebGLRenderer
} from 'three';
import type { Mesh } from 'three';
import type { DcimPalette, DcimSceneProps, DevicePickInfo, RackSlot } from './scene-types';
import { layoutRacks, statusColor } from './scene-types';
import { buildRoom } from './scene-build-room';
import { buildRacks } from './scene-build-racks';
import type { DoorState } from './scene-build-racks';
import { DeviceHighlighter } from './device-highlight';
import { buildEffects } from './scene-effects';
import type { Animated } from './scene-effects';
import { SceneInteractor } from './scene-interactor';
import { SceneProFeatures } from './scene-pro-features';
import { buildSensorLayer } from './scene-sensors';
import type { SensorLayer, SensorPickInfo, SensorPoint } from './scene-sensors';
import { buildExtraLayer } from './scene-extras';
import type { ExtraLayer, ExtraPickInfo } from './scene-extras';
import type { RackMetric } from './scene-heatmap';
import type { HeatmapMode, HeatmapSample, PatrolStep, SimResult, SimType } from './pro-types';

export type { DcimPalette, DcimSceneProps, DevicePickInfo, RackSlot } from './scene-types';

export class DcimRoomScene3D {
  readonly slots: RackSlot[] = [];
  private readonly container: HTMLElement;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera: PerspectiveCamera;
  private readonly observer: ResizeObserver;
  private readonly clock = new Clock();
  private readonly palette: DcimPalette;
  private readonly animated: Animated;
  private readonly rackMeshes: Mesh[] = [];
  private readonly deviceMeshes: Mesh[] = [];
  private readonly doorMeshes: Mesh[] = [];
  private readonly doors: DoorState[] = [];
  private readonly highlighter: DeviceHighlighter;
  private readonly centers = new Map<string, Vector3>();
  private readonly interactor: SceneInteractor;
  private readonly pro: SceneProFeatures;
  private sensorLayer: SensorLayer | null = null;
  private extraLayer: ExtraLayer | null = null;
  private readonly span: number;
  private motion = true;
  private raf = 0;
  private lastFrame = performance.now();

  get onFrame(): (() => void) | null {
    return this.frameCb;
  }
  set onFrame(cb: (() => void) | null) {
    this.frameCb = cb;
  }
  get onSelectRack(): ((rackId: string) => void) | null {
    return this.interactor.onSelectRack;
  }
  set onSelectRack(cb: ((rackId: string) => void) | null) {
    this.interactor.onSelectRack = cb;
  }
  get onSelectDevice(): ((info: DevicePickInfo) => void) | null {
    return this.interactor.onSelectDevice;
  }
  set onSelectDevice(cb: ((info: DevicePickInfo) => void) | null) {
    this.interactor.onSelectDevice = cb;
  }
  get onDoorToggle(): ((rackId: string, opened: boolean) => void) | null {
    return this.interactor.onDoorToggle;
  }
  set onDoorToggle(cb: ((rackId: string, opened: boolean) => void) | null) {
    this.interactor.onDoorToggle = cb;
  }
  get onSelectSensor(): ((info: SensorPickInfo) => void) | null {
    return this.interactor.onSelectSensor;
  }
  set onSelectSensor(cb: ((info: SensorPickInfo) => void) | null) {
    this.interactor.onSelectSensor = cb;
  }
  get onSelectExtra(): ((info: ExtraPickInfo) => void) | null {
    return this.interactor.onSelectExtra;
  }
  set onSelectExtra(cb: ((info: ExtraPickInfo) => void) | null) {
    this.interactor.onSelectExtra = cb;
  }
  get onPatrolStep(): ((step: PatrolStep) => void) | null {
    return this.pro.onPatrolStep;
  }
  set onPatrolStep(cb: ((step: PatrolStep) => void) | null) {
    this.pro.onPatrolStep = cb;
  }
  private frameCb: (() => void) | null = null;

  constructor(container: HTMLElement, props: DcimSceneProps) {
    this.container = container;
    this.palette = props.palette;
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.renderer.domElement.className = 'dcim3d-canvas';
    container.appendChild(this.renderer.domElement);
    this.scene.background = new Color(this.palette.background);
    this.camera = new PerspectiveCamera(45, 1, 0.1, 200);

    this.buildLights();
    const placed = layoutRacks(props.rackDetails, this.palette);
    this.scene.add(buildRoom(this.palette));
    const deviceColors = new Map<string, number>();
    const deviceInfo = new Map<string, DevicePickInfo>();
    for (const d of props.devices) {
      deviceColors.set(d.id, statusColor(d.status, this.palette));
      deviceInfo.set(d.id, {
        deviceId: d.id,
        rackId: d.rackId,
        uStart: d.uStart,
        uCount: d.uCount,
        deviceName: d.name,
        status: d.status
      });
    }
    const racks = buildRacks(placed, { p: this.palette, deviceColors, deviceInfo });
    this.scene.add(racks.group);
    this.rackMeshes.push(...racks.pickTargets);
    this.deviceMeshes.push(...racks.deviceTargets);
    this.doorMeshes.push(...racks.doorTargets);
    this.doors.push(...racks.doors);
    this.highlighter = new DeviceHighlighter(this.palette.primary);
    for (const mesh of racks.deviceTargets) this.highlighter.register(mesh);
    for (const item of placed) {
      this.centers.set(item.rack.id, new Vector3(item.x, item.h / 2, item.z));
      this.slots.push({
        rackId: item.rack.id,
        code: item.rack.rackCode,
        position: new Vector3(item.x, item.h + 0.34, item.z),
        loadRatio: item.loadRatio
      });
    }
    this.span = Math.max(7, Math.ceil(Math.sqrt(placed.length || 1)) * 2.6);
    this.animated = buildEffects({ placed, alerts: props.alerts, p: this.palette, leds: racks.leds });
    this.scene.add(this.animated.group);

    // 动环传感器实体点位：登记/演示点位生成 3D 物件，告警点位叠加光圈+光束+浮空标签锚点。
    const sensorPoints = (props.monitorPoints ?? []).map(pt => ({
      id: pt.id,
      name: pt.pointName || '监测点',
      kind: (pt.type || '其他') as SensorPoint['kind'],
      status: pt.status || '待接入',
      value: pt.value || ''
    }));
    if (sensorPoints.length) {
      this.sensorLayer = buildSensorLayer(sensorPoints, this.palette);
      this.scene.add(this.sensorLayer.group);
    }

    // 图纸同步的扩展物件：按 symbolId 生成三维实体，带「扩展」铭牌。
    if (props.extras?.length) {
      this.extraLayer = buildExtraLayer(props.extras, this.palette);
      this.scene.add(this.extraLayer.group);
    }

    this.interactor = new SceneInteractor({
      container,
      renderer: this.renderer,
      camera: this.camera,
      centers: this.centers,
      rackMeshes: this.rackMeshes,
      deviceMeshes: this.deviceMeshes,
      doorMeshes: this.doorMeshes,
      sensorMeshes: this.sensorLayer?.pickTargets ?? [],
      extraMeshes: this.extraLayer?.pickTargets ?? [],
      span: this.span,
      toggleDoor: rackId => this.toggleDoor(rackId)
    });
    this.pro = new SceneProFeatures({
      scene: this.scene,
      palette: this.palette,
      placed,
      deviceMeshes: this.deviceMeshes,
      interactor: this.interactor,
      highlightDevice: id => this.highlightDevice(id)
    });
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(container);
    this.resize();
    this.raf = requestAnimationFrame(this.tick);
  }

  private buildLights(): void {
    this.scene.add(new AmbientLight(0xffffff, 0.55));
    this.scene.add(new HemisphereLight(0xffffff, this.palette.floor, 0.6));
    const sun = new DirectionalLight(0xffffff, 1.15);
    sun.position.set(-6, 12, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -12;
    sun.shadow.camera.right = 12;
    sun.shadow.camera.top = 12;
    sun.shadow.camera.bottom = -12;
    this.scene.add(sun);
  }

  setMotion(on: boolean): void {
    this.motion = on;
  }
  highlightDevice(deviceId: string): void {
    this.highlighter.highlight(deviceId);
  }
  clearDeviceHighlight(): void {
    this.highlighter.clear();
  }
  reset(): void {
    this.interactor.reset();
  }
  goTo(rackId: string): void {
    this.interactor.goTo(rackId);
  }
  setMode(mode: 'orbit' | 'focus'): void {
    this.interactor.setMode(mode);
  }
  zoomBy(factor: number): void {
    this.interactor.zoomBy(factor);
  }
  project(v: Vector3): { x: number; y: number; visible: boolean } {
    return this.interactor.project(v);
  }

  toggleDoor(rackId: string): boolean | null {
    const door = this.doors.find(d => d.rackId === rackId);
    if (!door) return null;
    door.isOpen = !door.isOpen;
    door.targetAngle = door.isOpen ? -1.92 : 0;
    return door.isOpen;
  }

  toggleAllDoors(): boolean {
    const open = !this.doors.every(d => d.isOpen);
    for (const door of this.doors) {
      door.isOpen = open;
      door.targetAngle = open ? -1.92 : 0;
    }
    return open;
  }

  // ---- 专业级能力转发（契约见 Spec §5.1）----
  setHeatmap(mode: HeatmapMode, metrics: Map<string, RackMetric>): HeatmapSample[] {
    return this.pro.setHeatmap(mode, metrics);
  }

  focusDevice(deviceId: string, rackId: string): void {
    this.pro.focusDevice(deviceId, rackId);
  }
  highlightImpact(ids: string[]): void {
    this.pro.highlightImpact(ids);
  }
  clearImpact(): void {
    this.pro.clearImpact();
  }
  simulate(type: SimType, params?: unknown): SimResult {
    return this.pro.simulate(type, params);
  }
  clearSimulate(): void {
    this.pro.clearSimulate();
  }
  startPatrol(routeId?: string): void {
    this.pro.startPatrol(routeId);
  }
  stopPatrol(): void {
    this.pro.stopPatrol();
  }
  pausePatrol(): void {
    this.pro.pausePatrol();
  }
  resumePatrol(): void {
    this.pro.resumePatrol();
  }
  setPatrolSpeed(multiplier: number): void {
    this.pro.setPatrolSpeed(multiplier);
  }
  setZone(zone: string): void {
    this.pro.setZone(zone);
  }

  /** 告警传感器浮空标签锚点（世界坐标），由 Vue 层投影为 DOM 标签。 */
  get sensorAlarmAnchors(): { id: string; label: string; position: Vector3 }[] {
    return this.sensorLayer?.alarmAnchors ?? [];
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
    this.pro.dispose();
    this.interactor.dispose();
    this.sensorLayer?.dispose();
    this.sensorLayer = null;
    this.extraLayer?.dispose();
    this.extraLayer = null;
    this.animated.dispose();
    this.scene.traverse(obj => {
      const mesh = obj as Mesh;
      mesh.geometry?.dispose();
      if (Array.isArray(mesh.material)) mesh.material.forEach(m => m.dispose());
      else mesh.material?.dispose();
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.onFrame = null;
    this.frameCb = null;
  }

  private resize(): void {
    this.interactor.resize(this.container.clientWidth, this.container.clientHeight);
  }

  private tick = (): void => {
    this.raf = requestAnimationFrame(this.tick);
    const now = performance.now();
    const delta = Math.min(0.1, Math.max(0, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    this.interactor.update(now);
    this.pro.update(delta);
    const elapsed = this.clock.getElapsedTime();
    this.animated.update(elapsed, this.motion);
    this.sensorLayer?.update(elapsed, this.motion);
    for (const door of this.doors) {
      const cur = door.group.rotation.y;
      const gap = door.targetAngle - cur;
      if (Math.abs(gap) > 0.001) door.group.rotation.y = cur + gap * 0.14;
    }
    this.renderer.render(this.scene, this.camera);
    this.frameCb?.();
  };
}
