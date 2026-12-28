/**
 * 图表主题令牌与暗色识别（STUDIO-AI-02-B1-WP1）。
 *
 * - 调色板/文字/轴线/分割线/tooltip 色集中在此，作为 ECharts option 的「主题 token」来源；
 * - 暗色适配：优先读组件所在 `[data-theme]` 祖先（Studio 根 `.studio-app`），
 *   其次读 `html[data-theme]`/`.dark`，最后回落到 `prefers-color-scheme`；
 * - 若 Studio 设计令牌（--st-*）在 DOM 上可用，则覆盖文字/tooltip 底色，保持界面一致。
 */
import type { ChartThemeMode } from './types';

export interface ChartThemeTokens {
  dark: boolean;
  palette: string[];
  textColor: string;
  subTextColor: string;
  axisColor: string;
  splitLineColor: string;
  tooltipBg: string;
  tooltipBorder: string;
  tooltipText: string;
}

export const LIGHT_CHART_TOKENS: ChartThemeTokens = {
  dark: false,
  palette: ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16'],
  textColor: '#111827',
  subTextColor: '#6b7280',
  axisColor: '#d1d5db',
  splitLineColor: '#e5e7eb',
  tooltipBg: '#ffffff',
  tooltipBorder: '#e5e7eb',
  tooltipText: '#111827'
};

export const DARK_CHART_TOKENS: ChartThemeTokens = {
  dark: true,
  palette: ['#60a5fa', '#34d399', '#fbbf24', '#f87171', '#a78bfa', '#22d3ee', '#f472b6', '#a3e635'],
  textColor: '#f3f4f6',
  subTextColor: '#9ca3af',
  axisColor: '#4b5563',
  splitLineColor: '#374151',
  tooltipBg: '#1f2937',
  tooltipBorder: '#374151',
  tooltipText: '#f3f4f6'
};

export interface ChartCssTokenOverrides {
  textColor?: string;
  tooltipBg?: string;
  tooltipBorder?: string;
}

/** 合并调色板/文字/tooltip 令牌；cssVars 仅在值非空时生效 */
export function resolveChartThemeTokens(mode: 'light' | 'dark', cssVars?: ChartCssTokenOverrides): ChartThemeTokens {
  const base = mode === 'dark' ? DARK_CHART_TOKENS : LIGHT_CHART_TOKENS;
  return {
    ...base,
    palette: [...base.palette],
    textColor: cssVars?.textColor || base.textColor,
    tooltipBg: cssVars?.tooltipBg || base.tooltipBg,
    tooltipBorder: cssVars?.tooltipBorder || base.tooltipBorder,
    tooltipText: cssVars?.textColor || base.tooltipText
  };
}

/** 从元素读取 Studio 设计令牌（--st-*）；非浏览器/DOM 缺失时返回空对象 */
export function readChartCssTokens(el: HTMLElement | null | undefined): ChartCssTokenOverrides {
  if (!el || typeof getComputedStyle !== 'function') return {};
  const host = (el.closest('.studio-app') as HTMLElement | null) ?? el;
  try {
    const style = getComputedStyle(host);
    const text = style.getPropertyValue('--st-text').trim();
    const bg = style.getPropertyValue('--st-bg').trim();
    const border = style.getPropertyValue('--st-border').trim();
    const overrides: ChartCssTokenOverrides = {};
    if (text) overrides.textColor = text;
    if (bg) overrides.tooltipBg = bg;
    if (border) overrides.tooltipBorder = border;
    return overrides;
  } catch {
    return {};
  }
}

/**
 * 判定图表当前应使用的明暗模式。
 * override 为 'light'/'dark' 时优先；'auto'/缺省按 DOM 主题与系统偏好探测。
 */
export function detectChartThemeMode(
  el?: HTMLElement | null,
  override?: ChartThemeMode | string | null
): 'light' | 'dark' {
  if (override === 'light' || override === 'dark') return override;
  if (el && typeof el.closest === 'function') {
    const themed = el.closest('[data-theme]');
    const attr = themed?.getAttribute('data-theme');
    if (attr === 'dark') return 'dark';
    if (attr === 'light') return 'light';
  }
  if (typeof document !== 'undefined') {
    const htmlAttr = document.documentElement.getAttribute('data-theme');
    if (htmlAttr === 'dark') return 'dark';
    if (htmlAttr === 'light') return 'light';
    if (document.documentElement.classList.contains('dark')) return 'dark';
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try {
      if (window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
    } catch {
      /* matchMedia 在部分测试环境不可用 */
    }
  }
  return 'light';
}
