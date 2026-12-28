/**
 * STUDIO-AI-06-WP1：设计系统双主题（light/dark）WCAG 对比度检查。
 *
 * 检查对象 = 既有内置 token 中的关键前景/背景对（color/text/primary|secondary、color/accent、
 * color/danger 对 color/bg/default|surface）。阈值口径：
 *   - 正文主文字/次要文字（primary|secondary on bg/default；primary on bg/surface）：
 *     AA 4.5:1 未达 → blocking；达 AA 未达 AAA 7:1 → warning；
 *   - 次要文字在卡片表面（secondary on surface）与大号/图标语义（accent/danger on bg/default）：
 *     ≥3:1 为最低可用（低于 minRatio 记 warning，不阻塞）；达 3:1 未达 4.5:1 → warning。
 * 颜色解析支持 #rgb/#rrggbb（8 位 #rrggbbaa 忽略 alpha，按不透明色计算）；token 缺失或非法色值跳过并记录 skipped。
 *
 * 20261227-chenweihua
 */

import { DESIGN_SYSTEM_MODES, type DesignSystemSnapshot, type DesignSystemTheme } from './types';

export type ContrastStatus = 'pass' | 'warning' | 'blocking';

export interface DesignSystemContrastPair {
  id: string;
  foregroundToken: string;
  backgroundToken: string;
  role: string;
  minRatio: number;
  recommendedRatio: number;
  minSeverity: 'blocking' | 'warning';
}

export const DESIGN_SYSTEM_CONTRAST_PAIRS: readonly DesignSystemContrastPair[] = [
  {
    id: 'text-primary-on-bg-default',
    foregroundToken: 'color/text/primary',
    backgroundToken: 'color/bg/default',
    role: '主文字/页面背景',
    minRatio: 4.5,
    recommendedRatio: 7,
    minSeverity: 'blocking'
  },
  {
    id: 'text-primary-on-bg-surface',
    foregroundToken: 'color/text/primary',
    backgroundToken: 'color/bg/surface',
    role: '主文字/卡片表面',
    minRatio: 4.5,
    recommendedRatio: 7,
    minSeverity: 'blocking'
  },
  {
    id: 'text-secondary-on-bg-default',
    foregroundToken: 'color/text/secondary',
    backgroundToken: 'color/bg/default',
    role: '次要文字/页面背景',
    minRatio: 4.5,
    recommendedRatio: 7,
    minSeverity: 'blocking'
  },
  {
    id: 'text-secondary-on-bg-surface',
    foregroundToken: 'color/text/secondary',
    backgroundToken: 'color/bg/surface',
    role: '次要文字/卡片表面（辅助文本）',
    minRatio: 3,
    recommendedRatio: 4.5,
    minSeverity: 'warning'
  },
  {
    id: 'accent-on-bg-default',
    foregroundToken: 'color/accent',
    backgroundToken: 'color/bg/default',
    role: '强调色/页面背景（链接与 UI 组件 3:1）',
    minRatio: 3,
    recommendedRatio: 4.5,
    minSeverity: 'warning'
  },
  {
    id: 'danger-on-bg-default',
    foregroundToken: 'color/danger',
    backgroundToken: 'color/bg/default',
    role: '危险/错误提示色/页面背景（大号与图标 3:1）',
    minRatio: 3,
    recommendedRatio: 4.5,
    minSeverity: 'warning'
  }
];

export interface DesignSystemThemeInput {
  mode?: string;
  tokens?: Record<string, unknown>;
  aliases?: Record<string, string>;
}

export interface DesignSystemContrastCheck {
  id: string;
  foregroundToken: string;
  backgroundToken: string;
  role: string;
  foreground: string;
  background: string;
  ratio: number;
  minRatio: number;
  recommendedRatio: number;
  status: ContrastStatus;
  message: string;
}

