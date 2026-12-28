/**
 * STUDIO-AI-06-WP1：设计系统快照构建与确定性序列化。
 *
 * - 默认输入全部来自既有真源（builtinTokenCollection / 仓库默认空 textStyles / uiPresets /
 *   DEFAULT_TEXT_FONT），不复制第二套调色板；
 * - 数组排序规则：tokenCollections 按 id，tokens 按 type 优先级 → name → id，
 *   textStyles 按 id，uiPresets 按 UI_PRESET_GROUP_ORDER → 组内声明顺序；
 * - 序列化：递归对象键升序 → 2 空格缩进 → LF 结尾，不写时间戳；两次导出字节一致。
 *
 * 20261227-chenweihua
 */

import { UI_COMPONENT_PRESETS, UI_PRESET_GROUP_LABEL, UI_PRESET_GROUP_ORDER } from '../../templates/uiPresets';
import { builtinTokenCollection } from '../token/builtin';
import { clearTokenCache, resolveToken } from '../token/resolve';
import type { TextStyleDef } from '../../types/textStyle';
import type { TokenCollection, TokenType, TokenValue } from '../../types/token';
import { DEFAULT_TEXT_FONT } from '../text/fontStack';
import { type UiPresetPromptSource, listUiPresetsForPrompt } from './presets';
import {
  DESIGN_SYSTEM_DARK_MODE,
  DESIGN_SYSTEM_LIGHT_MODE,
  DESIGN_SYSTEM_SCHEMA_VERSION,
  type DesignSystemCollectionToken,
  type DesignSystemCounts,
  type DesignSystemMode,
  type DesignSystemSnapshot,
  type DesignSystemTextStyle,
  type DesignSystemTheme,
  type DesignSystemToken,
  type DesignSystemTokenCollection,
  type DesignSystemTypography,
  type DesignSystemUiPreset,
  type DesignSystemUiPresetGroup
} from './types';

const TOKEN_TYPE_ORDER: readonly TokenType[] = ['color', 'radius', 'spacing', 'number', 'string', 'boolean'];

/**
 * light/dark 语义别名映射：只把语义名指向既有 token 名，不新增 token、不改值。
 * 内置集合缺失的别名在构建时自动过滤，避免悬空引用。
 */
export const DESIGN_SYSTEM_THEME_ALIASES: Readonly<Record<string, string>> = {
  background: 'color/bg/default',
  surface: 'color/bg/surface',
  textPrimary: 'color/text/primary',
  textSecondary: 'color/text/secondary',
  accent: 'color/accent',
  danger: 'color/danger',
  radiusSm: 'radius/sm',
  radiusMd: 'radius/md',
  spacingBase: 'spacing/base'
};

const DEFAULT_FONT_SIZE = 14;
const DEFAULT_FONT_WEIGHT = 400;

const SOURCES = {
  tokenCollections: 'src/views/studio/core/token/builtin.ts#builtinTokenCollection',
  textStyles: 'src/views/studio/stores/document.ts#textStyles（项目级，仓库默认空数组）',
  uiPresets: 'src/views/studio/templates/uiPresets.ts#UI_COMPONENT_PRESETS',
  theme: 'src/views/studio/core/document/theme.ts#DEFAULT_THEME_MODE',
  typography: 'src/views/studio/core/text/fontStack.ts#DEFAULT_TEXT_FONT + TextStyleLibraryPanel.vue 预览默认字号/字重'
} as const;

export interface DesignSystemSourceInput {
  tokenCollections?: readonly TokenCollection[];
  textStyles?: readonly TextStyleDef[];
  uiPresets?: readonly UiPresetPromptSource[];
  uiPresetGroupOrder?: readonly string[];
  uiPresetGroupLabels?: Readonly<Record<string, string>>;
  typography?: Partial<Pick<DesignSystemTypography, 'defaultFontFamily' | 'defaultFontSize' | 'defaultFontWeight'>>;
}

