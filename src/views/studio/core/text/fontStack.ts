/**
 * 字体回退链与可用性探测（文档 11 P1-T26-10 / §7.3 4.19；文档 10 §6.11.2）。
 *
 * 存盘仍只存主字体名；渲染/量测写 CSS 时叠回退链，避免中文字体缺失静默串台。
 * 20260922-chenweihua
 */

/** 画布文本默认主字体（与 TextPanel 缺省一致） */
export const DEFAULT_TEXT_FONT = 'PingFang SC';

/**
 * 主字体之后的回退序：先中文系统面，再通用族。
 * 不含 Inter——拉丁项目字体不应抢在中文面之前。
 */
export const TEXT_FONT_FALLBACKS = [
  'PingFang SC',
  'Microsoft YaHei',
  'Hiragino Sans GB',
  'system-ui',
  'sans-serif'
] as const;

const GENERIC_FAMILIES = new Set([
  'system-ui',
  'sans-serif',
  'serif',
  'monospace',
  'cursive',
  'fantasy',
  'ui-sans-serif'
]);

/** 需加引号的族名（含空格或非标识符） */
function quoteFamily(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return `"${DEFAULT_TEXT_FONT}"`;
  if (GENERIC_FAMILIES.has(trimmed)) return trimmed;
  if (/^[a-zA-Z][\w-]*$/.test(trimmed)) return trimmed;
  return `"${trimmed.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/**
 * 主字体 → 完整 font-family CSS 值（主字体去重后接回退链）。
 */
export function cssFontFamily(primary: string | undefined | null): string {
  const head = (primary?.trim() || DEFAULT_TEXT_FONT).trim();
  const seen = new Set<string>();
  const parts: string[] = [];
  for (const name of [head, ...TEXT_FONT_FALLBACKS]) {
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    parts.push(quoteFamily(name));
  }
  return parts.join(', ');
}

export type FontAvailabilityCheck = (fontShorthand: string) => boolean;

function defaultFontCheck(fontShorthand: string): boolean {
  const fonts = globalThis.document?.fonts;
  if (!fonts || typeof fonts.check !== 'function') return true;
  try {
    return fonts.check(fontShorthand);
  } catch {
    return true;
  }
}

/**
 * 主字体是否在本机可用。
 * 通用族恒 true；无 FontFaceSet 时视为可用（SSR/测试不误报）。
 */
export function isFontFamilyAvailable(
  family: string | undefined | null,
  check: FontAvailabilityCheck = defaultFontCheck
): boolean {
  const name = family?.trim() || DEFAULT_TEXT_FONT;
  if (GENERIC_FAMILIES.has(name)) return true;
  const quoted = quoteFamily(name);
  return check(`16px ${quoted}`);
}

/** 缺字提示文案；可用则空串 */
export function missingFontFamilyHint(
  family: string | undefined | null,
  check: FontAvailabilityCheck = defaultFontCheck
): string {
  if (isFontFamilyAvailable(family, check)) return '';
  const name = family?.trim() || DEFAULT_TEXT_FONT;
  return `本机未安装「${name}」，画布已按回退链显示（仍保存你选的字体）。`;
}

/** 字重不可用提示（既有 weightHint 抽成可测纯函数） */
export function missingFontWeightHint(
  family: string | undefined | null,
  weight: number | undefined | null,
  check: FontAvailabilityCheck = defaultFontCheck
): string {
  const name = family?.trim() || DEFAULT_TEXT_FONT;
  const w = weight && weight > 0 ? weight : 400;
  if (GENERIC_FAMILIES.has(name)) return '';
  const quoted = quoteFamily(name);
  if (check(`${w} 16px ${quoted}`)) return '';
  return '当前字体可能没有这个字重，浏览器会就近回退。';
}