export interface DesignSystemContrastIssue {
  mode: string;
  id: string;
  foregroundToken: string;
  backgroundToken: string;
  foreground: string;
  background: string;
  ratio: number;
  minRatio: number;
  recommendedRatio: number;
  severity: 'warning' | 'blocking';
  message: string;
}

export interface DesignSystemContrastSkipped {
  id: string;
  reason: string;
}

export interface DesignSystemContrastResult {
  mode: string;
  checks: DesignSystemContrastCheck[];
  skipped: DesignSystemContrastSkipped[];
  blocking: DesignSystemContrastIssue[];
  warnings: DesignSystemContrastIssue[];
  ok: boolean;
}

export interface DesignSystemContrastAllResult {
  themes: DesignSystemContrastResult[];
  blocking: DesignSystemContrastIssue[];
  warnings: DesignSystemContrastIssue[];
  blockingCount: number;
  warningCount: number;
  ok: boolean;
}

interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** 解析 #rgb / #rrggbb / #rrggbbaa（忽略 alpha）；非法返回 null */
export function parseContrastHexColor(value: unknown): Rgb | null {
  if (typeof value !== 'string') return null;
  const raw = value.trim();
  const match = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.exec(raw);
  if (!match) return null;
  let hex = match[1]!;
  if (hex.length === 3) {
    hex = hex
      .split('')
      .map(ch => `${ch}${ch}`)
      .join('');
  }
  hex = hex.slice(0, 6);
  return {
    r: Number.parseInt(hex.slice(0, 2), 16),
    g: Number.parseInt(hex.slice(2, 4), 16),
    b: Number.parseInt(hex.slice(4, 6), 16)
  };
}

