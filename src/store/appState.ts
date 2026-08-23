/**
 * 全局应用状态标志，用于防止组件卸载后更新
 * 独立文件避免循环依赖 (main.ts <-> App.vue)
 */
export const appState = {
  isUnmounted: false
};
