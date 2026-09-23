/**
 * 设计断点纯函数（文档 11 D17 / P2-T34-01）。
 *
 * 依赖：types/breakpoints、framePresets.clampFrameSide、clipboard、layout/reflow、id
 * 被依赖：document store、StatusBreakpoint、FramePresetPicker
 * 约束：无 Vue / store；不写外壳视口分档。
 * 20260923-chenweihua
 */

import type { ComponentSchema } from '../types';
import type { DesignBreakpoint, FrameResponsiveMeta } from '../types/breakpoints';
import { remapClipboardNodes, serializeSelection, offsetNodes } from './clipboard';
import { collectSubtree } from './component/model';
import { clampFrameSide } from './framePresets';
import { nextId } from './id';
import { applyParentResizeConstraints } from './layout/reflow';

/** 多断点画板并排间距（世界 px） */
export const RESPONSIVE_ARTBOARD_GAP = 80;

/** 内置三档：Mobile / Tablet / Desktop（Webflow 常用量级） */
export const DEFAULT_DESIGN_BREAKPOINTS: readonly DesignBreakpoint[] = [
  { id: 'bp_mobile', name: 'Mobile', minWidth: 0, width: 390 },
  { id: 'bp_tablet', name: 'Tablet', minWidth: 768, width: 768 },
  { id: 'bp_desktop', name: 'Desktop', minWidth: 1280, width: 1440 }
];

const MIN_BP_WIDTH = 1;
const MAX_BP_WIDTH = 8192;
const NAME_MAX = 40;

function clampBpSide(value: unknown, fallback: number, allowZero = false): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  const lo = allowZero ? 0 : MIN_BP_WIDTH;
  return Math.min(MAX_BP_WIDTH, Math.max(lo, Math.round(n)));
}

/** 合法化单条；非法回 null */
export function normalizeBreakpoint(raw: unknown): DesignBreakpoint | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const id = typeof o.id === 'string' ? o.id.trim() : '';
  if (!id) return null;
  const name =
    typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, NAME_MAX) : id;
  const minWidth = clampBpSide(o.minWidth, 0, true);
  const width = clampBpSide(o.width, Math.max(minWidth, MIN_BP_WIDTH));
  return { id, name, minWidth, width };
}

/**
 * 规范化断点表：去重 id、按 minWidth 升序、至少一条。
 * 空/脏输入回默认三档副本。
 */
export function normalizeBreakpoints(raw: unknown): DesignBreakpoint[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_DESIGN_BREAKPOINTS.map(bp => ({ ...bp }));
  }
  const seen = new Set<string>();
  const list: DesignBreakpoint[] = [];
  for (const row of raw) {
    const bp = normalizeBreakpoint(row);
    if (!bp || seen.has(bp.id)) continue;
    seen.add(bp.id);
    list.push(bp);
    if (list.length >= 12) break;
  }
  if (list.length === 0) return DEFAULT_DESIGN_BREAKPOINTS.map(bp => ({ ...bp }));
  list.sort((a, b) => a.minWidth - b.minWidth || a.width - b.width);
  // 保证首档 minWidth=0，避免宽度落空档
  if (list[0].minWidth > 0) list[0] = { ...list[0], minWidth: 0 };
  return list;
}

/** 按画板宽命中：最大 minWidth ≤ width 的断点（内部会 normalize） */
export function matchBreakpoint(
  breakpoints: readonly DesignBreakpoint[],
  frameWidth: number
): DesignBreakpoint {
  return matchBreakpointNormalized(normalizeBreakpoints(breakpoints), frameWidth);
}

/**
 * 假定 list 已 normalize（升序且首档 minWidth=0）。
 * StatusBreakpoint 等热路径复用，避免重复排序拷贝。20260923-chenweihua
 */
export function matchBreakpointNormalized(
  list: readonly DesignBreakpoint[],
  frameWidth: number
): DesignBreakpoint {
  if (list.length === 0) return { ...DEFAULT_DESIGN_BREAKPOINTS[0] };
  const w = Math.round(frameWidth);
  let hit = list[0];
  for (const bp of list) {
    if (bp.minWidth <= w) hit = bp;
    else break;
  }
  return hit;
}

export function findBreakpoint(
  breakpoints: readonly DesignBreakpoint[],
  id: string | null | undefined
): DesignBreakpoint | null {
  if (!id) return null;
  return findBreakpointNormalized(normalizeBreakpoints(breakpoints), id);
}

/** 假定 list 已 normalize。20260923-chenweihua */
export function findBreakpointNormalized(
  list: readonly DesignBreakpoint[],
  id: string | null | undefined
): DesignBreakpoint | null {
  if (!id) return null;
  return list.find(bp => bp.id === id) ?? null;
}

/** 读节点响应式元数据；非法回 null */
export function readFrameResponsive(node: ComponentSchema): FrameResponsiveMeta | null {
  const raw = node.responsive;
  if (!raw || typeof raw !== 'object') return null;
  const groupId = typeof raw.groupId === 'string' ? raw.groupId.trim() : '';
  const breakpointId = typeof raw.breakpointId === 'string' ? raw.breakpointId.trim() : '';
  if (!groupId || !breakpointId) return null;
  return { groupId, breakpointId };
}

