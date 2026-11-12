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
  // 20261101-政务服务大厅（默认大厅与配置实例页）改为框架布局：菜单【tab标签页/当前窗口】
  // 打开时带 _nav=1 → 应用框架 + 顶部多页签标签栏；地址栏直接访问、大厅内不带 _nav 的跳转
  // 仍按名单全屏，外部用户的观感与改造前一致。
  // 实例页路径含动态段（/wecom/hall/:id），按路径精确匹配不到，故下方判定以路由名为准。
  { name: 'wecom-hall', path: '/wecom/hall' },
  { name: 'wecom-hall-id', path: '/wecom/hall/:id' },
  { name: 'customer-portal', path: '/customer-portal' },
  { name: 'service-hall', path: '/service-hall' },
  { name: 'service-center', path: '/service-center' },
  { name: 'service-items', path: '/service-items' },
  { name: 'affair-progress', path: '/affair-progress' },
  { name: 'form-market_form-market', path: '/form-market/form-market' },
  // 使用帮助预览页：从发起页「在线办理」跳过来属于应用内导航，不进名单就会套上
  // 后台左侧菜单 + 顶部标签栏，内容区被挤窄、无法铺满屏幕宽度。按独立访问页处理后，
  // 直接访问、配置页预览按钮新窗口、发起页跳转三种进入方式都是全屏铺满。
  { name: 'workflow_hall_config_preview', path: '/workflow/workflow/hall-config/preview' },
  // 20260817-WorkAi 企业级办公 Agent 平台（双模式：菜单带导航 / 直接访问全屏）
  { name: 'workai', path: '/workai' },
  // 20261109-chenweihua：办公管理（应用独立页）改为框架布局承载。
  // 菜单「办公管理」的打开方式是 tab标签页，必须能在顶部标签栏内打开；
  // 地址栏直连、外部入口不带 _nav 时仍按独立访问页全屏，观感与改造前一致。
  { name: 'wecom-apps-standalone', path: '/wecom/apps-standalone' },
  // 20261109-chenweihua：服务页后台配置同理，菜单「后台服务配置」配的是 tab标签页。
  { name: 'wecom-services-config', path: '/wecom/services-config' },
  // 20261112-chenweihua：消息（与 /wecom 同一个 view.wecom，页内 hideSideNav 撤掉左侧导航）。
  // 必须进名单：菜单里这条的打开方式要选【tab标签页】，而名单就是「补 _nav=1」的唯一开关 ——
  // 不登记的话菜单点击拿不到 _nav，BaseLayout 又按「独立访问页」判全屏，顶部标签栏整块不渲染。
  // 地址栏直连 / 新窗口（无 _nav）仍是全屏纯聊天，观感与 /wecom 一致。
  { name: 'wecom-chat', path: '/wecom/chat' }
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
