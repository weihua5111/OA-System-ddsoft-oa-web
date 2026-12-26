/**
 * 布局网格 / 基线网格：条带几何与吸附候选（纯函数）。
 * 文档 10 §6.6 / 11 §4.6 / P2-T31-01。20260923-chenweihua
 *
 * 性能：对象池复用格线；吸附候选 dragStart 建一次；绘制按轴抽稀 + 裁到容器。
 */

import type { Axis, GuideCandidate, Rect } from '../../types/geometry';
import type { BaselineGrid, LayoutGrid, LayoutGridAlign } from '../../types/layout';
import { DEFAULT_BASELINE_GRID_COLOR, DEFAULT_LAYOUT_GRID_COLOR } from '../../types/layout';

export interface LayoutGridHost {
  id?: string;
  left: number;
  top: number;
  width: number;
  height: number;
  layoutGrids?: readonly LayoutGrid[] | null;
  baselineGrid?: BaselineGrid | null;
  /** 自身 hidden */
  hidden?: boolean;
  /** 含祖先隐藏（P1-T26-04）；优先于 hidden */
  effectiveHidden?: boolean;
}

/**
 * 世界坐标格线。竖线 axis=x 时 from/to 为 y 段；横线 axis=y 时 from/to 为 x 段。
 * 绘制必须裁在 [from,to]，禁止贯穿整视口。20260923-chenweihua
 */
export interface GridBandLine {
  axis: 'x' | 'y';
  pos: number;
  color: string;
  from: number;
  to: number;
}

/**
 * 布局/基线网格条带的轻量吸附描述（运行时形状 {axis,value,from,to}）。
 * 注意它与 types/geometry 的 GuideCandidate（对象边候选 {id,xs,ys,box}）不是同一结构；
 * 历史上本模块两个导出沿用了 GuideCandidate[] 标注，而 CanvasDom 按该标注接入吸附会话，
 * 为不改跨文件契约，内部按本接口构造，仅在导出边界做一次受控收敛。
 */
export interface LayoutGridBandCandidate {
  axis: Axis;
  value: number;
  from: number;
  to: number;
}

/** 单容器上限，避免一密网格饿死其它容器 */
export const MAX_BANDS_PER_HOST = 128;
/** 单帧全页上限 */
export const MAX_BANDS_PAGE = 512;
/** 列/行色带单容器上限 */
export const MAX_FILLS_PER_HOST = 64;
export const MAX_FILLS_PAGE = 256;

/**
 * 列/行半透明色带（世界矩形）。均匀 grid 不铺带，避免糊成一片。20260923-chenweihua
 */
export interface GridBandFill {
  left: number;
  top: number;
  width: number;
  height: number;
  color: string;
}

const MIN_SIZE = 1e-6;

/** 格线对象池：paint 热路径零分配。20260923-chenweihua */
const LINE_POOL: GridBandLine[] = [];
let poolUsed = 0;

const FILL_POOL: GridBandFill[] = [];
let fillPoolUsed = 0;

/** 开始一轮收集前调用，复用池内对象 */
export function beginBandCollect(): void {
  poolUsed = 0;
  fillPoolUsed = 0;
}

function emitFill(
  out: GridBandFill[],
  left: number,
  top: number,
  width: number,
  height: number,
  color: string,
  cap: number
): void {
  if (out.length >= cap || width <= MIN_SIZE || height <= MIN_SIZE) return;
  let fill: GridBandFill;
  if (fillPoolUsed < FILL_POOL.length) {
    fill = FILL_POOL[fillPoolUsed]!;
    fillPoolUsed += 1;
  } else {
    fill = { left: 0, top: 0, width: 0, height: 0, color: '' };
    FILL_POOL.push(fill);
    fillPoolUsed += 1;
  }
  fill.left = left;
  fill.top = top;
  fill.width = width;
  fill.height = height;
  fill.color = color;
  out.push(fill);
}

function emitLine(
  out: GridBandLine[],
  axis: 'x' | 'y',
  pos: number,
  color: string,
  from: number,
  to: number,
  cap: number
): void {
  if (out.length >= cap) return;
  let line: GridBandLine;
  if (poolUsed < LINE_POOL.length) {
    line = LINE_POOL[poolUsed]!;
    poolUsed += 1;
  } else {
    line = { axis: 'x', pos: 0, color: '', from: 0, to: 0 };
    LINE_POOL.push(line);
    poolUsed += 1;
  }
  line.axis = axis;
  line.pos = pos;
  line.color = color;
  line.from = from;
  line.to = to;
  out.push(line);
}

