/**
 * 文本尺寸自适应模式（文档 11 P1-T26-08 / §7.3 4.37；UI 口径对齐文档 10 K16 / Figma）。
 *
 * 三态（专业工具标配）：
 *   auto-width  → sizeH=hug + sizeV=hug（单行随内容变宽变高）
 *   auto-height → sizeH=fixed + sizeV=hug（定宽折行，高度随内容）
 *   fixed       → sizeH=fixed + sizeV=fixed
 *
 * 文档 11 另列「固定比例」需 aspectLock + 缩放路径，本刀不做半截实现。
 * 20260922-chenweihua
 */

import type { SizeMode } from '../../types/layout';

export type TextSizingMode = 'auto-width' | 'auto-height' | 'fixed';

export const TEXT_SIZING_OPTIONS: { value: TextSizingMode; label: string }[] = [
  { value: 'auto-width', label: '自动宽度' },
  { value: 'auto-height', label: '自动高度' },
  { value: 'fixed', label: '固定' }
];

/** 从节点 sizeH/sizeV 回显模式；缺省按固定（与面板默认一致） */
export function resolveTextSizing(
  sizeH: SizeMode | undefined | null,
  sizeV: SizeMode | undefined | null
): TextSizingMode {
  const h = sizeH ?? 'fixed';
  const v = sizeV ?? 'fixed';
  if (h === 'hug' && v === 'hug') return 'auto-width';
  if (h === 'fixed' && v === 'hug') return 'auto-height';
  // 历史错误组合 sizeH=hug+sizeV=fixed：按自动宽度回显并在写盘时纠正
  if (h === 'hug') return 'auto-width';
  return 'fixed';
}

/** 模式 → 写入 store 的 sizeH/sizeV */
export function textSizingForStore(mode: TextSizingMode): { sizeH: SizeMode; sizeV: SizeMode } {
  switch (mode) {
    case 'auto-width':
      return { sizeH: 'hug', sizeV: 'hug' };
    case 'auto-height':
      return { sizeH: 'fixed', sizeV: 'hug' };
    default:
      return { sizeH: 'fixed', sizeV: 'fixed' };
  }
}
