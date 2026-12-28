/**
 * 20261228-AUDIT-100：「全部 AI 页面」目录抽屉全局开关。
 * 主侧栏（AuditSidebar）与工作台侧栏（WorkspaceSidebar）共用同一个抽屉实例，
 * 抽屉挂载在 audit-shell 内，保证全壳层可用。
 */
import { ref } from 'vue';

export const allToolsOpen = ref(false);

export function openAllTools(): void {
  allToolsOpen.value = true;
}

export function closeAllTools(): void {
  allToolsOpen.value = false;
}

export function toggleAllTools(): void {
  allToolsOpen.value = !allToolsOpen.value;
}
