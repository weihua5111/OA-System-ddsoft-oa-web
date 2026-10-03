import type { BoardDrawingContexts, MouseMovements, PixelPosition, PositionRange } from './common';
import type { BrushDrawingBaseConfig } from './drawingListeners';

/** 抠图绘制的配置对象 */
export interface MattingDrawingConfig
  extends MouseMovements, BrushDrawingBaseConfig, BoardDrawingContexts, PixelPosition {
  stepBase: number;
  mattingSource: ImageBitmap;
  /** 是否为擦除画图 */
  isErasing?: boolean;
}

export interface ComputedMovements {
  unsignedMovementX: number;
  unsignedMovementY: number;
  maxMovement: number;
}

/** 处理插入点的绘制点配置对象 */
export interface RenderInterpolationConfig {
  /** 绘制点的配置对象 */
  drawingConfig: MattingDrawingConfig;
  /** 无符号水平移动距离 */
  unsignedMovementX: number;
  /** 无符号垂直移动距离 */
  unsignedMovementY: number;
  /** 无符号最大移动距离较大的那个 */
  maxMovement: number;
}

/** 判断是否在图片范围内 */
export type InImageRangeConfig = PositionRange & PixelPosition;

/** 插入步长 */
export interface InterpolationStep {
  stepX: number;
  stepY: number;
}
