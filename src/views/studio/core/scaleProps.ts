/**
 * 按比例缩放内容属性（文档 11 §7.1 2.21 / Figma Scale）。
 *
 * 意图：几何框缩放时同步字号、圆角、描边、阴影等，避免「框大了字还小」。
 * 纯函数：只算 patch，不写 store。20260924-chenweihua
 */

import type { ComponentStyle, ShadowLayer, StrokeStyle } from '../types/paint';
import type { TextRun } from '../types/textStyle';

export interface ContentScaleInput {
  radius: number | [number, number, number, number];
  style: ComponentStyle;
  props?: Record<string, unknown>;
}

export interface ContentScalePlan {
  radius: number | [number, number, number, number];
  style: Partial<ComponentStyle>;
  /** 仅含被缩放的 props 键（如 runs） */
  props?: Record<string, unknown>;
}

function scaleRadius(
  radius: number | [number, number, number, number],
  factor: number
): number | [number, number, number, number] {
  if (typeof radius === 'number') return Math.max(0, radius * factor);
  return [
    Math.max(0, radius[0] * factor),
    Math.max(0, radius[1] * factor),
    Math.max(0, radius[2] * factor),
    Math.max(0, radius[3] * factor)
  ];
}

function scaleStroke(stroke: StrokeStyle, factor: number): StrokeStyle {
  const next: StrokeStyle = { ...stroke, width: Math.max(0, stroke.width * factor) };
  if (stroke.dash?.length) {
    next.dash = stroke.dash.map(d => Math.max(0, d * factor));
  }
  return next;
}

function scaleShadows(layers: ShadowLayer[], factor: number): ShadowLayer[] {
  return layers.map(layer => ({
    ...layer,
    x: layer.x * factor,
    y: layer.y * factor,
    blur: Math.max(0, layer.blur * factor),
    spread: layer.spread * factor
  }));
}

function scaleRuns(runs: unknown, factor: number): TextRun[] | undefined {
  if (!Array.isArray(runs) || runs.length === 0) return undefined;
  return runs.map(raw => {
    const run = raw as TextRun;
    const style = { ...(run.style ?? {}) };
    if (typeof style.fontSize === 'number') style.fontSize = Math.max(1, style.fontSize * factor);
    if (typeof style.letterSpacing === 'number') style.letterSpacing = style.letterSpacing * factor;
    return { ...run, style };
  });
}

/**
 * 由尺寸比算出内容 patch；factor≈1 或非法时返回 null。
 * 等比缩放请传 newWidth/oldWidth（Scale 工具强制等比）。
 */
export function planContentScale(node: ContentScaleInput, factor: number): ContentScalePlan | null {
  if (!Number.isFinite(factor) || factor <= 0) return null;
  if (Math.abs(factor - 1) < 1e-9) return null;

  const style: Partial<ComponentStyle> = {};
  const s = node.style;
  if (typeof s.fontSize === 'number') style.fontSize = Math.max(1, s.fontSize * factor);
  if (typeof s.letterSpacing === 'number') style.letterSpacing = s.letterSpacing * factor;
  if (typeof s.paragraphSpacing === 'number') {
    style.paragraphSpacing = Math.max(0, s.paragraphSpacing * factor);
  }
  if (typeof s.backdropBlur === 'number') style.backdropBlur = Math.max(0, s.backdropBlur * factor);
  if (s.stroke) style.stroke = scaleStroke(s.stroke, factor);
  if (s.shadow?.length) style.shadow = scaleShadows(s.shadow, factor);
  if (s.innerShadow?.length) style.innerShadow = scaleShadows(s.innerShadow, factor);

  const props: Record<string, unknown> = {};
  const scaledRuns = scaleRuns(node.props?.runs, factor);
  if (scaledRuns) props.runs = scaledRuns;

  return {
    radius: scaleRadius(node.radius, factor),
    style,
    ...(Object.keys(props).length > 0 ? { props } : {})
  };
}

/** 由起手/终态宽高取统一缩放比（优先宽；宽为 0 用高） */
export function scaleFactorFromBoxes(
  start: { width: number; height: number },
  end: { width: number; height: number }
): number {
  if (start.width > 0 && end.width > 0) return end.width / start.width;
  if (start.height > 0 && end.height > 0) return end.height / start.height;
  return 1;
}
