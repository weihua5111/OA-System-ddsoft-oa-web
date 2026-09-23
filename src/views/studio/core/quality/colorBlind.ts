/**
 * 色盲模拟模式（P2-T37-01 / §7.14 16.16）。
 * 用 CSS filter 挂在画布宿主；矩阵近似 Machado 等常用模拟。
 * 20260923-chenweihua
 */

export type ColorBlindMode = 'off' | 'grayscale' | 'protanopia' | 'deuteranopia' | 'tritanopia';

export const COLOR_BLIND_OPTIONS: readonly { value: ColorBlindMode; label: string }[] = [
  { value: 'off', label: '关闭' },
  { value: 'grayscale', label: '灰度' },
  { value: 'protanopia', label: '红绿色盲·红弱' },
  { value: 'deuteranopia', label: '红绿色盲·绿弱' },
  { value: 'tritanopia', label: '蓝黄色盲' }
];

/**
 * 返回可直接赋给 style.filter 的值；off 返回空串。
 * SVG feColorMatrix 值用空格分隔，挂在 .studio-canvas__world 等宿主。
 */
export function colorBlindCssFilter(mode: ColorBlindMode): string {
  switch (mode) {
    case 'grayscale':
      return 'grayscale(1)';
    case 'protanopia':
      // 近似：削弱红通道对绿/蓝的贡献
      return 'url(#studio-cb-protanopia)';
    case 'deuteranopia':
      return 'url(#studio-cb-deuteranopia)';
    case 'tritanopia':
      return 'url(#studio-cb-tritanopia)';
    default:
      return '';
  }
}

/** SVG 滤镜 defs（一次挂载即可）。矩阵为常用色盲近似。 */
export const COLOR_BLIND_SVG_DEFS = `
<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" aria-hidden="true" style="position:absolute;overflow:hidden">
  <defs>
    <filter id="studio-cb-protanopia">
      <feColorMatrix type="matrix" values="
        0.567 0.433 0 0 0
        0.558 0.442 0 0 0
        0 0.242 0.758 0 0
        0 0 0 1 0"/>
    </filter>
    <filter id="studio-cb-deuteranopia">
      <feColorMatrix type="matrix" values="
        0.625 0.375 0 0 0
        0.7 0.3 0 0 0
        0 0.3 0.7 0 0
        0 0 0 1 0"/>
    </filter>
    <filter id="studio-cb-tritanopia">
      <feColorMatrix type="matrix" values="
        0.95 0.05 0 0 0
        0 0.433 0.567 0 0
        0 0.475 0.525 0 0
        0 0 0 1 0"/>
    </filter>
  </defs>
</svg>
`.trim();
