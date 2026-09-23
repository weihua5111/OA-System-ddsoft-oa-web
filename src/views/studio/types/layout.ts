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

// —— 布局网格 / 基线网格（文档 10 §6.6 / 11 §4.6 / P2-T31-01）——

/** 列 / 行 / 双向网格（grid = 跨列跨行） */
export type LayoutGridPattern = 'columns' | 'rows' | 'grid';

/**
 * stretch：跨满容器均分（跨列/跨行）；
 * min/center/max：按 size 固定段宽，贴起/中/末。
 */
export type LayoutGridAlign = 'stretch' | 'min' | 'center' | 'max';

/** 容器级布局网格条目；一容器可叠多条（列+行+格） */
export interface LayoutGrid {
  id: string;
  pattern: LayoutGridPattern;
  /** columns/rows 段数；grid 忽略 */
  count: number;
  gutter: number;
  margin: number;
  /** grid 单元格边长；columns/rows 在非 stretch 时为段宽 */
  size: number;
  alignment: LayoutGridAlign;
  /** 含 alpha，默认 Figma 红 10% */
  color: string;
  visible: boolean;
}

/** 容器级文本基线网格 */
export interface BaselineGrid {
  enabled: boolean;
  spacing: number;
  offset: number;
  color: string;
}

export const DEFAULT_LAYOUT_GRID_COLOR = 'rgba(255, 0, 0, 0.1)';
export const DEFAULT_BASELINE_GRID_COLOR = 'rgba(255, 0, 255, 0.12)';

/** 新建一条布局网格（默认 12 列 stretch） */
export function defaultLayoutGrid(pattern: LayoutGridPattern = 'columns'): LayoutGrid {
  return {
    id: `lg_${Math.random().toString(36).slice(2, 10)}`,
    pattern,
    count: pattern === 'grid' ? 0 : 12,
    gutter: pattern === 'grid' ? 0 : 20,
    margin: 0,
    size: pattern === 'grid' ? 10 : 0,
    alignment: pattern === 'grid' ? 'min' : 'stretch',
    color: DEFAULT_LAYOUT_GRID_COLOR,
    visible: true
  };
}

export function defaultBaselineGrid(): BaselineGrid {
  return {
    enabled: false,
    spacing: 8,
    offset: 0,
    color: DEFAULT_BASELINE_GRID_COLOR
  };
}
