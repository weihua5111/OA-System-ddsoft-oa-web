/**
 * STUDIO-AI-06-WP1：Studio 设计系统注入模块统一出口。
 *
 * 消费方只从本 barrel 引入：
 *   - 快照构建与确定性序列化：buildDesignSystemSnapshot / serializeDesignSystemSnapshot；
 *   - token 解析：resolveDesignToken / resolveDesignTokenValue；
 *   - token 引用率评测：evaluateTokenReferenceRate；
 *   - 双主题对比度检查：evaluateDesignSystemContrast / evaluateDesignSystemContrastAll；
 *   - UI Preset 可选项：listUiPresetsForPrompt。
 *
 * 20261227-chenweihua
 */

export {
  DESIGN_SYSTEM_DARK_MODE,
  DESIGN_SYSTEM_LIGHT_MODE,
  DESIGN_SYSTEM_MODES,
  DESIGN_SYSTEM_SCHEMA_VERSION
} from './types';
export type {
  DesignSystemCollectionToken,
  DesignSystemCounts,
  DesignSystemMode,
  DesignSystemSnapshot,
  DesignSystemSources,
  DesignSystemTextStyle,
  DesignSystemTheme,
  DesignSystemToken,
  DesignSystemTokenCollection,
  DesignSystemTokenMode,
  DesignSystemTypography,
  DesignSystemUiPreset,
  DesignSystemUiPresetGroup
} from './types';

export {
  DESIGN_SYSTEM_THEME_ALIASES,
  DesignSystemSerializationError,
  buildDesignSystemSnapshot,
  canonicalizeDesignSystemValue,
  serializeDesignSystemSnapshot
} from './snapshot';
export type { DesignSystemSourceInput } from './snapshot';

export { resolveDesignToken, resolveDesignTokenValue } from './resolve';
export type { ResolvedDesignToken } from './resolve';

export { listUiPresetsForPrompt } from './presets';
export type { UiPresetPromptSource } from './presets';

export { TOKEN_REFERENCE_RATE_TARGET, evaluateTokenReferenceRate } from './tokenUsage';
export type {
  TokenDeclarationProperty,
  TokenReferenceDeclaration,
  TokenReferenceDocResult,
  TokenReferenceDocument,
  TokenReferenceIssue,
  TokenReferenceRateResult
} from './tokenUsage';

export {
  DESIGN_SYSTEM_CONTRAST_PAIRS,
  contrastRatio,
  evaluateDesignSystemContrast,
  evaluateDesignSystemContrastAll,
  parseContrastHexColor,
  relativeLuminance
} from './contrast';
export type {
  ContrastStatus,
  DesignSystemContrastAllResult,
  DesignSystemContrastCheck,
  DesignSystemContrastIssue,
  DesignSystemContrastPair,
  DesignSystemContrastResult,
  DesignSystemContrastSkipped,
  DesignSystemThemeInput
} from './contrast';
