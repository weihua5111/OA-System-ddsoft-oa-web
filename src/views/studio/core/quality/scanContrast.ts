/**
 * 对比度批量扫描（P2-T37-01 / §7.14 16.2）。
 * 复用 contrastReport；仅检普通文本 AA 失败项。
 * 20260923-chenweihua
 */

import { contrastReport, resolveContrastBackground } from '../contrast';
import { isTextualLintType } from '../textOverflowLint';
import type { QualityIssue, QualityScanNode, QualityScanPage } from './types';

function solidFillColor(node: QualityScanNode | undefined): string | null {
  const fill = node?.style?.fill;
  if (fill?.type === 'solid' && fill.color) return fill.color;
  return null;
}

function isLargeText(node: QualityScanNode): boolean {
  const size = node.style?.fontSize ?? 14;
  const weight = node.style?.fontWeight;
  const bold =
    weight === 'bold' ||
    weight === 'bolder' ||
    (typeof weight === 'number' && weight >= 700) ||
    (typeof weight === 'string' && Number(weight) >= 700);
  return size >= 18 || (size >= 14 && bold);
}

function parentOf(
  node: QualityScanNode,
  byId: Map<string, QualityScanNode>
): QualityScanNode | undefined {
  const pid = node.parentId;
  if (!pid) return undefined;
  return byId.get(pid);
}

/** 单节点对比度；通过或无法取样返回 null */
export function checkContrastNode(
  node: QualityScanNode,
  page: QualityScanPage,
  byId: Map<string, QualityScanNode>
): QualityIssue | null {
  if (node.hidden) return null;
  if (!isTextualLintType(node.type, node.props)) return null;
  const fg = node.style?.color;
  if (!fg) return null;

  const ownFill = solidFillColor(node);
  const parentFill = solidFillColor(parentOf(node, byId));
  // 自身填充与文字同色时不当作底（与 TextPanel 一致）
  const fillColor =
    ownFill && ownFill.toLowerCase() !== fg.toLowerCase() ? ownFill : null;
  const bg = resolveContrastBackground({
    fillColor,
    parentFillColor: parentFill,
    pageBackground: page.background ?? null
  });
  const report = contrastReport(fg, bg);
  if (!report) return null;

  const large = isLargeText(node);
  const level = large ? report.large : report.normal;
  if (level !== 'fail') return null;

  return {
    key: `contrast:${page.id}:${node.id}`,
    rule: 'contrast',
    severity: 'error',
    pageId: page.id,
    pageName: page.name,
    nodeId: node.id,
    type: node.type,
    name: (node.name ?? '').trim() || node.type,
    message: `对比度 ${report.label} 未达 WCAG AA${large ? '（大字）' : ''}`,
    left: node.left,
    top: node.top,
    width: node.width,
    height: node.height
  };
}

export function scanContrast(pages: readonly QualityScanPage[]): QualityIssue[] {
  const out: QualityIssue[] = [];
  for (const page of pages) {
    const byId = new Map(page.components.map(n => [n.id, n]));
    for (const node of page.components) {
      const issue = checkContrastNode(node, page, byId);
      if (issue) out.push(issue);
    }
  }
  return out;
}
