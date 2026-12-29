import type { CustomRoute, ElegantConstRoute, ElegantRoute } from '@elegant-router/types';
import { extendedViews } from '@/store/modules/route/extended-views';
import { generatedRoutes } from '../elegant/routes';
import { layouts, views } from '../elegant/imports';
import { transformElegantRoutesToVueRoutes } from '../elegant/transform';
import { AUDIT_TRADITIONAL_ROUTES } from './audit-traditional-routes';
import { EXPENSE_CONTROL_ROUTES } from './expense-control-routes';

/**
 * Get auth vue routes
 *
 * @param routes Elegant routes
 */
// 20260328-ChenWeihua: getAuthVueRoutes only passes `views` from imports.ts.
// design-entry_* routes are already registered in elegant-router generated `views`.
// No need to merge designEntryViews separately.
//
// 20260809-ChenWeihua-Fix: 必须把 extendedViews 合并进去！
// 原因：
//   - /design/editor、/system/role 等路由引用的 view key
//     （design-entry_Editor、system_role 等）只在 extended-views.ts 里注册，
//     不在 imports.ts 的 views 里。
//   - transform.ts 的 getViewName() 在 views[view] 不存在时会 throw，
//     导致整条路由被 catch 后 return []，路由表里压根没有这条路径 → 404。
//   - builtin.ts 第 112 行已经正确合并了 elegantViews + extendedViews（处理 /workflow/form-detail），
//     这里必须保持一致，否则 createStaticRoutes/createDynamicRoutes 处理出来的 authRoutes 会丢视图。

/**
 * custom routes
 *
 * @link https://github.com/soybeanjs/elegant-router?tab=readme-ov-file#custom-route
 */

/**
 * 20261022-mavis：手工维护的 custom route 类型。
 *
 * 为什么不能直接标 `CustomRoute[]`：
 *   CustomRoute 的 name/path 取自生成器写进 ElegantRouter 的 CustomRouteKey 联合，而那份
 *   联合目前只有 build/plugins/router.ts 的 customRoutes.names 注册的那 3 个名字
 *   （exception_403/404/500）。本文件手工登记了 300+ 条路由，其中绝大多数生成器根本扫不到
 *   —— design-entry_* 被 pageExcludePatterns 排除、扁平 detail.vue 扫不出路由名、
 *   后端连字符名要双注册等（见 scripts/fix-elegant-router.mjs 头部注释）。
 *   于是每条 name/path 都报 TS2322「不在联合类型内」。
 *
 * 这里只把 name/path 放宽为 string，其余字段仍按 CustomRoute 各成员的结构校验，
 * 不会因为放宽而放过写错的 component / meta 形状。
 * 待真正跑一次 gen-route 让生成器补齐 CustomRouteKey 之后，可改回 `CustomRoute[]`。
 */
type ManualRoute = CustomRoute extends infer R
  ? R extends object
    ? Omit<R, 'name' | 'path' | 'component' | 'children'> & {
        name: string;
        path: string;
        component?: string;
        /** 手工登记路由可能带 hidden 开关（后端 visible 语义），生成类型里没有该字段 */
        hidden?: boolean | null;
        /** 子路由同样放宽：生成器推导不出手工登记的 name/component，递归套用本类型 */
        children?: ManualRoute[];
      }
    : never
  : never;

/**
 * ElegantRoute 的同类放宽版：dynamicConstantRoutes 里同样是手工登记的路由，
 * 且带有生成器不可能推导出的自定义 path（如
 * '/login/:module(pwd-login|code-login|…)?' 这类带正则的登录入口），
 * 直接标 ElegantRoute[] 会让 path 落到生成路径联合之外。
 */
type ManualElegantRoute = ElegantRoute extends infer R
  ? R extends object
    ? Omit<R, 'name' | 'path' | 'component' | 'children'> & {
        name: string;
        path: string;
        component?: string;
        children?: ManualElegantRoute[];
      }
    : never
  : never;

/** 手工登记路由 + 生成路由，两类都要能进同一个容器 */
export type AnyElegantRoute = ManualRoute | ManualElegantRoute;

