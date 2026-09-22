/**
 * 图层行轻量缩略图（文档 11 P1-T26-11 / §7.5 7.26）。
 * 不走 OffscreenCanvas（P2）；色块 / 首字 / 图片 URL，O(1)。20260922-chenweihua
 */

import type { ComponentSchema } from '../types/schema';

export type LayerThumb =
  | { kind: 'fill'; color: string }
  | { kind: 'text'; letter: string; color: string }
  | { kind: 'image'; url: string }
  | { kind: 'none' };

/** 纯色，或渐变首停靠色（轻量色块，不做完整渐变预览） */
function fillSwatchColor(node: ComponentSchema): string | null {
  const fill = node.style?.fill;
  if (!fill) return null;
  if (fill.type === 'solid' && typeof fill.color === 'string' && fill.color) {
    return fill.color;
  }
  if ((fill.type === 'linear' || fill.type === 'radial') && fill.stops?.length) {
    const c = fill.stops[0]?.color;
    return typeof c === 'string' && c ? c : null;
  }
  return null;
}

function firstLetter(text: string): string {
  const t = text.trim();
  if (!t) return 'T';
  return [...t][0] ?? 'T';
}

/**
 * 由节点推导缩略图描述。无可用视觉信号时 kind=none（UI 只显示类型图标）。
 */
export function layerThumbOf(node: ComponentSchema): LayerThumb {
  if (node.type === 'image') {
    const src = node.props?.src;
    if (typeof src === 'string' && src.trim()) {
      return { kind: 'image', url: src.trim() };
    }
    const fill = node.style?.fill;
    if (fill && fill.type === 'image' && typeof fill.url === 'string' && fill.url) {
      return { kind: 'image', url: fill.url };
    }
  }

  if (
    node.type === 'text' ||
    node.type === 'button' ||
    node.type === 'sticky' ||
    node.type === 'comment' ||
    node.type === 'badge' ||
    node.type === 'tag' ||
    node.type === 'textBoard' ||
    node.type.startsWith('shape')
  ) {
    const raw = typeof node.props?.text === 'string' ? node.props.text : node.name || '';
    const color = node.style?.color || fillSwatchColor(node) || '#1f2328';
    return { kind: 'text', letter: firstLetter(raw), color };
  }

  const color = fillSwatchColor(node);
  if (color) return { kind: 'fill', color };

  return { kind: 'none' };
}
