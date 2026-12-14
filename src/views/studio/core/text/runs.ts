/**
 * 文本区间样式（P3-T39-02）：偏移归一、选区叠样式、渲染分段。
 *
 * 依赖：types/textStyle
 * 被依赖：stores/document、DomNode、canvas2d、TextPanel
 * 约束：偏移相对 props.text（UTF-16）；空覆盖 run 丢弃；相邻同 style 合并。
 * 20260923-chenweihua
 */

import type { TextRun, TextSpanStyle } from '../../types/textStyle';

const SPAN_KEYS: (keyof TextSpanStyle)[] = [
  'fontFamily',
  'fontSize',
  'fontWeight',
  'fontStyle',
  'color',
  'textDecoration',
  'letterSpacing',
  'href'
];

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

function styleKey(style: TextSpanStyle): string {
  return SPAN_KEYS.map(k => `${k}:${style[k] ?? ''}`).join('|');
}

function isEmptyStyle(style: TextSpanStyle): boolean {
  return SPAN_KEYS.every(k => style[k] === undefined);
}

function cleanStyle(style: TextSpanStyle): TextSpanStyle {
  const out: TextSpanStyle = {};
  for (const key of SPAN_KEYS) {
    const value = style[key];
    if (value !== undefined) (out as Record<string, unknown>)[key] = value;
  }
  return out;
}

function sameStyle(a: TextSpanStyle, b: TextSpanStyle): boolean {
  return styleKey(a) === styleKey(b);
}

/**
 * 校验并合并 runs：裁到 [0, textLen)、去空、按 start 排序、相邻同 style 合并。
 */
export function normalizeTextRuns(runs: readonly TextRun[] | null | undefined, textLen: number): TextRun[] {
  if (!runs?.length || textLen <= 0) return [];
  const len = Math.max(0, Math.floor(textLen));
  const prepared: TextRun[] = [];
  for (const run of runs) {
    if (!run || typeof run !== 'object') continue;
    const start = clamp(Math.floor(Number(run.start) || 0), 0, len);
    const end = clamp(Math.floor(Number(run.end) || 0), 0, len);
    if (end <= start) continue;
    const style = cleanStyle(run.style ?? {});
    if (isEmptyStyle(style)) continue;
    prepared.push({ start, end, style });
  }
  if (prepared.length === 0) return [];
  prepared.sort((a, b) => a.start - b.start || a.end - b.end);

  // 后写覆盖前写：按插入序已在 sort 前丢失；这里按列表顺序对重叠拆段后合并同 style
  const cuts = new Set<number>([0, len]);
  for (const run of prepared) {
    cuts.add(run.start);
    cuts.add(run.end);
  }
  const points = [...cuts].sort((a, b) => a - b);
  const segments: TextRun[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i]!;
    const b = points[i + 1]!;
    if (b <= a) continue;
    let style: TextSpanStyle = {};
    for (const run of prepared) {
      if (run.start <= a && run.end >= b) style = { ...style, ...run.style };
    }
    if (isEmptyStyle(style)) continue;
    const last = segments[segments.length - 1];
    if (last && last.end === a && sameStyle(last.style, style)) {
      last.end = b;
    } else {
      segments.push({ start: a, end: b, style: cleanStyle(style) });
    }
  }
  return segments;
}

/** 从未知 props 读 runs（坏数据回 []） */
export function readTextRuns(raw: unknown, textLen: number): TextRun[] {
  if (!Array.isArray(raw)) return [];
  return normalizeTextRuns(raw as TextRun[], textLen);
}

/**
 * 在 [start,end) 上叠 patch（undefined 字段不改；显式 null 清字段用 stripKeys）。
 * 返回新 runs；textLen 用于裁切。
 */
export function applyTextRunPatch(
  runs: readonly TextRun[] | null | undefined,
  textLen: number,
  range: { start: number; end: number },
  patch: TextSpanStyle,
  opts?: { clearKeys?: readonly (keyof TextSpanStyle)[] }
): TextRun[] {
  const len = Math.max(0, Math.floor(textLen));
  const start = clamp(Math.floor(range.start), 0, len);
  const end = clamp(Math.floor(range.end), 0, len);
  if (end <= start) return normalizeTextRuns(runs, len);

  const base = normalizeTextRuns(runs, len);
  const clear = new Set(opts?.clearKeys ?? []);
  const patchClean = cleanStyle(patch);

  // 拆出选区外保留 + 选区内合并
  const next: TextRun[] = [];
  for (const run of base) {
    if (run.end <= start || run.start >= end) {
      next.push(run);
      continue;
    }
    if (run.start < start) next.push({ start: run.start, end: start, style: { ...run.style } });
    if (run.end > end) next.push({ start: end, end: run.end, style: { ...run.style } });
  }

  // 选区覆盖层：取选区中点命中的旧 style 再叠 patch
  const mid = (start + end) >> 1;
  let hit: TextSpanStyle = {};
  for (const run of base) {
    if (run.start <= mid && mid < run.end) {
      hit = { ...run.style };
      break;
    }
  }
  const merged: TextSpanStyle = { ...hit, ...patchClean };
  for (const key of clear) Reflect.deleteProperty(merged, key);
  if (!isEmptyStyle(merged)) next.push({ start, end, style: cleanStyle(merged) });

  return normalizeTextRuns(next, len);
}

