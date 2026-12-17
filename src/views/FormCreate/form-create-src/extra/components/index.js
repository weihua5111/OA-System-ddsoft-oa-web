/**
 * 20261215-chenweihua：自研高阶组件汇总导出（设计器入口静态注册用）。
 *
 * 运行时（流程详情页）不要引这份文件：它会把 jsbarcode / markdown-it / dompurify 等
 * 一起拖进详情页 chunk。按需加载走 extra/widgets.js。
 */
export {
  FcAudio,
  FcAmount,
  FcBarcode,
  FcDescriptions,
  FcDropdown,
  FcDuration,
  FcIframe,
  FcMarkdown,
  FcQrcode,
  FcTooltip,
  FcVideo
} from './display';
export { FcChart, FcMermaid } from './chart';
export { FcDataSelect, FcDataTable, FcFormula } from './field';
export { FcFormItem, FcSlotArea, FcStepForm, FcStepPane } from './container';
export { FcArea, FcEditTable, FcLocation, FcUnique } from './advanced';
