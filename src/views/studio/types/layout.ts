/**
 * 自动布局 / 约束数据模型（文档 07 §2.1 / M8）。
 * 真源在 types 层，供 schema 与 core/layout 共用。
 *
 * 20260918-chenweihua
 */

/** 布局模式。none = 关闭自动布局 */
export type LayoutMode = 'none' | 'horizontal' | 'vertical' | 'wrap';

/** 主轴对齐（含 CSS 级 space-around / space-evenly） */
export type PrimaryAlign = 'start' | 'center' | 'end' | 'space-between' | 'space-around' | 'space-evenly';

/** 交叉轴对齐 */
export type CrossAlign = 'start' | 'center' | 'end' | 'stretch' | 'baseline';

/** 尺寸模式：固定 / 拥抱内容 / 填满剩余 */
export type SizeMode = 'fixed' | 'hug' | 'fill';

/** 自动布局配置（挂在容器节点上） */
export interface AutoLayout {
  mode: LayoutMode;
  gap: number;
  /** wrap 行间距（二期 solveWrap 使用） */
  gapCross: number;
  pad: { top: number; right: number; bottom: number; left: number };
  primary: PrimaryAlign;
  cross: CrossAlign;
  wrapAlign: 'start' | 'center' | 'end';
  ignoreAbsolute: boolean;
}

/** 父 resize 时子项约束（文档 07 §2.5）；容器有 autoLayout 时不生效 */
export interface Constraints {
  horizontal: 'left' | 'right' | 'leftRight' | 'center' | 'scale';
  vertical: 'top' | 'bottom' | 'topBottom' | 'center' | 'scale';
}

export function defaultPad(): AutoLayout['pad'] {
  return { top: 0, right: 0, bottom: 0, left: 0 };
}

/** 新建水平自动布局的默认值 */
export function defaultAutoLayout(mode: Exclude<LayoutMode, 'none'> = 'horizontal'): AutoLayout {
  return {
    mode,
    gap: 8,
    gapCross: 8,
    pad: defaultPad(),
    primary: 'start',
    cross: 'start',
    wrapAlign: 'start',
    ignoreAbsolute: true
  };
}

export function defaultConstraints(): Constraints {
  return { horizontal: 'left', vertical: 'top' };
}

/** mode 存在且非 none 才算开启 */
export function isAutoLayoutActive(layout: AutoLayout | undefined | null): boolean {
  return Boolean(layout && layout.mode !== 'none');
}
