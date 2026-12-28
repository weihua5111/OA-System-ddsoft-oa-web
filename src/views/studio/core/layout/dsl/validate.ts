/**
 * STUDIO-AI-04-WP1：布局 DSL 生成结果的归一化 / 校验器。
 *
 * 覆盖三类验收要求：
 *   1. autoLayout 父容器下子节点不写绝对 left/top（由 solver 计算）；
 *      - `detectAutoLayoutMix`：只读检测（不改入参），找出 autoLayout 父下非 absolute 子节点中
 *        与 solver 结果不一致的绝对 left/top（混用/叠加定位）；
 *      - `normalizeAutoLayout`：自动修复——剥离混用的绝对 left/top，用既有 solver 重新求解并写回
 *        （applyLayoutPatches），返回违规列表（含修复前后坐标与修复路径）；
 *      - 非 autoLayout 父容器（layout='absolute' 绝对定位场景）与 absolute 节点的坐标原样保留。
 *   2. 块级几何校验 `validateLayoutGeometry`：可见、非 absolute 的子节点不得越界父容器；
 *      autoLayout 父容器下的流内兄弟不得重叠（absolute 布局允许叠放，不检重叠）。
 *
 * 约束：纯函数；除 normalizeAutoLayout 写回其浅拷贝节点外不改入参；不碰 Vue / DOM。
 * 20261227-chenweihua
 */

import type { ComponentSchema } from '../../../types/schema';
import { applyLayoutPatches, toLayoutInputs } from '../reflow';
import { solveAllLayouts } from '../solver';
import { isAutoLayoutActive } from '../types';
import type {
  LayoutGeometryIssue,
  LayoutGeometryOptions,
  LayoutGeometryReport,
  LayoutViolation,
  NormalizeAutoLayoutResult
} from './types';

function indexNodes(nodes: readonly ComponentSchema[]): {
  byId: Map<string, ComponentSchema>;
  indexById: Map<string, number>;
} {
  const byId = new Map<string, ComponentSchema>();
  const indexById = new Map<string, number>();
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (!byId.has(node.id)) {
      byId.set(node.id, node);
      indexById.set(node.id, i);
    }
  }
  return { byId, indexById };
}

function buildChildrenIndex(
  components: readonly ComponentSchema[],
  byId: Map<string, ComponentSchema>
): Map<string, ComponentSchema[]> {
  const childrenOf = new Map<string, ComponentSchema[]>();
  for (const c of components) {
    if (!c.parentId || !byId.has(c.parentId)) continue;
    const list = childrenOf.get(c.parentId);
    if (list) list.push(c);
    else childrenOf.set(c.parentId, [c]);
  }
  return childrenOf;
}

interface CoordinatePatchLike {
  id: string;
  left: number;
  top: number;
}

/**
 * 只读检测：autoLayout 父容器下的非 absolute 子节点，若其当前 left/top 与 solver 求解结果不一致，
 * 视为「混用绝对 left/top」（防定位叠加）。不修改入参。
 */
export function detectAutoLayoutMix(components: readonly ComponentSchema[]): LayoutViolation[] {
  if (components.length === 0) return [];
  const { byId, indexById } = indexNodes(components);
  const patches = solveAllLayouts(toLayoutInputs(components)) as CoordinatePatchLike[];
  return collectMixViolations(byId, indexById, patches, new Set());
}

function collectMixViolations(
  byId: Map<string, ComponentSchema>,
  indexById: Map<string, number>,
  patches: readonly CoordinatePatchLike[],
  seen: Set<string>
): LayoutViolation[] {
  const violations: LayoutViolation[] = [];
  for (const patch of patches) {
    const node = byId.get(patch.id);
    if (!node) continue;
    const parent = node.parentId ? byId.get(node.parentId) : undefined;
    if (!parent || !isAutoLayoutActive(parent.autoLayout)) continue;
    // absolute 节点（position='absolute' 逃逸口）不参与 autoLayout 流定位，保留坐标
    if (node.absolute) continue;
    if (patch.left === node.left && patch.top === node.top) continue;
    if (seen.has(node.id)) continue;
    seen.add(node.id);
    const index = indexById.get(node.id);
    violations.push({
      code: 'AUTO_LAYOUT_ABSOLUTE_MIXED',
      path: index === undefined ? '$.nodes' : `$.nodes[${index}]`,
      nodeId: node.id,
      parentId: parent.id,
      message: `节点 ${node.id}(${node.type}) 处于 autoLayout 父容器 ${parent.id} 下，却带有与求解结果不一致的绝对坐标 (left=${node.left}, top=${node.top}；求解应为 left=${patch.left}, top=${patch.top})`,
      repair:
        "剥离混用的绝对 left/top，改由 core/layout/solver 重新求解写回（调用 normalizeAutoLayout 可一键修复；若确需绝对定位请用 position='absolute'）",
      before: { left: node.left, top: node.top },
      after: { left: patch.left, top: patch.top }
    });
  }
  return violations;
}

/**
 * 归一化 / 自动修复：
 * - 对入参节点做浅拷贝（不改原数组/原节点），逐遍调用既有 solver 求解；
 * - autoLayout 父容器下非 absolute 子节点的绝对 left/top 被剥离（写回 solver 结果），并记录违规；
 * - 非 autoLayout 父容器（layout='absolute' 绝对定位）与 absolute 子节点坐标保留；
 * - 多遍收敛（嵌套 fill / hug 宽度变化后子项重排），最多 5 遍。
 */
