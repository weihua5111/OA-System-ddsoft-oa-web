/**
 * 20260917-chenweihua
 * 工具状态：当前激活工具与图形子类型（从 miro-whiteboard 迁移；含 Scale）。
 *
 * 依赖：types/schema.ts（ComponentType）
 * 被依赖：components/Toolbar.vue、editor/index.vue、engine/dom/CanvasDom.vue
 * 约束：
 *   1. 只放「当前工具」这一类会话态：与文档数据无关，不进 stores/document.ts；
 *      也不进 stores/ui.ts —— ui.ts 管面板开合，工具切换是独立的职责域
 *      （ui.ts 头部注释里「当前工具属于 M4 工具系统」就是在等这个 store）。
 *   2. 默认 select：进入编辑器没有主动切工具时，点击 / 框选 / 拖拽必须可用。
 *   3. shape 子类型独立于工具状态：按 R 切到图形任何一次，都沿用上次选中的形状
 *      （与 miro 的 S.tool / S.shape 双状态一致）。
 *   4. 20260924-chenweihua：`scale` 按比例缩放（D2.21）；裸 K→scale，激光 Shift+K。
 */

import { ref } from 'vue';
import { defineStore } from 'pinia';
import type { ComponentType } from '../types/schema';

/** 工具列表。数组顺序即顶栏分组展示顺序（分组见 TOOL_GROUPS） */
export const TOOL_IDS = [
  'select',
  'scale',
  'hand',
  'sticky',
  'text',
  'shape',
  'table',
  'pen',
  'eraser',
  'connector',
  'frame',
  'image',
  'comment',
  'laser'
] as const;
export type StudioToolId = (typeof TOOL_IDS)[number];

/** 选择类：可点选/框选/拖移/缩放手柄（Scale 额外缩放内容） */
export function isSelectLikeTool(id: StudioToolId): boolean {
  return id === 'select' || id === 'scale';
}
/** 图形子类型：18 种（16 种基础形状 + 20260929-chenweihua D3-3.17 新增胶囊/心形），映射到 schema 的 shape* 系列 */
export const SHAPE_IDS = [
  'rect',
  'roundSquare',
  'ellipse',
  'triangle',
  'diamond',
  'hexagon',
  'pentagon',
  'star',
  'cross',
  'arrowRight',
  'terminator',
  'parallelogram',
  'document',
  'database',
  'callout',
  'cloud',
  'capsule',
  'heart'
] as const;
export type ShapeTypeId = (typeof SHAPE_IDS)[number];

/** 形状子类型 → schema 节点类型（materials 的 whiteboard.shape* 素材用同一套命名） */
export const SHAPE_TO_COMPONENT: Record<ShapeTypeId, ComponentType> = {
  rect: 'shapeRect',
  roundSquare: 'shapeRound',
  ellipse: 'shapeEllipse',
  triangle: 'shapeTriangle',
  diamond: 'shapeDiamond',
  hexagon: 'shapeHexagon',
  pentagon: 'shapePentagon',
  star: 'shapeStar',
  cross: 'shapeCross',
  arrowRight: 'shapeArrow',
  terminator: 'shapeTerminator',
  parallelogram: 'shapeParallelogram',
  document: 'shapeDocument',
  database: 'shapeDatabase',
  callout: 'shapeCallout',
  cloud: 'shapeCloud',
  // 20260929-chenweihua（D3-3.17 形状快速预设）
  capsule: 'shapeCapsule',
  heart: 'shapeHeart'
};

/** 工具显示名。title 提示用 */
export const TOOL_LABELS: Record<StudioToolId, string> = {
  select: '选择',
  scale: '比例缩放',
  hand: '手型',
  sticky: '便签',
  text: '文本',
  shape: '图形',
  table: '表格',
  pen: '画笔',
  eraser: '橡皮',
  connector: '连线',
  frame: '画框',
  image: '图片',
  comment: '评论',
  laser: '激光笔'
};

/**
 * 工具图标类名。必须全部以字面量出现：UnoCSS 源码静态扫描，
 * 任何拼接/变量间接引用都会在构建后被摇掉（与 materials/index.ts 同一条约束）。
 */
