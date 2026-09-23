/**
 * 连线工具态路径类型（草稿预览与下一笔）。
 * 模块级会话态；编辑器单例。20260923-chenweihua
 */
import { type ConnectorRouteKind, readRouteKind } from './route';

let route: ConnectorRouteKind = 'straight';

export function getConnToolRoute(): ConnectorRouteKind {
  return route;
}

export function setConnToolRoute(next: unknown): void {
  route = readRouteKind(next);
}
