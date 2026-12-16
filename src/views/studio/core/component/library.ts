/**
 * 组件库 JSON 读写（M10 一期落项目 libraryJson）。
 * 20260919-chenweihua
 */

import type { ComponentDef, ComponentLibrary, ComponentSetDef, PageAccessFlags } from '../../types/component';
import type { VariableDef } from '../../types/event';
import type { TokenCollection } from '../../types/token';
import type { DataSource } from '../../types/datasource';
import type { TextStyleDef } from '../../types/textStyle';
import type { CanvasBackground } from '../../types/paint';
import { emptyComponentLibrary } from '../../types/component';
import { isTextStyleDef } from '../text/styles';

/**
 * 画板背景合法性：必须是带 type 的对象。脏数据当 undefined（回落主题默认）。
 * 这里只做形状校验，具体 type 的字段由渲染侧按需兜底。20261006-chenweihua
 */
function normalizeBackground(raw: unknown): CanvasBackground | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const type = (raw as { type?: unknown }).type;
  if (typeof type !== 'string' || !type) return undefined;
  return raw as CanvasBackground;
}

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

function isDataSource(value: unknown): value is DataSource {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<DataSource>;
  return typeof row.id === 'string' && typeof row.name === 'string' && (row.type === 'static' || row.type === 'http');
}

/** 非空 CSS 色串；空 / 非串 → undefined。20260923-chenweihua */
export function normalizeWorkspaceColor(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const next = raw.trim();
  return next || undefined;
}

/**
 * canvasId → 颜色；脏键跳过。空表 → undefined。20260923-chenweihua
 */
export function parseCanvasWorkspaceBackground(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, string> = {};
  for (const [id, color] of Object.entries(raw as Record<string, unknown>)) {
    const next = normalizeWorkspaceColor(color);
    if (id && next) out[id] = next;
  }
  return Object.keys(out).length ? out : undefined;
}

/** 口令摘要只认 64 位十六进制（SHA-256）；脏值当没设过，避免把任意串当口令存。 */
function normalizeAccessHash(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const next = raw.trim().toLowerCase();
  return /^[0-9a-f]{64}$/.test(next) ? next : undefined;
}

/**
 * 单页标记归一：只认 hidden / locked / accessHash 三键，全空返回 undefined（不落库）。
 * 20261216-chenweihua
 */
export function normalizePageFlag(raw: unknown): PageAccessFlags | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const row = raw as Partial<PageAccessFlags>;
  const next: PageAccessFlags = {};
  if (row.hidden === true) next.hidden = true;
  if (row.locked === true) next.locked = true;
  const hash = normalizeAccessHash(row.accessHash);
  if (hash) next.accessHash = hash;
  return Object.keys(next).length ? next : undefined;
}

/**
 * pageId → 页级访问标记；脏键/脏值跳过，空表 → undefined。20261216-chenweihua
 */
export function parsePageFlags(raw: unknown): Record<string, PageAccessFlags> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Record<string, PageAccessFlags> = {};
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    const flag = normalizePageFlag(value);
    if (id && flag) out[id] = flag;
  }
  return Object.keys(out).length ? out : undefined;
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
      dataSources?: unknown;
      textStyles?: unknown;
      workspaceBackground?: unknown;
      canvasWorkspaceBackground?: unknown;
      background?: unknown;
      pageFlags?: unknown;
    };
    const defs = Array.isArray(parsed.defs) ? parsed.defs.filter(isDef) : [];
    const sets = Array.isArray(parsed.sets) ? (parsed.sets as ComponentSetDef[]) : [];
    const tokens = Array.isArray(parsed.tokens) ? (parsed.tokens as TokenCollection[]) : [];
    const variables = Array.isArray(parsed.variables) ? parsed.variables.filter(isVariable) : [];
    const dataSources = Array.isArray(parsed.dataSources) ? parsed.dataSources.filter(isDataSource) : [];
    const textStyles = Array.isArray(parsed.textStyles) ? (parsed.textStyles as unknown[]).filter(isTextStyleDef) : [];
    const workspaceBackground = normalizeWorkspaceColor(parsed.workspaceBackground);
    const canvasWorkspaceBackground = parseCanvasWorkspaceBackground(parsed.canvasWorkspaceBackground);
    const background = normalizeBackground(parsed.background);
    const pageFlags = parsePageFlags(parsed.pageFlags);
    return {
      defs,
      sets,
      tokens,
      variables,
      ...(dataSources.length ? { dataSources } : {}),
      ...(textStyles.length ? { textStyles: textStyles as TextStyleDef[] } : {}),
      ...(workspaceBackground ? { workspaceBackground } : {}),
      ...(canvasWorkspaceBackground ? { canvasWorkspaceBackground } : {}),
      ...(background && background.type !== 'none' ? { background } : {}),
      ...(pageFlags ? { pageFlags } : {})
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
  // 有才写：旧项目首次保存不补空 variables / dataSources / textStyles / workspaceBackground / canvas map
  if (library.variables?.length) payload.variables = library.variables;
  if (library.dataSources?.length) payload.dataSources = library.dataSources;
  if (library.textStyles?.length) payload.textStyles = library.textStyles;
  if (library.workspaceBackground) payload.workspaceBackground = library.workspaceBackground;
  if (library.canvasWorkspaceBackground && Object.keys(library.canvasWorkspaceBackground).length) {
    payload.canvasWorkspaceBackground = library.canvasWorkspaceBackground;
  }
  // 项目级画板背景：none 不写（避免旧项目首次保存被补一个空背景）。20261006-chenweihua
  if (library.background && library.background.type !== 'none') payload.background = library.background;
  // 页级标记：逐键再归一一次（store 里的值来自页对象，可能被外部写脏），全空不落库。20261216-chenweihua
  const pageFlags = parsePageFlags(library.pageFlags);
  if (pageFlags) payload.pageFlags = pageFlags;
  return JSON.stringify(payload);
}