export const TOOL_ICONS: Record<StudioToolId, string> = {
  select: 'i-lucide-mouse-pointer',
  scale: 'i-lucide-scaling',
  hand: 'i-lucide-hand',
  sticky: 'i-lucide-sticky-note',
  text: 'i-lucide-type',
  shape: 'i-lucide-square',
  table: 'i-lucide-table',
  pen: 'i-lucide-pen-line',
  eraser: 'i-lucide-eraser',
  connector: 'i-lucide-git-branch',
  frame: 'i-lucide-frame',
  image: 'i-lucide-image',
  comment: 'i-lucide-message-square',
  laser: 'i-lucide-highlighter'
};

/**
 * 裸字母 → 工具。激光笔无裸键（Shift+K，见 shortcuts.ts）。
 * 20260924-chenweihua（D2.21）
 */
export const TOOL_SHORTCUTS: Record<string, StudioToolId> = {
  v: 'select',
  k: 'scale',
  h: 'hand',
  n: 'sticky',
  t: 'text',
  r: 'shape',
  p: 'pen',
  e: 'eraser',
  l: 'connector',
  f: 'frame',
  i: 'image',
  // 评论入口已注释关闭（检索该关键字，同批次多处）：字面量快捷映射里的 'c' 一并撤掉。
  // c: 'comment',
  b: 'table'
};

/**
 * 工具条分组：
 * 选择类（含 Scale）| 创建类（含编辑/擦除）| 关系与演示类
 */
export const TOOL_GROUPS: StudioToolId[][] = [
  ['select', 'scale', 'hand'],
  ['sticky', 'text', 'shape', 'table', 'pen', 'eraser'],
  // 评论入口已注释关闭：工具条上的评论按钮撤掉（StudioToolId 联合类型与 TOOL_ICONS 保持原样，
  // 画布上已有的评论钉仍能正常渲染，恢复时取消本行注释即可）。
  ['connector', 'frame', 'image', /* 'comment', */ 'laser']
];

/** 形状名。菜单 title 用，沿用 miro 的中文标签 */
export const SHAPE_LABELS: Record<ShapeTypeId, string> = {
  rect: '矩形',
  roundSquare: '圆角矩形',
  ellipse: '圆形',
  triangle: '三角形',
  diamond: '菱形',
  hexagon: '六边形',
  pentagon: '五边形',
  star: '星形',
  cross: '十字',
  arrowRight: '箭头',
  terminator: '起止框',
  parallelogram: '平行四边形',
  document: '文档',
  database: '数据库',
  callout: '对话气泡',
  cloud: '云',
  // 20260929-chenweihua（D3-3.17 形状快速预设）
  capsule: '胶囊',
  heart: '心形'
};

/** 形状图标。字面量约束同上；lucide 无绝对贴切图标的形状取近似形 */
export const SHAPE_ICONS: Record<ShapeTypeId, string> = {
  rect: 'i-lucide-square',
  roundSquare: 'i-lucide-square',
  ellipse: 'i-lucide-circle',
  triangle: 'i-lucide-play',
  diamond: 'i-lucide-diamond',
  hexagon: 'i-lucide-hexagon',
  pentagon: 'i-lucide-pentagon',
  star: 'i-lucide-star',
  cross: 'i-lucide-x',
  arrowRight: 'i-lucide-arrow-right',
  terminator: 'i-lucide-git-commit-horizontal',
  parallelogram: 'i-lucide-stretch-horizontal',
  document: 'i-lucide-file-text',
  database: 'i-lucide-database',
  callout: 'i-lucide-message-square',
  cloud: 'i-lucide-cloud',
  // 20260929-chenweihua（D3-3.17 形状快速预设）
  capsule: 'i-lucide-pill',
  heart: 'i-lucide-heart'
};

export const useToolStore = defineStore('studio-tool', () => {
  const tool = ref<StudioToolId>('select');
  /** 图形工具的子类型。默认矩形，与 miro 的 S.shape 初始值一致 */
  const shape = ref<ShapeTypeId>('rect');

  /** 切工具。shape 子类型保持不动 —— 再次按 R 回图形时沿用上次的形状 */
  function setTool(next: StudioToolId) {
    tool.value = next;
  }

  /** 只改当前形状子类型，不切换工具（菜单里点「当前已选中的形状」时用） */
  function setShape(next: ShapeTypeId) {
    shape.value = next;
  }

  /** 从形状菜单选形：切到图形工具并记下子类型（与 miro 的形状菜单行为一致） */
  function pickShape(next: ShapeTypeId) {
    shape.value = next;
    tool.value = 'shape';
  }

  function reset() {
    tool.value = 'select';
    shape.value = 'rect';
  }

  return { tool, shape, setTool, setShape, pickShape, reset };
});
