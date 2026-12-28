import { ref } from 'vue';

/**
 * 20261228-chenweihua：内控审计左侧栏收起状态（AuditSidebar 与 AuditTopbar 共享）。
 * 收起后侧栏不占列，展开按钮移入顶栏面包屑左侧；状态仅当前页内存态，默认展开。
 */
export const auditSideCollapsed = ref(false);

export function toggleAuditSidebar(): void {
  auditSideCollapsed.value = !auditSideCollapsed.value;
}

/**
 * 20261228-chenweihua：工作台任务栏（WorkspaceSidebar）收起状态，供中栏顶栏 WorkspaceCanvas 共用。
 * 收起后任务栏不占列，展开按钮嵌入中栏 header 的 h1 左侧；默认展开。
 */
export const wsSidebarCollapsed = ref(false);

export function toggleWsSidebar(): void {
  wsSidebarCollapsed.value = !wsSidebarCollapsed.value;
}
