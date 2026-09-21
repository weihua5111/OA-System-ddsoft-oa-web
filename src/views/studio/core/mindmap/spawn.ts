/**
 * 思维导图子级落点：父便签右侧，已有子级向下排开。
 * 20260919-chenweihua
 */

import { nextId } from '../id';
import { layoutConnector } from '../connector/route';
import type { ComponentSchema } from '../../types/schema';

const GAP_X = 80;
const GAP_Y = 24;

export interface MindmapChildPlan {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** 已通过连线挂在 parent 下的便签（from → to）。 */
export function listedMindmapChildren(parentId: string, nodes: readonly ComponentSchema[]): ComponentSchema[] {
  const byId = new Map(nodes.map(item => [item.id, item]));
  const kids: ComponentSchema[] = [];
  for (const node of nodes) {
    if (node.type !== 'connector' || node.from?.id !== parentId || !node.to?.id) continue;
    const child = byId.get(node.to.id);
    if (child?.type === 'sticky') kids.push(child);
  }
  return kids;
}

/**
 * 子便签矩形。父不是 sticky 返回 null。
 * 有子级时接到最下面一颗之下；无子级时与父顶对齐。
 */
export function planMindmapChild(parent: ComponentSchema, nodes: readonly ComponentSchema[]): MindmapChildPlan | null {
  if (parent.type !== 'sticky') return null;
  const width = Math.max(80, parent.width);
  const height = Math.max(80, parent.height);
  const left = parent.left + parent.width + GAP_X;
  const kids = listedMindmapChildren(parent.id, nodes);
  let top = parent.top;
  if (kids.length > 0) {
    let bottom = parent.top;
    for (const kid of kids) bottom = Math.max(bottom, kid.top + kid.height);
    top = bottom + GAP_Y;
  }
  return { left, top, width, height };
}

/** 复制父便签外观，文案清空成「子主题」。 */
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
    style: parent.style
      ? { ...parent.style }
      : { fill: { type: 'solid', color: '#fde68a', opacity: 1 }, color: '#1e1e1e', fontSize: 14 },
    radius: parent.radius,
    opacity: parent.opacity,
    props: { text: '子主题' }
  };
}

/** 父右端口 → 子左端口，默认折线。调用方负责 layoutConnector。 */
export function buildMindmapConnector(parentId: string, childId: string): ComponentSchema {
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
    from: { id: parentId, port: 'right' },
    to: { id: childId, port: 'left' }
  };
}

/**
 * 一次生成子便签 + 连线。父不是 sticky 或找不到返回 null。
 * 返回的节点尚未入页，zIndex 由 store 分配。
 */
export function spawnMindmapPair(
  parentId: string,
  nodes: readonly ComponentSchema[]
): { child: ComponentSchema; connector: ComponentSchema } | null {
  const parent = nodes.find(item => item.id === parentId);
  if (!parent || parent.type !== 'sticky') return null;
  const plan = planMindmapChild(parent, nodes);
  if (!plan) return null;
  const child = buildMindmapChild(parent, plan);
  const connector = buildMindmapConnector(parent.id, child.id);
  const byId = new Map(nodes.map(item => [item.id, item]));
  byId.set(child.id, child);
  byId.set(connector.id, connector);
  layoutConnector(connector, byId);
  return { child, connector };
}
