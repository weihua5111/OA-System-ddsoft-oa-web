/**
 * 文本排版缓存 wrapCached（文档 07 §2.2.1 / M8）：量测宽高与基线，热路径禁重复 measureText。
 *
 * 依赖：无（可选浏览器 Canvas）
 * 被依赖：core/layout/reflow、solver
 * 约束：结果按 key 缓存；缓存有上限（LRU）；无 Canvas 时用确定性估算。
 * 20260919-chenweihua
 */

import { DEFAULT_TEXT_FONT, cssFontFamily } from './fontStack';

export interface TextWrapStyle {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  fontStyle?: 'normal' | 'italic';
  /** 行高倍数，缺省 1.2 */
  lineHeight?: number;
  letterSpacing?: number;
}

export interface WrapCachedInput {
  text: string;
  style: TextWrapStyle;
  /**
   * 最大行宽（世界 px）。
   * - 未传 / Infinity：单行不折行（hug 宽用）
   * - 有限值：按此宽度折行（固定宽 + hug 高）
   */
  maxWidth?: number;
}

export interface WrapCachedResult {
  width: number;
  height: number;
  /** 相对盒顶的基线（第一行），用于 cross=baseline */
  baseline: number;
  lineCount: number;
  lines: string[];
}

interface FontMetrics {
  ascent: number;
  descent: number;
  spaceWidth: number;
}

const DEFAULT_SIZE = 16;
const DEFAULT_LINE = 1.2;
/** 企业级：长会话防内存涨死；超出按插入序淘汰最旧 */
const WRAP_CACHE_MAX = 512;
const METRICS_CACHE_MAX = 64;

const metricsCache = new Map<string, FontMetrics>();
const wrapCache = new Map<string, WrapCachedResult>();

let measureCtx: CanvasRenderingContext2D | null | undefined;

function getMeasureCtx(): CanvasRenderingContext2D | null {
  if (measureCtx !== undefined) return measureCtx;
  try {
    // 单测环境（Vitest）没有 2D 上下文，直接走 null 分支。
    // 用 Vite 注入的 import.meta.env 判模式，而不是裸取全局 process —— 后者会把
    // node 内置符号带进浏览器包，n/prefer-global/process 也不允许这种写法。
    if (import.meta.env.MODE === 'test') {
      measureCtx = null;
      return null;
    }
    if (typeof document === 'undefined') {
      measureCtx = null;
      return null;
    }
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    measureCtx = ctx && typeof ctx.measureText === 'function' ? ctx : null;
    return measureCtx;
  } catch {
    measureCtx = null;
    return null;
  }
}

function fontCss(style: TextWrapStyle): { css: string; size: number; family: string } {
  const size = style.fontSize && style.fontSize > 0 ? style.fontSize : DEFAULT_SIZE;
  const weight = style.fontWeight ?? 400;
  const italic = style.fontStyle === 'italic' ? 'italic ' : '';
  const family = style.fontFamily?.trim() || DEFAULT_TEXT_FONT;
  // 量测与渲染同一回退链，缺字时 hug 宽度与画面一致。20260922-chenweihua
  return { css: `${italic}${weight} ${size}px ${cssFontFamily(family)}`, size, family };
}

function cacheKey(input: WrapCachedInput): string {
  const s = input.style;
  const mw = input.maxWidth === undefined ? '' : String(input.maxWidth);
  return [
    input.text,
    s.fontFamily ?? '',
    s.fontSize ?? '',
    s.fontWeight ?? '',
    s.fontStyle ?? '',
    s.lineHeight ?? '',
    s.letterSpacing ?? '',
    mw
  ].join('\u0001');
}

/** Map 插入序 LRU：命中则 delete+set 挪到末尾；超限删最旧 */
function lruGet<V>(map: Map<string, V>, key: string): V | undefined {
  const hit = map.get(key);
  if (hit === undefined) return undefined;
  map.delete(key);
  map.set(key, hit);
  return hit;
}

function lruSet<V>(map: Map<string, V>, key: string, value: V, max: number): void {
  if (map.has(key)) map.delete(key);
  map.set(key, value);
  while (map.size > max) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}

function estimateCharWidth(ch: string, fontSize: number): number {
  const code = ch.codePointAt(0) ?? 0;
  if (code <= 0x7f) return fontSize * 0.55;
  return fontSize;
}

/** 字素个数（与估算路径一致，避免 emoji 与 length 不一致） */
function graphemeCount(text: string): number {
  return [...text].length;
}

function measureStringWidth(text: string, font: string, fontSize: number, letterSpacing: number): number {
  if (!text) return 0;
  const chars = graphemeCount(text);
  const ctx = getMeasureCtx();
  if (ctx) {
    ctx.font = font;
    const w = ctx.measureText(text).width;
    if (Number.isFinite(w) && w > 0) {
      return w + letterSpacing * Math.max(0, chars - 1);
    }
  }
  let sum = 0;
  for (const ch of text) sum += estimateCharWidth(ch, fontSize);
  sum += letterSpacing * Math.max(0, chars - 1);
  return sum;
}