function clampCount(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(64, Math.floor(n)));
}

function clampNonNeg(n: number): number {
  if (!Number.isFinite(n) || n < 0) return 0;
  return n;
}

function hostSkipped(host: LayoutGridHost): boolean {
  return Boolean(host.effectiveHidden ?? host.hidden);
}

/** 容器是否与视口相交（绘制 cull） */
export function hostIntersectsView(host: LayoutGridHost, view: Rect): boolean {
  return !(
    host.left + host.width < view.left ||
    view.left + view.width < host.left ||
    host.top + host.height < view.top ||
    view.top + view.height < host.top
  );
}

/** 节点是否挂了可见布局/基线网格 */
export function hostHasVisibleGrids(host: LayoutGridHost): boolean {
  if (hostSkipped(host)) return false;
  if (host.baselineGrid?.enabled) return true;
  const grids = host.layoutGrids;
  if (!grids) return false;
  for (let i = 0; i < grids.length; i += 1) {
    if (grids[i]!.visible) return true;
  }
  return false;
}

/**
 * 在 [margin, length-margin] 内按 alignment 排 count 段，返回段起边（相对 0）。
 * stretch：跨满均分；否则用 fixedSize。
 */
export function resolveSegmentStarts(
  length: number,
  count: number,
  gutter: number,
  margin: number,
  fixedSize: number,
  alignment: LayoutGridAlign
): number[] {
  const n = clampCount(count);
  if (n <= 0 || length <= 0) return [];
  const m = clampNonNeg(margin);
  const g = clampNonNeg(gutter);
  const inner = length - m * 2;
  if (inner <= 0) return [];

  if (alignment === 'stretch' || fixedSize <= MIN_SIZE) {
    const totalGutter = g * Math.max(0, n - 1);
    const seg = (inner - totalGutter) / n;
    if (seg <= MIN_SIZE) return [];
    const starts: number[] = Array.from({ length: n });
    for (let i = 0; i < n; i += 1) {
      starts[i] = m + i * (seg + g);
    }
    return starts;
  }

  const size = Math.max(MIN_SIZE, fixedSize);
  const span = n * size + Math.max(0, n - 1) * g;
  let origin = m;
  if (alignment === 'center') origin = m + (inner - span) / 2;
  else if (alignment === 'max') origin = length - m - span;
  const starts: number[] = Array.from({ length: n });
  for (let i = 0; i < n; i += 1) {
    starts[i] = origin + i * (size + g);
  }
  return starts;
}

/** 段宽：与 resolveSegmentStarts 同口径 */
export function resolveSegmentSize(
  length: number,
  count: number,
  gutter: number,
  margin: number,
  fixedSize: number,
  alignment: LayoutGridAlign
): number {
  const n = clampCount(count);
  if (n <= 0) return 0;
  if (alignment === 'stretch' || fixedSize <= MIN_SIZE) {
    const m = clampNonNeg(margin);
    const g = clampNonNeg(gutter);
    const inner = length - m * 2;
    const totalGutter = g * Math.max(0, n - 1);
    return Math.max(0, (inner - totalGutter) / n);
  }
  return Math.max(MIN_SIZE, fixedSize);
}

/**
 * 收集一容器可见布局网格世界格线（含裁剪段 from/to）。
 * @param cap 本容器条数上限，默认 MAX_BANDS_PER_HOST
 */
export function collectLayoutGridLines(
  host: LayoutGridHost,
  out: GridBandLine[] = [],
  cap = MAX_BANDS_PER_HOST
): GridBandLine[] {
  const grids = host.layoutGrids;
  if (!grids || grids.length === 0 || hostSkipped(host)) return out;
  const { left, top, width, height } = host;
  if (width <= 0 || height <= 0) return out;
  const y0 = top;
  const y1 = top + height;
  const x0 = left;
  const x1 = left + width;
  const hostCap = Math.min(cap, MAX_BANDS_PER_HOST);

  for (let gi = 0; gi < grids.length; gi += 1) {
    if (out.length >= hostCap) break;
    const grid = grids[gi]!;
    if (!grid.visible) continue;
    const color = grid.color || DEFAULT_LAYOUT_GRID_COLOR;

    if (grid.pattern === 'columns') {
      pushColumnLines(left, width, grid, color, y0, y1, out, hostCap);
    } else if (grid.pattern === 'rows') {
      pushRowLines(top, height, grid, color, x0, x1, out, hostCap);
    } else if (grid.pattern === 'grid') {
      pushUniformGrid(left, top, width, height, grid, color, out, hostCap);
    }
  }
  return out;
}

