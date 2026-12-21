// DCIM 场景专业能力聚合层：把热力、巡检、推演、影响高亮、分区高亮组合成单一入口，供主场景薄转发。
// 依赖：各 scene-* 能力模块、scene-interactor、pro-types。被依赖：DcimRoomScene3D。
// 约束：不修改任何台账数据；巡检/推演/热力均为本地演示态；所有资源在 dispose 中释放。
import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import type { Mesh as AnyMesh, Scene } from 'three';
import type { DcimPalette, PlacedRack } from './scene-types';
import { RACK_D, RACK_W } from './scene-types';
import type { HeatmapMode, HeatmapSample, PatrolStep, SimResult, SimType } from './pro-types';
import { HeatmapOverlay } from './scene-heatmap';
import type { RackMetric } from './scene-heatmap';
import { PatrolController } from './scene-patrol';
import { SimulateController } from './scene-simulate';
import { ImpactHighlighter } from './device-impact';
import type { SceneInteractor } from './scene-interactor';

export interface ProCtx {
  scene: Scene;
  palette: DcimPalette;
  placed: PlacedRack[];
  deviceMeshes: AnyMesh[];
  interactor: SceneInteractor;
  highlightDevice: (deviceId: string) => void;
}

export class SceneProFeatures {
  onPatrolStep: ((step: PatrolStep) => void) | null = null;
  private readonly heatmap: HeatmapOverlay;
  private readonly patrol: PatrolController;
  private readonly simulator: SimulateController;
  private readonly impact: ImpactHighlighter;
  private readonly zoneGroup = new Group();

  constructor(private readonly ctx: ProCtx) {
    this.heatmap = new HeatmapOverlay(ctx.palette, ctx.placed);
    this.simulator = new SimulateController(ctx.palette, ctx.placed);
    this.impact = new ImpactHighlighter(ctx.palette.error);
    this.patrol = new PatrolController();
    for (const mesh of ctx.deviceMeshes) this.impact.register(mesh);
    this.zoneGroup.name = '分区高亮';
    ctx.scene.add(this.heatmap.group, this.simulator.group, this.zoneGroup);
    this.patrol.onStep = step => this.onPatrolStep?.(step);
  }

  // ---- CAP-3 热力 ----
  setHeatmap(mode: HeatmapMode, metrics: Map<string, RackMetric>): HeatmapSample[] {
    return this.heatmap.setMode(mode, metrics);
  }

  get heatmapMode(): HeatmapMode {
    return this.heatmap.current;
  }

  // ---- CAP-1 告警定位与影响高亮 ----
  focusDevice(deviceId: string, rackId: string): void {
    if (rackId) this.ctx.interactor.goTo(rackId);
    this.ctx.highlightDevice(deviceId);
  }

  highlightImpact(deviceIds: string[]): void {
    this.ctx.highlightDevice('');
    this.impact.highlight(deviceIds);
  }

  clearImpact(): void {
    this.impact.clear();
  }

  // ---- CAP-4 巡检巡航 ----
  startPatrol(routeId?: string): void {
    this.patrol.start(routeId);
  }

  stopPatrol(): void {
    this.patrol.stop();
    this.ctx.interactor.setEnabled(true);
  }

  pausePatrol(): void {
    this.patrol.pause();
    this.ctx.interactor.setEnabled(true);
  }

  resumePatrol(): void {
    this.patrol.resume();
  }

  setPatrolSpeed(multiplier: number): void {
    this.patrol.setSpeed(multiplier);
  }

  get patrolPlaying(): boolean {
    return this.patrol.isPlaying;
  }

  get patrolRoute(): string {
    return this.patrol.routeName;
  }

  // ---- CAP-4 推演 ----
  simulate(type: SimType, params?: unknown): SimResult {
    return this.simulator.simulate(type, params);
  }

  clearSimulate(): void {
    this.simulator.clear();
  }

  // ---- CAP-2 模块(module)高亮：按机柜编码首字母整列染色 ----
  setZone(zone: string): void {
    this.clearZone();
    if (!zone) return;
    for (const item of this.ctx.placed) {
      if (item.rack.rackCode.charAt(0) === zone) {
        const box = new Mesh(
          new BoxGeometry(RACK_W, item.h, RACK_D),
          new MeshBasicMaterial({
            color: this.ctx.palette.primary,
            transparent: true,
            opacity: 0.16,
            depthWrite: false
          })
        );
        box.position.set(item.x, item.h / 2, item.z);
        this.zoneGroup.add(box);
      }
    }
  }

  private clearZone(): void {
    this.zoneGroup.traverse(obj => {
      const mesh = obj as Mesh;
      mesh.geometry?.dispose();
      const m = mesh.material;
      if (Array.isArray(m)) m.forEach(x => x.dispose());
      else m?.dispose();
    });
    this.zoneGroup.clear();
  }

  /** 每帧由主场景调用：仅在巡航推进时覆盖相机位姿。 */
  update(deltaSec: number): void {
    const view = this.patrol.update(deltaSec);
    if (view) this.ctx.interactor.setView(view.pos, view.target);
  }

  dispose(): void {
    this.patrol.stop();
    this.heatmap.dispose();
    this.simulator.dispose();
    this.impact.clear();
    this.clearZone();
    this.ctx.scene.remove(this.heatmap.group, this.simulator.group, this.zoneGroup);
    this.onPatrolStep = null;
  }
}
