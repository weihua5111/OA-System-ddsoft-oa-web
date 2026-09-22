/**
 * 20260916-chenweihua
 * 几何与对齐相关类型：坐标、包围盒、参考线候选、吸附结果、等间距标记。
 *
 * 依赖：无
 * 被依赖：core/align.ts、core/snap.ts、core/spacing.ts、engine/dom/OverlayCanvas.vue
 * 约束：全部为世界坐标；参考线候选在 dragStart 时构建一次后即为只读，拖拽中不得改写，
 *       否则每帧重建候选集会直接吃掉 60fps 的预算（文档 09 §2.3）。
 */

/** 文档坐标点。 */
export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

/** 轴对齐包围盒。left/top 为左上角，与 ComponentSchema 的字段语义一致，便于直接互转。 */
export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * 参考线的轴向。
 * 约定：axis='x' 的参考线是一条**竖线**（其位置是一个 x 值），约束水平方向的对齐；
 *       axis='y' 的参考线是一条**横线**（其位置是一个 y 值），约束垂直方向的对齐。
 * 这与"该轴上的坐标值"一一对应，减少一次心智转换。
 */
export type Axis = 'x' | 'y';

/** 矩形四条边的引用名，用于等间距标记绘制时决定标注位置。 */
export type BoxSide = 'left' | 'right' | 'top' | 'bottom';

/**
 * 参考线候选对象。
 * 6 个坐标值在拖拽开始时一次算好：后续每帧只做数值比较，
 * 避免在渲染循环里反复读取旋转后包围盒（文档 09 §2.2）。
 */
export interface GuideCandidate {
  id: string;
  /** 竖向候选线的 x 值，顺序固定为 [左边缘, 水平中心, 右边缘] */
  xs: [number, number, number];
  /** 横向候选线的 y 值，顺序固定为 [上边缘, 垂直中心, 下边缘] */
  ys: [number, number, number];
  /** 对象包围盒，用于裁剪参考线段的可见长度 */
  box: Rect;
}

/** 一条最终要绘制的参考线。 */
export interface GuideLine {
  axis: Axis;
  /** 线位置：axis='x' 时是 x 值，axis='y' 时是 y 值 */
  pos: number;
  /** 线段范围，沿垂直于 axis 的方向 */
  from: number;
  to: number;
  /** 参与本次对齐的对象 id（含被拖对象），用于绘制小连接标记 */
  participants: string[];
  /** 对齐类型：边缘对齐或中心对齐。Figma 同色，保留字段便于后续做差异化配色 */
  kind: 'edge' | 'center';
}

/** 吸附决议结果。dx/dy 是叠加在原始位移上的修正量。 */
export interface SnapResult {
  dx: number;
  dy: number;
  lines: GuideLine[];
}

/** 等间距标记（文档 09 §3.2）。 */
export interface GapMark {
  axis: Axis;
  /** 间距段起点（沿 axis 方向的文档坐标） */
  from: number;
  /** 间距段终点 */
  to: number;
  /** 垂直于 axis 的位置，用于画标记线与数值标签 */
  cross: number;
  /** 间距值（文档坐标） */
  gap: number;
  /** 是否与被拖对象相关：相关的标记用主色，无关的用弱色 */
  related: boolean;
  /**
   * 相同间距的取整缝宽。同一键绘制同一颜色；缺省表示这条缝没有和别的缝同宽。
   * 20260921-chenweihua
   */
  equal?: number;
  /**
   * 被拖对象这条缝对面的组件取色号。同距时不用，改走 equal。
   * 20260921-chenweihua
   */
  tone?: number;
  /** 色带在垂直于间距方向上的起点（两对象重叠段） */
  band?: number;
  /** 色带厚度 */
  bandSize?: number;
  /**
   * 虚线样式（Alt 悬停量测用）。
   * 缺省实线：拖拽等间距检测保持原样；量测用虚线与之区分（文档 16 Q4）。
   * 20260918-chenweihua
   */
  dashed?: boolean;
  /**
   * 标记种类。缺省按邻距/同距画；page=画布四边距；size=近乎等高/等宽文案。
   * 20260922-chenweihua
   */
  kind?: 'gap' | 'page' | 'size';
  /** size 类专用文案；缺省仍用 `${gap}px` */
  label?: string;
}