/**
 * 文本被整体替换后重映射 runs。
 * - 前缀相同：保留落在公共前缀内的 run，裁掉越界
 * - 否则清空（避免错位样式）
 */
export function remapTextRunsOnTextChange(
  runs: readonly TextRun[] | null | undefined,
  oldText: string,
  newText: string
): TextRun[] {
  if (!runs?.length) return [];
  if (oldText === newText) return normalizeTextRuns(runs, newText.length);
  let common = 0;
  const max = Math.min(oldText.length, newText.length);
  while (common < max && oldText.charCodeAt(common) === newText.charCodeAt(common)) common += 1;
  if (common === 0) return [];
  return normalizeTextRuns(
    runs
      .map(run => ({
        start: run.start,
        end: Math.min(run.end, common),
        style: run.style
      }))
      .filter(run => run.end > run.start),
    newText.length
  );
}

/** 渲染用：把 [0,textLen) 切成有序片段（含无样式间隙） */
export interface TextSegment {
  start: number;
  end: number;
  text: string;
  style: TextSpanStyle;
}

export function textToSegments(text: string, runs: readonly TextRun[] | null | undefined): TextSegment[] {
  const len = text.length;
  if (len === 0) return [];
  const normalized = normalizeTextRuns(runs, len);
  if (normalized.length === 0) {
    return [{ start: 0, end: len, text, style: {} }];
  }
  const out: TextSegment[] = [];
  let cursor = 0;
  for (const run of normalized) {
    if (run.start > cursor) {
      out.push({ start: cursor, end: run.start, text: text.slice(cursor, run.start), style: {} });
    }
    out.push({ start: run.start, end: run.end, text: text.slice(run.start, run.end), style: run.style });
    cursor = run.end;
  }
  if (cursor < len) {
    out.push({ start: cursor, end: len, text: text.slice(cursor), style: {} });
  }
  return out;
}

/** 合并节点基样式 + 区间覆盖，供 CSS / canvas font */
export function resolveSpanVisual(
  base: {
    fontFamily?: string;
    fontSize?: number;
    fontWeight?: number;
    fontStyle?: 'normal' | 'italic';
    color?: string;
    textDecoration?: 'none' | 'underline' | 'line-through';
    letterSpacing?: number;
  },
  span: TextSpanStyle
): Required<
  Pick<
    TextSpanStyle,
    'fontFamily' | 'fontSize' | 'fontWeight' | 'fontStyle' | 'color' | 'textDecoration' | 'letterSpacing'
  >
> & { href?: string } {
  return {
    fontFamily: span.fontFamily ?? base.fontFamily ?? 'system-ui, sans-serif',
    fontSize: span.fontSize ?? base.fontSize ?? 14,
    fontWeight: span.fontWeight ?? base.fontWeight ?? 400,
    fontStyle: span.fontStyle ?? base.fontStyle ?? 'normal',
    color: span.color ?? base.color ?? '#1e1e1e',
    textDecoration: span.textDecoration ?? base.textDecoration ?? 'none',
    letterSpacing: span.letterSpacing ?? base.letterSpacing ?? 0,
    ...(span.href ? { href: span.href } : {})
  };
}

/** 判断 props.runs 是否值得保留 */
export function hasTextRuns(runs: unknown): boolean {
  return Array.isArray(runs) && runs.length > 0;
}

/** 选区覆盖的 span 字段交集；无覆盖返回 {}。供面板回显。 */
export function spanStyleInRange(
  runs: readonly TextRun[] | null | undefined,
  textLen: number,
  range: { start: number; end: number }
): TextSpanStyle {
  const normalized = normalizeTextRuns(runs, textLen);
  const start = clamp(Math.floor(range.start), 0, textLen);
  const end = clamp(Math.floor(range.end), 0, textLen);
  if (end <= start) {
    const mid = start < textLen ? start : Math.max(0, textLen - 1);
    for (const run of normalized) {
      if (run.start <= mid && mid < run.end) return { ...run.style };
    }
    return {};
  }
  let acc: TextSpanStyle | null = null;
  for (const run of normalized) {
    if (run.end <= start || run.start >= end) continue;
    if (!acc) {
      acc = { ...run.style };
      continue;
    }
    for (const key of SPAN_KEYS) {
      if (acc[key] !== run.style[key]) Reflect.deleteProperty(acc, key);
    }
  }
  return acc ?? {};
}
