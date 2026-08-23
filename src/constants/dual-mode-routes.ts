/**
 * 20260816-独立访问页名单（唯一维护入口）
 *
 * 通用双模式规则（对所有路由生效，详见 base-layout/index.vue 的 isFullscreenContent）：
 *   - _full=1（菜单"新浏览器窗口"）→ 全屏；_nav=1（菜单"当前窗口/tab标签页"）→ 完整框架
 *   - 其余路由：直接访问（地址栏输入/外部链接，appNavActivated=false）→ 全屏；应用内导航 → 完整框架
 *
 * 本名单的作用（比通用规则更严格）：名单内的"独立访问页"（面向外部用户的门户/大厅/表单市场等）
 * 只要无 _nav 就一律全屏——**即使发生应用内导航（页内跳转）也保持全屏**，
 * 避免外部用户在门户页之间跳转时意外看到后台管理框架。
 *
 * 新增独立访问页时只需两步：
 *   1. 路由使用 layout.base 承载（见 router/routes/index.ts 的 customRoutes 或排除名单）
 *   2. 在下方 DUAL_MODE_ROUTES 数组中追加 { name, path } 一条记录（name 为 vue 路由名，path 为访问路径）
 *
 * 注意：name 用于 BaseLayout 按当前路由名判断；path 用于菜单点击时按路径匹配附加 _nav 参数，
 *      两者必须指向同一个路由，缺一会导致菜单打开或直接访问其中一种场景不生效。
 */
export interface DualModeRoute {
  /** vue 路由名（router 配置中的 name 字段） */
  name: string;
  /** 访问路径（以 / 开头，不含查询参数） */
  path: string;
}

export const DUAL_MODE_ROUTES: DualModeRoute[] = [
  { name: 'wecom-workbench', path: '/wecom/workbench' },
  { name: 'customer-portal', path: '/customer-portal' },
  { name: 'service-hall', path: '/service-hall' },
  { name: 'service-center', path: '/service-center' },
  { name: 'service-items', path: '/service-items' },
  { name: 'affair-progress', path: '/affair-progress' },
  { name: 'form-market_form-market', path: '/form-market/form-market' },
  // 20260817-WorkAi 企业级办公 Agent 平台（双模式：菜单带导航 / 直接访问全屏）
  { name: 'workai', path: '/workai' }
];

/** 按路由名快速判断（BaseLayout 使用） */
export const DUAL_MODE_ROUTE_NAMES = new Set(DUAL_MODE_ROUTES.map(item => item.name));

/** 按路径快速判断（菜单导航使用） */
export const DUAL_MODE_ROUTE_PATHS = new Set(DUAL_MODE_ROUTES.map(item => item.path));

/** 判断某个访问路径是否为双模式路由（自动去除查询参数与末尾斜杠） */
export function isDualModePath(path: string): boolean {
  const clean = String(path).split('?')[0].replace(/\/+$/, '') || '/';
  return DUAL_MODE_ROUTE_PATHS.has(clean);
}
