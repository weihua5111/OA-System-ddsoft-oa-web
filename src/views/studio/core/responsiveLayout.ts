/**
 * Studio 外壳视口分档（文档 06 §6.3 / 11 §7.16 18.16 / P1-T27-09）。
 *
 * &lt;1280 不支持；≥1280 左右内容区默认 280（右栏属性不换行，与左栏对齐）。
 * 20260930-chenweihua：窄窗限制已暂时停用（见 resolveLayoutTier），类型与常量保留备用。
 *
 * 20260923-chenweihua
 * 依赖：无
 * 被依赖：useResponsiveLayout、responsiveLayout.spec.ts
 */

export const STUDIO_MIN_VIEWPORT = 1280;
export const STUDIO_BREAKPOINT_STANDARD = 1600;
export const STUDIO_BREAKPOINT_SPACIOUS = 1920;

/** 各档统一内容区宽；旧 240 已废弃。20260923-chenweihua */
export const STUDIO_PANEL_WIDTH_STANDARD = 280;
export const STUDIO_PANEL_WIDTH_SPACIOUS = 280;

/** 历史档位宽：仍视为「托管宽」，可被新默认覆盖。20260923-chenweihua */
const LEGACY_TIER_WIDTHS = [240, 260] as const;

export const STUDIO_UNSUPPORTED_MESSAGE = '请使用宽度 ≥1280px 的窗口';

export type StudioLayoutTier = 'blocked' | 'compact' | 'standard' | 'spacious';

/** 由视口宽度解析布局档 */
export function resolveLayoutTier(viewportWidth: number): StudioLayoutTier {
  /*
   * 20260930-chenweihua：暂时取消「窗口宽度 ≥1280px 才可用」的限制，
   * 即 blocked 档不再产生（窄窗照常进编辑器，不再弹「请使用宽度 ≥1280px 的窗口」遮罩）。
   * 代码保留不删；需要恢复限制时放开下面这一行即可，其余逻辑无需改动。
   */
  // if (!Number.isFinite(viewportWidth) || viewportWidth < STUDIO_MIN_VIEWPORT) return 'blocked';
  if (viewportWidth < STUDIO_BREAKPOINT_STANDARD) return 'compact';
  if (viewportWidth <= STUDIO_BREAKPOINT_SPACIOUS) return 'standard';
  return 'spacious';
}

/** 该档建议内容区宽度；blocked 无建议 */
export function tierSuggestedWidth(tier: StudioLayoutTier): number | null {
  switch (tier) {
    case 'compact':
    case 'standard':
      return STUDIO_PANEL_WIDTH_STANDARD;
    case 'spacious':
      return STUDIO_PANEL_WIDTH_SPACIOUS;
    default:
      return null;
  }
}

/** 是否仍是「档位默认宽」——用户拖过自定义宽则不应被档位覆盖 */
export function isTierManagedWidth(width: number, factoryDefault: number): boolean {
  if (
    width === factoryDefault ||
    width === STUDIO_PANEL_WIDTH_STANDARD ||
    width === STUDIO_PANEL_WIDTH_SPACIOUS
  ) {
    return true;
  }
  return (LEGACY_TIER_WIDTHS as readonly number[]).includes(width);
}
