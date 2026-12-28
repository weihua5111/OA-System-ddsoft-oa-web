/**
 * 20261227-chenweihua：AUDIT AI-NATIVE 4.0 W4 受控生成式界面（Blocks）统一出口。
 * W5 workspace 只允许从本入口引入 AuditBlockRenderer 与类型/契约，不直接深链 renderer 文件。
 */
export { default as AuditBlockRenderer } from './AuditBlockRenderer.vue';

// 冻结协议类型（types.ts 由 Organizer 冻结，仅 re-export）
export * from './types';

// W4 事件载荷契约
export * from './contracts';

// 静态注册表与元数据（仅元数据/测试用途；渲染走 AuditBlockRenderer 显式分发）
export { BLOCK_RENDERERS, BLOCK_META, getBlockMeta, isKnownBlockType } from './registry';
export type { BlockMeta } from './registry';

// 块 chrome 国际化
export { BLOCK_MESSAGES, getBlockMessages, formatBlockMessage } from './i18n';
export type { BlockLocale, BlockMessages } from './i18n';

// 纯展示工具与安全导出（供 workspace/测试复用）
export {
  formatKpiValue,
  formatKpiTitle,
  formatTableCell,
  objectTypeName,
  sourceRefText,
  sourceRefCaliber,
  riskLevelMeta,
  evidenceStatusMeta,
  normalizeApprovalState,
  approvalStateLabel,
  isTerminalApprovalState,
  safeFileName,
  draftToPlainText
} from './block-utils';
export {
  escapeHtml,
  csvCell,
  downloadBlob,
  buildDraftCsv,
  buildDraftWordHtml,
  exportDraftCsv,
  exportDraftWord,
  printDraft,
  draftPlainText
} from './export';

// 各 renderer 组件（便于单元测试与按需引用；运行时渲染由 AuditBlockRenderer 统一分发）
export { default as KpiGridBlock } from './renderers/KpiGridBlock.vue';
export { default as DataTableBlock } from './renderers/DataTableBlock.vue';
export { default as ChartBlock } from './renderers/ChartBlock.vue';
export { default as ObjectCardsBlock } from './renderers/ObjectCardsBlock.vue';
export { default as RiskListBlock } from './renderers/RiskListBlock.vue';
export { default as EvidenceChecklistBlock } from './renderers/EvidenceChecklistBlock.vue';
export { default as DraftDocumentBlock } from './renderers/DraftDocumentBlock.vue';
export { default as ApprovalCardBlock } from './renderers/ApprovalCardBlock.vue';
export { default as TimelineBlock } from './renderers/TimelineBlock.vue';
export { default as NoticeBlock } from './renderers/NoticeBlock.vue';
export { default as NextActionsBlock } from './renderers/NextActionsBlock.vue';
export { default as UnknownBlockFallback } from './renderers/UnknownBlockFallback.vue';