function pushColumnLines(
  left: number,
  width: number,
  grid: LayoutGrid,
  color: string,
  y0: number,
  y1: number,
  out: GridBandLine[],
  cap: number
): void {
  const starts = resolveSegmentStarts(width, grid.count, grid.gutter, grid.margin, grid.size, grid.alignment);
  if (starts.length === 0) return;
  const seg = resolveSegmentSize(width, grid.count, grid.gutter, grid.margin, grid.size, grid.alignment);
  for (let i = 0; i < starts.length; i += 1) {
    emitLine(out, 'x', left + starts[i]!, color, y0, y1, cap);
  }
  emitLine(out, 'x', left + starts[starts.length - 1]! + seg, color, y0, y1, cap);
}

function pushRowLines(
  top: number,
  height: number,
  grid: LayoutGrid,
  color: string,
  x0: number,
  x1: number,
  out: GridBandLine[],
  cap: number
): void {
  const starts = resolveSegmentStarts(height, grid.count, grid.gutter, grid.margin, grid.size, grid.alignment);
  if (starts.length === 0) return;
  const seg = resolveSegmentSize(height, grid.count, grid.gutter, grid.margin, grid.size, grid.alignment);
  for (let i = 0; i < starts.length; i += 1) {
    emitLine(out, 'y', top + starts[i]!, color, x0, x1, cap);
  }
  emitLine(out, 'y', top + starts[starts.length - 1]! + seg, color, x0, x1, cap);
}

function pushUniformGrid(
  left: number,
  top: number,
  width: number,
  height: number,
  grid: LayoutGrid,
  color: string,
  out: GridBandLine[],
  cap: number
): void {
  const step = Math.max(MIN_SIZE, clampNonNeg(grid.size) || 10);
  const m = clampNonNeg(grid.margin);
  const x0 = left + m;
  const y0 = top + m;
  const x1 = left + width - m;
  const y1 = top + height - m;
  if (x1 <= x0 || y1 <= y0) return;

  for (let x = x0; x <= x1 + MIN_SIZE && out.length < cap; x += step) {
    emitLine(out, 'x', x, color, y0, y1, cap);
  }
  for (let y = y0; y <= y1 + MIN_SIZE && out.length < cap; y += step) {
    emitLine(out, 'y', y, color, x0, x1, cap);
  }
}

/**
 * 收集列/行半透明色带（段矩形）。均匀 grid 跳过，避免糊屏。
 * 20260923-chenweihua
 */
export function collectLayoutGridFills(
  host: LayoutGridHost,
  out: GridBandFill[] = [],
  cap = MAX_FILLS_PER_HOST
): GridBandFill[] {
  const grids = host.layoutGrids;
  if (!grids || grids.length === 0 || hostSkipped(host)) return out;
  const { left, top, width, height } = host;
  if (width <= 0 || height <= 0) return out;
  const hostCap = Math.min(cap, MAX_FILLS_PER_HOST);

  for (let gi = 0; gi < grids.length; gi += 1) {
    if (out.length >= hostCap) break;
    const grid = grids[gi]!;
    if (!grid.visible || grid.pattern === 'grid') continue;
    const color = grid.color || DEFAULT_LAYOUT_GRID_COLOR;

    if (grid.pattern === 'columns') {
      const starts = resolveSegmentStarts(width, grid.count, grid.gutter, grid.margin, grid.size, grid.alignment);
      if (starts.length === 0) continue;
      const seg = resolveSegmentSize(width, grid.count, grid.gutter, grid.margin, grid.size, grid.alignment);
      for (let i = 0; i < starts.length; i += 1) {
        emitFill(out, left + starts[i]!, top, seg, height, color, hostCap);
      }
    } else if (grid.pattern === 'rows') {
      const starts = resolveSegmentStarts(height, grid.count, grid.gutter, grid.margin, grid.size, grid.alignment);
      if (starts.length === 0) continue;
      const seg = resolveSegmentSize(height, grid.count, grid.gutter, grid.margin, grid.size, grid.alignment);
      for (let i = 0; i < starts.length; i += 1) {
        emitFill(out, left, top + starts[i]!, width, seg, color, hostCap);
      }
    }
  }
  return out;
}