/**
 * 收集同组画板根（仅 top-level frame / frameBoard）。
 * 20260923-chenweihua
 */
export function listResponsiveGroupRoots(
  components: readonly ComponentSchema[],
  groupId: string
): ComponentSchema[] {
  return components.filter(node => {
    if (node.parentId) return false;
    if (node.type !== 'frame' && node.type !== 'frameBoard') return false;
    return readFrameResponsive(node)?.groupId === groupId;
  });
}

export interface CreateResponsiveArtboardsInput {
  components: readonly ComponentSchema[];
  /** 主画板根 id（须为 frame / frameBoard 且无 parent） */
  masterId: string;
  breakpoints: readonly DesignBreakpoint[];
  /** 要生成的断点 id；缺省 = 除主画板已占外的全部 */
  targetBreakpointIds?: readonly string[];
  gap?: number;
}

export interface CreateResponsiveArtboardsResult {
  /** 待写入页的新节点（已 remap id） */
  nodes: ComponentSchema[];
  /** 主画板应写入的 responsive（若原先没有） */
  masterPatch: FrameResponsiveMeta;
  /** 实际生成的根画板 id */
  createdRootIds: string[];
}

/**
 * 从主画板克隆多断点版本：并排右置、宽改目标、子项按约束重排。
 * 已存在同组同断点则跳过。失败回 null。
 */
export function buildResponsiveArtboards(
  input: CreateResponsiveArtboardsInput
): CreateResponsiveArtboardsResult | null {
  const master = input.components.find(n => n.id === input.masterId);
  if (!master) return null;
  if (master.parentId) return null;
  if (master.type !== 'frame' && master.type !== 'frameBoard') return null;

  const breakpoints = normalizeBreakpoints(input.breakpoints);
  const existing = readFrameResponsive(master);
  const groupId = existing?.groupId ?? nextId('rsg');
  const masterBp =
    (existing && findBreakpointNormalized(breakpoints, existing.breakpointId)) ||
    matchBreakpointNormalized(breakpoints, master.width);
  const masterPatch: FrameResponsiveMeta = { groupId, breakpointId: masterBp.id };

  const occupied = new Set<string>([masterBp.id]);
  for (const root of listResponsiveGroupRoots(input.components, groupId)) {
    const meta = readFrameResponsive(root);
    if (meta) occupied.add(meta.breakpointId);
  }

  const wanted = (input.targetBreakpointIds?.length
    ? input.targetBreakpointIds
    : breakpoints.map(bp => bp.id)
  ).filter(id => !occupied.has(id) && findBreakpointNormalized(breakpoints, id));

  if (wanted.length === 0) {
    return { nodes: [], masterPatch, createdRootIds: [] };
  }

  const subtree = collectSubtree(input.components, master.id);
  if (subtree.length === 0) return null;

  const gap = input.gap ?? RESPONSIVE_ARTBOARD_GAP;
  let cursorLeft = master.left + master.width + gap;
  const allNodes: ComponentSchema[] = [];
  const createdRootIds: string[] = [];

  for (const bpId of wanted) {
    const bp = findBreakpointNormalized(breakpoints, bpId);
    if (!bp) continue;
    const payload = serializeSelection(subtree);
    if (!payload) continue;
    const remapped = remapClipboardNodes(payload.nodes);
    const root = remapped.find(n => !n.parentId);
    if (!root) continue;

    const oldBox = { left: root.left, top: root.top, width: root.width, height: root.height };
    const newWidth = clampFrameSide(bp.width);
    root.width = newWidth;
    root.name = shouldFollowBpName(root.name, master.name)
      ? `${master.name || '画板'} · ${bp.name}`
      : root.name;
    root.responsive = { groupId, breakpointId: bp.id };

    // 子树级联约束：根改宽后按层下推。20260923-chenweihua
    cascadeParentResize(remapped, root.id, oldBox, {
      left: root.left,
      top: root.top,
      width: root.width,
      height: root.height
    });

    const dx = cursorLeft - root.left;
    const dy = master.top - root.top;
    offsetNodes(remapped, dx, dy);
    cursorLeft = root.left + root.width + gap;

    allNodes.push(...remapped);
    createdRootIds.push(root.id);
  }

  return { nodes: allNodes, masterPatch, createdRootIds };
}

type Box = { left: number; top: number; width: number; height: number };

/**
 * 从 resized 根向下 BFS：父盒变化则约束直接子级，子级尺寸变再继续。
 * 20260923-chenweihua
 */
