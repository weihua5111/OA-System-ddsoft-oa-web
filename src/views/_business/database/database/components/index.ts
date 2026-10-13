/**
 * 数据库管理模块 - 组件导出
 *
 * 20261013-chenweihua（FE4.6 / FE5.5）：
 * 原先这里只导出 3 个组件，且**未导出的组件仍被页面直接 import** ——
 * 也就是说这个文件并不是真正的统一出口，删组件时很容易漏改它，
 * 造成构建期「未解析模块」错误（清单里点名要处理的地方）。
 *
 * 现状保持不变：本仓所有页面都是直接路径 import（`../components/Xxx.vue`），
 * 这个 barrel 文件实际上没人用。之所以保留并补全，是为了：
 * 1. 让「有哪些组件」在一处可见，删除组件时能对照
 * 2. 外部模块（如 Agent D1 的 FormCreate）需要时可从这里取
 */
export { default as ConnectionForm } from './components/ConnectionForm.vue';
export { default as ResultTable } from './components/ResultTable.vue';
export { default as SqlEditor } from './components/SqlEditor.vue';
export { default as CodeMirrorSqlEditor } from './components/CodeMirrorSqlEditor.vue';
export { default as ObjectTree } from './components/ObjectTree.vue';
export { default as QueryTabs } from './components/QueryTabs.vue';
export { default as TableDesigner } from './components/TableDesigner.vue';
export { default as ImportExportDialog } from './components/ImportExportDialog.vue';
export { default as DataImportDialog } from './components/DataImportDialog.vue';
export { default as BackupDialog } from './components/BackupDialog.vue';
export { default as EditableDataTable } from './components/EditableDataTable.vue';
export { default as SqlPreviewDialog } from './components/SqlPreviewDialog.vue';
export { default as ResultTruncatedAlert } from './components/ResultTruncatedAlert.vue';
export { default as ResultExportBar } from './components/ResultExportBar.vue';
// 20261013-chenweihua（F4.2）：DDL 查看。拆成 Dialog(壳) + Body(内容体)，
// 因为 NModal 会 Teleport 内容，测试里 stub 掉它会导致内容一起消失。
export { default as DdlViewerDialog } from './components/DdlViewerDialog.vue';
export { default as DdlViewerBody } from './components/DdlViewerBody.vue';

// 🔴 FE4.6 已删除（后端无对应 Controller，页面入口也已一并移除）：
//   SavedQueryDialog.vue      → /database/saved-query/*
//   ReportDialog.vue          → /database/report*
//   ScheduledTaskDialog.vue   → /database/schedule/*
//   ServerMonitorDialog.vue   → /database/monitor/*
//   UserManagerDialog.vue     → /database/user/*（且属数据库用户管理，方案明确不做）
