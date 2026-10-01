/**
 * 图片形状裁剪（D3-3.19）核心纯函数：图片节点按参数化形状（椭圆/心形/云朵等）clip。
 *
 * 与 P3-T39-01「蒙版」（isMask 裁同级兄弟节点）不同，本模块是图片自身的裁剪：
 * 通过 CSS/Canvas clip-path 把整张图片「填充进任意形状」，非破坏式（只存形状类型）。
 *
 * 约定：props.clipShape 为形状类型字符串；缺省或非法 = 'none'（不裁剪）。
 * 20260930-chenweihua
 */

import { SHAPE_PATH_TYPES, shapePathD } from '../shapePath';
import type { ComponentType } from '../../types/schema';

/** 图片可选的形状裁剪类型。'none' 表示不裁剪。 */
export type ImageClipShape = 'none' | ComponentType;

/** 面板「形状」chips 候选：'none' + 全部参数化白板形状。 */
export const IMAGE_CLIP_SHAPE_OPTIONS: ReadonlyArray<{ type: ImageClipShape; label: string }> = [
  { type: 'none', label: '无' },
  { type: 'shapeEllipse', label: '椭圆' },
  { type: 'shapeTriangle', label: '三角' },
  { type: 'shapeDiamond', label: '菱形' },
  { type: 'shapeHexagon', label: '六边' },
  { type: 'shapePentagon', label: '五边' },
  { type: 'shapeStar', label: '星形' },
  { type: 'shapeCross', label: '十字' },
  { type: 'shapeArrow', label: '箭头' },
  { type: 'shapeTerminator', label: '圆柱' },
  { type: 'shapeParallelogram', label: '平行' },
  { type: 'shapeDocument', label: '文档' },
  { type: 'shapeDatabase', label: '数据库' },
  { type: 'shapeCallout', label: '气泡' },
  { type: 'shapeCloud', label: '云朵' },
  { type: 'shapeCapsule', label: '胶囊' },
  { type: 'shapeHeart', label: '心形' }
];

/** 容错读取 props.clipShape：非合法形状一律回退 'none'，保证渲染不崩。 */
export function readImageClipShape(value: unknown): ImageClipShape {
  if (typeof value === 'string' && SHAPE_PATH_TYPES.has(value as ComponentType)) {
    return value as ImageClipShape;
  }
  return 'none';
}

/**
 * 生成图片形状 clip 的 SVG path d（节点坐标系，与世界坐标无关）。
 * 返回 null 表示无需裁剪（'none' 或宽高非法）。
 *
 * 不缓存 Path2D/path 字符串：
 * 1) 非热路径——仅在节点 resize/初始化时调用，不在 overlay/动画循环中；
 * 2) 宽高为连续浮点数，任意缩放即产生新 key，缓存命中率极低；
 * 3) 生成 cost 仅为数个数学运算 + 模板拼接（< 0.01ms），缓存查找+key 拼接反而更慢；
 * 4) 缓存需额外实现 LRU/上限/清理，引入内存泄漏风险与复杂度。
 * 最佳实践 = 直接计算，YAGNI。20261001-chenweihua
 */
export function imageClipShapePathD(shape: ImageClipShape, w: number, h: number): string | null {
  if (shape === 'none') return null;
  return shapePathD(shape, w, h);
}
