/**
 * 文本溢出模式（文档 11 P1-T26-07 / §7.3 4.23）。
 *
 * wrap=换行 · ellipsis=结尾省略 · middle=中间省略 · cut=裁切 · visible=溢出可见
 * 旧数据 `clip`（面板曾标「不省略」）归一为 wrap。20260922-chenweihua
 */

export type TextOverflowMode = 'wrap' | 'ellipsis' | 'middle' | 'cut' | 'visible';

/** 存盘可能仍含历史 clip */
export type TextOverflowStored = TextOverflowMode | 'clip';

/** 面板选项（顺序：折行 → 省略 → 裁切 → 可见） */
export const TEXT_OVERFLOW_OPTIONS: { value: TextOverflowMode; label: string }[] = [
  { value: 'wrap', label: '换行' },
  { value: 'ellipsis', label: '结尾省略' },
  { value: 'middle', label: '中间省略' },
  { value: 'cut', label: '裁切' },
  { value: 'visible', label: '溢出可见' }
];

export function resolveTextOverflow(raw: string | undefined | null): TextOverflowMode {
  switch (raw) {
    case 'wrap':
    case 'ellipsis':
    case 'middle':
    case 'cut':
    case 'visible':
      return raw;
    case 'clip':
      return 'wrap';
    default:
      return 'ellipsis';
  }
}

/** 面板写盘值：永不写历史 clip */
export function textOverflowForStore(mode: TextOverflowMode): TextOverflowMode {
  return mode;
}

/**
 * 中间省略的起止切分（字符中点）。
 * 真实宽度级截断由 CSS 双 span + ellipsis 完成；此处只提供稳定的两半文案。
 * 20260922-chenweihua
 */
export function splitMiddleEllipsis(text: string): { start: string; end: string } {
  if (!text) return { start: '', end: '' };
  const mid = Math.ceil(text.length / 2);
  return { start: text.slice(0, mid), end: text.slice(mid) };
}
