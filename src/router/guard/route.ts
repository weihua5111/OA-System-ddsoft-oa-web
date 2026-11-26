import type {
  LocationQueryRaw,
  NavigationGuardNext,
  RouteLocationNormalized,
  RouteLocationRaw,
  Router
} from 'vue-router';
import type { RouteKey, RoutePath } from '@elegant-router/types';
// 20261112-chenweihua：直引具体模块，避免 dev 下经全量 barrel 转译整条 API 依赖图
import { establishRefreshCredential } from '@/service/api/auth';
import { useAuthStore } from '@/store/modules/auth';
import { useRouteStore } from '@/store/modules/route';
import { getToken, setToken } from '@/store/modules/auth/shared';
import { extendedViews } from '@/store/modules/route/extended-views';
import { splitRedirectLocation } from '@/hooks/common/router';
import { ensureSessionToken } from '@/utils/auth/tokenStore';
import { verifySsoState } from '@/utils/auth/ssoState';
import { safeOpenUrl } from '@/utils/safeUrl';
import { getRouteName } from '@/router/elegant/transform';
import { views } from '@/router/elegant/imports';

/**
 * 20261114（审计 B5）：`?token=` 直信交接默认**关闭**。
 * 该路径把 URL 上的令牌直接当会话使用，配合旧的 state 放行分支可造成会话固定。
 * 未完成 ticket 改造的历史 SSO center 可临时设 VITE_SSO_LEGACY_URL_TOKEN=Y，
 * 但此时仍强制校验 pending state（见 ssoState.ts）。改造完成后请删除整条分支。
 */
const LEGACY_URL_TOKEN_ENABLED = import.meta.env.VITE_SSO_LEGACY_URL_TOKEN === 'Y';

/** 2026-09-14 chenweihua：项目编辑器深链（含 /design/editor/:projectId） */
function isDesignEditorPath(path: string): boolean {
  return path === '/design/editor' || path.startsWith('/design/editor/');
}

/** 2026-09-15 chenweihua：预览深链（window.open /design/preview?...） */
function isDesignPreviewPath(path: string): boolean {
  return path === '/design/preview' || path.startsWith('/design/preview/');
}

/** Studio 编辑器深链 /studio/editor/:projectId */
function isStudioEditorPath(path: string): boolean {
  return path === '/studio/editor' || path.startsWith('/studio/editor/');
}

/** Studio 只读预览深链 /studio/preview/:projectId[/:pageId]，含分享链接的新标签打开 */
function isStudioPreviewPath(path: string): boolean {
  return path === '/studio/preview' || path.startsWith('/studio/preview/');
}

/**
 * 编辑器 / 预览：builtin 深链，需防 resetVueRoutes 窗口 404。
 *
 * 20261006-chenweihua：补回 /studio/*。模块由 design 改名 studio 后这里没跟着改，
 * studio 深链因此拿不到「后台初始化、立即放行」的快通道，必须阻塞等 initAuthRoute
 * （getUserInfo + getRoutes + 默认菜单三个请求）才能开始拉预览数据。
 * design 前缀保留是为了兼容旧分享链接。
 */
function isDesignDeepLinkPath(path: string): boolean {
  return isDesignEditorPath(path) || isDesignPreviewPath(path) || isStudioEditorPath(path) || isStudioPreviewPath(path);
}

/**
 * 20261002-收紧访问控制：未登录仅放行白名单页面，其余页面（含仍标记
 * constant: true 的内部页）一律跳转登录页。
 * 白名单限定为：登录页 / 403 / 404 / 500 / SSO 回调页。
 *
 * 20261013-chenweihua：「全自定义」登录入口本身也必须放行。
 * 否则守卫把未登录用户送到自定义路由后，下一轮导航会因「该页不在白名单」
 * 又把它踢回登录页 —— 表现为「刚跳过去又弹回来」的死循环。
 * 这里只认**精确 pathname 相等**，不放开前缀，避免管理员填 /studio 时
 * 顺带把整个 Studio 模块变成免登录可写。
 */
/**
 * 20261013-chenweihua：自定义登录入口（templateId=custom）的读取 —— **刻意内联，不 import 任何模块**。
 *
 * 为什么不复用 utils/auth/customLoginEntryCore：
 *   1. 本仓 router 存在已记录的 ESM 环（store → @/router → router/index.ts → guard，
 *      见 router/routes/builtin.ts 顶部），守卫新增**任何**静态 import 都会在 vitest 的
 *      SSR 转换下炸 `Cannot access '__vite_ssr_import_N__' before initialization`
 *      —— 实测让 tests/unit/router/guard/route.test.ts 从 17 个失败增到 22 个。
 *   2. 这里只需要「读 localStorage + 比对 pathname」，约 20 行、零依赖，
 *      内联的成本远低于为一处读取去改造整个模块图。
 *
 * 与 customLoginEntryCore 的一致性由 tests/unit/utils/auth/custom-login-entry.test.ts
 * 里的对拍用例保证（两边对同一批输入给出相同结果）。
 *
 * localStorage 里存的值由设置页保存时归一化过，这里只做 pathname 精确比对；
 * 未配置 / 未启用 custom / 读失败一律返回空串，等价于「未启用」→ 回退内置登录页。
 */
function readCustomLoginEntryFromStorage(): string {
  try {
    const raw = window.localStorage.getItem('login_page_settings_v1');
    if (!raw) return '';
    const settings = JSON.parse(raw) as {
      activeTemplate?: string;
      templates?: Record<string, { customRoute?: string }>;
    };
    if (!settings || settings.activeTemplate !== 'custom') return '';
    return settings.templates?.custom?.customRoute || '';
  } catch {
    // localStorage 不可用（隐私模式）或内容损坏：按「未启用」处理
    return '';
  }
}

