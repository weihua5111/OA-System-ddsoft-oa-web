/**
 * 结构类质量扫描：触控目标 / 字号 / 零尺寸（P2-T37-01 §16.3/16.4/16.6）。
 * 20260923-chenweihua
 */

import { isTextualLintType } from '../textOverflowLint';
import type { QualityIssue, QualityScanNode, QualityScanPage } from './types';

/** 移动端触控推荐最小边（CSS px） */
export const TOUCH_MIN_PX = 44;
/** 正文字号告警阈值 */
export const TEXT_MIN_PX = 12;

const TOUCH_TYPES = new Set([
  'button',
  'checkbox',
  'radio',
  'switch',
  'slider',
  'input',
  'select',
  'textarea',
  'rate',
  'upload',
  'tag',
  'icon'
]);

function base(
  page: QualityScanPage,
  node: QualityScanNode,
  rule: QualityIssue['rule'],
  severity: QualityIssue['severity'],
  message: string,
  suffix = ''
): QualityIssue {
  return {
    key: `${rule}:${page.id}:${node.id}${suffix}`,
    rule,
    severity,
    pageId: page.id,
    pageName: page.name,
    nodeId: node.id,
    type: node.type,
    name: (node.name ?? '').trim() || node.type,
    message,
    left: node.left,
    top: node.top,
    width: node.width,
    height: node.height
  };
}

/** 零尺寸或负尺寸（隐藏节点仍报，便于清理） */
export function checkZeroSize(node: QualityScanNode, page: QualityScanPage): QualityIssue | null {
  if (node.width > 0 && node.height > 0) return null;
  return base(page, node, 'zero-size', 'error', `尺寸 ${Math.round(node.width)}×${Math.round(node.height)}`);
}

/** 可点控件边长 < 44 */
export function checkTouchTarget(node: QualityScanNode, page: QualityScanPage): QualityIssue | null {
  if (node.hidden) return null;
  if (!TOUCH_TYPES.has(node.type)) return null;
  if (node.width >= TOUCH_MIN_PX && node.height >= TOUCH_MIN_PX) return null;
  return base(
    page,
    node,
    'touch-target',
    'warn',
    `触控目标 ${Math.round(node.width)}×${Math.round(node.height)} < ${TOUCH_MIN_PX}`
  );
}

/** 文本类字号 < 12 */
export function checkTextSize(node: QualityScanNode, page: QualityScanPage): QualityIssue | null {
  if (node.hidden) return null;
  if (!isTextualLintType(node.type, node.props)) return null;
  const size = node.style?.fontSize;
  if (size == null || size >= TEXT_MIN_PX) return null;
  return base(page, node, 'text-size', 'warn', `字号 ${size}px < ${TEXT_MIN_PX}px`);
}

export function scanStructure(pages: readonly QualityScanPage[]): QualityIssue[] {
  const out: QualityIssue[] = [];
  for (const page of pages) {
    for (const node of page.components) {
      const z = checkZeroSize(node, page);
      if (z) out.push(z);
      const t = checkTouchTarget(node, page);
      if (t) out.push(t);
      const s = checkTextSize(node, page);
      if (s) out.push(s);
    }
  }
  return out;
}
