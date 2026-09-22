/**
 * 文字溢出/截断扫描（P1-T27-07 / §7.14 16.18）。
 * 用 wrapCached 量固有尺寸，对照节点盒与溢出模式；hug 自适应跳过。
 *
 * 20260923-chenweihua
 * 依赖：core/text/overflow、wrapCached、sizing
 * 被依赖：TextOverflowLintPanel.vue、textOverflowLint.spec.ts
 */

import { resolveTextOverflow, type TextOverflowMode } from './text/overflow';
import { resolveTextSizing } from './text/sizing';
import { wrapCached } from './text/wrapCached';
import type { SizeMode } from '../types/layout';
import type { ComponentStyle } from '../types/paint';

/** 与 TextPanel 对齐的可检文本类型 */
const TEXTUAL = new Set([
  'text',
  'button',
  'badge',
  'tag',
  'sticky',
  'comment',
  'checkbox',
  'radio',
  'input',
  'textarea',
  'select'
]);

export type TextOverflowIssueReason =
  | 'truncate-x' // 单行被 ellipsis/middle/cut
  | 'clip-y' // 折行后高度仍超出定高
  | 'overflow-visible'; // 溢出可见且越界（交付风险）

export interface TextOverflowIssue {
  pageId: string;
  pageName: string;
  nodeId: string;
  type: string;
  name: string;
  mode: TextOverflowMode;
  reason: TextOverflowIssueReason;
  /** 内容量测宽 */
  contentWidth: number;
  /** 内容量测高 */
  contentHeight: number;
  boxWidth: number;
  boxHeight: number;
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface TextOverflowScanNode {
  id: string;
  type: string;
  name?: string;
  left: number;
  top: number;
  width: number;
  height: number;
  sizeH?: SizeMode | null;
  sizeV?: SizeMode | null;
  style?: ComponentStyle;
  props?: Record<string, unknown>;
}

export interface TextOverflowScanPage {
  id: string;
  name: string;
  components: readonly TextOverflowScanNode[];
}

/** 容差：量测取整与抗锯齿 */
const EPS = 1;

export function isTextualLintType(type: string, props?: Record<string, unknown>): boolean {
  if (type === 'badge') {
    const variant = props?.variant;
    return variant !== 'count' && variant !== 'dot';
  }
  if (type === 'tag') return false;
  return TEXTUAL.has(type) || type.startsWith('shape');
}

export function readNodeText(props?: Record<string, unknown>): string {
  const raw = props?.text ?? props?.placeholder ?? props?.title ?? props?.label;
  return typeof raw === 'string' ? raw : '';
}

export const TEXT_OVERFLOW_REASON_LABEL: Record<TextOverflowIssueReason, string> = {
  'truncate-x': '水平截断',
  'clip-y': '垂直裁切',
  'overflow-visible': '溢出可见'
};

/**
 * 单节点检查；无问题返回 null。
 * hug 宽+高（自动宽度）跳过；自动高度只检水平（单行截断模式）。
 */
export function checkTextOverflowNode(
  node: TextOverflowScanNode,
  page: { id: string; name: string }
): TextOverflowIssue | null {
  if (!isTextualLintType(node.type, node.props)) return null;
  const text = readNodeText(node.props).trim();
  if (!text) return null;

  const sizing = resolveTextSizing(node.sizeH, node.sizeV);
  if (sizing === 'auto-width') return null;

  const style = node.style ?? {};
  const mode = resolveTextOverflow(style.textOverflow);
  const wrapStyle = {
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    fontWeight: style.fontWeight,
    fontStyle: style.fontStyle,
    lineHeight: style.lineHeight,
    letterSpacing: style.letterSpacing
  };

  const boxW = Math.max(1, node.width);
  const boxH = Math.max(1, node.height);
  const fixedH = sizing === 'fixed';

  let reason: TextOverflowIssueReason | null = null;
  let contentWidth = 0;
  let contentHeight = 0;

  if (mode === 'wrap') {
    const measured = wrapCached({ text, style: wrapStyle, maxWidth: boxW });
    contentWidth = measured.width;
    contentHeight = measured.height;
    if (fixedH && measured.height > boxH + EPS) reason = 'clip-y';
  } else if (mode === 'visible') {
    const measured = wrapCached({ text, style: wrapStyle });
    contentWidth = measured.width;
    contentHeight = measured.height;
    if (measured.width > boxW + EPS || (fixedH && measured.height > boxH + EPS)) {
      reason = 'overflow-visible';
    }
  } else {
    // ellipsis / middle / cut：渲染侧按单行 nowrap
    const measured = wrapCached({ text, style: wrapStyle });
    contentWidth = measured.width;
    contentHeight = measured.height;
    if (measured.width > boxW + EPS) reason = 'truncate-x';
  }

  if (!reason) return null;
  return {
    pageId: page.id,
    pageName: page.name,
    nodeId: node.id,
    type: node.type,
    name: node.name ?? '',
    mode,
    reason,
    contentWidth,
    contentHeight,
    boxWidth: boxW,
    boxHeight: boxH,
    left: node.left,
    top: node.top,
    width: node.width,
    height: node.height
  };
}

/** 扫描全部页 */
export function scanTextOverflow(pages: readonly TextOverflowScanPage[]): TextOverflowIssue[] {
  const out: TextOverflowIssue[] = [];
  for (const page of pages) {
    for (const node of page.components) {
      const issue = checkTextOverflowNode(node, page);
      if (issue) out.push(issue);
    }
  }
  return out;
}
