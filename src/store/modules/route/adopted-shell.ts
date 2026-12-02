import type { ElegantConstRoute } from '@elegant-router/types';

/**
 * dynamic 模式采纳后端菜单到常量外壳时的合并规则。
 * 采纳分支不走 parseRouter，须自行还原后端 visible=1 → hidden=true 的隐藏语义；
 * 标题/图标等以后端菜单为准，constant 标记与隐藏语义由前端接管。
 */
export function mergeAdoptedShellRoute(shell: ElegantConstRoute, route: ElegantConstRoute): ElegantConstRoute {
  const hidden = (route as { hidden?: boolean }).hidden === true;
  return {
    ...shell,
    meta: { ...shell.meta, ...route.meta, constant: true, hideInMenu: hidden } as NonNullable<ElegantConstRoute['meta']>
  };
}
