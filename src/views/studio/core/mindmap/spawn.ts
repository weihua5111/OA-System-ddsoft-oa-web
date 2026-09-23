/**
 * 思维导图子级 / 同级落点：父便签旁排开；贴边缩 gap、换列避叠。
 * 白板 Canvas2D 与 DOM 共用；连线走端口折线（依赖 T28-05）。
 * 20260919-chenweihua；P1-T28-06。20260923-chenweihua
 */

import { nextId } from '../id';
import { layoutConnector } from '../connector/route';
import { clampToCanvas, type ContainerSize } from '../coords';
import { cloneComponentStyle } from '../styleClone';
import type { ComponentStyle } from '../../types/paint';
import type { ComponentSchema } from '../../types/schema';

const GAP_X = 80;
const GAP_Y = 24;
/** 贴边仍叠父时逐步缩水平间距，再换到父左侧列。20260923-chenweihua */
const GAP_X_STEPS = [GAP_X, 48, 24, 16] as const;

const DEFAULT_STICKY_STYLE: ComponentStyle = {
  fill: { type: 'solid', color: '#fde68a', opacity: 1 },
  color: '#1e1e1e',
  fontSize: 14
};

export interface MindmapChildPlan {
  left: number;
  top: number;
  width: number;
  height: number;
  /** 子在父右则为 right（父右→子左）；在父左则为 left（父左→子右） */
  side: 'right' | 'left';
}

/** 导图子便签外观：深拷父 style；无 style 时用默认黄底。20260923-chenweihua */
export function cloneMindmapStyle(style: ComponentStyle | undefined): ComponentStyle {
  if (!style) {
    return cloneComponentStyle(DEFAULT_STICKY_STYLE);
  }
  return cloneComponentStyle(style);
}

/** 已通过连线挂在 parent 下的便签（from → to）。可传入 byId 避免重复建表。 */
export function listedMindmapChildren(
  parentId: string,
  nodes: readonly ComponentSchema[],
  byId?: ReadonlyMap<string, ComponentSchema>
): ComponentSchema[] {
  const map = byId ?? new Map(nodes.map(item => [item.id, item]));
  const kids: ComponentSchema[] = [];
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i]!;
    if (node.type !== 'connector' || node.from?.id !== parentId || !node.to?.id) continue;
    const child = map.get(node.to.id);
    if (child?.type === 'sticky') kids.push(child);
  }
  return kids;
}

/**
 * 指向本便签的导图父 id（连线 to→本节点、from 为 sticky）。
 * 无父（根便签）返回 null。Enter 同级用。20260923-chenweihua
 */
export function findMindmapParentId(
  nodeId: string,
  nodes: readonly ComponentSchema[],
  byId?: ReadonlyMap<string, ComponentSchema>
): string | null {
  const map = byId ?? new Map(nodes.map(item => [item.id, item]));
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i]!;
    if (node.type !== 'connector' || node.to?.id !== nodeId || !node.from?.id) continue;
    const parent = map.get(node.from.id);
    if (parent?.type === 'sticky') return parent.id;
  }
  return null;
}

/** 轴对齐矩形是否相交（含边贴边算相交，便于发现叠放）。 */
function rectsOverlap(
  a: { left: number; top: number; width: number; height: number },
  b: { left: number; top: number; width: number; height: number }
): boolean {
  return !(
    a.left + a.width <= b.left ||
    b.left + b.width <= a.left ||
    a.top + a.height <= b.top ||
    b.top + b.height <= a.top
  );
}

function overlapsAny(
  plan: { left: number; top: number; width: number; height: number },
  parent: ComponentSchema,
  kids: readonly ComponentSchema[]
): boolean {
  if (rectsOverlap(plan, parent)) return true;
  for (let i = 0; i < kids.length; i += 1) {
    if (rectsOverlap(plan, kids[i]!)) return true;
  }
  return false;
}

/** 与已有子叠则下推再钳；最多 32 次防死循环。 */
function pushPastKids(
  plan: { left: number; top: number; width: number; height: number },
  kids: readonly ComponentSchema[],
  canvas: ContainerSize
): { left: number; top: number; width: number; height: number } {
  let next = plan;
  for (let guard = 0; guard < 32; guard += 1) {
    let hitKid: ComponentSchema | null = null;
    for (let i = 0; i < kids.length; i += 1) {
      if (rectsOverlap(next, kids[i]!)) {
        hitKid = kids[i]!;
        break;
      }
    }
    if (!hitKid) break;
    next = clampToCanvas(
      { left: next.left, top: hitKid.top + hitKid.height + GAP_Y, width: next.width, height: next.height },
      canvas
    );
  }
  return next;
}

/**
 * 在给定列（理想 left）试落：自然 top → 必要时父下 → 再避子。
 * 成功指钳后不与父/子相交。
 */
function tryColumn(
  idealLeft: number,
  naturalTop: number,
  width: number,
  height: number,
  parent: ComponentSchema,
  kids: readonly ComponentSchema[],
  canvas: ContainerSize,
  side: 'right' | 'left'
): MindmapChildPlan | null {
  const attempts = [naturalTop, parent.top + parent.height + GAP_Y];
  for (let i = 0; i < attempts.length; i += 1) {
    let plan = clampToCanvas(
      { left: idealLeft, top: attempts[i]!, width, height },
      canvas
    );
    plan = pushPastKids(plan, kids, canvas);
    if (!overlapsAny(plan, parent, kids)) {
      return { left: plan.left, top: plan.top, width: plan.width, height: plan.height, side };
    }
  }
  return null;
}

