/**
 * 20261228-AUDIT-100：工作台 ↔ 全部 AI 页面目录 / 返回工作台（全页面 AI 原生）。
 */
import { useRoute, useRouter } from 'vue-router';
import { openAllTools } from './tools-bus';

export function useTraditionalView() {
  const route = useRoute();
  const router = useRouter();

  function isWorkspaceRoute(): boolean {
    return route.path === '/audit/workspace' || route.name === 'audit_workspace';
  }

  function goTraditional() {
    // 旧函数名保留供顶栏/兜底条复用：语义已更新为打开「全部 AI 页面」目录
    openAllTools();
  }

  function goWorkspace() {
    if (!isWorkspaceRoute()) {
      router.push('/audit/workspace').catch(() => undefined);
    }
  }

  return { isWorkspaceRoute, goTraditional, goWorkspace };
}
