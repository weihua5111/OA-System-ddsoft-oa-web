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
export { default as FcCkeditor } from './Ckeditor.vue';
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
  ckeditor: 'FcCkeditor',
  // 20260629-陈伟华-新增：专业编辑器 type → 组件名 映射
  umoEditor: 'FcUmoEditor',
  tiptap: 'FcTiptap',
};
