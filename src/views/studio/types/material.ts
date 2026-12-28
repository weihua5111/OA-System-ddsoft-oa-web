/**
 * 20260916-chenweihua
 * 左侧素材面板的可拖项类型。
 *
 * 依赖：types/schema.ts
 * 被依赖：materials/index.ts、components/PanelLeft.vue、composables/useDragFromPanel.ts
 * 约束：素材是「Schema 工厂」而不是模板字符串 —— create() 必须返回可直接入画布的完整节点，
 *       不允许出现"半成品节点 + 后续补全"的写法，否则拖入瞬间会渲染出残缺图形。
 */

import type { ComponentSchema, ComponentType } from './schema';

/**
 * 素材分类。只影响面板分组展示，不影响渲染方式，也不做任何能力门禁 ——
 * 设计 / 原型 / 白板是融合的（见 route.ts 说明），
 * 因此素材没有「仅白板可用」这类字段：白板便签可以拖进设计稿，反过来也成立。
 */
// 20261227-chenweihua（STUDIO-AI-02-B1-WP2）：新增 display 展示分组（Naive UI 常用展示/反馈组件）
export type MaterialCategory = 'basic' | 'display' | 'form' | 'layout' | 'chart' | 'whiteboard' | 'biz' | 'shape';

export interface MaterialItem {
  /** 唯一键，形如 'basic.rect'；同时用作 pragmatic-drag-and-drop 的 source data 标识 */
  key: string;
  /** 面板显示名 */
  label: string;
  /**
   * 该素材生成的节点类型。
   * 供「类型 → 面板显示名」反查（素材标签是全站唯一的中文命名来源）。
   */
  type: ComponentType;
  category: MaterialCategory;
  /** 图标类名，必须带 i- 前缀供 UnoCSS presetIcons 解析 */
  icon: string;
  /** 拖入画布的默认尺寸（世界坐标） */
  defaultSize: { width: number; height: number };
  /**
   * 生成完整节点。
   * left/top 是世界坐标落点，由投放位置决定；其余字段必须在此全部填好。
   */
  create: (left: number, top: number) => ComponentSchema;
}
