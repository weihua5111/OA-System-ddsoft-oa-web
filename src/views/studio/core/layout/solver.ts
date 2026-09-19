/**
 * 自动布局单遍线性求解（文档 07 §2.2）：自底向上 O(n)。
 * 含 space-around/evenly、baseline、文本 hug（依赖 wrapCached 预写入的固有尺寸/基线）。
 *
 * 依赖：core/layout/types
 * 被依赖：core/layout/reflow、stores/document
 * 约束：纯函数；写回绝对世界坐标；不碰 Vue。
 * 20260918-chenweihua / 20260919 扩展 space/baseline/text
 */

import type { AutoLayout, PrimaryAlign, SizeMode } from './types';
import { isAutoLayoutActive } from './types';

/** 求解输入：一页（或子树）节点快照 */
export interface LayoutNodeInput {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
  hidden: boolean;
  parentId: string | null;
  zIndex: number;
  autoLayout?: AutoLayout;
  sizeH?: SizeMode;
  sizeV?: SizeMode;
  absolute?: boolean;
  layoutOrder?: number;
  /** 文本 hug / baseline：由 reflow 预计算；非文本可不传 */
  textIntrinsic?: { width: number; height: number; baseline: number };
  /** 非文本参与 baseline 时用底边；有 textIntrinsic 时用其 baseline */
  isText?: boolean;
}

