/**
 * 预设图案库（A4 图案填充，20261005-chenweihua）。
 *
 * 5 张图案随前端包体一起发布，不引用 design 编辑器的静态目录：
 * design 即将下线，指向它目录的 URL 会在下线后 404。
 * 用 Vite 的图片导入而不是写死路径，打包后拿到的是带 hash 的产物地址，
 * 开发态与构建态的 URL 都由 Vite 保证有效。
 *
 * 依赖：无
 * 被依赖：components/panels/StylePanel.vue
 */

import escheresque from './patterns/escheresque.png';
import greyfloral from './patterns/greyfloral.png';
import honeyImSubtle from './patterns/honey_im_subtle.png';
import nastyFabric from './patterns/nasty_fabric.png';
import retinaWood from './patterns/retina_wood.png';

export interface PatternPreset {
  /** 与 design 图案下拉一致的素材名，同时用作缩略图的 title */
  name: string;
  url: string;
}

export const PATTERN_PRESETS: PatternPreset[] = [
  { name: 'escheresque', url: escheresque },
  { name: 'greyfloral', url: greyfloral },
  { name: 'honey_im_subtle', url: honeyImSubtle },
  { name: 'nasty_fabric', url: nastyFabric },
  { name: 'retina_wood', url: retinaWood }
];
