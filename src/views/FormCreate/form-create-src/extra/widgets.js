/**
 * 20261215-chenweihua：自研高阶组件的按需加载表（运行时渲染用）。
 *
 * 只含动态 import：流程详情页 FormCreateRenderer 通过 runtime-widgets.js 按 rule 里
 * 实际出现的 type 拉取对应 chunk，没用到的组件一个字节都不进包。
 *
 * key 必须与设计器 addComponent 的注册 id、rule.type 完全一致。
 */
export const EXTRA_WIDGET_LOADERS = {
  FcBarcode: () => import('./components/display.js').then(m => ({ default: m.FcBarcode })),
  FcQrcode: () => import('./components/display.js').then(m => ({ default: m.FcQrcode })),
  FcMarkdown: () => import('./components/display.js').then(m => ({ default: m.FcMarkdown })),
  FcAudio: () => import('./components/display.js').then(m => ({ default: m.FcAudio })),
  FcVideo: () => import('./components/display.js').then(m => ({ default: m.FcVideo })),
  FcIframe: () => import('./components/display.js').then(m => ({ default: m.FcIframe })),
  FcTooltip: () => import('./components/display.js').then(m => ({ default: m.FcTooltip })),
  FcDropdown: () => import('./components/display.js').then(m => ({ default: m.FcDropdown })),
  FcDescriptions: () => import('./components/display.js').then(m => ({ default: m.FcDescriptions })),
  FcAmount: () => import('./components/display.js').then(m => ({ default: m.FcAmount })),
  FcDuration: () => import('./components/display.js').then(m => ({ default: m.FcDuration })),
  FcChart: () => import('./components/chart.js').then(m => ({ default: m.FcChart })),
  FcMermaid: () => import('./components/chart.js').then(m => ({ default: m.FcMermaid })),
  FcFormula: () => import('./components/field.js').then(m => ({ default: m.FcFormula })),
  FcDataSelect: () => import('./components/field.js').then(m => ({ default: m.FcDataSelect })),
  FcDataTable: () => import('./components/field.js').then(m => ({ default: m.FcDataTable })),
  FcStepForm: () => import('./components/container.js').then(m => ({ default: m.FcStepForm })),
  FcStepPane: () => import('./components/container.js').then(m => ({ default: m.FcStepPane })),
  FcFormItem: () => import('./components/container.js').then(m => ({ default: m.FcFormItem })),
  FcSlotArea: () => import('./components/container.js').then(m => ({ default: m.FcSlotArea })),
  FcArea: () => import('./components/advanced.js').then(m => ({ default: m.FcArea })),
  FcLocation: () => import('./components/advanced.js').then(m => ({ default: m.FcLocation })),
  FcUnique: () => import('./components/advanced.js').then(m => ({ default: m.FcUnique })),
  FcEditTable: () => import('./components/advanced.js').then(m => ({ default: m.FcEditTable }))
};
