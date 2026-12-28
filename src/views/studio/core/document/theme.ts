/**
 * STUDIO-AI-03-WP1：theme 域默认值与既有 Design Token / 文本样式引用解析。
 *
 * 与 AI-06 设计系统注入的分工（不新建平行 token 体系）：
 *   - token 真源仍是既有 `StudioDocument.tokenCollections`（落 libraryJson.tokens）
 *     与 `textStyles`（落 libraryJson.textStyles）；
 *   - 文档 theme 只保存「当前模式 + 引用了哪些 collection / 文本样式 + 语义别名映射」；
 *   - 校验（提供 library 上下文时）检查引用是否存在；解析函数返回既有集合成员。
 *
 * 20261227-chenweihua
 */

import type { TextStyleDef } from '../../types/textStyle';
import type { TokenCollection } from '../../types/token';
import type { UiDocumentColorScheme, UiDocumentLibraryContext, UiDocumentTheme } from './types';

export const DEFAULT_THEME_MODE = 'light';
const COLOR_SCHEMES: readonly UiDocumentColorScheme[] = ['light', 'dark', 'auto'];

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** v1 升级 / 新建文档的默认 theme（开箱即用：浅色模式、无额外引用） */
export function createDefaultTheme(): UiDocumentTheme {
  return { mode: DEFAULT_THEME_MODE, colorScheme: 'light', tokenCollectionIds: [], textStyleIds: [], tokens: {} };
}

function deriveColorScheme(mode: unknown): UiDocumentColorScheme {
  return mode === 'dark' ? 'dark' : 'light';
}

/**
 * 归一化 theme：只补缺失的可选字段，不吞掉非法值（非法类型保留给 Schema 校验拒绝）。
 * - raw 为 undefined → 默认 theme；
 * - raw 非对象（如 null/字符串）→ 原样返回，由 Schema 报 $.theme 类型错误；
 * - raw 缺少 colorScheme 时按 mode 推导（dark → dark，其余 light）。
 */
export function normalizeTheme(raw: unknown): UiDocumentTheme {
  if (raw === undefined) return createDefaultTheme();
  if (!isPlainRecord(raw)) return raw as unknown as UiDocumentTheme;
  const next: Record<string, unknown> = { ...raw };
  if (next.mode === undefined) next.mode = DEFAULT_THEME_MODE;
  if (next.colorScheme === undefined) next.colorScheme = deriveColorScheme(next.mode);
  if (next.tokenCollectionIds === undefined) next.tokenCollectionIds = [];
  else if (Array.isArray(next.tokenCollectionIds)) next.tokenCollectionIds = [...next.tokenCollectionIds];
  if (next.textStyleIds === undefined) next.textStyleIds = [];
  else if (Array.isArray(next.textStyleIds)) next.textStyleIds = [...next.textStyleIds];
  if (next.tokens === undefined) next.tokens = {};
  else if (isPlainRecord(next.tokens)) next.tokens = { ...next.tokens };
  return next as unknown as UiDocumentTheme;
}

/** 是否为合法 colorScheme 取值（供工具函数复用） */
export function isUiDocumentColorScheme(value: unknown): value is UiDocumentColorScheme {
  return typeof value === 'string' && (COLOR_SCHEMES as readonly string[]).includes(value);
}

/** theme 引用的既有 TokenCollection（按 id 匹配；未提供 library 或无匹配返回 []） */
export function resolveThemeTokenCollections(
  theme: UiDocumentTheme | null | undefined,
  library: UiDocumentLibraryContext | null | undefined
): TokenCollection[] {
  const ids = Array.isArray(theme?.tokenCollectionIds) ? theme.tokenCollectionIds : [];
  const collections = Array.isArray(library?.tokenCollections) ? library.tokenCollections : [];
  if (ids.length === 0 || collections.length === 0) return [];
  const wanted = new Set(ids.filter((id): id is string => typeof id === 'string'));
  return collections.filter(collection => wanted.has(collection.id));
}

/** theme 引用的既有 TextStyleDef（按 id 匹配；未提供 library 或无匹配返回 []） */
export function resolveThemeTextStyles(
  theme: UiDocumentTheme | null | undefined,
  library: UiDocumentLibraryContext | null | undefined
): TextStyleDef[] {
  const ids = Array.isArray(theme?.textStyleIds) ? theme.textStyleIds : [];
  const styles = Array.isArray(library?.textStyles) ? library.textStyles : [];
  if (ids.length === 0 || styles.length === 0) return [];
  const wanted = new Set(ids.filter((id): id is string => typeof id === 'string'));
  return styles.filter(style => wanted.has(style.id));
}

/** 取 theme.tokens 的语义别名对应的既有 token 名称/id（不存在返回 undefined） */
export function resolveThemeTokenAlias(theme: UiDocumentTheme | null | undefined, alias: string): string | undefined {
  const tokens = theme?.tokens;
  if (!tokens || typeof tokens !== 'object' || Array.isArray(tokens)) return undefined;
  const value = (tokens as Record<string, unknown>)[alias];
  return typeof value === 'string' ? value : undefined;
}
