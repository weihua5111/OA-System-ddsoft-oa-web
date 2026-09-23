/**
 * 吸管取色：优先 EyeDropper API（屏上任意像素）。
 * 20260923-chenweihua（P2-T37-02 / §5.24）
 */

import { formatCssColor, parseColor } from './paint';

export type EyedropperResult =
  | { ok: true; color: string }
  | { ok: false; reason: 'unsupported' | 'aborted' | 'failed' };

declare global {
  interface Window {
    EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
  }
}

export function isEyeDropperSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.EyeDropper === 'function';
}

/**
 * 打开系统吸管；取消/不支持时返回 reason，不抛。
 * 成功色统一成 #rrggbb。
 */
export async function pickScreenColor(): Promise<EyedropperResult> {
  if (!isEyeDropperSupported() || !window.EyeDropper) {
    return { ok: false, reason: 'unsupported' };
  }
  try {
    const dropper = new window.EyeDropper();
    const { sRGBHex } = await dropper.open();
    const parsed = parseColor(sRGBHex);
    if (!parsed) return { ok: false, reason: 'failed' };
    return { ok: true, color: formatCssColor({ ...parsed, a: 1 }) };
  } catch (error) {
    const name = error && typeof error === 'object' && 'name' in error ? String((error as { name: string }).name) : '';
    if (name === 'AbortError') return { ok: false, reason: 'aborted' };
    return { ok: false, reason: 'failed' };
  }
}