function getMetrics(font: string, fontSize: number): FontMetrics {
  const hit = lruGet(metricsCache, font);
  if (hit) return hit;

  const ctx = getMeasureCtx();
  let ascent = fontSize * 0.8;
  let descent = fontSize * 0.2;
  let spaceWidth = fontSize * 0.33;

  if (ctx) {
    ctx.font = font;
    const m = ctx.measureText('Mg');
    if (m.actualBoundingBoxAscent > 0) ascent = m.actualBoundingBoxAscent;
    if (m.actualBoundingBoxDescent > 0) descent = m.actualBoundingBoxDescent;
    const sw = ctx.measureText(' ').width;
    if (sw > 0) spaceWidth = sw;
  }

  const metrics: FontMetrics = { ascent, descent, spaceWidth };
  lruSet(metricsCache, font, metrics, METRICS_CACHE_MAX);
  return metrics;
}

/** 仅基线（不折行）：固定尺寸文本参与 baseline 时用，避免无谓 wrap */
export function textBaselineOnly(style: TextWrapStyle): number {
  const { css, size } = fontCss(style);
  const lineHeightMul = style.lineHeight && style.lineHeight > 0 ? style.lineHeight : DEFAULT_LINE;
  const lineBox = size * lineHeightMul;
  const metrics = getMetrics(css, size);
  const leading = Math.max(0, lineBox - metrics.ascent - metrics.descent);
  return leading / 2 + metrics.ascent;
}

function breakLines(text: string, font: string, fontSize: number, letterSpacing: number, maxWidth: number): string[] {
  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const paragraphs = normalized.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (para.length === 0) {
      lines.push('');
      continue;
    }
    if (!(maxWidth < Infinity)) {
      lines.push(para);
      continue;
    }

    const words = para.split(/(\s+)/);
    let current = '';
    for (const part of words) {
      if (!part) continue;
      const trial = current + part;
      const w = measureStringWidth(trial, font, fontSize, letterSpacing);
      if (w > maxWidth + 1e-6) {
        if (current) {
          lines.push(current.replace(/\s+$/, ''));
          current = part.replace(/^\s+/, '');
        } else {
          current = part;
        }
        while (measureStringWidth(current, font, fontSize, letterSpacing) > maxWidth + 1e-6 && current.length > 1) {
          let lo = 1;
          let hi = current.length;
          while (lo < hi) {
            const mid = Math.ceil((lo + hi) / 2);
            const slice = current.slice(0, mid);
            if (measureStringWidth(slice, font, fontSize, letterSpacing) <= maxWidth + 1e-6) lo = mid;
            else hi = mid - 1;
          }
          lines.push(current.slice(0, lo));
          current = current.slice(lo);
        }
      } else {
        current = trial;
      }
    }
    if (current) lines.push(current.replace(/\s+$/, ''));
  }

  return lines.length ? lines : [''];
}

/**
 * 文本固有尺寸 + 基线。同参命中缓存，避免布局回流反复 measureText（文档 12 R7）。
 */
export function wrapCached(input: WrapCachedInput): WrapCachedResult {
  const key = cacheKey(input);
  const cached = lruGet(wrapCache, key);
  if (cached) return cached;

  const { css, size } = fontCss(input.style);
  const letterSpacing = input.style.letterSpacing ?? 0;
  const lineHeightMul = input.style.lineHeight && input.style.lineHeight > 0 ? input.style.lineHeight : DEFAULT_LINE;
  const lineBox = size * lineHeightMul;
  const maxWidth =
    input.maxWidth !== undefined && Number.isFinite(input.maxWidth) ? Math.max(0, input.maxWidth) : Infinity;

  const lines = breakLines(input.text || '', css, size, letterSpacing, maxWidth);
  let maxW = 0;
  for (const line of lines) {
    const w = measureStringWidth(line, css, size, letterSpacing);
    if (w > maxW) maxW = w;
  }

  const metrics = getMetrics(css, size);
  const leading = Math.max(0, lineBox - metrics.ascent - metrics.descent);
  const baseline = leading / 2 + metrics.ascent;

  const result: WrapCachedResult = {
    width: Math.ceil(maxW),
    height: Math.ceil(Math.max(lineBox, lines.length * lineBox)),
    baseline,
    lineCount: lines.length,
    lines
  };
  lruSet(wrapCache, key, result, WRAP_CACHE_MAX);
  return result;
}

/** 测试 / 字体切换时清空缓存 */
export function clearWrapCache(): void {
  wrapCache.clear();
  metricsCache.clear();
}

/** 单测：当前 wrap 缓存条数 */
export function wrapCacheSizeForTest(): number {
  return wrapCache.size;
}
