/**
 * 全局 .vue 文件模块声明。
 *
 * TypeScript（含 Volar）默认不会识别 `.vue` 单文件组件的导入，
 * 需要通过 `declare module '*.vue'` 告诉 TS 这些文件作为模块存在。
 *
 * 项目原有同名声明散落在子目录（src/test/types.ts、
 * src/views/collab-task/vue-shim.d.ts、src/views/design/types/shims-vue.d.ts），
 * 但 tsconfig 的 include 未显式覆盖所有子目录，且部分声明所在文件是带 import 的 .ts
 * 脚本（被视为模块而非全局声明），导致 `src/router/elegant/imports.ts` 等根级目录
 * 下的文件在 Volar/TSC 中报 "Cannot find module '@/views/xxx.vue'"。
 *
 * 放在 src/typings/ 根级可确保任何 tsconfig 模式（独立/单元/集成）都能命中。
 */
declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>;
  export default component;
}
