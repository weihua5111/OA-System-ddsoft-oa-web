/**
 * 主题色统一入口
 *
 * 之前 wecom 整模块把"微信绿 #07c160"硬编码进了 ~70 个位置,
 * 跟系统主题色(默认 #0E42D2 蓝)完全脱钩。
 *
 * 打通思路:
 * - JS 侧(template :style / WecomIcon :color / data.ts 默认值)
 *     → 用 'rgb(var(--primary-color))',由浏览器解析 CSS 变量
 * - CSS 侧(hover/active 状态、rgba 透明度、渐变)
 *     → 用 color-mix() 在主题色基础上派生变体
 *     → 这样切换系统主题时整个 wecom 跟着联动,零硬编码
 *
 * 关键约束 (踩坑):
 * - Soybean 的 --primary-color 存的是 RGB 三元组字符串(如 "14 66 210"),
 *   而不是完整颜色值。所以单独写 `var(--primary-color)` 是无效的,
 *   必须套上 rgb(): `rgb(var(--primary-color))`。
 * - 用在 color-mix 里同理,需要写成 `color-mix(in srgb, rgb(var(--primary-color)) 92%, var(--mix-base))`。
 */

/** 主题色 CSS 变量字符串(已带 rgb() 包装)。模板里直接用: :style="{ color: themeColorVar }" */
export const themeColorVar = 'rgb(var(--primary-color))';

/**
 * 主题色主色变体(用于 color-mix() 派生浅/暗/透明)
 * - light(0.92)  → 浅化底色(替代 #e8f5e9 / #f0fdf4)
 * - dark(0.6)    → 加深文字(替代 #05994d / #048542)
 * - alpha(0.08)  → 透明背景(替代 rgba(7,193,96,0.08))
 * - alpha(0.30)  → 阴影/光晕(替代 rgba(7,193,96,0.30))
 * - alpha(0.16)  → 浅阴影
 */
export const themeColorMix = {
  /** 92% 主题色 + 8% 白色 → 浅化底(hover 高亮条/标签背景) */
  tint: (whitePct = 92) =>
    `color-mix(in srgb, rgb(var(--primary-color)) ${whitePct}%, var(--mix-base))`,
  /** 60% 主题色 + 40% 黑色 → 加深(暗文字/暗边框) */
  shade: (blackPct = 60) =>
    `color-mix(in srgb, rgb(var(--primary-color)) ${100 - blackPct}%, black)`,
  /** 主题色 + 透明 → 任意 alpha */
  alpha: (a: number) =>
    `color-mix(in srgb, rgb(var(--primary-color)) ${Math.round(a * 100)}%, transparent)`,
  /** 主题色 + 白色 → 任意混合(更精细的浅化) */
  blend: (whitePct: number) =>
    `color-mix(in srgb, rgb(var(--primary-color)) ${100 - whitePct}%, var(--mix-base))`,
};

/**
 * 取得主题色(用于动态 style / WecomIcon color)
 * 直接返回 CSS 变量引用,由浏览器解析。
 */
export function getThemeColor(): string {
  return themeColorVar;
}

/**
 * 渐变工具:把主题色拉成三层渐变(亮→主→暗),替代之前 #0acb69→#07c160→#04914a
 * @param side 'light' 主色偏亮;'dark' 主色偏暗(默认 light,适配大部分 banner)
 */
export function themeGradient(side: 'light' | 'dark' = 'light'): string {
  if (side === 'dark') {
    // 偏暗:主色 → shade(35)
    return `linear-gradient(135deg, rgb(var(--primary-color)) 0%, ${themeColorMix.shade(35)} 50%, ${themeColorMix.shade(55)} 100%)`;
  }
  // 偏亮:blend(20) → 主色 → shade(30)
  return `linear-gradient(135deg, ${themeColorMix.blend(20)} 0%, rgb(var(--primary-color)) 42%, ${themeColorMix.shade(30)} 100%)`;
}