/** 基线网格水平线（裁在容器左右） */
export function collectBaselineLines(
  host: LayoutGridHost,
  out: GridBandLine[] = [],
  cap = MAX_BANDS_PER_HOST
): GridBandLine[] {
  const bg = host.baselineGrid;
  if (!bg?.enabled || hostSkipped(host)) return out;
  const spacing = Math.max(MIN_SIZE, clampNonNeg(bg.spacing) || 8);
  const offset = Number.isFinite(bg.offset) ? bg.offset : 0;
  const color = bg.color || DEFAULT_BASELINE_GRID_COLOR;
  const y0 = host.top + offset;
  const y1 = host.top + host.height;
  const x0 = host.left;
  const x1 = host.left + host.width;
  if (y1 <= y0) return out;
  for (let y = y0; y <= y1 + MIN_SIZE && out.length < cap; y += spacing) {
    emitLine(out, 'y', y, color, x0, x1, cap);
  }
  return out;
}

/** 格线 → 吸附候选；span 用线自身 from/to（已是容器范围） */
export function layoutGridLinesToAlignCandidates(lines: readonly GridBandLine[]): GuideCandidate[] {
  if (lines.length === 0) return [];
  const out: LayoutGridBandCandidate[] = Array.from({ length: lines.length });
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    out[i] = { axis: line.axis, value: line.pos, from: line.from, to: line.to };
  }
  // 导出签名保持 GuideCandidate[]（CanvasDom 等既有调用方依赖），运行时对象形状不变
  return out as unknown as GuideCandidate[];
}

/** 汇总页内布局/基线格线吸附候选（每 host 独立上限） */
export function collectPageLayoutGridCandidates(hosts: readonly LayoutGridHost[]): GuideCandidate[] {
  beginBandCollect();
  const buf: GridBandLine[] = [];
  const result: LayoutGridBandCandidate[] = [];
  for (let i = 0; i < hosts.length; i += 1) {
    if (result.length >= MAX_BANDS_PAGE) break;
    const host = hosts[i]!;
    if (!hostHasVisibleGrids(host)) continue;
    buf.length = 0;
    const remain = MAX_BANDS_PAGE - result.length;
    const cap = Math.min(MAX_BANDS_PER_HOST, remain);
    collectLayoutGridLines(host, buf, cap);
    collectBaselineLines(host, buf, cap);
    if (buf.length === 0) continue;
    const part = layoutGridLinesToAlignCandidates(buf) as unknown as LayoutGridBandCandidate[];
    for (let j = 0; j < part.length; j += 1) {
      if (result.length >= MAX_BANDS_PAGE) break;
      result.push(part[j]!);
    }
  }
  return result as unknown as GuideCandidate[];
}

/** 浅比两条布局网格是否等价（写库防空撤销） */
export function sameLayoutGrids(
  a: readonly LayoutGrid[] | null | undefined,
  b: readonly LayoutGrid[] | null | undefined
): boolean {
  const aa = a && a.length ? a : null;
  const bb = b && b.length ? b : null;
  if (aa === bb) return true;
  if (!aa || !bb || aa.length !== bb.length) return false;
  for (let i = 0; i < aa.length; i += 1) {
    const x = aa[i]!;
    const y = bb[i]!;
    if (
      x.id !== y.id ||
      x.pattern !== y.pattern ||
      x.count !== y.count ||
      x.gutter !== y.gutter ||
      x.margin !== y.margin ||
      x.size !== y.size ||
      x.alignment !== y.alignment ||
      x.color !== y.color ||
      x.visible !== y.visible
    ) {
      return false;
    }
  }
  return true;
}

export function sameBaselineGrid(a: BaselineGrid | null | undefined, b: BaselineGrid | null | undefined): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return a.enabled === b.enabled && a.spacing === b.spacing && a.offset === b.offset && a.color === b.color;
}
