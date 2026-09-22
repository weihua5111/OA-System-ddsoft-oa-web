/**
 * 组件库 JSON 读写（M10 一期落项目 libraryJson）。
 * 20260919-chenweihua
 */

import type { ComponentDef, ComponentLibrary, ComponentSetDef } from '../../types/component';
import type { VariableDef } from '../../types/event';
import type { TokenCollection } from '../../types/token';
import { emptyComponentLibrary } from '../../types/component';

function isDef(value: unknown): value is ComponentDef {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<ComponentDef>;
  return typeof row.id === 'string' && typeof row.mainNodeId === 'string' && typeof row.name === 'string';
}

function isVariable(value: unknown): value is VariableDef {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<VariableDef>;
  return (
    typeof row.id === 'string' &&
    typeof row.name === 'string' &&
    (row.type === 'text' || row.type === 'number' || row.type === 'boolean' || row.type === 'color') &&
    (row.scope === 'global' || row.scope === 'page' || row.scope === 'local')
  );
}

/** 坏 JSON / 缺字段回空库，不让整项目白屏 */
export function parseLibrary(raw: string | null | undefined): ComponentLibrary {
  if (!raw) return emptyComponentLibrary();
  try {
    const parsed = JSON.parse(raw) as {
      defs?: unknown;
      sets?: unknown;
      tokens?: unknown;
      variables?: unknown;
      workspaceBackground?: unknown;
    };
    const defs = Array.isArray(parsed.defs) ? parsed.defs.filter(isDef) : [];
    const sets = Array.isArray(parsed.sets) ? (parsed.sets as ComponentSetDef[]) : [];
    const tokens = Array.isArray(parsed.tokens) ? (parsed.tokens as TokenCollection[]) : [];
    const variables = Array.isArray(parsed.variables) ? parsed.variables.filter(isVariable) : [];
    const workspaceBackground =
      typeof parsed.workspaceBackground === 'string' && parsed.workspaceBackground.trim()
        ? parsed.workspaceBackground.trim()
        : undefined;
    return {
      defs,
      sets,
      tokens,
      variables,
      ...(workspaceBackground ? { workspaceBackground } : {})
    };
  } catch {
    return emptyComponentLibrary();
  }
}

export function serializeLibrary(library: ComponentLibrary): string {
  const payload: ComponentLibrary = {
    defs: library.defs,
    sets: library.sets,
    tokens: library.tokens ?? []
  };
  // 有才写：旧项目首次保存不补空 variables / workspaceBackground
  if (library.variables?.length) payload.variables = library.variables;
  if (library.workspaceBackground) payload.workspaceBackground = library.workspaceBackground;
  return JSON.stringify(payload);
}