/** pathname 精确比对（忽略结尾斜杠与查询串），不做前缀匹配 */
function isCustomLoginPathnameMatch(configured: string, pathname: string): boolean {
  if (!configured || !pathname) return false;
  const cut = configured.search(/[?#]/);
  const target = (cut >= 0 ? configured.slice(0, cut) : configured).replace(/\/+$/, '');
  const actual = pathname.replace(/\/+$/, '');
  return Boolean(target) && target === actual;
}

/** 内置登录页族：`/login` 与 `/login/<module>`（不含 /login-settings 这类其他前缀） */
function isLoginPagePath(path: unknown): boolean {
  return path === '/login' || (typeof path === 'string' && path.startsWith('/login/'));
}

/**
 * 20261014-chenweihua：显式指定内置登录样式的 module 值（`/login/fallback`、`/login/system` …）。
 *
 * 必须与 utils/auth/customLoginEntryCore.resolveForcedLoginTemplate 的 id 集合逐字一致
 * （对拍用例见 tests/unit/router/login-entry-paths.test.ts）。
 * `fallback` 映射到内置 `system` 模板，这里只判「是不是强制样式」，不关心映射到哪一个。
 */
const FORCED_LOGIN_STYLE_IDS = ['fallback', 'system', 'default', 'feishu', 'modern', 'darktech', 'minimal', 'gradient'];

/**
 * 20261014-chenweihua：地址栏是否**显式**要求渲染某个内置登录样式。
 *
 * 为什么用 path 而不是 to.name / to.params：冷启动首帧动态路由尚未注册，
 * to.name 会解析成 undefined、to.params 是空对象（登录页模块是 `:module(...)?` 可选段，
 * 拿不到就退化成「没指定」→ 跟随配置跳去自定义登录页，正是要修的行为）。
 * path 不依赖路由是否注册，天然稳定。
 *
 * 导出仅为测试对拍（tests/unit/router/guard/route.test.ts 与
 * utils/auth/customLoginEntryCore.resolveForcedLoginTemplate 比对同一批输入）。
 */
export function isExplicitLoginStylePath(path: unknown): boolean {
  if (typeof path !== 'string' || !path.startsWith('/login/')) return false;
  const id = path.slice('/login/'.length).split(/[?#]/)[0].replace(/\/+$/, '');
  return Boolean(id) && FORCED_LOGIN_STYLE_IDS.includes(id);
}

/**
 * 20261014-chenweihua：本页是否属于「此刻没有会话也照样该进」的落地页 ——
 * 内置登录页族（`/login`、`/login/<module>`）或自定义登录入口。
 *
 * 用途有两个，都围绕「别在登录页上折腾会话」：
 *   1) 解析「全自定义」入口时跳过已经站在入口上的请求（逃生通道不依赖任何配置）；
 *   2) 静默续期（ensureSessionToken）必须跳过它们 —— 这些页面的语义就是「没有会话」，
 *      在那里换发必然失败，只会弹出「登录状态已失效」把用户要用的登录页糊住。
 */
function isUnauthedLandingPath(to: RouteLocationNormalized): boolean {
  if (to.name === 'login' || isLoginPagePath(to.path)) return true;
  return isCustomLoginPathnameMatch(readCustomLoginEntryFromStorage(), to.path);
}

/**
 * 取「可直接用于跳转」的自定义登录入口；解析不到路由则回退内置登录页。
 *
 * router.resolve 校验是防死循环的最后一道闸：管理员可能填一个已被删除、
 * 或需要登录才能注册的动态路由，跳过去会被守卫再踢回来，用户永远出不来。
 */
function pickCustomLoginEntryForRouter(router: Router): string {
  const route = readCustomLoginEntryFromStorage();
  if (!route) return '';
  try {
    const target = router.resolve(route);
    if (!target.name || target.name === 'not-found' || target.matched.length === 0) {
      console.warn(`[router-guard] 自定义登录路由「${route}」当前不可访问，回退到内置登录页`);
      return '';
    }
  } catch {
    return '';
  }
  return route;
}

/**
 * 20261102-外部匿名发起页（流程定义勾选「外部使用」后对外发布的新建流程 URL）。
 *
 * 只认这一条**精确 path**，不放前缀：
 *   `/workflow/workflow/external` 是外部任务首页（需要登录），
 *   放开前缀等于把它一起变成免登录，属于越权面扩大。
 * 首帧 to.name 可能还是 undefined（builtin 常量路由已注册，但守卫拿到的
 * 首个导航有时尚未解析完），所以这里按 path 判定，不依赖 name/meta.constant
 * ——20261002 起 meta.constant 已不再作为免登录依据。
 *
 * 页面本身能渲染不代表能提交：真正的准入在后端
 * ExternalUseController 的 `@SaIgnore` 匿名端点 + ExternalUseService
 * （流程存在 + fe_wf_model.external_use = 1），未开启时返回业务失败、
 * 页面显示「链接无效」。前端这一层只解决「不被守卫踢去登录页」。
 */
const ANON_EXTERNAL_START_PATH = '/workflow/workflow/external/start';

/**
 * 20261111-chenweihua：文件「外部免登录分享」落地页 `/filemanager/share/{shareCode}`。
 * 这条带路径参数，只能按前缀放行；前缀之后只可能是分享码，不会顺带放开其它页面。
 * 准入全在后端（FeFileManagerController 三个 @SaIgnore 端点 +
 * FeFileAuthShareService#checkAnonShare：分享码有效 + share_type='2' + 生效时间 + 提取密码），
 * 前端这一层只解决「不被守卫踢去登录页」。
 */
const ANON_FILE_SHARE_PATH_PREFIX = '/filemanager/share/';

/**
 * 20261116-chenweihua：数据查询系统对外公开查询页 `/dq/{accessCode}`。
 * 同样带路径参数、只能按前缀放行：前缀之后只可能是 8 位随机短码。
 * 准入全在后端（DataQueryOpenController 两个 @SaIgnore 端点：短码有效 +
 * 已启用 + 未过截止 + 次数未用完 + 匿名闸门 + Redis 限流），
 * 前端这一层只解决「不被守卫踢去登录页」。注意与 /partner、/indicator 不同，
 * 这条**不受 import.meta.env.DEV 限制** —— 它是真实对外的功能，不是演示层。
 */
const ANON_DATA_QUERY_PATH_PREFIX = '/dq/';

function isPublicFreeAccessPath(to: RouteLocationNormalized): boolean {
  const publicFreeAccessNames: RouteKey[] = ['login', '403', '404', '500', 'social-callback'];
  if (publicFreeAccessNames.includes(to.name as RouteKey)) return true;

  if (to.path === ANON_EXTERNAL_START_PATH) return true;

  // 20261111-chenweihua：文件外部免登录分享落地页
  if (to.path.startsWith(ANON_FILE_SHARE_PATH_PREFIX)) return true;

  // 20261116-chenweihua：数据查询系统对外公开查询页（生产同样放行）
  if (to.path.startsWith(ANON_DATA_QUERY_PATH_PREFIX)) return true;

  // 20261113-chenweihua：伙伴管理静态演示（决策 D4 临时演示层）仅 dev 免登录，便于评审界面。
  // 演示页全部使用虚构静态数据、不调用任何后端接口；生产构建（import.meta.env.DEV 为假）不放行。
  // 后端落地后随演示路由/视图一并移除本豁免，恢复白名单制。
  if (import.meta.env.DEV && to.path.startsWith('/partner')) return true;

  // 20261123-chenweihua：CRM 客户管理为演示评审开通 dev 免登录（与 /partner 同一临时层）。
  // 演示态只读本地静态数据；关闭演示改走后台时由 /crm/** 自行返回 401，不会绕过接口鉴权。
  // 生产构建不放行；CRM 后台正式上线后删除本条，恢复菜单权限制。
  if (import.meta.env.DEV && (to.path === '/crm' || to.path.startsWith('/crm/'))) return true;

  // 20261115-chenweihua：考试管理系统静态演示（决策 E1 临时演示层）仅 dev 免登录，便于评审界面。
  // 演示页全部使用虚构静态数据、不调用任何后端接口；生产构建不放行。后端落地后随演示路由/视图一并移除本豁免。
  if (import.meta.env.DEV && to.path.startsWith('/exam')) return true;

  // 20261115-mavis：采购网站门户（对外顶级 /procurement）。
  // 与 /partner 同属「静态演示层」，仅 dev 免登录，便于评审访客态（公告 / 公示 / 注册 / 登录）。
  // 生产构建（import.meta.env.DEV 为假）不放行；对外正式上线需另立白名单条目与接口级鉴权。
  if (import.meta.env.DEV && to.path.startsWith('/procurement')) return true;

  // 20261115-mavis：指标在线动态监测（/indicator）静态演示层，仅 dev 免登录，便于评审界面。
  // 与 /partner 同属「静态演示层」：数据源默认演示态（DS 演示数据），不落任何业务写操作；
  // 生产构建（import.meta.env.DEV 为假）不放行。后端落地、接口接入后随演示层一并移除此豁免。
  if (import.meta.env.DEV && to.path.startsWith('/indicator')) return true;

  // 20261014-chenweihua：显式敲 /login/<内置样式>（含 /login/fallback）时，即便首帧
  // 动态路由尚未注册、to.name 还是 undefined，也必须认得这是免登录的登录页 ——
  // 否则会被当成受保护路由送进 buildUnauthedRedirectLocation，也就是跳去自定义登录页。
  if (isExplicitLoginStylePath(to.path)) return true;

  const customEntry = readCustomLoginEntryFromStorage();
  return isCustomLoginPathnameMatch(customEntry, to.path);
}

/**
 * 冷启动并行预取：把「拉菜单」和「下载目标视图 chunk」两条链路 overlap 起来。
 *
 * Studio 编辑器/预览虽然是 constant 路由（见 router/routes/index.ts 的 studio 段），
 * 但守卫要求 isInitAuthRoute 为真才放行，于是冷启动必然先卡在 await ensureAuthRouteInit
 * 上等「用户信息 + 路由树 + 默认菜单」回来，之后才轮到下载 editor chunk —— 一轮 RTT 是纯空转。
 *
 * 这里在开等之前就把 chunk 拉起来：等放行时模块已在内存里，省掉的正是那轮等待。
 * 它不跳过任何鉴权步骤（放行条件、放行时机、失败跳转全部不变），只是让网络请求与模块解析
 * 提前开始，因此不存在「未鉴权就渲染」的风险。
 *
 * 业务表格页（应用配置 → 预览业务表格）是 window.open 冷启动，同样必须等
 * ensureAuthRouteInit 才放行，因此一并按同一策略预取；它的视图在
 * store/modules/route/extended-views.ts 注册，别名路径必须逐字一致才能复用同一次转译/chunk。
 *
 * 为什么能命中同一份代码：这里写的别名路径与 router/elegant/imports.ts 里
 * studio_editor / studio_preview 指向的是同一个模块 id。dev 下同一个 URL 请求复用一次转译结果，
 * prod 下 Rollup 解析到同一个 chunk，不会额外多打一份包。
 *
 * 20261120-chenweihua：登录后默认首页（/wecom/workbench，routeHome 缺省值）同样冷启动预取。
 * 壳页只有几行，真实内容在 defineAsyncComponent 里的 wecom-workbench.vue（2500+ 行），
 * 只预热壳 chunk 没有意义，直接预热重组件本体；/wecom 壳页静态引用同一组件，一并命中。
 */
function prefetchTargetViewChunk(path: unknown): void {
  if (typeof path !== 'string') return;

  if (isStudioEditorPath(path)) {
    import('@/views/studio/editor/index.vue').catch(() => undefined);
    return;
  }
  if (isStudioPreviewPath(path)) {
    import('@/views/studio/preview/index.vue').catch(() => undefined);
    return;
  }
  if (path.startsWith('/workflow/business-table/')) {
    import('@/views/_business/workflow/workflow/business-table/index.vue').catch(() => undefined);
    return;
  }
  // 其余 /wecom/* 子页（应用/培训/服务等）不需要工作台组件，不预热
  if (path === '/wecom' || path.startsWith('/wecom/workbench')) {
    import('@/views/wecom/components/wecom-workbench.vue').catch(() => undefined);
  }

  // 通用兜底：按 path 精确命中 elegant 视图表就预取，让代码下载与菜单请求重叠。
  // 带动态段的路径命不中，交给 hover / 视口预取兜底，不强行猜测。
  const key = getRouteName(path as RoutePath);
  if (!key) return;
  const loader = (views as Record<string, unknown>)[key] ?? extendedViews[key];
  if (typeof loader === 'function') {
    (loader as () => Promise<unknown>)().catch(() => undefined);
  }
}

/**
 * 从 URL 上取回 SSO 交接的登录态
 *
 * SSO Center 只能用 ?token= 把令牌递过来（跨应用跳转没有别的通道），因此这里是
 * 全站唯一允许令牌出现在 URL 的地方，且读完立刻用 replaceState 抹掉。
 *
 * 兄弟应用注意：不要再指望从 localStorage 取 sso_token，本应用不写它。
 * 要做跨应用登录，要么照这里的方式走一次性 URL 交接，要么同源时直接调
 * POST /auth/refresh 由 HttpOnly cookie 换新令牌（详见 utils/auth/tokenStore.ts）。
 */
/**
 * 20261113-chenweihua（审计 M1 彻底修复）：一次性票据交换。
 * ?ticket= 由 /sso/exchangeTicket 原子消费换 access_token + refresh cookie，
 * 令牌不再经 URL 传递。独立成函数控制守卫复杂度。
 */
async function exchangeSsoTicket(q: RouteLocationNormalized['query']): Promise<boolean> {
  const ticket = typeof q.ticket === 'string' ? q.ticket : '';
  if (!ticket) return false;
  if (!verifySsoState(q.state)) {
    console.warn('[SSO] 票据交接 state 校验失败，已拒绝');
    stripTokenFromUrl();
    return false;
  }
  try {
    const { fetchSsoTicketExchange } = await import('@/service/api/auth');
    // redirectUri 重建为原始回调地址（剥离 ticket/state），与 center 侧一致
    const originalCallback = new URL(window.location.href);
    originalCallback.searchParams.delete('ticket');
    originalCallback.searchParams.delete('state');
    const { data, error } = await fetchSsoTicketExchange({
      ticket,
      clientId: import.meta.env.VITE_APP_CLIENT_ID || '',
      redirectUri: originalCallback.toString()
    });
    if (error || !data?.access_token) {
      console.warn('[SSO] 票据交换失败:', error?.message || '无 access_token');
      stripTokenFromUrl();
      return false;
    }
    // 令牌只进内存；refresh cookie 已由交换接口下发，无需 establish
    setToken(data.access_token);
    localStorage.setItem('sso_backend', typeof q.backend === 'string' ? q.backend : 'ruoyi');
    localStorage.setItem('login_type', 'sso');
    localStorage.setItem('login_app_id', typeof q.loginAppId === 'string' ? q.loginAppId : 'sso-center');
    stripTokenFromUrl();
    return true;
  } catch (e) {
    console.warn('[SSO] 票据交换异常:', e instanceof Error ? e.message : e);
    stripTokenFromUrl();
    return false;
  }
}

async function restoreSSOLoginFromUrl(to: RouteLocationNormalized): Promise<boolean> {
  // 20261008-fix：必须从 to.query 读取，不能用 window.location.search——
  // vue-router 是在导航确认成功后才更新地址栏，守卫执行期间 location 还是上一页的 URL，
  // 导致 SPA push（含整页冷启动的第二轮导航）永远读不到 token，SSO 登录态恢复被静默跳过。
  const q = to.query;

  // 一次性票据路径（推荐）；令牌不经 URL 传递
  if (typeof q.ticket === 'string' && q.ticket) {
    return exchangeSsoTicket(q);
  }

  // 20261114（审计 B5）：未显式开启时，URL 直传令牌一律拒绝。
  // 注意必须先抹掉地址栏上的 token，否则它会留在历史记录 / Referer / 网关日志里。
  if (typeof q.token === 'string' && q.token && !LEGACY_URL_TOKEN_ENABLED) {
    console.warn('[SSO] URL 直传令牌已停用，请改用一次性票据 ?ticket= 交接；本次请求已拒绝');
    stripTokenFromUrl();
    return false;
  }

  const token = typeof q.token === 'string' ? q.token : '';
  const userStr = typeof q.user === 'string' ? q.user : '';
  const backend = (typeof q.backend === 'string' ? q.backend : null) as 'srjeeping' | 'ruoyi' | null;
  const loginAppId = typeof q.loginAppId === 'string' ? q.loginAppId : '';

  if (!token || !userStr) return false;

  // 20261112-chenweihua：本浏览器发起过 SSO 跳转时校验 state 防登录 CSRF（审计 M1）
  if (!verifySsoState(q.state)) {
    console.warn('[SSO] URL 交接 state 校验失败，已拒绝');
    stripTokenFromUrl();
    return false;
  }

  try {
    // to.query.user 已被 vue-router 解码一次（%7B → {），直接 JSON.parse；
    // 兼容仍带编码的历史链接：解析失败时再 decode 一次重试
    let user: {
      userId: string;
      username: string;
      name: string;
      avatar?: string;
      roles?: string[];
      perms?: string[];
    };
    try {
      user = JSON.parse(userStr) as typeof user;
    } catch {
      user = JSON.parse(decodeURIComponent(userStr)) as typeof user;
    }

    const authStore = useAuthStore();

    // 令牌只进内存，不落 localStorage
    setToken(token);
    // 20261020-chenweihua：这条 ?token= 交接路径同样没走过 /auth/login，浏览器里没有
    // HttpOnly 的 refresh cookie —— 补发一张，否则页面一刷新 access token 丢失，
    // 冷启动探测 /auth/refresh 必然 401。用裸 fetch 且失败静默，不影响本次登录。
    establishRefreshCredential();
    // sso_* 只保存登录方式等非凭据信息，供跨应用识别
    localStorage.setItem('sso_user', userStr);
    localStorage.setItem('sso_backend', backend || 'srjeeping');
    localStorage.setItem('login_type', 'sso');
    localStorage.setItem('login_app_id', loginAppId || 'sso-center');

    // 令牌已入内存，地址栏上的副本必须立刻抹掉：
    // URL 会写进浏览历史、Referer 和网关访问日志，留着等于把凭据公开
    stripTokenFromUrl();

    authStore.token = token;
    authStore.userInfo.user = {
      userId: user.userId,
      username: user.username,
      name: user.name,
      avatar: user.avatar
    } as any;
    // 20261112-chenweihua：roles/perms 不再取自 URL——URL 是攻击者可控输入，直接采纳
    // 等于前端权限注入（审计 M1）。权限以后端 getUserInfo 为唯一权威来源，
    // 由后续 initAuthRoute → initUserInfo 填充
    authStore.userInfo.roles = [];
    authStore.userInfo.permissions = [];

    return true;
  } catch (e) {
    console.error('[SSO] 从 URL 解析 SSO 登录数据失败:', e);
    return false;
  }
}

/**
 * 抹掉地址栏上的令牌参数
 * replaceState 不会新增历史记录，因此后退按钮也不会把带令牌的 URL 翻出来
 */
function stripTokenFromUrl() {
  try {
    const url = new URL(window.location.href);
    ['token', 'user', 'backend', 'loginAppId', 'state', 'ticket'].forEach(key => url.searchParams.delete(key));
    window.history.replaceState({}, '', url.toString());
  } catch {
    /* 地址栏改写失败不影响登录流程，令牌已在内存中 */
  }
}

/**
 * 20261008-fix：剥离导航目标 query 中的 SSO 交接参数（token/user/backend/loginAppId）。
 * 用于 next({ ... }) 重定向时把凭据从 URL 上抹掉，与 stripTokenFromUrl 配合保证
 * 携带 token 的 URL 只存在一次导航，后续地址栏 / 历史记录中不留副本。
 */
function stripSSOQuery(query: RouteLocationNormalized['query']): LocationQueryRaw {
  const clean: LocationQueryRaw = {};
  const ssoKeys = ['token', 'user', 'backend', 'loginAppId', 'state', 'ticket'];
  for (const [key, value] of Object.entries(query || {})) {
    if (!ssoKeys.includes(key)) {
      clean[key] = value;
    }
  }
  return clean;
}

/**
 * 用缓存的 SSO 用户资料补齐 store
 * 只补资料不补令牌：令牌要么在内存里，要么靠 refresh cookie 换发
 */
function restoreSSOUserInfo() {
  const userStr = localStorage.getItem('sso_user');
  if (!userStr) return;

  try {
    const ssoUser = JSON.parse(userStr);
    const authStore = useAuthStore();

    if (!authStore.userInfo.user?.userId) {
      authStore.userInfo.user = {
        userId: ssoUser.userId,
        username: ssoUser.username,
        name: ssoUser.name,
        avatar: ssoUser.avatar
      } as any;
    }
    // 20261112-chenweihua：不再从 localStorage 回填 roles/perms——sso_user 的 roles
    // 源自 URL 交接参数（攻击者可控），回填等于权限注入（审计 M1）。
    // 权限唯一权威来源是后端 getUserInfo（initUserInfo）
  } catch {
    /* 缓存资料损坏时忽略，后续由 getUserInfo 接口兜底 */
  }
}

function hasRoutePermission(to: RouteLocationNormalized, authStore: ReturnType<typeof useAuthStore>) {
  const routePerms = (to.meta.permissions || to.meta.perms || []) as string[];
  if (!routePerms.length) return true;
  const perms = authStore.userInfo.permissions || [];
  if (perms.includes('*:*:*')) return true;
  return routePerms.some(perm => perms.includes(perm));
}

/**
 * 20261120-chenweihua：IM 深链归一化从守卫主回调抽出 —— 主回调圈复杂度远超 ESLint 上限，
 * 这段 try/catch + 多重短路是其中一大块。抽成「已调用 next 则返回 true」的出口，
 * 判断顺序、短路语义与 next/return 时序与原实现逐字一致；未命中返回 false 交回主回调。
 */
async function redirectImDeepLink(to: RouteLocationNormalized, next: NavigationGuardNext): Promise<boolean> {
  // IM 深链归一化：自定义协议 / ?im= / 非 wecom 路径上的 sessionId → /wecom
  try {
    const { parseImDeepLink, parseImDeepLinkFromLocation } = await import('@/views/_business/im/im/utils/im-deeplink');
    const rawCandidates = [
      String(to.query.im || ''),
      to.fullPath,
      typeof window !== 'undefined' ? window.location.href : ''
    ];
    const target =
      rawCandidates.map(parseImDeepLink).find(Boolean) ||
      (typeof window !== 'undefined' ? parseImDeepLinkFromLocation() : null);

    if (target?.sessionId) {
      const alreadyOnWecom =
        (to.path === '/wecom' || to.path.startsWith('/wecom/')) &&
        String(to.query.sessionId || '') === target.sessionId;
      if (!alreadyOnWecom) {
        next({
          path: '/wecom',
          query: {
            sessionId: target.sessionId,
            type: target.chatType,
            ...(target.from ? { from: target.from } : {})
          },
          replace: true
        });
        return true;
      }
    }
  } catch {
    /* ignore deeplink errors */
  }
  return false;
}

/**
 * 20261120-chenweihua：旧版工作流表单详情深链改写从主回调抽出（降复杂度）。
 * 两段改写各自命中即 next+return，未命中交回主回调，顺序与副作用不变。
 */
function redirectLegacyWorkflowDetail(to: RouteLocationNormalized, next: NavigationGuardNext): boolean {
  const match = to.path.match(/^\/workflow\/form\/detail\/([^/]+)\/(.*)$/);
  if (match) {
    const [, instanceId, definitionId] = match;
    const q: Record<string, string> = {};
    for (const [k, v] of Object.entries(to.query || {})) {
      q[k] = String(v);
    }
    next({
      path: `/workflow/form-detail/${instanceId}/${definitionId}`,
      query: q,
      replace: true
    });
    return true;
  }

  if (to.path === '/workflow/approval/detail') {
    const q = to.query || {};
    const instanceId = (q.instanceId as string) || (q.dataId as string) || '';
    const definitionId = (q.formId as string) || '';
    next({
      path: `/workflow/form-detail/${encodeURIComponent(instanceId)}/${encodeURIComponent(definitionId)}`,
      query: { instanceId, procId: definitionId, view: 'true' },
      replace: true
    });
    return true;
  }
  return false;
}

/**
 * 20261120-chenweihua：SSO token/ticket 交接从主回调抽出（降复杂度）。
 * 命中交接参数时先补常量路由、恢复登录态，再按原逻辑 next；await 时序与短路不变。
 */
async function handleSsoHandoff(to: RouteLocationNormalized, next: NavigationGuardNext): Promise<boolean> {
  // 20261008-fix：SSO 交接参数必须从 to.query 读取（守卫执行阶段地址栏尚未更新，
  // window.location.search 仍是上一页 URL，在 SPA push / 冷启动第二轮导航下永远读不到 token）
  const q = to.query;
  const hasTokenParam = typeof q.token === 'string' && q.token.length > 0;
  const hasUserParam = typeof q.user === 'string' && q.user.length > 0;
  // 20261113-chenweihua（审计 M1）：一次性票据交接路径
  const hasTicketParam = typeof q.ticket === 'string' && q.ticket.length > 0;

  if ((hasTokenParam && hasUserParam) || hasTicketParam) {
    const routeStore = useRouteStore();
    if (!routeStore.isInitConstantRoute) {
      await routeStore.initConstantRoute();
    }
    // 无论是否冷启动，都先恢复 SSO 登录态：令牌入内存 + 写入 sso_user 等非凭据信息
    await restoreSSOLoginFromUrl(to);
    if (to.name === 'login') {
      next();
      return true;
    }
    // 剥离交接参数后再进入下一轮守卫（干净 URL），避免凭据残留在地址栏 / 浏览历史
    next({
      path: to.path,
      query: stripSSOQuery(to.query),
      hash: to.hash,
      replace: true
    });
    return true;
  }
  return false;
}

/**
 * 20261120-chenweihua：未登录冷启动解析「全自定义」登录入口从主回调抽出（降复杂度）。
 * 调用点仍须早于静默续期与 initRoute —— 续期判据依赖入口是否解析完，顺序反了会把
 * 自定义登录页首帧误判成受保护页、打一次必然失败的 refresh 并糊住登录页（原注释保留如下）。
 */
async function resolveCustomLoginEntryIfCold(to: RouteLocationNormalized): Promise<void> {
  // 20261013-chenweihua：未登录时解析「全自定义」登录入口。
  //
  // 必须放在 initRoute 之前：initRoute 里有「!isLogin 且不在免登录白名单 → 返回登录页」。
  // 若那时还没读到入口配置，直接打开自定义登录页 URL 的用户（换浏览器 / 新设备 /
  // 清过缓存）会被判成「不在白名单」而弹去内置登录页 —— 正是用户明确不要的
  // 「先闪一下默认登录页再跳走」。
  //
  // 20261014-chenweihua：整体提到「静默续期」之前 —— 续期要不要做，取决于
  // 当前地址是不是免登录落地页，而自定义登录入口只有解析完才知道。
  // 顺序反了时，自定义登录页首帧会误判成受保护页 → 打一次必然失败的 refresh →
  // 弹「登录状态已失效，请重新登录」并清登录态，把用户自己的登录页糊住。
  //
  // 已经在登录页上时不回源：`/login/fallback` 这条人工兜底通道的全部价值就是
  // 「不依赖任何配置与后端」，此处多发一次请求既无意义，又会在后端不可达时
  // 平白拖慢这个逃生入口的首屏。
  if (!getToken() && !isUnauthedLandingPath(to)) {
    // 本地缓存命中 → peekCustomLoginRoute 同步返回，不进 if、不发请求，零额外开销。
    // 未命中（换浏览器 / 新设备 / 清过缓存）→ 回源一次未鉴权接口并写回本地，
    // 让「第一次访问就直达自定义路由」在这些场景下同样成立。
    //
    // 动态 import 的原因见文件头 readCustomLoginEntryFromStorage 的注释：
    // 守卫不能静态连到 API 链（本仓已知的 ESM 环，见 router/routes/builtin.ts）。
    // 失败一律吞掉 → 按「未启用 custom」回退内置登录页，
    // 绝不会因这次附加读取把用户卡在导航上。
    try {
      if (!readCustomLoginEntryFromStorage()) {
        const { resolveCustomLoginRoute } = await import('@/utils/auth/customLoginEntry');
        await resolveCustomLoginRoute();
      }
    } catch (e) {
      console.warn('[router-guard] 解析自定义登录入口失败，回退内置登录页:', e);
    }
  }
}

export function createRouteGuard(router: Router) {
  router.beforeEach(async (to, from, next) => {
    // 20261120-chenweihua：IM 深链归一化抽成私有出口（主回调降复杂度），命中即 next+return，详见 redirectImDeepLink
    if (await redirectImDeepLink(to, next)) return;

    // 20261120-chenweihua：旧版工作流详情深链改写抽成私有出口（主回调降复杂度），详见 redirectLegacyWorkflowDetail
    if (redirectLegacyWorkflowDetail(to, next)) return;

    // 20261120-chenweihua：SSO token/ticket 交接抽成私有出口（主回调降复杂度），详见 handleSsoHandoff
    if (await handleSsoHandoff(to, next)) return;

    // 20261120-chenweihua：未登录冷启动解析自定义登录入口抽成私有函数（主回调降复杂度），
    // 仍须早于静默续期与 initRoute，原因详见 resolveCustomLoginEntryIfCold
    await resolveCustomLoginEntryIfCold(to);

    // 刷新页面后内存里的 token 已丢失，先用 refresh cookie 静默换一个
    // 20261008-chenweihua：导航到登录页时不静默续期，避免登出后被路由守卫拉回工作台
    // 20261009-chenweihua：判据补 path。登录页的语义就是「此刻没有会话」，
    // 在那里换发必然拿到 code=500「登录状态已失效」，打出来的错误日志纯属噪音。
    // 光看 name 不够稳：初次导航时动态路由可能尚未注册，to.name 会解析成 undefined，
    // `undefined !== 'login'` 为真 ⇒ 登录页照样触发换发。path 不依赖路由是否注册。
    // 20261014-chenweihua：判据统一收敛到 isUnauthedLandingPath —— 它同时覆盖
    // `/login/<module>`（原来只看 `/login` 精确相等）与自定义登录入口
    // （原来完全没覆盖：在自定义登录页冷启动会打一次必然失败的换发并弹错误提示）。
    await bootstrapSessionIfMissing(to);
    restoreSSOUserInfo();

    // 20261014-chenweihua：登录落地页（显式样式登录页 / 自定义登录入口）直接渲染，
    // 不进入 initRoute 的后台路由初始化。
    //
    // 为什么必须绕开 initRoute：它判断「要不要初始化后台路由」只看 `getToken()`，
    // 而令牌可能是陈旧的（后端重启 / 换发失败后内存里的 token 仍然非空）。那时会走
    // 「已登录」分支，先拉菜单、拿 401、清掉登录态并弹「登录状态已失效，请重新登录」——
    // 而用户敲这条 URL 的全部目的只是要看一眼这个登录页 / 预览页。
    // 人工逃生通道 /login/fallback 更要求如此：它必须在「配置坏了 / 后端挂了 / 令牌陈旧」
    // 时仍然出得来。
    // 20261014-chenweihua：登录落地页放行 + 未登录直达自定义登录入口，统一由该函数处理。
    // 必须早于 initRoute —— 原因见函数注释（「先闪一下默认登录页再跳走」的根因在那里）。
    if (await proceedLoginLandingPage(to, router, next)) {
      return;
    }

    let location: RouteLocationRaw | null = null;
    try {
      location = await initRoute(router, to);
    } catch (e) {
      // 20261009-chenweihua：initRoute 抛错只说明「路由初始化没能完成」，
      // 并不代表凭据失效。原实现在这里 resetStore + 跳登录页，而调用链上
      // initAuthRoute 的两类异常（网络抖动 / 后端重启）同样会冒到这里 ——
      // 于是后端一次抖动，已登录用户就被踢到登录页，刷新一下又自己弹回主页面。
      // 现在只跳登录页、不清登录态：即便这次导航失败，令牌仍在，
      // 用户刷新或重新导航时能自行恢复（refresh cookie 换发仍然有效）。
      console.error('[router-guard] initRoute 抛错，跳登录页（保留登录态）:', e);
      next(buildUnauthedRedirectLocation(router, to, { replace: true, loginQuery: { redirect: to.fullPath } }));
      return;
    }

    if (location) {
      next(location);
      return;
    }

    const authStore = useAuthStore();

    // 续期拿到的是内存令牌，store 里的 ref 仍是旧值，这里补同步避免组件读到空 token
    const bootToken = getToken();
    if (bootToken && authStore.token !== bootToken) {
      authStore.token = bootToken;
    }

    // 20261013-chenweihua：rootRoute 已随「已登录访问登录页」的整块逻辑移到
    // resolveLoggedInOnLoginPageLocation()，此处不再需要。
    const loginRoute: RouteKey = 'login';
    const noAuthorizationRoute: RouteKey = '403';

    const isLogin = Boolean(getToken());
    // 20261002-不再以 meta.constant 判定"免登录"：登录判定改为基于白名单，
    // 保证未登录访问任何内部页（含 constant 路由）都会被拦到登录页。
    const needLogin = !isPublicFreeAccessPath(to);
    const routeRoles = to.meta.roles || [];

    const hasRole = authStore.userInfo.roles.some(role => routeRoles.includes(role));
    const hasAuth = authStore.isStaticSuper || !routeRoles.length || hasRole;
    const hasPerm = hasRoutePermission(to, authStore);

    if (to.name === loginRoute && isLogin) {
      // 20261013-chenweihua：整块抽成函数。守卫主函数的圈复杂度已顶到 ESLint 上限，
      // 本次新增的分支不能再往上加；抽出去后主函数复杂度低于改动前。
      // 20261014-chenweihua：显式样式登录页的放行也放进函数内部处理，同样为了不加复杂度。
      next(resolveLoggedInOnLoginPageLocation(to));
      return;
    }

    if (!needLogin) {
      if (!hasPerm) {
        next({ name: noAuthorizationRoute });
        return;
      }
      handleRouteSwitch(to, from, next);
      return;
    }

    if (!isLogin) {
      // 20261013-chenweihua：未登录一律先看有没有配「全自定义」登录入口
      next(buildUnauthedRedirectLocation(router, to, { loginQuery: { redirect: to.fullPath } }));
      return;
    }

    if (!hasAuth || !hasPerm) {
      next({ name: noAuthorizationRoute });
      return;
    }

    handleRouteSwitch(to, from, next);
  });
}

/**
 * 20261119-chenweihua：没有会话时先尝试把会话补上（开发免登录 → 静默续期）。
 *
 * 抽成独立函数的两个原因：
 *   1. 守卫主函数（`beforeEach` 的异步箭头）圈复杂度已到 50（上限 20，仓库既有基线），
 *      在那里再写两个 `if` 会把存量错误推到 52；这里让它只留一条 `await` 语句。
 *   2. 逻辑本身有明确顺序：**先真登录、再考虑换发**。没登录过的人没有 refresh cookie，
 *      直接换发必然 401 并弹「登录状态已失效」，反而挡住自动登录。
 *
 * 免登录只在 dev 生效，且只调用真实 `/auth/login`，不做任何后端后门；
 * 生产构建里 `import.meta.env.DEV` 为编译期 false，这段动态 import 连分支一起被移除。
 * 用动态 import 而非静态：守卫新增静态 import 会踩本仓已记录的 ESM 环（见上方 customLoginEntry 注释）。
 */
async function bootstrapSessionIfMissing(to: RouteLocationNormalized) {
  if (getToken() || isUnauthedLandingPath(to)) return;

  if (import.meta.env.DEV) {
    const { ensureDevAutoLogin } = await import('@/utils/auth/devAutoLogin');
    await ensureDevAutoLogin();
  }

  if (!getToken()) {
    await ensureSessionToken();
  }
}

/**
 * 20261014-chenweihua：本页是不是「登录落地页」—— 显式样式登录页或自定义登录入口。
 *
 * 与 isUnauthedLandingPath 的区别：那个还含 `/login` 本身。`/login` 在已登录时要走
 * 「回首页」的老逻辑，不能当成可以直接放行的落地页。
 */
function isLoginLandingPage(to: RouteLocationNormalized): boolean {
  return isExplicitLoginStylePath(to.path) || isCustomLoginPathnameMatch(readCustomLoginEntryFromStorage(), to.path);
}

/**
 * 20261014-chenweihua：登录落地页放行 + 未登录直达自定义登录入口，统一收敛成一个 async 出口。
 *
 * 两类情形都在 **initRoute 之前**处理掉：
 *
 * 1) 登录落地页（显式样式登录页 / 自定义登录入口本身）→ 原地渲染，不进后台路由初始化。
 *    令牌陈旧（后端重启 / 换发失败后内存 token 仍非空）时若走 initRoute 的「已登录」分支，
 *    会先拉菜单拿 401、清掉登录态并弹「登录状态已失效」，把用户要用的登录页糊住；
 *    逃生通道 /login/fallback 更要求在任何状态下都出得来。
 *
 * 2) 未登录 + 配了「全自定义」+ 目标不是免登录页 → 直接去管理员配置的那个路由。
 *
 * 第 2 类**必须早于 initRoute**，这是「访问 / 时先闪一下默认登录页再跳走」的根因：
 *    访问 `/` 时 root redirect 指向的首页是 auth 路由，未登录状态下它没有注册 ⇒ 解析成
 *    not-found ⇒ initRoute 走 not-found 分支 ⇒ ensureAuthRouteInit → initAuthRoute 去拉
 *    菜单 / 路由（未登录必然 401）；而 initAuthRoute 内部是先 resetVueRoutes() 再把
 *    constant + auth 路由一起加回去的，一旦它在这中间抛错，constant 路由（自定义登录入口
 *    就在其中）就处于「已被拆掉、还没加回来」的窗口里，于是紧接着的
 *    buildUnauthedRedirectLocation → pickCustomLoginEntryForRouter 用 router.resolve
 *    校验自定义入口时必然失败，回退渲染内置 /login —— 用户看到的就是那次多余的页面切换。
 *    这里的做法是：先在守卫里把 constant 路由补回来（initConstantRoute 幂等，
 *    isInitConstantRoute 为真时零开销），再 resolve 校验后直达，全程只出现自定义登录页。
 *
 * 返回 true 表示本函数已调用过 next()，调用方必须立即 return（避免二次 next）。
 * 抽成独立 async 函数是为了不给守卫主函数（圈复杂度已顶到 ESLint 上限）加分支。
 */
async function proceedLoginLandingPage(
  to: RouteLocationNormalized,
  router: Router,
  next: NavigationGuardNext
): Promise<boolean> {
  const routeStore = useRouteStore();

  if (isLoginLandingPage(to)) {
    // 常量路由未就绪（冷启动首帧）时返回 false —— 那种情况下要留给 initRoute 执行
    // initConstantRoute 把路由注册好，本条 URL 会在下一轮导航真正命中这里。
    if (!routeStore.isInitConstantRoute) return false;
    // 未登录时顺带通知 route store 切到「未登录」态 —— 与 initRoute 里
    // isPublicFreeAccessPath(to) → onRouteSwitchWhenNotLoggedIn() 的原行为一致；
    // 有令牌（多半已陈旧）时不碰 store：用户只是来敲这条 URL 看登录页，
    // 不应该因为一次导航就把人家的菜单 / 页签状态清掉。
    if (!getToken()) {
      routeStore.onRouteSwitchWhenNotLoggedIn();
    }
    next();
    return true;
  }

  if (getToken()) return false;

  // 403 / 404 / 500 / SSO 回调页保持原样放行（原 isPublicFreeAccessPath 的行为）；
  // 只把「内置登录页本身」也纳入直达范围 —— 用户明确要求访问 /login、/ 时按配置走、
  // 不要再渲染一次内置登录页。SSO 回调页尤其不能被弹走，否则登录回不来。
  const isBuiltinLoginPage = to.name === 'login' || isLoginPagePath(to.path);
  if (isPublicFreeAccessPath(to) && !isBuiltinLoginPage) return false;

  if (!routeStore.isInitConstantRoute) {
    try {
      await routeStore.initConstantRoute();
    } catch (e) {
      // 常量路由注册失败时不做直达，交回 initRoute 按原路径处理（至少还能出内置登录页）
      console.warn('[router-guard] 常量路由注册失败，回退默认登录流程:', e);
      return false;
    }
  }

  const entry = pickCustomLoginEntryForRouter(router);
  if (!entry) return false;

  routeStore.onRouteSwitchWhenNotLoggedIn();
  const { path, query, hash } = splitRedirectLocation(entry);
  next({ path, query, hash, replace: true });
  return true;
}

/**
 * 已登录状态下访问 /login（或其模块子路由）时的去向。
 *
 * 带 ?redirect= 就回该地址，否则回首页。
 * 20261012-修复「登录后落地丢失 ?_nav=1」：vue-router 的对象位置参数会丢弃
 * path 字符串里内嵌的查询串（resolve() 只回填 parseURL().path），
 * 必须拆成 path/query/hash 三个字段再传，否则从
 * /login?redirect=/wecom/workbench?_nav=1 登录后会落到裸路径（全屏无菜单）。
 *
 * 20261013-chenweihua：整块从守卫主函数抽出，把主函数圈复杂度让回本次改动前的水平。
 *
 * 20261014-chenweihua：显式样式登录页（/login/fallback、/login/<内置样式>）返回 undefined
 * 表示「原地渲染」。正常路径上主函数已提前放行、不会走到这里；这一层是兜底 ——
 * 万一将来有人调整了放行条件，显式 URL 也不会被判成「已登录 → 回首页」而丢掉。
 */
function resolveLoggedInOnLoginPageLocation(to: RouteLocationNormalized): RouteLocationRaw | undefined {
  if (isExplicitLoginStylePath(to.path)) {
    return undefined;
  }

  const rootRoute: RouteKey = 'root';
  const redirect = to.query?.redirect as string;
  if (!redirect) {
    return { name: rootRoute };
  }

  let finalRedirect: string;
  try {
    finalRedirect = decodeURIComponent(redirect);
  } catch {
    finalRedirect = redirect;
  }
  if (finalRedirect.startsWith('/#')) {
    finalRedirect = finalRedirect.substring(2);
  }

  // 20261016 安全修复：redirect 必须站内相对路径（CWE-601 开放重定向）。
  // 此前解码后直接进 splitRedirectLocation，`?redirect=https://evil.com`
  // 可作为钓鱼跳转；协议相对地址 `//evil.com` 同样跳出站点。
  // 不依赖 vue-router 对外链 path 的解析行为，直接白名单收敛到「/ 开头且非 //」。
  if (!finalRedirect.startsWith('/') || finalRedirect.startsWith('//')) {
    return { name: rootRoute };
  }

  const { path, query, hash } = splitRedirectLocation(finalRedirect);
  return { path, query, hash, replace: true };
}

/**
 * 20261013-chenweihua：构造「未登录时的落地位置」。
 *
 * 管理员在 /svc/login-settings 把登录风格设为「全自定义」并填了路由时，
 * 直接返回该路由 —— 用户从未登录状态进入系统（或登录失效）时一步到位，
 * 不会先渲染内置 /login 再跳走（用户明确要求消除这段过渡）。
 *
 * 未配置 / 配置非法 / 该路由当前解析不到（被删或需要登录）时，
 * pickCustomLoginEntry 返回空串，这里回退内置 /login，行为与改动前完全一致。
 *
 * 注意 custom → 自身 的死循环防护由两处共同保证：
 *   1) isPublicFreeAccessPath 把自定义入口加入免登录白名单，放行后不再重定向；
 *   2) pickCustomLoginEntry 用 router.resolve 校验，解析不到就不跳（也就不会循环）。
 *
 * @param loginQuery 回退到内置登录页时携带的 query；不传则按 routeHome 规则自动计算
 */
function buildUnauthedRedirectLocation(
  router: Router,
  to: RouteLocationNormalized,
  options?: { replace?: boolean; loginQuery?: LocationQueryRaw }
): RouteLocationRaw {
  const customEntry = pickCustomLoginEntryForRouter(router);
  if (customEntry) {
    const { path, query, hash } = splitRedirectLocation(customEntry);
    return { path, query, hash, replace: options?.replace ?? true };
  }

  const loginRoute: RouteKey = 'login';
  const query = options?.loginQuery ?? getRouteQueryOfLoginRoute(to, useRouteStore().routeHome);
  return options?.replace ? { name: loginRoute, query, replace: true } : { name: loginRoute, query };
}

/**
 * 20261013-chenweihua：深链恢复（initAuthRoute）失败后的落地位置。
 *
 * 单独抽出来是为了不给 initRoute 继续加分支 —— 它的圈复杂度已经顶到 ESLint 上限，
 * 每加一个 `if` 都会让存量 lint 错误进一步恶化（基线 23，本次必须保持不增）。
 *
 * 未登录时（getToken() 为空）走 buildUnauthedRedirectLocation，从而尊重「全自定义」
 * 登录入口。**这条分支是「第一次访问站点首页」的必经路径**：首页是 auth route，
 * 未登录时解析成 not-found，深链恢复必然失败。
 * 已登录时保持原行为（跳内置登录页、保留登录态）。
 */
function deepLinkRecoveryFailedLocation(router: Router, to: RouteLocationNormalized): RouteLocationRaw {
  if (!getToken()) {
    return buildUnauthedRedirectLocation(router, to, {
      replace: true,
      loginQuery: { redirect: to.fullPath }
    });
  }
  return { name: 'login' as RouteKey, replace: true, query: { redirect: to.fullPath } };
}

/**
 * 20261029-chenweihua：已登录但 initAuthRoute 抛错后的落地位置（**死循环的直接修复**）。
 *
 * 原逻辑无条件返回 {name:'login'}，而「重定向到当前正在导航的目标」并不会终止导航，
 * vue-router 会带着新 query 再走一遍守卫 —— 于是在 /login 上每轮导航都要重新 await 一次
 * 必然失败的 initAuthRoute（authRouteInitPromise 在 finally 里被清空，每次导航都会重试）、
 * 再跳一次 /login，query 里的 redirect 逐轮叠加（实测地址栏长成
 * /login?pwd-login?redirect=/），登录页永远渲染不出来，控制台刷出上百条同样的红字。
 *
 * 修法就一句：目标本身就是登录落地页（内置 /login 族 或 自定义登录入口）时**放行**，
 * 让用户至少能看见登录页、能重新登录；其余场景保持原行为（跳登录页并带上 redirect）。
 *
 * 与 deepLinkRecoveryFailedLocation 同样抽成独立函数：initRoute 的圈复杂度已顶到
 * ESLint 上限（基线不得再增），这里加一个分支就等于往存量错误上再踩一脚。
 */
function loginFallbackLocation(to: RouteLocationNormalized): RouteLocationRaw | null {
  if (isUnauthedLandingPath(to)) return null;
  return { name: 'login' as RouteKey, replace: true, query: { redirect: to.fullPath } };
}

/**
 * 20261114-chenweihua：已登录但权限为空时的兜底补拉。
 * 场景：应用启动那一刻后端刚好重启/网络抖动，initUserInfo 返回 unavailable（按设计不清登录态），
 * 而 initAuthRoute 整个应用生命周期只执行一次 —— roles/permissions 会一直是空数组，
 * hasAuth 全判 false：页面能打开、列表也有数据，但所有「新增/编辑/删除」按钮都被权限门控隐藏。
 * 在导航时补拉，拿到权限后条件不再成立；10s 节流避免零权限账号频繁请求。
 * 单独抽成函数是为了不给 initRoute 增加分支（其圈复杂度已达 ESLint 上限）。
 */
const USER_INFO_RETRY_GAP_MS = 10_000;
let lastUserInfoRetryAt = 0;

async function refillUserPermissionsIfNeeded(authStore: ReturnType<typeof useAuthStore>) {
  if (authStore.userInfo.permissions.length > 0 || Date.now() - lastUserInfoRetryAt < USER_INFO_RETRY_GAP_MS) {
    return;
  }

  lastUserInfoRetryAt = Date.now();
  await authStore.initUserInfo();
}

/**
 * 20261120-chenweihua：not-found 深链重匹配从 initRoute 抽出（其圈复杂度超 ESLint 上限）。
 * 原块所有路径都 return，抽出后由调用方 `return rematchNotFoundRoute(...)` 承接，
 * ensureAuthRouteInit 的 await 时序、resolve 判定与回退位置逐字不变。
 */
async function rematchNotFoundRoute(
  router: Router,
  to: RouteLocationNormalized,
  routeStore: ReturnType<typeof useRouteStore>
): Promise<RouteLocationRaw | null> {
  const notFoundRoute: RouteKey = 'not-found';
  // 20261126-chenweihua：未登录时不进后台路由初始化。
  // not-found 在未登录场景通常来自「根路由 redirect 指向的 auth 路由尚未注册」（登录页冷启动 /
  // 访问 /）。此时 ensureAuthRouteInit 会因 sso_user 里残留的 userId 直接去拉用户菜单，
  // 而内存没有 token ⇒ 必然 401（登录页控制台噪音）。未登录本就没有动态路由可重匹配，
  // 交给未登录分支按白名单/登录入口处理即可；登录成功后 initAuthRoute 仍会正常执行菜单收敛。
  if (!getToken()) {
    return resolveUnauthedInitRouteLocation(router, to, routeStore);
  }
  if (!routeStore.isInitAuthRoute) {
    try {
      await ensureAuthRouteInit(routeStore);
    } catch (e) {
      console.error('[initAuthRoute] 深链恢复失败:', e);
      return deepLinkRecoveryFailedLocation(router, to);
    }
  }
  const resolved = router.resolve({
    path: to.path,
    query: to.query,
    hash: to.hash
  });
  if (resolved.name && resolved.name !== notFoundRoute) {
    return {
      path: to.fullPath,
      replace: true,
      query: to.query,
      hash: to.hash
    };
  }
  // builtin 已注册仍解析不到 → 真 404，不再死循环 rematch
  return null;
}

/**
 * 20261120-chenweihua：initRoute 的未登录分支抽出（降复杂度）。
 * 白名单放行（onRouteSwitchWhenNotLoggedIn + null）与自定义入口直达的判定顺序、短路语义不变。
 */
function resolveUnauthedInitRouteLocation(
  router: Router,
  to: RouteLocationNormalized,
  routeStore: ReturnType<typeof useRouteStore>
): RouteLocationRaw | null {
  // 20261120-chenweihua：isNotFoundRoute 改由 to.name 就地推导（与 initRoute 同口径），避免超出 max-params 上限
  const isNotFoundRoute = to.name === 'not-found';
  // 20261002-收紧访问控制：未登录仅放行白名单（登录页/错误页/SSO 回调/自定义登录入口），
  // 其余页面（包括仍标记 constant: true 的内部业务页、对外门户、设计器/预览等）一律跳登录入口。
  if (isPublicFreeAccessPath(to) && !isNotFoundRoute) {
    routeStore.onRouteSwitchWhenNotLoggedIn();
    return null;
  }

  // 20261013-chenweihua：配了「全自定义」就直接去管理员指定的路由，
  // 而不是先经过内置 /login（否则用户会看到一次多余的页面切换）。
  return buildUnauthedRedirectLocation(router, to);
}

async function initRoute(router: Router, to: RouteLocationNormalized): Promise<RouteLocationRaw | null> {
  const routeStore = useRouteStore();
  const authStore = useAuthStore();

  const notFoundRoute: RouteKey = 'not-found';
  const isNotFoundRoute = to.name === notFoundRoute;
  const designDeepLinkPath = typeof to.path === 'string' && isDesignDeepLinkPath(to.path);

  if (!routeStore.isInitConstantRoute) {
    await routeStore.initConstantRoute();

    const path = to.fullPath;
    const location: RouteLocationRaw = {
      path,
      replace: true,
      query: to.query,
      hash: to.hash
    };

    return location;
  }

  // 2026-09-14 / 09-15 chenweihua：有效 /design/editor*、/design/preview 偶发 404 的根因——
  // initAuthRoute→resetVueRoutes 会短暂拆掉 constant 里的设计路由，当前 URL 被打成 not-found；
  // 旧逻辑用「path 像设计页 + not-found.meta.constant」误判为可放行，于是停在 404；刷新后路由已装齐就正常。
  //
  // 20261010-chenweihua：把该修复从「设计页专用」 generalize 到**所有**路径。
  // 症状：应用内点击任何 URL（如 /okr/checkin/calendar）偶发 404，
  // 而同一 URL 回车/刷新却正常 —— 因为刷新走的是上面 isInitConstantRoute 分支的
  // `return location` 重新解析，click 走的是本分支，没有重新解析的机会。
  // 本仓库里凡是被 resetVueRoutes 拆过的路由都有这个窗口问题，
  // 按前缀枚举永远枚举不全（下次新增模块又会复发），故一律 rematch。
  // 20261120-chenweihua：not-found 重匹配整块抽成私有函数（initRoute 降复杂度），原块各路径均 return，语义不变
  if (isNotFoundRoute) {
    return rematchNotFoundRoute(router, to, routeStore);
  }

  const isLogin = Boolean(getToken());

  // 20261120-chenweihua：未登录分支抽成私有函数（initRoute 降复杂度），白名单放行/自定义入口直达顺序不变
  if (!isLogin) {
    return resolveUnauthedInitRouteLocation(router, to, routeStore);
  }

  // 登录态一确认就把目标视图 chunk 拉起来，与后面的权限补拉 / 菜单初始化重叠；
  // 放在所有阻塞 await 之前，避免「先等 HTTP、再取代码」的串行浪费。这里刻意不 await。
  prefetchTargetViewChunk(to.path);

  // 已登录但权限为空时补拉用户信息（详见 refillUserPermissionsIfNeeded 注释）
  await refillUserPermissionsIfNeeded(authStore);

  if (!routeStore.isInitAuthRoute) {
    // 2026-09-14/15 chenweihua：仅「真正命中」设计深链时后台初始化；排除 not-found 误判
    const isDesignDeepLinkHit = designDeepLinkPath && !isNotFoundRoute && Boolean(to.meta.constant);

    if (isDesignDeepLinkHit) {
      // 20261120-chenweihua：已有 .catch 兜底 rejection，去掉 void 前缀即满足 no-void；刻意不 await，保持后台初始化与放行并行的原时序
      ensureAuthRouteInit(routeStore).catch(e => {
        console.error('[initAuthRoute] 后台初始化失败:', e);
      });
      routeStore.onRouteSwitchWhenLoggedIn();
      return null;
    }

    // 走到这里说明必须阻塞等 initAuthRoute；
    // 目标 chunk 已在上方提前预取，此处只等鉴权，鉴权语义与放行条件不变。
    try {
      await ensureAuthRouteInit(routeStore);
    } catch (e) {
      console.error('[initAuthRoute] initAuthRoute 抛错，跳登录页（保留登录态）:', e);
      return loginFallbackLocation(to);
    }

    if (isNotFoundRoute && !routeStore.isInitAuthRoute) {
      return {
        name: 'login' as RouteKey,
        replace: true,
        query: { redirect: to.fullPath }
      };
    }

    if (isNotFoundRoute) {
      const rootRoute: RouteKey = 'root';
      const path = to.redirectedFrom?.name === rootRoute ? '/' : to.fullPath;
      return {
        path,
        replace: true,
        query: to.query,
        hash: to.hash
      };
    }
  }

  routeStore.onRouteSwitchWhenLoggedIn();

  if (!isNotFoundRoute) {
    return null;
  }

  const exist = await routeStore.getIsAuthRouteExist(to.path as RoutePath);
  const noPermissionRoute: RouteKey = '403';

  if (exist) {
    return { name: noPermissionRoute };
  }

  return null;
}

/** 并发导航共享同一 initAuthRoute，避免 design 后台初始化与后续跳转重复拉菜单 */
let authRouteInitPromise: Promise<void> | null = null;

function ensureAuthRouteInit(routeStore: ReturnType<typeof useRouteStore>): Promise<void> {
  if (routeStore.isInitAuthRoute) {
    return Promise.resolve();
  }
  if (!authRouteInitPromise) {
    authRouteInitPromise = routeStore.initAuthRoute().finally(() => {
      authRouteInitPromise = null;
    });
  }
  return authRouteInitPromise;
}

function handleRouteSwitch(to: RouteLocationNormalized, from: RouteLocationNormalized, next: NavigationGuardNext) {
  if (to.meta.href) {
    // 路由 meta 里的外链同样走协议白名单，避免配置 javascript: 时被直接执行
    safeOpenUrl(to.meta.href, '_blank');
    next({ path: from.fullPath, replace: true, query: from.query, hash: to.hash });
    return;
  }

  next();
}

function getRouteQueryOfLoginRoute(to: RouteLocationNormalized, routeHome: RouteKey) {
  const loginRoute: RouteKey = 'login';
  const redirect = to.fullPath;
  const [redirectPath, redirectQuery] = redirect.split('?');
  const redirectName = getRouteName(redirectPath as RoutePath);

  const isRedirectHome = routeHome === redirectName;
  const query: LocationQueryRaw = to.name !== loginRoute && !isRedirectHome ? { redirect } : {};

  if (isRedirectHome && redirectQuery) {
    query.redirect = `/?${redirectQuery}`;
  }

  return query;
}
