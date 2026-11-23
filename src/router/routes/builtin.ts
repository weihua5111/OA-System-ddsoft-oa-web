import type { RouteLocationNormalized } from 'vue-router';
import type { CustomRoute } from '@elegant-router/types';
import { isStandalonePath } from '@/constants/standalone-routes';
import { extendedViews } from '@/store/modules/route/extended-views';
import { views as elegantViews, layouts } from '../elegant/imports';
import { getRoutePath, transformElegantRoutesToVueRoutes } from '../elegant/transform';

/**
 * 20261022-mavis：手工维护的 builtin route 类型，语义同 routes/index.ts 的同名类型。
 *
 *   CustomRoute 的 name/path 取自生成器的 CustomRouteKey 联合，而那份联合目前只含
 *   build/plugins/router.ts 的 customRoutes.names 注册的 3 个名字；本文件的 builtin 路由
 *   （avue-config、design-editor、system-*、svc-* 等）几乎全部是手工登记、生成器扫不到的，
 *   直接标 CustomRoute 会让每条 name/path 报 TS2322。
 *
 *   只放宽 name/path，其余字段仍按 CustomRoute 各成员结构校验。
 */
type ManualRoute = CustomRoute extends infer R
  ? R extends object
    ? Omit<R, 'name' | 'path'> & { name: string; path: string }
    : never
  : never;

// 20260828-原来 VITE_ROUTE_HOME 未设置时默认 '/home'，但 /home 已被移除（与 /wecom/workbench 同组件的冗余路由）。
// 现在统一默认到 /wecom/workbench，配合 createRootRedirect 自动附加 _nav=1，避免重复"工作台"标签页。
//
// 🔴 20261010-chenweihua-改为惰性求值（原为模块顶层 const 直接调 getRoutePath）：
//   这里的顶层同步调用会参与构成全仓 router 的 ESM 循环依赖，环内transform.ts
//   的绑定可能尚未初始化，冷启动首次跑时抛 `getRoutePath is not a function`
//   （2026-10-10 QA 在 src/views/okr/__tests__/routes.spec.ts 上复现）。
//
//   ⚠️ 注意：这**不是**该报错的唯一成因，也不构成完整修复。真正的环是：
//     store/modules/app/index.ts:5 → @/router → router/index.ts:25
//     （顶层 `routes: createBuiltinVueRoutes()`）→ builtin.ts → elegant/imports.ts
//     → base-layout → store/app → 回到起点。
//   router/index.ts 在模块顶层就创建 router 实例，天然是顶层副作用，
//   无法靠「把调用挪进函数」消除。因此本次只消除了本文件的两处顶层求值
//   （缩小环的边、避免 import.meta.env 在测试环境下过早求值），
//   完整修复需重构 router 创建时机（改为 setupRouter 内懒创建 + getVueRouter() 已有出口），
//   属跨模块架构改动，不在本任务范围。
function getRootRedirectHomePath(): string {
  return getRoutePath(import.meta.env.VITE_ROUTE_HOME) || '/wecom/workbench';
}

/** 根路由重定向到首页时保留 query（SSO 回调见 `/?token=...`） */
export function createRootRedirect(homePath: string) {
  return (to: RouteLocationNormalized) => {
    const query = { ...to.query };
    // 20260816-根路径 / 是"系统内进入首页"，重定向到工作台时应带导航（_nav=1），
    // 与直接在浏览器输入 /wecom/workbench 的全屏效果区分开。
    // 20261012-泛化：不再硬编码 '/wecom/workbench'。默认菜单的第一个菜单项
    // 若在菜单管理里被改成其它双模式路由（如 /service-hall），同样需要 _nav=1，
    // 否则「任何时候访问主页都带框架」这一要求会随菜单调整而失效。
    // 20261112-名单从 dual-mode-routes 换成 standalone-routes（由路由 meta.standalone 派生）：
    // 根路径重定向发生在路由解析之前，此刻拿不到 route.meta，只能按 path 判定，
    // 所以全仓只保留这一处 + tab store 的冷启动首页兜底，其余一律直读 meta。
    if (isStandalonePath(homePath) && !query._nav) {
      query._nav = '1'; // eslint-disable-line no-underscore-dangle -- URL 查询参数名，不可改名
    }
    return {
      path: homePath,
      query
    };
  };
}

/**
 * 根路由重定向函数。
 *
 * 🔴 20261010-chenweihua-homePath 改成**运行时**读取（闭包内调getRootRedirectHomePath()），
 *   而不是模块顶层先求值再传进来。ROOT_ROUTE 是模块顶层 const，
 *   若写成 createRootRedirect(getRootRedirectHomePath())，getRoutePath() 仍在顶层被同步调用。
 *   放进闭包后求值推迟到 vue-router 首次执行重定向时，那一刻模块均已初始化完毕。
 *   **对外行为与改前完全一致**：createRootRedirect 本身只闭包捕获 homePath，
 *   每次重定向都重新求值 vs 模块加载时求值一次，在 VITE_ROUTE_HOME 不变时结果相同。
 */
function rootRedirect(to: RouteLocationNormalized) {
  return createRootRedirect(getRootRedirectHomePath())(to);
}

export const ROOT_ROUTE: ManualRoute = {
  name: 'root',
  path: '/',
  // SSO 返回跳到 http://host:9527/?token=... ；字符串 redirect 会丢弃 query，导致子应用收不到 token
  // 20261112-删除了这里的 `@ts-expect-error`：这一行当前已不再报类型错误，
  // 保留指令会被 vue-tsc 判为 TS2578「Unused '@ts-expect-error' directive」。
  // 若将来 CustomRoute.redirect 收紧回 string 而重新报错，再按原样加回即可。
  redirect: rootRedirect,
  meta: {
    title: 'root',
    constant: true
  }
};

