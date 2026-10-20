/**
 * FormCreate 表单设计器内置组件索引
 * 移植自 component/index.js (Vue 2)
 * 20260528-改造为 TypeScript
 */

// 内置组件导出
export { default as FcOpinion } from './Opinion.vue';
export { default as FcDynamic } from './Dynamic.vue';
export { default as FcMacroinput } from './Macroinput.vue';
export { default as FcTyeditor } from './Tyeditor.vue';
// 20261019-安全整改：原 FcCkeditor（CKEditor 5 Decoupled 构建包）已删除——
//   SEC-16-04（P1）：CKEditor 5 全家族 GPL-2.0-or-later / 商业双授权；
//   SEC-12-06（P2）：CVE-2025-58064 / CVE-2026-28343 两个编辑器内 XSS。
// 统一改用 FcRichTextEditor（tiptap 3.32.0 / MIT，GHSA-cp6q-959q-f8rh 修复线之上）。
export { default as FcRichTextEditor } from './RichTextEditor.vue';
// 20260629-陈伟华-新增：专业编辑器（Umo Editor）运行时壳子组件
// 与其他 FcXxx 命名风格一致；Umo Editor 主包通过 @umoteam/editor 引用（已在 package.json 中）
export { default as FcUmoEditor } from './FcUmoEditor.vue';
export { default as FcTiptap } from './Tiptap.vue';

// 配置组件
export { default as WidgetConfig } from './WidgetConfig.vue';

// 组件名称映射表 - 用于动态组件渲染
export const componentNameMap: Record<string, string> = {
  opinion: 'FcOpinion',
  dynamic: 'FcDynamic',
  macroinput: 'FcMacroinput',
  tyeditor: 'FcTyeditor',
  // 20261019-安全整改：richTextEditor 为新字段类型键；ckeditor 保留为兼容别名
  // （存量表单 JSON 可能存该值），两者同指向 FcRichTextEditor。
  // 原 ckeditor → FcCkeditor 已删除：CKEditor 5 为 GPL-2.0+ 双授权（SEC-16-04，P1）
  // 且带粘贴型 XSS（SEC-12-06，P2），见 docs/20261018-安全审计报告.md §12-B 整改项 #38。
  richTextEditor: 'FcRichTextEditor',
  ckeditor: 'FcRichTextEditor',
  // 20260629-陈伟华-新增：专业编辑器 type → 组件名 映射
  umoEditor: 'FcUmoEditor',
  tiptap: 'FcTiptap'
};
