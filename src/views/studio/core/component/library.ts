/**
 * 组件库 JSON 读写（M10 一期落项目 libraryJson）。
 * 20260919-chenweihua
 */

import type { ComponentDef, ComponentLibrary, ComponentSetDef } from '../../types/component';
import type { TokenCollection } from '../../types/token';
import { emptyComponentLibrary } from '../../types/component';

function isDef(value: unknown): value is ComponentDef {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<ComponentDef>;
  return typeof row.id === 'string' && typeof row.mainNodeId === 'string' && typeof row.name === 'string';
}

/** 坏 JSON / 缺字段回空库，不让整项目白屏 */
export function parseLibrary(raw: string | null | undefined): ComponentLibrary {
  if (!raw) return emptyComponentLibrary();
  try {
    const parsed = JSON.parse(raw) as { defs?: unknown; sets?: unknown; tokens?: unknown };
    const defs = Array.isArray(parsed.defs) ? parsed.defs.filter(isDef) : [];
    const sets = Array.isArray(parsed.sets) ? (parsed.sets as ComponentSetDef[]) : [];
    const tokens = Array.isArray(parsed.tokens) ? (parsed.tokens as TokenCollection[]) : [];
    return { defs, sets, tokens };
  } catch {
    return emptyComponentLibrary();
  }
}

export function serializeLibrary(library: ComponentLibrary): string {
  return JSON.stringify({ defs: library.defs, sets: library.sets, tokens: library.tokens ?? [] });
}
