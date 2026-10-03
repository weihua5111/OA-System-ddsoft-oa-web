/**
 * 命名文本样式库纯函数（P3-T39-02）。
 *
 * 依赖：types/textStyle、core/id
 * 被依赖：library、document store、Assets 面板
 * 20260923-chenweihua
 */

import { nextId } from '../id';
import type { ComponentStyle } from '../../types/paint';
import type { TextStyleDef, TextStylePayload } from '../../types/textStyle';

const PAYLOAD_KEYS: (keyof TextStylePayload)[] = [
  'fontFamily',
  'fontSize',
  'fontWeight',
  'fontStyle',
  'color',
  'lineHeight',
  'letterSpacing',
  'textAlign',
  'vAlign',
  'textDecoration',
  'textCase',
  'paragraphSpacing'
];

/** 从节点 style 抽出可入库的文本字段 */
export function extractTextStylePayload(style: ComponentStyle | null | undefined): TextStylePayload {
  const out: TextStylePayload = {};
  if (!style) return out;
  for (const key of PAYLOAD_KEYS) {
    const value = style[key as keyof ComponentStyle];
    if (value !== undefined) (out as Record<string, unknown>)[key] = value;
  }
  return out;
}

/** payload → 可 merge 进 setNodeStyle 的 patch */
export function textStylePayloadToStylePatch(payload: TextStylePayload): Partial<ComponentStyle> {
  const out: Partial<ComponentStyle> = {};
  for (const key of PAYLOAD_KEYS) {
    const value = payload[key];
    if (value !== undefined) (out as Record<string, unknown>)[key] = value;
  }
  return out;
}

export function createTextStyleDef(
  name: string,
  style: TextStylePayload,
  opts?: { description?: string; now?: number }
): TextStyleDef {
  const now = opts?.now ?? Date.now();
  const trimmed = name.trim() || '文本样式';
  return {
    id: nextId('ts'),
    name: trimmed,
    style: { ...style },
    ...(opts?.description ? { description: opts.description } : {}),
    createdAt: now,
    updatedAt: now
  };
}

export function isTextStyleDef(value: unknown): value is TextStyleDef {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<TextStyleDef>;
  return (
    typeof row.id === 'string' && typeof row.name === 'string' && row.style != null && typeof row.style === 'object'
  );
}

export function findTextStyle(
  styles: readonly TextStyleDef[] | null | undefined,
  id: string | null | undefined
): TextStyleDef | null {
  if (!id || !styles?.length) return null;
  return styles.find(s => s.id === id) ?? null;
}

/** 渲染：命名样式为底，节点 style 覆盖（局部改过的字段优先生效） */
export function resolveNodeTextStyle(
  nodeStyle: ComponentStyle | null | undefined,
  textStyleId: string | null | undefined,
  library: readonly TextStyleDef[] | null | undefined
): ComponentStyle {
  const base = textStylePayloadToStylePatch(findTextStyle(library, textStyleId)?.style ?? {});
  return { ...base, ...(nodeStyle ?? {}) };
}

export function renameTextStyleDef(styles: TextStyleDef[], id: string, name: string): TextStyleDef[] | null {
  const idx = styles.findIndex(s => s.id === id);
  if (idx < 0) return null;
  const nextName = name.trim();
  if (!nextName || styles[idx]!.name === nextName) return null;
  const copy = styles.slice();
  copy[idx] = { ...copy[idx]!, name: nextName, updatedAt: Date.now() };
  return copy;
}

export function updateTextStyleDefPayload(
  styles: TextStyleDef[],
  id: string,
  style: TextStylePayload
): TextStyleDef[] | null {
  const idx = styles.findIndex(s => s.id === id);
  if (idx < 0) return null;
  const copy = styles.slice();
  copy[idx] = { ...copy[idx]!, style: { ...style }, updatedAt: Date.now() };
  return copy;
}

export function removeTextStyleDef(styles: TextStyleDef[], id: string): TextStyleDef[] | null {
  const next = styles.filter(s => s.id !== id);
  return next.length === styles.length ? null : next;
}

/** 删样式后清节点 props.textStyleId。20260923-chenweihua */
export function scrubDocumentTextStyleIds(
  pages: readonly { components: { props: Record<string, unknown> }[] }[],
  deadIds: ReadonlySet<string>
): void {
  if (deadIds.size === 0) return;
  for (const page of pages) {
    for (const node of page.components) {
      const id = node.props?.textStyleId;
      if (typeof id === 'string' && deadIds.has(id)) delete node.props.textStyleId;
    }
  }
}