export function normalizeAutoLayout(components: readonly ComponentSchema[]): NormalizeAutoLayoutResult {
  const nodes = components.map(c => ({ ...c }));
  if (nodes.length === 0) return { nodes, violations: [], changed: false };

  const { byId, indexById } = indexNodes(nodes);
  const violations: LayoutViolation[] = [];
  const seen = new Set<string>();
  let changed = false;
  const maxPasses = 5;

  for (let pass = 0; pass < maxPasses; pass += 1) {
    const patches = solveAllLayouts(toLayoutInputs(nodes));
    if (patches.length === 0) break;
    const passViolations = collectMixViolations(byId, indexById, patches, seen);
    violations.push(...passViolations);
    const applied = applyLayoutPatches(nodes, patches);
    if (applied.length === 0) break;
    changed = true;
  }

  return { nodes, violations, changed };
}

/** 递归判断节点在渲染树中是否可见（自身及祖先都未 hidden；环安全） */
function isEffectivelyVisible(
  node: ComponentSchema,
  byId: Map<string, ComponentSchema>,
  cache: Map<string, boolean>,
  visiting: Set<string>
): boolean {
  const cached = cache.get(node.id);
  if (cached !== undefined) return cached;
  if (node.hidden) {
    cache.set(node.id, false);
    return false;
  }
  if (visiting.has(node.id)) {
    cache.set(node.id, false);
    return false;
  }
  visiting.add(node.id);
  const parent = node.parentId ? byId.get(node.parentId) : undefined;
  const visible = parent ? isEffectivelyVisible(parent, byId, cache, visiting) : true;
  visiting.delete(node.id);
  cache.set(node.id, visible);
  return visible;
}

/**
 * 块级几何校验：
 * - OUT_OF_BOUNDS：可见、非 absolute 子节点必须落在父容器矩形内（容差 epsilon，缺省 0.01px）；
 * - SIBLING_OVERLAP：autoLayout 父容器下的可见流内兄弟矩形不得相交（absolute 布局允许叠放，不检）；
 * - 隐藏节点（含祖先隐藏）跳过；absolute 节点跳过（逃逸口，坐标由生成方负责）。
 */
export function validateLayoutGeometry(
  components: readonly ComponentSchema[],
  options: LayoutGeometryOptions = {}
): LayoutGeometryReport {
  const eps = options.epsilon ?? 0.01;
  const checkBounds = options.checkBounds !== false;
  const checkOverlap = options.checkOverlap !== false;
  const issues: LayoutGeometryIssue[] = [];
  if (components.length === 0) return { ok: true, issues };

  const { byId } = indexNodes(components);
  const childrenOf = buildChildrenIndex(components, byId);
  const visibleCache = new Map<string, boolean>();
  const visible = (node: ComponentSchema): boolean => isEffectivelyVisible(node, byId, visibleCache, new Set<string>());

  if (checkBounds) {
    for (const node of components) {
      if (!node.parentId || node.absolute) continue;
      if (!visible(node)) continue;
      const parent = byId.get(node.parentId);
      if (!parent) continue;
      const childRight = node.left + node.width;
      const childBottom = node.top + node.height;
      const parentRight = parent.left + parent.width;
      const parentBottom = parent.top + parent.height;
      const ok =
        node.left >= parent.left - eps &&
        node.top >= parent.top - eps &&
        childRight <= parentRight + eps &&
        childBottom <= parentBottom + eps;
      if (!ok) {
        issues.push({
          code: 'OUT_OF_BOUNDS',
          nodeId: node.id,
          parentId: parent.id,
          message:
            `节点 ${node.id}(${node.type}) 越界父容器 ${parent.id}：` +
            `子 [left=${node.left}, top=${node.top}, right=${childRight}, bottom=${childBottom}]，` +
            `父 [left=${parent.left}, top=${parent.top}, right=${parentRight}, bottom=${parentBottom}]`
        });
      }
    }
  }

  if (checkOverlap) {
    for (const [parentId, kids] of childrenOf) {
      const parent = byId.get(parentId);
      if (!parent || !isAutoLayoutActive(parent.autoLayout)) continue;
      const flow = kids.filter(k => !k.absolute && visible(k));
      for (let i = 0; i < flow.length; i += 1) {
        for (let j = i + 1; j < flow.length; j += 1) {
          const a = flow[i];
          const b = flow[j];
          const overlapW = Math.min(a.left + a.width, b.left + b.width) - Math.max(a.left, b.left);
          const overlapH = Math.min(a.top + a.height, b.top + b.height) - Math.max(a.top, b.top);
          if (overlapW > eps && overlapH > eps) {
            issues.push({
              code: 'SIBLING_OVERLAP',
              nodeId: b.id,
              parentId,
              message:
                `autoLayout 父容器 ${parentId} 下兄弟节点 ${a.id}(${a.type}) 与 ${b.id}(${b.type}) 重叠 ` +
                `(重叠区 ${overlapW.toFixed(2)}×${overlapH.toFixed(2)}px)`
            });
          }
        }
      }
    }
  }

  return { ok: issues.length === 0, issues };
}
