/**
 * 独立访问页 path 名单（AUTO-GENERATED，请勿手工编辑）。
 *
 * 20261112-chenweihua：由 scripts/migrate-blank-to-base.mjs 从路由表的 meta.standalone 派生。
 *
 * 为什么还需要这份文件：绝大多数消费方都能直接读到路由 meta
 * （BaseLayout 用 route.meta.standalone，菜单点击用 router.resolve(path).meta.standalone），
 * 只有两处发生在「路由表还拿不到」的时刻，需要按 path 兜底：
 *   1. src/router/routes/builtin.ts 的 createRootRedirect —— 根路径 / 重定向到首页时决定是否补 _nav=1；
 *   2. src/store/modules/tab/shared.ts 的 initHomeTab fallback —— 冷启动首页标签尚未注册成路由。
 * 新增/删除独立访问页只改路由 meta，然后重跑迁移工具重建本文件；
 * 手工改动会被 scripts/check-blank-layout.mjs 的规则 4 判为与路由表不一致而拦住提交。
 */
export interface StandaloneRoute {
  /** vue 路由名（路由配置里的 name） */
  name: string;
  /** 访问路径（以 / 开头，含动态段时保留 :param 写法） */
  path: string;
}

export const STANDALONE_ROUTES: StandaloneRoute[] = [
  { name: 'affair-progress', path: '/affair-progress' },
  { name: 'customer-portal', path: '/customer-portal' },
  { name: 'file-editor', path: '/file-editor/:fileId' },
  { name: 'file-preview', path: '/file-preview' },
  { name: 'form-market_form-market', path: '/form-market/form-market' },
  { name: 'help-docs', path: '/help-docs' },
  { name: 'help-docs_category', path: '/help-docs/category/:id' },
  { name: 'help-docs_doc', path: '/help-docs/doc/:id' },
  { name: 'help-docs_records', path: '/help-docs/records' },
  { name: 'icon-generator', path: '/icon-generator' },
  { name: 'portal_carousel_blank', path: '/portal/portal/carousel' },
  { name: 'rili-calendar', path: '/rili-calendar' },
  { name: 'service-center', path: '/service-center' },
  { name: 'service-hall', path: '/service-hall' },
  { name: 'service-items', path: '/service-items' },
  { name: 'svc-app-admin', path: '/svc/app-admin' },
  { name: 'svc-backup', path: '/svc/backup' },
  { name: 'svc-basic', path: '/svc/basic' },
  { name: 'svc-basic-copy', path: '/svc/basic-copy' },
  { name: 'svc-bidding', path: '/svc/bidding' },
  { name: 'svc-classify', path: '/svc/classify' },
  { name: 'svc-config', path: '/svc/config' },
  { name: 'svc-dept', path: '/svc/dept' },
  { name: 'svc-dict', path: '/svc/dict' },
  { name: 'svc-formdesign', path: '/svc/formdesign' },
  { name: 'svc-login-settings', path: '/svc/login-settings' },
  { name: 'svc-menu', path: '/svc/menu' },
  { name: 'svc-monitor-heap', path: '/svc/monitor/heap' },
  { name: 'svc-monitor-operlog', path: '/svc/monitor/operlog' },
  { name: 'svc-monitor-performance', path: '/svc/monitor/performance' },
  { name: 'svc-monitor-redis-cache', path: '/svc/monitor/redis-cache' },
  { name: 'svc-monitor-redis-console', path: '/svc/monitor/redis-console' },
  { name: 'svc-monitor-resource-leak', path: '/svc/monitor/resource-leak' },
  { name: 'svc-monitor-thread', path: '/svc/monitor/thread' },
  { name: 'svc-monitor-websocket', path: '/svc/monitor/websocket' },
  { name: 'svc-post', path: '/svc/post' },
  { name: 'svc-role', path: '/svc/role' },
  { name: 'svc-user', path: '/svc/user' },
  { name: 'svc-workflow-definition', path: '/svc/workflow/definition' },
  { name: 'wecom', path: '/wecom' },
  { name: 'wecom-apps', path: '/wecom/apps' },
  { name: 'wecom-apps-standalone', path: '/wecom/apps-standalone' },
  { name: 'wecom-chat', path: '/wecom/chat' },
  { name: 'wecom-edit', path: '/wecom/edit' },
  { name: 'wecom-hall-id', path: '/wecom/hall/:id(\\d+)/:section(home|home-content|personal|mine)?' },
  { name: 'wecom-hall', path: '/wecom/hall/:section(home|home-content|personal|mine)?' },
  { name: 'wecom-services', path: '/wecom/services' },
  { name: 'wecom-services-config', path: '/wecom/services-config' },
  { name: 'wecom-training', path: '/wecom/training' },
  { name: 'wecom-workbench', path: '/wecom/workbench' },
  { name: 'workai', path: '/workai' },
  { name: 'workflow-business-table', path: '/workflow/business-table/:modelId' },
  { name: 'workflow_hall_config_preview', path: '/workflow/workflow/hall-config/preview' },
  { name: 'workflow_workflow_start', path: '/workflow/workflow/start' },
  { name: 'hr_workspace', path: 'workspace' }
];

/** 按路径判断（自动去掉查询参数与末尾斜杠） */
export function isStandalonePath(itemPath: string): boolean {
  const clean = String(itemPath).split('?')[0].replace(/\/+$/, '') || '/';
  return STANDALONE_ROUTES.some(item => item.path === clean);
}