const customRoutes: ManualRoute[] = [
  // 20261219-chenweihua：容量预警页（后端 CapacityController，只读内存快照）。
  //   · 页面与路由先落地，菜单由后台自行配置（路由地址 /capacity），因此这里 hideInMenu；
  //   · 不标 constant：走登录鉴权，与后端 @SaCheckLogin 口径一致；
  //   · name 不含下划线 → transform 判为一级路由，component 用 layout.base$view.capacity；
  //   · 视图在 extended-views.ts 登记；生成版同名父路由已在 CUSTOM_ROUTE_OVERRIDE_PREFIXES 排掉。
  {
    name: 'capacity',
    path: '/capacity',
    component: 'layout.base$view.capacity',
    meta: {
      title: '容量预警',
      icon: 'lucide:activity',
      hideInMenu: true,
      keepAlive: false
    }
  },
  // 20261221-chenweihua：AI 智能体平台（/ai/* 14 页）。
  //   · 视图目录 views/_business/ai/* 会被 elegant-router 扫出 ai_* 生成版（仅 title，无 icon/order）；
  //     'ai' 前缀整体排掉生成版，由本段手写父路由统一接管，避免同名覆盖丢 meta。
  //   · 父路由 name 不含下划线；子路由 name 必须含下划线并对应 view.ai_*（均已在 extended-views 登记）。
  //   · 不标 constant：管理员页面走后端 sys_menu 权限（ai:*:*）；员工助手/我的空间同样要求登录，
  //     后端在 @SaCheckPermission("ai:assistant:list") / ai:personal:list 控制可见性。
  {
    name: 'ai',
    path: '/ai',
    component: 'view.aiShell',
    redirect: '/ai/dashboard',
    meta: {
      title: 'AI 智能体',
      icon: 'mdi:robot-outline',
      order: 56,
      keepAlive: false
    },
    children: [
      {
        name: 'ai_dashboard',
        path: '/ai/dashboard',
        component: 'view.ai_dashboard',
        meta: { title: '运营概览', icon: 'mdi:view-dashboard-outline' }
      },
      // 20261225-chenweihua：AI 治理中心两页（系统接入台账 / FDE 场景与资产回流），
      // 复用 AiShell 外壳与 ai:overview:list 权限，不新增后端菜单与权限码。
      {
        name: 'ai_system_registry',
        path: '/ai/system-registry',
        component: 'view.ai_system_registry',
        meta: { title: '系统接入台账', icon: 'mdi:server-outline' }
      },
      {
        name: 'ai_fde_delivery',
        path: '/ai/fde-delivery',
        component: 'view.ai_fde_delivery',
        meta: { title: '场景与资产回流', icon: 'mdi:transit-connection-variant' }
      },
      {
        name: 'ai_model',
        path: '/ai/model',
        component: 'view.ai_model',
        meta: { title: '模型服务', icon: 'mdi:brain' }
      },
      {
        name: 'ai_model-config',
        path: '/ai/model-config',
        component: 'view.ai_model-config',
        meta: { title: '模型配置', icon: 'mdi:brain', hideInMenu: true, keepAlive: false }
      },
      {
        name: 'ai_agent',
        path: '/ai/agent',
        component: 'view.ai_agent',
        meta: { title: '智能体管理', icon: 'mdi:robot-outline' }
      },
      {
        name: 'ai_capability',
        path: '/ai/capability',
        component: 'view.ai_capability',
        meta: { title: '能力与权限', icon: 'mdi:shield-key-outline' }
      },
      {
        name: 'ai_approval',
        path: '/ai/approval',
        component: 'view.ai_approval',
        meta: { title: '写操作审批', icon: 'mdi:clipboard-check-outline' }
      },
      {
        name: 'ai_run',
        path: '/ai/run',
        component: 'view.ai_run',
        meta: { title: '运行与审计', icon: 'mdi:history' }
      },
      {
        name: 'ai_knowledge',
        path: '/ai/knowledge',
        component: 'view.ai_knowledge',
        meta: { title: '知识库', icon: 'mdi:book-open-variant' }
      },
      {
        name: 'ai_prompt',
        path: '/ai/prompt',
        component: 'view.ai_prompt',
        meta: { title: '提示词库', icon: 'mdi:text-box-outline' }
      },
      {
        name: 'ai_workflow',
        path: '/ai/workflow',
        component: 'view.ai_workflow',
        meta: { title: '工作流编排', icon: 'mdi:graph-outline' }
      },
      {
        name: 'ai_automation',
        path: '/ai/automation',
        component: 'view.ai_automation',
        meta: { title: '自动化任务', icon: 'mdi:calendar-sync' }
      },
      {
        name: 'ai_skill',
        path: '/ai/skill',
        component: 'view.ai_skill',
        meta: { title: '技能库', icon: 'mdi:puzzle-outline' }
      },
      {
        name: 'ai_eval',
        path: '/ai/eval',
        component: 'view.ai_eval',
        meta: { title: '评测与开放', icon: 'mdi:flask-outline' }
      },
      {
        name: 'ai_personal',
        path: '/ai/personal',
        component: 'view.ai_personal',
        meta: { title: '我的空间', icon: 'mdi:account-circle-outline' }
      },
      {
        name: 'ai_assistant',
        path: '/ai/assistant',
        component: 'view.ai_assistant',
        meta: { title: '智能助手', icon: 'mdi:message-text-outline' }
      },
      // 20261225：AI 原生管理/运营 3 页（契约分别对应 /knowledge、/ui-schema、/policy/kernel）。
      {
        name: 'ai_knowledge-ops',
        path: '/ai/knowledge-ops',
        component: 'view.ai_knowledge-ops',
        meta: { title: '知识 RAG 运营', icon: 'mdi:database-search-outline' }
      },
      {
        name: 'ai_ui-schema-admin',
        path: '/ai/ui-schema-admin',
        component: 'view.ai_ui-schema-admin',
        meta: { title: 'UI Schema 管理', icon: 'mdi:code-json' }
      },
      {
        name: 'ai_policy-admin',
        path: '/ai/policy-admin',
        component: 'view.ai_policy-admin',
        meta: { title: '策略内核治理', icon: 'mdi:gavel' }
      },
      {
        name: 'ai_team-space',
        path: '/ai/team-space',
        component: 'view.ai_team-space',
        meta: { title: '团队空间与模板', icon: 'mdi:account-group-outline' }
      }
    ]
  },
  // 图标生成器模块（20260816-改为 BlankLayout：新窗口打开为独立无后台框架页面，
  //   遵循 docs/《20260816-前端页面无后台框架独立访问说明.md》）
  {
    name: 'icon-generator',
    path: '/icon-generator',
    component: 'layout.base$view.icon-generator',
    meta: {
      standalone: true,
      title: '图标生成器',
      i18nKey: 'route.icon-generator',
      icon: 'lucide:shapes',
      order: 51,
      constant: true
    }
  },
  // 帮文库（C 端文档分享平台）：20261112 起用 layout.base + meta.standalone ——
  // 默认全屏无 OA 框架（观感与原 blank 一致），但菜单里配【tab标签页】能直接进标签栏
  {
    name: 'help-docs',
    path: '/help-docs',
    component: 'layout.base$view.help-docs',
    meta: {
      standalone: true,
      title: '帮文库',
      i18nKey: 'route.help-docs',
      icon: 'lucide:library',
      order: 60,
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'help-docs_category',
    path: '/help-docs/category/:id',
    component: 'layout.base$view.help-docs_category',
    meta: {
      standalone: true,
      title: '帮文库分类',
      i18nKey: 'route.help-docs_category',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'help-docs_doc',
    path: '/help-docs/doc/:id',
    component: 'layout.base$view.help-docs_doc',
    meta: {
      standalone: true,
      title: '帮文库文档',
      i18nKey: 'route.help-docs_doc',
      constant: true,
      hideInMenu: true
    }
  },
  // 20261115-chenweihua：帮文库【我的记录】页（阅读记录/收藏记录两个 tab），顶栏「记录」按钮进入
  {
    name: 'help-docs_records',
    path: '/help-docs/records',
    component: 'layout.base$view.help-docs_records',
    meta: {
      standalone: true,
      title: '帮文库记录',
      i18nKey: 'route.help-docs_records',
      constant: true,
      hideInMenu: true
    }
  },
  // 客户服务与合作工作台（20260816-新窗口独立访问：
  //   20260816-双模式路由：layout.base + BaseLayout 名单全屏。直接访问/新窗口 → 全屏免登录；
  //   菜单以"当前窗口/tab标签页"打开时带 _nav=1 → 完整框架 + 多页签标签栏（tab 一定在标签栏中打开））
  {
    name: 'customer-portal',
    path: '/customer-portal',
    component: 'layout.base$view.customer-portal',
    meta: {
      standalone: true,
      title: '客户服务与合作工作台',
      i18nKey: 'route.customer-portal',
      icon: 'mdi:handshake',
      order: 52,
      constant: true
    }
  },
  // 客户/合作伙伴网上办事大厅（政务一网通办风格，20260816-新窗口独立访问：
  //   20260816-双模式路由：layout.base + BaseLayout 名单全屏。直接访问/新窗口 → 全屏免登录；
  //   菜单以"当前窗口/tab标签页"打开时带 _nav=1 → 完整框架 + 多页签标签栏。
  //   与 customer-portal 并存，当前版本保留，本页为新版副本，以「在线服务、在线办事」为中心）
  {
    name: 'service-hall',
    path: '/service-hall',
    component: 'layout.base$view.service-hall',
    meta: {
      standalone: true,
      title: '客户网上办事大厅',
      i18nKey: 'route.service-hall',
      icon: 'mdi:handshake',
      order: 53,
      constant: true
    }
  },
  // 服务事项中心（20260816-合并 customer-portal「热门服务事项」与 service-hall「办事服务」：
  //   20260816-双模式路由：layout.base + BaseLayout 名单全屏。直接访问/新窗口 → 全屏免登录；
  //   菜单以"当前窗口/tab标签页"打开时带 _nav=1 → 完整框架 + 多页签标签栏；
  //   左侧业务分类 + 右侧热门服务卡片墙 + 全部事项清单表）
  {
    name: 'service-center',
    path: '/service-center',
    component: 'layout.base$view.service-center',
    meta: {
      standalone: true,
      title: '服务事项中心',
      i18nKey: 'route.service-center',
      icon: 'mdi:apps',
      order: 54,
      constant: true
    }
  },
  // 服务事项（20260816-将「服务事项」区块单独抽取为独立页：
  //   20260816-双模式路由：layout.base + BaseLayout 名单全屏。直接访问/新窗口 → 全屏免登录；
  //   菜单以"当前窗口/tab标签页"打开时带 _nav=1 → 完整框架 + 多页签标签栏；
  //   结构：热门服务单独占一整行 + 下方一行（左业务分类导航 / 右全部事项清单表））
  {
    name: 'service-items',
    path: '/service-items',
    component: 'layout.base$view.service-items',
    meta: {
      standalone: true,
      title: '服务事项',
      i18nKey: 'route.service-items',
      icon: 'mdi:clipboard-list-outline',
      order: 55,
      constant: true
    }
  },
  // 办件进度（20260816-将 service-hall「办件进度」区块独立成页：
  //   20260816-双模式路由：layout.base + BaseLayout 名单全屏。直接访问/新窗口 → 全屏免登录；
  //   菜单以"当前窗口/tab标签页"打开时带 _nav=1 → 完整框架 + 多页签标签栏；
  //   结构：受理编号查询 + 办件状态统计 + 我的办件列表）
  {
    name: 'affair-progress',
    path: '/affair-progress',
    component: 'layout.base$view.affair-progress',
    meta: {
      standalone: true,
      title: '办件进度',
      i18nKey: 'route.affair-progress',
      icon: 'mdi:progress-clock',
      order: 56,
      constant: true
    }
  },
  // 表单市场（20261112-chenweihua：从生成路由改为手写登记，只为多一个 meta.standalone）
  //
  // 背景：这条路由原先只存在于 elegant-router 生成的 `elegant/routes.ts` 里，
  // 生成器只写 title/i18nKey，无法携带 meta.standalone；而旧的
  // `constants/dual-mode-routes.ts` 手工名单已废弃，独立访问页的判据统一为
  // 「直读路由 meta」，所以必须把手写版本放进 customRoutes 并在
  // CUSTOM_ROUTE_OVERRIDE_PREFIXES 里排除生成版（同 /rili-calendar、/database 的做法）。
  //
  // 名称与路径与生成版完全一致（父 form-market + 子 form-market_form-market），
  // 因此按 name 跳转、按 path 解析、后端菜单里的 routePath 都不受影响。
  {
    name: 'form-market',
    path: '/form-market',
    component: 'layout.base',
    meta: {
      title: 'form-market',
      i18nKey: 'route.form-market'
    },
    children: [
      {
        name: 'form-market_form-market',
        path: '/form-market/form-market',
        component: 'view.form-market_form-market',
        meta: {
          standalone: true,
          title: '表单市场',
          i18nKey: 'route.form-market_form-market'
        }
      }
    ]
  },
  // Studio 综合设计工具（20260916-新增）
  //   BlankLayout 全屏承载：编辑器三栏铺满视口，后台框架会严重挤压画布。
  //   constant: true → 免登录直接访问，便于开发期与演示期使用。
  //   访问地址：http://localhost:9527/studio                   （文档列表）
  //             http://localhost:9527/studio/editor/:projectId（编辑器）
  //             http://localhost:9527/studio/preview/:projectId/:pageId?（只读；pageId 永久页链）
  //   视图在 store/modules/route/extended-views.ts 中登记为 'studio' / 'studio_editor' / 'studio_preview'
  //   （同文件 /system/role 的注释说明了「必须手工登记」的原因）。
  //
  //   20260916-chenweihua：由「单条挂视图」改为「父级只做布局包装 + 两个子路由」。
  //   父级自身不挂视图：一旦挂在父级，子路由渲染时还得再套一层布局，
  //   而 views/studio/index.vue 里并没有 <router-view>，子路由会渲染不出来。
  //   两个子路由的名字已同步加入 filteredGeneratedRoutes 的黑名单，
  //   否则 elegant-router 的自动扫描会按同名再注册一条，出现同一路径重复匹配。
  {
    name: 'studio',
    path: '/studio',
    component: 'layout.blank',
    meta: {
      title: 'Studio 综合设计工具',
      i18nKey: 'route.studio',
      icon: 'lucide:pen-tool',
      order: 50,
      constant: true,
      // 20260916-chenweihua：一期不挂侧边栏菜单（文档 01 §2.4 已定）。
      // Studio 是全屏独立页，混进 OA 菜单等于让菜单模块多出一条指向自定义布局的项；
      // 需要入口时把此值改为 false 即可，路由本身已经可以直接访问。
      hideInMenu: true
    },
    children: [
      {
        name: 'studio_home',
        // 空 path：父级路径本身就是首页地址，不再多一层 /home 代理段
        path: '',
        component: 'view.studio',
        meta: {
          title: '文档列表',
          // 20260916-chenweihua：复用父级的 i18nKey，不单独开 route.studio_home。
          // 原因是 `route` 对象在 typings/app.d.ts 里被声明为 Record<I18nRouteKey, string>，
          // 而 I18nRouteKey 取自 elegant-router 生成的 RouteMap —— 只有「有独立路径文件」
          // 的路由才在里面。studio_home 的 path 是空串，生成器不产出它，因此单独开键会多出一个
          // 类型上不存在的属性。而 TypeScript 对同一个对象字面量只报一条多余属性错误，
          // 该错误被语言包里既有的 `home` 键遮蔽了 —— 表面无报错，实则埋了一颗雷：
          // 一旦有人清掉 `home`，这两处就会冒出来。列表页本就是模块首页，用父级标题更贴切。
          i18nKey: 'route.studio',
          icon: 'lucide:layout-grid',
          constant: true,
          hideInMenu: true
        }
      },
      {
        name: 'studio_editor',
        path: 'editor/:projectId',
        component: 'view.studio_editor',
        meta: {
          title: '编辑器',
          i18nKey: 'route.studio_editor',
          icon: 'lucide:pen-tool',
          constant: true,
          hideInMenu: true
        }
      },
      {
        // 站内只读预览（P1-T27-01）；:pageId 可选 → 页面永久链可配菜单。20260923-chenweihua
        name: 'studio_preview',
        path: 'preview/:projectId/:pageId?',
        component: 'view.studio_preview',
        meta: {
          title: '预览',
          // path 进 RouteMap 前先复用 studio，避免 i18n 类型雷
          i18nKey: 'route.studio',
          icon: 'lucide:play',
          constant: true,
          hideInMenu: true
        }
      }
    ]
  },
  // 企业微信风格单页面应用
  {
    name: 'wecom',
    path: '/wecom',
    component: 'layout.base$view.wecom',
    meta: {
      standalone: true,
      title: 'wecom',
      i18nKey: 'route.wecom',
      icon: 'ant-design:wechat-outlined',
      hideInMenu: true
    }
  },
  {
    name: 'wecom-workbench',
    path: '/wecom/workbench',
    component: 'layout.base$view.wecom_workbench',
    meta: {
      standalone: true,
      title: 'wecom_workbench',
      i18nKey: 'route.wecom_workbench',
      icon: 'ant-design:appstore-outlined',
      hideInMenu: true,
      keepAlive: false
    }
  },
  // 20261108-chenweihua：企业微信侧边导航「应用」的独立路由。
  // 原先「应用」只是 /wecom 页内的一个 Tab（切 activeTab 实现），没有可直达的 URL。
  // 这里复用 view.wecom（同一个 Wecom 外壳组件，左侧导航 + 内容区都在），
  // 由组件内部根据 path 判断初始选中 Tab，因此直接打开 /wecom/apps 也能独立渲染，
  // 且不依赖从其它入口点进来；layout.blank 与 /wecom 保持一致（全屏无系统框架）。
  // name 用连字符、无下划线 → transform 走 singleLevel 分支，能正确按 `$` 切分 layout / view。
  {
    name: 'wecom-apps',
    path: '/wecom/apps',
    component: 'layout.base$view.wecom',
    meta: {
      standalone: true,
      title: '应用',
      icon: 'ant-design:appstore-outlined',
      hideInMenu: true,
      keepAlive: false,
      // 应用独立页四周贴边：/wecom 在免边距名单里是精确匹配，子页仍会被框架注入 16px 内边距，
      // 这里只豁免本路由，不影响 /wecom 主页与其它业务页
      noPadding: true
    }
  },
  // 20261112-chenweihua：企业微信侧边导航「消息」的独立路由（无左侧导航）。
  // 关键：与 /wecom 复用同一个 view.wecom —— 同一份组件、同一份 Pinia 数据、同一条 WebSocket，
  // 这里只是多给一个 URL 方便在菜单里配置入口，绝不再复制一份聊天页面。
  // 左侧导航由 index.vue 内部按 path 判定不渲染（见 hideSideNav），
  // 因此 /wecom 照旧是「导航 + 内容区」，/wecom/chat 打开就是整屏聊天。
  // sessionId 深链、敏感词过滤、会话初始化等逻辑全部白捡，两个地址行为天然一致。
  //
  // 布局必须是 layout.base（这是「打开方式」决定的，/wecom 也已同步迁成 base + standalone）：
  // 菜单里这条要选【tab标签页】，而 layout.blank 压根没有顶部标签栏 —— 配了 tab 也只会整页全屏，
  // 这正是 scripts/check-blank-layout.mjs 规则 2「双模式页面必须用 base」拦的那种情况。
  // 配合 meta.standalone 的声明（20261112 前的 constants/dual-mode-routes.ts 名单已废弃；
  // 缺声明会多出后台左侧菜单，聊天区被挤窄）：
  //   · 菜单点击（当前窗口 / tab标签页）→ 自动补 _nav=1 → 完整框架 + 顶部标签栏；
  //   · 地址栏直连 / 外链 / 新窗口（无 _nav）→ 仍全屏只有聊天，与 /wecom 观感一致。
  // 两条分支都是同一个 view.wecom，数据与初始化不会分家。
  // name 用连字符、无下划线 → transform 走 singleLevel 分支，能正确按 `$` 切分 layout / view。
  // noPadding：框架模式与 /wecom 全屏模式都要贴边。否则同一页面在新窗口贴边、在标签页里左右各空 16px。
  {
    name: 'wecom-chat',
    path: '/wecom/chat',
    component: 'layout.base$view.wecom',
    meta: {
      standalone: true,
      title: '消息',
      icon: 'ant-design:message-outlined',
      hideInMenu: true,
      keepAlive: false,
      noPadding: true
    }
  },
  // 20261109-chenweihua：应用页的无侧栏版本。
  // /wecom/apps 复用 view.wecom 外壳，必然渲染左侧 div.wecom-side-nav；
  // 本路由复用同一个应用内容组件（components/wecom-apps.vue），
  // 由薄页面 wecom-apps-standalone.vue 直接挂载，不引入外壳 → 侧栏不出现。
  // 与 /wecom/apps 并存，互不影响。
  // 布局用 layout.base 而非 layout.blank：菜单里「办公管理」配的是 tab标签页，
  //   只有 base 布局才有顶部标签栏；blank 布局无论打开方式配什么都不可能出现标签栏。
  //   地址栏直接访问 / 页内跳转仍保持全屏（本页 meta.standalone = true）。
  // 同样豁免框架 16px 内边距，画布留白由页面自己给。
  {
    name: 'wecom-apps-standalone',
    path: '/wecom/apps-standalone',
    component: 'layout.base$view.wecom_apps_standalone',
    meta: {
      standalone: true,
      // 20261109-chenweihua：页签名改为「业务管理」
      title: '业务管理',
      icon: 'ant-design:appstore-outlined',
      hideInMenu: true,
      keepAlive: false,
      noPadding: true
    }
  },
  {
    name: 'wecom-edit',
    path: '/wecom/edit',
    component: 'layout.base$view.wecom_edit',
    meta: {
      standalone: true,
      title: 'wecom_edit',
      i18nKey: 'route.wecom_edit',
      icon: 'ant-design:setting-outlined',
      hideInMenu: true,
      keepAlive: false
    }
  },
  // 使用帮助配置（政务大厅办件详情页的配置入口）
  //
  // 2026-11-03：这两页是独立页面，不再与 /wecom/hall/personal 耦合。
  // 只能从流程定义列表的「使用帮助」按钮进入（新标签页），故 hideInMenu。
  // 手写登记在 customRoutes 而不是 dynamicConstantRoutes：后者只在 dynamic 模式生效，
  // 本地 dev（VITE_AUTH_ROUTE_MODE=static）会拿不到路由；生成器同名前缀版已在
  // CUSTOM_ROUTE_OVERRIDE_PREFIXES 中排除，避免同路径两条路由争抢。
  {
    name: 'workflow_hall_config',
    path: '/workflow/workflow/hall-config',
    component: 'layout.base$view.workflow_workflow_hall-config',
    meta: {
      title: '使用帮助配置',
      icon: 'material-symbols:help-outline',
      hideInMenu: true,
      keepAlive: false,
      // 20261104-chenweihua：这两页已在 FULLSCREEN_NO_PADDING_PREFIXES 名单里（全屏模式贴边），
      // 补上页面级声明让框架 Tab 模式同样贴边，两种打开方式观感一致。
      noPadding: true
    }
  },
  {
    name: 'workflow_hall_config_preview',
    path: '/workflow/workflow/hall-config/preview',
    component: 'layout.base$view.workflow_workflow_hall-config_preview',
    meta: {
      standalone: true,
      title: '使用帮助预览',
      icon: 'material-symbols:preview',
      hideInMenu: true,
      keepAlive: false,
      noPadding: true
    }
  },
  {
    name: 'wecom-hall',
    path: '/wecom/hall/:section(home|home-content|personal|mine)?',
    // 20261101-改为框架布局：菜单【tab标签页】要求大厅必须能在顶部多页签标签栏中打开。
    // 20261112-standalone：直接访问/大厅内跳转仍全屏（原先靠 constants/dual-mode-routes.ts
    // 的名字名单兜底，名单已废弃，改由路由 meta 声明），外部用户观感不变。
    component: 'layout.base$view.wecom_hall',
    meta: {
      standalone: true,
      title: 'wecom_hall',
      i18nKey: 'route.wecom_hall',
      icon: 'ant-design:bank-outlined',
      hideInMenu: true,
      keepAlive: false
    }
  },
  {
    name: 'wecom-hall-id',
    path: '/wecom/hall/:id(\\d+)/:section(home|home-content|personal|mine)?',
    // 20261101-同上：实例页也走框架布局，才能作为标签页打开（直接访问仍然全屏）。
    // 20261112-实例页路径含动态段（/wecom/hall/:id），路径匹配不到，只能靠 meta 声明独立访问。
    component: 'layout.base$view.wecom_hall_id',
    meta: {
      standalone: true,
      title: 'wecom_hall',
      i18nKey: 'route.wecom_hall',
      icon: 'ant-design:bank-outlined',
      hideInMenu: true,
      keepAlive: false
    }
  },
  {
    name: 'wecom-services',
    path: '/wecom/services',
    component: 'layout.base$view.wecom_services',
    meta: {
      standalone: true,
      title: 'wecom_services',
      i18nKey: 'route.wecom_services',
      icon: 'ant-design:appstore-outlined',
      hideInMenu: true,
      keepAlive: false
    }
  },
  // 20261109-chenweihua：服务页后台配置独立路由。
  // 布局用 layout.base 而非 layout.blank：菜单里「后台服务配置」配的是 tab标签页，
  //   只有 base 布局才有顶部标签栏；blank 布局下打开方式怎么配都不会出现标签栏。
  //   地址栏直接访问 / 页内跳转仍保持全屏（本页 meta.standalone = true）。
  // view key 只在 extended-views.ts 登记，不写 i18nKey，
  // 避免生成器把这张后台配置页当成普通业务页塞进侧边栏。
  {
    name: 'wecom-services-config',
    path: '/wecom/services-config',
    component: 'layout.base$view.wecom_services_config',
    meta: {
      standalone: true,
      title: '服务页配置',
      hideInMenu: true,
      keepAlive: false,
      noPadding: true
    }
  },
  // Personal Setting module
  {
    name: 'personal-setting',
    path: '/personal-setting',
    component: 'layout.base$view.personal_setting',
    meta: {
      title: 'personal-setting',
      i18nKey: 'route.personal-setting',
      icon: 'ant-design:setting-outlined',
      order: 2,
      hideInMenu: true,
      constant: true
    }
  },
  // Menu Admin module
  {
    name: 'menu-admin',
    path: '/menu-admin',
    component: 'layout.base',
    redirect: '/menu-admin/home',
    meta: {
      title: 'menu-admin',
      i18nKey: 'route.menu-admin',
      icon: 'ant-design:menu-outlined',
      order: 3,
      hideInMenu: false,
      constant: true
    },
    children: [
      {
        name: 'menu-admin_home',
        path: 'home',
        component: 'view.menu-admin_home',
        meta: {
          title: 'menu-admin_home',
          i18nKey: 'route.menu-admin_home',
          constant: true
        }
      },
      {
        name: 'menu-admin_group-app-center2',
        path: 'group-app-center2',
        component: 'view.menu-admin_group-app-center2',
        meta: {
          title: '集团应用中心2',
          i18nKey: 'route.menu-admin_group-app-center2',
          constant: true
        }
      }
    ]
  },
  // 应用管理
  // 20261214-恢复：ec2764af（下线旧集市/百科）连带删除了本路由与 views/_business/app-admin，
  // 但 sys_menu 里 href='/app-admin' 的菜单仍在（默认菜单 is_default=1），导致点开 404。
  {
    name: 'app-admin',
    path: '/app-admin',
    component: 'layout.base$view.app-admin',
    meta: {
      title: '应用管理',
      i18nKey: 'route.app-admin',
      icon: 'ant-design:appstore-outlined',
      order: 6,
      constant: true
    }
  },
  // 系统设计器模块（DDD 架构）
  // 20260421-临时绕过登录验证（仅开发/演示环境使用，上线前必须删除 constant: true）
  {
    name: 'system-design',
    path: '/system-design',
    component: 'view.system-design',
    meta: {
      title: '系统设计器',
      i18nKey: 'route.system-design',
      icon: 'lucide:settings-2',
      order: 10,
      hideInMenu: false,
      keepAlive: true,
      constant: true
    }
  },
  // FormCreate 表单设计器模块
  {
    name: 'form-create',
    path: '/form-create',
    component: 'layout.blank',
    redirect: '/form-create/designer',
    meta: {
      title: '表单设计器',
      i18nKey: 'route.form-create',
      icon: 'lucide:layout-template',
      order: 11,
      constant: true
    },
    children: [
      {
        name: 'form-create-designer',
        path: 'designer',
        component: 'view.form-create-dataForm',
        meta: {
          title: '表单设计',
          i18nKey: 'route.form-create-designer',
          icon: 'lucide:pencil',
          constant: true
        }
      }
    ]
  },
  // 在线表格模块
  {
    name: 'onlineform',
    path: '/onlineform',
    component: 'layout.base',
    redirect: '/onlineform/list',
    meta: {
      title: '在线表格',
      i18nKey: 'route.onlineform',
      icon: 'lucide:table-2',
      order: 6,
      constant: true
    },
    children: [
      {
        name: 'onlineform_list',
        path: 'list',
        component: 'view.onlineform_onlineform',
        meta: {
          title: '表格列表',
          i18nKey: 'route.onlineform_list',
          icon: 'lucide:list',
          keepAlive: true
        }
      }
      // 20260629-陈伟华-移除 onlineform_edit / onlineform_shared 子路由。
      // 原因：Luckysheet 协作编辑已下线，对应视图组件 onlineform_onlineform_edit
      // 已删除；如果保留路由声明会在 initRoute 时报"view component not found"。
      // 原 edit/:id 与 shared/:id 调用方（onlineform/index.vue）已改为提示信息。
      // {
      //   name: 'onlineform_edit',
      //   path: 'edit/:id',
      //   component: 'view.onlineform_onlineform_edit',
      //   props: true,
      //   meta: {
      //     title: '编辑表格',
      //     i18nKey: 'route.onlineform_edit',
      //     icon: 'lucide:edit-3',
      //     hideInMenu: true,
      //     keepAlive: true
      //   }
      // },
      // {
      //   name: 'onlineform_shared',
      //   path: 'shared/:id',
      //   component: 'view.onlineform_onlineform_edit',
      //   props: true,
      //   meta: {
      //     title: '分享表格',
      //     i18nKey: 'route.onlineform_shared',
      //     icon: 'lucide:share-2',
      //     hideInMenu: true
      //   }
      // }
    ]
  },

  // 20260422-Fix: CRM双层crm问题 - 扁平化路由（覆盖自动生成的 /crm/crm/... 路由）
  // 20261123-chenweihua：CRM 独立子系统（与 /partner 同一手法）——
  //   父路由组件改为 view.crmShell（外壳自带侧栏/顶栏），子页只在内容区切换，不重建整壳；
  //   子页在主导航里隐藏，主菜单只留「CRM客户管理」一个入口，进去就是独立子系统。
  //   演示数据/后台接口开关在外壳顶栏，见 src/views/crm/demo/mode.ts。
  {
    name: 'crm',
    path: '/crm',
    component: 'view.crmShell',
    redirect: '/crm/dashboard',
    meta: {
      title: 'CRM客户管理',
      i18nKey: 'route.crm',
      icon: 'lucide:users',
      order: 3,
      constant: true,
      keepAlive: false
    },
    children: [
      {
        name: 'crm_dashboard',
        path: 'dashboard',
        component: 'view.crm_dashboard',
        meta: {
          title: 'CRM工作台',
          i18nKey: 'route.crm_dashboard',
          icon: 'lucide:layout-dashboard',
          constant: true,
          hideInMenu: true
        }
      },
      {
        name: 'crm_list',
        path: 'list',
        component: 'view.crm_list',
        meta: {
          title: '客户管理',
          i18nKey: 'route.crm_list',
          icon: 'lucide:users',
          constant: true,
          hideInMenu: true
        }
      },
      {
        name: 'crm_public-pool',
        path: 'public-pool',
        component: 'view.crm_public-pool',
        meta: {
          title: '公海池',
          i18nKey: 'route.crm_public_pool',
          icon: 'lucide:database',
          constant: true,
          hideInMenu: true
        }
      },
      {
        name: 'crm_lead',
        path: 'lead',
        component: 'view.crm_lead',
        meta: {
          title: '线索管理',
          i18nKey: 'route.crm_lead',
          icon: 'lucide:user-plus',
          constant: true,
          hideInMenu: true
        }
      },
      {
        name: 'crm_opportunity',
        path: 'opportunity',
        component: 'view.crm_opportunity',
        meta: {
          title: '商机看板',
          i18nKey: 'route.crm_opportunity',
          icon: 'lucide:trending-up',
          constant: true,
          hideInMenu: true
        }
      },
      {
        name: 'crm_statistics',
        path: 'statistics',
        component: 'view.crm_statistics',
        meta: {
          title: '数据分析',
          i18nKey: 'route.crm_statistics',
          icon: 'lucide:bar-chart-3',
          constant: true,
          hideInMenu: true
        }
      },
      {
        name: 'crm_contact',
        path: 'contact',
        component: 'view.crm_contact',
        meta: {
          title: '联系人管理',
          i18nKey: 'route.crm_contact',
          icon: 'lucide:address-book',
          constant: true,
          hideInMenu: true
        }
      },
      {
        name: 'crm_followup',
        path: 'followup',
        component: 'view.crm_followup',
        meta: {
          title: '跟进记录',
          i18nKey: 'route.crm_followup',
          icon: 'lucide:message-square',
          constant: true,
          hideInMenu: true
        }
      },
      {
        name: 'crm_contract',
        path: 'contract',
        component: 'view.crm_contract',
        meta: {
          title: '合同管理',
          i18nKey: 'route.crm_contract',
          icon: 'lucide:file-signature',
          constant: true,
          hideInMenu: true
        }
      },
      // 20260423-财务管理及报价模块
      {
        name: 'crm_receive',
        path: 'receive',
        component: 'view.crm_receive',
        meta: {
          title: '收款管理',
          i18nKey: 'route.crm_receive',
          icon: 'lucide:banknote',
          constant: true,
          hideInMenu: true
        }
      },
      {
        name: 'crm_payment',
        path: 'payment',
        component: 'view.crm_payment',
        meta: {
          title: '付款管理',
          i18nKey: 'route.crm_payment',
          icon: 'lucide:credit-card',
          constant: true,
          hideInMenu: true
        }
      },
      {
        name: 'crm_invoice',
        path: 'invoice',
        component: 'view.crm_invoice',
        meta: {
          title: '开票管理',
          i18nKey: 'route.crm_invoice',
          icon: 'lucide:file-text',
          constant: true,
          hideInMenu: true
        }
      },
      {
        name: 'crm_quote',
        path: 'quote',
        component: 'view.crm_quote',
        meta: {
          title: '报价管理',
          i18nKey: 'route.crm_quote',
          icon: 'lucide:file-check',
          constant: true,
          hideInMenu: true
        }
      },
      {
        name: 'crm_order',
        path: 'order',
        component: 'view.crm_order',
        meta: {
          title: '客户订单',
          i18nKey: 'route.crm_order',
          icon: 'lucide:shopping-cart',
          constant: true,
          hideInMenu: true
        }
      },
      {
        name: 'crm_project',
        path: 'project',
        component: 'view.crm_project',
        meta: {
          title: '客户项目',
          i18nKey: 'route.crm_project',
          icon: 'lucide:folder-kanban',
          constant: true,
          hideInMenu: true
        },
        hidden: true
      },
      {
        name: 'crm_task',
        path: 'task',
        component: 'view.crm_task',
        meta: {
          title: '客户任务',
          i18nKey: 'route.crm_task',
          icon: 'lucide:check-square',
          constant: true,
          hideInMenu: true
        }
      },
      {
        name: 'crm_product',
        path: 'product',
        component: 'view.crm_product',
        meta: {
          title: '客户产品',
          i18nKey: 'route.crm_product',
          icon: 'lucide:package',
          constant: true,
          hideInMenu: true
        }
      },
      {
        name: 'crm_service',
        path: 'service',
        component: 'view.crm_service',
        meta: {
          title: '客户服务',
          i18nKey: 'route.crm_service',
          icon: 'lucide:headphones',
          constant: true,
          hideInMenu: true
        }
      },
      {
        name: 'crm_work-order',
        path: 'work-order',
        component: 'view.crm_work-order',
        meta: {
          title: '工单管理',
          i18nKey: 'route.crm_work_order',
          icon: 'lucide:clipboard-list',
          constant: true,
          hideInMenu: true
        }
      },
      {
        name: 'crm_marketing',
        path: 'marketing',
        component: 'view.crm_marketing',
        meta: {
          title: '客户营销',
          i18nKey: 'route.crm_marketing',
          icon: 'lucide:mail',
          constant: true,
          hideInMenu: true
        },
        hidden: true
      },
      {
        name: 'crm_purchase',
        path: 'purchase',
        component: 'view.crm_purchase',
        meta: {
          title: '客户采购',
          i18nKey: 'route.crm_purchase',
          icon: 'lucide:truck',
          constant: true,
          hideInMenu: true
        },
        hidden: true
      },
      {
        name: 'crm_advanced',
        path: 'advanced',
        component: 'view.crm_advanced',
        meta: {
          title: '高级能力',
          i18nKey: 'route.crm_advanced',
          icon: 'lucide:sparkles',
          constant: true,
          hideInMenu: true
        }
      }
    ]
  },
  // Teable多维表格模块（20260913-新增）
  {
    name: 'teable',
    path: '/teable',
    component: 'layout.base',
    redirect: '/teable/workspace',
    meta: {
      title: '多维表格',
      i18nKey: 'route.teable',
      icon: 'lucide:table-2',
      order: 7,
      constant: true
    },
    children: [
      {
        name: 'teable_workspace',
        path: 'workspace',
        component: 'view.teable_workspace',
        meta: {
          title: '工作空间',
          i18nKey: 'route.teable_workspace',
          icon: 'lucide:layout-grid',
          constant: true
        }
      },
      {
        name: 'teable_base',
        path: 'base/:baseId',
        component: 'view.teable_base',
        props: true,
        meta: {
          title: '数据库',
          i18nKey: 'route.teable_base',
          icon: 'lucide:database',
          hideInMenu: true,
          constant: true
        }
      },
      {
        name: 'teable_table',
        path: 'table/:tableId',
        component: 'view.teable_table',
        props: true,
        meta: {
          title: '数据表',
          i18nKey: 'route.teable_table',
          icon: 'lucide:table',
          hideInMenu: true,
          constant: true
        }
      },
      {
        name: 'teable_share',
        path: 'share/:shareId',
        component: 'view.teable_share',
        props: true,
        meta: {
          title: '分享视图',
          i18nKey: 'route.teable_share',
          icon: 'lucide:external-link',
          hideInMenu: true,
          constant: true
        }
      }
    ]
  },
  // 20261214-恢复：以下三条随 ec2764af 被删，库里 href=/app-classify、/app-classify/business-type
  // 的菜单仍在（栏目分类、业务类型管理），不恢复就是 404。
  {
    name: 'route_alias_app_classify_detail',
    path: '/app-classify/detail',
    redirect: '/app-classify',
    meta: {
      title: '应用分类详情别名',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'route_alias_app_classify',
    path: '/应用分类',
    redirect: '/app-classify',
    meta: {
      title: '应用分类别名',
      constant: true,
      hideInMenu: true
    }
  },
  // 20261030-chenweihua-修复「业务类型管理」菜单点开 404：
  //   页面 src/views/_business/app-classify/BusinessTypePage.vue 早就写好了（增删改查齐全），
  //   接口 fetchGetBusinessTypeList 等也在 @/service/api/app-classify.ts 里，
  //   唯独路由一处没登记：elegant-router 只从 index.vue 生成路由，扁平的 BusinessTypePage.vue
  //   扫不出路由名 → 视图成孤儿，菜单 href '/app-classify/business-type' 无处可去 → 404。
  //   所以这条不改菜单数据（href 本来就是对的），改前端补登记；视图映射见
  //   store/modules/route/extended-views.ts 的 'app-classify-business-type'。
  //   不设 constant：与其他业务页一致，需登录后才可访问。
  //   不设 hideInMenu：本地 static 模式正常显示；生产 dynamic 模式由
  //   createDynamicRoutes 的统一兜底（createMenuHiddenRoutes）自动隐藏，侧栏仍归接口菜单。
  //   20261214-恢复：ec2764af 删除后菜单点开 404，随页面一并恢复。
  {
    name: 'app-classify-business-type',
    path: '/app-classify/business-type',
    component: 'layout.base$view.app-classify-business-type',
    meta: {
      title: '业务类型管理',
      i18nKey: 'route.app-classify-business-type',
      icon: 'mdi:tag-multiple-outline'
    }
  },
  // 20261128-chenweihua：旧项目管理模块下线，同时移除 /project/detail、/project/task 两个别名跳转
  // 20260629-陈伟华-移除此别名路由（LuckySheet 协作编辑已下线）
  // {
  //   name: 'route_alias_onlineform_edit',
  //   path: '/onlineform/edit',
  //   redirect: '/onlineform/list',
  //   meta: {
  //     title: '在线表格编辑别名',
  //     constant: true,
  //     hideInMenu: true
  //   }
  // },
  {
    name: 'route_alias_monitor_flowengine_monitor',
    path: '/monitor/flowengine-monitor',
    redirect: '/monitor/flowengine',
    meta: {
      title: 'FlowEngine监控别名',
      constant: true,
      hideInMenu: true
    }
  },
  // 协同任务可视化视图短路径别名已随旧视图下线（20261129）
  {
    name: 'route_alias_oa_taskdetail',
    path: '/oa/task/taskdetail',
    redirect: '/oa/task/index',
    meta: {
      title: 'OA任务详情别名',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'route_alias_oa_taskhistory',
    path: '/oa/task/taskhistory',
    redirect: '/oa/task/index',
    meta: {
      title: 'OA任务历史别名',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'route_alias_oa_taskreport',
    path: '/oa/task/taskreport',
    redirect: '/oa/task/report',
    meta: {
      title: 'OA任务汇报别名',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'route_alias_oa_taskreportdetail',
    path: '/oa/task/taskreportdetail',
    redirect: '/oa/task/report',
    meta: {
      title: 'OA任务汇报详情别名',
      constant: true,
      hideInMenu: true
    }
  },
  {
    // 轮播管理统一使用 BlankLayout；菜单管理配置新窗口时仍打开同一个 URL。
    name: 'portal_carousel_blank',
    path: '/portal/portal/carousel',
    component: 'layout.base$view.portal_portal_carousel',
    meta: {
      standalone: true,
      title: '轮播管理',
      constant: true,
      hideInMenu: true
    }
  },
  // 20261021-chenweihua：腾讯日历「日程管理」复刻页
  //   BlankLayout 承载：页面自带 240px 左侧栏 + 右侧月视图外壳，
  //   再套后台框架（左侧菜单/顶栏/页签）会挤掉参考页的侧栏宽度，无法 1:1 对照。
  //   constant: true → 免登录直接访问，便于演示与对照参考页。
  //   访问地址：http://localhost:9527/rili-calendar
  //   view key 在 src/store/modules/route/extended-views.ts 登记（'rili-calendar'）。
  {
    name: 'rili-calendar',
    path: '/rili-calendar',
    component: 'layout.base$view.rili-calendar',
    meta: {
      standalone: true,
      title: '日程管理',
      constant: true,
      hideInMenu: true
    }
  },
  // 20261229-chenweihua：/workai 独立页面已整合到 /ai/dashboard（工作台概览 + 智能对话 + 用量统计），
  // 原路由改为重定向，兼容旧链接/收藏/历史菜单地址，不再单独渲染页面。
  {
    name: 'workai',
    path: '/workai',
    redirect: '/ai/dashboard',
    // 纯重定向路由不展示菜单，无 title；RouteMeta 中 title 为必填，这里做类型断言，
    // 不向运行时 meta 增加 title 字段。类型由已导入的 ElegantConstRoute.meta 派生，
    // 避免在本文件额外导入 vue-router 的 RouteMeta。
    meta: {
      hideInMenu: true
    } as NonNullable<ElegantConstRoute['meta']>
  },
  // 通用项目管理模块 PM（20261127-chenweihua）
  //   全新独立模块（后端 flowengine-pm，表 pm_*），与旧 /project、oaproject 无关。
  // 必须放 customRoutes（dynamicConstantRoutes 是死容器，project 模块 404 根因）；
  //   父名 pm 无下划线、子名 pm_* 含下划线（transform 判据）；视图在 extended-views.ts 登记；
  //   'pm' 已加入 CUSTOM_ROUTE_OVERRIDE_PREFIXES 排掉生成版（views/pm 目录会被 elegant-router 扫出）。
  //   详情页内部 tabs 用 query.tab 切换（不再拆 16 条子路由）。
  //
  // 20261127-chenweihua：改为独立子系统（与 /partner、/crm 同一手法）——
  //   父路由组件由 layout.base 换成 view.pmShell（外壳自带侧栏 + 顶栏），子页只在内容区切换、
  //   不重建整壳；子页全部 hideInMenu，主菜单只留「项目管理」一个入口，进去即独立小系统。
  //   子页 keepAlive 在壳内不再生效（壳用的是普通 RouterView，无 KeepAlive 缓存），一并去掉避免误解。
  {
    name: 'pm',
    path: '/pm',
    component: 'view.pmShell',
    redirect: '/pm/index',
    meta: { title: '项目管理', icon: 'mdi:briefcase-outline', order: 8, constant: true, keepAlive: false },
    children: [
      {
        name: 'pm_index',
        path: 'index',
        component: 'view.pm_index',
        meta: { title: '项目总览', icon: 'mdi:view-dashboard-outline', constant: true, hideInMenu: true }
      },
      {
        name: 'pm_programs',
        path: 'programs',
        component: 'view.pm_programs',
        meta: { title: '项目组合', icon: 'mdi:folder-multiple-outline', constant: true, hideInMenu: true }
      },
      {
        name: 'pm_projects',
        path: 'projects',
        component: 'view.pm_projects',
        meta: { title: '项目列表', icon: 'mdi:format-list-bulleted', constant: true, hideInMenu: true }
      },
      {
        name: 'pm_project_detail',
        path: 'projects/detail/:id',
        component: 'view.pm_project_detail',
        props: true,
        meta: { title: '项目详情', constant: true, hideInMenu: true }
      },
      {
        name: 'pm_my',
        path: 'my',
        component: 'view.pm_my',
        meta: { title: '我的工作', icon: 'mdi:account-check-outline', constant: true, hideInMenu: true }
      },
      {
        name: 'pm_reports',
        path: 'reports',
        component: 'view.pm_reports',
        meta: { title: '报表中心', icon: 'mdi:chart-box-outline', constant: true, hideInMenu: true }
      },
      {
        name: 'pm_resources',
        path: 'resources',
        component: 'view.pm_resources',
        meta: { title: '资源负载', icon: 'mdi:account-group-outline', constant: true, hideInMenu: true }
      },
      {
        name: 'pm_types',
        path: 'types',
        component: 'view.pm_types',
        meta: { title: '类型配置', icon: 'mdi:cog-outline', constant: true, hideInMenu: true }
      },
      {
        name: 'pm_recycle',
        path: 'recycle',
        component: 'view.pm_recycle',
        meta: { title: '回收站', icon: 'mdi:delete-outline', constant: true, hideInMenu: true }
      },
      {
        name: 'pm_notifications',
        path: 'notifications',
        component: 'view.pm_notifications',
        meta: { title: '通知中心', constant: true, hideInMenu: true }
      }
    ]
  },
  // 伙伴管理静态演示（20261113-chenweihua，决策 D4 临时演示层）
  //   自包含外壳（partner-shell 自带侧边栏/顶栏），不依赖 OA 登录态与后端。
  //   免登录放行在 guard/route.ts 的 isPublicFreeAccessPath 按 /partner 前缀（仅 import.meta.env.DEV）。
  //   父名 partner 不含下划线，子名 partner_* 含下划线（transform 判据）；视图在 extended-views.ts 登记。
  //   后端落地后整段路由 + 视图 + 豁免一并移除，页面改挂 layout.base + 真实菜单。
  //   20261115-chenweihua：父路由组件由 layout.blank 换成 view.partnerShell（外壳自己就是布局）。
  //   原因：外壳挂在父路由这一层才会常驻——App.vue 根 RouterView 无 key，父组件跨子路由复用；
  //   若仍走 layout.blank，外壳落在 GlobalContent 的 <component :key="route.path"> 里，每跳一页整壳重挂。
  //   换组件后子路由不再经过 GlobalContent，外框 12px 留白改由 .pv-app 自己承担（见 partner-shell.vue）。
  {
    name: 'partner',
    path: '/partner',
    component: 'view.partnerShell',
    redirect: '/partner/dashboard',
    meta: { title: '生态伙伴平台', icon: 'mdi:handshake', constant: true, hideInMenu: true, keepAlive: false },
    children: [
      {
        name: 'partner_dashboard',
        path: 'dashboard',
        component: 'view.partner_dashboard',
        meta: { title: '工作台', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_list',
        path: 'list',
        component: 'view.partner_list',
        meta: { title: '伙伴主数据', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_detail',
        path: 'detail/:id',
        component: 'view.partner_detail',
        meta: { title: '伙伴 360 档案', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_admission',
        path: 'admission',
        component: 'view.partner_admission',
        meta: { title: '准入审核', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_qualification',
        path: 'qualification',
        component: 'view.partner_qualification',
        meta: { title: '资质证照', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_category',
        path: 'category',
        component: 'view.partner_category',
        meta: { title: '分类分级', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_blacklist',
        path: 'blacklist',
        component: 'view.partner_blacklist',
        meta: { title: '风险黑名单', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_invitation',
        path: 'invitation',
        component: 'view.partner_invitation',
        meta: { title: '邀请管理', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_srm',
        path: 'srm',
        component: 'view.partner_srm',
        meta: { title: '供应商协同 SRM', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_drm',
        path: 'drm',
        component: 'view.partner_drm',
        meta: { title: '渠道管理 DRM', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_prm',
        path: 'prm',
        component: 'view.partner_prm',
        meta: { title: '伙伴生态 PRM', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_cockpit',
        path: 'cockpit',
        component: 'view.partner_cockpit',
        meta: { title: '分析驾驶舱', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_contract',
        path: 'contract',
        component: 'view.partner_contract',
        meta: { title: '合同管理', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_portal',
        path: 'portal',
        component: 'view.partner_portal',
        meta: { title: '伙伴门户', constant: true, hideInMenu: true }
      },
      // 20261114-chenweihua：治理与激励增量页（分层 / 合规复审 / 健康度 / QBR / 统一激励台账 / 价格保护 / 渠道库存 / 联合营销）
      {
        name: 'partner_tier',
        path: 'tier',
        component: 'view.partner_tier',
        meta: { title: '分层治理', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_compliance',
        path: 'compliance',
        component: 'view.partner_compliance',
        meta: { title: '合规与复审', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_health',
        path: 'health',
        component: 'view.partner_health',
        meta: { title: '伙伴健康度', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_qbr',
        path: 'qbr',
        component: 'view.partner_qbr',
        meta: { title: 'QBR 业务评审', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_incentive',
        path: 'incentive',
        component: 'view.partner_incentive',
        meta: { title: '统一激励台账', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_price_protection',
        path: 'price-protection',
        component: 'view.partner_price_protection',
        meta: { title: '价格保护', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_channel_stock',
        path: 'channel-stock',
        component: 'view.partner_channel_stock',
        meta: { title: '渠道库存与 POS', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_marketing',
        path: 'marketing',
        component: 'view.partner_marketing',
        meta: { title: '联合营销与报备', constant: true, hideInMenu: true }
      },
      // 20261114-chenweihua：采购执行与结算域（寻源比价 → 订单履约 → 对账付款 → 绩效记分卡）
      {
        name: 'partner_sourcing',
        path: 'sourcing',
        component: 'view.partner_sourcing',
        meta: { title: '寻源比价', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_orders',
        path: 'orders',
        component: 'view.partner_orders',
        meta: { title: '采购订单履约', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_scorecard',
        path: 'scorecard',
        component: 'view.partner_scorecard',
        meta: { title: '供应商绩效记分卡', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_reconciliation',
        path: 'reconciliation',
        component: 'view.partner_reconciliation',
        meta: { title: '发票对账与付款', constant: true, hideInMenu: true }
      },
      // 20261114-chenweihua：渠道商务与生态域（价盘 / 授权 / 渠道订单 / 联合商机 / 伙伴自助门户）
      {
        name: 'partner_pricebook',
        path: 'pricebook',
        component: 'view.partner_pricebook',
        meta: { title: '价格与政策管理', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_authorization',
        path: 'authorization',
        component: 'view.partner_authorization',
        meta: { title: '经销商授权管理', constant: true, hideInMenu: true }
      },
      {
        // 20261115-chenweihua：X2 提货配额管理（20261115 用户拍板进 P2）
        name: 'partner_quota',
        path: 'quota',
        component: 'view.partner_quota',
        meta: { title: '提货配额管理', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_channel_orders',
        path: 'channel-orders',
        component: 'view.partner_channel_orders',
        meta: { title: '渠道订单与终端动销', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_joint_opportunity',
        path: 'joint-opportunity',
        component: 'view.partner_joint_opportunity',
        meta: { title: '联合商机与生态协同', constant: true, hideInMenu: true }
      },
      // 20261226-chenweihua：联合商机拆成侧栏子菜单——线索池 / 方案审批 / 推进里程碑 / 认证权益各自独立成页
      {
        name: 'partner_joint_opportunity_leads',
        path: 'joint-opportunity/leads',
        component: 'view.partner_joint_opportunity_leads',
        meta: { title: '线索池', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_joint_opportunity_solutions',
        path: 'joint-opportunity/solutions',
        component: 'view.partner_joint_opportunity_solutions',
        meta: { title: '联合方案分成审批', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_joint_opportunity_milestones',
        path: 'joint-opportunity/milestones',
        component: 'view.partner_joint_opportunity_milestones',
        meta: { title: '推进里程碑', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_joint_opportunity_certs',
        path: 'joint-opportunity/certs',
        component: 'view.partner_joint_opportunity_certs',
        meta: { title: '生态认证与权益', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_partner_portal',
        path: 'partner-portal',
        component: 'view.partner_partner_portal',
        meta: { title: '伙伴自助门户', constant: true, hideInMenu: true }
      },
      // 20261114-chenweihua：服务赋能与风险合规域（工单知识库 / 培训认证 / 变更管理 / 审计整改 / 退出承接）
      {
        name: 'partner_tickets',
        path: 'tickets',
        component: 'view.partner_tickets',
        meta: { title: '服务工单与知识库', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_training',
        path: 'training',
        component: 'view.partner_training',
        meta: { title: '伙伴培训与认证', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_change',
        path: 'change',
        component: 'view.partner_change',
        meta: { title: '伙伴变更管理', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_audit',
        path: 'audit',
        component: 'view.partner_audit',
        meta: { title: '现场审核与持续监控', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_exit',
        path: 'exit',
        component: 'view.partner_exit',
        meta: { title: '伙伴退出与承接', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_samples',
        path: 'samples',
        component: 'view.partner_samples',
        meta: { title: '样品验证管理', constant: true, hideInMenu: true }
      },
      // 20261115-chenweihua：分析与平台域（§12.2 D 域第 4 波）。
      {
        name: 'partner_analytics',
        path: 'analytics',
        component: 'view.partner_analytics',
        meta: { title: '伙伴 360 深度分析', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_approvals',
        path: 'approvals',
        component: 'view.partner_approvals',
        meta: { title: '审批工作流中心', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_notifications',
        path: 'notifications',
        component: 'view.partner_notifications',
        meta: { title: '通知与消息中心', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_integration',
        path: 'integration',
        component: 'view.partner_integration',
        meta: { title: '数据同步与集成', constant: true, hideInMenu: true }
      },
      // 20261115-mavis：采购网站门户的内部招标作业台（/partner/procurement/**）。
      // 挂在既有 partner 父路由下（外壳 partner-shell 常驻，含侧栏/顶栏/--pv-* 变量），
      // 不另起父路由，避免出现两个同名/嵌套外壳；对外的顶级 /procurement 是独立站，路由另见文件末尾。
      {
        name: 'partner_procurement_dashboard',
        path: 'procurement/dashboard',
        component: 'view.partner_procurement_dashboard',
        meta: { title: '采购总览', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_procurement_projects',
        path: 'procurement/projects',
        component: 'view.partner_procurement_projects',
        meta: { title: '招标项目管理', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_procurement_project_detail',
        path: 'procurement/projects/:id',
        component: 'view.partner_procurement_project_detail',
        meta: { title: '招标项目详情', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_procurement_plan',
        path: 'procurement/plan',
        component: 'view.partner_procurement_plan',
        meta: { title: '采购方案与立项', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_procurement_notices',
        path: 'procurement/notices',
        component: 'view.partner_procurement_notices',
        meta: { title: '公告发布与管理', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_procurement_registrations',
        path: 'procurement/registrations',
        component: 'view.partner_procurement_registrations',
        meta: { title: '报名与资格审查', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_procurement_deposits',
        path: 'procurement/deposits',
        component: 'view.partner_procurement_deposits',
        meta: { title: '保证金管理', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_procurement_bids',
        path: 'procurement/bids',
        component: 'view.partner_procurement_bids',
        meta: { title: '投标与标书管理', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_procurement_openings',
        path: 'procurement/openings',
        component: 'view.partner_procurement_openings',
        meta: { title: '开标与唱标', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_procurement_evaluations',
        path: 'procurement/evaluations',
        component: 'view.partner_procurement_evaluations',
        meta: { title: '评标管理', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_procurement_awards',
        path: 'procurement/awards',
        component: 'view.partner_procurement_awards',
        meta: { title: '定标与结果公示', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_procurement_suppliers',
        path: 'procurement/suppliers',
        component: 'view.partner_procurement_suppliers',
        meta: { title: '供应商名录', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_procurement_experts',
        path: 'procurement/experts',
        component: 'view.partner_procurement_experts',
        meta: { title: '专家库与随机抽取', constant: true, hideInMenu: true }
      },
      // 20261226-chenweihua：采购数据驾驶舱已并入 /partner/procurement/dashboard（分段器切换），
      // 旧地址重定向到合并页的驾驶舱视图，保证旧链接/AI 跳转仍可用。
      {
        name: 'partner_procurement_cockpit',
        path: 'procurement/cockpit',
        redirect: '/partner/procurement/dashboard?tab=cockpit',
        meta: { title: '采购数据驾驶舱', constant: true, hideInMenu: true }
      },
      {
        name: 'partner_procurement_audit',
        path: 'procurement/audit',
        component: 'view.partner_procurement_audit',
        meta: { title: '流程留痕与审计', constant: true, hideInMenu: true }
      },
      // 20261114-chenweihua：主档批次按目录组织的页面（mdm/supplier/dealer/eco）。
      // 生成版 partner 父路由已被 CUSTOM_ROUTE_OVERRIDE_PREFIXES 排掉，这里手写补齐，
      // 免得排掉生成版后这批目录型页面失配落进 404。
      {
        name: 'partner_mdm',
        path: 'mdm',
        component: 'layout.base',
        meta: { title: '伙伴主数据', constant: true, hideInMenu: true },
        children: [
          {
            name: 'partner_mdm_list',
            path: 'list',
            component: 'view.partner_mdm_list',
            meta: { title: '伙伴档案', constant: true, hideInMenu: true }
          },
          {
            name: 'partner_mdm_detail',
            path: 'detail',
            component: 'view.partner_mdm_detail',
            meta: { title: '伙伴详情', constant: true, hideInMenu: true }
          }
        ]
      },
      {
        name: 'partner_supplier',
        path: 'supplier',
        component: 'layout.base',
        meta: { title: '供应商协同', constant: true, hideInMenu: true },
        children: [
          {
            name: 'partner_supplier_list',
            path: 'list',
            component: 'view.partner_supplier_list',
            meta: { title: '供应商列表', constant: true, hideInMenu: true }
          },
          {
            name: 'partner_supplier_admission',
            path: 'admission',
            component: 'view.partner_supplier_admission',
            meta: { title: '供应商准入', constant: true, hideInMenu: true }
          }
        ]
      },
      {
        name: 'partner_dealer',
        path: 'dealer',
        component: 'layout.base',
        meta: { title: '渠道商管理', constant: true, hideInMenu: true },
        children: [
          {
            name: 'partner_dealer_list',
            path: 'list',
            component: 'view.partner_dealer_list',
            meta: { title: '经销商列表', constant: true, hideInMenu: true }
          },
          {
            name: 'partner_dealer_authorization',
            path: 'authorization',
            component: 'view.partner_dealer_authorization',
            meta: { title: '经销商授权', constant: true, hideInMenu: true }
          }
        ]
      },
      {
        name: 'partner_eco',
        path: 'eco',
        component: 'layout.base',
        meta: { title: '生态协同', constant: true, hideInMenu: true },
        children: [
          {
            name: 'partner_eco_list',
            path: 'list',
            component: 'view.partner_eco_list',
            meta: { title: '生态列表', constant: true, hideInMenu: true }
          }
        ]
      }
    ]
  },
  // 考试管理系统静态演示（20261115-chenweihua，决策 E1 临时演示层）
  //   自包含外壳（exam-shell 自带侧边栏/顶栏），不依赖 OA 登录态与后端。
  //   免登录放行在 guard/route.ts 的 isPublicFreeAccessPath 按 /exam 前缀（仅 import.meta.env.DEV）。
  //   父名 exam 不含下划线，子名 exam_* 含下划线（transform 判据）；视图在 extended-views.ts 登记。
  //   后端落地后整段路由 + 视图 + 豁免一并移除，页面改挂 layout.base + 真实菜单。
  {
    name: 'exam',
    path: '/exam',
    component: 'view.examShell',
    redirect: '/exam/dashboard',
    meta: { title: '考试管理', icon: 'mdi:school-outline', constant: true, hideInMenu: true, keepAlive: false },
    children: [
      {
        name: 'exam_dashboard',
        path: 'dashboard',
        component: 'view.exam_dashboard',
        meta: { title: '工作台', constant: true, hideInMenu: true }
      },
      {
        name: 'exam_questions',
        path: 'questions',
        component: 'view.exam_questions',
        meta: { title: '题库管理', constant: true, hideInMenu: true }
      },
      {
        name: 'exam_papers',
        path: 'papers',
        component: 'view.exam_papers',
        meta: { title: '试卷管理', constant: true, hideInMenu: true }
      },
      {
        name: 'exam_exams',
        path: 'exams',
        component: 'view.exam_exams',
        meta: { title: '考试管理', constant: true, hideInMenu: true }
      },
      {
        name: 'exam_exam_detail',
        path: 'exams/:id',
        component: 'view.exam_exam_detail',
        meta: { title: '考试详情', constant: true, hideInMenu: true }
      },
      {
        name: 'exam_candidates',
        path: 'candidates',
        component: 'view.exam_candidates',
        meta: { title: '考生管理', constant: true, hideInMenu: true }
      },
      {
        name: 'exam_monitor',
        path: 'monitor',
        component: 'view.exam_monitor',
        meta: { title: '监考中心', constant: true, hideInMenu: true }
      },
      {
        name: 'exam_grading',
        path: 'grading',
        component: 'view.exam_grading',
        meta: { title: '阅卷中心', constant: true, hideInMenu: true }
      },
      {
        name: 'exam_scores',
        path: 'scores',
        component: 'view.exam_scores',
        meta: { title: '成绩管理', constant: true, hideInMenu: true }
      },
      {
        name: 'exam_analytics',
        path: 'analytics',
        component: 'view.exam_analytics',
        meta: { title: '统计分析', constant: true, hideInMenu: true }
      },
      {
        name: 'exam_certificates',
        path: 'certificates',
        component: 'view.exam_certificates',
        meta: { title: '证书管理', constant: true, hideInMenu: true }
      },
      {
        name: 'exam_settings',
        path: 'settings',
        component: 'view.exam_settings',
        meta: { title: '考试设置', constant: true, hideInMenu: true }
      },
      {
        name: 'exam_logs',
        path: 'logs',
        component: 'view.exam_logs',
        meta: { title: '操作日志', constant: true, hideInMenu: true }
      },
      {
        name: 'exam_my_exams',
        path: 'my-exams',
        component: 'view.exam_my_exams',
        meta: { title: '我的考试', constant: true, hideInMenu: true }
      },
      {
        name: 'exam_take_exam',
        path: 'take/:examId',
        component: 'view.exam_take_exam',
        meta: { title: '在线考试', constant: true, hideInMenu: true }
      },
      {
        name: 'exam_exam_result',
        path: 'result/:examId',
        component: 'view.exam_exam_result',
        meta: { title: '考试结果', constant: true, hideInMenu: true }
      },
      {
        name: 'exam_my_scores',
        path: 'my-scores',
        component: 'view.exam_my_scores',
        meta: { title: '我的成绩', constant: true, hideInMenu: true }
      },
      {
        name: 'exam_my_certs',
        path: 'my-certs',
        component: 'view.exam_my_certs',
        meta: { title: '我的证书', constant: true, hideInMenu: true }
      }
    ]
  },
  // 采购网站门户（20261115-mavis，对外顶级站点 /procurement）
  //   对外采购网站 + 伙伴统一注册登录门户；内部作业台另挂在 partner 父路由下（见上方 partner_procurement_*）。
  //   父名 procurement 不含下划线 → transform 判为一级路由；生成版同名父路由已在
  //   CUSTOM_ROUTE_OVERRIDE_PREFIXES 里按 'procurement' 前缀排掉（20261114 同名父路由覆盖 404 踩坑）。
  //   子路由 component 用 layout.blank + PqSiteShell 外壳（对外站不带 OA 侧栏）。
  //   dev 免登录放行见 src/router/guard/route.ts 的 isPublicFreeAccessPath。
  {
    name: 'procurement',
    path: '/procurement',
    component: 'layout.blank',
    // 不设 redirect：首页子路由 path 为空，父路径本身即首页地址（与 studio 同口径，避免重定向自环）
    // 20261115-mavis：noPadding——对外站是全屏设计页（外壳自管滚动 + 吸顶顶栏 + 窄屏 fixed 底部导航），
    // GlobalContent 注入的 16px 外框会让站点四周露出背景条、fixed 底部导航与内容错位，故豁免（父级 meta 合并到全部子路由）。
    meta: { title: '采购门户', icon: 'mdi:storefront-outline', constant: true, hideInMenu: true, noPadding: true },
    children: [
      {
        name: 'procurement_home',
        path: '',
        component: 'view.procurement_home',
        meta: { title: '采购门户首页', constant: true, hideInMenu: true }
      },
      {
        name: 'procurement_notices',
        path: 'notices',
        component: 'view.procurement_notices',
        meta: { title: '采购公告', constant: true, hideInMenu: true }
      },
      {
        name: 'procurement_notice_detail',
        path: 'notices/:id',
        component: 'view.procurement_notice_detail',
        meta: { title: '公告详情', constant: true, hideInMenu: true }
      },
      {
        name: 'procurement_results',
        path: 'results',
        component: 'view.procurement_results',
        meta: { title: '结果公示', constant: true, hideInMenu: true }
      },
      {
        name: 'procurement_login',
        path: 'login',
        component: 'view.procurement_login',
        meta: { title: '统一登录', constant: true, hideInMenu: true }
      },
      {
        name: 'procurement_register',
        path: 'register',
        component: 'view.procurement_register',
        meta: { title: '统一注册中心', constant: true, hideInMenu: true }
      },
      {
        name: 'procurement_register_status',
        path: 'register/status',
        component: 'view.procurement_register_status',
        meta: { title: '注册审核状态', constant: true, hideInMenu: true }
      },
      {
        name: 'procurement_workbench',
        path: 'workbench',
        component: 'view.procurement_workbench',
        meta: { title: '角色工作台', constant: true, hideInMenu: true }
      },
      {
        name: 'procurement_bid_center',
        path: 'workbench/bid',
        component: 'view.procurement_bid_center',
        meta: { title: '投标中心', constant: true, hideInMenu: true }
      },
      {
        name: 'procurement_expert_center',
        path: 'workbench/expert',
        component: 'view.procurement_expert_center',
        meta: { title: '专家工作台', constant: true, hideInMenu: true }
      },
      {
        name: 'procurement_dealer_center',
        path: 'workbench/dealer',
        component: 'view.procurement_dealer_center',
        meta: { title: '渠道商工作台', constant: true, hideInMenu: true }
      },
      {
        name: 'procurement_partner_center',
        path: 'workbench/partner',
        component: 'view.procurement_partner_center',
        meta: { title: '生态伙伴工作台', constant: true, hideInMenu: true }
      },
      {
        name: 'procurement_apply',
        path: 'apply/:id',
        component: 'view.procurement_apply',
        meta: { title: '报名与投标', constant: true, hideInMenu: true }
      },
      {
        name: 'procurement_rules',
        path: 'rules',
        component: 'view.procurement_rules',
        meta: { title: '制度与办事指南', constant: true, hideInMenu: true }
      },
      // 20261115-mavis：首页重构新增三个对外页（投诉建议 / 联系我们 / 资讯动态），dev 免登录随 /procurement 前缀放行
      {
        name: 'procurement_feedback',
        path: 'feedback',
        component: 'view.procurement_feedback',
        meta: { title: '投诉建议', constant: true, hideInMenu: true }
      },
      {
        name: 'procurement_contact',
        path: 'contact',
        component: 'view.procurement_contact',
        meta: { title: '联系我们', constant: true, hideInMenu: true }
      },
      {
        name: 'procurement_news',
        path: 'news',
        component: 'view.procurement_news',
        meta: { title: '资讯动态', constant: true, hideInMenu: true }
      },
      {
        name: 'procurement_dashboard',
        path: 'dashboard',
        component: 'view.procurement_dashboard',
        meta: { title: '采购数据看板', constant: true, hideInMenu: true }
      }
    ]
  },
  // 协同任务管理系统（20260822-新增：/collab-task 六大模块）
  // 20261115-chenweihua 生产化收口（优化清单 P0-01/04）：数据走真实后端 /oa/task/*，
  // 20261116-chenweihua 重构 T0-08：演示层已整体移除；去掉 constant 免登录，模块要求登录后访问，
  // 按钮级权限由 hasAuth + perms.ts 常量门控，数据范围由服务端 applyDataScope 强制。
  // 视图注册见 src/store/modules/route/extended-views.ts；规划见 docs/20260822-协同任务管理系统功能规划.md
  {
    name: 'collab-task',
    path: '/collab-task',
    component: 'layout.base',
    redirect: '/collab-task/workbench',
    meta: {
      title: '协同任务',
      icon: 'mdi:clipboard-check-outline',
      order: 59
    },
    children: [
      // 20261116-chenweihua：ct 重构新 IA（T0-09）——手写 collab-task 父路由会覆盖 elegant
      // 生成的同名路由树，新页面必须在此登记（与 extended-views.ts 视图注册配套）。
      {
        name: 'collab-task_my',
        path: '/collab-task/my',
        component: 'view.collab-task_my',
        meta: { title: '我的任务', icon: 'mdi:account-check-outline' }
      },
      {
        name: 'collab-task_space',
        path: '/collab-task/space',
        component: 'view.collab-task_space',
        meta: { title: '项目空间', icon: 'mdi:folder-outline' }
      },
      {
        name: 'collab-task_task_detail',
        path: '/collab-task/task/detail/:id',
        component: 'view.collab-task_task_detail',
        meta: { title: '任务详情', hideInMenu: true }
      },
      // 20261107-chenweihua：任务进度工作台（独立页面，复用 collab-task 的 API 与 store；
      // 删除时移除本条 + extended-views.ts 里的同名视图登记即可）
      {
        name: 'collab-task_workbench',
        path: '/collab-task/workbench',
        component: 'view.collab-task_workbench',
        meta: { title: '任务进度工作台', icon: 'mdi:clipboard-list-outline' }
      },
      {
        name: 'collab-task_dashboard',
        path: '/collab-task/dashboard',
        meta: { title: '工作台', icon: 'mdi:view-dashboard-outline' },
        children: [
          {
            name: 'collab-task_dashboard_global',
            path: '/collab-task/dashboard/global',
            component: 'view.collab-task_dashboard_global',
            meta: { title: '全局数据看板' }
          }
        ]
      },
      {
        name: 'collab-task_lifecycle',
        path: '/collab-task/lifecycle',
        meta: { title: '任务全生命周期', icon: 'mdi:sync-circle-outline' },
        children: [
          {
            name: 'collab-task_lifecycle_create',
            path: '/collab-task/lifecycle/create',
            component: 'view.collab-task_lifecycle_create',
            meta: { title: '任务新建' }
          },
          {
            name: 'collab-task_lifecycle_structure',
            path: '/collab-task/lifecycle/structure',
            component: 'view.collab-task_lifecycle_structure',
            meta: { title: '任务层级结构' }
          },
          {
            name: 'collab-task_lifecycle_assign',
            path: '/collab-task/lifecycle/assign',
            component: 'view.collab-task_lifecycle_assign',
            meta: { title: '任务分配' }
          },
          {
            name: 'collab-task_lifecycle_update',
            path: '/collab-task/lifecycle/update',
            component: 'view.collab-task_lifecycle_update',
            meta: { title: '执行与进度' }
          },
          {
            name: 'collab-task_lifecycle_audit',
            path: '/collab-task/lifecycle/audit',
            component: 'view.collab-task_lifecycle_audit',
            meta: { title: '审计与验收' }
          },
          {
            name: 'collab-task_lifecycle_status',
            path: '/collab-task/lifecycle/status',
            component: 'view.collab-task_lifecycle_status',
            meta: { title: '状态管理' }
          }
        ]
      },
      {
        name: 'collab-task_views',
        path: '/collab-task/views',
        meta: { title: '可视化视图', icon: 'mdi:chart-timeline-variant' },
        children: [
          {
            name: 'collab-task_views_gantt',
            path: '/collab-task/views/gantt',
            component: 'view.collab-task_views_gantt',
            meta: { title: '任务甘特图' }
          },
          {
            name: 'collab-task_views_mindmap',
            path: '/collab-task/views/mindmap',
            component: 'view.collab-task_views_mindmap',
            meta: { title: '任务思维导图' }
          },
          {
            name: 'collab-task_views_chart',
            path: '/collab-task/views/chart',
            component: 'view.collab-task_views_chart',
            meta: { title: '上下级结构图' }
          },
          {
            name: 'collab-task_views_kanban',
            path: '/collab-task/views/kanban',
            component: 'view.collab-task_views_kanban',
            meta: { title: '看板视图' }
          },
          {
            name: 'collab-task_views_list',
            path: '/collab-task/views/list',
            component: 'view.collab-task_views_list',
            meta: { title: '列表视图' }
          },
          {
            name: 'collab-task_views_calendar',
            path: '/collab-task/views/calendar',
            component: 'view.collab-task_views_calendar',
            meta: { title: '日历视图' }
          }
        ]
      },
      {
        name: 'collab-task_collab',
        path: '/collab-task/collab',
        meta: { title: '协作与沟通', icon: 'mdi:comment-multiple-outline' },
        children: [
          {
            name: 'collab-task_collab_collab',
            path: '/collab-task/collab/collab',
            component: 'view.collab-task_collab_collab',
            meta: { title: '任务内协作' }
          },
          {
            name: 'collab-task_collab_share',
            path: '/collab-task/collab/share',
            component: 'view.collab-task_collab_share',
            meta: { title: '任务分享' }
          },
          {
            name: 'collab-task_collab_files',
            path: '/collab-task/collab/files',
            component: 'view.collab-task_collab_files',
            meta: { title: '文件协作' }
          },
          {
            name: 'collab-task_collab_report',
            path: '/collab-task/collab/report',
            component: 'view.collab-task_collab_report',
            meta: { title: '任务汇报' }
          },
          {
            name: 'collab-task_collab_notify',
            path: '/collab-task/collab/notify',
            component: 'view.collab-task_collab_notify',
            meta: { title: '通知与提醒' }
          }
        ]
      },
      {
        name: 'collab-task_monitor',
        path: '/collab-task/monitor',
        meta: { title: '监控与管控', icon: 'mdi:shield-account-outline' },
        children: [
          {
            name: 'collab-task_monitor_view',
            path: '/collab-task/monitor/view',
            component: 'view.collab-task_monitor_view',
            meta: { title: '上级查看' }
          },
          {
            name: 'collab-task_monitor_ops',
            path: '/collab-task/monitor/ops',
            component: 'view.collab-task_monitor_ops',
            meta: { title: '管控操作' }
          },
          {
            name: 'collab-task_monitor_query',
            path: '/collab-task/monitor/query',
            component: 'view.collab-task_monitor_query',
            meta: { title: '任务查询' }
          },
          {
            name: 'collab-task_monitor_risk',
            path: '/collab-task/monitor/risk',
            component: 'view.collab-task_monitor_risk',
            meta: { title: '风险监控' }
          }
        ]
      },
      {
        name: 'collab-task_report',
        path: '/collab-task/report',
        meta: { title: '数据分析与报表', icon: 'mdi:chart-box-outline' },
        children: [
          {
            name: 'collab-task_report_report',
            path: '/collab-task/report/report',
            component: 'view.collab-task_report_report',
            meta: { title: '任务报表' }
          },
          {
            name: 'collab-task_report_detail-table',
            path: '/collab-task/report/detail-table',
            component: 'view.collab-task_report_detail-table',
            meta: { title: '任务明细' }
          },
          {
            name: 'collab-task_report_custom',
            path: '/collab-task/report/custom',
            component: 'view.collab-task_report_custom',
            meta: { title: '自定义报表' }
          },
          {
            name: 'collab-task_config',
            path: '/collab-task/config',
            component: 'view.collab-task_config',
            meta: { title: '任务配置中心' }
          },
          {
            name: 'collab-task_workload',
            path: '/collab-task/workload',
            component: 'view.collab-task_workload',
            meta: { title: '工作量视图' }
          },
          {
            name: 'collab-task_report_detail',
            path: '/collab-task/report/detail/:id?',
            component: 'view.collab-task_report_detail',
            meta: { title: '任务详情', hideInMenu: true }
          }
        ]
      },
      {
        name: 'collab-task_workbench_next',
        path: '/collab-task/workbench-next',
        component: 'view.collab-task_workbench-next',
        meta: { title: '任务中心（新版）', hideInMenu: true }
      }
    ]
  },
  // 旧 /oa/task 入口兜底：历史书签统一回协同任务
  {
    name: 'oa-task',
    path: '/oa/task/:pathMatch(.*)*',
    redirect: '/collab-task/workbench',
    meta: { title: '协同任务', hideInMenu: true }
  },
  // 超级表单实例（20261108-新增：配置 → 实例）
  // 结构：/super-form-instance 列表页 + /super-form-instance/detail 详情页。
  // 路由 name 必须含下划线（super-form-instance_detail 而非 super-form-instance-detail）：
  //    transform.ts 的 isFirstLevelRoute 判据是 `!name.includes('_')`，
  //    name 不含下划线的子路由会被误判成顶层单级路由 → 当 layout 名去 layouts 里找 → 找不到 →
  //    throw → 整条路由被 catch 丢弃 → 静默 404（控制台只打一行 "Layout component not found"）。
  // 视图必须在 src/router/elegant/imports.ts 与 extended-views.ts 登记，
  //    否则 getViewName() 抛错 → 整条路由被丢弃。
  // 20261108-chenweihua（修「实例列表页永远打不开」）：
  // 原先这里写的是两条并列的顶层路由（列表一条、detail 一条），
  //    但自动生成版（elegant 按 views/super-form-instance 目录生成）同名：
  //    parent 'super-form-instance' + 唯一子路由 'super-form-instance_detail'。
  //    createStaticRoutes 里 customRoutes 与生成版同名者「后注册的覆盖先注册的」，
  //    生成版排在后面 ⇒ 路由表里只剩「父路由 + detail 子路由」，
  //    而 transform 会给有子路由的父路由自动加 redirect → 访问 /super-form-instance
  // 被重定向到 /super-form-instance/detail ⇒ 实例列表页永远打不开
  //    （现象：实例详情页空态里的「去实例列表」一点又回到详情页）。
  //    修法：把 'super-form-instance' 整体加入 CUSTOM_ROUTE_OVERRIDE_PREFIXES 排掉生成版，
  //    这里改成父路由 + 两个子路由（列表 index / 详情 detail），与 oa-task 同一套写法。
  //
  // 父路由 name 必须不含下划线（super-form-instance）：
  //    transform.ts 的 isFirstLevelRoute 判据是 `!name.includes('_')`，
  //    带下划线时子路由会被拆平到顶层，而子路由 path 是相对写法，
  //    顶层注册相对 path 会被 vue-router 直接抛 "Route paths should start with a /"。
  // 子路由 name 反而要含下划线（super-form-instance_index / _detail），
  //    否则会被当成顶层单级路由 → 当 layout 名去 layouts 里找 → 找不到 → 整条被丢弃。
  // 视图必须在 src/router/elegant/imports.ts 登记，否则 getViewName() 抛错 → 整条路由被丢弃。
  {
    name: 'super-form-instance',
    path: '/super-form-instance',
    component: 'layout.base',
    redirect: '/super-form-instance/list',
    meta: {
      title: '超级表单实例',
      i18nKey: 'route.super-form-instance',
      icon: 'lucide:file-stack',
      order: 61
    },
    children: [
      {
        name: 'super-form-instance_list',
        path: 'list',
        component: 'view.super-form-instance',
        meta: {
          // 子路由本身不进菜单：菜单项用父路由（点击父路由会 redirect 到 /super-form-instance/list），
          // 侧边栏显示形态与改版前保持一致（一条「超级表单实例」）
          title: '超级表单实例',
          i18nKey: 'route.super-form-instance',
          hideInMenu: true,
          keepAlive: true
        }
      },
      {
        name: 'super-form-instance_detail',
        path: 'detail',
        component: 'view.super-form-instance_detail',
        meta: {
          title: '超级表单实例详情',
          i18nKey: 'route.super-form-instance_detail',
          hideInMenu: true
        }
      }
    ]
  },
  // OKR 目标管理系统（20261010-新增：/okr 十三模块）
  // 数据策略：真实接口（src/service/api/okr.ts），Mock 层已于 20261106 删除。
  // meta.constant: true 只决定「该路由是否出现在菜单里、是否跳过菜单权限校验」，
  // 不等于免登录。src/router/guard/route.ts 自 2026-10-02 起登录判定改为
  //    白名单制（needLogin = !isPublicFreeAccessPath(to)，白名单仅 login/403/404/500/
  //    social-callback），已不再读 meta.constant。因此未登录访问 /okr/** 会被守卫
  // 重定向到登录页 —— 这是全站既有行为，OKR 不为例外，也刻意不加白名单
  //    （加白名单等于在安全架构上为单个模块破例，代价大于「方便看效果」的需求）。
  //    演示时先正常登录即可看到全部 13 个页面。
  // 视图必须在 src/store/modules/route/extended-views.ts 同步登记，
  //    否则 transform.ts 的 getViewName() 抛错 → 整条路由被丢弃 → 静默 404（控制台无报错）。
  // 子路由 name 必须含下划线（okr_dashboard 而非 okr-dashboard）：
  //    transform.ts 的 isFirstLevelRoute 判据是 `!name.includes('_')`，
  //    name 不含下划线的子路由会被误判成顶层单级路由 → 把 'view.okr-dashboard'
  //    当 layout 名去 layouts 里找 → 找不到 → throw → 被 catch 丢弃 →
  //    转换结果 children 为空、13 个页面全部 404，控制台只打一行
  //    "Layout component "view.okr-dashboard" not found"。
  //    本项目初版就是按架构设计文档写成连字符、13 个页面全 404，
  //    由 src/views/okr/__tests__/routes.spec.ts 的真实转换断言发现并锁死。
  //    注意区分：只有「路由 name」用下划线；component key 与 i18nKey 仍用连字符。
  {
    name: 'okr',
    path: '/okr',
    component: 'layout.base',
    redirect: '/okr/dashboard',
    meta: {
      title: 'OKR 目标管理',
      i18nKey: 'route.okr',
      icon: 'lucide:target',
      order: 60
    },
    children: [
      {
        name: 'okr_dashboard',
        path: '/okr/dashboard',
        component: 'view.okr-dashboard',
        meta: {
          title: 'OKR 总览看板',
          i18nKey: 'route.okr-dashboard',
          icon: 'lucide:layout-dashboard'
        }
      },
      {
        name: 'okr_cycle',
        path: '/okr/cycle',
        component: 'view.okr-cycle',
        meta: {
          title: '周期管理',
          i18nKey: 'route.okr-cycle',
          icon: 'lucide:calendar-range'
        }
      },
      {
        name: 'okr_objective',
        path: '/okr/objective',
        component: 'view.okr-objective',
        meta: {
          title: '目标管理',
          i18nKey: 'route.okr-objective',
          icon: 'lucide:goal'
        }
      },
      {
        name: 'okr_objective_detail',
        path: '/okr/objective/detail',
        component: 'view.okr-objective-detail',
        meta: {
          title: '目标详情',
          i18nKey: 'route.okr-objective-detail',
          icon: 'lucide:goal'
        }
      },
      // 20261110-chenweihua：OKR 关系图谱（周期/父目标/子目标/目标/KR/任务/项目一张连线图看清）。
      // 入口在目标详情页「关系图谱」按钮；不挂菜单（hideInMenu），只按 id 直达。
      {
        name: 'okr_graph',
        path: '/okr/graph',
        component: 'view.okr-graph',
        meta: {
          title: 'OKR 关系图谱',
          i18nKey: 'route.okr-graph',
          icon: 'lucide:waypoints',
          hideInMenu: true
        }
      },
      // 20261110-chenweihua：OKR 甘特图视图（周期→目标→KR→计划/任务→关联事项 时间线）
      {
        name: 'okr_gantt',
        path: '/okr/gantt',
        component: 'view.okr-gantt',
        meta: {
          title: 'OKR 甘特图',
          i18nKey: 'route.okr-gantt',
          icon: 'lucide:gantt-chart'
        }
      },
      {
        name: 'okr_key_result',
        path: '/okr/key-result',
        component: 'view.okr-key-result',
        meta: {
          title: '关键结果',
          i18nKey: 'route.okr-key-result',
          icon: 'lucide:list-checks'
        }
      },
      {
        name: 'okr_key_result_detail',
        path: '/okr/key-result/detail',
        component: 'view.okr-key-result-detail',
        meta: {
          title: 'KR 详情',
          i18nKey: 'route.okr-key-result-detail',
          icon: 'lucide:list-checks'
        }
      },
      {
        name: 'okr_checkin',
        path: '/okr/checkin',
        component: 'view.okr-checkin',
        meta: {
          title: '进度跟踪',
          i18nKey: 'route.okr-checkin',
          icon: 'lucide:pen-line'
        }
      },
      {
        name: 'okr_checkin_calendar',
        path: '/okr/checkin/calendar',
        component: 'view.okr-checkin-calendar',
        meta: {
          title: '打卡日历',
          i18nKey: 'route.okr-checkin-calendar',
          icon: 'lucide:calendar-days'
        }
      },
      {
        name: 'okr_review',
        path: '/okr/review',
        component: 'view.okr-review',
        meta: {
          title: '复盘沉淀',
          i18nKey: 'route.okr-review',
          icon: 'lucide:book-open-check'
        }
      },
      {
        name: 'okr_score',
        path: '/okr/score',
        component: 'view.okr-score',
        meta: {
          title: '评分结算',
          i18nKey: 'route.okr-score',
          icon: 'lucide:scale'
        }
      },
      {
        name: 'okr_change',
        path: '/okr/change',
        component: 'view.okr-change',
        meta: {
          title: '变更记录',
          i18nKey: 'route.okr-change',
          icon: 'lucide:history'
        }
      },
      {
        name: 'okr_risk',
        path: '/okr/risk',
        component: 'view.okr-risk',
        meta: {
          title: '风险看板',
          i18nKey: 'route.okr-risk',
          icon: 'lucide:triangle-alert'
        }
      },
      {
        name: 'okr_stat',
        path: '/okr/stat',
        component: 'view.okr-stat',
        meta: {
          title: '统计可视化',
          i18nKey: 'route.okr-stat',
          icon: 'lucide:chart-radar'
        }
      }
    ]
  },
  // OKR 总览看板独立访问路由（20261116-chenweihua）
  // 与 /okr/dashboard 渲染同一张看板，区别是自带左侧 OKR 模块菜单，且菜单切换的页面
  // 直接在右侧内容区渲染（不跳出到带系统框架的 /okr/*）。
  // 做法与 /exam 的 exam-shell 完全同款：父路由 component 直接是自带侧栏的外壳
  // （view.okr-dashboards），子路由复用既有 OKR 视图 key，由外壳内的 RouterView 承载。
  // 约束：
  // 1) 父路由 name 不含下划线（顶层），子路由 name 必须含下划线 —— transform 的
  //    isFirstLevelRoute 判据是 `!name.includes('_')`，漏下划线会被当成顶层单级路由；
  // 2) 带 children 的顶层路由 component 只能写 'view.xxx'（不能写 layout.xxx$view.xxx，
  //    那条只适用于无子路由的单级路由，否则整串被当 layout 名找不到 → 静默 404）；
  // 3) constant + hideInMenu：仅按地址直达，不进菜单、不参与菜单权限过滤，
  //    页面内接口仍按登录态与后端权限鉴权；
  // 4) 子路由视图 key 沿用 extended-views.ts 里已登记的 okr-*，无需新增登记。
  {
    name: 'okr-dashboards',
    path: '/okr/dashboards',
    component: 'view.okr-dashboards',
    redirect: '/okr/dashboards/dashboard',
    meta: { title: 'OKR 总览看板', i18nKey: 'route.okr-dashboard', constant: true, hideInMenu: true, keepAlive: false },
    children: [
      {
        name: 'okr-dashboards_dashboard',
        path: 'dashboard',
        component: 'view.okr-dashboard',
        meta: { title: 'OKR 总览看板', i18nKey: 'route.okr-dashboard', constant: true, hideInMenu: true }
      },
      {
        name: 'okr-dashboards_cycle',
        path: 'cycle',
        component: 'view.okr-cycle',
        meta: { title: '周期管理', i18nKey: 'route.okr-cycle', constant: true, hideInMenu: true }
      },
      {
        name: 'okr-dashboards_objective',
        path: 'objective',
        component: 'view.okr-objective',
        meta: { title: '目标管理', i18nKey: 'route.okr-objective', constant: true, hideInMenu: true }
      },
      {
        name: 'okr-dashboards_key-result',
        path: 'key-result',
        component: 'view.okr-key-result',
        meta: { title: '关键结果', i18nKey: 'route.okr-key-result', constant: true, hideInMenu: true }
      },
      {
        name: 'okr-dashboards_gantt',
        path: 'gantt',
        component: 'view.okr-gantt',
        meta: { title: 'OKR 甘特图', i18nKey: 'route.okr-gantt', constant: true, hideInMenu: true }
      },
      {
        name: 'okr-dashboards_checkin',
        path: 'checkin',
        component: 'view.okr-checkin',
        meta: { title: '进度跟踪', i18nKey: 'route.okr-checkin', constant: true, hideInMenu: true }
      },
      {
        name: 'okr-dashboards_checkin-calendar',
        path: 'checkin/calendar',
        component: 'view.okr-checkin-calendar',
        meta: { title: '打卡日历', i18nKey: 'route.okr-checkin-calendar', constant: true, hideInMenu: true }
      },
      {
        name: 'okr-dashboards_risk',
        path: 'risk',
        component: 'view.okr-risk',
        meta: { title: '风险看板', i18nKey: 'route.okr-risk', constant: true, hideInMenu: true }
      },
      {
        name: 'okr-dashboards_review',
        path: 'review',
        component: 'view.okr-review',
        meta: { title: '复盘沉淀', i18nKey: 'route.okr-review', constant: true, hideInMenu: true }
      },
      {
        name: 'okr-dashboards_score',
        path: 'score',
        component: 'view.okr-score',
        meta: { title: '评分结算', i18nKey: 'route.okr-score', constant: true, hideInMenu: true }
      },
      {
        name: 'okr-dashboards_stat',
        path: 'stat',
        component: 'view.okr-stat',
        meta: { title: '统计可视化', i18nKey: 'route.okr-stat', constant: true, hideInMenu: true }
      },
      {
        name: 'okr-dashboards_change',
        path: 'change',
        component: 'view.okr-change',
        meta: { title: '变更记录', i18nKey: 'route.okr-change', constant: true, hideInMenu: true }
      }
    ]
  },
  // 数据库管理工作台（20261015-chenweihua：由 elegant 自动生成改为 customRoutes 手工注册）
  //
  // 为什么必须手工注册（生成器结构性地补不出这个 component）：
  // elegant-router 推导 routeName 时会丢掉下划线开头的目录段
  //   （@elegant-router/core 的 N() 里 `c.filter(g => !g.startsWith('_'))`），于是
  //     src/views/_business/database/database/index.vue → routeName 'database'
  //   与顶层容器路由 'database' 撞名；core 的 O() 建 maps 时 `if (!e.has(a))`
  //   先到先得，maps['database'] 被 data/index.vue 先占掉 ⇒
  // 生成出的 database_database 记录永远拿不到 component。
  //   转成 vue 路由后它是个「无 component + redirect 到第一个子路由」的空壳，
  //   /database/database（连接管理页）因此根本渲染不出来。
  //   同形态的 onlineform_onlineform 至今同样不可达，日后再照本段收口。
  //
  // 顺带修正 /database 的落点：原 redirect 指向第一个子路由 /database/database/data，
  //   从菜单点「数据库管理」会直接落进一个没选连接的数据浏览页，只看到空状态引导。
  //   现在先回连接列表页，由用户显式选择连接后再进入 SQL / 数据浏览。
  //
  // 注意：这三个路由不带 constant，仍走 authRoutes 保持登录鉴权；
  //   同名自动生成路由由 CUSTOM_ROUTE_OVERRIDE_PREFIXES 排除。
  {
    name: 'database',
    path: '/database',
    component: 'layout.base',
    redirect: '/database/database',
    meta: {
      title: '数据库管理',
      i18nKey: 'route.database',
      icon: 'lucide:database'
    },
    children: [
      {
        name: 'database_database',
        path: '/database/database',
        component: 'view.database_database',
        meta: {
          title: '连接管理',
          i18nKey: 'route.database_database'
        }
      },
      {
        name: 'database_database_sql',
        path: '/database/database/sql',
        component: 'view.database_database_sql',
        meta: {
          title: 'SQL查询',
          i18nKey: 'route.database_database_sql'
        }
      },
      {
        name: 'database_database_data',
        path: '/database/database/data',
        component: 'view.database_database_data',
        meta: {
          title: '数据浏览',
          i18nKey: 'route.database_database_data'
        }
      }
    ]
  },

  // 20261104-信息文章平台（/info 十五页）
  // 20261119-chenweihua：父路由组件由 layout.base 换成 view.infoShell（与 partnerShell / indicatorShell 同一手法）：
  // 外壳自带左导航/通用顶栏，挂父路由这一层才常驻，跳转只换内容区；
  // 子页导航改由外壳侧栏承担，主菜单只保留父级入口，子路由全部 hideInMenu。
  // 原 10 条扁平路由（layout.base$view.info_*）收拢进父路由，name/path 不变，
  // 应用内 router.push 与后端菜单 routePath 均不受影响；activePath 随之移除
  // （子页不再渲染进 OA 框架，菜单高亮由外壳侧栏承担）。
  // info_my / info_system 等目录型页原由 elegant-router 生成，现一并收拢手写登记，
  // 生成版由 CUSTOM_ROUTE_OVERRIDE_PREFIXES 的 'info' 前缀整体排除（否则登录后同名覆盖，外壳被 layout.base 顶掉）。
  // 20261123：info_special / info_special_detail 随专题功能下线，不再登记。
  // 20261127-chenweihua：info_video 随视频页整体下线，页面/路由/左导航/videoFlag 过滤链一并移除。
  // 子路由 name 必须含下划线（transform.ts 的 isFirstLevelRoute 判据），
  // 外壳视图已在 extended-views.ts 登记（缺登记整条被丢弃 → 404）。
  {
    name: 'info',
    path: '/info',
    component: 'view.infoShell',
    redirect: '/info/portal',
    meta: {
      title: '信息平台',
      i18nKey: 'route.info',
      icon: 'lucide:newspaper',
      order: 64,
      constant: true
    },
    children: [
      {
        name: 'info_portal',
        path: '/info/portal',
        component: 'view.info_portal',
        meta: { title: '信息首页', i18nKey: 'route.info_portal', constant: true, hideInMenu: true, keepAlive: true }
      },
      {
        name: 'info_portal_column',
        path: '/info/portal/column',
        component: 'view.info_portal_column',
        meta: { title: '信息中心', i18nKey: 'route.info_portal_column', constant: true, hideInMenu: true }
      },
      {
        name: 'info_news_list',
        path: '/info/news/list',
        component: 'view.info_news_list',
        meta: { title: '信息列表', i18nKey: 'route.info_news_list', constant: true, hideInMenu: true, keepAlive: true }
      },
      {
        name: 'info_news_detail',
        path: '/info/news/detail/:id',
        component: 'view.info_news_detail',
        props: true,
        meta: {
          title: '信息详情',
          i18nKey: 'route.info_news_detail',
          constant: true,
          hideInMenu: true,
          keepAlive: true
        }
      },
      {
        name: 'info_news_stat',
        path: '/info/news/stat',
        component: 'view.info_news_stat',
        meta: { title: '信息统计', i18nKey: 'route.info_news_stat', constant: true, hideInMenu: true }
      },
      {
        name: 'info_news_publish',
        path: '/info/news/publish',
        component: 'view.info_news_publish',
        meta: { title: '新建新闻', i18nKey: 'route.info_news_publish', constant: true, hideInMenu: true }
      },
      {
        name: 'info_system',
        path: '/info/system',
        component: 'view.info_system',
        meta: { title: '信息系统', i18nKey: 'route.info_system', hideInMenu: true }
      },
      {
        name: 'info_system_config',
        path: '/info/system/config',
        component: 'view.info_system_config',
        meta: { title: '信息配置', i18nKey: 'route.info_system_config', constant: true, hideInMenu: true }
      },
      // 公告管理：/fe/info-c/manage/notice/{page,delete} 与公告发布接口的消费页，
      // 全员公告的已读人数、个人消息的已读状态都在这一页对账。
      {
        name: 'info_system_notice',
        path: '/info/system/notice',
        component: 'view.info_system_notice',
        meta: { title: '公告管理', i18nKey: 'route.info_system_notice', constant: true, hideInMenu: true }
      },
      {
        name: 'info_my',
        path: '/info/my',
        component: 'view.info_my',
        meta: { title: '我的信息', i18nKey: 'route.info_my', hideInMenu: true }
      }
    ]
  },

  // 20261119-chenweihua：/info/article/ 三条历史跳转别名（旧 views/info/article/ 已删除，
  // 详情页与发布页收口到 views/info/news/**）。原登记在 dynamicConstantRoutes 里——那是个死容器
  // （meta.constant 项被 createDynamicRoutes 归到 constantRoutes 后整份丢弃，static 模式又不读它），
  // 别名从未进过路由表；随 info 外壳改造一并移到 customRoutes，历史链接、收藏与外部入口真正可用。
  {
    name: 'route_alias_info_article_detail',
    path: '/info/article/detail/:id',
    // 20261129：vue-router 4.6 的 redirect 回调签名是 (to: RouteLocationGeneric, from) => ...，
    // 显式标 RouteLocationNormalized 会因逆变（name 不可为 null）报 TS2322，交给上下文推导即可。
    redirect: to => ({
      path: `/info/news/detail/${to.params.id}`
    }),
    meta: {
      title: '文章详情别名',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'route_alias_info_article_editor',
    path: '/info/article/editor',
    redirect: '/info/news/publish',
    meta: {
      title: '发布文章别名',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'route_alias_info_article_editor_id',
    path: '/info/article/editor/:id',
    redirect: to => ({
      path: '/info/news/publish',
      query: { id: to.params.id }
    }),
    meta: {
      title: '编辑文章别名',
      constant: true,
      hideInMenu: true
    }
  },

  // 合同中心（新版）
  // 旧合同 UI 的入口在这里统一改为重定向：外部按旧路由名跳转仍然可达，
  // 但不再渲染旧页面；旧组件文件暂留供 CRM / 日历 / OKR 等引用，后端阶段再整体清理。
  {
    name: 'contract-hub',
    path: '/contract-hub',
    component: 'view.contract-hub-shell',
    redirect: '/contract-hub/workbench',
    meta: {
      title: '合同中心',
      i18nKey: 'route.oa_contract',
      icon: 'i-ant-design-file-text-outlined',
      order: 7,
      constant: true
    },
    children: [
      {
        name: 'contract-hub_workbench',
        path: '/contract-hub/workbench',
        component: 'view.contract-hub-workbench',
        meta: { title: '工作台', i18nKey: 'route.oa_contract_home', hideInMenu: true }
      },
      {
        name: 'contract-hub_ledger',
        path: '/contract-hub/ledger',
        component: 'view.contract-hub-ledger',
        meta: { title: '合同台账', i18nKey: 'route.oa_contract_list', hideInMenu: true }
      },
      {
        name: 'contract-hub_detail',
        path: '/contract-hub/detail/:id',
        component: 'view.contract-hub-detail',
        props: true,
        meta: { title: '合同详情', i18nKey: 'route.oa_contract_detail', hideInMenu: true }
      },
      {
        name: 'contract-hub_parties',
        path: '/contract-hub/parties',
        component: 'view.contract-hub-parties',
        meta: { title: '相对方与组织', hideInMenu: true }
      },
      {
        name: 'contract-hub_insights',
        path: '/contract-hub/insights',
        component: 'view.contract-hub-insights',
        meta: { title: '洞察报表', hideInMenu: true }
      },
      {
        name: 'contract-hub_governance',
        path: '/contract-hub/governance',
        component: 'view.contract-hub-governance',
        meta: { title: '治理与设置', hideInMenu: true }
      },
      {
        name: 'contract-hub_templates',
        path: '/contract-hub/templates',
        component: 'view.contract-hub-templates',
        meta: { title: '范本与条款', hideInMenu: true }
      },
      {
        name: 'contract-hub_seals',
        path: '/contract-hub/seals',
        component: 'view.contract-hub-seals',
        meta: { title: '印章台账', hideInMenu: true }
      },
      {
        name: 'contract-hub_obligations',
        path: '/contract-hub/obligations',
        component: 'view.contract-hub-obligations',
        meta: { title: '义务中心', hideInMenu: true }
      },
      {
        name: 'contract-hub_renewals',
        path: '/contract-hub/renewals',
        component: 'view.contract-hub-renewals',
        meta: { title: '续签管道', hideInMenu: true }
      },
      {
        name: 'contract-hub_matching',
        path: '/contract-hub/matching',
        component: 'view.contract-hub-matching',
        meta: { title: '三单匹配', hideInMenu: true }
      },
      {
        name: 'contract-hub_family',
        path: '/contract-hub/family',
        component: 'view.contract-hub-family',
        meta: { title: '合同族谱', hideInMenu: true }
      },
      {
        name: 'contract-hub_audit',
        path: '/contract-hub/audit',
        component: 'view.contract-hub-audit',
        meta: { title: '审计轨迹', hideInMenu: true }
      }
    ]
  },

  // 旧入口重定向别名：保留路由名，避免 CRM / OKR / 门户等按 name 跳转时抛错。
  {
    name: 'oa-contract',
    path: '/oa/contract',
    redirect: '/contract-hub/workbench',
    meta: { title: '合同管理', i18nKey: 'route.oa_contract', constant: true, hideInMenu: true }
  },
  {
    name: 'oa_contract_home',
    path: '/oa/contract/home',
    redirect: '/contract-hub/workbench',
    meta: { title: '合同首页', i18nKey: 'route.oa_contract_home', constant: true, hideInMenu: true }
  },
  {
    name: 'oa_contract_list',
    path: '/oa/contract/list',
    redirect: '/contract-hub/ledger',
    meta: { title: '合同列表', i18nKey: 'route.oa_contract_list', constant: true, hideInMenu: true }
  },
  {
    name: 'oa_contract_detail',
    path: '/oa/contract/detail/:id',
    redirect: to => ({ path: `/contract-hub/detail/${to.params.id}`, query: to.query }),
    meta: { title: '合同详情', i18nKey: 'route.oa_contract_detail', constant: true, hideInMenu: true }
  },
  {
    name: 'oa_contract_add',
    path: '/oa/contract/add',
    redirect: '/contract-hub/ledger',
    meta: { title: '新建合同', i18nKey: 'route.oa_contract_add', constant: true, hideInMenu: true }
  },
  {
    name: 'oa_contract_plan',
    path: '/oa/contract/plan/:id',
    redirect: to => ({ path: `/contract-hub/detail/${to.params.id}`, query: to.query }),
    meta: { title: '合同计划', i18nKey: 'route.oa_contract_plan', constant: true, hideInMenu: true }
  },
  {
    name: 'contract_contract',
    path: '/contract/contract',
    redirect: '/contract-hub/workbench',
    meta: { title: '合同中心', constant: true, hideInMenu: true }
  },
  {
    name: 'contract_contract_dashboard',
    path: '/contract/contract/dashboard',
    redirect: '/contract-hub/workbench',
    meta: { title: '合同工作台', constant: true, hideInMenu: true }
  },
  {
    name: 'contract_contract_list',
    path: '/contract/contract/list',
    redirect: '/contract-hub/ledger',
    meta: { title: '合同台账', constant: true, hideInMenu: true }
  },
  {
    name: 'contract_contract_detail',
    path: '/contract/contract/detail',
    redirect: to => ({ path: '/contract-hub/detail', query: to.query }),
    meta: { title: '合同详情', constant: true, hideInMenu: true }
  },
  {
    name: 'contract_contract_plan',
    path: '/contract/contract/plan',
    redirect: '/contract-hub/ledger',
    meta: { title: '合同计划', constant: true, hideInMenu: true }
  },
  // 旧独立外壳路径重定向到新版合同中心，保留路由名供既有代码按名跳转。
  {
    name: 'oa-contract-homes',
    path: '/oa/contract/homes',
    redirect: '/contract-hub/workbench',
    meta: { title: '合同工作台', i18nKey: 'route.oa_contract', constant: true, hideInMenu: true }
  },
  {
    name: 'oa-contract-homes_home',
    path: '/oa/contract/homes/home',
    redirect: '/contract-hub/workbench',
    meta: { title: '合同工作台', i18nKey: 'route.oa_contract_home', constant: true, hideInMenu: true }
  },
  {
    name: 'oa-contract-homes_list',
    path: '/oa/contract/homes/list',
    redirect: '/contract-hub/ledger',
    meta: { title: '合同列表', i18nKey: 'route.oa_contract_list', constant: true, hideInMenu: true }
  },
  {
    name: 'oa-contract-homes_add',
    path: '/oa/contract/homes/add',
    redirect: '/contract-hub/ledger',
    meta: { title: '新建合同', i18nKey: 'route.oa_contract_add', constant: true, hideInMenu: true }
  },
  // 20261115-chenweihua：指标在线动态监测（/indicator 九页 + 指标详情）
  //
  // 视图全部是扁平文件（views/indicator/home.vue 等），elegant-router 只扫
  // **/index.vue 与 **/[param].vue，故不会产出同名生成版，无需进
  // CUSTOM_ROUTE_OVERRIDE_PREFIXES。
  // 子路由 name 必须含下划线（transform.ts 的 isFirstLevelRoute 判据），
  // component key 用连字符，且必须在 extended-views.ts 同步登记。
  // 20261119-chenweihua：父路由组件由 layout.base 换成 view.indicatorShell（与 partnerShell 同一手法）：
  // 外壳自带左导航/通用顶栏，挂父路由这一层才常驻，跳转只换内容区；
  // 子页导航改由外壳侧栏承担，主菜单只保留父级入口，子路由全部 hideInMenu。
  {
    name: 'indicator',
    path: '/indicator',
    component: 'view.indicatorShell',
    redirect: '/indicator/home',
    meta: {
      title: '指标在线动态监测',
      icon: 'lucide:activity',
      order: 62,
      constant: true
    },
    children: [
      {
        name: 'indicator_home',
        path: '/indicator/home',
        component: 'view.indicator-home',
        meta: { title: '监测首页', icon: 'lucide:layout-dashboard', order: 1, hideInMenu: true }
      },
      {
        name: 'indicator_monitor',
        path: '/indicator/monitor',
        component: 'view.indicator-monitor',
        meta: { title: '指标监测', icon: 'lucide:chart-line', order: 2, hideInMenu: true }
      },
      {
        name: 'indicator_detail',
        path: '/indicator/detail/:id',
        component: 'view.indicator-detail',
        meta: { title: '指标详情', icon: 'lucide:file-search', hideInMenu: true }
      },
      {
        name: 'indicator_dict',
        path: '/indicator/dict',
        component: 'view.indicator-dict',
        meta: { title: '指标字典', icon: 'lucide:book-open', order: 3, hideInMenu: true }
      },
      {
        name: 'indicator_alert',
        path: '/indicator/alert',
        component: 'view.indicator-alert',
        meta: { title: '监测预警', icon: 'lucide:bell-ring', order: 4, hideInMenu: true }
      },
      {
        name: 'indicator_quality',
        path: '/indicator/quality',
        component: 'view.indicator-quality',
        meta: { title: '数据质量', icon: 'lucide:shield-check', order: 5, hideInMenu: true }
      },
      {
        name: 'indicator_ticket',
        path: '/indicator/ticket',
        component: 'view.indicator-ticket',
        meta: { title: '工单督办', icon: 'lucide:clipboard-list', order: 6, hideInMenu: true }
      },
      {
        name: 'indicator_assess',
        path: '/indicator/assess',
        component: 'view.indicator-assess',
        meta: { title: '考核对标', icon: 'lucide:trophy', order: 7, hideInMenu: true }
      },
      {
        name: 'indicator_scene',
        path: '/indicator/scene',
        component: 'view.indicator-scene',
        meta: { title: '场景库', icon: 'lucide:layers', order: 8, hideInMenu: true }
      },
      {
        name: 'indicator_ops',
        path: '/indicator/ops',
        component: 'view.indicator-ops',
        meta: { title: '运营管控', icon: 'lucide:settings-2', order: 9, hideInMenu: true }
      },
      {
        name: 'indicator_lineage',
        path: '/indicator/lineage',
        component: 'view.indicator-lineage',
        meta: { title: '指标血缘', icon: 'lucide:git-branch', order: 10, hideInMenu: true }
      },
      {
        name: 'indicator_subscribe',
        path: '/indicator/subscribe',
        component: 'view.indicator-subscribe',
        meta: { title: '订阅与通知', icon: 'lucide:bell-plus', order: 11, hideInMenu: true }
      }
    ]
  },
  // 20261116-chenweihua：数据查询系统（/data-query 列表 / 编辑 / 详情）
  //
  // 视图是扁平文件（views/dataquery/list.vue 等），elegant-router 只扫
  // **/index.vue 与 **/[param].vue，故不会产出同名生成版，无需进
  // CUSTOM_ROUTE_OVERRIDE_PREFIXES。
  // 子路由 name 必须含下划线（transform.ts 的 isFirstLevelRoute 判据），
  // component key 用连字符且已在 extended-views.ts 同步登记（缺登记整条被丢弃 → 404）。
  // 对外公开的查询页 /dq/{code} 不在本文件：未登录时动态路由尚未注册，
  // 只能走 builtin.ts 的常量路由（DATAQUERY_OPEN_ANON_ROUTE）。
  {
    name: 'data-query',
    path: '/data-query',
    component: 'layout.base',
    redirect: '/data-query/list',
    meta: {
      title: '数据查询系统',
      icon: 'lucide:database',
      order: 63,
      constant: true
    },
    children: [
      {
        name: 'data_query_list',
        path: '/data-query/list',
        component: 'view.dataquery-list',
        meta: { title: '数据查询系统', icon: 'lucide:search', order: 1 }
      },
      {
        name: 'data_query_edit',
        path: '/data-query/edit',
        component: 'view.dataquery-edit',
        meta: { title: '配置查询系统', icon: 'lucide:settings-2', order: 2, hideInMenu: true }
      },
      {
        name: 'data_query_detail',
        path: '/data-query/detail/:id',
        component: 'view.dataquery-detail',
        meta: { title: '查询系统详情', icon: 'lucide:file-text', order: 3, hideInMenu: true }
      }
    ]
  },
  // 20261115-chenweihua：人事管理 P0 演示域。layout.base 保证菜单打开进标签栏（规范 §1.2）。
  // 演示期 constant 路由进静态菜单；后端落地后改挂真实菜单并移除演示层。
  // 视图全部是扁平文件（views/hr/core/org.vue 等），elegant-router 只扫
  // **/index.vue 与 **/[param].vue，不会产出同名生成版，无需进 CUSTOM_ROUTE_OVERRIDE_PREFIXES。
  {
    name: 'hr',
    path: '/hr',
    component: 'layout.base',
    redirect: '/hr/workspace',
    meta: { title: '人事管理', icon: 'mdi:account-tie', constant: true },
    children: [
      {
        name: 'hr_workspace',
        path: 'workspace',
        component: 'view.hr_workspace',
        meta: { title: '人事工作台', constant: true, standalone: true, hideInMenu: true }
      },
      {
        name: 'hr_core_org',
        path: 'core/org',
        component: 'view.hr_core_org',
        meta: { title: '组织与编制', constant: true }
      },
      {
        name: 'hr_core_job_level',
        path: 'core/job-level',
        component: 'view.hr_core_job_level',
        meta: { title: '岗位职级', constant: true }
      },
      {
        name: 'hr_core_roster',
        path: 'core/roster',
        component: 'view.hr_core_roster',
        meta: { title: '员工花名册', constant: true }
      },
      {
        name: 'hr_core_profile',
        path: 'core/profile/:id',
        component: 'view.hr_core_profile',
        meta: { title: '员工档案', constant: true, hideInMenu: true }
      },
      {
        name: 'hr_core_onboarding',
        path: 'core/onboarding',
        component: 'view.hr_core_onboarding',
        meta: { title: '入职管理', constant: true }
      },
      {
        name: 'hr_core_regularization',
        path: 'core/regularization',
        component: 'view.hr_core_regularization',
        meta: { title: '转正管理', constant: true }
      },
      {
        name: 'hr_core_transfer',
        path: 'core/transfer',
        component: 'view.hr_core_transfer',
        meta: { title: '人事异动', constant: true }
      },
      {
        name: 'hr_core_offboarding',
        path: 'core/offboarding',
        component: 'view.hr_core_offboarding',
        meta: { title: '离职管理', constant: true }
      },
      {
        name: 'hr_core_contract',
        path: 'core/contract',
        component: 'view.hr_core_contract',
        meta: { title: '合同管理', constant: true }
      },
      {
        name: 'hr_core_reward_punishment',
        path: 'core/reward-punishment',
        component: 'view.hr_core_reward_punishment',
        meta: { title: '奖惩管理', constant: true }
      },
      {
        name: 'hr_core_certificate',
        path: 'core/certificate',
        component: 'view.hr_core_certificate',
        meta: { title: '证照管理', constant: true }
      },
      {
        name: 'hr_core_talent',
        path: 'core/talent',
        component: 'view.hr_core_talent',
        meta: { title: '人才库', constant: true }
      },
      {
        name: 'hr_core_blacklist',
        path: 'core/blacklist',
        component: 'view.hr_core_blacklist',
        meta: { title: '黑名单', constant: true }
      },
      {
        name: 'hr_core_change_log',
        path: 'core/change-log',
        component: 'view.hr_core_change_log',
        meta: { title: '变更台账', constant: true }
      },
      {
        name: 'hr_core_reminder',
        path: 'core/reminder',
        component: 'view.hr_core_reminder',
        meta: { title: '提醒中心', constant: true }
      },
      // 20261116-chenweihua：P1 考勤假期 10 页（Task 3 占位接入，layout.base 继承父路由）。
      {
        name: 'hr_att_shift',
        path: 'attendance/shift',
        component: 'view.hr_att_shift',
        meta: { title: '班次管理', constant: true }
      },
      {
        name: 'hr_att_group',
        path: 'attendance/group',
        component: 'view.hr_att_group',
        meta: { title: '考勤组', constant: true }
      },
      {
        name: 'hr_att_schedule',
        path: 'attendance/schedule',
        component: 'view.hr_att_schedule',
        meta: { title: '排班管理', constant: true }
      },
      {
        name: 'hr_att_punch',
        path: 'attendance/punch',
        component: 'view.hr_att_punch',
        meta: { title: '打卡记录', constant: true }
      },
      {
        name: 'hr_att_leave_type',
        path: 'attendance/leave-type',
        component: 'view.hr_att_leave_type',
        meta: { title: '假期类型', constant: true }
      },
      {
        name: 'hr_att_leave_balance',
        path: 'attendance/leave-balance',
        component: 'view.hr_att_leave_balance',
        meta: { title: '假期余额', constant: true }
      },
      {
        name: 'hr_att_request',
        path: 'attendance/request',
        component: 'view.hr_att_request',
        meta: { title: '假勤单据', constant: true }
      },
      {
        name: 'hr_att_daily',
        path: 'attendance/daily',
        component: 'view.hr_att_daily',
        meta: { title: '考勤日汇总', constant: true }
      },
      {
        name: 'hr_att_monthly',
        path: 'attendance/monthly',
        component: 'view.hr_att_monthly',
        meta: { title: '考勤月报', constant: true }
      },
      {
        name: 'hr_att_exception',
        path: 'attendance/exception',
        component: 'view.hr_att_exception',
        meta: { title: '考勤异常', constant: true }
      },
      // 20261116-chenweihua：P2 薪酬福利 8 页（Task 3 占位接入，layout.base 继承父路由）。
      {
        name: 'hr_pay_salary_structure',
        path: 'payroll/salary-structure',
        component: 'view.hr_pay_salary_structure',
        meta: { title: '薪资结构', constant: true }
      },
      {
        name: 'hr_pay_salary_profile',
        path: 'payroll/salary-profile',
        component: 'view.hr_pay_salary_profile',
        meta: { title: '定薪档案', constant: true }
      },
      {
        name: 'hr_pay_social_scheme',
        path: 'payroll/social-scheme',
        component: 'view.hr_pay_social_scheme',
        meta: { title: '社保方案', constant: true }
      },
      {
        name: 'hr_pay_social_enrollment',
        path: 'payroll/social-enrollment',
        component: 'view.hr_pay_social_enrollment',
        meta: { title: '参保登记', constant: true }
      },
      {
        name: 'hr_pay_tax_deduction',
        path: 'payroll/tax-deduction',
        component: 'view.hr_pay_tax_deduction',
        meta: { title: '专项附加扣除', constant: true }
      },
      {
        name: 'hr_pay_payroll_run',
        path: 'payroll/payroll-run',
        component: 'view.hr_pay_payroll_run',
        meta: { title: '月度核算', constant: true }
      },
      {
        name: 'hr_pay_payslip',
        path: 'payroll/payslip',
        component: 'view.hr_pay_payslip',
        meta: { title: '工资条', constant: true }
      },
      {
        name: 'hr_pay_bank_export',
        path: 'payroll/bank-export',
        component: 'view.hr_pay_bank_export',
        meta: { title: '银行代发', constant: true }
      },
      // 20261116-chenweihua：P3 招聘 5 页（Task 3 占位接入，layout.base 继承父路由）。
      {
        name: 'hr_rec_demand',
        path: 'recruit/demand',
        component: 'view.hr_rec_demand',
        meta: { title: '招聘需求', constant: true }
      },
      {
        name: 'hr_rec_posting',
        path: 'recruit/posting',
        component: 'view.hr_rec_posting',
        meta: { title: '职位发布', constant: true }
      },
      {
        name: 'hr_rec_candidate',
        path: 'recruit/candidate',
        component: 'view.hr_rec_candidate',
        meta: { title: '候选人管理', constant: true }
      },
      {
        name: 'hr_rec_interview',
        path: 'recruit/interview',
        component: 'view.hr_rec_interview',
        meta: { title: '面试管理', constant: true }
      },
      {
        name: 'hr_rec_offer',
        path: 'recruit/offer',
        component: 'view.hr_rec_offer',
        meta: { title: 'Offer管理', constant: true }
      },
      // 20261116-chenweihua：P3 绩效 4 页（Task 3 占位接入，layout.base 继承父路由）。
      {
        name: 'hr_perf_indicator',
        path: 'performance/indicator',
        component: 'view.hr_perf_indicator',
        meta: { title: '绩效指标', constant: true }
      },
      {
        name: 'hr_perf_plan',
        path: 'performance/plan',
        component: 'view.hr_perf_plan',
        meta: { title: '绩效方案', constant: true }
      },
      {
        name: 'hr_perf_task',
        path: 'performance/task',
        component: 'view.hr_perf_task',
        meta: { title: '绩效任务', constant: true }
      },
      {
        name: 'hr_perf_calibration',
        path: 'performance/calibration',
        component: 'view.hr_perf_calibration',
        meta: { title: '绩效校准', constant: true }
      },
      // 20261116-chenweihua：P3 培训 4 页（Task 3 占位接入，layout.base 继承父路由）。
      {
        name: 'hr_trn_course',
        path: 'training/course',
        component: 'view.hr_trn_course',
        meta: { title: '课程管理', constant: true }
      },
      {
        name: 'hr_trn_plan',
        path: 'training/plan',
        component: 'view.hr_trn_plan',
        meta: { title: '培训计划', constant: true }
      },
      {
        name: 'hr_trn_enrollment',
        path: 'training/enrollment',
        component: 'view.hr_trn_enrollment',
        meta: { title: '培训报名', constant: true }
      },
      {
        name: 'hr_trn_record',
        path: 'training/record',
        component: 'view.hr_trn_record',
        meta: { title: '培训记录', constant: true }
      },
      // 20261117-chenweihua：P4 员工自助门户 7 页（Task 2 占位接入，layout.base 继承父路由）。
      {
        name: 'hr_por_my_profile',
        path: 'portal/my-profile',
        component: 'view.hr_por_my_profile',
        meta: { title: '我的档案', constant: true }
      },
      {
        name: 'hr_por_my_payslip',
        path: 'portal/my-payslip',
        component: 'view.hr_por_my_payslip',
        meta: { title: '我的工资条', constant: true }
      },
      {
        name: 'hr_por_my_leave',
        path: 'portal/my-leave',
        component: 'view.hr_por_my_leave',
        meta: { title: '我的假期', constant: true }
      },
      {
        name: 'hr_por_my_request',
        path: 'portal/my-request',
        component: 'view.hr_por_my_request',
        meta: { title: '我的申请', constant: true }
      },
      {
        name: 'hr_por_my_cert',
        path: 'portal/my-cert',
        component: 'view.hr_por_my_cert',
        meta: { title: '我的证照', constant: true }
      },
      {
        name: 'hr_por_my_training',
        path: 'portal/my-training',
        component: 'view.hr_por_my_training',
        meta: { title: '我的培训', constant: true }
      },
      {
        name: 'hr_por_my_performance',
        path: 'portal/my-performance',
        component: 'view.hr_por_my_performance',
        meta: { title: '我的绩效', constant: true }
      },
      // 20261117-chenweihua：P4 分析域 2 页（Task 2 占位接入，驾驶舱/报表仅 hrAdmin/deptManager 可见由页面守卫承担）。
      {
        name: 'hr_analysis_dashboard',
        path: 'analysis/dashboard',
        component: 'view.hr_analysis_dashboard',
        meta: { title: 'HR驾驶舱', constant: true }
      },
      {
        name: 'hr_analysis_report',
        path: 'analysis/report',
        component: 'view.hr_analysis_report',
        meta: { title: '报表中心', constant: true }
      }
    ]
  },
  // 流程管理独立访问路由（20261117-chenweihua）
  // 与 /workflow/workflow/start 渲染同一张发起业务页，区别是自带左侧流程菜单，且菜单
  // 切换的页面直接在右侧内容区渲染（不跳出到带系统框架的 /workflow/workflow/*）。
  // 做法与 /okr/dashboards、/oa/contract/homes、/exam 外壳同款：父路由 component 直接是
  // 自带侧栏的外壳（view.workflow-starts），子路由复用既有流程视图 key，
  // 由外壳内的 RouterView 承载。
  // 必须放在 customRoutes 里（不能放进下面的 dynamicConstantRoutes）：后者只有
  //    createDynamicRoutes() 会读，且 meta.constant 的项会被归到它返回的 constantRoutes
  //    上，而调用方只消费 .authRoutes ⇒ 整条被丢弃 → 地址直达 404（见本文件 2841 行注释）。
  // 约束：
  // 1) 父路由 name 不含下划线（顶层），子路由 name 必须含下划线（transform 的
  //    isFirstLevelRoute 判据是 `!name.includes('_')`）；
  // 2) 带 children 的顶层路由 component 只能写 'view.xxx'（不能写 layout.xxx$view.xxx，
  //    那条只适用于无子路由的单级路由，否则整串被当 layout 名找不到 → 静默 404）；
  // 3) constant + hideInMenu：仅按地址直达，不进菜单、不参与菜单权限过滤，
  //    页面内接口仍按登录态与后端权限鉴权；
  // 4) 只收全局菜单里可见的 5 个流程页面；流程台账（ledger/:ledgerUrl）、编辑器、
  //    审批详情等带参数或隐藏页不放进外壳子路由。
  {
    name: 'workflow-starts',
    path: '/workflow/workflow/starts',
    component: 'view.workflow-starts',
    redirect: '/workflow/workflow/starts/start',
    meta: { title: '流程管理', i18nKey: 'route.workflow', constant: true, hideInMenu: true, keepAlive: false },
    children: [
      // 20261229-chenweihua：外壳内智能工作台入口，与下方菜单一致在右侧内容区渲染（复用同一视图 key，不新增页面）
      {
        name: 'workflow-starts_workspace',
        path: 'workspace',
        component: 'view.workflow-ai-workspace',
        meta: { title: '智能工作台', hideInMenu: true, keepAlive: true }
      },
      {
        name: 'workflow-starts_start',
        path: 'start',
        component: 'view.workflow_workflow_start',
        meta: { title: '发起业务', i18nKey: 'route.workflow_start', hideInMenu: true, keepAlive: true }
      },
      {
        name: 'workflow-starts_approval',
        path: 'approval',
        component: 'view.workflow_workflow_approval',
        meta: { title: '待办工作', i18nKey: 'route.workflow_approval', hideInMenu: true, keepAlive: true }
      },
      {
        name: 'workflow-starts_definition',
        path: 'definition',
        component: 'view.workflow_workflow_definition',
        meta: { title: '业务定义', i18nKey: 'route.workflow_definition', hideInMenu: true, keepAlive: true }
      },
      {
        name: 'workflow-starts_category',
        path: 'category',
        component: 'view.workflow_workflow_category',
        meta: { title: '业务分类', i18nKey: 'route.workflow_category', hideInMenu: true, keepAlive: true }
      },
      {
        name: 'workflow-starts_monitor',
        path: 'monitor',
        component: 'view.workflow_workflow_monitor',
        meta: { title: '业务监控', i18nKey: 'route.workflow_monitor', hideInMenu: true, keepAlive: true }
      },
      // 20261117-chenweihua：批复业务报表，与全局菜单的 /workflow/workflow/report 复用同一视图
      {
        name: 'workflow-starts_report',
        path: 'report',
        component: 'view.workflow_workflow_report',
        meta: { title: '业务报表', i18nKey: 'route.workflow_report', hideInMenu: true, keepAlive: true }
      },
      // 20261117-chenweihua：外壳新增四个跨模块入口，路径统一挂在 /workflow/workflow/starts 下，
      // 复用既有视图 key（我的申请/外部申请/办事中心/表单设计），避免与原顶层路径重复注册。
      {
        name: 'workflow-starts_mine',
        path: 'mine',
        component: 'view.workflow_workflow_mine',
        meta: { title: '我的申请', i18nKey: 'route.workflow_workflow_mine', hideInMenu: true, keepAlive: true }
      },
      {
        name: 'workflow-starts_affair-progress',
        path: 'affair-progress',
        component: 'view.affair-progress',
        meta: { title: '办事中心', i18nKey: 'route.affair-progress', hideInMenu: true, keepAlive: true }
      },
      {
        name: 'workflow-starts_external',
        path: 'external',
        component: 'view.workflow_workflow_external',
        meta: { title: '外部申请', i18nKey: 'route.workflow_workflow_external', hideInMenu: true, keepAlive: true }
      },
      {
        name: 'workflow-starts_formdesign',
        path: 'formdesign',
        component: 'view.formdesign',
        meta: { title: '表单设计', i18nKey: 'route.formdesign', hideInMenu: true, keepAlive: true }
      }
    ]
  },
  // 20261122-chenweihua：app-update / app-download 上移到 views/_business 顶层，
  // 生成路由为 /app-update、/app-download（不再带任何 hhy 前缀；静态模式菜单按新路径展示）。
  // 两代旧地址都保留为同视图别名：菜单管理里已落库的 '/hhy/app-*' 与 '/hhy/hhy/app-*' 不用改数据也能打开，
  // hideInMenu 只是避免静态模式侧栏出现重复菜单项；dynamic 模式侧栏仍由接口菜单驱动。
  {
    name: 'hhy_app-update',
    path: '/hhy/app-update',
    component: 'layout.base$view.app-update',
    meta: {
      title: '应用更新',
      i18nKey: 'route.hhy_app-update',
      hideInMenu: true,
      roles: ['superadmin']
    }
  },
  {
    name: 'hhy_app-download',
    path: '/hhy/app-download',
    component: 'layout.base$view.app-download',
    meta: {
      title: '应用下载',
      i18nKey: 'route.hhy_app-download',
      hideInMenu: true
    }
  },
  {
    name: 'hhy_hhy_app-update',
    path: '/hhy/hhy/app-update',
    component: 'layout.base$view.app-update',
    meta: {
      title: 'APP版本更新管理',
      i18nKey: 'route.hhy_hhy_app-update',
      hideInMenu: true,
      roles: ['superadmin']
    }
  },
  {
    name: 'hhy_hhy_app-download',
    path: '/hhy/hhy/app-download',
    component: 'layout.base$view.app-download',
    meta: {
      title: '应用下载',
      i18nKey: 'route.hhy_hhy_app-download',
      hideInMenu: true
    }
  },
  // 20261126-chenweihua：问答重构 T19 接线。原 answer/answer_detail 登记在 dynamicConstantRoutes，
  // 但那容器只被 createDynamicRoutes 消费（static 开发模式是死容器，detail 这类扁平页无生成版兜底
  // ⇒ dev 下 404），故整段移入 customRoutes，与 workflow_hall_config 等处「必须放 customRoutes」同因。
  // 视图 ask/my/admin 是扁平 .vue，扫描器推不出路由名，映射在 extended-views.ts 手工登记；
  // 生成版 answer 由 CUSTOM_ROUTE_OVERRIDE_PREFIXES 排掉。
  //
  // 20261127-chenweihua：改为独立子系统（与 /partner、/pm 同一手法）——
  //   父路由组件由 layout.base 换成 view.answerShell（外壳自带侧栏 + 顶栏 + 主题抽屉），
  //   子页只在内容区切换、整壳不重建；子页全部 hideInMenu，主菜单只留「问答」一个入口。
  //   广场沿用 /answer 作为默认子页（path 为空串），旧链接与 router.push('/answer') 全部有效；
  //   详情仍为 /answer/question/detail/:id。admin 子页保留 meta.perms，深链由守卫拦截。
  {
    name: 'answer',
    path: '/answer',
    component: 'view.answerShell',
    meta: {
      title: 'answer',
      i18nKey: 'route.answer',
      constant: true,
      keepAlive: false,
      // 20261127-chenweihua：外壳入口与列表接口同码门控；dynamic 模式下后端菜单已按角色过滤，
      // 此 perms 兜住「知道 URL 直接深链」的情况（无权限者由守卫拦下）
      perms: ['answer:question:list']
    },
    children: [
      {
        name: 'answer_square',
        path: '',
        component: 'view.answer',
        meta: {
          title: '问答广场',
          i18nKey: 'route.answer',
          constant: true,
          hideInMenu: true
        }
      },
      {
        name: 'answer_ask',
        path: 'ask',
        component: 'view.answer_ask',
        meta: {
          title: '我要提问',
          i18nKey: 'route.answer',
          constant: true,
          hideInMenu: true
        }
      },
      {
        name: 'answer_my',
        path: 'my',
        component: 'view.answer_my',
        meta: {
          title: '我的问答',
          i18nKey: 'route.answer',
          constant: true,
          hideInMenu: true
        }
      },
      {
        name: 'answer_admin',
        path: 'admin',
        component: 'view.answer_admin',
        meta: {
          title: '问答管理',
          i18nKey: 'route.answer',
          constant: true,
          hideInMenu: true,
          // 20261126-chenweihua：与后端菜单 answer_admin 的 perms 同码（T18 perms.ts 约定 list 由路由 meta 消费），
          // 深链 /answer/admin 不经 getRouters，靠守卫 hasRoutePermission 按此拦截
          perms: ['answer:admin:list']
        }
      },
      {
        name: 'answer_detail',
        path: 'question/detail/:id',
        component: 'view.answer_detail',
        props: true,
        meta: {
          title: '问题详情',
          i18nKey: 'route.answer',
          constant: true,
          hideInMenu: true
        }
      }
    ]
  },
  // 20261218-chenweihua：会议扫码签到独立落地页（手机扫码打开，不带会议中心外壳）。
  //   DEV 免登录放行见 guard/route.ts 的 /meeting-signin 前缀；后端落地后改为真实鉴权/签名链接。
  {
    name: 'meeting-signin',
    path: '/meeting-signin',
    component: 'view.meeting_signin',
    meta: { title: '会议签到', constant: true, hideInMenu: true }
  },
  // 20261218-chenweihua：会议中心静态演示（全功能外壳 + 静态数据，不调任何后端接口）。
  //   自包含外壳（meeting-center-shell 自带侧边栏/顶栏），父路由常驻，跳子页只换内容区。
  //   免登录放行在 guard/route.ts 的 isPublicFreeAccessPath 按 /meeting-center 前缀（仅 DEV）。
  //   与 /partner 同一手法：父名 meeting-center 不含下划线，子名 meeting-center_* 含下划线（transform 判据）。
  //   生成版前缀已在 CUSTOM_ROUTE_OVERRIDE_PREFIXES 排除。
  //   后端落地后整段路由 + 视图 + 豁免一并移除，页面改挂 layout.base + 真实菜单。
  {
    name: 'meeting-center',
    path: '/meeting-center',
    component: 'view.meetingCenterShell',
    redirect: '/meeting-center/dashboard',
    meta: { title: '会议中心', icon: 'mdi:calendar-clock', constant: true, hideInMenu: true, keepAlive: false },
    children: [
      {
        name: 'meeting-center_dashboard',
        path: 'dashboard',
        component: 'view.meeting_center_dashboard',
        meta: { title: '工作台', constant: true, hideInMenu: true }
      },
      {
        name: 'meeting-center_room',
        path: 'room',
        component: 'view.meeting_center_room',
        meta: { title: '会议室管理', constant: true, hideInMenu: true }
      },
      {
        name: 'meeting-center_room_detail',
        path: 'room/:id',
        component: 'view.meeting_center_room_detail',
        props: true,
        meta: { title: '会议室详情', constant: true, hideInMenu: true }
      },
      {
        name: 'meeting-center_reservation',
        path: 'reservation',
        component: 'view.meeting_center_reservation',
        meta: { title: '预定与占用', constant: true, hideInMenu: true }
      },
      {
        name: 'meeting-center_meeting',
        path: 'meeting',
        component: 'view.meeting_center_meeting',
        meta: { title: '会议管理', constant: true, hideInMenu: true }
      },
      {
        name: 'meeting-center_detail',
        path: 'detail/:id',
        component: 'view.meeting_center_detail',
        props: true,
        meta: { title: '会议详情', constant: true, hideInMenu: true }
      },
      {
        name: 'meeting-center_execute',
        path: 'execute',
        component: 'view.meeting_center_execute',
        meta: { title: '会议执行', constant: true, hideInMenu: true }
      },
      {
        name: 'meeting-center_task',
        path: 'task',
        component: 'view.meeting_center_task',
        meta: { title: '会议任务', constant: true, hideInMenu: true }
      },
      {
        name: 'meeting-center_archive',
        path: 'archive',
        component: 'view.meeting_center_archive',
        meta: { title: '会议归档', constant: true, hideInMenu: true }
      },
      {
        // 20261218：统计分析内容已并入工作台，旧地址重定向到工作台，避免旧链接 404
        name: 'meeting-center_statistics',
        path: 'statistics',
        redirect: '/meeting-center/dashboard',
        meta: { title: '统计分析', constant: true, hideInMenu: true }
      }
    ]
  },
  // 20261219-chenweihua：设备/资产管理静态演示（13 个页面 + 静态数据，不调任何后端接口）。
  //   父路由挂自包含外壳 view.assetShell（自带左侧分组导航 + 顶栏，手法同 partnerShell / pmShell），
  //   子页渲染进外壳内容区；视图在 extended-views.ts 登记。
  //   dev 免登录放行见 guard/route.ts 的 /asset 前缀；后端落地后改由 sys_menu 下发菜单与按钮权限，
  //   届时本段演示路由、外壳与 extended-views 登记一并移除。
  {
    name: 'asset',
    path: '/asset',
    component: 'view.assetShell',
    redirect: '/asset/dashboard',
    meta: { title: '设备资产管理', icon: 'mdi:warehouse', constant: true },
    children: [
      {
        name: 'asset_dashboard',
        path: 'dashboard',
        component: 'view.asset_dashboard',
        meta: { title: '资产工作台', icon: 'mdi:view-dashboard-outline', constant: true }
      },
      {
        name: 'asset_ledger',
        path: 'ledger',
        component: 'view.asset_ledger',
        meta: { title: '资产台账', icon: 'mdi:table', constant: true }
      },
      // 20261220-chenweihua：资产详情独立页（/asset/ledger/:id），隐藏菜单，视图在 extended-views.ts 登记。
      {
        name: 'asset_ledger_detail',
        path: 'ledger/:id',
        component: 'view.asset_ledger_detail',
        meta: { title: '资产详情', icon: 'mdi:card-account-details-outline', constant: true, hideInMenu: true }
      },
      {
        name: 'asset_category',
        path: 'category',
        component: 'view.asset_category',
        meta: { title: '资产分类', icon: 'mdi:file-tree-outline', constant: true }
      },
      {
        name: 'asset_location',
        path: 'location',
        component: 'view.asset_location',
        meta: { title: '位置管理', icon: 'mdi:map-marker-outline', constant: true }
      },
      {
        name: 'asset_bill',
        path: 'bill',
        component: 'view.asset_bill',
        meta: { title: '单据中心', icon: 'mdi:file-swap-outline', constant: true }
      },
      {
        name: 'asset_finance',
        path: 'finance',
        component: 'view.asset_finance',
        meta: { title: '财务与折旧', icon: 'mdi:calculator-variant-outline', constant: true }
      },
      {
        name: 'asset_maintenance',
        path: 'maintenance',
        component: 'view.asset_maintenance',
        meta: { title: '维保与巡检', icon: 'mdi:calendar-check-outline', constant: true }
      },
      {
        name: 'asset_work_order',
        path: 'work-order',
        component: 'view.asset_work_order',
        meta: { title: '维修工单', icon: 'mdi:wrench-outline', constant: true }
      },
      {
        name: 'asset_spare',
        path: 'spare',
        component: 'view.asset_spare',
        meta: { title: '备件与库存', icon: 'mdi:package-variant-closed', constant: true }
      },
      {
        name: 'asset_inventory',
        path: 'inventory',
        component: 'view.asset_inventory',
        meta: { title: '盘点与稽核', icon: 'mdi:clipboard-check-outline', constant: true }
      },
      {
        name: 'asset_alert',
        path: 'alert',
        component: 'view.asset_alert',
        meta: { title: '预警中心', icon: 'mdi:bell-alert-outline', constant: true }
      },
      {
        name: 'asset_report',
        path: 'report',
        component: 'view.asset_report',
        meta: { title: '报表中心', icon: 'mdi:file-chart-outline', constant: true }
      },
      {
        name: 'asset_setting',
        path: 'setting',
        component: 'view.asset_setting',
        meta: { title: '规则配置', icon: 'mdi:tune-variant', constant: true }
      },
      {
        name: 'asset_self_service',
        path: 'self-service',
        component: 'view.asset_self_service',
        meta: { title: '员工自助', icon: 'mdi:account-outline', constant: true }
      },
      {
        name: 'asset_compliance',
        path: 'compliance',
        component: 'view.asset_compliance',
        meta: { title: '专项合规台账', icon: 'mdi:certificate-outline', constant: true }
      },
      {
        name: 'asset_purchase',
        path: 'purchase',
        component: 'view.asset_purchase',
        meta: { title: '购置验收', icon: 'mdi:truck-check-outline', constant: true }
      },
      {
        name: 'asset_idc',
        path: 'idc',
        component: 'view.asset_idc',
        meta: { title: 'IDC 机房', icon: 'mdi:server-outline', constant: true }
      },
      {
        name: 'asset_dcim',
        path: 'dcim',
        component: 'view.asset_dcim',
        meta: { title: 'DCIM 设备管理', icon: 'mdi:server-network-outline', constant: true }
      },
      {
        name: 'asset_mfg',
        path: 'mfg',
        component: 'view.asset_mfg',
        meta: { title: '制造效能', icon: 'mdi:factory-outline', constant: true }
      },
      {
        name: 'asset_itsm',
        path: 'itsm',
        component: 'view.asset_itsm',
        meta: { title: 'ITSM 服务', icon: 'mdi:headset', constant: true }
      }
    ]
  },
  // 20261225-chenweihua：内控审计独立子系统（/audit，W0/W1 先行落地）。
  //   父路由挂自包含外壳 view.auditShell（左侧分组导航 + 顶栏 + 内容区，手法同 assetShell / pmShell / partnerShell），
  //   子页在外壳内容区切换、全部 hideInMenu（主菜单只留「内控审计」一个入口）；视图在 extended-views.ts 登记。
  //   数据源：顶栏「演示数据」一键开关（默认演示内存库；关闭后走 /audit/v1/** 后台接口）。
  //   子路由 name 必须含下划线（audit_dashboard 而非 audit-dashboard），component key 用连字符（view.audit-dashboard）。
  //   dev 免登录放行见 guard/route.ts 的 /audit 前缀。
  {
    name: 'audit',
    path: '/audit',
    component: 'view.auditShell',
    // 20261227-W5：/audit 默认进入 AI 原生工作台；旧 /audit/dashboard 保持直接可达
    redirect: '/audit/workspace',
    meta: { title: '内控审计', icon: 'lucide:shield-check', order: 4, constant: true, keepAlive: false },
    children: [
      {
        name: 'audit_dashboard',
        path: 'dashboard',
        component: 'view.audit-ai-page',
        meta: { title: '内控工作台', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_report_center',
        path: 'report-center',
        component: 'view.audit-ai-page',
        meta: { title: '报告中心', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_risk_category',
        path: 'risk-category',
        component: 'view.audit-ai-page',
        meta: { title: '风险分类框架', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_risk_list',
        path: 'risk/list',
        component: 'view.audit-ai-page',
        meta: { title: '风险库与评估', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_risk_heatmap',
        path: 'risk/heatmap',
        component: 'view.audit-ai-page',
        meta: { title: '风险热力图', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_control_list',
        path: 'control/list',
        component: 'view.audit-ai-page',
        meta: { title: '控制库', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_rcm_list',
        path: 'rcm/list',
        component: 'view.audit-ai-page',
        meta: { title: 'RCM 控制矩阵', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_rcm_detail',
        path: 'rcm/:id',
        component: 'view.audit-ai-page',
        meta: { title: 'RCM 矩阵详情', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_logs',
        path: 'logs',
        component: 'view.audit-ai-page',
        meta: { title: '操作留痕', constant: true, hideInMenu: true }
      },
      // 20261225-chenweihua：V3.1 GRC 增量页（与 views/audit/nav.ts 的 path 一一对应，name 含下划线）。
      {
        name: 'audit_grc_cockpit',
        path: 'grc',
        component: 'view.audit-ai-page',
        meta: { title: 'GRC 一体化驾驶舱', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_linkage_indicator',
        path: 'linkage/indicator',
        component: 'view.audit-ai-page',
        meta: { title: '指标×风险联动', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_supervision_penetration',
        path: 'supervision/penetration',
        component: 'view.audit-ai-page',
        meta: { title: '穿透式监管', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_profile_enterprise',
        path: 'profile/enterprise',
        component: 'view.audit-ai-page',
        meta: { title: '企业全景画像', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_profile_intel',
        path: 'profile/intel',
        component: 'view.audit-ai-page',
        meta: { title: '健康度阈值与外部情报', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quant_debt',
        path: 'quant/debt',
        component: 'view.audit-ai-page',
        meta: { title: '债务全景与穿透', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_docai_center',
        path: 'docai/center',
        component: 'view.audit-ai-page',
        meta: { title: '文档智能中心', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_partner_credit',
        path: 'partner/credit',
        component: 'view.audit-ai-page',
        meta: { title: '合作伙伴信用', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quant_inventory',
        path: 'quant/inventory',
        component: 'view.audit-ai-page',
        meta: { title: '库存风险量化', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_strategy_eva',
        path: 'strategy/eva',
        component: 'view.audit-ai-page',
        meta: { title: '战略—预算—投资', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_platform_center',
        path: 'platform/center',
        component: 'view.audit-ai-page',
        meta: { title: '平台运营中心', constant: true, hideInMenu: true }
      },
      // 20261226：FE-AUDIT-101..114 未建页面落地（12 个独立路由；FE-AUDIT-112/113 为 platform/center 第 6/7 Tab）。
      {
        name: 'audit_erm_response',
        path: 'erm/response',
        component: 'view.audit-ai-page',
        meta: { title: 'ERM 风险应对方案', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quant_contract',
        path: 'quant/contract',
        component: 'view.audit-ai-page',
        meta: { title: '合同风险感知', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_profile2_watch',
        path: 'profile2/watch',
        component: 'view.audit-ai-page',
        meta: { title: '风险瞭望台', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_partner2_profile',
        path: 'partner2/profile',
        component: 'view.audit-ai-page',
        meta: { title: '供应商十问画像', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_strategy_map',
        path: 'strategy/map',
        component: 'view.audit-ai-page',
        meta: { title: '战略联动地图', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_strategy_forecast',
        path: 'strategy/forecast',
        component: 'view.audit-ai-page',
        meta: { title: '滚动预测引擎', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_platform_mining_ext',
        path: 'platform/mining-ext',
        component: 'view.audit-ai-page',
        meta: { title: '流程挖掘增强', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_platform_model_plugin',
        path: 'platform/model-plugin',
        redirect: '/audit/platform/center',
        meta: { title: '模型插件市场', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_platform_indicator_page',
        path: 'platform/indicator-page',
        redirect: '/audit/analytics/indicator',
        meta: { title: '单指标自助配置', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_platform_display_governance',
        path: 'platform/display-governance',
        redirect: '/audit/analytics/indicator',
        meta: { title: '指标展示治理', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_platform_correction',
        path: 'platform/correction',
        redirect: '/audit/analytics/alert',
        meta: { title: '指标异动纠偏', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_mobile_preview',
        path: 'mobile-preview',
        component: 'view.audit-ai-page',
        meta: { title: '移动端 6 屏预览', constant: true, hideInMenu: true }
      },
      // 20261225-chenweihua：W26 标准库——业务领域树 / 内控手册条目库 / 四级风险地图。
      {
        name: 'audit_std_biz_domain',
        path: 'std/biz-domain',
        component: 'view.audit-ai-page',
        meta: { title: '业务领域树', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_std_handbook',
        path: 'std/handbook',
        component: 'view.audit-ai-page',
        meta: { title: '内控手册条目库', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_std_risk_map',
        path: 'std/risk-map',
        component: 'view.audit-ai-page',
        meta: { title: '四级风险地图', constant: true, hideInMenu: true }
      },
      // 20261225-chenweihua：W1 后半——流程库 / 制度库 / 内控看板 / SoD 规则库 / SoD 冲突清单 / 授权矩阵。
      {
        name: 'audit_control_dashboard',
        path: 'control/dashboard',
        component: 'view.audit-ai-page',
        meta: { title: '内控看板', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_control_process',
        path: 'control/process',
        component: 'view.audit-ai-page',
        meta: { title: '流程库', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_control_policy',
        path: 'control/policy',
        component: 'view.audit-ai-page',
        meta: { title: '制度库', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_sod_rule',
        path: 'sod/rule',
        component: 'view.audit-ai-page',
        meta: { title: 'SoD 规则库', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_sod_conflict',
        path: 'sod/conflict',
        component: 'view.audit-ai-page',
        meta: { title: 'SoD 冲突清单', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_sod_authority',
        path: 'sod/authority',
        component: 'view.audit-ai-page',
        meta: { title: '授权矩阵', constant: true, hideInMenu: true }
      },
      // 20261225-chenweihua：W1 后半——CSA 方案 / 我的填报任务 / CSA 汇总看板 / 控制测试计划 / 控制测试执行。
      {
        name: 'audit_csa_scheme',
        path: 'csa/scheme',
        component: 'view.audit-ai-page',
        meta: { title: 'CSA 方案', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_csa_task',
        path: 'csa/task',
        component: 'view.audit-ai-page',
        meta: { title: '我的填报任务', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_csa_summary',
        path: 'csa/summary',
        component: 'view.audit-ai-page',
        meta: { title: 'CSA 汇总看板', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_test_plan',
        path: 'test/plan',
        component: 'view.audit-ai-page',
        meta: { title: '控制测试计划', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_test_execute',
        path: 'test/execute',
        component: 'view.audit-ai-page',
        meta: { title: '控制测试执行', constant: true, hideInMenu: true }
      },
      // 20261225-chenweihua：W1 后半——缺陷台账 / 缺陷详情 / 内控评价报告 / 外部账号授权 / 外审发现。
      {
        name: 'audit_deficiency_list',
        path: 'deficiency/list',
        component: 'view.audit-ai-page',
        meta: { title: '缺陷台账', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_deficiency_detail',
        path: 'deficiency/detail/:id',
        component: 'view.audit-ai-page',
        meta: { title: '缺陷详情', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_evaluation_report',
        path: 'evaluation/report',
        component: 'view.audit-ai-page',
        meta: { title: '内控评价报告', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_external_access',
        path: 'external/access',
        component: 'view.audit-ai-page',
        meta: { title: '外部账号授权', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_external_finding',
        path: 'external/finding',
        component: 'view.audit-ai-page',
        meta: { title: '外审发现', constant: true, hideInMenu: true }
      },
      // 20261225-chenweihua：子页面建设 P0（RCM 矩阵 / W28 预警 / W29+ERM / W15 合规 / W2–W5 审计作业；动态路由在静态路由之后）。
      {
        name: 'audit_rcm_matrix',
        path: 'rcm/matrix',
        component: 'view.audit-ai-page',
        meta: { title: 'RCM 操作矩阵', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_warn_indicator',
        path: 'warn/indicator',
        component: 'view.audit-ai-page',
        meta: { title: '预警指标字典', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_warn_rule',
        path: 'warn/rule',
        component: 'view.audit-ai-page',
        meta: { title: '预警规则配置', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_warn_event',
        path: 'warn/event',
        component: 'view.audit-ai-page',
        meta: { title: '预警事件', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_warn_ticket',
        path: 'warn/ticket',
        component: 'view.audit-ai-page',
        meta: { title: '预警工单', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_warn_report',
        path: 'warn/report',
        component: 'view.audit-ai-page',
        meta: { title: '预警报告', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_warn_index',
        path: 'warn/index',
        component: 'view.audit-ai-page',
        meta: { title: '风险预警指数', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_warn_benchmark',
        path: 'warn/benchmark',
        component: 'view.audit-ai-page',
        meta: { title: '预警对标管理', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_warn_dq',
        path: 'warn/dq',
        component: 'view.audit-ai-page',
        meta: { title: '数据质量监控', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quant_limit',
        path: 'quant/limit',
        component: 'view.audit-ai-page',
        meta: { title: '风险偏好与限额', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quant_conduction',
        path: 'quant/conduction',
        component: 'view.audit-ai-page',
        meta: { title: '风险传导链', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quant_scenario',
        path: 'quant/scenario',
        component: 'view.audit-ai-page',
        meta: { title: '情景与压力测试', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quant_sim',
        path: 'quant/sim',
        component: 'view.audit-ai-page',
        meta: { title: '蒙特卡洛模拟', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quant_health',
        path: 'quant/health',
        component: 'view.audit-ai-page',
        meta: { title: '企业健康度', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quant_profile',
        path: 'quant/profile',
        component: 'view.audit-ai-page',
        meta: { title: '企业风险画像', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quant_mining',
        path: 'quant/mining',
        component: 'view.audit-ai-page',
        meta: { title: '流程挖掘', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quant_model_run',
        path: 'quant/model-run',
        component: 'view.audit-ai-page',
        meta: { title: '审计模型运算中心', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_erm_appetite',
        path: 'erm/appetite',
        component: 'view.audit-ai-page',
        meta: { title: '风险偏好声明', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_erm_rcsa',
        path: 'erm/rcsa',
        component: 'view.audit-ai-page',
        meta: { title: 'RCSA 自评估', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_erm_kri',
        path: 'erm/kri',
        component: 'view.audit-ai-page',
        meta: { title: '关键风险指标', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_erm_event',
        path: 'erm/event',
        component: 'view.audit-ai-page',
        meta: { title: '风险事件库', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_erm_portfolio',
        path: 'erm/portfolio',
        component: 'view.audit-ai-page',
        meta: { title: '风险组合视图', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_erm_limit_monitor',
        path: 'erm/limit-monitor',
        component: 'view.audit-ai-page',
        meta: { title: '限额监控台账', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_erm_report',
        path: 'erm/report',
        component: 'view.audit-ai-page',
        meta: { title: '全面风险报告', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_compliance_gov',
        path: 'compliance/gov',
        component: 'view.audit-ai-page',
        meta: { title: '合规治理', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_compliance_obligation',
        path: 'compliance/obligation',
        component: 'view.audit-ai-page',
        meta: { title: '合规义务库', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_compliance_risk',
        path: 'compliance/risk',
        component: 'view.audit-ai-page',
        meta: { title: '合规风险点库', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_compliance_law_change',
        path: 'compliance/law-change',
        component: 'view.audit-ai-page',
        meta: { title: '法规变更跟踪', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_compliance_review',
        path: 'compliance/review',
        component: 'view.audit-ai-page',
        meta: { title: '合规审查工作台', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_compliance_review_detail',
        path: 'compliance/review/:id',
        component: 'view.audit-ai-page',
        meta: { title: '合规审查详情', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_compliance_check',
        path: 'compliance/check',
        component: 'view.audit-ai-page',
        meta: { title: '合规检查', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_compliance_case',
        path: 'compliance/case',
        component: 'view.audit-ai-page',
        meta: { title: '合规案件', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_compliance_penalty',
        path: 'compliance/penalty',
        component: 'view.audit-ai-page',
        meta: { title: '合规处罚台账', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_compliance_whistle',
        path: 'compliance/whistle',
        component: 'view.audit-ai-page',
        meta: { title: '举报保护', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_compliance_manual',
        path: 'compliance/manual',
        component: 'view.audit-ai-page',
        meta: { title: '合规手册与制度', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_compliance_training',
        path: 'compliance/training',
        component: 'view.audit-ai-page',
        meta: { title: '合规培训与承诺', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_compliance_assess',
        path: 'compliance/assess',
        component: 'view.audit-ai-page',
        meta: { title: '合规考核与免责', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_compliance_report',
        path: 'compliance/report',
        component: 'view.audit-ai-page',
        meta: { title: '合规报告与管理评审', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_universe_list',
        path: 'universe/list',
        component: 'view.audit-ai-page',
        meta: { title: '审计对象库', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_universe_assessment',
        path: 'universe/assessment',
        component: 'view.audit-ai-page',
        meta: { title: '对象风险评估', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_universe_detail',
        path: 'universe/detail/:id',
        component: 'view.audit-ai-page',
        meta: { title: '审计对象画像', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_plan_list',
        path: 'plan/list',
        component: 'view.audit-ai-page',
        meta: { title: '年度审计计划', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_plan_editor',
        path: 'plan/editor',
        component: 'view.audit-ai-page',
        meta: { title: '计划编辑器', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_plan_adjust',
        path: 'plan/adjust',
        component: 'view.audit-ai-page',
        meta: { title: '计划调整', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_plan_monitor',
        path: 'plan/monitor',
        component: 'view.audit-ai-page',
        meta: { title: '计划执行监控', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_plan_rolling',
        path: 'plan/rolling',
        component: 'view.audit-ai-page',
        meta: { title: '三年滚动计划', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_project_list',
        path: 'project/list',
        component: 'view.audit-ai-page',
        meta: { title: '审计项目列表', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_project_home',
        path: 'project/:id/home',
        component: 'view.audit-ai-page',
        meta: { title: '项目工作台', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_project_team',
        path: 'project/:id/team',
        component: 'view.audit-ai-page',
        meta: { title: '项目团队', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_project_independence',
        path: 'project/:id/independence',
        component: 'view.audit-ai-page',
        meta: { title: '独立性声明', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_project_pre_audit',
        path: 'project/:id/pre-audit',
        component: 'view.audit-ai-page',
        meta: { title: '审前调查', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_project_scheme',
        path: 'project/:id/scheme',
        component: 'view.audit-ai-page',
        meta: { title: '审计方案', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_project_programs',
        path: 'project/:id/programs',
        component: 'view.audit-ai-page',
        meta: { title: '审计程序', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_project_tasks',
        path: 'project/:id/tasks',
        component: 'view.audit-ai-page',
        meta: { title: '项目任务', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_project_milestones',
        path: 'project/:id/milestones',
        component: 'view.audit-ai-page',
        meta: { title: '里程碑甘特', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_project_sampling',
        path: 'project/:id/sampling',
        component: 'view.audit-ai-page',
        meta: { title: '抽样计算器', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_pbc_list',
        path: 'pbc/list',
        component: 'view.audit-ai-page',
        meta: { title: 'PBC 资料清单', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_portal_pbc',
        path: 'portal/pbc',
        component: 'view.audit-ai-page',
        meta: { title: '被审计单位资料门户', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_finding_list',
        path: 'finding/list',
        component: 'view.audit-ai-page',
        meta: { title: '审计发现', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_finding_detail',
        path: 'finding/detail/:id',
        component: 'view.audit-ai-page',
        meta: { title: '审计发现详情', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_report_list',
        path: 'report/list',
        component: 'view.audit-ai-page',
        meta: { title: '审计报告', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_report_editor',
        path: 'report/editor/:id',
        component: 'view.audit-ai-page',
        meta: { title: '报告编辑器', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_review_detail',
        path: 'review/:id',
        component: 'view.audit-ai-page',
        meta: { title: '报告复核', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_archive_list',
        path: 'archive/list',
        component: 'view.audit-ai-page',
        meta: { title: '审计档案', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_workpaper_templates',
        path: 'workpaper/templates',
        component: 'view.audit-ai-page',
        meta: { title: '底稿模板库', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_workpaper_library',
        path: 'workpaper/library',
        component: 'view.audit-ai-page',
        meta: { title: '底稿检索库', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_workpaper_qa',
        path: 'workpaper/qa',
        component: 'view.audit-ai-page',
        meta: { title: '底稿 QA 检查', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_workpaper_borrow',
        path: 'workpaper/borrow',
        component: 'view.audit-ai-page',
        meta: { title: '底稿借阅', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_workpaper_editor',
        path: 'workpaper/editor/:id',
        component: 'view.audit-ai-page',
        meta: { title: '底稿编辑器', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_workpaper_index',
        path: 'workpaper/:projectId/index',
        component: 'view.audit-ai-page',
        meta: { title: '底稿目录', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_evidence_list',
        path: 'evidence/list',
        component: 'view.audit-ai-page',
        meta: { title: '证据台账', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_evidence_detail',
        path: 'evidence/detail/:id',
        component: 'view.audit-ai-page',
        meta: { title: '证据详情', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_interview_list',
        path: 'interview/list',
        component: 'view.audit-ai-page',
        meta: { title: '访谈与会议', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_issue_list',
        path: 'issue/list',
        component: 'view.audit-ai-page',
        meta: { title: '问题台账', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_issue_detail',
        path: 'issue/detail/:id',
        component: 'view.audit-ai-page',
        meta: { title: '问题详情', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_remediation_my',
        path: 'remediation/my',
        component: 'view.audit-ai-page',
        meta: { title: '我的整改任务', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_remediation_dashboard',
        path: 'remediation/dashboard',
        component: 'view.audit-ai-page',
        meta: { title: '整改看板', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_remediation_escalation',
        path: 'remediation/escalation',
        component: 'view.audit-ai-page',
        meta: { title: '督办中心', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_remediation_detail',
        path: 'remediation/:id',
        component: 'view.audit-ai-page',
        meta: { title: '整改详情', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_accountability_list',
        path: 'accountability/list',
        component: 'view.audit-ai-page',
        meta: { title: '问责建议', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_clue_list',
        path: 'clue/list',
        component: 'view.audit-ai-page',
        meta: { title: '线索移送', constant: true, hideInMenu: true }
      },
      // 20261225-chenweihua：子页面建设 P0（RCM 矩阵 / W28 预警 / W29+ERM / W15 合规 / W2–W5 审计作业；动态路由在静态路由之后）。
      {
        name: 'audit_analytics_source',
        path: 'analytics/source',
        component: 'view.audit-ai-page',
        meta: { title: '数据源登记', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_analytics_collect',
        path: 'analytics/collect',
        component: 'view.audit-ai-page',
        meta: { title: '数据采集任务', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_analytics_governance',
        path: 'analytics/governance',
        component: 'view.audit-ai-page',
        meta: { title: '数据治理与标准', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_analytics_indicator',
        path: 'analytics/indicator',
        component: 'view.audit-ai-page',
        meta: { title: '审计指标库', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_analytics_model',
        path: 'analytics/model',
        component: 'view.audit-ai-page',
        meta: { title: '审计模型设计器', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_analytics_run',
        path: 'analytics/run',
        component: 'view.audit-ai-page',
        meta: { title: '模型运行与结果', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_analytics_doubt',
        path: 'analytics/doubt',
        component: 'view.audit-ai-page',
        meta: { title: '审计疑点列表', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_analytics_monitor',
        path: 'analytics/monitor',
        component: 'view.audit-ai-page',
        meta: { title: '数据监测方案', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_analytics_alert',
        path: 'analytics/alert',
        component: 'view.audit-ai-page',
        meta: { title: '数据预警中心', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_analytics_analysis',
        path: 'analytics/analysis',
        component: 'view.audit-ai-page',
        meta: { title: '自助分析', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_analytics_security',
        path: 'analytics/security',
        component: 'view.audit-ai-page',
        meta: { title: '数据安全与脱敏', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_copilot_suggestions',
        path: 'copilot/suggestions',
        component: 'view.audit-ai-page',
        meta: { title: 'AI 建议中心', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_copilot_trace',
        path: 'copilot/trace',
        component: 'view.audit-ai-page',
        meta: { title: 'AI 轨迹查看', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_copilot_eval',
        path: 'copilot/eval',
        component: 'view.audit-ai-page',
        meta: { title: 'EvalOps 评测控制台', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_std_coverage',
        path: 'std/coverage',
        component: 'view.audit-ai-page',
        meta: { title: '标准覆盖看板', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_std_portal',
        path: 'std/portal',
        component: 'view.audit-ai-page',
        meta: { title: '业务领域门户', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_std_handbook_version',
        path: 'std/handbook-version',
        component: 'view.audit-ai-page',
        meta: { title: '内控手册版本管理', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_std_trace',
        path: 'std/trace',
        component: 'view.audit-ai-page',
        meta: { title: '六维贯通关联视图', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_rulebook_list',
        path: 'rulebook/list',
        component: 'view.audit-ai-page',
        meta: { title: '实施细则领域库', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_rulebook_detail_id',
        path: 'rulebook/detail/:id',
        component: 'view.audit-ai-page',
        meta: { title: '实施细则领域详情', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_rulebook_auth_matrix',
        path: 'rulebook/auth-matrix',
        component: 'view.audit-ai-page',
        meta: { title: '授权审批矩阵', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_rulebook_checklist',
        path: 'rulebook/checklist',
        component: 'view.audit-ai-page',
        meta: { title: '内控检查表题库', constant: true, hideInMenu: true }
      },
      // 20261225-chenweihua：子页面建设 P0（RCM 矩阵 / W28 预警 / W29+ERM / W15 合规 / W2–W5 审计作业；动态路由在静态路由之后）。
      {
        name: 'audit_fraud_risk',
        path: 'fraud/risk',
        component: 'view.audit-ai-page',
        meta: { title: '舞弊风险库', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_fraud_case',
        path: 'fraud/case',
        component: 'view.audit-ai-page',
        meta: { title: '舞弊案例警示教育', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_portal_report',
        path: 'portal/report',
        component: 'view.audit-ai-page',
        meta: { title: '举报入口', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_portal_report_query',
        path: 'portal/report/query',
        component: 'view.audit-ai-page',
        meta: { title: '举报进度查询', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_fraud_ticket',
        path: 'fraud/ticket',
        component: 'view.audit-ai-page',
        meta: { title: '举报办理工作台', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_fraud_ticket_id',
        path: 'fraud/ticket/:id',
        component: 'view.audit-ai-page',
        meta: { title: '举报件详情', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_fraud_investigation',
        path: 'fraud/investigation',
        component: 'view.audit-ai-page',
        meta: { title: '调查项目管理', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_fraud_conflict',
        path: 'fraud/conflict',
        component: 'view.audit-ai-page',
        meta: { title: '利益冲突申报', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_fraud_gift',
        path: 'fraud/gift',
        component: 'view.audit-ai-page',
        meta: { title: '礼品登记与上交', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_fraud_integrity',
        path: 'fraud/integrity',
        component: 'view.audit-ai-page',
        meta: { title: '廉洁承诺签署', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_fraud_graph',
        path: 'fraud/graph',
        component: 'view.audit-ai-page',
        meta: { title: '廉洁关系图谱', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_resource_staff',
        path: 'resource/staff',
        component: 'view.audit-ai-page',
        meta: { title: '审计人员库', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_resource_plan',
        path: 'resource/plan',
        component: 'view.audit-ai-page',
        meta: { title: '资源排期与负荷', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_timesheet_my',
        path: 'timesheet/my',
        component: 'view.audit-ai-page',
        meta: { title: '我的工时填报', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_timesheet_approve',
        path: 'timesheet/approve',
        component: 'view.audit-ai-page',
        meta: { title: '工时审批', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_resource_org',
        path: 'resource/org',
        component: 'view.audit-ai-page',
        meta: { title: '审计机构与制度', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_resource_performance',
        path: 'resource/performance',
        component: 'view.audit-ai-page',
        meta: { title: '审计绩效考核', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_knowledge_list',
        path: 'knowledge/list',
        component: 'view.audit-ai-page',
        meta: { title: '审计知识库', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_knowledge_rag',
        path: 'knowledge/rag',
        component: 'view.audit-ai-page',
        meta: { title: '法规智能问答', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_knowledge_achievement',
        path: 'knowledge/achievement',
        component: 'view.audit-ai-page',
        meta: { title: '审计成果与建议库', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_insight_dashboard',
        path: 'insight/dashboard',
        component: 'view.audit-ai-page',
        meta: { title: '领导审计驾驶舱', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_insight_committee',
        path: 'insight/committee',
        component: 'view.audit-ai-page',
        meta: { title: '审计委员会工作报告', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_insight_statistics',
        path: 'insight/statistics',
        component: 'view.audit-ai-page',
        meta: { title: '审计多维统计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_insight_profile',
        path: 'insight/profile',
        component: 'view.audit-ai-page',
        meta: { title: '单位与干部画像', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_insight_briefing',
        path: 'insight/briefing',
        component: 'view.audit-ai-page',
        meta: { title: '要情专报', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_insight_subscription',
        path: 'insight/subscription',
        component: 'view.audit-ai-page',
        meta: { title: '分发订阅与回执', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_insight_bi',
        path: 'insight/bi',
        component: 'view.audit-ai-page',
        meta: { title: '自助看板 BI', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quality_program',
        path: 'quality/program',
        component: 'view.audit-ai-page',
        meta: { title: '质量体系与检查计划', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quality_score',
        path: 'quality/score',
        component: 'view.audit-ai-page',
        meta: { title: '审计质量评分', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_archive_borrow',
        path: 'archive/borrow',
        component: 'view.audit-ai-page',
        meta: { title: '档案借阅与保管', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quality_log',
        path: 'quality/log',
        component: 'view.audit-ai-page',
        meta: { title: '操作日志检索', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quality_secrecy',
        path: 'quality/secrecy',
        component: 'view.audit-ai-page',
        meta: { title: '保密与密级配置', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quality_compliance_check',
        path: 'quality/compliance-check',
        component: 'view.audit-ai-page',
        meta: { title: '合规检查（轻量）', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_config_role',
        path: 'config/role',
        redirect: '/audit/config/scope',
        meta: { title: '角色与权限', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_config_scope',
        path: 'config/scope',
        component: 'view.audit-ai-page',
        meta: { title: '项目隔离与外部账号', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_config_flow',
        path: 'config/flow',
        redirect: '/audit/control/process',
        meta: { title: '流程绑定', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_config_form',
        path: 'config/form',
        redirect: '/audit/config/template',
        meta: { title: '表单与字段设计器', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_config_template',
        path: 'config/template',
        component: 'view.audit-ai-page',
        meta: { title: '文书模板', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_config_rule',
        path: 'config/rule',
        redirect: '/audit/control/policy',
        meta: { title: '编码规则与字典', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_config_calendar',
        path: 'config/calendar',
        component: 'view.audit-ai-page',
        meta: { title: '日历与节假日', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_config_notify',
        path: 'config/notify',
        component: 'view.audit-ai-page',
        meta: { title: '消息模板与订阅', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_config_job',
        path: 'config/job',
        redirect: '/audit/automation/rpa',
        meta: { title: '定时任务', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_config_integration',
        path: 'config/integration',
        component: 'view.audit-ai-page',
        meta: { title: '开放应用与 Webhook', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_config_ai',
        path: 'config/ai',
        redirect: '/audit/copilot/governance',
        meta: { title: 'AI 配置', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_config_monitor',
        path: 'config/monitor',
        redirect: '/audit/platform/center',
        meta: { title: '监控运维', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_config_tenant',
        path: 'config/tenant',
        redirect: '/audit/config/scope',
        meta: { title: '租户与国际化', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_econ_resp',
        path: 'special/econ-resp',
        component: 'view.audit-ai-page',
        meta: { title: '经济责任审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_eng',
        path: 'special/eng',
        component: 'view.audit-ai-page',
        meta: { title: '工程审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_contract',
        path: 'special/contract',
        component: 'view.audit-ai-page',
        meta: { title: '合同采购审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_expense',
        path: 'special/expense',
        component: 'view.audit-ai-page',
        meta: { title: '费用资金审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_it',
        path: 'special/it',
        component: 'view.audit-ai-page',
        meta: { title: 'IT 审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_inv',
        path: 'special/inv',
        component: 'view.audit-ai-page',
        meta: { title: '投资后评价', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_overseas',
        path: 'special/overseas',
        component: 'view.audit-ai-page',
        meta: { title: '境外审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_inspection',
        path: 'special/inspection',
        component: 'view.audit-ai-page',
        meta: { title: '迎检管理', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_scene',
        path: 'special/scene',
        component: 'view.audit-ai-page',
        meta: { title: '审计场景包中心', constant: true, hideInMenu: true }
      },
      // 20261227：专项审计 2.0 —— 专项审计中心 Hub + 23 类新增专项专题（共 11 大类 / 46 类专项，视图在 extended-views.ts 登记）
      {
        name: 'audit_special_center',
        path: 'special/center',
        component: 'view.audit-ai-page',
        meta: { title: '专项审计中心', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_policy',
        path: 'special/policy',
        component: 'view.audit-ai-page',
        meta: { title: '政策落实跟踪审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_performance',
        path: 'special/performance',
        component: 'view.audit-ai-page',
        meta: { title: '绩效审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_followup',
        path: 'special/followup',
        component: 'view.audit-ai-page',
        meta: { title: '整改回头看审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_finance',
        path: 'special/finance',
        component: 'view.audit-ai-page',
        meta: { title: '财务收支审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_budget',
        path: 'special/budget',
        component: 'view.audit-ai-page',
        meta: { title: '预算执行审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_receivable',
        path: 'special/receivable',
        component: 'view.audit-ai-page',
        meta: { title: '收入与应收审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_tax',
        path: 'special/tax',
        component: 'view.audit-ai-page',
        meta: { title: '税务与发票审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_rd',
        path: 'special/rd',
        component: 'view.audit-ai-page',
        meta: { title: '科研经费审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_funds',
        path: 'special/funds',
        component: 'view.audit-ai-page',
        meta: { title: '专项资金审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_comp',
        path: 'special/comp',
        component: 'view.audit-ai-page',
        meta: { title: '薪酬与三公经费审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_bidding',
        path: 'special/bidding',
        component: 'view.audit-ai-page',
        meta: { title: '招投标审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_supply',
        path: 'special/supply',
        component: 'view.audit-ai-page',
        meta: { title: '供应商与供应链审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_treasury',
        path: 'special/treasury',
        component: 'view.audit-ai-page',
        meta: { title: '资金与司库审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_asset',
        path: 'special/asset',
        component: 'view.audit-ai-page',
        meta: { title: '资产与存货审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_trade',
        path: 'special/trade',
        component: 'view.audit-ai-page',
        meta: { title: '融资性贸易审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_equity',
        path: 'special/equity',
        component: 'view.audit-ai-page',
        meta: { title: '股权投资与并购审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_loss',
        path: 'special/loss',
        component: 'view.audit-ai-page',
        meta: { title: '亏损企业治理审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_cyber',
        path: 'special/cyber',
        component: 'view.audit-ai-page',
        meta: { title: '网络安全与数据合规审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_digital',
        path: 'special/digital',
        component: 'view.audit-ai-page',
        meta: { title: '数字化转型与数据资产审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_fraud',
        path: 'special/fraud',
        component: 'view.audit-ai-page',
        meta: { title: '反舞弊专项审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_compliance',
        path: 'special/compliance',
        component: 'view.audit-ai-page',
        meta: { title: '合规管理专项审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_ehs',
        path: 'special/ehs',
        component: 'view.audit-ai-page',
        meta: { title: '安全环保与双碳审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_special_natural',
        path: 'special/natural',
        component: 'view.audit-ai-page',
        meta: { title: '自然资源资产离任审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_assurance_map',
        path: 'assurance/map',
        component: 'view.audit-ai-page',
        meta: { title: '保证地图', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_assurance_plan',
        path: 'assurance/plan',
        component: 'view.audit-ai-page',
        meta: { title: '年度保证计划', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_assurance_reliance',
        path: 'assurance/reliance',
        component: 'view.audit-ai-page',
        meta: { title: '依赖与利用', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_assurance_external',
        path: 'assurance/external',
        component: 'view.audit-ai-page',
        meta: { title: '外部审计协同', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_assurance_gap',
        path: 'assurance/gap',
        component: 'view.audit-ai-page',
        meta: { title: '保证缺口分析', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_assurance_one_issue',
        path: 'assurance/one-issue',
        component: 'view.audit-ai-page',
        meta: { title: '问题一本账', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_assurance_synergy',
        path: 'assurance/synergy',
        component: 'view.audit-ai-page',
        meta: { title: '监督协同', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_assurance_inspection',
        path: 'assurance/inspection',
        component: 'view.audit-ai-page',
        meta: { title: '检查与督查', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_assurance_report',
        path: 'assurance/report',
        component: 'view.audit-ai-page',
        meta: { title: '综合监督报告', constant: true, hideInMenu: true }
      },
      // 20261225-chenweihua：子页面建设 P0（RCM 矩阵 / W28 预警 / W29+ERM / W15 合规 / W2–W5 审计作业；动态路由在静态路由之后）。
      {
        name: 'audit_processmining_view',
        path: 'processmining/view',
        component: 'view.audit-ai-page',
        meta: { title: '流程挖掘视图', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_processmining_ccm',
        path: 'processmining/ccm',
        component: 'view.audit-ai-page',
        meta: { title: '持续监控 CCM', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_automation_rpa',
        path: 'automation/rpa',
        component: 'view.audit-ai-page',
        meta: { title: 'RPA 机器人', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_automation_agenttest',
        path: 'automation/agenttest',
        component: 'view.audit-ai-page',
        meta: { title: '智能体测试', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_automation_idp',
        path: 'automation/idp',
        component: 'view.audit-ai-page',
        meta: { title: '智能文档处理', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_automation_connector',
        path: 'automation/connector',
        redirect: '/audit/automation/rpa',
        meta: { title: '连接器管理', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_automation_orch',
        path: 'automation/orch',
        redirect: '/audit/automation/rpa',
        meta: { title: '自动化编排', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_automation_gov',
        path: 'automation/gov',
        component: 'view.audit-ai-page',
        meta: { title: '自动化治理', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_governance_data',
        path: 'governance/data',
        component: 'view.audit-ai-page',
        meta: { title: '数据治理审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_governance_privacy',
        path: 'governance/privacy',
        component: 'view.audit-ai-page',
        meta: { title: '隐私保护审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_governance_ai',
        path: 'governance/ai',
        component: 'view.audit-ai-page',
        meta: { title: 'AI 治理审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_governance_ai_audit',
        path: 'governance/ai-audit',
        component: 'view.audit-ai-page',
        meta: { title: 'AI 审计作业', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_governance_ai_redteam',
        path: 'governance/ai-redteam',
        component: 'view.audit-ai-page',
        meta: { title: 'AI 红队测试', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_governance_it',
        path: 'governance/it',
        component: 'view.audit-ai-page',
        meta: { title: 'IT 治理审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_governance_esg',
        path: 'governance/esg',
        component: 'view.audit-ai-page',
        meta: { title: 'ESG 审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_governance_related',
        path: 'governance/related',
        component: 'view.audit-ai-page',
        meta: { title: '关联交易审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_governance_overseas',
        path: 'governance/overseas',
        component: 'view.audit-ai-page',
        meta: { title: '境外经营审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_governance_emerging',
        path: 'governance/emerging',
        component: 'view.audit-ai-page',
        meta: { title: '新兴风险审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_strategy_audit',
        path: 'strategy/audit',
        component: 'view.audit-ai-page',
        meta: { title: '战略审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_strategy_performance',
        path: 'strategy/performance',
        component: 'view.audit-ai-page',
        meta: { title: '经营绩效审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_strategy_management',
        path: 'strategy/management',
        component: 'view.audit-ai-page',
        meta: { title: '管理审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_strategy_value',
        path: 'strategy/value',
        component: 'view.audit-ai-page',
        meta: { title: '价值审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_strategy_investment',
        path: 'strategy/investment',
        component: 'view.audit-ai-page',
        meta: { title: '投资审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_strategy_econ_resp',
        path: 'strategy/econ-resp',
        component: 'view.audit-ai-page',
        meta: { title: '战略经济责任审计', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_strategy_research',
        path: 'strategy/research',
        component: 'view.audit-ai-page',
        meta: { title: '战略研究', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_strategy_diagnosis',
        path: 'strategy/diagnosis',
        component: 'view.audit-ai-page',
        meta: { title: '战略诊断', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_penetration_org',
        path: 'penetration/org',
        component: 'view.audit-ai-page',
        meta: { title: '组织穿透', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_penetration_metric',
        path: 'penetration/metric',
        component: 'view.audit-ai-page',
        meta: { title: '指标穿透', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_penetration_model',
        path: 'penetration/model',
        component: 'view.audit-ai-page',
        meta: { title: '模型穿透', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_penetration_loop',
        path: 'penetration/loop',
        component: 'view.audit-ai-page',
        meta: { title: '穿透闭环', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_penetration_synergy',
        path: 'penetration/synergy',
        component: 'view.audit-ai-page',
        meta: { title: '穿透协同', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_penetration_transfer',
        path: 'penetration/transfer',
        component: 'view.audit-ai-page',
        meta: { title: '线索移送', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_penetration_hierarchy',
        path: 'penetration/hierarchy',
        component: 'view.audit-ai-page',
        meta: { title: '层级穿透', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quality_charter',
        path: 'quality/charter',
        component: 'view.audit-ai-page',
        meta: { title: '审计章程', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quality_qaip',
        path: 'quality/qaip',
        component: 'view.audit-ai-page',
        meta: { title: '质量保证与改进程序', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quality_cqm',
        path: 'quality/cqm',
        component: 'view.audit-ai-page',
        meta: { title: '质量控制手册', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quality_iaq',
        path: 'quality/iaq',
        component: 'view.audit-ai-page',
        meta: { title: '内部质量评估', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quality_backcheck',
        path: 'quality/backcheck',
        component: 'view.audit-ai-page',
        meta: { title: '复盘回检', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quality_post_review',
        path: 'quality/post-review',
        component: 'view.audit-ai-page',
        meta: { title: '项目后评审', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quality_kpi',
        path: 'quality/kpi',
        component: 'view.audit-ai-page',
        meta: { title: '质量 KPI', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quality_eqa',
        path: 'quality/eqa',
        component: 'view.audit-ai-page',
        meta: { title: '外部质量评估', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_quality_methodology',
        path: 'quality/methodology',
        component: 'view.audit-ai-page',
        meta: { title: '审计方法论', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_talent_staff',
        path: 'talent/staff',
        component: 'view.audit-ai-page',
        meta: { title: '人才档案', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_talent_competency',
        path: 'talent/competency',
        component: 'view.audit-ai-page',
        meta: { title: '胜任力模型', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_talent_training',
        path: 'talent/training',
        component: 'view.audit-ai-page',
        meta: { title: '培训管理', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_talent_expert',
        path: 'talent/expert',
        component: 'view.audit-ai-page',
        meta: { title: '专家库', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_knowledge_graph',
        path: 'knowledge/graph',
        component: 'view.audit-ai-page',
        meta: { title: '审计知识图谱', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_knowledge_case',
        path: 'knowledge/case',
        component: 'view.audit-ai-page',
        meta: { title: '审计案例库', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_knowledge_law',
        path: 'knowledge/law',
        component: 'view.audit-ai-page',
        meta: { title: '法规库', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_knowledge_contrib',
        path: 'knowledge/contrib',
        component: 'view.audit-ai-page',
        meta: { title: '知识贡献激励', constant: true, hideInMenu: true }
      },
      // 20261225-chenweihua：子页面建设 P0（RCM 矩阵 / W28 预警 / W29+ERM / W15 合规 / W2–W5 审计作业；动态路由在静态路由之后）。
      {
        name: 'audit_board_pack',
        path: 'board/pack',
        component: 'view.audit-ai-page',
        meta: { title: '董事会审计包', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_board_meeting',
        path: 'board/meeting',
        component: 'view.audit-ai-page',
        meta: { title: '董事会会议管理', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_board_pre_review',
        path: 'board/pre-review',
        component: 'view.audit-ai-page',
        meta: { title: '会前预审', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_board_resolution',
        path: 'board/resolution',
        component: 'view.audit-ai-page',
        meta: { title: '决议跟踪', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_board_opinion',
        path: 'board/opinion',
        component: 'view.audit-ai-page',
        meta: { title: '审计意见', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_board_duty',
        path: 'board/duty',
        component: 'view.audit-ai-page',
        meta: { title: '董事履职记录', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_board_inquiry',
        path: 'board/inquiry',
        component: 'view.audit-ai-page',
        meta: { title: '质询与问询', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_board_evaluation',
        path: 'board/evaluation',
        component: 'view.audit-ai-page',
        meta: { title: '董事会评价', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_regtech_news',
        path: 'regtech/news',
        component: 'view.audit-ai-page',
        meta: { title: '监管资讯', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_regtech_report',
        path: 'regtech/report',
        component: 'view.audit-ai-page',
        meta: { title: '监管报送', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_regtech_inquiry',
        path: 'regtech/inquiry',
        component: 'view.audit-ai-page',
        meta: { title: '监管问询', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_regtech_penalty',
        path: 'regtech/penalty',
        component: 'view.audit-ai-page',
        meta: { title: '监管处罚案例', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_regtech_simulation',
        path: 'regtech/simulation',
        component: 'view.audit-ai-page',
        meta: { title: '合规沙盘模拟', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_regtech_cert',
        path: 'regtech/cert',
        component: 'view.audit-ai-page',
        meta: { title: '证照与资质', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_copilot_models',
        path: 'copilot/models',
        redirect: '/audit/copilot/governance',
        meta: { title: '模型注册中心', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_copilot_models_id',
        path: 'copilot/models/:id',
        redirect: '/audit/copilot/governance',
        meta: { title: '模型详情', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_copilot_scenes',
        path: 'copilot/scenes',
        redirect: '/audit/copilot/suggestions',
        meta: { title: '场景管理', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_copilot_scenes_code',
        path: 'copilot/scenes/:code',
        redirect: '/audit/copilot/suggestions',
        meta: { title: '场景详情', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_copilot_experiments',
        path: 'copilot/experiments',
        redirect: '/audit/copilot/eval',
        meta: { title: '实验与评测', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_copilot_governance',
        path: 'copilot/governance',
        component: 'view.audit-ai-page',
        meta: { title: '模型治理', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_org',
        path: 'grc/org',
        component: 'view.audit-ai-page',
        meta: { title: '内控组织与职责', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_plan',
        path: 'grc/plan',
        component: 'view.audit-ai-page',
        meta: { title: '内控年度计划', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_decision',
        path: 'grc/decision',
        component: 'view.audit-ai-page',
        meta: { title: '决策事项管理', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_authority',
        path: 'grc/authority',
        component: 'view.audit-ai-page',
        meta: { title: '授权体系', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_policy',
        path: 'grc/policy',
        component: 'view.audit-ai-page',
        meta: { title: '制度管理', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_kpi',
        path: 'grc/kpi',
        component: 'view.audit-ai-page',
        meta: { title: '内控 KPI', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_eval_report',
        path: 'grc/eval-report',
        component: 'view.audit-ai-page',
        meta: { title: '内控评价报告', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_workbench',
        path: 'grc/workbench',
        component: 'view.audit-ai-page',
        meta: { title: '内控工作台', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_training',
        path: 'grc/training',
        component: 'view.audit-ai-page',
        meta: { title: '内控培训', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_risk_report',
        path: 'grc/risk-report',
        component: 'view.audit-ai-page',
        meta: { title: '风险报告', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_culture',
        path: 'grc/culture',
        component: 'view.audit-ai-page',
        meta: { title: '内控文化', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_inspect',
        path: 'grc/inspect',
        component: 'view.audit-ai-page',
        meta: { title: '内控检查', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_arch',
        path: 'grc/arch',
        component: 'view.audit-ai-page',
        meta: { title: 'GRC 架构总览', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_lang',
        path: 'grc/lang',
        component: 'view.audit-ai-page',
        meta: { title: 'GRC 语言与定义', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_control_merge',
        path: 'grc/control-merge',
        component: 'view.audit-ai-page',
        meta: { title: '控制整合', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_synergy',
        path: 'grc/synergy',
        component: 'view.audit-ai-page',
        meta: { title: 'GRC 协同', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_maturity',
        path: 'grc/maturity',
        component: 'view.audit-ai-page',
        meta: { title: 'GRC 成熟度', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_mgmt_review',
        path: 'grc/mgmt-review',
        component: 'view.audit-ai-page',
        meta: { title: '管理评审', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_report',
        path: 'grc/report',
        component: 'view.audit-ai-page',
        meta: { title: 'GRC 报告', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_env',
        path: 'grc/env',
        component: 'view.audit-ai-page',
        meta: { title: 'GRC 环境扫描', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_capability',
        path: 'grc/capability',
        component: 'view.audit-ai-page',
        meta: { title: 'GRC 能力模型', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_pilot',
        path: 'grc/pilot',
        component: 'view.audit-ai-page',
        meta: { title: 'GRC 试点管理', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_improve',
        path: 'grc/improve',
        component: 'view.audit-ai-page',
        meta: { title: 'GRC 持续改进', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_overseas',
        path: 'grc/overseas',
        component: 'view.audit-ai-page',
        meta: { title: 'GRC 境外拓展', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_grc_culture_activity',
        path: 'grc/culture-activity',
        component: 'view.audit-ai-page',
        meta: { title: 'GRC 文化活动', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_ics_workbench',
        path: 'ics/workbench',
        component: 'view.audit-ai-page',
        meta: { title: '内控运营工作台', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_ics_defect',
        path: 'ics/defect',
        component: 'view.audit-ai-page',
        meta: { title: '缺陷认定与穿行测试', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_ics_evaluate',
        path: 'ics/evaluate',
        component: 'view.audit-ai-page',
        meta: { title: '监督评价与三年全覆盖', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_ics_monitor',
        path: 'ics/monitor',
        component: 'view.audit-ai-page',
        meta: { title: '季度跟踪与内控驾驶舱', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_sod_catalog',
        path: 'sod/catalog',
        component: 'view.audit-ai-page',
        meta: { title: '不相容岗位清单库', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_sod_assess',
        path: 'sod/assess',
        component: 'view.audit-ai-page',
        meta: { title: 'SoD 年度自评与抽查', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_mre_center',
        path: 'mre/center',
        component: 'view.audit-ai-page',
        meta: { title: '重大经营风险事件报告中心', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_mre_track',
        path: 'mre/track',
        component: 'view.audit-ai-page',
        meta: { title: '重大风险事件跟踪与销号', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_mre_standard',
        path: 'mre/standard',
        component: 'view.audit-ai-page',
        meta: { title: '分级标准与舆情评估', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_cm2_cockpit',
        path: 'cm2/cockpit',
        component: 'view.audit-ai-page',
        meta: { title: '合规管理驾驶舱', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_cm2_risk',
        path: 'cm2/risk',
        component: 'view.audit-ai-page',
        meta: { title: '合规义务与风险评估', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_cm2_review',
        path: 'cm2/review',
        component: 'view.audit-ai-page',
        meta: { title: '合规审查与强制咨询', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_cm2_handbook',
        path: 'cm2/handbook',
        component: 'view.audit-ai-page',
        meta: { title: '合规手册与承诺申报', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_cm2_operation',
        path: 'cm2/operation',
        component: 'view.audit-ai-page',
        meta: { title: '合规运行管理', constant: true, hideInMenu: true }
      },
      {
        name: 'audit_framework_checkup',
        path: 'framework/checkup',
        component: 'view.audit-ai-page',
        meta: { title: '框架对标体检', constant: true, hideInMenu: true }
      },
      // 20261227-chenweihua：未知 /audit/** 兜底（必须保持在 children 最后一项）。
      // 此前未匹配的子路径会落到 builtin 的全局 `/:pathMatch(.*)*`（layout.blank 的全站 404），
      // 审计壳层内的 `.audit-not-found` 分支因此不可达。此子路由让未匹配的 /audit/** 仍命中 audit 父路由
      // （vue-router 路径评分：静态前缀 /audit 高于全局通配），在审计独立壳层内渲染 404 页（view.audit-not-found）。
      // 不影响非 /audit 路由；44 条旧地址重定向仍由 audit-shell 的 AUDIT_LEGACY_REDIRECTS 监听 replace 到新地址
      // （not-found 页对命中重定向的路径只显示加载态，避免闪现 404）；深层合法路由（含 :id 动态子路由）评分更高，不受影响。
      // 注意：audit 已在 CUSTOM_ROUTE_OVERRIDE_PREFIXES 中排除 elegant-router 生成版，
      // 避免生成版的 audit 父路由（仅含 warn/workpaper 两子页）在登录后同名覆盖手写版、连带丢掉本兜底子路由。
      // 20261227-W5：AI 原生工作台（必须位于 audit_not_found catch-all 之前；
      // component key 走 extended-views 的 'audit-workspace' 注册）。
      {
        name: 'audit_workspace',
        path: 'workspace',
        component: 'view.audit-workspace',
        meta: { title: '智能工作台', constant: true, hideInMenu: true, keepAlive: false }
      },
      // 20261227-W5：W2 audit.remediation.create 提案 approvalRoute=/audit/approval 的壳内落点。
      // 20261228：真实审批列表页为 /workflow/workflow/approval（view.workflow_workflow_approval，
      // 本轮真实浏览器 router.resolve 已核验；/workflow/approval 未注册会落到全局 not-found）。
      // 避免 approvalCard 深链落到 audit catch-all 404；不新增业务页面、不影响 44 条旧重定向。
      {
        name: 'audit_approval',
        path: 'approval',
        redirect: '/workflow/workflow/approval',
        meta: { title: '审批中心', constant: true, hideInMenu: true, keepAlive: false }
      },
      // 20261228-AUDIT-FALLBACK：显式传统视图（兜底）路由（目录 + 333 条旧页 + 缺页 catch-all），
      // 位于 audit_not_found 之前；仅 /audit/traditional/** 命中，不改动默认 335 条 AI 原生字面路由。
      ...AUDIT_TRADITIONAL_ROUTES,
      {
        name: 'audit_not_found',
        path: ':pathMatch(.*)*',
        component: 'view.audit-not-found',
        meta: { title: '页面未找到', constant: true, hideInMenu: true, keepAlive: false }
      }
    ]
  },
  // 20261228-chenweihua：流程模块 AI 原生工作台（WORKFLOW-AI-NATIVE-4.0 Phase 1）。
  //   · 新增独立路由 /workflow/workflow/workspace；不改 /workflow 既有重定向、经典默认入口与任何经典页面路由；
  //   · name 不含下划线 → 一级路由，component 用 layout.base$view.workflow-ai-workspace；
  //   · 视图在 extended-views.ts 登记；不进主菜单，入口由 starts-shell 导航与 ModuleAiNativeEntry 抽屉头部提供。
  {
    name: 'workflow-ai-workspace',
    path: '/workflow/workflow/workspace',
    component: 'layout.base$view.workflow-ai-workspace',
    meta: {
      title: '流程智能工作台',
      icon: 'mdi:robot-outline',
      constant: true,
      hideInMenu: true,
      keepAlive: false
    }
  },
  // 20261228-chenweihua：文件管理 AI 原生默认入口 + 显式传统兜底页。
  //   · 默认 /filemanager/filemanager 渲染 AI 原生工作台（视图 'filemanager-ai-workspace' 在 extended-views 登记）；
  //   · 原 4974 行传统页零改动，移至 /filemanager/filemanager/traditional 作为人工操作时兜底；
  //   · 生成版 filemanager 由 CUSTOM_ROUTE_OVERRIDE_PREFIXES 整体排除，避免同名覆盖。
  {
    name: 'filemanager',
    path: '/filemanager',
    component: 'layout.base',
    meta: {
      title: '文件管理',
      i18nKey: 'route.filemanager'
    },
    children: [
      {
        name: 'filemanager_filemanager',
        path: '/filemanager/filemanager',
        component: 'view.filemanager-ai-workspace',
        meta: {
          title: '文件管理 AI 工作台',
          i18nKey: 'route.filemanager_filemanager',
          keepAlive: false
        }
      },
      {
        name: 'filemanager_traditional',
        path: '/filemanager/filemanager/traditional',
        component: 'view.filemanager_filemanager',
        meta: {
          title: '文件管理（传统视图）',
          hideInMenu: true,
          keepAlive: false
        }
      }
    ]
  },
  // AI 原生操作投影独立整屏页：由 layout.blank 承载，避免 OA 框架挤压画布。
  //   · name 必须含下划线（transform 判据），且不能与生成器同名（否则生成版覆盖手写版）；
  //   · 视图在 extended-views.ts 登记为 ai_native_shell，i18n 键在两份语言包同步；
  //   · 不进主菜单：入口由业务侧按 URL 直达，免登录放行仍由路由守卫白名单统一控制。
  {
    name: 'ai_native_shell',
    path: '/ai-native-shell',
    component: 'layout.blank$view.ai_native_shell',
    meta: {
      title: 'AI 原生工作台',
      i18nKey: 'route.ai_native_shell',
      icon: 'mdi:view-dashboard-outline',
      constant: true,
      hideInMenu: true,
      keepAlive: false
    }
  },
  // 20261228-chenweihua：预约服务独立子系统（/reservation）。
  //   父路由挂自包含外壳 view.reservationShell（左侧分组导航 + 顶栏 + 内容区，手法同 auditShell / assetShell / pmShell），
  //   全部子页在外壳内容区切换、hideInMenu（主菜单只留「预约服务」一个入口）；视图在 extended-views.ts 与 elegant/imports.ts 登记。
  //   数据源：顶栏「演示数据」一键开关（默认演示内存库；关闭后走 /reservation/** 真实后端接口）。
  //   子路由 name 保留生成版原名（含下划线），路径改为相对父路由书写；'reservation' 已加入
  //   CUSTOM_ROUTE_OVERRIDE_PREFIXES 排掉生成版（否则登录后同名覆盖手写外壳）。
  {
    name: 'reservation',
    path: '/reservation',
    component: 'view.reservationShell',
    meta: { title: '预约服务', icon: 'lucide:calendar-clock', order: 5, constant: true, keepAlive: false },
    children: [
      {
        name: 'reservation_index',
        path: '',
        component: 'view.reservation',
        meta: { title: '服务广场', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_detail',
        path: 'detail',
        component: 'view.reservation_detail',
        meta: { title: '服务详情', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_book',
        path: 'book',
        component: 'view.reservation_book',
        meta: { title: '预约下单', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_registration',
        path: 'registration',
        component: 'view.reservation_registration',
        meta: { title: '活动报名', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_recurring',
        path: 'recurring',
        component: 'view.reservation_recurring',
        meta: { title: '周期预约', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_my',
        path: 'my',
        component: 'view.reservation_my',
        meta: { title: '我的预约', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_order-detail',
        path: 'order-detail',
        component: 'view.reservation_order-detail',
        meta: { title: '订单详情', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_review',
        path: 'review',
        component: 'view.reservation_review',
        meta: { title: '服务评价', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_visitor-pass',
        path: 'visitor-pass',
        component: 'view.reservation_visitor-pass',
        meta: { title: '访客通行证', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_external-login',
        path: 'external-login',
        component: 'view.reservation_external-login',
        meta: { title: '外部登录', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_workbench',
        path: 'workbench',
        component: 'view.reservation_workbench',
        meta: { title: '调度工作台', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_provider',
        path: 'provider',
        component: 'view.reservation_provider',
        meta: { title: '受约人工作台', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_execute',
        path: 'execute',
        component: 'view.reservation_execute',
        meta: { title: '服务执行', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_grab-pool',
        path: 'grab-pool',
        component: 'view.reservation_grab-pool',
        meta: { title: '抢单池', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_queue-screen',
        path: 'queue-screen',
        component: 'view.reservation_queue-screen',
        meta: { title: '排队大屏', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_access-verify',
        path: 'access-verify',
        component: 'view.reservation_access-verify',
        meta: { title: '门禁核验', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_knowledge',
        path: 'knowledge',
        component: 'view.reservation_knowledge',
        meta: { title: '知识库', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_bi-screen',
        path: 'bi-screen',
        component: 'view.reservation_bi-screen',
        meta: { title: '预约 BI 大屏', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_admin',
        path: 'admin',
        redirect: '/reservation/admin/ledger',
        meta: { title: '预约管理', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_admin_ledger',
        path: 'admin/ledger',
        component: 'view.reservation_admin_ledger',
        meta: { title: '五类台账', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_admin_stat',
        path: 'admin/stat',
        component: 'view.reservation_admin_stat',
        meta: { title: '统计报表', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_admin_bi-panel',
        path: 'admin/bi-panel',
        component: 'view.reservation_admin_bi-panel',
        meta: { title: 'BI 面板配置', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_admin_portal',
        path: 'admin/portal',
        component: 'view.reservation_admin_portal',
        meta: { title: '门户配置', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_admin_portal-copy',
        path: 'admin/portal-copy',
        component: 'view.reservation_admin_portal-copy',
        meta: { title: '门户文案', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_admin_service',
        path: 'admin/service',
        component: 'view.reservation_admin_service',
        meta: { title: '服务目录', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_admin_resource',
        path: 'admin/resource',
        component: 'view.reservation_admin_resource',
        meta: { title: '资源管理', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_admin_slot',
        path: 'admin/slot',
        component: 'view.reservation_admin_slot',
        meta: { title: '时段排班', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_admin_asset',
        path: 'admin/asset',
        component: 'view.reservation_admin_asset',
        meta: { title: '资产档案', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_admin_form',
        path: 'admin/form',
        component: 'view.reservation_admin_form',
        meta: { title: '表单配置', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_admin_scene',
        path: 'admin/scene',
        component: 'view.reservation_admin_scene',
        meta: { title: '场景管理', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_admin_catalog',
        path: 'admin/catalog',
        component: 'view.reservation_admin_catalog',
        meta: { title: '目录管理', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_admin_sla',
        path: 'admin/sla',
        component: 'view.reservation_admin_sla',
        meta: { title: 'SLA 策略', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_admin_fault-code',
        path: 'admin/fault-code',
        component: 'view.reservation_admin_fault-code',
        meta: { title: '故障分类', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_admin_part',
        path: 'admin/part',
        component: 'view.reservation_admin_part',
        meta: { title: '配件管理', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_admin_maint-plan',
        path: 'admin/maint-plan',
        component: 'view.reservation_admin_maint-plan',
        meta: { title: '保养计划', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_admin_dispatch-rule',
        path: 'admin/dispatch-rule',
        component: 'view.reservation_admin_dispatch-rule',
        meta: { title: '派单规则', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_admin_prio-rule',
        path: 'admin/prio-rule',
        component: 'view.reservation_admin_prio-rule',
        meta: { title: '优先级规则', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_admin_service-area',
        path: 'admin/service-area',
        component: 'view.reservation_admin_service-area',
        meta: { title: '服务区域', constant: true, hideInMenu: true }
      },
      {
        name: 'reservation_admin_pay-channel',
        path: 'admin/pay-channel',
        component: 'view.reservation_admin_pay-channel',
        meta: { title: '支付渠道', constant: true, hideInMenu: true }
      }
    ]
  },
  // 20261229-chenweihua：费控模块独立子系统（自包含外壳 + 传统页 + AI 原生工作台）。
  // 见 ./expense-control-routes.ts；子路由组件 key 同步登记在 extended-views.ts。
  ...(EXPENSE_CONTROL_ROUTES as unknown as ManualRoute[])
];

/**
 * 静态路由单例缓存（20260817-性能优化 4-C）
 * 静态路由树是不可变数据，createStaticRoutes() 在 initConstantRoute / initStaticAuthRoute /
 * getIsAuthRouteExist 等多处被调用，每次都重建数组并做 filter/map 遍历（241 条路由）。
 * 改为模块级缓存：首次构建后复用，避免重复计算。
 * 说明：返回数组中的路由对象本就是模块级常量（customRoutes / generatedRoutes）引用，
 *       各调用方只读容器数组、不修改数组本身，缓存是安全的。
 */
let cachedStaticRoutes: {
  constantRoutes: AnyElegantRoute[];
  authRoutes: AnyElegantRoute[];
} | null = null;

/**
 *  20261010-chenweihua：这些前缀的路由族已在 customRoutes 里手工注册了带constant: true 的完整版。
 *
 * elegant-router 依据 views/ 目录自动生成的同名版本不带 constant，会被分到 authRoutes；
 * 而 `handleConstantAndAuthRoutes` 的 routesMap是「先 constantRoutes、后 authRoutes，同名后者覆盖前者」
 * ⇒ 登录后路由表里留下的是自动生成版。若自动生成版比手写版少子路由（如 okr 少 4 条），
 * 那些路径就会失配落进 not-found，且只在应用内点击时暴露（刷新走 isInitConstantRoute
 * 分支提前 re-resolve，发生在覆盖之前）—— 症状极具迷惑性，务必在新增模块时核对本清单。
 *
 * 判据：views/ 下有目录 ⇒ 生成器就会产出同名路由。
 *
 * 20261015-chenweihua：追加 'database'。它与 studio/okr 的病因不同，另记一笔：
 *   studio/okr 是「手写版带 constant 却被不带 constant 的自动版覆盖」；
 *   database 是「自动版压根没有 component，而 _business 双层同名目录让生成器
 *   结构性地补不出来」（详见 customRoutes 里 database 段的长注释）。
 *   但后果一样：自动版若进 authRoutes，就会在 routesMap 里覆盖掉手写版。
 */
const CUSTOM_ROUTE_OVERRIDE_PREFIXES = [
  // 20261219-chenweihua：容量预警页。生成器会按 views/capacity/ 产出同名顶层路由（只有 title/i18nKey），
  // 同名覆盖手写版后 hideInMenu 等 meta 会丢，且视图未在 imports.ts 登记 ⇒ 按前缀排掉生成版。
  'capacity',
  // 合同中心由手写常驻外壳接管；生成版会按 views/contract-hub 产出同名父路由覆盖手写版。
  // 旧合同目录的生成版同时排除，避免老入口与新入口并存。
  'contract-hub',
  'contract_contract',
  'studio',
  'okr',
  'database',
  // 20261218-chenweihua：会议中心静态演示。生成器按 views/meeting-center/ 产出同名父路由
  // （layout.base），会覆盖手写常驻外壳 view.meetingCenterShell，子页失配落 404（与 /partner 同因同解）。
  'meeting-center',
  // 2026-11-08：超级表单实例（列表页 + 详情页）。
  // 生成版是「父路由 super-form-instance + 唯一子路由 detail」，同名覆盖手写版后
  // /super-form-instance 会被自动 redirect 到 detail ⇒ 实例列表页打不开（详见 customRoutes 里那段注释）。
  'super-form-instance',
  // 2026-11-03：使用帮助配置页 / 预览页。自动生成版不带 hideInMenu，会出现在侧边栏；
  // 手写版在 dynamicConstantRoutes 中注册（hideInMenu + 同一路径），故前缀整体排掉生成版。
  // 前缀匹配同时覆盖 hall-config 与其子路由 hall-config_preview。
  'workflow_workflow_hall-config',
  // 20261112-chenweihua：帮文库。手写版（customRoutes 里那一条）带 constant / hideInMenu /
  // meta.standalone，而 elegant-router 按 views/help-docs/ 目录生成的同名路由只有 title/i18nKey。
  // 生成版不带 constant → 落进 authRoutes，登录后按同名覆盖掉手写版，于是 standalone 声明丢失：
  // 文库自带顶栏/搜索/分类导航，却被套进 OA 框架（框架内容区自带 overflow 滚动容器，
  // 与页面自身的整页滚动叠加，下拉时左侧栏与内容之间露出空白带）。
  // 排掉生成版后手写版生效；分类页/文档页（help-docs_category / help-docs_doc）是扁平文件，
  // 生成器压根没产出，只有手写版，故这里只需按名排掉顶层那一条。
  'help-docs',
  // 20261112-chenweihua：表单市场。生成版只带 title/i18nKey，装不下 meta.standalone，
  // 而独立访问页的判据已统一为「直读路由 meta」（旧的 constants/dual-mode-routes.ts 名单废弃），
  // 所以按名排掉生成版，由 customRoutes 里那份同名同路径的手写副本接管（详见该处注释）。
  'form-market',
  // 20261113-chenweihua：Teable 多维表格。生成版只有 teable→teable_teable 单页（旧 iframe 半成品），
  // 手写版是 workspace/base/table/share 四页生产级功能，前缀整体排掉生成版由手写版接管。
  'teable',
  // 20261114-chenweihua：伙伴管理（决策 D4 临时演示层）。
  // 生成器按 views/partner/ 目录扫描会产出一个同名父路由 'partner'（component: layout.base，
  // 子路由只有目录型页面：dashboard/index、mdm/、supplier/、dealer/、eco/）。
  // 它与 customRoutes 里手写的 'partner'（view.partnerShell 常驻外壳 + 扁平页 tier/compliance/health/qbr/
  // incentive/price-protection/channel-stock/marketing）同名 ⇒ 登录后按同名覆盖手写版，
  // 结果：8 个治理与激励页全部失配落进 404（/partner/tier 实测 not-found），而目录型页照常。
  // 与 studio / okr / teable 同因同解：前缀整体排掉生成版，由手写版接管；
  // 目录型页面（mdm/supplier/dealer/eco）已在手写 'partner' 父路由下补齐子路由，不会丢。
  'partner',
  // 20261115-mavis：采购网站门户（对外顶级 /procurement）。
  // 文件仍放在 views/partner/procurement/**，但路由挂在顶级路径，生成器若按目录产出同名父路由
  // 会覆盖手写版（既有 20261114 踩坑：/partner/tier 整体 404），故按前缀整体排掉。
  'procurement',
  // 20261115-chenweihua：考试管理系统（决策 E1 临时演示层）。
  // 生成器按 views/exam/ 目录扫描会产出同名父路由 'exam'（layout.base），与手写常驻外壳
  // view.examShell 同名 ⇒ 登录后按同名覆盖手写版，子页失配落 404（与 partner 同因同解）。
  // 前缀整体排掉生成版，由 customRoutes 里手写的 'exam' 父路由 + 18 个子路由接管。
  'exam',
  // 20261119-chenweihua：/info 全家族收拢进手写 info 父路由（view.infoShell 常驻外壳）。
  // 生成版 info 父级与 info_my / info_system 等目录型子页仍会被 elegant-router 扫出来，
  // 不排除的话 static 模式登录后同名覆盖，外壳被 layout.base 顶掉。
  // （20261123：info_special / info_special_detail 已随专题功能下线，不再出现在生成版里。）
  // 前缀按 name === 'info' 或 'info_' 开头匹配，恰好覆盖整族（含原 GENERATED_ROUTE_OVERRIDE_NAMES
  // 里的 info_portal，该项自此冗余但保留不动）。
  'info',
  // 20261127-chenweihua：通用项目管理 PM。views/pm 目录会被 elegant-router 扫出同名父路由 pm
  // （不带 constant），登录后同名覆盖手写版 ⇒ 整族失配 404（与 partner/exam 同因同解）。
  'pm',
  // 20261126-chenweihua：问答重构 T19。views/_business/answer/index.vue 会被扫出同名 answer
  // （不带 constant），static 模式登录后按同名覆盖手写版；手写版带 constant 且 ask/my/admin/detail
  // 四个扁平页只有手写版，故前缀整体排掉生成版由 customRoutes 接管（与 help-docs/form-market 同法）。
  'answer',
  // 20261221-chenweihua：AI 智能体平台（/ai/*）。views/_business/ai 下 14 个目录页面
  // 会被生成器扫出 ai_* 生成版，登录后同名覆盖手写版会导致子页缺路由/丢 icon，故前缀整体排掉。
  'ai',
  // AI 原生操作投影独立页。views/_business/ai-native-shell 会被生成器扫出同名路由，
  // 不带 constant/meta.standalone 的生成版若落进 authRoutes 会覆盖手写版，整屏壳残留无子视图。
  'ai_native_shell',
  // 20261219-chenweihua：设备/资产管理静态演示。views/asset/ 目录会被 elegant-router 扫出同名父路由
  // （不带 constant），登录后按同名覆盖手写版 ⇒ 整族失配 404（与 partner/exam/pm 同因同解）。
  'asset',
  // 20261228-chenweihua：文件管理默认入口改为 AI 原生工作台，传统页迁至 /filemanager/filemanager/traditional；
  // 生成版 filemanager 父路由若残留会覆盖手写版，按前缀整体排掉。
  'filemanager',
  // 20261226-chenweihua：内控审计独立子系统（/audit）。views/audit/warn/index.vue 与
  // views/audit/workpaper/index.vue 两个目录会被 elegant-router 扫出同名父路由 audit（layout.base，
  // 仅含 audit_warn / audit_workpaper 两个子页，不带 constant），登录后 initAuthRoute 的
  // handleConstantAndAuthRoutes 以 authRoutes 同名覆盖手写 view.auditShell 父路由，
  // 315 个子页全部失配：表现为从 /audit/dashboard 点侧栏任意菜单都 not-found、地址栏 URL 正确、
  // 刷新又能打开（刷新首帧先按 constant 完整路由解析，之后才被覆盖）。前缀整体排掉生成版由手写版接管；
  // 被排掉的 /audit/warn、/audit/workpaper 实际页面已在手写版以 /audit/warn/index、/audit/workpaper/:projectId/index 提供。
  'audit',
  // 20261228-chenweihua：预约服务独立子系统（/reservation）。views/_business/reservation 会被 elegant-router
  // 扫出同名父路由 reservation（component: layout.base，不带 constant），登录后同名覆盖手写
  // view.reservationShell 父路由 ⇒ 外壳被顶掉、子页失配（与 partner / exam / pm / audit 同因同解）。
  // 前缀整体排掉生成版，由 customRoutes 里手写的 reservation 父路由（含 20 个后台页与 /reservation 服务广场）接管；
  // 新增的 /reservation/admin/asset 视图登记在 extended-views.ts（reservation_admin_asset）。
  'reservation'
] as const;

/**
 * 登录页 module 段允许的取值（唯一权威）。
 *
 * 前 6 个是登录模块名（密码/验证码/注册/重置/绑定微信/SSO 密码），后 8 个是内置模板 id：
 * 敲 `/login/<模板id>` 表示「强制用这个内置模板渲染」，无视后台 activeTemplate（含 custom）——
 * 登录页配置失效时 `/login/fallback` 就是唯一还能自救的入口。
 *
 * 为什么需要这个常量：elegant-router 依据 views/_builtin/login 生成的 login 路由只认前 5 个
 * 模块名，静态模式下真正登记的正是这条生成版（dynamicConstantRoutes 里那份宽的只在动态模式用），
 * 于是 `/login/fallback`、`/login/modern` 这类深链全部失配落进 404，
 * 登录页设置里「某个模板 → 新窗口预览」的链接也一起失效。此处在 createStaticRoutes 里
 * 把生成版的 path 换成这条宽正则，name/component/props/meta 仍由生成器维护。
 */
export const LOGIN_MODULE_PATTERN =
  'pwd-login|code-login|register|reset-pwd|bind-wechat|sso-pwd-login|fallback|system|default|feishu|modern|darktech|minimal|gradient';

/**
 * 20261103-chenweihua-CRM 路由（/crms/**）单独成块。
 *
 * 【为什么要单独拎出来】
 *   这批路由原先登记在 dynamicConstantRoutes 里，但 pnpm dev 走的是 static 模式
 *   （VITE_AUTH_ROUTE_MODE=static），static 模式的组装函数 createStaticRoutes()
 *   只拼 [...customRoutes, ...crmEnabledRoutes]：
 *     · customRoutes 里没有 CRM；
 *     · crmEnabledRoutes 来自「生成路由」，而生成路由里的 crms_* 被
 *       filterDoubleCrmRoutes（判据 name.startsWith('crm')）整体剔除
 *       ⇒ addConstantToCrmRoutes 作用在空集上，是一段死代码。
 *   ⇒ static 模式可注册的 /crms 路径 = 0 ⇒ /crms/dashboard、/crms/customer 等
 *     全部 404（地址栏直接敲也一样，不是只菜单点不到）。
 *
 *   dynamic 模式同样注册不到：CRM 根带 meta.constant: true，被归进 createDynamicRoutes()
 *   返回的 constantRoutes，而调用方（store/modules/route/index.ts:209-211）只消费
 *   .authRoutes ⇒ 那份 constantRoutes 被整份丢弃。
 *
 * 【现在的做法】
 *   路由定义只保留这一份，createStaticRoutes() 与 createDynamicRoutes() 两处组装
 *   都显式拼上它，不会再漏。CRM 根路由 /crms 带 meta.constant: true，
 *   因此它进 constantRoutes，由 initConstantRoute() 注册 —— 两种模式都走
 *   createStaticRoutes()，所以两种模式都能进路由表；
 *   同时它不在 .authRoutes 里，不会与 dynamic 模式重复注册。
 *
 * 【与本仓两处同类处置一致】
 *   20261102 的 /oa/task 家族、2026-11-03 的 workflow_hall_config 都是同一病因，
 *   处置办法同样是移到两种模式都取得到的地方。
 */
// 20261123-chenweihua：导出给 /crms 子系统外壳（shell/nav.ts）生成侧栏用，避免菜单再抄一份。
export const crmRoutes: AnyElegantRoute[] = [
  // 20261026-chenweihua：CRM 客户关系管理中台（/crms 十一组 46 页）
  //
  // 数据策略：全部对接真实后端 /crm/**，无 mock 兜底 ——
  //   静默回退假数据会掩盖真实鉴权/接口错误，联调时无法定位。
  //
  // 视图必须在 src/store/modules/route/extended-views.ts 同步登记，
  //    否则 transform.ts 的 getViewName() 抛错 → 整条路由被丢弃 → 静默 404（控制台无报错）。
  // 子路由 name 必须含下划线（crms_customer_list 而非 crms-customer-list）：
  //    transform.ts 的 isFirstLevelRoute 判据是 !name.includes('_')，
  //    name 不含下划线的子路由会被误判成顶层单级路由 → 把 'view.xxx'
  //    当 layout 名去 layouts 里找 → 找不到 → throw → 被 catch 丢弃 → 整组页面全 404。
  //    注意区分：只有「路由 name」用下划线；component key 用连字符。
  {
    name: 'crms',
    path: '/crms',
    // 20261123-chenweihua：与 /partner、/crm 同一手法——父路由直接挂常驻外壳，
    // 子页只换内容区，跳页不重建整壳；外壳自带侧栏 + 顶栏，不再套 OA 主框架。
    // 视图在 extended-views.ts 以 crmsShell 登记；子页在 OA 菜单里隐藏（见文件末尾 helper）。
    component: 'view.crmsShell',
    redirect: '/crms/dashboard',
    meta: {
      title: 'CRM 客户关系管理',
      icon: 'lucide:users-round',
      order: 61,
      constant: true,
      keepAlive: false
    },
    children: [
      {
        name: 'crms_dashboard',
        path: '/crms/dashboard',
        component: 'view.crms-dashboard',
        meta: { title: '工作台', icon: 'lucide:layout-dashboard', order: 1 }
      },
      {
        name: 'crms_customer',
        path: '/crms/customer',
        meta: { title: '客户管理', icon: 'lucide:users', order: 2 },
        children: [
          {
            name: 'crms_customer_list',
            path: '/crms/customer/list',
            component: 'view.crms-customer-list',
            meta: { title: '客户列表' }
          },
          {
            name: 'crms_customer_public',
            path: '/crms/customer/public',
            component: 'view.crms-customer-public',
            meta: { title: '公海客户' }
          },
          {
            name: 'crms_customer_trash',
            path: '/crms/customer/trash',
            component: 'view.crms-customer-trash',
            meta: { title: '垃圾客户' }
          },
          {
            name: 'crms_customer_filter',
            path: '/crms/customer/filter',
            component: 'view.crms-customer-filter',
            meta: { title: '客户筛选' }
          },
          {
            name: 'crms_lead_list',
            path: '/crms/lead/list',
            component: 'view.crms-lead-list',
            meta: { title: '销售线索' }
          },
          {
            name: 'crms_lead_public',
            path: '/crms/lead/public',
            component: 'view.crms-lead-public',
            meta: { title: '公共线索' }
          },
          {
            name: 'crms_contact_list',
            path: '/crms/contact/list',
            component: 'view.crms-contact-list',
            meta: { title: '联系人列表' }
          },
          {
            name: 'crms_followup_list',
            path: '/crms/followup/list',
            component: 'view.crms-followup-list',
            meta: { title: '跟进记录' }
          },
          {
            name: 'crms_customer_detail',
            path: '/crms/customer/detail',
            component: 'view.crms-customer-detail',
            meta: { title: '客户详情', hideInMenu: true }
          },
          {
            name: 'crms_lead_detail',
            path: '/crms/lead/detail',
            component: 'view.crms_lead_detail',
            meta: { title: '线索详情', hideInMenu: true }
          },
          {
            name: 'crms_contact_detail',
            path: '/crms/contact/detail',
            component: 'view.crms_contact_detail',
            meta: { title: '联系人详情', hideInMenu: true }
          }
        ]
      },
      {
        name: 'crms_opportunity',
        path: '/crms/opportunity',
        meta: { title: '商机管理', icon: 'lucide:trending-up', order: 3 },
        children: [
          {
            name: 'crms_opportunity_list',
            path: '/crms/opportunity/list',
            component: 'view.crms-opportunity-list',
            meta: { title: '商机管理' }
          },
          {
            name: 'crms_opportunity_detail',
            path: '/crms/opportunity/detail',
            component: 'view.crms-opportunity-detail',
            meta: { title: '商机详情', hideInMenu: true }
          },
          {
            // 20261029-chenweihua：原型《产品报价》—— 商机产品记录的只读表
            name: 'crms_opportunity_quote_list',
            path: '/crms/opportunity/quote/list',
            component: 'view.crms-opportunity-quote-list',
            meta: { title: '产品报价', hideInMenu: true }
          },
          {
            // 20261029-chenweihua：原型《确认报价》—— 编辑报价表
            name: 'crms_opportunity_quote_confirm',
            path: '/crms/opportunity/quote/confirm',
            component: 'view.crms-opportunity-quote-confirm',
            meta: { title: '确认报价', hideInMenu: true }
          },
          {
            // 20261029-chenweihua：原型《选择产品》—— 报价页「重新添加」的目标页
            name: 'crms_opportunity_quote_select',
            path: '/crms/opportunity/quote/select',
            component: 'view.crms-opportunity-quote-select',
            meta: { title: '选择产品', hideInMenu: true }
          }
        ]
      },
      {
        name: 'crms_order',
        path: '/crms/order',
        meta: { title: '订单管理', icon: 'lucide:shopping-cart', order: 4 },
        children: [
          {
            name: 'crms_order_list',
            path: '/crms/order/list',
            component: 'view.crms-order-list',
            meta: { title: '订单管理' }
          },
          {
            name: 'crms_order_detail',
            path: '/crms/order/detail',
            component: 'view.crms-order-detail',
            meta: { title: '订单详情', hideInMenu: true }
          }
        ]
      },
      {
        name: 'crms_finance',
        path: '/crms/finance',
        meta: { title: '财务管理', icon: 'lucide:wallet', order: 5 },
        children: [
          {
            name: 'crms_payment_plan',
            path: '/crms/finance/payment-plan',
            component: 'view.crms-finance-payment-plan',
            meta: { title: '回款计划' }
          },
          {
            name: 'crms_payment',
            path: '/crms/finance/payment',
            component: 'view.crms-finance-payment',
            meta: { title: '回款管理' }
          },
          {
            name: 'crms_refund',
            path: '/crms/finance/refund',
            component: 'view.crms-finance-refund',
            meta: { title: '退款管理' }
          },
          {
            name: 'crms_invoice',
            path: '/crms/finance/invoice',
            component: 'view.crms-finance-invoice',
            meta: { title: '发票管理' }
          },
          {
            name: 'crms_expense',
            path: '/crms/finance/expense',
            component: 'view.crms-finance-expense',
            meta: { title: '费用管理' }
          },
          {
            name: 'crms_reimbursement',
            path: '/crms/finance/reimbursement',
            component: 'view.crms-finance-reimbursement',
            meta: { title: '报销管理' }
          },
          {
            name: 'crms_finance_payment-plan_detail',
            path: '/crms/finance/payment-plan/detail',
            component: 'view.crms_finance_payment-plan_detail',
            meta: { title: '回款计划详情', hideInMenu: true }
          },
          {
            name: 'crms_finance_payment_detail',
            path: '/crms/finance/payment/detail',
            component: 'view.crms_finance_payment_detail',
            meta: { title: '回款详情', hideInMenu: true }
          },
          {
            name: 'crms_finance_refund_detail',
            path: '/crms/finance/refund/detail',
            component: 'view.crms_finance_refund_detail',
            meta: { title: '退款详情', hideInMenu: true }
          },
          {
            name: 'crms_finance_invoice_detail',
            path: '/crms/finance/invoice/detail',
            component: 'view.crms_finance_invoice_detail',
            meta: { title: '发票详情', hideInMenu: true }
          },
          {
            name: 'crms_finance_expense_detail',
            path: '/crms/finance/expense/detail',
            component: 'view.crms_finance_expense_detail',
            meta: { title: '费用详情', hideInMenu: true }
          },
          {
            name: 'crms_finance_reimbursement_detail',
            path: '/crms/finance/reimbursement/detail',
            component: 'view.crms_finance_reimbursement_detail',
            meta: { title: '报销单详情', hideInMenu: true }
          }
        ]
      },
      {
        name: 'crms_approval',
        path: '/crms/approval',
        meta: { title: '审批管理', icon: 'lucide:stamp', order: 6 },
        children: [
          {
            // 20261103-chenweihua（BP-03）：九张审批列表页合并成的「全部类型」入口。
            // 菜单里放的是下面 9 张独立页，这里保留路由是为了老链接还能打开。
            name: 'crms_approval_list',
            path: '/crms/approval/list',
            component: 'view.crms-approval-list',
            meta: { title: '审批管理', hideInMenu: true }
          },
          {
            // 20261103-chenweihua（BP-03）：原型《请假审批》——
            // 九张审批页版式相同、列不同，所以共用一个组件，靠 meta.bizType 定位列。
            name: 'crms_approval_leave',
            path: '/crms/approval/leave',
            component: 'view.crms-approval-list',
            meta: { title: '请假审批', bizType: 'leave' }
          },
          {
            name: 'crms_approval_travel',
            path: '/crms/approval/travel',
            component: 'view.crms-approval-list',
            meta: { title: '出差审批', bizType: 'travel' }
          },
          {
            name: 'crms_approval_loan',
            path: '/crms/approval/loan',
            component: 'view.crms-approval-list',
            meta: { title: '借款审批', bizType: 'loan' }
          },
          {
            name: 'crms_approval_request',
            path: '/crms/approval/request',
            component: 'view.crms-approval-list',
            meta: { title: '请示审批', bizType: 'request' }
          },
          {
            name: 'crms_approval_visit',
            path: '/crms/approval/visit',
            component: 'view.crms-approval-list',
            meta: { title: '拜访审批', bizType: 'visit' }
          },
          {
            name: 'crms_approval_payment',
            path: '/crms/approval/payment',
            component: 'view.crms-approval-list',
            meta: { title: '回款审批', bizType: 'payment' }
          },
          {
            name: 'crms_approval_refund',
            path: '/crms/approval/refund',
            component: 'view.crms-approval-list',
            meta: { title: '退款审批', bizType: 'refund' }
          },
          {
            name: 'crms_approval_reimbursement',
            path: '/crms/approval/reimbursement',
            component: 'view.crms-approval-list',
            meta: { title: '报销审批', bizType: 'reimbursement' }
          },
          {
            name: 'crms_approval_order',
            path: '/crms/approval/order',
            component: 'view.crms-approval-list',
            meta: { title: '订单审批', bizType: 'order' }
          }
        ]
      },
      {
        name: 'crms_work_order',
        path: '/crms/work-order',
        meta: { title: '工单管理', icon: 'lucide:wrench', order: 7 },
        children: [
          {
            name: 'crms_work_order_list',
            path: '/crms/work-order/list',
            component: 'view.crms-work-order-list',
            meta: { title: '工单管理' }
          },
          {
            name: 'crms_work_order_detail',
            path: '/crms/work-order/detail',
            component: 'view.crms-work-order-detail',
            meta: { title: '工单详情', hideInMenu: true }
          }
        ]
      },
      {
        name: 'crms_marketing',
        path: '/crms/marketing',
        meta: { title: '营销工具', icon: 'lucide:megaphone', order: 8 },
        children: [
          {
            name: 'crms_target',
            path: '/crms/marketing/target',
            component: 'view.crms-marketing-target',
            meta: { title: '业绩目标' }
          },
          {
            name: 'crms_campaign',
            path: '/crms/marketing/campaign',
            component: 'view.crms-marketing-campaign',
            meta: { title: '营销活动' }
          },
          {
            // 20261030-chenweihua：原型《活动详情》—— 8 个页签 + 活动日志发布，
            // 弹窗装不下，补整页；query 带 id 进入，不进侧边栏。
            name: 'crms_marketing_campaign_detail',
            path: '/crms/marketing/campaign/detail',
            component: 'view.crms-marketing-campaign-detail',
            meta: { title: '活动详情', hideInMenu: true }
          },
          {
            name: 'crms_competitor',
            path: '/crms/marketing/competitor',
            component: 'view.crms-marketing-competitor',
            meta: { title: '竞争对手' }
          },
          {
            name: 'crms_customer_care',
            path: '/crms/marketing/customer-care',
            component: 'view.crms-marketing-customer-care',
            meta: { title: '客户关怀' }
          },
          {
            name: 'crms_sms_task',
            path: '/crms/marketing/sms-task',
            component: 'view.crms-marketing-sms-task',
            meta: { title: '短信群发' }
          },
          {
            name: 'crms_email_task',
            path: '/crms/marketing/email-task',
            component: 'view.crms-marketing-email-task',
            meta: { title: '邮件群发' }
          },
          {
            name: 'crms_marketing_care-setting_birthday',
            path: '/crms/marketing/care-setting/birthday',
            component: 'view.crms_marketing_care-setting_birthday',
            meta: { title: '生日关怀', hideInMenu: true }
          },
          {
            name: 'crms_marketing_care-setting_holiday',
            path: '/crms/marketing/care-setting/holiday',
            component: 'view.crms_marketing_care-setting_holiday',
            meta: { title: '节日关怀', hideInMenu: true }
          },
          {
            // 20261029-chenweihua：原型《生日自动祝福功能设置》《节假日自动祝福功能设置》《祝福记录》
            // 《短信模板》《邮件模板》的 1:1 页面。
            // crms 路由一律手写（生成器产出的 crm* 路由会被 filterDoubleCrmRoutes 过滤掉），
            // view key 走 extended-views.ts 的手写登记。
            name: 'crms_marketing_blessing_birthday',
            path: '/crms/marketing/blessing/birthday',
            component: 'view.crms-marketing-blessing-birthday',
            meta: { title: '生日自动祝福' }
          },
          {
            name: 'crms_marketing_blessing_holiday',
            path: '/crms/marketing/blessing/holiday',
            component: 'view.crms-marketing-blessing-holiday',
            meta: { title: '节假日自动祝福' }
          },
          {
            name: 'crms_marketing_blessing_record',
            path: '/crms/marketing/blessing/record',
            component: 'view.crms-marketing-blessing-record',
            meta: { title: '祝福记录' }
          },
          {
            name: 'crms_marketing_template_sms',
            path: '/crms/marketing/template/sms',
            component: 'view.crms-marketing-template-sms',
            meta: { title: '短信模板' }
          },
          {
            name: 'crms_marketing_template_email',
            path: '/crms/marketing/template/email',
            component: 'view.crms-marketing-template-email',
            meta: { title: '邮件模板' }
          }
        ]
      },
      {
        name: 'crms_office',
        path: '/crms/office',
        meta: { title: '办公管理', icon: 'lucide:briefcase', order: 9 },
        children: [
          {
            name: 'crms_task',
            path: '/crms/office/task',
            component: 'view.crms-office-task',
            meta: { title: '任务管理' }
          },
          {
            // 20261029-chenweihua：原型《跟进任务》—— 卡片形态的任务列表，与《任务管理》分开成页
            name: 'crms_office_task_followup',
            path: '/crms/office/task/followup',
            component: 'view.crms-office-task-followup',
            meta: { title: '跟进任务' }
          },
          {
            name: 'crms_office_task_detail',
            path: '/crms/office/task/detail',
            component: 'view.crms_office_task_detail',
            meta: { title: '任务详情', hideInMenu: true }
          },
          {
            name: 'crms_schedule',
            path: '/crms/office/schedule',
            component: 'view.crms-office-schedule',
            meta: { title: '日程管理' }
          },
          {
            // 20261029-chenweihua：原型的《报告详情》只有一份实现，统一放在统计域
            // （/crms/stat/report/work-report-detail，版式贴原型：批阅记录是卡片列表）。
            // 办公域的「工作报告」列表点详情直接跳过去，不再维护第二份。
            name: 'crms_work_report',
            path: '/crms/office/work-report',
            component: 'view.crms-office-work-report',
            meta: { title: '工作报告' }
          },
          {
            // 20261029-chenweihua：旧链接兼容入口 —— 页面本身只做转跳，
            // 真实实现是 /crms/stat/report/work-report-detail。
            name: 'crms_office_work-report_detail',
            path: '/crms/office/work-report/detail',
            component: 'view.crms_office_work-report_detail',
            meta: { title: '工作报告详情', hideInMenu: true }
          },
          {
            name: 'crms_attendance',
            path: '/crms/office/attendance',
            component: 'view.crms-office-attendance',
            meta: { title: '考勤日历' }
          },
          {
            name: 'crms_attendance_statistics',
            path: '/crms/office/attendance-statistics',
            component: 'view.crms-office-attendance-statistics',
            meta: { title: '考勤统计' }
          },
          {
            name: 'crms_mobile_checkin',
            path: '/crms/office/mobile-checkin',
            component: 'view.crms-office-mobile-checkin',
            meta: { title: '移动签到' }
          },
          {
            name: 'crms_performance',
            path: '/crms/office/performance',
            component: 'view.crms-office-performance',
            meta: { title: '员工绩效' }
          },
          {
            name: 'crms_commission',
            path: '/crms/office/commission',
            component: 'view.crms-office-commission',
            meta: { title: '业绩提成' }
          },
          {
            name: 'crms_document',
            path: '/crms/office/document',
            component: 'view.crms-office-document',
            meta: { title: '文档管理' }
          },
          {
            name: 'crms_call_record',
            path: '/crms/record/call',
            component: 'view.crms-record-call',
            meta: { title: '通话记录' }
          },
          {
            name: 'crms_sms_record',
            path: '/crms/record/sms',
            component: 'view.crms-record-sms',
            meta: { title: '短信记录' }
          },
          {
            name: 'crms_import_record',
            path: '/crms/record/import',
            component: 'view.crms-record-import',
            meta: { title: '导入记录' }
          },
          {
            name: 'crms_export_record',
            path: '/crms/record/export',
            component: 'view.crms-record-export',
            meta: { title: '导出记录' }
          }
        ]
      },
      {
        name: 'crms_request',
        path: '/crms/request',
        meta: { title: '办工申请', icon: 'lucide:file-plus', order: 10 },
        children: [
          {
            // 20261103-chenweihua（BP-03）：五张申请单页合并成的「全部类型」入口。
            // 菜单里放的是下面 5 张独立页，这里保留路由是为了老链接还能打开。
            name: 'crms_request_list',
            path: '/crms/request/list',
            component: 'view.crms-request-list',
            meta: { title: '办工申请', hideInMenu: true }
          },
          {
            // 20261103-chenweihua（BP-03）：原型《请假申请》——
            // 五张申请单页版式相同、列与表单不同，所以共用一个组件，靠 meta.applyKind 定位。
            name: 'crms_request_leave',
            path: '/crms/request/leave',
            component: 'view.crms-request-list',
            meta: { title: '请假申请', applyKind: 'leave' }
          },
          {
            name: 'crms_request_travel',
            path: '/crms/request/travel',
            component: 'view.crms-request-list',
            meta: { title: '出差申请', applyKind: 'travel' }
          },
          {
            name: 'crms_request_loan',
            path: '/crms/request/loan',
            component: 'view.crms-request-list',
            meta: { title: '借款申请', applyKind: 'loan' }
          },
          {
            name: 'crms_request_instruct',
            path: '/crms/request/instruct',
            component: 'view.crms-request-list',
            meta: { title: '工作请示', applyKind: 'instruct' }
          },
          {
            name: 'crms_request_visit',
            path: '/crms/request/visit',
            component: 'view.crms-request-list',
            meta: { title: '客户拜访', applyKind: 'visit' }
          },
          {
            // 20261103-chenweihua（BP-03）：原型里五类申请单各有「待审批 / 已通过」两张详情页，
            // 共 10 张 —— 状态是单据自己的属性，不是路由属性，所以每类只要一条详情路由。
            name: 'crms_request_detail_leave',
            path: '/crms/request/detail/leave',
            component: 'view.crms-request-detail',
            meta: {
              title: '请假申请详情',
              applyKind: 'leave',
              hideInMenu: true
            }
          },
          {
            name: 'crms_request_detail_travel',
            path: '/crms/request/detail/travel',
            component: 'view.crms-request-detail',
            meta: {
              title: '出差申请详情',
              applyKind: 'travel',
              hideInMenu: true
            }
          },
          {
            name: 'crms_request_detail_loan',
            path: '/crms/request/detail/loan',
            component: 'view.crms-request-detail',
            meta: {
              title: '借款申请详情',
              applyKind: 'loan',
              hideInMenu: true
            }
          },
          {
            name: 'crms_request_detail_instruct',
            path: '/crms/request/detail/instruct',
            component: 'view.crms-request-detail',
            meta: {
              title: '工作请示详情',
              applyKind: 'instruct',
              hideInMenu: true
            }
          },
          {
            name: 'crms_request_detail_visit',
            path: '/crms/request/detail/visit',
            component: 'view.crms-request-detail',
            meta: {
              title: '客户拜访详情',
              applyKind: 'visit',
              hideInMenu: true
            }
          }
        ]
      },
      {
        name: 'crms_config',
        path: '/crms/config',
        meta: { title: '系统配置', icon: 'lucide:settings-2', order: 13 },
        children: [
          {
            name: 'crms_config_notice',
            path: '/crms/config/notice',
            component: 'view.crms_config_notice',
            meta: { title: '系统公告' }
          },
          {
            name: 'crms_config_message',
            path: '/crms/config/message',
            component: 'view.crms_config_message',
            meta: { title: '内部消息' }
          },
          {
            // 20261123-chenweihua：产品主数据维护入口。
            // 后端 /crm/product/** 六个端点早就齐了，前端 API 也写好了却全仓零引用，
            // 导致「按分类汇总」报表只能围着种子数据算 —— 这一页把目录做成可维护的。
            name: 'crms_config_product',
            path: '/crms/config/product',
            component: 'view.crms_config_product',
            meta: { title: '产品主数据' }
          }
        ]
      },
      {
        name: 'crms_stat',
        path: '/crms/stat',
        meta: { title: '统计报表', icon: 'lucide:bar-chart-3', order: 11 },
        children: [
          {
            name: 'crms_stat_process',
            path: '/crms/stat/process',
            component: 'view.crms-stat-process',
            meta: { title: '销售过程统计' }
          },
          {
            name: 'crms_stat_performance',
            path: '/crms/stat/performance',
            component: 'view.crms-stat-performance',
            meta: { title: '销售业绩统计' }
          },
          {
            name: 'crms_stat_rank',
            path: '/crms/stat/rank',
            component: 'view.crms-stat-rank',
            meta: { title: '销售排名统计' }
          },
          {
            name: 'crms_stat_customer',
            path: '/crms/stat/customer',
            component: 'view.crms-stat-customer',
            meta: { title: '客户数据分析' }
          },
          {
            name: 'crms_stat_summary',
            path: '/crms/stat/summary',
            component: 'view.crms-stat-summary',
            meta: { title: '综合数据统计' }
          },
          {
            // 20261029-chenweihua：原型《新增客户》《新增商机》两页其实是同一张「目标达成统计」页的两个页签
            name: 'crms_stat_target_achievement',
            path: '/crms/stat/target-achievement',
            component: 'view.crms-stat-target-achievement',
            meta: { title: '目标达成统计' }
          },
          {
            // 20261029-chenweihua：报表域 48 个页面（39 张由 registry 定义表驱动 + 9 张独立实现）。
            //   视图 key 取自 gen-route 生成的 imports.ts（crms_stat_report_<key>），
            //   因为 filterDoubleCrmRoutes() 会过滤掉所有 name 以 crm 开头的生成路由，只能手写在这里。
            name: 'crms_stat_report',
            path: '/crms/stat/report',
            meta: {
              title: '统计报表',
              icon: 'lucide:file-bar-chart-2',
              order: 12
            },
            children: [
              {
                name: 'crms_stat_report_lead-record',
                path: '/crms/stat/report/lead-record',
                component: 'view.crms_stat_report_lead-record',
                meta: { title: '线索记录报表' }
              },
              {
                name: 'crms_stat_report_customer-record',
                path: '/crms/stat/report/customer-record',
                component: 'view.crms_stat_report_customer-record',
                meta: { title: '客户记录报表' }
              },
              {
                name: 'crms_stat_report_opportunity-record',
                path: '/crms/stat/report/opportunity-record',
                component: 'view.crms_stat_report_opportunity-record',
                meta: { title: '商机记录报表' }
              },
              {
                name: 'crms_stat_report_order-record',
                path: '/crms/stat/report/order-record',
                component: 'view.crms_stat_report_order-record',
                meta: { title: '订单记录报表' }
              },
              {
                name: 'crms_stat_report_deal-order',
                path: '/crms/stat/report/deal-order',
                component: 'view.crms_stat_report_deal-order',
                meta: { title: '成交订单报表' }
              },
              {
                name: 'crms_stat_report_deal-order-detail',
                path: '/crms/stat/report/deal-order-detail',
                component: 'view.crms_stat_report_deal-order-detail',
                meta: { title: '成交订单报表（产品明细）' }
              },
              {
                name: 'crms_stat_report_deal-opportunity',
                path: '/crms/stat/report/deal-opportunity',
                component: 'view.crms_stat_report_deal-opportunity',
                meta: { title: '成交商机报表' }
              },
              {
                name: 'crms_stat_report_invoice-record',
                path: '/crms/stat/report/invoice-record',
                component: 'view.crms_stat_report_invoice-record',
                meta: { title: '开票记录报表' }
              },
              {
                name: 'crms_stat_report_payment-record',
                path: '/crms/stat/report/payment-record',
                component: 'view.crms_stat_report_payment-record',
                meta: { title: '回款记录报表' }
              },
              {
                name: 'crms_stat_report_payment-plan-record',
                path: '/crms/stat/report/payment-plan-record',
                component: 'view.crms_stat_report_payment-plan-record',
                meta: { title: '计划回款报表' }
              },
              {
                name: 'crms_stat_report_group-product',
                path: '/crms/stat/report/group-product',
                component: 'view.crms_stat_report_group-product',
                meta: { title: '按产品汇总' }
              },
              {
                name: 'crms_stat_report_group-category',
                path: '/crms/stat/report/group-category',
                component: 'view.crms_stat_report_group-category',
                meta: { title: '按分类汇总' }
              },
              {
                name: 'crms_stat_report_group-time',
                path: '/crms/stat/report/group-time',
                component: 'view.crms_stat_report_group-time',
                meta: { title: '按时间汇总' }
              },
              {
                name: 'crms_stat_report_group-create-by',
                path: '/crms/stat/report/group-create-by',
                component: 'view.crms_stat_report_group-create-by',
                meta: { title: '按创建人员汇总' }
              },
              {
                name: 'crms_stat_report_group-create-time',
                path: '/crms/stat/report/group-create-time',
                component: 'view.crms_stat_report_group-create-time',
                meta: { title: '按创建时间汇总' }
              },
              {
                name: 'crms_stat_report_group-owner',
                path: '/crms/stat/report/group-owner',
                component: 'view.crms_stat_report_group-owner',
                meta: { title: '按负责人员汇总' }
              },
              {
                name: 'crms_stat_report_group-country',
                path: '/crms/stat/report/group-country',
                component: 'view.crms_stat_report_group-country',
                meta: { title: '按国家分布' }
              },
              {
                name: 'crms_stat_report_group-province',
                path: '/crms/stat/report/group-province',
                component: 'view.crms_stat_report_group-province',
                meta: { title: '按省份分布' }
              },
              {
                name: 'crms_stat_report_group-payment-plan',
                path: '/crms/stat/report/group-payment-plan',
                component: 'view.crms_stat_report_group-payment-plan',
                meta: { title: '回款计划汇总' }
              },
              {
                name: 'crms_stat_report_group-deal-opportunity',
                path: '/crms/stat/report/group-deal-opportunity',
                component: 'view.crms_stat_report_group-deal-opportunity',
                meta: { title: '成交商机汇总' }
              },
              {
                name: 'crms_stat_report_dim-city',
                path: '/crms/stat/report/dim-city',
                component: 'view.crms_stat_report_dim-city',
                meta: { title: '所在城市' }
              },
              {
                name: 'crms_stat_report_dim-industry',
                path: '/crms/stat/report/dim-industry',
                component: 'view.crms_stat_report_dim-industry',
                meta: { title: '所属行业' }
              },
              {
                name: 'crms_stat_report_dim-status',
                path: '/crms/stat/report/dim-status',
                component: 'view.crms_stat_report_dim-status',
                meta: { title: '客户状态' }
              },
              {
                name: 'crms_stat_report_dim-level',
                path: '/crms/stat/report/dim-level',
                component: 'view.crms_stat_report_dim-level',
                meta: { title: '客户星级' }
              },
              {
                name: 'crms_stat_report_dim-source',
                path: '/crms/stat/report/dim-source',
                component: 'view.crms_stat_report_dim-source',
                meta: { title: '客户来源' }
              },
              {
                name: 'crms_stat_report_dim-follow-target',
                path: '/crms/stat/report/dim-follow-target',
                component: 'view.crms_stat_report_dim-follow-target',
                meta: { title: '跟进对象' }
              },
              {
                name: 'crms_stat_report_dim-follow-type',
                path: '/crms/stat/report/dim-follow-type',
                component: 'view.crms_stat_report_dim-follow-type',
                meta: { title: '跟进类型' }
              },
              {
                name: 'crms_stat_report_dim-follow-count',
                path: '/crms/stat/report/dim-follow-count',
                component: 'view.crms_stat_report_dim-follow-count',
                meta: { title: '跟进次数' }
              },
              {
                name: 'crms_stat_report_money-deal',
                path: '/crms/stat/report/money-deal',
                component: 'view.crms_stat_report_money-deal',
                meta: { title: '成交金额' }
              },
              {
                name: 'crms_stat_report_money-payment',
                path: '/crms/stat/report/money-payment',
                component: 'view.crms_stat_report_money-payment',
                meta: { title: '回款金额' }
              },
              {
                name: 'crms_stat_report_mass-sms',
                path: '/crms/stat/report/mass-sms',
                component: 'view.crms_stat_report_mass-sms',
                meta: { title: '短信群发分析' }
              },
              {
                name: 'crms_stat_report_mass-email',
                path: '/crms/stat/report/mass-email',
                component: 'view.crms_stat_report_mass-email',
                meta: { title: '邮件群发分析' }
              },
              {
                name: 'crms_stat_report_domain-office',
                path: '/crms/stat/report/domain-office',
                component: 'view.crms_stat_report_domain-office',
                meta: { title: '办公数据统计' }
              },
              {
                name: 'crms_stat_report_domain-work-order',
                path: '/crms/stat/report/domain-work-order',
                component: 'view.crms_stat_report_domain-work-order',
                meta: { title: '工单数据统计' }
              },
              {
                name: 'crms_stat_report_domain-approval',
                path: '/crms/stat/report/domain-approval',
                component: 'view.crms_stat_report_domain-approval',
                meta: { title: '审批数据统计' }
              },
              {
                name: 'crms_stat_report_customer-top10',
                path: '/crms/stat/report/customer-top10',
                component: 'view.crms_stat_report_customer-top10',
                meta: { title: '客户成交top10' }
              },
              {
                name: 'crms_stat_report_customer-contact',
                path: '/crms/stat/report/customer-contact',
                component: 'view.crms_stat_report_customer-contact',
                meta: { title: '联系数据分析' }
              },
              {
                name: 'crms_stat_report_sales-funnel',
                path: '/crms/stat/report/sales-funnel',
                component: 'view.crms_stat_report_sales-funnel',
                meta: { title: '销售漏斗报表' }
              },
              {
                name: 'crms_stat_report_sales-forecast',
                path: '/crms/stat/report/sales-forecast',
                component: 'view.crms_stat_report_sales-forecast',
                meta: { title: '销售预测报表' }
              },
              {
                name: 'crms_stat_report_biz-comprehensive',
                path: '/crms/stat/report/biz-comprehensive',
                component: 'view.crms_stat_report_biz-comprehensive',
                meta: { title: '业务综合统计' }
              },
              {
                name: 'crms_stat_report_biz-growth',
                path: '/crms/stat/report/biz-growth',
                component: 'view.crms_stat_report_biz-growth',
                meta: { title: '业务增长统计' }
              },
              {
                name: 'crms_stat_report_customer-attribute',
                path: '/crms/stat/report/customer-attribute',
                component: 'view.crms_stat_report_customer-attribute',
                meta: { title: '客户属性分析' }
              },
              {
                name: 'crms_stat_report_customer-deal-rate',
                path: '/crms/stat/report/customer-deal-rate',
                component: 'view.crms_stat_report_customer-deal-rate',
                meta: { title: '客户成交率分析' }
              },
              {
                name: 'crms_stat_report_domain-report',
                path: '/crms/stat/report/domain-report',
                component: 'view.crms_stat_report_domain-report',
                meta: { title: '报告统计' }
              },
              {
                name: 'crms_stat_report_money-finance',
                path: '/crms/stat/report/money-finance',
                component: 'view.crms_stat_report_money-finance',
                meta: { title: '财务数据分析' }
              },
              {
                name: 'crms_stat_report_sales-forecast-analysis',
                path: '/crms/stat/report/sales-forecast-analysis',
                component: 'view.crms_stat_report_sales-forecast-analysis',
                meta: { title: '销售预测分析' }
              },
              {
                name: 'crms_stat_report_sales-funnel-analysis',
                path: '/crms/stat/report/sales-funnel-analysis',
                component: 'view.crms_stat_report_sales-funnel-analysis',
                meta: { title: '销售漏斗分析' }
              },
              {
                name: 'crms_stat_report_work-report-detail',
                path: '/crms/stat/report/work-report-detail',
                component: 'view.crms_stat_report_work-report-detail',
                meta: { title: '报告详情' }
              }
            ]
          }
        ]
      },
      {
        name: 'crms_contract',
        path: '/crms/contract',
        component: 'view.crms_contract',
        meta: { title: '合同管理', icon: 'lucide:file-signature', order: 15 }
      },
      {
        name: 'crms_project',
        path: '/crms/project',
        component: 'view.crms_project',
        meta: { title: '客户项目', icon: 'lucide:folder-kanban', order: 16 }
      },
      {
        name: 'crms_service',
        path: '/crms/service',
        component: 'view.crms_service',
        meta: { title: '客户服务', icon: 'lucide:headphones', order: 17 }
      },
      {
        name: 'crms_purchase',
        path: '/crms/purchase',
        component: 'view.crms_purchase',
        meta: { title: '客户采购', icon: 'lucide:truck', order: 18 }
      },
      {
        name: 'crms_advanced',
        path: '/crms/advanced',
        component: 'view.crms_advanced',
        meta: { title: '高级能力', icon: 'lucide:sparkles', order: 19 }
      }
    ]
  }
];

/**
 * 20261123-chenweihua：/crms 里「本来就是深链、不该出现在导航」的页面路径。
 *
 * 必须在下面统一打 hideInMenu 之前采集：外壳侧栏（views/crms/shell/nav.ts）要用它区分
 *   「详情页/报价页这类只在页面内跳转的深链」和「为了不在 OA 主菜单重复而统一隐藏的普通页」。
 * 采集后再统一隐藏，两者就分不出来了（都变成 hideInMenu: true）。
 */
export const crmsDeepLinkPaths: string[] = [];

function collectCrmsDeepLinkPaths(routes: AnyElegantRoute[]): void {
  routes.forEach(route => {
    if (route.meta?.hideInMenu && route.path) {
      crmsDeepLinkPaths.push(route.path.toString().replace(/\/$/, ''));
    }
    if (route.children?.length) collectCrmsDeepLinkPaths(route.children);
  });
}

collectCrmsDeepLinkPaths(crmRoutes[0].children ?? []);

/**
 * 20261123-chenweihua：/crms 独立子系统——子页从 OA 主菜单里收掉。
 *
 * 为什么：父路由挂上 view.crmsShell 之后，导航已经在子系统自己的侧栏里（由 crmRoutes 派生，
 * 与路由同一份定义），OA 主菜单若继续平铺这 140 个子页，同一个系统会出现两套菜单，
 * 且点主菜单里的子页会绕过外壳直接落进 BaseLayout。
 *
 * 做法：只把子孙的 meta.hideInMenu 置真，父路由（CRM 客户关系管理）保留在菜单里当唯一入口；
 * 不删路由、不改 path/component —— 老链接、板块内的深链（详情页等）照常可直达。
 */
function hideCrmsChildrenFromOaMenu(routes: AnyElegantRoute[]): void {
  routes.forEach(route => {
    // RouteMeta.title 必填，展开时显式兜底，运行时与原值一致
    route.meta = { ...route.meta, title: route.meta?.title ?? '', hideInMenu: true };
    if (route.children?.length) hideCrmsChildrenFromOaMenu(route.children);
  });
}

hideCrmsChildrenFromOaMenu(crmRoutes[0].children ?? []);

/** create routes when the auth route mode is static */
export function createStaticRoutes() {
  if (cachedStaticRoutes) {
    return cachedStaticRoutes;
  }

  const constantRoutes: AnyElegantRoute[] = [];

  const authRoutes: AnyElegantRoute[] = [];

  // 20260422-Fix: 排除自动生成的双层 crm 路由（/crm/crm/... 由 elegant-router 从 _business/crm/crm/ 目录生成）
  // 自定义的扁平化 CRM 路由在 customRoutes 中定义（/crm/dashboard, /crm/list 等）
  const filteredGeneratedRoutes = generatedRoutes.filter(route => {
    const name = route.name?.toString() || '';
    // 排除自动生成的 wecom 顶层路由（由 customRoutes 中的 wecom 自定义路由替代，使用 layout.blank 全屏承载）
    if (name === 'wecom') return false;
    // 排除自动生成的 wecom_hall 子路由（由 customRoutes 中的 wecom-hall 替代，支持 /wecom/hall/:id）
    if (name === 'wecom_hall') return false;
    // 排除自动生成的 icon-generator 路由（customRoutes 中已手动注册并启用 constant: true 免登录访问）
    if (name === 'icon-generator') return false;
    // 排除自动生成的 customer-portal 路由（customRoutes 中已手动注册为双模式 base + constant: true）
    if (name === 'customer-portal') return false;
    // 排除自动生成的 service-hall 路由（customRoutes 中已手动注册为双模式 base + constant: true）
    if (name === 'service-hall') return false;
    // 排除自动生成的 service-center 路由（customRoutes 中已手动注册为双模式 base + constant: true，避免同名重复注册）
    if (name === 'service-center') return false;
    // 排除自动生成的 service-items 路由（customRoutes 中已手动注册为双模式 base + constant: true，避免同名重复注册）
    if (name === 'service-items') return false;
    // 排除自动生成的 affair-progress 路由（customRoutes 中已手动注册为双模式 base + constant: true）
    if (name === 'affair-progress') return false;
    // 排除自动生成的 rili-calendar 路由（customRoutes 中已手动注册为 BlankLayout + constant: true，
    //   避免同名两条路由争抢同一路径：自动生成版不带 constant 会落进 authRoutes 并覆盖手写版）
    if (name === 'rili-calendar') return false;
    // 排除自动生成的 workai 路由（/workai 已整合到 /ai/dashboard，仅保留 customRoutes 中的重定向）
    if (name === 'workai') return false;
    /**
     * 20261008-chenweihua
     * 排除自动生成的登录页设置/编辑器路由。
     *
     * 生成器把编辑器路径生成为 `/svc-login-editor`（丢了 :templateId 参数段），
     * 且两条路由的 name 与自定义路由完全同名（都是 svc-login-editor / svc-login-settings）。
     * 同名路由按注册顺序覆盖，生成的那条在后 → 参数化路径根本没进路由表，
     * 于是 `/svc/login-editor/feishu` 匹配不到任何路由，编辑器里
     * `route.params.templateId` 恒为 undefined，7 套模板的右侧预览全部兜底渲染成
     * 「系统当前版」，表现为「不管点哪个模板的编辑，预览都一模一样」。
     *
     * 另外生成的那条 svc-login-settings 组件还被写成了 svc-login-editor（生成器配错），
     * 一并排除，统一由 customRoutes 里带参数的版本承载。
     */
    if (name === 'svc-login-editor' || name === 'svc-login-settings') return false;
    // 排除自动生成的 collab-task 路由（customRoutes 中已手动注册完整版本，且任务详情带 :id? 动态参数，
    //   避免同名重复注册时静态版覆盖动态版导致详情页拿不到 route.params.id）
    if (name === 'collab-task') return false;
    // 排除自动生成的 studio / okr 路由族（两者同一类问题：customRoutes 已手动注册了
    //   带 constant: true 的完整版，自动生成版不带 constant 会落进 authRoutes 同名覆盖它）。
    //   studio：customRoutes 中已注册为 blank + constant: true 的父级与两个子路由，
    //   同名会导致同一路径注册两条路由，/studio 出现重复匹配。
    //   20260916-chenweihua：由「只判 name === 'studio'」扩为排除整个前缀 ——
    //   新增 views/studio/editor/ 后自动扫描会生成 studio_editor，只判等号会漏掉它。
    //
    //   okr：20261010-chenweihua，自定义版含 13 个子路由，自动生成版只有 10 个
    //   （缺 objective/detail、key-result/detail、checkin/calendar），path 完全相同
    //   ⇒ 登录后这 4 条路径失配落进 not-found，
    //   表现为「应用内点击 OKR 标题进详情 404、刷新一下又正常」
    //   （刷新走 isInitConstantRoute 分支提前 re-resolve，发生在覆盖之前）。
    //
    // 用 Set 收敛而非继续加 if：这个回调的圈复杂度已顶到 ESLint 上限 20，
    //   后续每加一条排除规则都会撞线。新增排除项往 CUSTOM_ROUTE_OVERRIDE_PREFIXES 里加。
    if (CUSTOM_ROUTE_OVERRIDE_PREFIXES.some(prefix => name === prefix || name.startsWith(`${prefix}_`))) {
      return false;
    }
    // 排除 design 路由（老设计器 yft-design 已下线，src/views/design 仅保留选择器组件）
    return !name.startsWith('design');
  });

  // 20260422-Fix: 排除自动生成的双层 crm 路由（来自 _business/crm/crm/ 目录）
  function filterDoubleCrmRoutes(routes: AnyElegantRoute[]): AnyElegantRoute[] {
    return routes
      .filter(route => {
        const name = route.name?.toString() || '';
        // 排除 crm 相关的所有自动生成路由（customRoutes 中已定义扁平化版本）
        if (name.startsWith('crm') || name === 'crm') return false;
        return true;
      })
      .map(route => {
        if (route.children?.length) {
          return { ...route, children: filterDoubleCrmRoutes(route.children) };
        }
        return route;
      });
  }

  /**
   * 已被 customRoutes 手写版完整覆盖的自动生成记录，逐层剔除，只留手写版。
   *
   * info_portal 与手写版 layout.base$view.info_portal 同名：生成版不带 constant，
   * 会落进 authRoutes 并在登录后的全量注册中按 name 覆盖手写版。vue-router 覆盖时
   * 只摘掉子记录，手写版的父记录（path=/info/portal、component=layout.base）会残留成
   * 没有子视图的空壳；应用内按 path 跳转命中它，RouterView 深度 1 拿不到 Component，
   * GlobalContent 的骨架屏就一直不消失。地址栏刷新时首帧导航先于 auth 路由注册，
   * matched 已定格在完整的手写版上，所以看起来正常。
   */
  const GENERATED_ROUTE_OVERRIDE_NAMES = new Set(['portal_portal_carousel', 'info_portal']);

  function filterGeneratedOverrideRoutes(routes: AnyElegantRoute[]): AnyElegantRoute[] {
    return routes
      .filter(route => !GENERATED_ROUTE_OVERRIDE_NAMES.has(route.name?.toString() || ''))
      .map(route =>
        route.children?.length
          ? {
              ...route,
              children: filterGeneratedOverrideRoutes(route.children)
            }
          : route
      );
  }

  // 生成版 login 路由的 module 段是窄的（只认 5 个登录模块名），
  // 这里换成 LOGIN_MODULE_PATTERN 定义的宽正则，其余字段仍由生成器维护（见该常量注释）。
  const generatedWithFullLoginModules = filteredGeneratedRoutes.map(route =>
    route.name === 'login' ? { ...route, path: `/login/:module(${LOGIN_MODULE_PATTERN})?` } : route
  );

  const routesWithoutCrm = filterGeneratedOverrideRoutes(
    filterDoubleCrmRoutes(generatedWithFullLoginModules as unknown as AnyElegantRoute[])
  );

  /**
   * 20261117-chenweihua：静态模式补挂「慢接口监控」页（/monitor/slow-log）。
   *
   * 【为什么需要这一步】
   *   该页是手工新增（views/monitor/slow-log/index.vue），elegant-router 只按目录结构生成路由，
   *   且 dynamicConstantRoutes 里那条完整的 /monitor 分组只在 dynamic 模式被消费
   *   （createDynamicRoutes 才读它）。本地 .env 是 VITE_AUTH_ROUTE_MODE=static，
   *   组装来源只有 customRoutes + crmRoutes + generatedRoutes ⇒ 不补挂就整条路由不存在，
   *   地址栏直接落进 not-found，表现为「/monitor/slow-log 404」。
   *
   *   挂到生成器已有的 monitor 分组下，菜单层级与生产一致（系统监控 → 慢接口监控），
   *   也不新增顶层菜单项。生成器若哪天不再产出 monitor 分组，这里兜底自建一个，
   *   保证页面始终可达（宁可层级退化，也不要路由消失）。
   */
  function withSlowLogMonitorRoute(routes: AnyElegantRoute[]): AnyElegantRoute[] {
    /** 子路由用相对路径：父级 /monitor 会自动拼成 /monitor/slow-log */
    const slowLogRoute: AnyElegantRoute = {
      name: 'monitor_slow-log',
      path: 'slow-log',
      component: 'view.monitor_slow-log_index',
      meta: {
        title: '慢接口监控',
        i18nKey: 'route.monitor_slow_log',
        icon: 'material-symbols:timer'
      }
    } as AnyElegantRoute;

    /**
     * 20261118-chenweihua：慢页面看板（/monitor/slow-page）。
     * 与慢接口页同一分组：慢接口回答「哪个接口慢」，慢页面回答「用户等的那几秒花在哪一段」。
     */
    const slowPageRoute: AnyElegantRoute = {
      name: 'monitor_slow-page',
      path: 'slow-page',
      component: 'view.monitor_slow-page_index',
      meta: {
        title: '慢页面监控',
        i18nKey: 'route.monitor_slow_page',
        icon: 'material-symbols:hourglass-top'
      }
    } as AnyElegantRoute;

    let attached = false;

    const merged = routes.map(route => {
      if (route.name?.toString() !== 'monitor') return route;

      attached = true;

      return {
        ...route,
        children: [...(route.children ?? []), slowLogRoute, slowPageRoute]
      } as AnyElegantRoute;
    });

    if (!attached) {
      merged.push({
        name: 'monitor',
        path: '/monitor',
        component: 'layout.base',
        meta: {
          title: '系统监控',
          i18nKey: 'route.monitor',
          icon: 'material-symbols:monitoring'
        },
        children: [slowLogRoute, slowPageRoute]
      } as AnyElegantRoute);
    }

    return merged;
  }

  const routesWithSlowLog = withSlowLogMonitorRoute(routesWithoutCrm);

  // 为所有 CRM 路由添加 constant: true（临时免登录访问，开发/演示期间使用）
  function addConstantToCrmRoutes(routes: AnyElegantRoute[]): AnyElegantRoute[] {
    return routes.map(route => {
      const isCrmRoute = route.name?.toString().startsWith('crm');
      if (isCrmRoute) {
        return {
          ...route,
          meta: {
            ...route.meta,
            title: route.meta?.title ?? '',
            constant: true
          }
        };
      }
      if (route.children?.length) {
        return {
          ...route,
          children: addConstantToCrmRoutes(route.children)
        };
      }
      return route;
    });
  }

  const crmEnabledRoutes = addConstantToCrmRoutes([...routesWithSlowLog]);

  [...customRoutes, ...crmRoutes, ...crmEnabledRoutes].forEach(item => {
    if (item.meta?.constant) {
      constantRoutes.push(item);
    } else {
      authRoutes.push(item);
    }
  });

  // 首次构建后缓存结果，后续调用直接复用（见 createStaticRoutes 顶部注释）
  cachedStaticRoutes = { constantRoutes, authRoutes };

  return cachedStaticRoutes;
}

const dynamicConstantRoutes: AnyElegantRoute[] = [
  // 20260828-移除冗余的 home 路由：原来 /home 和 /wecom/workbench 指向同一组件，
  // 导致标签页系统创建了两个 ID 不同（/home vs /wecom/workbench）但标签相同的"工作台"标签。
  // 现在统一使用 /wecom/workbench（已设为 constant），不再需要 /home 别名。
  {
    name: '403',
    path: '/403',
    component: 'layout.blank$view.403',
    meta: {
      title: '403',
      i18nKey: 'route.403',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: '404',
    path: '/404',
    component: 'layout.blank$view.404',
    meta: {
      title: '404',
      i18nKey: 'route.404',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: '500',
    path: '/500',
    component: 'layout.blank$view.500',
    meta: {
      title: '500',
      i18nKey: 'route.500',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'login',
    // 20261013-chenweihua：module 段除登录模块名外，额外接受两类 id ——
    //   fallback / system / default / feishu / modern / darktech / minimal / gradient
    // 语义是「强制用这个内置模板渲染登录页」，无视 activeTemplate（含 custom）。
    // 用途：登录页配置失效时，地址栏敲 /login/fallback 就能拿到一个可用的登录表单，
    // 避免「自定义页面坏了 → 守卫反复把人送过去 → 全员进不去系统且无自救入口」。
    // 解析逻辑见 utils/auth/customLoginEntryCore.ts 的 resolveForcedLoginTemplate。
    path: `/login/:module(${LOGIN_MODULE_PATTERN})?`,
    component: 'layout.blank$view.login',
    props: true,
    meta: {
      title: 'login',
      i18nKey: 'route.login',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'iframe-page',
    path: '/iframe-page/:url',
    component: 'layout.base$view.iframe-page',
    props: true,
    meta: {
      title: 'iframe-page',
      i18nKey: 'route.iframe-page',
      constant: true,
      hideInMenu: true,
      keepAlive: true,
      icon: 'material-symbols:iframe-outline'
    }
  },
  {
    name: 'social-callback',
    path: '/social-callback',
    component: 'layout.blank$view.social-callback',
    meta: {
      title: 'social-callback',
      i18nKey: 'route.social-callback',
      constant: true,
      hideInMenu: true,
      icon: 'simple-icons:authy'
    }
  },
  {
    name: 'user-center',
    path: '/user-center',
    component: 'layout.base$view.user-center',
    meta: {
      title: 'user-center',
      i18nKey: 'route.user-center',
      icon: 'material-symbols:account-circle-full',
      hideInMenu: true
    }
  },
  // 流程管理模块
  {
    name: 'workflow',
    path: '/workflow',
    component: 'layout.base',
    redirect: '/workflow/workflow/task',
    meta: {
      title: 'workflow',
      i18nKey: 'route.workflow',
      icon: 'material-symbols:account-tree-outline-rounded',
      order: 5,
      constant: true
    },
    children: [
      {
        name: 'workflow_task',
        path: 'task',
        component: 'view.workflow_workflow_task',
        meta: {
          title: 'workflow_task',
          i18nKey: 'route.workflow_task',
          icon: 'material-symbols:task-outline',
          keepAlive: true
        }
      },
      {
        name: 'workflow_start',
        path: 'start',
        component: 'view.workflow_workflow_start',
        meta: {
          title: 'workflow_start',
          i18nKey: 'route.workflow_start',
          icon: 'material-symbols:add-circle-outline',
          keepAlive: true
        }
      },
      {
        name: 'workflow_definition',
        path: 'definition',
        component: 'view.workflow_workflow_definition',
        meta: {
          title: 'workflow_definition',
          i18nKey: 'route.workflow_definition',
          icon: 'material-symbols:settings-outline',
          keepAlive: true
        }
      },
      {
        name: 'workflow_category',
        path: 'category',
        component: 'view.workflow_workflow_category',
        meta: {
          title: 'workflow_category',
          i18nKey: 'route.workflow_category',
          icon: 'material-symbols:folder-outline',
          keepAlive: true
        }
      },
      {
        name: 'workflow_monitor',
        path: 'monitor',
        component: 'view.workflow_workflow_monitor',
        meta: {
          title: 'workflow_monitor',
          i18nKey: 'route.workflow_monitor',
          icon: 'material-symbols:monitoring',
          keepAlive: true
        }
      },
      // 20261117-chenweihua：业务报表不用在这里手工登记。
      // 页面目录 views/_business/workflow/workflow/report/ 会被 elegant-router 扫描，
      // 自动生成 workflow_workflow_report（/workflow/workflow/report）并进入工作流菜单；
      // 这里再写一条 /workflow/report 会与既有 /workflow/workflow/* 前缀不一致，
      // 形成两个入口。独立外壳的入口见上方 workflow-starts_report。
      {
        name: 'workflow_ledger',
        path: 'ledger/:ledgerUrl',
        component: 'view.workflow_workflow_ledger_data-view',
        props: true,
        meta: {
          title: 'workflow_ledger',
          i18nKey: 'route.workflow_ledger',
          icon: 'material-symbols:table-outline',
          hideInMenu: true,
          keepAlive: true
        }
      },
      {
        name: 'workflow_property_settings',
        path: 'property-settings',
        component: 'view.workflow_workflow_property-settings',
        meta: {
          title: 'workflow_property_settings',
          i18nKey: 'route.workflow_property_settings',
          icon: 'material-symbols:settings',
          hideInMenu: true,
          keepAlive: true
        }
      },
      {
        name: 'workflow_guide_config',
        path: 'guide-config',
        component: 'view.workflow_workflow_guide-config',
        meta: {
          title: 'workflow_guide_config',
          i18nKey: 'route.workflow_guide_config',
          icon: 'material-symbols:guide',
          hideInMenu: true,
          keepAlive: true
        }
      },
      {
        name: 'workflow_bpmn_editor',
        path: 'bpmn-editor',
        component: 'view.workflow_workflow_bpmn-editor',
        meta: {
          title: 'workflow_bpmn_editor',
          i18nKey: 'route.workflow_bpmn_editor',
          icon: 'material-symbols:account-tree',
          hideInMenu: true,
          keepAlive: true,
          constant: true
        }
      },
      {
        // 极简流程图编辑器：只画开始/用户任务/结束/连线，与老编辑器并行保留
        name: 'workflow_simple_flow_editor',
        path: 'simple-flow-editor',
        component: 'view.workflow_workflow_simple-flow-editor',
        meta: {
          title: 'workflow_simple_flow_editor',
          i18nKey: 'route.workflow_simple_flow_editor',
          icon: 'material-symbols:account-tree',
          hideInMenu: true,
          constant: true,
          // 画布要铺满内容区：框架 Tab 模式免 p-16px，全屏模式由 fullscreen-padding 名单豁免
          noPadding: true
        }
      },
      // 20261109-chenweihua：极简流程图「只读查看」路由已迁到 builtin.ts
      // （WORKFLOW_SIMPLE_FLOW_VIEWER_ROUTE）。原先写在这里只有 dynamic 模式会组装，
      // 且 path 是 /workflow/simple-flow-viewer，与发起页要打开的
      // /workflow/workflow/simple-flow-viewer 不一致 → 新窗口打开必 404。
      // 20260716-【删除】原本这里的 detail 路由 (name='workflow_form_detail', path='form-detail/...')
      // 已迁移到 src/router/routes/builtin.ts 的 builtinRoutes 里注册，原因：
      // 1) 放在这里作为 workflow 父路由的 children 会被 sortRoutesByOrder 排到 form 路由之后，
      //    然后 form 路由（form/:taskId/:stepId?）贪婪匹配 detail 段，路由被抢走 → 404
      // 2) 这里的路由经过 getAuthVueRoutes → transformElegantRoutesToVueRoutes
      //    异步加载，依赖 initAuthRoute（登录后）
      // 3) 移到 builtin.ts 后变成 vue-router 启动时立即生效，不依赖登录态
      //    name 改为 'workflow-form-detail'（连字符无下划线）才能走 singleLevel 分支
      //    才能正确解析 'layout.base$view.workflow_form_detail' 格式 component
      // {
      //   name: 'workflow_form_detail',
      //   path: 'form-detail/:instanceId/:definitionId(.*)',
      //   component: 'view.workflow_form_detail',
      //   ...
      // },
      // 20260801-清理：删除原 /workflow/workflow/form 老入口（直接用 DynamicForm 渲染，无 form-create）
      //              流程表单渲染统一走 /workflow/form-detail/:instanceId/:definitionId（builtin.ts）
      //              或 /workflow/workflow/form/:taskId/:instanceId/:stepId（detail.vue）
      // {
      //   name: 'workflow_form',
      //   path: 'form/:taskId/:instanceId/:stepId?',
      //   component: 'view.workflow_workflow_form',
      //   ...
      // },
      {
        name: 'workflow_external',
        path: 'external/:procId?',
        component: 'view.workflow_workflow_external',
        props: true,
        meta: {
          title: 'workflow_external',
          i18nKey: 'route.workflow_external',
          icon: 'material-symbols:open-in-new-outline',
          hideInMenu: true,
          keepAlive: true
        }
      },
      {
        name: 'workflow_process_instance_start',
        path: 'process/instance/start',
        redirect: '/workflow/workflow/start',
        meta: {
          title: '发起流程',
          hideInMenu: true,
          constant: true
        }
      },
      {
        name: 'workflow_freeflow',
        path: 'freeflow',
        component: 'view.workflow_workflow_freeflow',
        meta: {
          title: '自由流程',
          i18nKey: 'route.workflow_freeflow',
          icon: 'material-symbols:apps-outline',
          keepAlive: true
        }
      },
      {
        name: 'workflow_freeflow_app_page',
        path: 'freeflow/app-page',
        component: 'view.workflow_freeflow_app_page',
        meta: {
          title: '应用中心',
          i18nKey: 'route.workflow_freeflow_app_page',
          icon: 'material-symbols:apps',
          keepAlive: true
        }
      },
      {
        name: 'workflow_freeflow_application_page',
        path: 'freeflow/apply',
        component: 'view.workflow_workflow_process-app',
        meta: {
          title: '发起申请',
          i18nKey: 'route.workflow_freeflow_application_page',
          icon: 'material-symbols:add-circle',
          hideInMenu: true,
          keepAlive: true
        }
      },
      {
        name: 'workflow_freeflow_all_list',
        path: 'freeflow/all-list',
        component: 'view.workflow_freeflow_applicationAllList',
        meta: {
          title: '全部申请',
          i18nKey: 'route.workflow_freeflow_all_list',
          icon: 'material-symbols:list-alt',
          keepAlive: true
        }
      },
      {
        name: 'workflow_freeflow_professional',
        path: 'freeflow/professional/:id?',
        component: 'view.workflow_freeflow_professionalApp',
        props: true,
        meta: {
          title: '专业应用',
          i18nKey: 'route.workflow_freeflow_professional',
          icon: 'material-symbols:professional-capabilities',
          hideInMenu: true,
          keepAlive: true
        }
      },
      {
        name: 'workflow_freeflow_quick',
        path: 'freeflow/quick/:id?',
        component: 'view.workflow_freeflow_quickAppDetail',
        props: true,
        meta: {
          title: '快捷应用',
          i18nKey: 'route.workflow_freeflow_quick',
          icon: 'material-symbols:bolt',
          hideInMenu: true,
          keepAlive: true
        }
      },
      {
        name: 'workflow_freeflow_allocation',
        path: 'freeflow/allocation',
        component: 'view.workflow_freeflow_appAllocation',
        meta: {
          title: '应用分配',
          i18nKey: 'route.workflow_freeflow_allocation',
          icon: 'material-symbols:assignment-ind',
          keepAlive: true
        }
      },
      {
        name: 'workflow_taskmini',
        path: 'taskmini',
        component: 'view.workflow_workflow_taskmini',
        meta: {
          title: '待办任务',
          i18nKey: 'route.workflow_taskmini',
          icon: 'material-symbols:check-circle-outline',
          keepAlive: true
        }
      },
      {
        name: 'workflow_taskmini_configure',
        path: 'taskmini/configure',
        component: 'view.workflow_workflow_taskMini_configure',
        meta: {
          title: '待办任务设置',
          i18nKey: 'route.workflow_taskmini_configure',
          icon: 'material-symbols:settings',
          hideInMenu: true,
          keepAlive: true
        }
      },
      {
        name: 'workflow_approval',
        path: 'approval',
        component: 'view.workflow_workflow_approval',
        meta: {
          title: '流程审批',
          i18nKey: 'route.workflow_approval',
          icon: 'material-symbols:fact-check-outline',
          keepAlive: true
        }
      },
      {
        name: 'workflow_approval_detail',
        path: 'approval/detail',
        component: 'view.workflow_workflow_approval_detail',
        meta: {
          title: '审批详情',
          i18nKey: 'route.workflow_approval_detail',
          icon: 'material-symbols:article',
          hideInMenu: true,
          keepAlive: true
        }
      },
      {
        name: 'workflow_approval_record',
        path: 'approval/record',
        component: 'view.workflow_workflow_approval_record',
        meta: {
          title: '审批记录',
          i18nKey: 'route.workflow_approval_record',
          icon: 'material-symbols:history',
          hideInMenu: true,
          keepAlive: true
        }
      }
    ]
  },

  // Business 业务专题
  {
    name: 'business_special',
    path: '/business/special',
    component: 'view.business_business_special',
    meta: {
      title: '业务专题',
      icon: 'i-ant-design-appstore-outlined',
      order: 6,
      keepAlive: true
    }
  },

  // Personnel Management（人事管理）
  {
    name: 'personnel_archives',
    path: '/personnel/archives',
    component: 'view.personnelmanagement',
    meta: {
      title: '员工档案',
      icon: 'i-ant-design-idcard-outlined',
      order: 5,
      keepAlive: true
    }
  },
  {
    name: 'personnel_wages',
    path: '/personnel/wages',
    component: 'view.personnelmanagement',
    meta: {
      title: '工资管理',
      icon: 'i-ant-design-wallet-outlined',
      order: 5,
      keepAlive: true
    }
  },
  {
    name: 'personnel_contract',
    path: '/personnel/contract',
    component: 'view.personnelmanagement_contract',
    meta: {
      title: '合同管理',
      icon: 'i-ant-design-file-text-outlined',
      order: 5,
      keepAlive: true
    }
  },

  // Business Portfolio 业务配置
  {
    name: 'business_portfolio',
    path: '/business/portfolio',
    component: 'view.business_business_portfolio',
    meta: {
      title: '业务配置',
      icon: 'i-ant-design-deployment-unit-outlined',
      order: 6,
      keepAlive: true
    }
  },

  // Community 社区模块
  {
    name: 'community_index',
    path: '/community/index',
    component: 'view.community_community',
    meta: {
      title: '社区中心',
      icon: 'i-ant-design-team-outlined',
      order: 3,
      keepAlive: true
    }
  },

  // Community Contract 合同管理模块
  {
    name: 'community_contract',
    path: '/community/contract',
    component: 'view.community_community_contract',
    meta: {
      title: '合同管理',
      i18nKey: 'route.community_contract',
      icon: 'i-ant-design-file-text-outlined',
      order: 3,
      keepAlive: true
    }
  },

  // OA合同管理模块（20261105-chenweihua：本块已整体移到 customRoutes 末尾，
  //   原因见那里面的注释。放在 dynamicConstantRoutes 里等于没注册，访问 /oa/contract/* 直接 404。）

  // AddressBook 通讯录模块
  {
    name: 'address_book',
    path: '/address-book',
    component: 'layout.base$view.address-book_index',
    meta: {
      title: '通讯录',
      icon: 'i-tabler:address-book',
      order: 9,
      constant: true
    }
  },

  // 系统监控模块
  {
    name: 'monitor',
    path: '/monitor',
    component: 'layout.base',
    redirect: '/monitor/dashboard',
    meta: {
      title: '系统监控',
      i18nKey: 'route.monitor',
      icon: 'material-symbols:monitoring',
      order: 99,
      constant: true
    },
    children: [
      {
        name: 'monitor_dashboard',
        path: 'dashboard',
        component: 'view.monitor_dashboard_index',
        meta: {
          title: '监控面板',
          i18nKey: 'route.monitor_dashboard',
          icon: 'material-symbols:dashboard'
        }
      },
      {
        name: 'monitor_scheduler',
        path: 'scheduler',
        component: 'view.monitor_scheduler_index',
        meta: {
          title: '定时任务',
          i18nKey: 'route.monitor_scheduler',
          icon: 'material-symbols:schedule'
        }
      },
      {
        name: 'monitor_alert',
        path: 'alert',
        component: 'view.monitor_alert_index',
        meta: {
          title: '告警管理',
          i18nKey: 'route.monitor_alert',
          icon: 'material-symbols:notification-add'
        }
      },
      {
        name: 'monitor_thread',
        path: 'thread',
        component: 'view.monitor_thread_index',
        meta: {
          title: '线程分析',
          i18nKey: 'route.monitor_thread',
          icon: 'material-symbols:analytics'
        }
      },
      {
        name: 'monitor_flowengine',
        path: 'flowengine',
        component: 'view.monitor_flowengine_monitor',
        meta: {
          title: 'FlowEngine监控',
          i18nKey: 'route.monitor_flowengine',
          icon: 'material-symbols:monitor'
        }
      },
      {
        // 20261117-chenweihua：慢接口/慢SQL监控页，路径 /monitor/slow-log
        name: 'monitor_slow-log',
        path: 'slow-log',
        component: 'view.monitor_slow-log_index',
        meta: {
          title: '慢接口监控',
          i18nKey: 'route.monitor_slow_log',
          icon: 'material-symbols:timer'
        }
      }
    ]
  },

  // 图标管理模块
  {
    name: 'icon_management',
    path: '/icon',
    component: 'layout.base$view.icon_index',
    meta: {
      title: '图标管理',
      icon: 'i-ant-design-picture-outlined',
      order: 50,
      constant: true
    }
  },

  // 主题配置模块
  {
    name: 'theme_configuration',
    path: '/theme',
    component: 'layout.base$view.theme_index',
    meta: {
      title: '主题配置',
      icon: 'i-ant-design-skin-outlined',
      order: 51,
      constant: true
    }
  },

  // Tools 工具字典模块
  {
    name: 'tools',
    path: '/tools',
    component: 'layout.base',
    redirect: '/tools/dictionary',
    meta: {
      title: 'tools',
      i18nKey: 'route.tools',
      icon: 'material-symbols:build-outline',
      order: 98,
      constant: true
    },
    children: [
      {
        name: 'tools_dictionary',
        path: 'dictionary',
        component: 'view.tools_dictionary_index',
        meta: {
          title: '字典管理',
          i18nKey: 'route.tools_dictionary',
          icon: 'material-symbols:menu-book-outline',
          keepAlive: true
        }
      }
    ]
  },
  {
    name: 'tools_watermark',
    path: '/watermark',
    component: 'view.tools_watermark_WatermarkExtractor',
    meta: {
      title: '水印提取',
      i18nKey: 'route.tools_watermark',
      icon: 'material-symbols:image-outline'
    }
  }
  // 20260812-服务设置页「应用」9 个图标（基础设置/用户/部门/角色/菜单/字典/岗位/参数/分类）
  //   已在 router/routes/builtin.ts 里以 builtin constant route 形式注册，
  //   这里不重复声明，避免和 builtinRoutes 出现重复 name 导致 vue-router 警告。
];

/**
 * 20261030-chenweihua-需求「所有菜单都从接口获取，不能写死；写死的就不用显示了」。
 *
 * 把一棵路由（连同全部子孙）复制成「注册但不进侧边栏」的版本：只多写一个 meta.hideInMenu。
 *
 * 为什么必须整体浅拷贝、禁止原地改：
 *   customRoutes / dynamicConstantRoutes 是模块级常量数组，createStaticRoutes()（本地 pnpm dev
 *   走的静态模式）和 createDynamicRoutes() 共用同一批对象引用。原地 mutate 会把开发期的
 *   侧边栏一起清空，dev 下点哪都找不到菜单。
 *
 * 为什么是「隐藏」而不是「不注册」：
 *   侧边栏的唯一判据是 shared.ts 里 getGlobalMenusByAuthRoutes 的 `!route.meta?.hideInMenu`；
 *   但这些前端页面本身仍必须进 vue-router —— 根路由的兜底首页 /wecom/workbench、页面之间的
 *   router.push、以及后台菜单里直接填的这些路径，靠的都是它们。只注册不显示才既满足
 *   「菜单完全由接口驱动」，又不会让已在用的页面变成 404。
 *
 * 只递归到「有子路由」的分支：叶子没有 children 字段，避免给每条路由都新建一个空数组。
 */
export function createMenuHiddenRoutes<T extends AnyElegantRoute>(routes: T[]): T[] {
  return routes.map(route => {
    const hidden = { ...route, meta: { ...route.meta, hideInMenu: true } } as T;
    if (route.children?.length) {
      hidden.children = createMenuHiddenRoutes(route.children);
    }
    return hidden;
  });
}

/** create routes when the auth route mode is dynamic */
export function createDynamicRoutes() {
  // 20261128：两侧都可能收到手工登记路由（name/path/component 已放宽），容器类型必须一致
  const constantRoutes: AnyElegantRoute[] = [];

  const authRoutes: AnyElegantRoute[] = [];

  [...customRoutes, ...crmRoutes, ...dynamicConstantRoutes].forEach(item => {
    if (item.meta?.constant) {
      constantRoutes.push(item);
    } else {
      authRoutes.push(item);
    }
  });

  // 20261030-chenweihua-修复「生产登录后 404」：这里原先有一行
  //   authRoutes.filter(route => !customRoutes.some(cr => cr.name === route.name))
  // 声称是为了「避免与已注册的 customRoutes 重名重复 addRoute」，但它把 authRoutes 整体清空了：
  // 上面按 meta.constant 分组后，落进 authRoutes 的项必然全部来自 customRoutes
  //   （或 dynamicConstantRoutes）的非 constant 分支，用 customRoutes 的名字去反过滤
  //   等价于「删掉所有非 constant 的 customRoutes」——collab-task 全家族、database 全家族、
  //   onlineform、以及首页 /wecom/workbench 一条都不剩。
  // 其依据「initConstantRoute 已经把 customRoutes 并进 constantRoutes」只对 meta.constant
  //   的项成立：initConstantRoute 注册的是 createStaticRoutes().constantRoutes，非 constant
  //   的 customRoutes 在 dynamic 模式下此前没有任何一处会注册。
  // 后果链：根路由 / 的默认重定向指向 /wecom/workbench → 该路由在生产不存在 →
  //   匹配 /:pathMatch(.*)*（not-found）→ 登录成功即 404。
  //   dev 走 static 模式（initStaticAuthRoute 直接取 createStaticRoutes().authRoutes），
  //   所以本地连同一后台一切正常，缺陷只在生产复现。
  // 恢复为分组的原语义：dynamic 模式同样注册非 constant 的 customRoutes，与 static 模式
  //   的页面清单保持一致。同名去重仍由 addAuthRoutes 的 authRoutesMap（以 name 为 key）
  //   负责，不会出现重名 addRoute；全项目路由未使用 meta.roles 做静态收敛，
  //   因此多注册这批前端页面不会引入越权可见入口。
  //
  // 20261030-chenweihua-需求「菜单全部由接口驱动」：上面恢复的是「注册」，
  //   但这一批前端页面不能出现在生产侧边栏里，否则接口菜单和写死的菜单混在一起。
  //   判据用 env 而不是入参：本函数在两种模式下都会被 addAuthRoutes 调用
  //   （store/modules/route/index.ts 的合并尾部没有分模式），若不加这道判断，
  //   本地 static 开发的侧边栏会被一起隐藏掉。生产 .env.prod 是
  //   VITE_AUTH_ROUTE_MODE=dynamic，本地 .env 是 static，行为各如所愿。
  const isDynamicMenuMode = import.meta.env.VITE_AUTH_ROUTE_MODE === 'dynamic';

  /**
   * 20261030-chenweihua-修复「菜单里配了链接地址，点开却是 404」这一类问题（全量）。
   *
   * 【现象与机理】
   *   菜单管理（OA 老界面风格）把页面地址填在「链接地址 href」里，落库就是
   *   `sys_menu.path = ''` + `sys_menu.href = '/workflow/workflow/definition'`。
   *   侧边栏点击链路是认 href 的：defaultMenu.ts 的 getNodeRoutePath() 依次取
   *   urlCorresponding → path → href，拿到 `/workflow/workflow/definition` 后
   *   use-default-menu.ts 的 handleMenuSelect() 直接 `router.push(该路径)`。
   *   但 dynamic 模式的路由表只来自 GET /system/menu/getRouters，而后端
   *   buildMenus() 全程不读 href（SysMenu 实体里压根没有 href 字段，RouterVo 也没有），
   *   path='' 的菜单只能生成一条空壳路由，真实路径从未进路由表
   *   → router.push 命中 `/:pathMatch(.*)*`（not-found）→ 404 页。
   *   filemanager、workflow/definition 等 148 条 href 菜单全部是同一个根因，
   *   不是个别数据问题；改数据只能一条一条修，且以后新配的菜单照样坏。
   *
   * 【修法】把 elegant-router 生成的全量前端路由在 dynamic 模式下也登记进路由表，
   *   统一打上 meta.hideInMenu（复用上方「只为可直达、不为显示」的既有机制）。
   *   注册源与 static 模式（本地开发）完全一致——initStaticAuthRoute 走的就是
   *   createStaticRoutes().authRoutes → addAuthRoutes → handleConstantAndAuthRoutes
   *   → safeTransformRoutes 这条链，因此生产与本地的路由形状、嵌套层级、layout.base
   *   承载方式逐条相同，不存在「本地能用生产裸渲染」的第二类差异；本次只是让生产
   *   也拥有同一份「页面清单」，侧栏仍由接口菜单驱动。
   *
   * 【为什么不会污染侧栏 / 覆盖接口菜单】
   *   1. createMenuHiddenRoutes 递归打 hideInMenu，getGlobalMenusByAuthRoutes 的唯一
   *      判据就是 `!route.meta?.hideInMenu`，这批路由不会出现在任何布局的侧栏里；
   *   2. 同名冲突由 store 的 authRoutesMap 以 name 为 key 处理，addAuthRoutes 合并尾部
   *      明确 `if (parent) return;`（以后端为准），后端菜单优先；
   *   3. 路径冲突时后端菜单也先注册（addAuthRoutes 先处理接口数据，本批在其后），
   *      vue-router 同路径按注册顺序取先命中的那条，行为不变。
   *
   * 【越权说明】dynamic 模式历来不对这批前端页面做路由级收敛（meta.roles 全项目未使用），
   *   static 模式更是全量注册；页面可达 ≠ 数据可见，真正的权限边界在后端接口。
   *   本改动不新增任何侧栏入口，只是让「菜单里已配置的地址」不再 404。
   *
   * 【性能】createStaticRoutes() 的结果有模块级缓存 cachedStaticRoutes，此处只多一次
   *   已缓存数组的遍历 + 一次浅拷贝（与原有 createMenuHiddenRoutes 同量级），
   *   且仅在 dynamic 模式登录初始化时执行一次。
   */
  if (isDynamicMenuMode) {
    const existedNames = new Set(authRoutes.map(item => item.name));
    const { authRoutes: staticAuthRoutes } = createStaticRoutes();

    staticAuthRoutes.forEach(route => {
      const name = String(route.name ?? '');
      // 无 name 的路由无法参与去重，跳过以免 addRoute 出无名路由
      // crm 族与 initStaticAuthRoute 的过滤口径保持一致（它们已被置为 constant，这里是双保险）
      if (!name || name.startsWith('crm') || existedNames.has(name)) return;
      existedNames.add(name);
      authRoutes.push(route as ElegantConstRoute);
    });
  }

  return {
    constantRoutes,
    authRoutes: isDynamicMenuMode ? createMenuHiddenRoutes(authRoutes) : authRoutes
  };
}

export function getAuthVueRoutes(routes: ElegantConstRoute[]) {
  const allViews = { ...views, ...extendedViews };
  return transformElegantRoutesToVueRoutes(routes, layouts, allViews);
}
