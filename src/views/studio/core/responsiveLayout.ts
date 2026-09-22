/**
 * Studio 外壳视口分档（文档 06 §6.3 / 11 §7.16 18.16 / P1-T27-09）。
 *
 * &lt;1280 不支持；1280–1600 紧凑默认折栏；1600–1920 标准 240；&gt;1920 宽松 280。
 *
 * 20260923-chenweihua
 * 依赖：无
 * 被依赖：useResponsiveLayout、responsiveLayout.spec.ts
 */

export const STUDIO_MIN_VIEWPORT = 1280;
export const STUDIO_BREAKPOINT_STANDARD = 1600;
export const STUDIO_BREAKPOINT_SPACIOUS = 1920;

export const STUDIO_PANEL_WIDTH_STANDARD = 240;
export const STUDIO_PANEL_WIDTH_SPACIOUS = 280;

export const STUDIO_UNSUPPORTED_MESSAGE = '请使用宽度 ≥1280px 的窗口';

export type StudioLayoutTier = 'blocked' | 'compact' | 'standard' | 'spacious';

/** 由视口宽度解析布局档 */
export function resolveLayoutTier(viewportWidth: number): StudioLayoutTier {
  if (!Number.isFinite(viewportWidth) || viewportWidth < STUDIO_MIN_VIEWPORT) return 'blocked';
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
  return (
    width === factoryDefault ||
    width === STUDIO_PANEL_WIDTH_STANDARD ||
    width === STUDIO_PANEL_WIDTH_SPACIOUS
  );
}
