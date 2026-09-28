/**
 * 面板数值框纯函数（文档 10 §6.0.2 N1/N2/N6/N7）。
 *
 * 意图：scrub 灵敏度、显示精度、范围钳制与解析集中一处，组件只做事件。
 * 20260924-chenweihua
 */

/** 1px 水平拖对应单位；Shift×10、Alt×0.1 */
export function scrubUnitDelta(pixelDx: number, shift: boolean, alt: boolean): number {
  const sens = alt ? 0.1 : shift ? 10 : 1;
  return pixelDx * sens;
}

/** ↑/↓ 步进；Shift×10、Alt×0.1 */
export function stepUnitDelta(direction: 1 | -1, shift: boolean, alt: boolean): number {
  const step = alt ? 0.1 : shift ? 10 : 1;
  return direction * step;
}

/** 存 2 位小数，去尾随 0 */
export function formatPanelNumber(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '';
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;
  return String(rounded);
}

/** 解析键入；空/非法返回 null */
export function parsePanelNumber(raw: string): number | null {
  const text = raw.trim();
  if (!text) return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

export function clampPanelNumber(value: number, min?: number, max?: number): number {
  let next = value;
  if (min != null && next < min) next = min;
  if (max != null && next > max) next = max;
  return next;
}