const NOT_FOUND_ROUTE: ManualRoute = {
  name: 'not-found',
  path: '/:pathMatch(.*)*',
  component: 'layout.blank$view.404',
  meta: {
    title: 'not-found',
    constant: true
  }
};

/** 403 无权限路由 - 必须在 builtinRoutes 中初始化，否则路由守卫在 initConstantRoute 完成前无法访问 */
const NO_PERMISSION_ROUTE: ManualRoute = {
  name: '403',
  path: '/403',
  component: 'layout.blank$view.403',
  meta: {
    title: '403',
    constant: true,
    hideInMenu: true
  }
};

// ============================================================
// 20260716-【修复流程详情页 404】直接在 builtinRoutes 里注册 detail 路由。
//
// 为什么不能放在 routes/index.ts 的 constantRoutes 里？
// 1. routes/index.ts 里的 detail 路由作为 workflow 父路由的 children，
//    经过 safeTransformRoute 的 sortRoutesByOrder 排序后，
//    与 elegant-router 自动生成的 workflow_workflow_form
//    （path: '/workflow/form/:instanceId/:definitionId'）路径前缀冲突，
//    实际匹配时 detail 路由被丢弃或被 form 路由抢走。
// 2. 即便我们把 detail 路由用不冲突的 path '/workflow/form-detail/...' 放在
//    routes/index.ts 里，constantRoutes 是在用户登录后才注册的（initConstantRoute
//    → initAuthRoute），而 builtinRoutes 在 vue-router 实例创建时立即注册，
//    不依赖登录态和动态路由加载。
//
// 放在这里的好处：
// - 与 403/not-found 同级，**vue-router 启动即生效**，
//   即使用户未登录直接访问 URL 也能命中
// - 通过 views = elegantViews + extendedViews 合并 view key，
//   让 'workflow_form_detail' 这个 view key 能解析到 detail.vue
//
// 关键坑：component 字符串必须是 `layout.base$view.workflow_form_detail` 格式。
// transformElegantRoutesToVueRoutes 根据 `isSingleLevelRoute(route)` 决定走哪条分支：
//   isSingleLevelRoute = !name.includes('_') && !children.length
// 用 name='workflow-form-detail'（连字符，无下划线）才能走 singleLevel 分支，
// 这样 component 才会被按 `$` 切分 → 正确解析 layout=base, view=workflow_form_detail。
// 如果 name 含下划线（如 workflow_form_detail），singleLevel 分支不会进，
// 反而走 isLayout(component) 分支，把 'layout.base$view.xxx' 整串当 layout 名，
// 抛 "Layout component 'base$view.workflow_form_detail' not found" 错。
// ============================================================
const WORKFLOW_FORM_DETAIL_ROUTE: ManualRoute = {
  name: 'workflow-form-detail',
  path: '/workflow/form-detail/:instanceId/:definitionId(.*)',
  // 20260719-新窗口打开自动隐藏导航框架：
  //   BaseLayout 会检测 window.opener 是否为 null，自动在 window.open 场景下
  //   隐藏 header/sidebar/tab/footer。因此这里保持 layout.base 不变，
  //   交由 BaseLayout 统一处理，无需单独指定 BlankLayout。
  component: 'layout.base$view.workflow_form_detail',
  props: true,
  meta: {
    title: 'workflow_form_detail',
    i18nKey: 'route.workflow_form_detail',
    constant: true,
    hideInMenu: true,
    // 20260728-修复：detail.vue 不再 keepAlive。
    //   原因：keepAlive 会让组件实例被缓存，刷新/重进时 setup() 不再执行，
    //   导致 manualActiveStepId（手动切换的 step id）保留之前的值，
    //   用户刷新页面后仍看到上次手动点选的 step，而不是默认待办 curStepId。
    //   按用户要求"刷新/重进必须回到默认待办步骤"，必须每次重建组件 → 重新走 setup → ref 重置为空。
    keepAlive: false
  }
};

// ============================================================
// 20261109-chenweihua：流程发起页【流程图】→ 极简流程图「只读查看」页。
//
// 为什么必须放 builtin：
//   发起页 handleViewImage 用 window.open 直达 /workflow/workflow/simple-flow-viewer，
//   而 elegant-router 只按文件扫出一条可编辑的 simple-flow-editor（同一个 view 文件
//   扫不出第二条只读路由），原先手写的同名路由落在 dynamicConstantRoutes，只参与
//   dynamic 模式合并、不参与 static 模式的 createStaticRoutes，两种模式都没进路由表，
//   新窗口直达必然命中 not-found → 404。
//   builtin 在 vue-router 实例创建时即注册，不依赖登录态与动态路由加载。
//
// 只读语义：readonly 必须来自 meta（页面按 route.meta.readonly 判定），
//   不能做成 query 参数，否则地址栏删掉参数就能编辑流程。
// name 用连字符无下划线 → transform 走 singleLevel 分支，才按 `$` 切分 layout 与 view。
// ============================================================
const WORKFLOW_SIMPLE_FLOW_VIEWER_ROUTE: ManualRoute = {
  name: 'workflow-simple-flow-viewer',
  path: '/workflow/workflow/simple-flow-viewer',
  component: 'layout.base$view.workflow_workflow_simple-flow-editor',
  meta: {
    title: 'workflow_simple_flow_editor',
    i18nKey: 'route.workflow_simple_flow_editor',
    constant: true,
    hideInMenu: true,
    // 画布铺满内容区，与可编辑版 simple-flow-editor 的 noPadding 保持一致
    noPadding: true,
    readonly: true
  }
};

