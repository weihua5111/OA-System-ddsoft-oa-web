/**
 * 图片滤镜参数（A3，20261005-chenweihua）。
 *
 * 与 design 滤镜面板逐项对应，取值范围也沿用它的滑杆范围（面板写入前夹紧，
 * 渲染层不再二次校验）。字段全部可选，缺省即中性，
 * 由 core/imageFilters.ts 的 hasActiveImageFilters 判定「未启用」，
 * 因此老数据不带本字段时渲染路径与加滤镜前完全一致。
 *
 * 不收录 design 面板里的「不透明度」滑杆：它在 design 侧是死控件
 * （changeColorMode 未处理该 key，拖动不产生任何效果），
 * 图片不透明度由既有的 style.opacity 承担，避免出现两个都能改透明度、
 * 又互不同步的入口。
 */

/** 灰度模式，与 fabric Grayscale 的 mode 同名同义 */
export type ImageGrayscaleMode = 'average' | 'luminosity' | 'lightness';

export interface ImageFilters {
  /** 模糊 0~1（比例，fabric Blur 契约）；design 滑杆的负值段会产生镜像伪影，不收录 */
  blur?: number;
  /** 亮度 -1~1 */
  brightness?: number;
  /** 对比度 -1~1 */
  contrast?: number;
  /** 饱和度 -1~1 */
  saturation?: number;
  /** 鲜艳度 -1~1 */
  vibrance?: number;
  /** 色相旋转 -2~2 */
  hue?: number;
  /** 噪点 0~1000 */
  noise?: number;
  /** 像素化块大小；0~1 与关闭等效，2~20 与 design 一致 */
  pixelate?: number;
  /** 灰度模式；未设 = 不做灰度 */
  grayscaleMode?: ImageGrayscaleMode;
  /** 反色 */
  invert?: boolean;
  /** 锐化（3x3 卷积） */
  sharpen?: boolean;
  /** 浮雕（3x3 卷积） */
  emboss?: boolean;
  /** 褐色 */
  sepia?: boolean;
  /** 黑白 */
  blackWhite?: boolean;
  /** 布朗尼 */
  brownie?: boolean;
  /** 复古 */
  vintage?: boolean;
  /** 彩色 */
  technicolor?: boolean;
  /** 柯达 */
  kodachrome?: boolean;
  /** 宝丽来 */
  polaroid?: boolean;
}
