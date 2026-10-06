/**
 * 20260916-chenweihua
 * 填充、描边、阴影与画布背景类型。
 *
 * 依赖：无
 * 被依赖：types/schema.ts、utils/paint.ts、engine/dom
 * 20261006-chenweihua：原列 engine/canvas2d，引擎删除后移除。
 * 约束：组件填充与画布背景共用 Paint 语义，保证「同一个颜色选择器能改两处」；
 *       所有颜色一律存 CSS 可解析字符串（hex / rgba），透明度单独成字段，
 *       避免 rgba 与 hex8 混用导致取色器回显不一致。
 */

/** 渐变停止点。pos=0 为渐变起点，pos=1 为终点。 */
export interface GradientStop {
  pos: number;
  color: string;
  opacity?: number;
}

/** 图片填充的适配方式。tile 为平铺，与 CSS background-repeat 对齐。 */
export type ImageFit = 'fill' | 'contain' | 'cover' | 'tile' | 'none';

/**
 * 平铺重复方向，语义与 CSS background-repeat 一致（A4 图案填充，20261005-chenweihua）。
 * 仅 fit='tile' 生效：repeat 四向 / repeat-x 横向 / repeat-y 纵向；缺省按 repeat 处理。
 */
export type ImageRepeat = 'repeat' | 'repeat-x' | 'repeat-y';

/**
 * 填充类型。
 * 渐变的 angle 采用 CSS linear-gradient 的约定（0 = 从左到右，90 = 从上到下），
 * 这样从设计态到预览态无需做角度换算，减少一处出错点。
 */
export type Paint =
  | { type: 'solid'; color: string; opacity?: number }
  | { type: 'linear'; angle: number; stops: GradientStop[] }
  | { type: 'radial'; stops: GradientStop[]; center?: { x: number; y: number } }
  | { type: 'image'; url: string; fit: ImageFit; repeat?: ImageRepeat; opacity?: number }
  | { type: 'none' };

/** 单层阴影。多层叠加时按数组顺序由下往上绘制。 */
export interface ShadowLayer {
  x: number;
  y: number;
  blur: number;
  spread: number;
  color: string;
}

/**
 * 描边。align 决定描边压在多边形内、外还是居中，直接影响视觉尺寸。
 *
 * 渐变描边（方案 B，20261004-chenweihua）：`paint` 承载 linear/radial；
 * `color` 是**降级底色**，渐变时写入首个色标的颜色，双写策略：
 * 旧渲染路径（canvas2d、SVG stroke、缩略图、Minimap）继续读 color 不改变行为，
 * DOM 渲染层在支持的场景（直角实线）用 paint 输出 border-image 渐变。
 */
export interface StrokeStyle {
  color: string;
  /**
   * 渐变描边。仅接受 linear / radial；缺省或纯色态以 color 为准。
   * null 是「切回纯色」的显式清除信号：setNodeStyle 只过滤 undefined，
   * 传 null 才能覆盖掉旧数据里的渐变（渲染层对 null 同样当 falsy 处理）。
   */
  paint?: Extract<Paint, { type: 'linear' | 'radial' }> | null;
  width: number;
  /** 虚线间隔，如 [6, 4]；缺省或空数组为实线 */
  dash?: number[];
  align?: 'center' | 'inside' | 'outside';
  /**
   * 拐角连接：miter 尖角 / round 圆角 / bevel 斜切（B13，20261005-chenweihua）。
   * 仅对以路径绘制的描边生效（多边形、星形、参数化形状、转曲矢量）；
   * 矩形类描边走 CSS border，无拐角概念，渲染层不读取本字段。
   * 缺省不写入：DOM 路径沿用既有的 round，canvas2d 沿用 ctx 默认 miter，
   * 保证历史数据渲染结果与新增字段前完全一致。
   */
  lineJoin?: 'miter' | 'round' | 'bevel';
}

/**
 * 组件外观样式。
 * 字段全部可选：渲染时按组件类型取默认值合并（见 materials/*），
 * 这样新增组件类型不必回填历史数据结构。
 */
export interface ComponentStyle {
  fill?: Paint;
  stroke?: StrokeStyle;
  /** 外阴影，支持多层 */
  shadow?: ShadowLayer[];
  /** 内阴影 */
  innerShadow?: ShadowLayer[];

  // —— 文本相关 ——
  /** 文字色。渐变文字时作为降级底色（写入首个色标色），canvas2d/导出等不支持文字渐变的链路读它 */
  color?: string;
  /**
   * 渐变文字（方案 B，20261004-chenweihua）。linear/radial 均可；
   * DOM 渲染用 background-clip:text，不支持时回退 color。
   * null 为显式清除（同 StrokeStyle.paint）。
   */
  textPaint?: Extract<Paint, { type: 'linear' | 'radial' }> | null;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  fontStyle?: 'normal' | 'italic';
  /** 行高倍数（不是 px），与 design token 的 line-height 语义一致 */
  lineHeight?: number;
  letterSpacing?: number;
  textAlign?: 'left' | 'center' | 'right' | 'justify';
  vAlign?: 'top' | 'middle' | 'bottom';
  textDecoration?: 'none' | 'underline' | 'line-through';
  /** 大小写。none 不变换。20260920-chenweihua */
  textCase?: 'none' | 'upper' | 'lower' | 'title';
  /** 溢出：wrap 换行 / ellipsis 结尾省略 / middle 中间省略 / cut 裁切 / visible 溢出可见。旧 clip→wrap。P1-T26-07 */
  textOverflow?: 'clip' | 'ellipsis' | 'middle' | 'wrap' | 'cut' | 'visible';
  /** 段落间距（px）。仅以空行分隔的多段生效。20260920-chenweihua */
  paragraphSpacing?: number;

  blendMode?: string;
  /** 容器类组件的圆角裁剪 */
  clip?: boolean;
  /** 背景模糊半径（px） */
  backdropBlur?: number;
}

/**
 * 画布背景（用户需求第 3 条）。
 * 比组件填充多出 grid 与 tile 缩放：网格是设计工具的刚需，平铺需要独立缩放系数。
 */
export type CanvasBackground =
  | { type: 'none' }
  | { type: 'solid'; color: string }
  | { type: 'grid'; size: number; color: string; bg: string; style?: 'line' | 'dot' }
  | { type: 'linear'; angle: number; stops: GradientStop[] }
  | { type: 'radial'; stops: GradientStop[]; center?: { x: number; y: number } }
  | {
      type: 'image';
      url: string;
      fit: 'fill' | 'contain' | 'cover' | 'tile';
      /** 平铺缩放，仅 fit='tile' 生效 */
      tileScale?: number;
      opacity: number;
      /** 图片透明区域露出的底色 */
      bg?: string;
    };
