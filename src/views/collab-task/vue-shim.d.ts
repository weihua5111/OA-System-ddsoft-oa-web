/**
 * 仅为「纯 tsc 检查」提供 .vue 模块解析兜底（本项目的 vue-tsc/vite 均能正确处理 .vue）。
 * 不参与运行时逻辑。
 */
declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  const component: DefineComponent<Record<string, unknown>, Record<string, unknown>, unknown>;
  export default component;
}
