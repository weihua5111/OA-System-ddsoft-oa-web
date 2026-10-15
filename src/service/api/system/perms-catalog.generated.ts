/**
 * 按钮权限目录（自动生成，请勿手改）。
 *
 * 由 `node scripts/scan-perms.mjs` 生成，数据源与 docs/generated/perms-catalog.json 一致。
 * 用途：角色授权弹框把「代码里有、sys_menu 里没有」的权限点渲染为灰色虚拟 F 节点。
 * 规范见 docs/20261015-按钮权限开发规范.md；改动请重跑扫描脚本，不要直接编辑本文件。
 * 生成时间：2026-10-15T09:58:17.074Z
 */

/** 页面代码里实际使用到的按钮权限点 */
export interface PagePermEntry {
  /** 页面路由名，用于与 sys_menu.route_name 对接 */
  routeName: string;
  /** 页面路由路径，仅用于人工核对 */
  path: string;
  /** 页面入口文件，仅用于人工核对 */
  file: string;
  /** 该页面按钮权限点，按 code 字典序 */
  perms: Array<{ code: string; name: string | null }>;
}

/** 路由名 -> 该页面代码里的按钮权限点。仅收录有按钮的路由。 */
export const PAGE_PERMS: PagePermEntry[] = [
  {
    routeName: 'app-classify',
    path: '/app-classify',
    file: 'src/views/_business/app-classify/index.vue',
    perms: [
      { code: 'system:appClassify:add', name: null },
      { code: 'system:appClassify:edit', name: null },
      { code: 'system:appClassify:list', name: null },
      { code: 'system:appClassify:remove', name: null }
    ]
  },
  {
    routeName: 'basic-settings-copy',
    path: '/basic-settings-copy',
    file: 'src/views/_common/basic-settings-copy/index.vue',
    perms: [
      { code: 'monitor:online:forceLogout', name: null },
      { code: 'monitor:operlog:export', name: null },
      { code: 'monitor:operlog:remove', name: null }
    ]
  },
  {
    routeName: 'cms_cms_article',
    path: '/cms/cms/article',
    file: 'src/views/_business/cms/cms/article/index.vue',
    perms: [
      { code: 'cms:article:add', name: null },
      { code: 'cms:article:edit', name: null },
      { code: 'cms:article:query', name: null },
      { code: 'cms:article:remove', name: null }
    ]
  },
  {
    routeName: 'cms_cms_beian',
    path: '/cms/cms/beian',
    file: 'src/views/_business/cms/cms/beian/index.vue',
    perms: [
      { code: 'cms:beian:add', name: null },
      { code: 'cms:beian:edit', name: null },
      { code: 'cms:beian:remove', name: null }
    ]
  },
  {
    routeName: 'cms_cms_carousel',
    path: '/cms/cms/carousel',
    file: 'src/views/_business/cms/cms/carousel/index.vue',
    perms: [
      { code: 'cms:carousel:add', name: null },
      { code: 'cms:carousel:edit', name: null },
      { code: 'cms:carousel:remove', name: null }
    ]
  },
  {
    routeName: 'cms_cms_category',
    path: '/cms/cms/category',
    file: 'src/views/_business/cms/cms/category/index.vue',
    perms: [
      { code: 'cms:category:add', name: null },
      { code: 'cms:category:edit', name: null },
      { code: 'cms:category:remove', name: null }
    ]
  },
  {
    routeName: 'cms_cms_domain',
    path: '/cms/cms/domain',
    file: 'src/views/_business/cms/cms/domain/index.vue',
    perms: [
      { code: 'cms:domain:add', name: null },
      { code: 'cms:domain:edit', name: null },
      { code: 'cms:domain:remove', name: null },
      { code: 'cms:domain:verify', name: null }
    ]
  },
  {
    routeName: 'cms_cms_friendship-link',
    path: '/cms/cms/friendship-link',
    file: 'src/views/_business/cms/cms/friendship-link/index.vue',
    perms: [
      { code: 'cms:friendshipLink:add', name: null },
      { code: 'cms:friendshipLink:audit', name: null },
      { code: 'cms:friendshipLink:edit', name: null },
      { code: 'cms:friendshipLink:remove', name: null }
    ]
  },
  {
    routeName: 'cms_cms_guestbook',
    path: '/cms/cms/guestbook',
    file: 'src/views/_business/cms/cms/guestbook/index.vue',
    perms: [
      { code: 'cms:guestbook:audit', name: null },
      { code: 'cms:guestbook:query', name: null },
      { code: 'cms:guestbook:reply', name: null }
    ]
  },
  {
    routeName: 'cms_cms_link',
    path: '/cms/cms/link',
    file: 'src/views/_business/cms/cms/link/index.vue',
    perms: [
      { code: 'cms:link:add', name: null },
      { code: 'cms:link:edit', name: null },
      { code: 'cms:link:remove', name: null }
    ]
  },
  {
    routeName: 'cms_cms_message',
    path: '/cms/cms/message',
    file: 'src/views/_business/cms/cms/message/index.vue',
    perms: [
      { code: 'cms:message:audit', name: null },
      { code: 'cms:message:remove', name: null },
      { code: 'cms:message:reply', name: null },
      { code: 'cms:message:view', name: null }
    ]
  },
  {
    routeName: 'cms_cms_partner',
    path: '/cms/cms/partner',
    file: 'src/views/_business/cms/cms/partner/index.vue',
    perms: [
      { code: 'cms:partner:add', name: null },
      { code: 'cms:partner:edit', name: null },
      { code: 'cms:partner:remove', name: null }
    ]
  },
  {
    routeName: 'cms_cms_seo',
    path: '/cms/cms/seo',
    file: 'src/views/_business/cms/cms/seo/index.vue',
    perms: [
      { code: 'cms:seo:add', name: null },
      { code: 'cms:seo:edit', name: null },
      { code: 'cms:seo:remove', name: null }
    ]
  },
  {
    routeName: 'cms_cms_site',
    path: '/cms/cms/site',
    file: 'src/views/_business/cms/cms/site/index.vue',
    perms: [
      { code: 'cms:site:add', name: null },
      { code: 'cms:site:edit', name: null },
      { code: 'cms:site:remove', name: null }
    ]
  },
  {
    routeName: 'demo_demo',
    path: '/demo/demo',
    file: 'src/views/_common/demo/demo_m/demo/index.vue',
    perms: [
      { code: 'demo:demo:add', name: null },
      { code: 'demo:demo:edit', name: null },
      { code: 'demo:demo:export', name: null },
      { code: 'demo:demo:remove', name: null }
    ]
  },
  {
    routeName: 'demo_demo_m_demo',
    path: '/demo/demo/m/demo',
    file: 'src/views/_common/demo/demo_m/demo/index.vue',
    perms: [
      { code: 'demo:demo:add', name: null },
      { code: 'demo:demo:edit', name: null },
      { code: 'demo:demo:export', name: null },
      { code: 'demo:demo:remove', name: null }
    ]
  },
  {
    routeName: 'demo_demo_m_tree',
    path: '/demo/demo/m/tree',
    file: 'src/views/_common/demo/demo_m/tree/index.vue',
    perms: [
      { code: 'demo:tree:add', name: null },
      { code: 'demo:tree:edit', name: null },
      { code: 'demo:tree:remove', name: null }
    ]
  },
  {
    routeName: 'monitor_monitor_m_online',
    path: '/monitor/monitor/m/online',
    file: 'src/views/_common/monitor/monitor_m/online/index.vue',
    perms: [
      { code: 'monitor:logininfor:export', name: null },
      { code: 'monitor:logininfor:remove', name: null },
      { code: 'monitor:online:forceLogout', name: null }
    ]
  },
  {
    routeName: 'monitor_monitor_m_operlog',
    path: '/monitor/monitor/m/operlog',
    file: 'src/views/_common/monitor/monitor_m/operlog/index.vue',
    perms: [
      { code: 'monitor:operlog:export', name: null },
      { code: 'monitor:operlog:remove', name: null }
    ]
  },
  {
    routeName: 'monitor_monitor_m_scheduler',
    path: '/monitor/monitor/m/scheduler',
    file: 'src/views/_common/monitor/monitor_m/scheduler/index.vue',
    perms: [
      { code: 'monitor:scheduler:add', name: null },
      { code: 'monitor:scheduler:delete', name: null },
      { code: 'monitor:scheduler:edit', name: null },
      { code: 'monitor:scheduler:execute', name: null },
      { code: 'monitor:scheduler:export', name: null },
      { code: 'monitor:scheduler:log:clean', name: null },
      { code: 'monitor:scheduler:log:delete', name: null },
      { code: 'monitor:scheduler:log:export', name: null },
      { code: 'monitor:scheduler:log:view', name: null },
      { code: 'monitor:scheduler:pause', name: null },
      { code: 'monitor:scheduler:resume', name: null },
      { code: 'monitor:scheduler:statistic', name: null }
    ]
  },
  {
    routeName: 'monitor_monitor_m_websocket',
    path: '/monitor/monitor/m/websocket',
    file: 'src/views/_common/monitor/monitor_m/websocket/index.vue',
    perms: [{ code: 'monitor:online:forceLogout', name: null }]
  },
  {
    routeName: 'role_role',
    path: '/role/role',
    file: 'src/views/_business/role/role/index.vue',
    perms: [
      { code: 'system:role:add', name: '新增角色' },
      { code: 'system:role:edit', name: '修改角色' },
      { code: 'system:role:export', name: '导出角色' },
      { code: 'system:role:query', name: '角色查询' },
      { code: 'system:role:remove', name: '删除角色' }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_client',
    path: '/system/system/temp/migrate/client',
    file: 'src/views/_common/system/system_temp_migrate/client/index.vue',
    perms: [
      { code: 'system:client:add', name: null },
      { code: 'system:client:edit', name: null },
      { code: 'system:client:export', name: null },
      { code: 'system:client:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_config',
    path: '/system/system/temp/migrate/config',
    file: 'src/views/_common/system/system_temp_migrate/config/index.vue',
    perms: [
      { code: 'system:config:add', name: null },
      { code: 'system:config:edit', name: null },
      { code: 'system:config:export', name: null },
      { code: 'system:config:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_context-menu',
    path: '/system/system/temp/migrate/context-menu',
    file: 'src/views/_common/system/system_temp_migrate/context-menu/index.vue',
    perms: [
      { code: 'system:contextMenu:add', name: null },
      { code: 'system:contextMenu:edit', name: null },
      { code: 'system:contextMenu:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_dept',
    path: '/system/system/temp/migrate/dept',
    file: 'src/views/_common/system/system_temp_migrate/dept/index.vue',
    perms: [
      { code: 'system:dept:add', name: null },
      { code: 'system:dept:edit', name: null },
      { code: 'system:dept:import', name: null },
      { code: 'system:dept:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_dict',
    path: '/system/system/temp/migrate/dict',
    file: 'src/views/_common/system/system_temp_migrate/dict/index.vue',
    perms: [
      { code: 'system:dict:add', name: null },
      { code: 'system:dict:edit', name: null },
      { code: 'system:dict:export', name: null },
      { code: 'system:dict:remove', name: null },
      { code: 'system:user:add', name: null },
      { code: 'system:user:export', name: null },
      { code: 'system:user:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_menu',
    path: '/system/system/temp/migrate/menu',
    file: 'src/views/_common/system/system_temp_migrate/menu/index.vue',
    perms: [
      { code: 'system:menu:add', name: null },
      { code: 'system:menu:edit', name: null },
      { code: 'system:menu:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_menu-type',
    path: '/system/system/temp/migrate/menu-type',
    file: 'src/views/_common/system/system_temp_migrate/menu-type/index.vue',
    perms: [
      { code: 'system:menuType:add', name: null },
      { code: 'system:menuType:copy', name: null },
      { code: 'system:menuType:edit', name: null },
      { code: 'system:menuType:remove', name: null },
      { code: 'system:menuType:setDefault', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_notice',
    path: '/system/system/temp/migrate/notice',
    file: 'src/views/_common/system/system_temp_migrate/notice/index.vue',
    perms: [
      { code: 'system:notice:add', name: null },
      { code: 'system:notice:edit', name: null },
      { code: 'system:notice:query', name: null },
      { code: 'system:notice:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_oss',
    path: '/system/system/temp/migrate/oss',
    file: 'src/views/_common/system/system_temp_migrate/oss/index.vue',
    perms: [
      { code: 'system:oss:delete', name: null },
      { code: 'system:oss:download', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_oss-config',
    path: '/system/system/temp/migrate/oss-config',
    file: 'src/views/_common/system/system_temp_migrate/oss-config/index.vue',
    perms: [
      { code: 'system:ossConfig:add', name: null },
      { code: 'system:ossConfig:edit', name: null },
      { code: 'system:ossConfig:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_post',
    path: '/system/system/temp/migrate/post',
    file: 'src/views/_common/system/system_temp_migrate/post/index.vue',
    perms: [
      { code: 'system:post:add', name: null },
      { code: 'system:post:edit', name: null },
      { code: 'system:post:export', name: null },
      { code: 'system:post:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_role',
    path: '/system/system/temp/migrate/role',
    file: 'src/views/_common/system/system_temp_migrate/role/index.vue',
    perms: [
      { code: 'system:role:add', name: null },
      { code: 'system:role:edit', name: null },
      { code: 'system:role:export', name: null },
      { code: 'system:role:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_tenant',
    path: '/system/system/temp/migrate/tenant',
    file: 'src/views/_common/system/system_temp_migrate/tenant/index.vue',
    perms: [
      { code: 'system:tenant:add', name: null },
      { code: 'system:tenant:delete', name: null },
      { code: 'system:tenant:edit', name: null },
      { code: 'system:tenant:export', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_tenant-package',
    path: '/system/system/temp/migrate/tenant-package',
    file: 'src/views/_common/system/system_temp_migrate/tenant-package/index.vue',
    perms: [
      { code: 'system:tenantPackage:add', name: null },
      { code: 'system:tenantPackage:edit', name: null },
      { code: 'system:tenantPackage:export', name: null },
      { code: 'system:tenantPackage:remove', name: null }
    ]
  },
  {
    routeName: 'system_system_temp_migrate_user',
    path: '/system/system/temp/migrate/user',
    file: 'src/views/_common/system/system_temp_migrate/user/index.vue',
    perms: [
      { code: 'system:user:add', name: null },
      { code: 'system:user:edit', name: null },
      { code: 'system:user:export', name: null },
      { code: 'system:user:import', name: null },
      { code: 'system:user:remove', name: null },
      { code: 'system:user:resetPwd', name: null }
    ]
  },
  {
    routeName: 'system-design',
    path: '/system-design',
    file: 'src/views/_business/system-design/index.vue',
    perms: [
      { code: 'system:systemDesign:add', name: null },
      { code: 'system:systemDesign:edit', name: null },
      { code: 'system:systemDesign:remove', name: null }
    ]
  },
  {
    routeName: 'tool_tool_gen',
    path: '/tool/tool/gen',
    file: 'src/views/_business/tool/tool/gen/index.vue',
    perms: [
      { code: 'tool:gen:delete', name: null },
      { code: 'tool:gen:edit', name: null },
      { code: 'tool:gen:genCode', name: null },
      { code: 'tool:gen:preview', name: null },
      { code: 'tool:gen:refresh', name: null }
    ]
  },
  {
    routeName: 'tools_tools_dictionary',
    path: '/tools/tools/dictionary',
    file: 'src/views/_business/tools/tools/dictionary/index.vue',
    perms: [
      { code: 'system:dict:add', name: '新增字典' },
      { code: 'system:dict:edit', name: '修改字典' },
      { code: 'system:dict:export', name: '导出字典' },
      { code: 'system:dict:query', name: '字典查询' },
      { code: 'system:dict:remove', name: '删除字典' }
    ]
  },
  {
    routeName: 'user',
    path: '/user',
    file: 'src/views/_business/user/index.vue',
    perms: [
      { code: 'system:user:add', name: '新增用户' },
      { code: 'system:user:edit', name: '修改用户' },
      { code: 'system:user:export', name: '导出用户' },
      { code: 'system:user:import', name: '导入用户' },
      { code: 'system:user:query', name: '用户查询' },
      { code: 'system:user:remove', name: '删除用户' },
      { code: 'system:user:resetPwd', name: '重置密码' }
    ]
  }
];

/** 路由名 -> 该页面的按钮权限点（便于按 route_name 直接查） */
export const PAGE_PERMS_BY_ROUTE: Record<string, PagePermEntry> = PAGE_PERMS.reduce(
  (acc, cur) => {
    acc[cur.routeName] = cur;
    return acc;
  },
  {} as Record<string, PagePermEntry>
);
