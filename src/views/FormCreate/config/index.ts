/**
 * FormCreate 表单设计器配置组件索引
 * 移植自 config/index.js (Vue 2)
 * 20260528-改造为 TypeScript
 */

// 配置组件导出 - 这些组件在 Vue 3 中可以直接导入使用
export { default as Array } from './array.vue';
export { default as Calculate } from './calculate.vue';
export { default as Cascader } from './cascader.vue';
export { default as Checkbox } from './checkbox.vue';
export { default as Color } from './color.vue';
export { default as Date } from './date.vue';
export { default as Dynamic } from './dynamic.vue';
export { default as Group } from './group.vue';
export { default as Input } from './input.vue';
export { default as macroinput } from './macroinput.vue';
export { default as Map } from './map.vue';
export { default as Number } from './number.vue';
export { default as Radio } from './radio.vue';
export { default as Rate } from './rate.vue';
export { default as Reportvalue } from './reportvalue.vue';
export { default as Select } from './select.vue';
export { default as Slider } from './slider.vue';
export { default as Switch } from './switch.vue';
export { default as Tabs } from './tabs.vue';
export { default as Textarea } from './textarea.vue';
export { default as Tree } from './tree.vue';
export { default as UEditor } from './ueditor.vue';
export { default as TyEditor } from './tyeditor.vue';
// 20261019-安全整改：原 CkEditor（./ckeditor.vue，CKEditor 5 配置面板）已删除，
// 更名为 RichTextEditor（面板内容本就与具体编辑器无关）。字段类型键 ckeditor（兼容）/ richTextEditor（新）。
export { default as RichTextEditor } from './richText.vue';
export { default as Tiptap } from './tiptap.vue';
// 20260629-陈伟华-新增：专业编辑器（Umo Editor）配置面板
export { default as UmoEditor } from './umo.vue';
export { default as Upload } from './upload.vue';
export { default as Title } from './title.vue';
export { default as Font } from './font.vue';
export { default as userselector } from './userSelector.vue';
export { default as DeptSelector } from './deptSelector.vue';
export { default as Opinion } from './opinion.vue';
export { default as ElDivider } from './elDivider.vue';
export { default as ShowHidden } from './showHidden.vue';

// 组件名称映射表 - 用于动态组件渲染
export const componentNameMap: Record<string, string> = {
  input: 'Input',
  textarea: 'Textarea',
  number: 'Number',
  dynamic: 'Dynamic',
  switch: 'Switch',
  rate: 'Rate',
  slider: 'Slider',
  color: 'Color',
  radio: 'Radio',
  checkbox: 'Checkbox',
  select: 'Select',
  cascader: 'Cascader',
  tree: 'Tree',
  date: 'Date',
  ueditor: 'UEditor',
  tyeditor: 'TyEditor',
  // 20261019-安全整改：ckeditor 键保留兼容存量表单 JSON，与 richTextEditor 同指 RichTextEditor 面板。
  richTextEditor: 'RichTextEditor',
  ckeditor: 'RichTextEditor',
  tiptap: 'Tiptap',
  // 20260629-陈伟华-新增：专业编辑器 type → 配置组件名 映射（用于右侧属性面板动态渲染）
  umoEditor: 'UmoEditor',
  upload: 'Upload',
  map: 'Map',
  group: 'Group',
  array: 'Array',
  tabs: 'Tabs',
  calculate: 'Calculate',
  macroinput: 'macroinput',
  reportvalue: 'Reportvalue',
  title: 'Title',
  font: 'Font',
  userselector: 'userselector',
  userselector: 'userselector',
  deptSelector: 'DeptSelector',
  opinion: 'Opinion',
  elDivider: 'ElDivider',
  showHidden: 'ShowHidden'
};
