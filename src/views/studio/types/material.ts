/**
 * 20260916-chenweihua
 * 左侧素材面板的可拖项类型。
 *
 * 依赖：types/schema.ts
 * 被依赖：materials/index.ts、components/PanelLeft.vue、composables/useDragFromPanel.ts
 * 约束：素材是「Schema 工厂」而不是模板字符串 —— create() 必须返回可直接入画布的完整节点，
 *       不允许出现"半成品节点 + 后续补全"的写法，否则拖入瞬间会渲染出残缺图形。
 */

import type { ComponentSchema, StudioMode } from './schema';

/**
 * 素材分类。分类只影响面板分组展示，不影响节点的渲染方式。
 * whiteboard 类素材仅在白板模式可见（由 MaterialItem.modes 控制）。
 */
export type MaterialCategory = 'basic' | 'form' | 'layout' | 'chart' | 'media' | 'whiteboard' | 'flow' | 'template';

export interface MaterialItem {
  /** 唯一键，形如 'basic.rect'；同时用作 pragmatic-drag-and-drop 的 source data 标识 */
  key: string;
  /** 面板显示名 */
  label: string;
  category: MaterialCategory;
  /** 缩略图：内联 SVG 字符串或图标名（图标名以 i- 前缀，供 UnoCSS presetIcons 解析） */
  icon: string;
  /** 适用模式。同一个素材可同时出现在设计与白板模式中 */
  modes: StudioMode[];
  /** 拖入画布的默认尺寸（世界坐标） */
  defaultSize: { width: number; height: number };
  /**
   * 生成完整节点。
   * left/top 是世界坐标落点，由投放位置决定；其余字段必须在此全部填好。
   */
  create: (left: number, top: number) => ComponentSchema;
}
