// DCIM 演示推演：新增机柜 / 扩容 / 断电三种本地预览，全部为临时几何体，绝不修改真实台账。
// 依赖：three、scene-types(尺寸常量)、pro-types。被依赖：scene-pro-features。
// 约束：所有变化数字均基于台账字段做演示估算，结果必须带 SIM_DISCLAIMER；clear 彻底释放临时资源。
import { BoxGeometry, EdgesGeometry, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial } from 'three';
import type { DcimPalette, PlacedRack } from './scene-types';
import { RACK_D, RACK_W } from './scene-types';
import type { SimResult, SimType } from './pro-types';
import { SIM_DISCLAIMER, SIM_LABELS } from './pro-types';

interface GhostOpts {
  x: number;
  z: number;
  h: number;
  color: number;
  opacity?: number;
}

/** 从 unknown 载荷中安全读取 rackId，避免调用方传错形状导致运行时崩溃 */
function readRackId(params: unknown): string | undefined {
  if (!params || typeof params !== 'object' || !('rackId' in params)) return undefined;
  const value = (params as { rackId?: unknown }).rackId;
  return typeof value === 'string' ? value : undefined;
}

/** 半透明体 + 几何描边，形成"推演预览"的虚拟感，不使用任何发光/霓虹材质 */
export class SimulateController {
  readonly group = new Group();
  private current: SimType | null = null;
  private rackId = '';

  constructor(
    private readonly palette: DcimPalette,
    private readonly placed: PlacedRack[]
  ) {
    this.group.name = '演示推演';
  }

  get isActive(): boolean {
    return this.current !== null;
  }

  get currentType(): SimType | null {
    return this.current;
  }

  simulate(type: SimType, params?: unknown): SimResult {
    this.clear();
    this.current = type;
    const target = this.pickTarget(params);
    this.rackId = target.rack.id;
    return { ...this.build(type, target), type, sourceLabel: SIM_DISCLAIMER };
  }

  /** 目标柜优先级：显式 rackId > 负载最高柜 > 首柜；空场景返回兜底占位。 */
  private pickTarget(params: unknown): PlacedRack {
    const wanted = readRackId(params);
    const byId = this.placed.find(item => item.rack.id === wanted);
    if (byId) return byId;
    return (
      [...this.placed].sort((a, b) => b.loadRatio - a.loadRatio)[0] ?? {
        rack: {
          id: '',
          rackCode: '无可用机柜',
          uTotal: 42,
          uUsed: 0,
          powerBudgetKw: 0,
          powerUsedKw: 0,
          weightLimitKg: 0,
          weightUsedKg: 0
        },
        x: 0,
        z: 0,
        h: 2.2,
        loadRatio: 0,
        bodyColor: undefined as never
      }
    );
  }

  private build(type: SimType, target: PlacedRack): Omit<SimResult, 'type' | 'sourceLabel'> {
    if (type === 'rack-add') {
      const ghostX = target.x + RACK_W + 0.5;
      this.addGhost({ x: ghostX, z: target.z, h: target.h, color: this.palette.primary });
      const addKw = Math.round(target.rack.powerBudgetKw * 0.6 * 10) / 10;
      return {
        title: `${SIM_LABELS[type]} · ${target.rack.rackCode} 相邻位`,
        lines: [
          `新增 ${target.rack.uTotal}U 机柜位（演示估算）`,
          `预估功率 +${addKw} kW（演示估算）`,
          '柜位为临时几何体，台账未变更'
        ]
      };
    }
    if (type === 'expand') {
      const after = Math.min(100, Math.round((target.loadRatio + 0.14) * 100));
      const before = Math.round(target.loadRatio * 100);
      for (const item of this.placed) {
        if (Math.abs(item.x - target.x) <= RACK_W + 0.5 && item.z === target.z) {
          this.addGhost({ x: item.x, z: item.z, h: item.h, color: this.palette.info, opacity: 0.12 });
        }
      }
      return {
        title: `${SIM_LABELS[type]} · ${target.rack.rackCode}`,
        lines: [
          `U 位占用 ${before}% → ${after}%（演示估算）`,
          '相邻同列机柜高亮为影响范围',
          '仅预览，不新增/变更任何资产'
        ]
      };
    }
    this.addGhost({ x: target.x, z: target.z, h: target.h, color: this.palette.error, opacity: 0.2 });
    const savedKw = Math.round(target.rack.powerUsedKw * 10) / 10;
    return {
      title: `${SIM_LABELS[type]} · ${target.rack.rackCode}`,
      lines: [
        `该柜功率 ${savedKw} kW → 0 kW（演示估算）`,
        '预估温度下降 3~5℃（演示估算）',
        '未下发任何断电指令，设备状态不变'
      ]
    };
  }

  /** 临时机柜体：半透明面 + 描边线框，均挂到 group，clear 时统一释放。 */
  private addGhost(opts: GhostOpts): void {
    const { x, z, h, color, opacity = 0.16 } = opts;
    const body = new Mesh(
      new BoxGeometry(RACK_W, h, RACK_D),
      new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })
    );
    body.position.set(x, h / 2, z);
    const outline = new LineSegments(new EdgesGeometry(body.geometry), new LineBasicMaterial({ color }));
    outline.position.copy(body.position);
    this.group.add(body, outline);
  }

  clear(): void {
    this.group.traverse(obj => {
      const mesh = obj as Mesh | LineSegments;
      mesh.geometry?.dispose();
      const m = mesh.material;
      if (Array.isArray(m)) m.forEach(x => x.dispose());
      else m?.dispose();
    });
    this.group.clear();
    this.current = null;
    this.rackId = '';
  }

  dispose(): void {
    this.clear();
  }
}
