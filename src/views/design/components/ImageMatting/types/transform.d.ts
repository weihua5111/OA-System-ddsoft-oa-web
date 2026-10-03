/*
 * @Author: ShawnPhang
 * @Date: 2023-10-05 16:33:07
 * @Description:
 * @LastEditors: ShawnPhang <https://m.palxp.cn>
 * @LastEditTime: 2023-10-08 11:11:01
 */
import type ListenerManager from '../helpers/listenerManager';
import type { InitTransformedDrawBaseConfig, PositionRange } from './common';
import type { DirectlyDrawingContext } from './dom';

export interface InitMattingTransformConfig extends InitTransformedDrawBaseConfig {
  /** 输入画板变换时绘制的上下文对象 */
  inputContexts: DirectlyDrawingContext;
  /** 输出画板变换时绘制的上下文对象 */
  outputContexts: DirectlyDrawingContext;
}

export interface InitMattingScaleConfig extends InitMattingTransformConfig {
  listenerManager: ListenerManager;
}

/** 初始化添加画板变换的配置对象 */
export interface InitMattingDragConfig extends InitMattingScaleConfig {
  /** 是否正在拖拽左侧输入板画 */
  draggingInputBoard: boolean;
}

/** 生成绘制返回偏移数量的配置对象 */
export interface GenerateRangeOffsetConfig {
  pageX: number;
  pageY: number;
  positionRange: PositionRange;
}