function compareStrings(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function tokenTypeRank(type: TokenType): number {
  const index = TOKEN_TYPE_ORDER.indexOf(type);
  return index < 0 ? TOKEN_TYPE_ORDER.length : index;
}

function cloneTokenValue(value: TokenValue | undefined): TokenValue {
  if (value && value.kind === 'alias') {
    return { kind: 'alias', tokenId: value.tokenId };
  }
  const literal = value && value.kind === 'literal' ? value.value : '';
  return { kind: 'literal', value: literal };
}

function cloneTokenValues(values: Record<string, TokenValue> | undefined): Record<string, TokenValue> {
  const out: Record<string, TokenValue> = {};
  if (!values || typeof values !== 'object') return out;
  for (const key of Object.keys(values).sort(compareStrings)) {
    out[key] = cloneTokenValue(values[key]);
  }
  return out;
}

function normalizeTokenCollections(collections: readonly TokenCollection[]): {
  collections: DesignSystemTokenCollection[];
  raw: TokenCollection[];
} {
  const sortedCollections = collections
    .filter(item => item && typeof item.id === 'string' && item.id)
    .slice()
    .sort((a, b) => compareStrings(a.id, b.id));
  const snapshotCollections: DesignSystemTokenCollection[] = [];
  const rawCollections: TokenCollection[] = [];
  for (const collection of sortedCollections) {
    const modes = (Array.isArray(collection.modes) ? collection.modes : [])
      .filter(mode => mode && typeof mode.id === 'string' && mode.id)
      .map(mode => ({ id: mode.id, name: typeof mode.name === 'string' ? mode.name : mode.id }));
    const tokens = (Array.isArray(collection.tokens) ? collection.tokens : [])
      .filter(token => token && typeof token.id === 'string' && token.id && typeof token.name === 'string')
      .slice()
      .sort((a, b) => {
        const typeDiff = tokenTypeRank(a.type) - tokenTypeRank(b.type);
        if (typeDiff !== 0) return typeDiff;
        const nameDiff = compareStrings(a.name, b.name);
        if (nameDiff !== 0) return nameDiff;
        return compareStrings(a.id, b.id);
      });
    const snapshotTokens: DesignSystemCollectionToken[] = tokens.map(token => ({
      id: token.id,
      name: token.name,
      type: token.type,
      ...(token.description ? { description: token.description } : {}),
      values: cloneTokenValues(token.values)
    }));
    snapshotCollections.push({
      id: collection.id,
      name: typeof collection.name === 'string' ? collection.name : collection.id,
      readonly: collection.readonly === true,
      modes,
      tokens: snapshotTokens
    });
    rawCollections.push({
      id: collection.id,
      name: typeof collection.name === 'string' ? collection.name : collection.id,
      ...(collection.readonly === true ? { readonly: true } : {}),
      modes,
      tokens: tokens.map(token => ({
        id: token.id,
        name: token.name,
        type: token.type,
        ...(token.description ? { description: token.description } : {}),
        values: cloneTokenValues(token.values)
      }))
    });
  }
  return { collections: snapshotCollections, raw: rawCollections };
}

function normalizeTextStyles(styles: readonly TextStyleDef[]): DesignSystemTextStyle[] {
  return styles
    .filter(style => style && typeof style.id === 'string' && style.id)
    .slice()
    .sort((a, b) => compareStrings(a.id, b.id))
    .map(style => ({
      id: style.id,
      name: typeof style.name === 'string' ? style.name : style.id,
      style: style.style && typeof style.style === 'object' ? { ...style.style } : {},
      ...(style.description ? { description: style.description } : {})
    }));
}

function buildThemes(
  collections: DesignSystemTokenCollection[],
  tokens: DesignSystemToken[],
  textStyles: DesignSystemTextStyle[]
): Record<DesignSystemMode, DesignSystemTheme> {
  const tokenNames = new Set(tokens.map(token => token.name));
  const tokenIds = new Set(tokens.map(token => token.id));
  const aliases: Record<string, string> = {};
  for (const alias of Object.keys(DESIGN_SYSTEM_THEME_ALIASES).sort(compareStrings)) {
    const target = DESIGN_SYSTEM_THEME_ALIASES[alias]!;
    if (tokenIds.has(target)) {
      const token = tokens.find(item => item.id === target);
      if (token) aliases[alias] = token.name;
    } else if (tokenNames.has(target)) {
      aliases[alias] = target;
    }
  }
  const textStyleIds = textStyles.map(style => style.id);
  const buildTheme = (mode: DesignSystemMode): DesignSystemTheme => {
    const tokenCollectionIds = collections.filter(col => col.modes.some(item => item.id === mode)).map(col => col.id);
    const themeTokens: Record<string, string | number | boolean | null> = {};
    for (const token of tokens) {
      themeTokens[token.name] = token.resolved[mode];
    }
    return {
      mode,
      colorScheme: mode,
      tokenCollectionIds,
      textStyleIds: [...textStyleIds],
      aliases: { ...aliases },
      tokens: themeTokens
    };
  };
  return {
    [DESIGN_SYSTEM_LIGHT_MODE]: buildTheme(DESIGN_SYSTEM_LIGHT_MODE),
    [DESIGN_SYSTEM_DARK_MODE]: buildTheme(DESIGN_SYSTEM_DARK_MODE)
  };
}

function buildUiPresetGroups(
  presets: DesignSystemUiPreset[],
  groupOrder: readonly string[],
  groupLabels: Readonly<Record<string, string>>
): DesignSystemUiPresetGroup[] {
  const grouped = new Map<string, string[]>();
  const order: string[] = [];
  for (const group of groupOrder) {
    if (!grouped.has(group)) {
      grouped.set(group, []);
      order.push(group);
    }
  }
  for (const preset of presets) {
    let bucket = grouped.get(preset.group);
    if (!bucket) {
      bucket = [];
      grouped.set(preset.group, bucket);
      order.push(preset.group);
    }
    bucket.push(preset.id);
  }
  return order
    .filter(group => (grouped.get(group) ?? []).length > 0)
    .map(group => ({
      group,
      label: groupLabels[group] ?? group,
      presetIds: [...(grouped.get(group) ?? [])]
    }));
}

function buildCounts(
  collections: DesignSystemTokenCollection[],
  tokens: DesignSystemToken[],
  textStyles: DesignSystemTextStyle[],
  themes: Record<DesignSystemMode, DesignSystemTheme>,
  groups: DesignSystemUiPresetGroup[],
  presets: DesignSystemUiPreset[]
): DesignSystemCounts {
  const tokensByType: Record<string, number> = {};
  for (const type of TOKEN_TYPE_ORDER) {
    const count = tokens.filter(token => token.type === type).length;
    if (count > 0) tokensByType[type] = count;
  }
  return {
    tokenCollections: collections.length,
    tokens: tokens.length,
    tokensByType,
    textStyles: textStyles.length,
    themes: Object.keys(themes).length,
    uiPresetGroups: groups.length,
    uiPresets: presets.length
  };
}

/** 由既有真源（或测试注入的同结构输入）构建确定性设计系统快照。 */
export function buildDesignSystemSnapshot(input: DesignSystemSourceInput = {}): DesignSystemSnapshot {
  const rawCollectionsInput = input.tokenCollections ?? [builtinTokenCollection()];
  const rawTextStylesInput = input.textStyles ?? [];
  const presetSource: readonly UiPresetPromptSource[] = input.uiPresets ?? UI_COMPONENT_PRESETS;
  const groupOrder = input.uiPresetGroupOrder ?? UI_PRESET_GROUP_ORDER;
  const groupLabels = input.uiPresetGroupLabels ?? UI_PRESET_GROUP_LABEL;

  const { collections, raw } = normalizeTokenCollections(rawCollectionsInput);
  const textStyles = normalizeTextStyles(rawTextStylesInput);

  clearTokenCache();
  const tokens: DesignSystemToken[] = [];
  for (const collection of collections) {
    const rawCollection = raw.find(item => item.id === collection.id);
    const tokenById = new Map((rawCollection?.tokens ?? []).map(token => [token.id, token]));
    for (const token of collection.tokens) {
      const values = cloneTokenValues(tokenById.get(token.id)?.values);
      const modes = collection.modes.map(mode => mode.id);
      const resolved: Record<DesignSystemMode, string | number | boolean | null> = {
        light: resolveToken(raw, token.id, DESIGN_SYSTEM_LIGHT_MODE),
        dark: resolveToken(raw, token.id, DESIGN_SYSTEM_DARK_MODE)
      };
      tokens.push({
        id: token.id,
        name: token.name,
        type: token.type,
        collectionId: collection.id,
        modes,
        ...(token.description ? { description: token.description } : {}),
        values,
        resolved
      });
    }
  }
  tokens.sort((a, b) => {
    const typeDiff = tokenTypeRank(a.type) - tokenTypeRank(b.type);
    if (typeDiff !== 0) return typeDiff;
    const nameDiff = compareStrings(a.name, b.name);
    if (nameDiff !== 0) return nameDiff;
    return compareStrings(a.id, b.id);
  });

  const themes = buildThemes(collections, tokens, textStyles);

  const presets = listUiPresetsForPrompt(presetSource, groupOrder, groupLabels);
  const uiPresetGroups = buildUiPresetGroups(presets, groupOrder, groupLabels);
  const typography: DesignSystemTypography = {
    defaultFontFamily: input.typography?.defaultFontFamily ?? DEFAULT_TEXT_FONT,
    defaultFontSize: input.typography?.defaultFontSize ?? DEFAULT_FONT_SIZE,
    defaultFontWeight: input.typography?.defaultFontWeight ?? DEFAULT_FONT_WEIGHT,
    source: SOURCES.typography
  };
  const counts = buildCounts(collections, tokens, textStyles, themes, uiPresetGroups, presets);

  return {
    schemaVersion: DESIGN_SYSTEM_SCHEMA_VERSION,
    sources: { ...SOURCES },
    tokenCollections: collections,
    tokens,
    textStyles,
    themes,
    typography,
    uiPresetGroups,
    uiPresets: presets,
    counts
  };
}

/* ------------------------------------------------------------------ */
/* 确定性序列化（纯函数，不依赖 node:fs / node:crypto，可被单测直接验证） */
/* ------------------------------------------------------------------ */

export class DesignSystemSerializationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DesignSystemSerializationError';
  }
}