export interface LayoutPatch {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

interface MutableNode {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
  hidden: boolean;
  parentId: string | null;
  zIndex: number;
  autoLayout?: AutoLayout;
  sizeH: SizeMode;
  sizeV: SizeMode;
  absolute: boolean;
  layoutOrder: number;
  /** 相对盒顶的基线 */
  baseline: number;
  isText: boolean;
  textIntrinsic?: { width: number; height: number; baseline: number };
}

/** 均分空隙类主轴对齐（与 fill 互斥，fill 按固有尺寸） */
function isDistributePrimary(primary: PrimaryAlign): boolean {
  return primary === 'space-between' || primary === 'space-around' || primary === 'space-evenly';
}

/**
 * 对整页求解：从无父节点的根递归，嵌套 autoLayout 在递归中自底向上完成。
 * 返回相对输入有几何变化的补丁（签名级比较由 reflow 再做）。
 */
export function solveAllLayouts(nodes: LayoutNodeInput[]): LayoutPatch[] {
  if (nodes.length === 0) return [];
  const byId = new Map<string, MutableNode>();
  const childrenOf = new Map<string, string[]>();

  for (const raw of nodes) {
    const intrinsic = raw.textIntrinsic;
    let width = raw.width;
    let height = raw.height;
    let baseline = height;
    // 文本 hug：在进树求解前写入固有尺寸（叶子，无子布局依赖）
    if (intrinsic) {
      const sizeH = raw.sizeH ?? 'fixed';
      const sizeV = raw.sizeV ?? 'fixed';
      if (sizeH === 'hug') width = intrinsic.width;
      if (sizeV === 'hug') height = intrinsic.height;
      baseline = intrinsic.baseline;
    }
    byId.set(raw.id, {
      id: raw.id,
      left: raw.left,
      top: raw.top,
      width,
      height,
      hidden: raw.hidden,
      parentId: raw.parentId,
      zIndex: raw.zIndex,
      autoLayout: raw.autoLayout,
      sizeH: raw.sizeH ?? 'fixed',
      sizeV: raw.sizeV ?? 'fixed',
      absolute: Boolean(raw.absolute),
      layoutOrder: raw.layoutOrder ?? 0,
      baseline,
      isText: Boolean(raw.isText),
      textIntrinsic: intrinsic
    });
    if (raw.parentId) {
      const list = childrenOf.get(raw.parentId);
      if (list) list.push(raw.id);
      else childrenOf.set(raw.parentId, [raw.id]);
    }
  }

  const roots: string[] = [];
  for (const node of byId.values()) {
    if (!node.parentId || !byId.has(node.parentId)) roots.push(node.id);
  }

  for (const id of roots) {
    solveNode(id, byId, childrenOf);
  }

  const patches: LayoutPatch[] = [];
  for (const raw of nodes) {
    const cur = byId.get(raw.id);
    if (!cur) continue;
    if (cur.left !== raw.left || cur.top !== raw.top || cur.width !== raw.width || cur.height !== raw.height) {
      patches.push({
        id: cur.id,
        left: cur.left,
        top: cur.top,
        width: cur.width,
        height: cur.height
      });
    }
  }
  return patches;
}

function solveNode(
  id: string,
  byId: Map<string, MutableNode>,
  childrenOf: Map<string, string[]>
): { width: number; height: number } {
  const node = byId.get(id);
  if (!node) return { width: 0, height: 0 };

  const childIds = childrenOf.get(id) ?? [];
  for (const cid of childIds) {
    solveNode(cid, byId, childrenOf);
  }

  // 非文本叶子 hug 非法：保持 fixed（文档 07）；文本已在建图时 hug
  if (!isAutoLayoutActive(node.autoLayout)) {
    if (!node.isText) {
      if (node.sizeH === 'hug') node.sizeH = 'fixed';
      if (node.sizeV === 'hug') node.sizeV = 'fixed';
    }
    if (!node.isText) node.baseline = node.height;
    return { width: node.width, height: node.height };
  }

  const layout = node.autoLayout as AutoLayout;
  const flows = sortFlowChildren(childIds, byId, layout.ignoreAbsolute);
  if (flows.length === 0) {
    if (node.sizeH === 'hug') node.width = layout.pad.left + layout.pad.right;
    if (node.sizeV === 'hug') node.height = layout.pad.top + layout.pad.bottom;
    node.baseline = node.height;
    return { width: node.width, height: node.height };
  }

  if (layout.mode === 'wrap') {
    return solveWrap(node, layout, flows);
  }

  const horizontal = layout.mode === 'horizontal';
  const padMainStart = horizontal ? layout.pad.left : layout.pad.top;
  const padMainEnd = horizontal ? layout.pad.right : layout.pad.bottom;
  const padCrossStart = horizontal ? layout.pad.top : layout.pad.left;
  const padCrossEnd = horizontal ? layout.pad.bottom : layout.pad.right;

  const parentHugMain = horizontal ? node.sizeH === 'hug' : node.sizeV === 'hug';
  const distribute = isDistributePrimary(layout.primary) && flows.length > 1;

  let fixedMain = 0;
  let fillCount = 0;
  let maxCross = 0;
  // baseline 交叉占位：maxBaseline + max(height-baseline)，不能只用 max(height)
  let maxBaselineForHug = 0;
  let maxBelowBaseline = 0;
  const useBaseline = layout.cross === 'baseline' && horizontal;

  for (const child of flows) {
    const mainMode = horizontal ? child.sizeH : child.sizeV;
    let mainSize = horizontal ? child.width : child.height;
    const crossSize = horizontal ? child.height : child.width;

    if (mainMode === 'fill' && parentHugMain) {
      // 不 fill
    } else if (mainMode === 'fill' && !distribute) {
      fillCount += 1;
      mainSize = 0;
    }

    fixedMain += mainSize;
    if (useBaseline) {
      const b = child.isText ? child.baseline : child.height;
      if (b > maxBaselineForHug) maxBaselineForHug = b;
      const below = Math.max(0, crossSize - b);
      if (below > maxBelowBaseline) maxBelowBaseline = below;
    } else if (crossSize > maxCross) {
      maxCross = crossSize;
    }
  }
  if (useBaseline) maxCross = maxBaselineForHug + maxBelowBaseline;

  const gapCount = Math.max(0, flows.length - 1);
  // hug 内容宽：均分模式仍按固定 gap 累加（与 Figma 一致）
  const gapTotal = layout.gap * gapCount;
  const contentMain = fixedMain + gapTotal;
  const padMain = padMainStart + padMainEnd;
  const padCross = padCrossStart + padCrossEnd;

  if (horizontal) {
    if (node.sizeH === 'hug') node.width = Math.max(0, contentMain + padMain);
    if (node.sizeV === 'hug') node.height = Math.max(0, maxCross + padCross);
  } else {
    if (node.sizeV === 'hug') node.height = Math.max(0, contentMain + padMain);
    if (node.sizeH === 'hug') node.width = Math.max(0, maxCross + padCross);
  }

  const containerMain = horizontal ? node.width : node.height;
  const containerCross = horizontal ? node.height : node.width;
  const innerMain = Math.max(0, containerMain - padMain);
  const innerCross = Math.max(0, containerCross - padCross);

  let gap = layout.gap;
  let fillEach = 0;
  let edgePad = 0;

  if (distribute) {
    const sized = flows.reduce((acc, c) => acc + (horizontal ? c.width : c.height), 0);
    const free = Math.max(0, innerMain - sized);
    const n = flows.length;
    if (layout.primary === 'space-between') {
      gap = n > 1 ? free / (n - 1) : 0;
      edgePad = 0;
    } else if (layout.primary === 'space-around') {
      // 两端各 ½ 份，项间 1 份 → 共 n 份
      edgePad = free / (2 * n);
      gap = free / n;
    } else {
      // space-evenly：两端与项间等分 → n+1 份
      edgePad = free / (n + 1);
      gap = free / (n + 1);
    }
  } else if (fillCount > 0 && !parentHugMain) {
    const fixedOnly = flows.reduce((acc, c) => {
      const mode = horizontal ? c.sizeH : c.sizeV;
      if (mode === 'fill') return acc;
      return acc + (horizontal ? c.width : c.height);
    }, 0);
    fillEach = Math.max(0, (innerMain - fixedOnly - layout.gap * gapCount) / fillCount);
  }

  let cursor = padMainStart + edgePad;
  if (!distribute) {
    let freeMain = innerMain - layout.gap * gapCount;
    for (const child of flows) {
      const mode = horizontal ? child.sizeH : child.sizeV;
      const size = mode === 'fill' && !parentHugMain ? fillEach : horizontal ? child.width : child.height;
      freeMain -= size;
    }
    if (layout.primary === 'center') cursor += freeMain / 2;
    else if (layout.primary === 'end') cursor += freeMain;
  }

  const maxBaseline = useBaseline ? maxBaselineForHug : 0;

  for (const child of flows) {
    const mainMode = horizontal ? child.sizeH : child.sizeV;
    const crossMode = horizontal ? child.sizeV : child.sizeH;

    if (mainMode === 'fill' && !parentHugMain && !distribute) {
      if (horizontal) child.width = fillEach;
      else child.height = fillEach;
    }

    if (layout.cross === 'stretch' || crossMode === 'fill') {
      if (horizontal) child.height = innerCross;
      else child.width = innerCross;
      if (!child.isText) child.baseline = child.height;
    }

    const mainSize = horizontal ? child.width : child.height;
    const crossSize = horizontal ? child.height : child.width;
    let crossPos = padCrossStart;
    if (layout.cross === 'center') crossPos = padCrossStart + (innerCross - crossSize) / 2;
    else if (layout.cross === 'end') crossPos = padCrossStart + (innerCross - crossSize);
    else if (layout.cross === 'baseline' && horizontal) {
      const b = child.isText ? child.baseline : child.height;
      crossPos = padCrossStart + (maxBaseline - b);
    }

    if (horizontal) {
      child.left = node.left + cursor;
      child.top = node.top + crossPos;
    } else {
      child.left = node.left + crossPos;
      child.top = node.top + cursor;
    }
    cursor += mainSize + gap;
  }

  node.baseline = node.height;
  return { width: node.width, height: node.height };
}

/**
 * wrap：水平主轴打包换行；gapCross 为行距；wrapAlign 控制行块在交叉轴上的排布。
 */
function solveWrap(node: MutableNode, layout: AutoLayout, flows: MutableNode[]): { width: number; height: number } {
  const padL = layout.pad.left;
  const padR = layout.pad.right;
  const padT = layout.pad.top;
  const padB = layout.pad.bottom;
  const gap = layout.gap;
  const gapCross = layout.gapCross;

  if (node.sizeH === 'hug') {
    let line = 0;
    for (let i = 0; i < flows.length; i++) {
      line += flows[i].width + (i > 0 ? gap : 0);
    }
    node.width = Math.max(0, line + padL + padR);
  }

  const innerW = Math.max(0, node.width - padL - padR);
  const rows: MutableNode[][] = [];
  let current: MutableNode[] = [];
  let used = 0;

  for (const child of flows) {
    const w = child.width;
    if (current.length > 0 && used + gap + w > innerW + 1e-6) {
      rows.push(current);
      current = [child];
      used = w;
    } else {
      used = current.length === 0 ? w : used + gap + w;
      current.push(child);
    }
  }
  if (current.length) rows.push(current);

  const rowHeights = rows.map(row => {
    if (layout.cross === 'baseline') {
      let maxB = 0;
      let maxBelow = 0;
      for (const c of row) {
        const b = c.isText ? c.baseline : c.height;
        maxB = Math.max(maxB, b);
        maxBelow = Math.max(maxBelow, c.height - b);
      }
      return maxB + maxBelow;
    }
    return Math.max(0, ...row.map(c => c.height));
  });
  let contentH = 0;
  for (let i = 0; i < rowHeights.length; i++) {
    contentH += rowHeights[i];
    if (i > 0) contentH += gapCross;
  }
  if (node.sizeV === 'hug') node.height = Math.max(0, contentH + padT + padB);

  const innerH = Math.max(0, node.height - padT - padB);
  const freeCross = Math.max(0, innerH - contentH);
  let rowCursor = padT;
  if (layout.wrapAlign === 'center') rowCursor += freeCross / 2;
  else if (layout.wrapAlign === 'end') rowCursor += freeCross;

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    const rowH = rowHeights[r];
    let rowMain = 0;
    for (let i = 0; i < row.length; i++) {
      rowMain += row[i].width;
    }
    const n = row.length;
    const freeMain = Math.max(
      0,
      innerW - rowMain - (isDistributePrimary(layout.primary) ? 0 : gap * Math.max(0, n - 1))
    );
    let col = padL;
    let itemGap = gap;
    let edge = 0;

    if (isDistributePrimary(layout.primary) && n > 1) {
      const freeDist = Math.max(0, innerW - rowMain);
      if (layout.primary === 'space-between') {
        itemGap = freeDist / (n - 1);
      } else if (layout.primary === 'space-around') {
        edge = freeDist / (2 * n);
        itemGap = freeDist / n;
      } else {
        edge = freeDist / (n + 1);
        itemGap = freeDist / (n + 1);
      }
      col += edge;
    } else if (layout.primary === 'center') col += freeMain / 2;
    else if (layout.primary === 'end') col += freeMain;

    let maxBaseline = 0;
    if (layout.cross === 'baseline') {
      for (const c of row) {
        const b = c.isText ? c.baseline : c.height;
        if (b > maxBaseline) maxBaseline = b;
      }
    }

    for (let i = 0; i < row.length; i++) {
      const child = row[i];
      let crossPos = rowCursor;
      if (layout.cross === 'stretch') child.height = rowH;
      else if (layout.cross === 'center') crossPos = rowCursor + (rowH - child.height) / 2;
      else if (layout.cross === 'end') crossPos = rowCursor + (rowH - child.height);
      else if (layout.cross === 'baseline') {
        const b = child.isText ? child.baseline : child.height;
        crossPos = rowCursor + (maxBaseline - b);
      }
      child.left = node.left + col;
      child.top = node.top + crossPos;
      col += child.width + (i < row.length - 1 ? itemGap : 0);
    }
    rowCursor += rowH + gapCross;
  }

  node.baseline = node.height;
  return { width: node.width, height: node.height };
}

/** 流内子项：过滤 hidden/absolute，按 layoutOrder 再 zIndex 升序 */
function sortFlowChildren(childIds: string[], byId: Map<string, MutableNode>, ignoreAbsolute: boolean): MutableNode[] {
  const list: MutableNode[] = [];
  for (const id of childIds) {
    const child = byId.get(id);
    if (!child || child.hidden) continue;
    if (ignoreAbsolute && child.absolute) continue;
    list.push(child);
  }
  list.sort((a, b) => {
    if (a.layoutOrder !== b.layoutOrder) return a.layoutOrder - b.layoutOrder;
    return a.zIndex - b.zIndex;
  });
  return list;
}
