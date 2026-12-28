/**
 * STUDIO-AI-06-WP1：设计系统快照模型（studio.design-system/v1）。
 *
 * 真源沿用既有 tokenCollections / textStyles，不另建平行 token 体系：
 *   - token 默认集合：core/token/builtin.ts#builtinTokenCollection（stores/document.ts load 时补齐）；
 *   - 文本样式：stores/document.ts#textStyles（项目级，仓库默认空数组）；
 *   - UI Preset：templates/uiPresets.ts#UI_COMPONENT_PRESETS（只导出 group/id/label/desc）；
 *   - 主题默认模式：core/document/theme.ts#DEFAULT_THEME_MODE；
 *   - 默认字体：core/text/fontStack.ts#DEFAULT_TEXT_FONT；字号/字重默认值沿用 TextStyleLibraryPanel 预览默认（14/400）。
 *
 * 快照必须纯可序列化、确定性排序、不写生成时间戳。
 * 20261227-chenweihua
 */

import type { TokenType, TokenValue } from '../../types/token';

export const DESIGN_SYSTEM_SCHEMA_VERSION = 'studio.design-system/v1' as const;
export const DESIGN_SYSTEM_LIGHT_MODE = 'light' as const;
export const DESIGN_SYSTEM_DARK_MODE = 'dark' as const;
export const DESIGN_SYSTEM_MODES = [DESIGN_SYSTEM_LIGHT_MODE, DESIGN_SYSTEM_DARK_MODE] as const;

export type DesignSystemMode = (typeof DESIGN_SYSTEM_MODES)[number];

export interface DesignSystemTokenMode {
  id: string;
  name: string;
}

export interface DesignSystemCollectionToken {
  id: string;
  name: string;
  type: TokenType;
  description?: string;
  values: Record<string, TokenValue>;
}

export interface DesignSystemTokenCollection {
  id: string;
  name: string;
  readonly: boolean;
  modes: DesignSystemTokenMode[];
  tokens: DesignSystemCollectionToken[];
}

/** 扁平 token 视图：保留既有可能的 type/name/value/description/modes 结构，并附 light/dark 解析值 */
export interface DesignSystemToken {
  id: string;
  name: string;
  type: TokenType;
  collectionId: string;
  modes: string[];
  description?: string;
  values: Record<string, TokenValue>;
  resolved: Record<DesignSystemMode, string | number | boolean | null>;
}

export interface DesignSystemTextStyle {
  id: string;
  name: string;
  style: Record<string, unknown>;
  description?: string;
}

export interface DesignSystemTheme {
  mode: string;
  colorScheme: DesignSystemMode;
  tokenCollectionIds: string[];
  textStyleIds: string[];
  /** 语义别名 → 既有 token 名（只存映射，不存值本体） */
  aliases: Record<string, string>;
  /** 当前模式下全部 token 名 → 解析值 */
  tokens: Record<string, string | number | boolean | null>;
}

export interface DesignSystemUiPreset {
  id: string;
  group: string;
  groupLabel: string;
  label: string;
  desc: string;
}

export interface DesignSystemUiPresetGroup {
  group: string;
  label: string;
  presetIds: string[];
}

export interface DesignSystemTypography {
  defaultFontFamily: string;
  defaultFontSize: number;
  defaultFontWeight: number;
  source: string;
}

export interface DesignSystemSources {
  tokenCollections: string;
  textStyles: string;
  uiPresets: string;
  theme: string;
  typography: string;
}

export interface DesignSystemCounts {
  tokenCollections: number;
  tokens: number;
  tokensByType: Record<string, number>;
  textStyles: number;
  themes: number;
  uiPresetGroups: number;
  uiPresets: number;
}

export interface DesignSystemSnapshot {
  schemaVersion: typeof DESIGN_SYSTEM_SCHEMA_VERSION;
  sources: DesignSystemSources;
  tokenCollections: DesignSystemTokenCollection[];
  tokens: DesignSystemToken[];
  textStyles: DesignSystemTextStyle[];
  themes: Record<DesignSystemMode, DesignSystemTheme>;
  typography: DesignSystemTypography;
  uiPresetGroups: DesignSystemUiPresetGroup[];
  uiPresets: DesignSystemUiPreset[];
  counts: DesignSystemCounts;
}
