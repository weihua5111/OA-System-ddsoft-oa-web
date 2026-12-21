// DCIM 巡检巡航：相机沿预设路线的 CatmullRom 曲线平滑移动，经过关键点时回调逐点提示。
// 依赖：three、pro-types。被依赖：scene-pro-features。
// 约束：路线为演示路径，不代表真实巡检人员位置；支持播放/暂停/速度，循环巡航不修改任何数据。
import { CatmullRomCurve3, Vector3 } from 'three';
import type { PatrolRoute, PatrolStep } from './pro-types';
import { PATROL_ROUTES } from './pro-types';

export interface PatrolView {
  pos: Vector3;
  target: Vector3;
}

/** 每秒推进的曲线比例：1x 约 18 秒走完一圈 */
const BASE_RATE = 0.055;

export class PatrolController {
  onStep: ((step: PatrolStep) => void) | null = null;
  private route: PatrolRoute;
  private camCurve: CatmullRomCurve3;
  private targetCurve: CatmullRomCurve3;
  private t = 0;
  private speed = 1;
  private playing = false;
  private lastStep = -1;

  constructor(private readonly routes: PatrolRoute[] = PATROL_ROUTES) {
    this.route = routes[0];
    this.camCurve = this.curveOf('pos');
    this.targetCurve = this.curveOf('target');
  }

  private curveOf(key: 'pos' | 'target'): CatmullRomCurve3 {
    return new CatmullRomCurve3(this.route.points.map(p => new Vector3(...p[key])));
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  get routeName(): string {
    return this.route.name;
  }

  start(routeId?: string): void {
    const found = this.routes.find(r => r.id === routeId) ?? this.routes[0];
    this.route = found;
    this.camCurve = this.curveOf('pos');
    this.targetCurve = this.curveOf('target');
    this.t = 0;
    this.speed = 1;
    this.lastStep = -1;
    this.playing = true;
    this.emitStep(0);
  }

  pause(): void {
    this.playing = false;
  }

  resume(): void {
    if (this.camCurve) this.playing = true;
  }

  stop(): void {
    this.playing = false;
    this.t = 0;
    this.lastStep = -1;
  }

  setSpeed(multiplier: number): void {
    this.speed = Math.min(2, Math.max(0.5, multiplier));
  }

  /** 每帧推进；返回本帧相机位姿。到终点自动循环，不抛异常。 */
  update(deltaSec: number): PatrolView | null {
    if (!this.playing) return null;
    this.t += Math.min(0.1, Math.max(0, deltaSec)) * BASE_RATE * this.speed;
    if (this.t >= 1) {
      this.t = 0;
      this.lastStep = -1;
    }
    const count = this.route.points.length;
    const index = Math.min(count - 1, Math.floor(this.t * count));
    if (index !== this.lastStep) {
      this.lastStep = index;
      this.emitStep(index);
    }
    return { pos: this.camCurve.getPoint(this.t), target: this.targetCurve.getPoint(this.t) };
  }

  private emitStep(index: number): void {
    const p = this.route.points[index];
    this.onStep?.({
      routeId: this.route.id,
      pointId: p.id,
      label: p.label,
      index,
      total: this.route.points.length
    });
  }
}
