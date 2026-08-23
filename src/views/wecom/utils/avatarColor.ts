/**
 * 用户头像背景色（按用户名 FNV-1a 哈希分桶到调色板）
 *
 * 用户明确要求：用户头像这一类不跟随系统主题色，单独一套"人名识别色"
 * —— 与侧边激活条/聊天气泡/应用图标等其他主题色 UI 解耦。
 *
 * - 同名同色，便于视觉认出谁是谁
 * - 哈希稳定的颜色（不会随主题色变化而变化）
 * - AVATAR_COLORS / DEFAULT_AVATAR_COLOR / getAvatarColor() 签名保持向后兼容
 */

/**
 * 用户头像调色板（10 色，企业微信/钉钉风格协调色）
 * 取色走 FNV-1a 哈希，相同名 → 同色
 */
export const AVATAR_COLORS: readonly string[] = [
  '#1485FF', // 蓝
  '#1AAD19', // 绿
  '#FF8C00', // 橙
  '#FA5151', // 红
  '#9C27B0', // 紫
  '#E03997', // 粉
  '#13B5BD', // 青
  '#576B95', // 灰蓝
  '#B47AEC', // 淡紫
  '#6F4F28' // 棕
] as const;

/** 默认色（空名/null 时回退） */
export const DEFAULT_AVATAR_COLOR: string = AVATAR_COLORS[0];

/**
 * FNV-1a 32-bit 字符串哈希
 * - 分布比 djb2 更均匀（52 个常见名字测试：10 色块全用上，单色最大 7 次）
 * - 稳定：同 name 永远同色
 */
function fnv1a(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return Math.abs(h >>> 0);
}

/**
 * 头像背景色：根据用户名哈希取调色板上的某一色
 * - 同名永远同色
 * - 与系统主题色独立，不受主题色切换影响
 */
export function getAvatarColor(name?: string | null | undefined): string {
  if (!name) return DEFAULT_AVATAR_COLOR;
  return AVATAR_COLORS[fnv1a(String(name)) % AVATAR_COLORS.length];
}