function cascadeParentResize(
  nodes: ComponentSchema[],
  rootId: string,
  oldRoot: Box,
  newRoot: Box
): void {
  const byParent = new Map<string, ComponentSchema[]>();
  for (const n of nodes) {
    if (!n.parentId) continue;
    const list = byParent.get(n.parentId);
    if (list) list.push(n);
    else byParent.set(n.parentId, [n]);
  }
  const byId = new Map(nodes.map(n => [n.id, n]));
  const queue: { id: string; oldBox: Box; newBox: Box }[] = [
    { id: rootId, oldBox: oldRoot, newBox: newRoot }
  ];
  while (queue.length > 0) {
    const { id, oldBox, newBox } = queue.shift() as {
      id: string;
      oldBox: Box;
      newBox: Box;
    };
    if (oldBox.width === newBox.width && oldBox.height === newBox.height) continue;
    const parent = byId.get(id);
    const children = byParent.get(id) ?? [];
    if (!parent || children.length === 0) continue;
    const childOld = children.map(c => ({
      id: c.id,
      box: { left: c.left, top: c.top, width: c.width, height: c.height }
    }));
    applyParentResizeConstraints(parent.autoLayout, children, oldBox, newBox);
    for (const prev of childOld) {
      const child = byId.get(prev.id);
      if (!child) continue;
      const nextBox = { left: child.left, top: child.top, width: child.width, height: child.height };
      if (prev.box.width !== nextBox.width || prev.box.height !== nextBox.height) {
        queue.push({ id: prev.id, oldBox: prev.box, newBox: nextBox });
      }
    }
  }
}

/** 空名 / 等于主名 / 已是「主名 · 断点」时跟随命名 */
function shouldFollowBpName(current: string | undefined, masterName: string): boolean {
  const name = (current ?? '').trim();
  if (!name) return true;
  if (name === masterName) return true;
  if (name === '画框' || name === '画板') return true;
  return false;
}

/**
 * 画板改宽后同步 responsive.breakpointId。
 * 无组标记 / 非顶层画板 → false。20260923-chenweihua
 */
export function syncFrameBreakpointId(
  node: ComponentSchema,
  breakpoints: readonly DesignBreakpoint[]
): boolean {
  if (node.parentId) return false;
  if (node.type !== 'frame' && node.type !== 'frameBoard') return false;
  const meta = readFrameResponsive(node);
  if (!meta) return false;
  const bp = matchBreakpoint(breakpoints, node.width);
  if (bp.id === meta.breakpointId) return false;
  node.responsive = { groupId: meta.groupId, breakpointId: bp.id };
  return true;
}

/**
 * 断点表变更后：已删 id 的画板按当前宽重匹配。
 * 返回被改写的节点数。20260923-chenweihua
 */
export function rematchOrphanFrameBreakpoints(
  components: readonly ComponentSchema[],
  breakpoints: readonly DesignBreakpoint[]
): number {
  const list = normalizeBreakpoints(breakpoints);
  const ids = new Set(list.map(bp => bp.id));
  let n = 0;
  for (const node of components) {
    const meta = readFrameResponsive(node);
    if (!meta || ids.has(meta.breakpointId)) continue;
    if (syncFrameBreakpointId(node, list)) n += 1;
  }
  return n;
}

const BP_MAX = 12;

/**
 * 新增或更新一条断点。无 id = 新增；满 12 条拒绝新增。
 * 返回规范化后的新表。20260923-chenweihua
 */
export function upsertBreakpoint(
  list: readonly DesignBreakpoint[],
  patch: { id?: string; name?: string; minWidth?: number; width?: number }
): DesignBreakpoint[] {
  const next = normalizeBreakpoints(list);
  if (patch.id) {
    const i = next.findIndex(bp => bp.id === patch.id);
    if (i < 0) return next;
    const cur = next[i];
    const merged = normalizeBreakpoint({
      id: cur.id,
      name: patch.name !== undefined ? patch.name : cur.name,
      minWidth: patch.minWidth !== undefined ? patch.minWidth : cur.minWidth,
      width: patch.width !== undefined ? patch.width : cur.width
    });
    if (!merged) return next;
    next[i] = merged;
    return normalizeBreakpoints(next);
  }
  if (next.length >= BP_MAX) return next;
  const last = next[next.length - 1];
  const minWidth =
    patch.minWidth !== undefined ? patch.minWidth : Math.min(MAX_BP_WIDTH, (last?.width ?? 0) + 160);
  const width = patch.width !== undefined ? patch.width : Math.max(minWidth, minWidth || 1024);
  const draft = normalizeBreakpoint({
    id: nextId('bp'),
    name: patch.name?.trim() || `断点${next.length + 1}`,
    minWidth,
    width
  });
  if (!draft) return next;
  next.push(draft);
  return normalizeBreakpoints(next);
}

/**
 * 删除断点。至少保留 1 条；删空则回默认三档。
 * 20260923-chenweihua
 */
export function removeBreakpoint(
  list: readonly DesignBreakpoint[],
  id: string
): DesignBreakpoint[] {
  const next = normalizeBreakpoints(list).filter(bp => bp.id !== id);
  if (next.length === 0) return DEFAULT_DESIGN_BREAKPOINTS.map(bp => ({ ...bp }));
  return normalizeBreakpoints(next);
}
