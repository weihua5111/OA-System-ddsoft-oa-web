// DCIM 热力叠加：在机柜脚下的地板热区 + 柜顶半透明热柱叠加指标梯度，可一键关闭。
// 依赖：three、scene-types(heatColor)、pro-types。被依赖：scene-pro-features。
// 约束：颜色一律取注入调色板；温度来自前端模拟器（演示），功率/U位/承重来自台账；切换 none 全隐藏。
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import type { Color } from 'three';
import type { DcimPalette, PlacedRack } from './scene-types';
import { RACK_D, RACK_W, heatColor } from './scene-types';
import type { HeatmapMode, HeatmapSample } from './pro-types';
import { HEATMAP_META } from './pro-types';

/** 由上层聚合好的每柜指标：温度取模拟器、功率取台账 */
export interface RackMetric {
  tempC: number;
  powerW: number;
}

interface Cell {
  rack: PlacedRack;
  plate: Mesh;
  pillar: Mesh;
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.min(1, Math.max(0, v));
}

/** 单一指标取值与归一：分母为 0 时安全返回 0，避免 NaN 让整列变黑。 */
function measure(
  mode: Exclude<HeatmapMode, 'none'>,
  rack: PlacedRack['rack'],
  metric: RackMetric | undefined
): { value: number; ratio: number } {
  if (mode === 'temperature') {
    const t = metric?.tempC ?? 0;
    return { value: Math.round(t * 10) / 10, ratio: clamp01((t - 22) / 24) };
  }
  if (mode === 'power') {
    const used = rack.powerBudgetKw > 0 ? rack.powerUsedKw : 0;
    return { value: Math.round(used * 10) / 10, ratio: clamp01(used / Math.max(0.1, rack.powerBudgetKw)) };
  }
  if (mode === 'capacity') {
    return { value: rack.uUsed, ratio: clamp01(rack.uTotal > 0 ? rack.uUsed / rack.uTotal : 0) };
  }
  return {
    value: Math.round(rack.weightUsedKg),
    ratio: clamp01(rack.weightLimitKg > 0 ? rack.weightUsedKg / rack.weightLimitKg : 0)
  };
}

function paint(cell: Cell, color: Color, ratio: number): void {
  const plateMat = cell.plate.material as MeshBasicMaterial;
  const pillarMat = cell.pillar.material as MeshBasicMaterial;
  plateMat.color.copy(color);
  pillarMat.color.copy(color);
  const height = 0.22 + ratio * 1.1;
  cell.pillar.scale.y = height;
  cell.pillar.position.y = cell.rack.h + height / 2 + 0.04;
}

export class HeatmapOverlay {
  readonly group = new Group();
  private readonly cells: Cell[] = [];
  private mode: HeatmapMode = 'none';

  constructor(
    private readonly palette: DcimPalette,
    placed: PlacedRack[]
  ) {
    this.group.name = '热力叠加';
    for (const rack of placed) {
      const plate = new Mesh(
        new PlaneGeometry(RACK_W * 1.5, RACK_D * 1.35),
        new MeshBasicMaterial({ transparent: true, opacity: 0.34, depthWrite: false })
      );
      plate.rotation.x = -Math.PI / 2;
      plate.position.set(rack.x, 0.02, rack.z);
      const pillar = new Mesh(
        new BoxGeometry(RACK_W * 0.9, 1, RACK_D * 0.9),
        new MeshBasicMaterial({ transparent: true, opacity: 0.22, depthWrite: false })
      );
      pillar.position.set(rack.x, rack.h + 0.3, rack.z);
      this.group.add(plate, pillar);
      this.cells.push({ rack, plate, pillar });
    }
    this.group.visible = false;
  }

  get current(): HeatmapMode {
    return this.mode;
  }

  /** 依据模式刷新每柜热量；返回全部样本（上层取 TOP5），none 时清空并隐藏。 */
  setMode(mode: HeatmapMode, metrics: Map<string, RackMetric>): HeatmapSample[] {
    this.mode = mode;
    this.group.visible = mode !== 'none';
    if (mode === 'none') return [];
    const meta = HEATMAP_META[mode];
    const samples: HeatmapSample[] = [];
    for (const cell of this.cells) {
      const rack = cell.rack.rack;
      const calc = measure(mode, rack, metrics.get(rack.id));
      const color = heatColor(calc.ratio, this.palette);
      paint(cell, color, calc.ratio);
      samples.push({
        rackId: rack.id,
        rackCode: rack.rackCode,
        value: calc.value,
        ratio: calc.ratio,
        color: color.getHex(),
        unit: meta.unit,
        source: meta.source
      });
    }
    return samples.sort((a, b) => b.ratio - a.ratio);
  }

  dispose(): void {
    this.group.traverse(obj => {
      const mesh = obj as Mesh;
      mesh.geometry?.dispose();
      const m = mesh.material;
      if (Array.isArray(m)) m.forEach(x => x.dispose());
      else m?.dispose();
    });
    this.group.clear();
  }
}
