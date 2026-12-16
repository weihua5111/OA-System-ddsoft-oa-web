/**
 * 组件 / 变体数据模型（文档 07 §3.1 / M10）。
 *
 * 依赖：types/token.ts、types/event.ts（全局运行期变量随 libraryJson）
 * 被依赖：core/component/*、types/schema、stores/document
 * 约束：定义存文档级；实例只存 diff，展开不写回 schema。
 * 20260919-chenweihua
 */

import type { ComponentEventConfig, VariableDef } from './event';
import type { TokenCollection } from './token';
import type { DataSource } from './datasource';
import type { TextStyleDef } from './textStyle';
import type { CanvasBackground } from './paint';

/** 主组件定义（文档级，不是画布节点） */
export interface ComponentDef {
  id: string;
  name: string;
  /** 画布上主组件根节点 id */
  mainNodeId: string;
  /** 所属组件集；无变体时 null */
  setId: string | null;
  properties: ComponentProp[];
  description?: string;
  createdAt: number;
  updatedAt: number;
  /**
   * 主树结构版本：主节点或其子孙几何/外观/结构变更时 +1。
   * 实例展开缓存的一部分。
   */
  structureVersion: number;
  /**
   * 交互组件蓝图（文档 34 §3.4）：允许的触发器/动作面。
   * 缺省 = 默认面；白板对象保持 undefined。20260923-chenweihua
   */
  eventConfig?: ComponentEventConfig;
}

/** 组件集（变体矩阵容器；二期填满） */
export interface ComponentSetDef {
  id: string;
  name: string;
  variantAxes: Record<string, string[]>;
  layout: { gap: number; pad: number };
}

/** 暴露给实例的属性定义 */
export type ComponentProp =
  | { id: string; name: string; type: 'boolean'; default: boolean; targetPath?: string }
  | { id: string; name: string; type: 'text'; default: string; targetPath?: string }
  | { id: string; name: string; type: 'swap'; default: string | null; targetPath?: string }
  | { id: string; name: string; type: 'variant'; axis: string; default: string };

/** 实例节点上的字段（叠在 ComponentSchema） */
export interface InstanceFields {
  componentId?: string;
  variantValues?: Record<string, string>;
  propValues?: Record<string, unknown>;
  /** 路径 → 字段 diff；路径见 expand 子序 */
  overrides?: Record<string, Record<string, unknown>>;
}

/**
 * 页级访问标记（页面列表右键设置，types/schema 的 StudioPage 复用同一形状）。
 *
 * 为什么不进 PageContent：页列表在懒加载下只是「元数据壳」（contentReady=false 不拉内容），
 * 标记藏在 content 里会让未水合的页读不到状态，灰显/锁图标时有时无。
 * 随 libraryJson.pageFlags 落库，打开项目即齐。20261216-chenweihua
 */
export interface PageAccessFlags {
  /** 隐藏：预览/运行态进不去；编辑器列表仍保留入口（灰显），否则无法再取消隐藏。 */
  hidden?: boolean;
  /** 锁定：本页禁止一切内容写入（增删改、拖动、撤销重做一律早退）。 */
  locked?: boolean;
  /** 访问口令摘要：SHA-256 十六进制小写；非空 = 预览/运行进入本页需先输出口令。 */
  accessHash?: string;
}

/** 项目级组件库（落 libraryJson） */
export interface ComponentLibrary {
  defs: ComponentDef[];
  sets: ComponentSetDef[];
  /** Design Token 集合；缺省按 [] */
  tokens: TokenCollection[];
  /**
   * 全局运行期变量（文档 34 §6；区别于 Token）。
   * 缺省 []；旧 libraryJson 无此字段。20260923-chenweihua
   */
  variables?: VariableDef[];
  /**
   * 项目级数据源（文档 10 §8 / P2-T33-01）。有才写。20260923-chenweihua
   */
  dataSources?: DataSource[];
  /**
   * 命名文本样式库（P3-T39-02 / Figma Text Styles）。有才写。20260923-chenweihua
   */
  textStyles?: TextStyleDef[];
  /**
   * 非画布区域（编辑器工作区 / 预览 letterbox）项目级底色，CSS 颜色字符串。
   * 缺省不写字段，前端用主题 --st-bg-canvas。20260923-chenweihua
   */
  workspaceBackground?: string;
  /**
   * 画布级非画布区域底色：canvasId → CSS 颜色。有才写。20260923-chenweihua
   */
  canvasWorkspaceBackground?: Record<string, string>;
  /**
   * 项目/文档级画板背景（画板内部底色，非「非画布区域」）。
   * 对应 StudioDocument.background —— 「全部页」作用域写入的那一层。
   * studio_project 表没有独立列，随 libraryJson 落库。有才写。20261006-chenweihua
   */
  background?: CanvasBackground;
  /**
   * 页级访问标记：pageId → 隐藏 / 锁定 / 口令摘要。有才写。
   * 键与 canvasWorkspaceBackground 同例（项目级映射，不占 studio_page 列）。20261216-chenweihua
   */
  pageFlags?: Record<string, PageAccessFlags>;
}

export function emptyComponentLibrary(): ComponentLibrary {
  return { defs: [], sets: [], tokens: [], variables: [] };
}