/**
 * 子便签矩形。父不是 sticky 返回 null。
 * 有子级时接到最下面一颗之下；无子级时与父顶对齐。
 * canvas 有值时：右列缩 gap → 仍叠则换左列；端口随 side。20260923-chenweihua
 */
export function planMindmapChild(
  parent: ComponentSchema,
  nodes: readonly ComponentSchema[],
  canvas?: ContainerSize,
  byId?: ReadonlyMap<string, ComponentSchema>
): MindmapChildPlan | null {
  if (parent.type !== 'sticky') return null;
  const width = Math.max(80, parent.width);
  const height = Math.max(80, parent.height);
  const kids = listedMindmapChildren(parent.id, nodes, byId);
  let naturalTop = parent.top;
  if (kids.length > 0) {
    let bottom = parent.top;
    for (let i = 0; i < kids.length; i += 1) {
      const kid = kids[i]!;
      bottom = Math.max(bottom, kid.top + kid.height);
    }
    naturalTop = bottom + GAP_Y;
  }
  if (!canvas) {
    return {
      left: parent.left + parent.width + GAP_X,
      top: naturalTop,
      width,
      height,
      side: 'right'
    };
  }

  for (let i = 0; i < GAP_X_STEPS.length; i += 1) {
    const gap = GAP_X_STEPS[i]!;
    const hit = tryColumn(
      parent.left + parent.width + gap,
      naturalTop,
      width,
      height,
      parent,
      kids,
      canvas,
      'right'
    );
    if (hit) return hit;
  }

  for (let i = 0; i < GAP_X_STEPS.length; i += 1) {
    const gap = GAP_X_STEPS[i]!;
    const hit = tryColumn(
      parent.left - width - gap,
      naturalTop,
      width,
      height,
      parent,
      kids,
      canvas,
      'left'
    );
    if (hit) return hit;
  }

  // 极端小画布：尽力钳回，优先父下（与旧行为一致，避免 null）
  let fallback = clampToCanvas(
    { left: parent.left + parent.width + GAP_X_STEPS[GAP_X_STEPS.length - 1]!, top: naturalTop, width, height },
    canvas
  );
  if (rectsOverlap(fallback, parent)) {
    fallback = clampToCanvas(
      { left: fallback.left, top: parent.top + parent.height + GAP_Y, width, height },
      canvas
    );
  }
  fallback = pushPastKids(fallback, kids, canvas);
  return { left: fallback.left, top: fallback.top, width: fallback.width, height: fallback.height, side: 'right' };
}

/** 复制父便签外观，文案成「子主题」。 */
export function buildMindmapChild(parent: ComponentSchema, plan: MindmapChildPlan): ComponentSchema {
  return {
    id: nextId('st'),
    type: 'sticky',
    left: plan.left,
    top: plan.top,
    width: plan.width,
    height: plan.height,
    rotate: 0,
    name: '子主题',
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: cloneMindmapStyle(parent.style),
    radius: parent.radius,
    opacity: parent.opacity,
    props: { text: '子主题' }
  };
}

/** 按 side 挂端口：右列父右→子左；左列父左→子右。 */
export function buildMindmapConnector(
  parentId: string,
  childId: string,
  side: 'right' | 'left' = 'right'
): ComponentSchema {
  const fromPort = side === 'right' ? 'right' : 'left';
  const toPort = side === 'right' ? 'left' : 'right';
  return {
    id: nextId('cn'),
    type: 'connector',
    left: 0,
    top: 0,
    width: 10,
    height: 10,
    rotate: 0,
    name: '连线',
    zIndex: 0,
    locked: false,
    hidden: false,
    groupId: null,
    parentId: null,
    style: { stroke: { color: '#94a3b8', width: 2 } },
    radius: 0,
    opacity: 1,
    props: { route: 'elbow' },
    from: { id: parentId, port: fromPort },
    to: { id: childId, port: toPort }
  };
}

/**
 * 一次生成子便签 + 连线。父不是 sticky / 锁定 / 隐藏则返回 null。
 * canvas 传入时落点钳制在画布内（含缩 gap / 换列）。
 */
export function spawnMindmapPair(
  parentId: string,
  nodes: readonly ComponentSchema[],
  canvas?: ContainerSize
): { child: ComponentSchema; connector: ComponentSchema } | null {
  const byId = new Map(nodes.map(item => [item.id, item]));
  const parent = byId.get(parentId);
  if (!parent || parent.type !== 'sticky' || parent.locked || parent.hidden) return null;
  const plan = planMindmapChild(parent, nodes, canvas, byId);
  if (!plan) return null;
  const child = buildMindmapChild(parent, plan);
  const connector = buildMindmapConnector(parent.id, child.id, plan.side);
  byId.set(child.id, child);
  byId.set(connector.id, connector);
  layoutConnector(connector, byId);
  return { child, connector };
}

/**
 * Enter 同级：有导图父则在父下再挂一子；根便签无父则回退为生子（对齐 miro）。
 * 20260923-chenweihua
 */
export function spawnMindmapSiblingPair(
  nodeId: string,
  nodes: readonly ComponentSchema[],
  canvas?: ContainerSize
): { child: ComponentSchema; connector: ComponentSchema } | null {
  const byId = new Map(nodes.map(item => [item.id, item]));
  const node = byId.get(nodeId);
  if (!node || node.type !== 'sticky' || node.locked || node.hidden) return null;
  const parentId = findMindmapParentId(nodeId, nodes, byId);
  return spawnMindmapPair(parentId ?? nodeId, nodes, canvas);
}