function assertSerializable(value: unknown, pathName: string, seen: WeakSet<object>): unknown {
  if (value === null) return null;
  const kind = typeof value;
  if (kind === 'string' || kind === 'boolean') return value;
  if (kind === 'number') {
    if (!Number.isFinite(value as number)) {
      throw new DesignSystemSerializationError(`${pathName}: 非有限数字不可序列化`);
    }
    return value;
  }
  if (kind === 'undefined') {
    throw new DesignSystemSerializationError(`${pathName}: undefined 不可序列化`);
  }
  if (kind !== 'object') {
    throw new DesignSystemSerializationError(`${pathName}: 非纯数据值（${kind}）不可序列化`);
  }
  const container = value as object;
  if (seen.has(container)) {
    throw new DesignSystemSerializationError(`${pathName}: 存在循环引用，不可序列化`);
  }
  seen.add(container);
  try {
    if (Array.isArray(container)) {
      return container.map((item, index) => assertSerializable(item, `${pathName}[${index}]`, seen));
    }
    if (!isPlainObject(container)) {
      throw new DesignSystemSerializationError(`${pathName}: 非纯数据对象（疑似类实例/函数引用）不可序列化`);
    }
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(container)) {
      const item = container[key];
      if (item === undefined) continue;
      out[key] = assertSerializable(item, `${pathName}.${key}`, seen);
    }
    return out;
  } finally {
    seen.delete(container);
  }
}

/** 递归按键名升序重排对象（数组顺序保持不变，由构建阶段的明确排序规则决定） */
export function canonicalizeDesignSystemValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalizeDesignSystemValue);
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort(compareStrings)) {
      out[key] = canonicalizeDesignSystemValue(value[key]);
    }
    return out;
  }
  return value;
}

/** 确定性序列化：可序列化校验 → 对象键排序 → 2 空格缩进 → LF 结尾 */
export function serializeDesignSystemSnapshot(snapshot: DesignSystemSnapshot | unknown): string {
  const sanitized = assertSerializable(snapshot, 'designSystem', new WeakSet<object>());
  return `${JSON.stringify(canonicalizeDesignSystemValue(sanitized), null, 2)}\n`;
}
