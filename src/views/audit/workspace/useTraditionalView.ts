/**
 * 20261228-AUDIT-100：工作台 ↔ 全部 AI 页面目录 / 返回工作台（全页面 AI 原生）。
 * 20261228-AUDIT-FALLBACK：新增 goTraditionalFallback，进入显式 /audit/traditional/** 传统兜底视图。
 */
import { useRoute, useRouter } from 'vue-router';
import { isTraditionalPath, traditionalTargetForCurrentRoute } from '../traditional/fallback';
import { openAllTools } from './tools-bus';

export function useTraditionalView() {
  const route = useRoute();
  const router = useRouter();

  function isWorkspaceRoute(): boolean {
    return route.path === '/audit/workspace' || route.name === 'audit_workspace';
  }

  function goTraditional() {
    // 旧函数名保留供顶栏「全部 AI 页面」复用：语义为打开「全部 AI 页面」目录，不改变顶部切换含义
    openAllTools();
  }

  /**
   * 显式传统视图（兜底）：仅在非 traditional 路径时，按当前路由上下文跳转
   * （/audit/workspace、/audit、/audit/ → /audit/traditional 目录；
   * /audit/<rel> → /audit/traditional/<rel>）。不写 localStorage 视图偏好。
   */
  function goTraditionalFallback() {
    if (isTraditionalPath(route.path)) return;
    const target = traditionalTargetForCurrentRoute(route.path);
    router.push(target).catch(() => undefined);
  }

  function goWorkspace() {
    if (!isWorkspaceRoute()) {
      router.push('/audit/workspace').catch(() => undefined);
    }
  }

  return { isWorkspaceRoute, goTraditional, goTraditionalFallback, goWorkspace };
}
