/**
 * 20261215-chenweihua：FcDesigner Pro 高阶组件自研实现 —— 入口。
 *
 * 设计器入口（form-create-src/index.js）静态引入本文件：
 *   - EXTRA_COMPONENTS：id → 组件，交给 addComponent 注册到 designerForm 与 formCreate；
 *   - EXTRA_DRAG_RULES：拖拽规则，由 config/index.js 并入 ruleList。
 *
 * 运行时按需加载走 extra/widgets.js（不引本文件，避免把重依赖拖进详情页 chunk）。
 */
import {
  FcAmount,
  FcArea,
  FcAudio,
  FcBarcode,
  FcChart,
  FcDataSelect,
  FcDataTable,
  FcDescriptions,
  FcDropdown,
  FcDuration,
  FcEditTable,
  FcFormItem,
  FcFormula,
  FcIframe,
  FcLocation,
  FcMarkdown,
  FcMermaid,
  FcQrcode,
  FcSlotArea,
  FcStepForm,
  FcStepPane,
  FcTooltip,
  FcUnique,
  FcVideo
} from './components';

export { EXTRA_DRAG_RULES } from './rules';
export { EXTRA_WIDGET_LOADERS } from './widgets';
export { installLinkage } from './linkage';

/** 组件注册 id 必须与 rule.type 一致 */
export const EXTRA_COMPONENTS = {
  FcBarcode,
  FcQrcode,
  FcMarkdown,
  FcAudio,
  FcVideo,
  FcIframe,
  FcTooltip,
  FcDropdown,
  FcDescriptions,
  FcAmount,
  FcDuration,
  FcChart,
  FcMermaid,
  FcFormula,
  FcDataSelect,
  FcDataTable,
  FcStepForm,
  FcStepPane,
  FcFormItem,
  FcSlotArea,
  FcArea,
  FcLocation,
  FcUnique,
  FcEditTable
};
