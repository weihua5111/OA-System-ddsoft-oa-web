/**
 * 节点 Token 绑定 → 绘制用解析值（Dom / Canvas2D 共用）。
 * L1=resolveToken；L2=按节点绑定指纹缓存浅拷贝节点。20260923-chenweihua（P2-T36-02）
 */

import type { ComponentSchema } from '../../types/schema';
import type { TokenBinding, TokenCollection } from '../../types/token';
import { onTokenCacheClear, resolveToken } from './resolve';

export interface ResolvedTokenPaint {
  fill?: string;
  stroke?: string;
  text?: string;
  radius?: number;
  spacing?: number;
}

/** L2：nodeId|mode|绑定指纹|半径基底 → 已解析节点。随 clearTokenCache 失效。 */
const paintNodeCache = new Map<string, ComponentSchema>();

onTokenCacheClear(() => {
  paintNodeCache.clear();
});

export function clearTokenPaintCache(): void {
  paintNodeCache.clear();
}

function bindingFingerprint(b: TokenBinding): string {
  return [
    b.fillTokenId ?? '',
    b.strokeTokenId ?? '',
    b.textTokenId ?? '',
    b.radiusTokenId ?? '',
    b.spacingTokenId ?? ''
  ].join('|');
}

/** 从绑定解析当前模式的可绘画值；缺绑定或失效字段不出现。 */
export function resolveTokenPaint(
  bindings: TokenBinding | undefined,
  collections: readonly TokenCollection[],
  modeId: string
): ResolvedTokenPaint | null {
  if (!bindings || collections.length === 0) return null;
  const out: ResolvedTokenPaint = {};
  let any = false;
  if (bindings.fillTokenId) {
    const v = resolveToken(collections, bindings.fillTokenId, modeId);
    if (typeof v === 'string') {
      out.fill = v;
      any = true;
    }
  }
  if (bindings.strokeTokenId) {
    const v = resolveToken(collections, bindings.strokeTokenId, modeId);
    if (typeof v === 'string') {
      out.stroke = v;
      any = true;
    }
  }
  if (bindings.textTokenId) {
    const v = resolveToken(collections, bindings.textTokenId, modeId);
    if (typeof v === 'string') {
      out.text = v;
      any = true;
    }
  }
  if (bindings.radiusTokenId) {
    const v = resolveToken(collections, bindings.radiusTokenId, modeId);
    if (typeof v === 'number' && Number.isFinite(v)) {
      out.radius = Math.max(0, v);
      any = true;
    }
  }
  if (bindings.spacingTokenId) {
    const v = resolveToken(collections, bindings.spacingTokenId, modeId);
    if (typeof v === 'number' && Number.isFinite(v)) {
      out.spacing = Math.max(0, v);
      any = true;
    }
  }
  return any ? out : null;
}

/** 把解析结果写到 CSS 字典（Dom 热路径复用）。20260923-chenweihua */
export function applyTokenPaintToCss(
  style: Record<string, string>,
  paint: ResolvedTokenPaint | null
): Record<string, string> {
  if (!paint) return style;
  if (paint.fill) style.background = paint.fill;
  if (paint.stroke) style.borderColor = paint.stroke;
  if (paint.text) style.color = paint.text;
  if (paint.radius !== undefined) style.borderRadius = `${paint.radius}px`;
  if (paint.spacing !== undefined) style.padding = `${paint.spacing}px`;
  return style;
}

/**
 * 为 Canvas2D 生成浅拷贝节点（仅覆盖 style.fill/stroke/color 与 radius）。
 * 无绑定时返回原引用；有绑定走 L2 缓存避免每帧分配。
 */
export function nodeWithResolvedTokens(
  node: ComponentSchema,
  collections: readonly TokenCollection[],
  modeId: string
): ComponentSchema {
  const bindings = node.tokenBindings;
  if (!bindings) return node;
  const paint = resolveTokenPaint(bindings, collections, modeId);
  if (!paint) return node;

  const strokeW = node.style?.stroke?.width ?? 1;
  const fillOp =
    node.style?.fill && node.style.fill.type === 'solid' ? (node.style.fill.opacity ?? 1) : 1;
  const key = `${node.id}|${modeId}|${bindingFingerprint(bindings)}|${paint.fill ?? ''}|${paint.stroke ?? ''}|${paint.text ?? ''}|${paint.radius ?? ''}|${strokeW}|${fillOp}|${node.radius ?? ''}`;
  const hit = paintNodeCache.get(key);
  if (hit) return hit;

  let style = node.style;
  let styleChanged = false;
  if (paint.fill) {
    style = {
      ...style,
      fill: { type: 'solid', color: paint.fill, opacity: fillOp }
    };
    styleChanged = true;
  }
  if (paint.stroke) {
    style = {
      ...style,
      stroke: { color: paint.stroke, width: strokeW }
    };
    styleChanged = true;
  }
  if (paint.text) {
    style = { ...style, color: paint.text };
    styleChanged = true;
  }
  const radius = paint.radius !== undefined ? paint.radius : node.radius;
  if (!styleChanged && radius === node.radius) {
    paintNodeCache.set(key, node);
    return node;
  }
  const next: ComponentSchema = {
    ...node,
    style: styleChanged ? style : node.style,
    radius
  };
  paintNodeCache.set(key, next);
  return next;
}