function channelLuminance(channel: number): number {
  const value = channel / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

/** WCAG 2.x 相对亮度 */
export function relativeLuminance(color: Rgb): number {
  return 0.2126 * channelLuminance(color.r) + 0.7152 * channelLuminance(color.g) + 0.0722 * channelLuminance(color.b);
}

/** WCAG 对比度比值（1..21）；颜色非法返回 null */
export function contrastRatio(foreground: string, background: string): number | null {
  const fg = parseContrastHexColor(foreground);
  const bg = parseContrastHexColor(background);
  if (!fg || !bg) return null;
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function roundRatio(ratio: number): number {
  return Math.round(ratio * 100) / 100;
}

function resolveThemeTokenValue(
  theme: DesignSystemThemeInput,
  tokenRef: string
): { raw: unknown; resolvedRef: string } {
  const tokens = theme.tokens ?? {};
  if (Object.hasOwn(tokens, tokenRef)) {
    return { raw: tokens[tokenRef], resolvedRef: tokenRef };
  }
  const aliased = theme.aliases?.[tokenRef];
  if (aliased && Object.hasOwn(tokens, aliased)) {
    return { raw: tokens[aliased], resolvedRef: aliased };
  }
  return { raw: undefined, resolvedRef: tokenRef };
}

function describeStatus(pair: DesignSystemContrastPair, ratio: number, status: ContrastStatus): string {
  const rounded = roundRatio(ratio);
  if (status === 'blocking') {
    return `${pair.foregroundToken} 在 ${pair.backgroundToken} 上对比度 ${rounded}:1，低于 WCAG AA ${pair.minRatio}:1（${pair.role}，阻塞）`;
  }
  if (status === 'warning') {
    if (ratio < pair.minRatio) {
      return `${pair.foregroundToken} 在 ${pair.backgroundToken} 上对比度 ${rounded}:1，低于最小可用 ${pair.minRatio}:1（${pair.role}，警告）`;
    }
    return `${pair.foregroundToken} 在 ${pair.backgroundToken} 上对比度 ${rounded}:1，已达最低要求 ${pair.minRatio}:1 但低于推荐 ${pair.recommendedRatio}:1（${pair.role}，警告）`;
  }
  return `${pair.foregroundToken} 在 ${pair.backgroundToken} 上对比度 ${rounded}:1（${pair.role}，通过）`;
}

/** 评估单个主题（light 或 dark）的关键前景/背景 token 对比度。 */
export function evaluateDesignSystemContrast(theme: DesignSystemThemeInput): DesignSystemContrastResult {
  const mode = typeof theme.mode === 'string' && theme.mode ? theme.mode : 'light';
  const checks: DesignSystemContrastCheck[] = [];
  const skipped: DesignSystemContrastSkipped[] = [];
  const blocking: DesignSystemContrastIssue[] = [];
  const warnings: DesignSystemContrastIssue[] = [];

  for (const pair of DESIGN_SYSTEM_CONTRAST_PAIRS) {
    const fgToken = resolveThemeTokenValue(theme, pair.foregroundToken);
    const bgToken = resolveThemeTokenValue(theme, pair.backgroundToken);
    if (typeof fgToken.raw !== 'string' || typeof bgToken.raw !== 'string') {
      skipped.push({
        id: pair.id,
        reason: `缺少颜色 token：${pair.foregroundToken} 或 ${pair.backgroundToken}`
      });
      continue;
    }
    const ratio = contrastRatio(fgToken.raw, bgToken.raw);
    if (ratio === null) {
      skipped.push({
        id: pair.id,
        reason: `颜色格式无法解析：${String(fgToken.raw)} / ${String(bgToken.raw)}`
      });
      continue;
    }
    let status: ContrastStatus = 'pass';
    if (ratio < pair.minRatio) status = pair.minSeverity;
    else if (ratio < pair.recommendedRatio) status = 'warning';
    const rounded = roundRatio(ratio);
    const message = describeStatus(pair, ratio, status);
    checks.push({
      id: pair.id,
      foregroundToken: pair.foregroundToken,
      backgroundToken: pair.backgroundToken,
      role: pair.role,
      foreground: fgToken.raw,
      background: bgToken.raw,
      ratio: rounded,
      minRatio: pair.minRatio,
      recommendedRatio: pair.recommendedRatio,
      status,
      message
    });
    if (status === 'blocking' || status === 'warning') {
      const issue: DesignSystemContrastIssue = {
        mode,
        id: pair.id,
        foregroundToken: pair.foregroundToken,
        backgroundToken: pair.backgroundToken,
        foreground: fgToken.raw,
        background: bgToken.raw,
        ratio: rounded,
        minRatio: pair.minRatio,
        recommendedRatio: pair.recommendedRatio,
        severity: status,
        message
      };
      if (status === 'blocking') blocking.push(issue);
      else warnings.push(issue);
    }
  }

  return {
    mode,
    checks,
    skipped,
    blocking,
    warnings,
    ok: blocking.length === 0
  };
}

function themeFromSnapshot(snapshot: DesignSystemSnapshot, mode: string): DesignSystemTheme | undefined {
  const themes = snapshot.themes as Record<string, DesignSystemTheme | undefined>;
  return themes[mode];
}

/** 评估快照内全部主题（light/dark）：blocking=0 视为通过。 */
export function evaluateDesignSystemContrastAll(snapshot: DesignSystemSnapshot): DesignSystemContrastAllResult {
  const modes: string[] = [...DESIGN_SYSTEM_MODES].filter(mode => themeFromSnapshot(snapshot, mode) != null);
  for (const mode of Object.keys(snapshot.themes).sort()) {
    if (!modes.includes(mode)) modes.push(mode);
  }
  const themes = modes.map(mode => evaluateDesignSystemContrast(themeFromSnapshot(snapshot, mode)!));
  const blocking = themes.flatMap(result => result.blocking);
  const warnings = themes.flatMap(result => result.warnings);
  return {
    themes,
    blocking,
    warnings,
    blockingCount: blocking.length,
    warningCount: warnings.length,
    ok: blocking.length === 0
  };
}
