/**
 * 面板多选混合判定（文档 11 §7.1 2.20）。
 *
 * 意图：多选字段不一致时回显「混合」占位，避免误把首项当全体真值。
 * 比较口径与 StylePanel 展示一致：先 Math.round 再比。
 * 20260924-chenweihua
 */

/** 数值列是否全体一致（≤1 项视为一致） */
export function isUniformRounded(values: readonly number[]): boolean {
  if (values.length <= 1) return true;
  const head = Math.round(values[0]!);
  for (let i = 1; i < values.length; i += 1) {
    if (Math.round(values[i]!) !== head) return false;
  }
  return true;
}