// ============================================================
// 20261102-外部匿名发起页（新建流程 URL 的落地页）
//
// 来源：流程定义列表 externalUse 列勾选「外部使用」后，开关下方展示
//   `${origin}/workflow/workflow/external/start?procId=<模型id>`
// 这个地址（与后端 ExternalUseService 生成链接的路径规则完全一致），
// 外部用户点开即匿名发起本流程。
//
// 三件事缺一不可，改任何一件都会让它重新变成 404 或被踢到登录页：
//   1) 必须注册为 builtin 常量路由：vue-router 实例创建即生效，未登录、
//      后端菜单/动态路由都没加载时也能命中（auth 路由那时还没注册）。
//   2) name 必须连字符无下划线：transformElegantRoutesToVueRoutes 用
//      `!name.includes('_')` 判定 singleLevel，只有该分支才会把
//      component 按 `$` 切成 layout + view；带下划线会把整串当 layout 名，
//      抛 "Layout component 'blank$view…' not found" → 整条路由被丢弃。
//   3) view key `workflow_external_anon_start` 必须已在
//      store/modules/route/extended-views.ts 登记，否则 getViewName 抛错同样丢路由。
//
// path 冲突说明：routes/index.ts 里另有一条 auth 子路由
//   `/workflow/workflow/external/:procId?`（外部任务首页），它会以
//   procId='start' 匹配同一段 URL。vue-router 的匹配按「静态段优先于动态段」
//   打分排序，与本条的注册先后无关，因此本条**必定**胜出，无需改那条路由。
//
// layout.blank：外部页不带系统侧边栏/顶栏/页签，整页只有发起表单本身。
// 免登录放行不靠 meta.constant（20261002 起守卫已不再认它），而是在
// router/guard/route.ts 的 isPublicFreeAccessPath 里按这一条精确 path 放行。
// ============================================================
const WORKFLOW_EXTERNAL_ANON_START_ROUTE: ManualRoute = {
  name: 'workflow-external-anon-start',
  path: '/workflow/workflow/external/start',
  component: 'layout.blank$view.workflow_external_anon_start',
  meta: {
    title: '新建流程',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};

// ============================================================
// 20261111-chenweihua：文件「外部免登录分享」落地页
//
// 来源：文件管理分享弹窗选「外部用户」→ 确认分享后弹出的链接
//   `${origin}/filemanager/share/<shareCode>`
// 外部访客在新标签未登录打开即可看列表、按分享权限下载。
//
// 与 WORKFLOW_EXTERNAL_ANON_START_ROUTE 同一套路，三件事缺一不可：
//   1) builtin 常量路由：未登录时动态路由还没注册，只有常量路由能命中。
//   2) name 用连字符无下划线 → 走 singleLevel 分支才按 `$` 切 layout/view。
//   3) view key `filemanager_share_anon` 已在 extended-views.ts 登记
//      （flat .vue 文件扫不出路由名，不登记整条路由会被静默丢弃 → 404）。
//
// 免登录放行不靠 meta.constant，而在 router/guard/route.ts 的
// isPublicFreeAccessPath 按 `/filemanager/share/` 前缀放行
// —— 因为本条带路径参数，只能按前缀，前缀后面只可能是分享码。
// 真正的准入在后端 FeFileManagerController 的三个 @SaIgnore 端点
// + FeFileAuthShareService#checkAnonShare（分享码有效 + share_type='2' + 口令）。
// ============================================================
const FILEMANAGER_SHARE_ANON_ROUTE: ManualRoute = {
  name: 'filemanager-share-anon',
  path: '/filemanager/share/:shareCode',
  component: 'layout.blank$view.filemanager_share_anon',
  meta: {
    title: '共享文件',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};

// ============================================================
// 20261116-chenweihua：数据查询系统「对外公开查询页」落地路由
//
// 来源：列表/详情页「查询页面」按钮 → window.open(`${origin}/dq/{accessCode}`)
// 外部访客未登录即可打开，只填查询条件、命中才出数据。
//
// 与 FILEMANAGER_SHARE_ANON_ROUTE 同一套路，三件事缺一不可：
//   1) builtin 常量路由：未登录时动态路由还没注册，只有常量路由能命中；
//   2) name 用连字符无下划线 → 走 singleLevel 分支才按 `$` 切 layout/view；
//   3) view key `dataquery_open` 已在 extended-views.ts 登记。
// 免登录放行不靠 meta.constant，而在 router/guard/route.ts 的
// isPublicFreeAccessPath 按 `/dq/` 前缀放行（本条带路径参数，只能按前缀）。
// 真正的准入在后端 DataQueryOpenController 的两个 @SaIgnore 端点：
// 短码有效 + 已启用 + 未过截止 + 次数未用完 + 匿名/登录要求 + Redis 限流。
// ============================================================
const DATAQUERY_OPEN_ANON_ROUTE: ManualRoute = {
  name: 'dataquery-open-anon',
  path: '/dq/:code',
  component: 'layout.blank$view.dataquery_open',
  meta: {
    title: '数据查询',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};

// ============================================================
// 20260811-企业微信帮助中心 → 视频培训库（独立路由页）
// 点击 wecom-services.vue 右上角「查看更多」打开。
//   router.push  → SPA 内部跳转（保留主框架）
//   window.open  → 新窗口打开时 layout.blank 渲染空白外壳，
//                  与 /wecom 主页体验一致：不带系统导航框架，只有自己的内容。
// 注意：path 改用 /wecom/training 而不是嵌套在 /wecom 下，
//   避免受 /wecom 父路由的 layout.base 继承影响。
// name 用连字符无下划线 → 走 singleLevel 分支 → 正确解析 layout.blank$view.wecom_training
// ============================================================
const WECOM_TRAINING_ROUTE: ManualRoute = {
  name: 'wecom-training',
  path: '/wecom/training',
  component: 'layout.base$view.wecom_training',
  meta: {
    standalone: true,
    title: 'wecom_training',
    i18nKey: 'route.wecom_training',
    icon: 'carbon:play',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};

// ============================================================
// 20260810-【修复 /system/role 空白页】直接把 system/role 注册为 builtin constant route。
//
// 为什么不能依赖后端菜单数据？
// 1. /system/role 是后端菜单（sys_menu 表）的 role 菜单项，依赖
//    initAuthRoute → getUserMenu 接口拿到的 component 字段。
// 2. 后端 component 字段是字符串，前端 transform 时需要把它当作 view key
//    去 views 表里查找；如果后端 component 写的是 system_role / RoleList /
//    system:role 等任意字符串，但 extended-views 没注册对应 key，
//    transformElegantRoutesToVueRoutes 就会抛 "View component not found"，
//    整条路由被丢弃 → 路由表里压根没这条路径 → 用户访问时显示空白页。
// 3. 把它注册为 builtin constant route 后，无论后端菜单数据格式如何，
//    vue-router 启动时立即生效，名字固定为 'system-role'（连字符，无下划线），
//    才能走 singleLevel 分支正确解析 layout.base$view.system_role。
// ============================================================
const SYSTEM_ROLE_ROUTE: ManualRoute = {
  name: 'system-role',
  path: '/system/role',
  component: 'layout.base$view.system_role',
  meta: {
    title: 'system_role',
    i18nKey: 'route.system_role',
    icon: 'carbon:user-role',
    constant: true,
    hideInMenu: true,
    keepAlive: true
  }
};

// 20261015-用户上下级管理：从角色管理页拆分出的独立访问入口。
// 与 system-role 同理注册为 builtin constant route（name 用连字符、无下划线），
// 才能走 singleLevel 分支正确解析 layout.base$view.system_user_level。
const SYSTEM_USER_LEVEL_ROUTE: ManualRoute = {
  name: 'system-user-level',
  path: '/system/user-level',
  component: 'layout.base$view.system_user_level',
  meta: {
    title: 'system_user_level',
    i18nKey: 'route.system_user_level',
    icon: 'carbon:user-role',
    constant: true,
    hideInMenu: true,
    keepAlive: true
  }
};

// 20261015-用户管理：注册为 builtin constant route，侧边栏可见（hideInMenu:false），
// 与 system-role 同理用连字符 name 走 singleLevel 分支解析 layout.base$view.xxx。
// 20261114-chenweihua：原来指向精简版 _business/user（只有搜索/分配角色/删除），
// 现统一指向完整页 _common/system/system_temp_migrate/user（部门树 + 新增/编辑/删除/
// 导入导出/重置密码/状态切换），与 /svc/user、/system/system/temp/migrate/user 同一个视图，
// 保证三个入口看到的是完全一致的用户管理，不再维护两套实现。
const SYSTEM_USER_ROUTE: ManualRoute = {
  name: 'system-user',
  path: '/system/user',
  component: 'layout.base$view.system_system_temp_migrate_user',
  meta: {
    title: 'system_user',
    i18nKey: 'route.system_user',
    icon: 'carbon:user',
    constant: true,
    hideInMenu: false,
    keepAlive: true
  }
};

// ============================================================
// 20260812-企业微信服务页「应用」9 个图标 → 独立新窗口打开（无系统导航，纯内容）
//
// 技术要点：
// 1) 必须注册为 builtin constant：vue-router 实例创建时立即生效，
//    不依赖登录态 / 动态后端菜单（否则用户用 window.open 新窗口直达会 404）。
// 2) name 必须用连字符、无下划线：transformElegantRoutesToVueRoutes 的
//    singleLevel 分支判断 `!name.includes('_')`，只有这种情况下才会把
//    component=`layout.xxx$view.xxx` 的 `$` 左右正确切分成 layout 和 view。
//    若 name 有下划线，singleLevel 分支被跳过，会把 `layout.blank$view.xxx`
//    当作不存在的 layout 名 → 路由不注册 → 404。
// 3) component = 'layout.blank$view.<key>'：BlankLayout 不渲染侧边栏/顶栏，
//    整页就是子组件内容，与用户对照的 /personnel/index 效果一致。
// 4) path 前缀统一为 /svc/*：避免与 /system/role、/menu-admin/home、/app-classify、
//    /system/system/temp/migrate/* 等已存在的 BaseLayout 版路由 path 冲突。
// ============================================================
const SVC_BASIC_ROUTE: ManualRoute = {
  name: 'svc-basic',
  path: '/svc/basic',
  component: 'layout.base$view.basic-settings',
  meta: {
    standalone: true,
    title: '基础设置',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};
// 20260813-基础设置副本：/svc/basic-copy，供「系统监控」功能卡片新窗口打开。
// 页面内容与 /svc/basic 一致（basic-settings-copy 视图），完全独立，
// 后续修改副本页面不会影响原 /svc/basic。
const SVC_BASIC_COPY_ROUTE: ManualRoute = {
  name: 'svc-basic-copy',
  path: '/svc/basic-copy',
  component: 'layout.base$view.basic-settings-copy',
  meta: {
    standalone: true,
    title: '基础设置',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};

// ============================================================
// 20260813-安全备份：/svc/backup
// 由 wecom-services「安全备份」卡片 window.open 新窗口打开。
// layout.blank + view.backup：纯内容页、无系统导航（与 /svc/basic 系列一致）。
// view key `backup` 已在 extended-views 注册（@/views/_common/backup/index.vue）。
// ============================================================
const SVC_BACKUP_ROUTE: ManualRoute = {
  name: 'svc-backup',
  path: '/svc/backup',
  component: 'layout.base$view.backup',
  meta: {
    standalone: true,
    title: '安全备份',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};

// ============================================================
// 20260813-招标采购交易平台：/svc/bidding
// 由服务页或其他入口 window.open 新窗口打开，展示招标采购平台演示页面。
// layout.blank + view.bidding：纯内容页、无系统导航（与 /svc/basic 系列一致）。
// view key `bidding` 已在 extended-views 注册（@/views/_common/bidding/index.vue）。
// ============================================================
const SVC_BIDDING_ROUTE: ManualRoute = {
  name: 'svc-bidding',
  path: '/svc/bidding',
  component: 'layout.base$view.bidding',
  meta: {
    standalone: true,
    title: '招标采购交易平台',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};

// ============================================================
// 20260813-系统监控菜单 → 纯内容监控页面（无系统导航，效果同 /personnel/index）
//
// basic-settings-copy 左侧菜单点击后，router.push 到这些路由直接打开对应监控页面。
// 说明：
// 1) 必须注册为 builtin constant：启动即注册，无需登录/后端菜单，直达不 404。
// 2) name 用连字符、无下划线：transformElegantRoutesToVueRoutes 的 singleLevel
//    分支（`!name.includes('_')`）才会正确切分 `layout.blank$view.xxx`，
//    否则 `$` 右侧的 view 名不会被解析，路由不注册。
// 3) component='layout.blank$view.<key>'：BlankLayout 不渲染侧边栏/顶栏，
//    整页即子组件内容；view key 与 elegant imports 中已有组件一一对应，
//    直接复用，无需新建页面文件。
// 4) 不用 iframe：SPA 原生路由跳转，无 iframe 开销，页面也不带系统导航框架。
// 5) path 统一 /svc/monitor/*，避免与带系统导航的原路由（/monitor/monitor/m/*、
//    /workflow/monitor/*、/system/system/temp/migrate/*）冲突。
// ============================================================
const SVC_MONITOR_PERFORMANCE_ROUTE: ManualRoute = {
  name: 'svc-monitor-performance',
  path: '/svc/monitor/performance',
  component: 'layout.base$view.system_system_temp_migrate_performance',
  meta: {
    standalone: true,
    title: '系统性能监控与优化管理',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};
const SVC_MONITOR_HEAP_ROUTE: ManualRoute = {
  name: 'svc-monitor-heap',
  path: '/svc/monitor/heap',
  component: 'layout.base$view.workflow_monitor_heap',
  meta: {
    standalone: true,
    title: '堆内存监控',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};
const SVC_MONITOR_WEBSOCKET_ROUTE: ManualRoute = {
  name: 'svc-monitor-websocket',
  path: '/svc/monitor/websocket',
  component: 'layout.base$view.monitor_monitor_m_websocket',
  meta: {
    standalone: true,
    title: 'WebSocket 连接监控',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};
const SVC_MONITOR_REDIS_CONSOLE_ROUTE: ManualRoute = {
  name: 'svc-monitor-redis-console',
  path: '/svc/monitor/redis-console',
  component: 'layout.base$view.monitor_monitor_m_redis',
  meta: {
    standalone: true,
    title: 'Redis管理控制台',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};
const SVC_MONITOR_REDIS_CACHE_ROUTE: ManualRoute = {
  name: 'svc-monitor-redis-cache',
  path: '/svc/monitor/redis-cache',
  component: 'layout.base$view.monitor_monitor_m_cache',
  meta: {
    standalone: true,
    title: 'Redis 缓存监控',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};
const SVC_MONITOR_RESOURCE_LEAK_ROUTE: ManualRoute = {
  name: 'svc-monitor-resource-leak',
  path: '/svc/monitor/resource-leak',
  component: 'layout.base$view.workflow_monitor_resource-leak',
  meta: {
    standalone: true,
    title: '资源泄漏检测',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};
const SVC_MONITOR_OPERLOG_ROUTE: ManualRoute = {
  name: 'svc-monitor-operlog',
  path: '/svc/monitor/operlog',
  component: 'layout.base$view.monitor_monitor_m_operlog',
  meta: {
    standalone: true,
    title: '操作日志',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};
const SVC_MONITOR_THREAD_ROUTE: ManualRoute = {
  name: 'svc-monitor-thread',
  path: '/svc/monitor/thread',
  component: 'layout.base$view.monitor_monitor_m_thread',
  meta: {
    standalone: true,
    title: '线程管理',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};
const SVC_USER_ROUTE: ManualRoute = {
  name: 'svc-user',
  path: '/svc/user',
  component: 'layout.base$view.system_system_temp_migrate_user',
  meta: {
    standalone: true,
    title: '用户管理',
    constant: true,
    hideInMenu: true,
    keepAlive: true
  }
};
const SVC_DEPT_ROUTE: ManualRoute = {
  name: 'svc-dept',
  path: '/svc/dept',
  component: 'layout.base$view.system_system_temp_migrate_dept',
  meta: {
    standalone: true,
    title: '部门管理',
    constant: true,
    hideInMenu: true,
    keepAlive: true
  }
};
const SVC_ROLE_ROUTE: ManualRoute = {
  name: 'svc-role',
  path: '/svc/role',
  component: 'layout.base$view.system_role',
  meta: {
    standalone: true,
    title: '角色管理',
    constant: true,
    hideInMenu: true,
    keepAlive: true
  }
};
const SVC_MENU_ROUTE: ManualRoute = {
  name: 'svc-menu',
  path: '/svc/menu',
  component: 'layout.base$view.menu-admin_home',
  meta: {
    standalone: true,
    title: '菜单管理',
    constant: true,
    hideInMenu: true,
    keepAlive: true
  }
};
const SVC_DICT_ROUTE: ManualRoute = {
  name: 'svc-dict',
  path: '/svc/dict',
  component: 'layout.base$view.system_system_temp_migrate_dict',
  meta: {
    standalone: true,
    title: '字典管理',
    constant: true,
    hideInMenu: true,
    keepAlive: true
  }
};
const SVC_POST_ROUTE: ManualRoute = {
  name: 'svc-post',
  path: '/svc/post',
  component: 'layout.base$view.system_system_temp_migrate_post',
  meta: {
    standalone: true,
    title: '岗位管理',
    constant: true,
    hideInMenu: true,
    keepAlive: true
  }
};
const SVC_CONFIG_ROUTE: ManualRoute = {
  name: 'svc-config',
  path: '/svc/config',
  component: 'layout.base$view.system_system_temp_migrate_config',
  meta: {
    standalone: true,
    title: '参数设置',
    constant: true,
    hideInMenu: true,
    keepAlive: true
  }
};
const SVC_CLASSIFY_ROUTE: ManualRoute = {
  name: 'svc-classify',
  path: '/svc/classify',
  component: 'layout.base$view.settings_app-classify',
  meta: {
    standalone: true,
    title: '分类管理',
    constant: true,
    hideInMenu: true,
    keepAlive: true
  }
};

// ============================================================
// 20260816-应用管理 / 业务管理 / 表单管理 空白布局直连
// 由 wecom-services「应用管理/业务管理/表单管理」卡片新窗口打开。
// 复用 elegant 自动生成的 view（app-admin / workflow_workflow_definition / formdesign），
// layout.blank + /svc/* 前缀：纯内容页、无左侧菜单/顶栏/页签/面包屑，
// 且不与原 BaseLayout 版菜单路由（/app-admin、/workflow/workflow/definition、
// /formdesign）的 path 冲突。
// ============================================================
const SVC_APP_ADMIN_ROUTE: ManualRoute = {
  name: 'svc-app-admin',
  path: '/svc/app-admin',
  component: 'layout.base$view.app-admin',
  meta: {
    standalone: true,
    title: '应用管理',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};
const SVC_WORKFLOW_DEFINITION_ROUTE: ManualRoute = {
  name: 'svc-workflow-definition',
  path: '/svc/workflow/definition',
  component: 'layout.base$view.workflow_workflow_definition',
  meta: {
    standalone: true,
    title: '业务管理',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};
const SVC_FORMDESIGN_ROUTE: ManualRoute = {
  name: 'svc-formdesign',
  path: '/svc/formdesign',
  component: 'layout.base$view.formdesign',
  meta: {
    standalone: true,
    title: '表单管理',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};

// ============================================================
// 20260812-登录页面设置功能
// 点击 wecom-services.vue「登录页面设置」卡片 → 新窗口打开 /svc/login-settings
// 点设置页的「编辑」按钮 → 新窗口打开 /svc/login-editor/:templateId
// name 用连字符无下划线 → singleLevel 分支正确解析 layout.blank$view.xxx
// ============================================================
const SVC_LOGIN_SETTINGS_ROUTE: ManualRoute = {
  name: 'svc-login-settings',
  path: '/svc/login-settings',
  component: 'layout.base$view.svc-login-settings',
  meta: {
    standalone: true,
    title: '登录页面设置',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};
const SVC_LOGIN_EDITOR_ROUTE: ManualRoute = {
  name: 'svc-login-editor',
  path: '/svc/login-editor/:templateId',
  component: 'layout.blank$view.svc-login-editor',
  props: true,
  meta: {
    title: '登录页面编辑器',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};

// ============================================================
// 20260825-项目详情V2（全功能模块：26个标签页静态页面）
// 路由：/project/detail-v2
// name 用连字符无下划线 → singleLevel 分支正确解析 layout.base$view.project_detail_v2
// view key 在 extended-views.ts 中注册
// ============================================================
const PROJECT_DETAIL_V2_ROUTE: ManualRoute = {
  name: 'project-detail-v2',
  path: '/project/detail-v2',
  component: 'layout.base$view.project_detail_v2',
  meta: {
    title: '项目详情',
    i18nKey: 'route.project_detail_v2',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};

// 20260829-Avue CRUD 试点页面（constant 免登录，layout.base 带系统框架）
const AVUE_DEMO_ROUTE: ManualRoute = {
  name: 'avue-demo',
  path: '/avue-demo',
  component: 'layout.base$view.avue-demo',
  meta: {
    title: 'Avue CRUD 试点',
    icon: 'lucide:table',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};

// 20260829-Avue CRUD 可视化配置器（constant 免登录，layout.base 带系统框架）
// 注意：component 分隔符必须用 $ 而非 &，transformElegantRoutesToVueRoutes 按 $ 切分 layout 和 view
const AVUE_CONFIG_ROUTE: ManualRoute = {
  name: 'avue-config',
  path: '/avue-config',
  component: 'layout.base$view.avue-config',
  meta: {
    title: 'Avue 配置器',
    icon: 'lucide:settings',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};

// Avue 配置列表页（管理所有配置实例，支持增删改查）
const AVUE_CONFIG_LIST_ROUTE: ManualRoute = {
  name: 'avue-config-list',
  path: '/avue-config-list',
  component: 'layout.base$view.avue-config-list',
  meta: {
    title: 'Avue 配置管理',
    icon: 'lucide:list',
    constant: true,
    hideInMenu: false,
    keepAlive: false
  }
};

// Avue 配置编辑器（带可选 ID 参数，编辑已有配置）—— layout.blank 纯内容页，不带系统导航
const AVUE_CONFIG_EDITOR_ROUTE: ManualRoute = {
  name: 'avue-config-editor',
  path: '/avue-config/editor/:id?',
  component: 'layout.blank$view.avue-config',
  meta: {
    title: 'Avue 配置编辑',
    icon: 'lucide:edit',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};

// Avue 配置预览页（通过 ID 加载已保存配置，渲染 Avue Crud 实例）—— layout.blank 纯内容页，不带系统导航
const AVUE_CONFIG_PREVIEW_ROUTE: ManualRoute = {
  name: 'avue-config-preview',
  path: '/avue-config/preview/:id',
  component: 'layout.blank$view.avue-config-preview',
  meta: {
    title: 'Avue 配置预览',
    icon: 'lucide:eye',
    constant: true,
    hideInMenu: true,
    keepAlive: false,
    // 20261108：预览页铺满内容区，去掉框架 page-host 的 16px 四周留白
    noPadding: true
  }
};

// ============================================================
// 2026-09-14 chenweihua-【修复 /design/editor/:projectId 偶发 404】
// 编辑器路由原先只在 constantRoutes，会随 initAuthRoute→resetVueRoutes 被整表拆掉再装回。
// 拆装窗口内当前 URL 会匹配到 not-found；守卫旧逻辑还误放行 → 偶发 404，刷新才好。
// 注册为 builtin：vue-router 启动即存在，不受 resetVueRoutes 影响（removeRouteFns 不含 builtin）。
// name 用连字符无下划线 → singleLevel 正确解析 layout.blank$view.design-entry_Editor。
// ============================================================
const DESIGN_EDITOR_ROUTE: ManualRoute = {
  name: 'design-editor',
  path: '/design/editor',
  component: 'layout.blank$view.design-entry_Editor',
  meta: {
    title: 'design_editor',
    i18nKey: 'route.design_editor',
    icon: 'lucide:pencil-ruler',
    constant: true,
    hideInMenu: true
  }
};
const DESIGN_EDITOR_PROJECT_ROUTE: ManualRoute = {
  name: 'design-editor-project',
  path: '/design/editor/:projectId',
  component: 'layout.blank$view.design-entry_Editor',
  props: true,
  meta: {
    title: 'design_editor',
    i18nKey: 'route.design_editor',
    icon: 'lucide:pencil-ruler',
    constant: true,
    hideInMenu: true
  }
};

// 2026-09-15 chenweihua：预览同编辑器——window.open 直达时若只在 constant，resetVueRoutes 窗口会 404
const DESIGN_PREVIEW_ROUTE: ManualRoute = {
  name: 'design-preview',
  path: '/design/preview',
  component: 'layout.blank$view.design-entry_Preview',
  meta: {
    title: 'design_preview',
    i18nKey: 'route.design_preview',
    icon: 'lucide:eye',
    constant: true,
    hideInMenu: true
  }
};

/** 2026-09-15 chenweihua：菜单稳定链 /design/preview/{页面id} */
const DESIGN_PREVIEW_ID_ROUTE: ManualRoute = {
  name: 'design-preview-id',
  path: '/design/preview/:id',
  component: 'layout.blank$view.design-entry_Preview',
  meta: {
    title: 'design_preview',
    i18nKey: 'route.design_preview',
    icon: 'lucide:eye',
    constant: true,
    hideInMenu: true
  }
};

// 20261106-chenweihua：全站统一「点文件预览」的独立窗口页。
// 需求是预览不再用站内弹框，改为 window.open 新开浏览器窗口，且窗口内不要标题栏；
// 页面自身渲染预览（见 components/file-viewer/FilePreviewStandalonePage.vue）。
// 注册为 builtin + layout.blank：vue-router 启动即存在，新窗口直达不会撞到 not-found，
// 也不会被 resetVueRoutes 的拆装窗口影响（同 AVUE_CONFIG_PREVIEW_ROUTE 的处理）。
// 路径用通用的 /file-preview，而不是挂在 /filemanager 下 —— 工作台、IM、工作流附件等
// 全站入口都会打开它，挂在某个业务路径下会让人误以为只属于文件管理。
const FILE_PREVIEW_ROUTE: ManualRoute = {
  name: 'file-preview',
  path: '/file-preview',
  component: 'layout.base$view.file_preview',
  meta: {
    standalone: true,
    title: '文件预览',
    icon: 'lucide:eye',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};

// 20261109-chenweihua：流程业务表格独立页（应用配置 → 预览业务表格，window.open 新窗口打开）。
// 注册为 builtin + layout.blank：新窗口直达时路由启动即存在，不会撞上 resetVueRoutes 的拆装窗口；
// layout.blank 去掉系统导航外壳，页面本身就是一张完整的业务表格（同 AVUE_CONFIG_PREVIEW_ROUTE）。
// 数据接口仍需登录态，未登录时接口返回 401，页面不会泄露业务数据。
const WORKFLOW_BUSINESS_TABLE_ROUTE: ManualRoute = {
  name: 'workflow-business-table',
  path: '/workflow/business-table/:modelId',
  component: 'layout.base$view.workflow_business-table',
  meta: {
    standalone: true,
    title: '业务表格',
    icon: 'lucide:table',
    constant: true,
    hideInMenu: true,
    keepAlive: false
  }
};

// ============================================================
// 20261113-chenweihua：文档编辑主区页（/file-editor/:fileId）。
//
// 为什么放 builtin：入口是文件管理/文件库点开一份 Office 文档时 router.push 过来的，
//   必须路由启动即存在；注册在 constantRoutes 里会被 initAuthRoute→resetVueRoutes
//   的「拆了再装」窗口命中 not-found（/design/editor 踩过同样的坑）。
// name 用连字符无下划线 → transform 走 singleLevel 分支，才按 $ 切分 layout 与 view；
//   view key `file_editor` 在文件底部 allViews 里手工登记（组件不在 views/ 下，
//   elegant-router 扫不出来，漏登记就是 404）。
// layout.base（不是 blank）：这一页要的就是「带系统外壳 + 参与多页签」，
//   编辑器只占内容区，与预览页 /file-preview（standalone 全屏）是两种定位。
// keepAlive: true：切页签不销毁 iframe。oa-office 内核没有本地草稿恢复
//   （嵌入态数据真源在服务端），销毁等于把未保存的编辑直接丢掉；
//   组件内另有 onBeforeRouteLeave 脏数据确认兜底，两道一起才安全。
// noPadding：编辑区要贴边铺满，框架的 16px 内边距会把编辑器挤小一圈。
// ============================================================
const FILE_EDITOR_ROUTE: ManualRoute = {
  name: 'file-editor',
  path: '/file-editor/:fileId',
  component: 'layout.base$view.file_editor',
  meta: {
    title: '文档编辑',
    constant: true,
    hideInMenu: true,
    keepAlive: true,
    noPadding: true
  }
};

/** builtin routes, it must be constant and setup in vue-router */
const builtinRoutes: ManualRoute[] = [
  ROOT_ROUTE,
  DESIGN_EDITOR_ROUTE,
  DESIGN_EDITOR_PROJECT_ROUTE,
  DESIGN_PREVIEW_ROUTE,
  DESIGN_PREVIEW_ID_ROUTE,
  FILE_PREVIEW_ROUTE,
  FILE_EDITOR_ROUTE,
  WORKFLOW_FORM_DETAIL_ROUTE,
  WORKFLOW_SIMPLE_FLOW_VIEWER_ROUTE,
  WORKFLOW_EXTERNAL_ANON_START_ROUTE,
  FILEMANAGER_SHARE_ANON_ROUTE,
  // 20261116-chenweihua：数据查询系统对外公开查询页（/dq/{code}，免登录）
  DATAQUERY_OPEN_ANON_ROUTE,
  SYSTEM_ROLE_ROUTE,
  SYSTEM_USER_LEVEL_ROUTE,
  SYSTEM_USER_ROUTE,
  WECOM_TRAINING_ROUTE,
  PROJECT_DETAIL_V2_ROUTE,
  AVUE_DEMO_ROUTE,
  AVUE_CONFIG_ROUTE,
  AVUE_CONFIG_LIST_ROUTE,
  AVUE_CONFIG_EDITOR_ROUTE,
  AVUE_CONFIG_PREVIEW_ROUTE,
  WORKFLOW_BUSINESS_TABLE_ROUTE,
  SVC_BASIC_ROUTE,
  SVC_BASIC_COPY_ROUTE,
  SVC_BACKUP_ROUTE,
  SVC_BIDDING_ROUTE,
  SVC_MONITOR_PERFORMANCE_ROUTE,
  SVC_MONITOR_HEAP_ROUTE,
  SVC_MONITOR_WEBSOCKET_ROUTE,
  SVC_MONITOR_REDIS_CONSOLE_ROUTE,
  SVC_MONITOR_REDIS_CACHE_ROUTE,
  SVC_MONITOR_RESOURCE_LEAK_ROUTE,
  SVC_MONITOR_OPERLOG_ROUTE,
  SVC_MONITOR_THREAD_ROUTE,
  SVC_USER_ROUTE,
  SVC_DEPT_ROUTE,
  SVC_ROLE_ROUTE,
  SVC_MENU_ROUTE,
  SVC_DICT_ROUTE,
  SVC_POST_ROUTE,
  SVC_CONFIG_ROUTE,
  SVC_CLASSIFY_ROUTE,
  SVC_APP_ADMIN_ROUTE,
  SVC_WORKFLOW_DEFINITION_ROUTE,
  SVC_FORMDESIGN_ROUTE,
  SVC_LOGIN_SETTINGS_ROUTE,
  SVC_LOGIN_EDITOR_ROUTE,
  // ============================================================
  // 20260826-旧端入口兼容路由：避免历史菜单链接点击 404
  // - /dangzheng（旧版党员门户首页）→ /info/system
  // - /infoSpecialDetail（旧版图文专题）→ /info/portal
  // - /twoinfoSpecialDetail（旧版列表型专题）→ /info/portal
  // 20261123：专题功能整条下线（/info/special 页面与后端 /fe/info-c/special 已删除），
  // 两个旧专题深链改为落到信息首页，避免历史书签变成 404。
  // 旧版 /article/:infoId 由信息详情页 route.query.id 兼容，路由层不再维护
  // ============================================================
  {
    name: 'legacy-dangzheng',
    path: '/dangzheng',
    redirect: '/info/system',
    meta: { title: 'legacy-dangzheng', constant: true, hideInMenu: true }
  },
  {
    name: 'legacy-info-special-detail',
    path: '/infoSpecialDetail',
    redirect: '/info/portal',
    meta: {
      title: 'legacy-info-special-detail',
      constant: true,
      hideInMenu: true
    }
  },
  {
    name: 'legacy-twoinfo-special-detail',
    path: '/twoinfoSpecialDetail',
    redirect: '/info/portal',
    meta: {
      title: 'legacy-twoinfo-special-detail',
      constant: true,
      hideInMenu: true
    }
  },
  NOT_FOUND_ROUTE,
  NO_PERMISSION_ROUTE
];

/** 合并 elegant 自动生成的 views 与手工注册的 extendedViews */
// 20261106-chenweihua：全站独立窗口预览页（components/file-viewer/FilePreviewStandalonePage.vue）
// 不放在 views/ 下、不参与 elegant-router 扫描，所以直接在这里登记视图；
// 缺了这条，getViewName() 会抛错 → FILE_PREVIEW_ROUTE 整条被丢弃 → 新窗口打开 404。
const allViews = {
  ...elegantViews,
  ...extendedViews,
  file_preview: () => import('@/components/file-viewer/FilePreviewStandalonePage.vue'),
  // 20261113-chenweihua：文档编辑主区页（components/file-viewer/OaEditorPage.vue）。
  // 与 file_preview 同理：组件不在 views/ 下，不登记 getViewName() 会抛错 → 整条路由被丢弃 → 404。
  file_editor: () => import('@/components/file-viewer/OaEditorPage.vue')
};

/** create builtin vue routes */
export function createBuiltinVueRoutes() {
  return transformElegantRoutesToVueRoutes(builtinRoutes, layouts, allViews);
}
