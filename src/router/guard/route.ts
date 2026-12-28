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
// 工作台配置与组件 chunk 并行预热：首帧要按配置决定卡片显隐，等到组件挂载才取会先闪一遍全量卡片
import { ensureWorkbenchConfig } from '@/views/wecom/components/workbench-config';

/**
 * 20261114：`?token=` 直传交接默认关闭（把 URL 令牌当会话可致会话固定）。
 * 历史 SSO center 可临时设 VITE_SSO_LEGACY_URL_TOKEN=Y，此时仍强制校验 pending state（见 ssoState.ts）。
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
 * 20261006-chenweihua：含 /studio/*，否则拿不到「后台初始化、立即放行」的快通道，
 * 必须阻塞等 initAuthRoute（getUserInfo + getRoutes + 默认菜单）才能拉预览数据。
 * design 前缀保留是为兼容旧分享链接。
 */
function isDesignDeepLinkPath(path: string): boolean {
  return isDesignEditorPath(path) || isDesignPreviewPath(path) || isStudioEditorPath(path) || isStudioPreviewPath(path);
}

/**
 * 20261002-收紧访问控制：未登录仅放行白名单（登录页 / 403 / 404 / 500 / SSO 回调页），
 * 其余页面（含仍标记 constant: true 的内部页）一律跳登录页。
 * 20261013-chenweihua：「全自定义」登录入口本身也必须放行，否则送到自定义路由后下一轮
 * 又因不在白名单被踢回登录页（刚跳过去又弹回来）；只认精确 pathname，不放开前缀。
 */
/**
 * 20261013-chenweihua：读取自定义登录入口（templateId=custom），刻意内联不 import：
 * 本仓 router 有已记录的 ESM 环（store → @/router → guard），守卫新增静态 import 会在
 * vitest SSR 下抛 `Cannot access '__vite_ssr_import_N__' before initialization`。
 * 与 customLoginEntryCore 的一致性由 tests/unit/utils/auth/custom-login-entry.test.ts 对拍保证。
 * 未配置 / 未启用 custom / 读失败一律返回空串 → 回退内置登录页。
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
 * 必须与 customLoginEntryCore.resolveForcedLoginTemplate 的 id 集合逐字一致
 * （对拍用例见 tests/unit/router/login-entry-paths.test.ts），这里只判「是不是强制样式」。
 */
const FORCED_LOGIN_STYLE_IDS = ['fallback', 'system', 'default', 'feishu', 'modern', 'darktech', 'minimal', 'gradient'];

/**
 * 20261014-chenweihua：地址栏是否显式要求某个内置登录样式。
 * 用 path 而非 to.name / to.params：冷启动首帧动态路由未注册，name 为 undefined、
 * params 为空，会退化成「没指定」而跟随配置跳去自定义登录页；path 不依赖注册状态。
 * 导出仅为测试对拍（tests/unit/router/guard/route.test.ts）。
 */
export function isExplicitLoginStylePath(path: unknown): boolean {
  if (typeof path !== 'string' || !path.startsWith('/login/')) return false;
  const id = path.slice('/login/'.length).split(/[?#]/)[0].replace(/\/+$/, '');
  return Boolean(id) && FORCED_LOGIN_STYLE_IDS.includes(id);
}

/**
 * 20261014-chenweihua：本页是否「此刻没有会话也照样该进」的落地页 ——
 * 内置登录页族（`/login`、`/login/<module>`）或自定义登录入口。
 * 静默续期（ensureSessionToken）必须跳过它们：在那里换发必然失败并弹「登录状态已失效」。
 */
function isUnauthedLandingPath(to: RouteLocationNormalized): boolean {
  if (to.name === 'login' || isLoginPagePath(to.path)) return true;
  return isCustomLoginPathnameMatch(readCustomLoginEntryFromStorage(), to.path);
}

/**
 * 取「可直接用于跳转」的自定义登录入口；解析不到路由则回退内置登录页。
 * router.resolve 校验是防死循环的最后一道闸：管理员可能填一个已被删除、
 * 或需要登录才能注册的动态路由，跳过去会被守卫再踢回来。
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
 * 20261102-外部匿名发起页（流程定义勾选「外部使用」后发布的新建流程 URL）。
 * 只认这一条精确 path、不放前缀：`/workflow/workflow/external` 是需登录的外部任务首页。
 * 按 path 判定而非 name/meta.constant：首帧 to.name 可能为 undefined，且 20261002 起
 * meta.constant 不再作为免登录依据；真正准入在后端 ExternalUseController 的 @SaIgnore 端点。
 */
const ANON_EXTERNAL_START_PATH = '/workflow/workflow/external/start';

/**
 * 20261111-chenweihua：文件「外部免登录分享」落地页 `/filemanager/share/{shareCode}`。
 * 带路径参数只能按前缀放行，前缀之后只可能是分享码，不会顺带放开其它页面。
 * 准入全在后端（FeFileManagerController 三个 @SaIgnore 端点 + FeFileAuthShareService#checkAnonShare），
 * 前端只解决「不被守卫踢去登录页」。
 */
const ANON_FILE_SHARE_PATH_PREFIX = '/filemanager/share/';

/**
 * 20261116-chenweihua：数据查询系统对外公开查询页 `/dq/{accessCode}`。
 * 带路径参数只能按前缀放行，前缀之后只可能是 8 位随机短码。
 * 准入全在后端 DataQueryOpenController 两个 @SaIgnore 端点；与 /partner、/indicator 不同，
 * 这条不受 import.meta.env.DEV 限制 —— 它是真实对外功能，不是演示层。
 */
const ANON_DATA_QUERY_PATH_PREFIX = '/dq/';

/**
 * 20261215-chenweihua：表单附件「扫码上传」手机端落地页 `/form-create/scan-upload`。
 * 不带路径参数（令牌在 query 里），按精确 path 放行即可，不放开 `/form-create` 前缀 ——
 * 设计器 `/form-create/designer` 等页面仍然必须登录。
 * 准入全在后端：令牌只能上传、读不到任何文件；前端只解决「不被守卫踢去登录页」。
 */
const ANON_FORM_SCAN_UPLOAD_PATH = '/form-create/scan-upload';

function isPublicFreeAccessPath(to: RouteLocationNormalized): boolean {
  const publicFreeAccessNames: RouteKey[] = ['login', '403', '404', '500', 'social-callback'];
  if (publicFreeAccessNames.includes(to.name as RouteKey)) return true;

  if (to.path === ANON_EXTERNAL_START_PATH) return true;

  // 20261111-chenweihua：文件外部免登录分享落地页
  if (to.path.startsWith(ANON_FILE_SHARE_PATH_PREFIX)) return true;

  // 20261116-chenweihua：数据查询系统对外公开查询页（生产同样放行）
  if (to.path.startsWith(ANON_DATA_QUERY_PATH_PREFIX)) return true;

  // 20261215-chenweihua：表单附件扫码上传手机页（精确 path，令牌在 query 里）
  if (to.path === ANON_FORM_SCAN_UPLOAD_PATH) return true;

  // 20261113-chenweihua：伙伴管理静态演示层仅 dev 免登录（纯虚构静态数据、不调任何后端接口）；
  // 生产构建不放行，后端落地后随演示路由一并移除。
  if (import.meta.env.DEV && to.path.startsWith('/partner')) return true;

  // 20261218-chenweihua：会议中心静态演示层仅 dev 免登录（本地演示数据、不调任何后端接口）；
  // 生产构建不放行，后端落地、接口接入后随演示层一并移除此豁免。
  if (import.meta.env.DEV && (to.path.startsWith('/meeting-center') || to.path.startsWith('/meeting-signin')))
    return true;

  // 20261219-chenweihua：设备/资产管理静态演示层仅 dev 免登录（纯静态演示数据、不调任何后端接口）；
  // 生产构建不放行，后端落地、菜单与权限下发后随演示层一并移除此豁免。
  if (import.meta.env.DEV && to.path.startsWith('/asset')) return true;

  // 20261225-chenweihua：内控审计子系统（/audit）dev 免登录评审放行；演示态走本地内存库，
  // 生产构建不放行，正式上线由 sys_menu 下发菜单与 audit:* 权限位后移除此条。
  if (import.meta.env.DEV && (to.path === '/audit' || to.path.startsWith('/audit/'))) return true;

  // 20261228-chenweihua：预约服务子系统（/reservation）dev 免登录评审放行；演示态走本地内存库，
  // 生产构建不放行，正式上线由 sys_menu 下发菜单与 reservation:* 权限位后移除此条。
  if (import.meta.env.DEV && (to.path === '/reservation' || to.path.startsWith('/reservation/'))) return true;

  // 20261123-chenweihua：CRM 客户管理演示评审 dev 免登录（与 /partner 同一临时层），只读本地静态数据；
  // 生产构建不放行，正式上线改走后台后删除本条。
  if (import.meta.env.DEV && (to.path === '/crm' || to.path.startsWith('/crm/'))) return true;

  // 20261115-chenweihua：考试管理系统静态演示层仅 dev 免登录（虚构静态数据、不调后端）；生产构建不放行。
  if (import.meta.env.DEV && to.path.startsWith('/exam')) return true;

  // 20261115-mavis：采购网站门户（对外顶级 /procurement）静态演示层，仅 dev 免登录，便于评审访客态。
  // 生产构建不放行；对外正式上线需另立白名单条目与接口级鉴权。
  if (import.meta.env.DEV && to.path.startsWith('/procurement')) return true;

  // 20261115-mavis：指标在线动态监测（/indicator）静态演示层，仅 dev 免登录（数据源为演示数据）。
  // 生产构建不放行；后端落地、接口接入后随演示层一并移除此豁免。
  if (import.meta.env.DEV && to.path.startsWith('/indicator')) return true;

  // 20261014-chenweihua：显式敲 /login/<内置样式>（含 /login/fallback）时必须认得这是免登录登录页 ——
  // 首帧 to.name 可能还是 undefined，否则会被送进 buildUnauthedRedirectLocation 跳去自定义登录页。
  if (isExplicitLoginStylePath(to.path)) return true;

  const customEntry = readCustomLoginEntryFromStorage();
  return isCustomLoginPathnameMatch(customEntry, to.path);
}

/**
 * 冷启动并行预取：在等 ensureAuthRouteInit 之前先把目标视图 chunk 拉起来，省掉一轮 RTT。
 * 不跳过任何鉴权步骤（放行条件、放行时机、失败跳转全部不变），只是让网络请求与模块解析提前。
 * 20261120-chenweihua：/wecom/workbench 直接预热 wecom-workbench.vue 本体（壳页只有几行）。
 * 别名路径必须与 router/elegant/imports.ts、extended-views.ts 逐字一致才能复用同一 chunk。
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
    // 配置与 chunk 同时起飞，等权限/菜单那串 await 走完通常已就绪；组件侧复用同一请求不重复发
    ensureWorkbenchConfig().catch(() => undefined);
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
 * 从 URL 上取回 SSO 交接的登录态。SSO Center 只能用 ?token= 递令牌（跨应用跳转没有别的通道），
 * 因此这里是全站唯一允许令牌出现在 URL 的地方，读完立刻 replaceState 抹掉。
 * 兄弟应用勿依赖 localStorage 的 sso_token（本应用不写）；同源可走 POST /auth/refresh
 * 由 HttpOnly cookie 换新令牌（见 utils/auth/tokenStore.ts）。
 */
/**
 * 20261113-chenweihua：一次性票据交换。?ticket= 由 /sso/exchangeTicket 原子消费换
 * access_token + refresh cookie，令牌不再经 URL 传递。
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
  // 20261008-fix：必须读 to.query —— vue-router 在导航确认后才更新地址栏，守卫执行期间
  // window.location 还是上一页 URL，SPA push 与冷启动第二轮导航下永远读不到 token。
  const q = to.query;

  // 一次性票据路径（推荐）；令牌不经 URL 传递
  if (typeof q.ticket === 'string' && q.ticket) {
    return exchangeSsoTicket(q);
  }

  // 20261114：未显式开启时拒绝 URL 直传令牌；必须立刻抹掉地址栏上的 token，
  // 否则它会留在历史记录 / Referer / 网关日志里。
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

  // 20261112-chenweihua：本浏览器发起过 SSO 跳转时校验 state 防登录 CSRF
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
    // 20261020-chenweihua：本路径没走过 /auth/login，浏览器里没有 HttpOnly 的 refresh cookie ——
    // 补发一张，否则页面刷新后 access token 丢失、冷启动探测 /auth/refresh 必然 401；失败静默。
    establishRefreshCredential();
    // sso_* 只保存登录方式等非凭据信息，供跨应用识别
    localStorage.setItem('sso_user', userStr);
    localStorage.setItem('sso_backend', backend || 'srjeeping');
    localStorage.setItem('login_type', 'sso');
    localStorage.setItem('login_app_id', loginAppId || 'sso-center');

    // 令牌已入内存，地址栏上的副本必须立刻抹掉：URL 会进浏览历史、Referer 与网关访问日志
    stripTokenFromUrl();

    authStore.token = token;
    authStore.userInfo.user = {
      userId: user.userId,
      username: user.username,
      name: user.name,
      avatar: user.avatar
    } as any;
    // 20261112-chenweihua：roles/perms 不取自 URL（攻击者可控输入，采纳等于前端权限注入）；
    // 权限以后端 getUserInfo 为唯一权威来源，由 initAuthRoute → initUserInfo 填充
    authStore.userInfo.roles = [];
    authStore.userInfo.permissions = [];

    return true;
  } catch (e) {
    console.error('[SSO] 从 URL 解析 SSO 登录数据失败:', e);
    return false;
  }
}

/** 抹掉地址栏上的令牌参数；replaceState 不新增历史记录，后退按钮也翻不出带令牌的 URL */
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
 * 与 stripTokenFromUrl 配合，保证携带 token 的 URL 只存在一次导航，后续不留副本。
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

/** 用缓存的 SSO 用户资料补齐 store；只补资料不补令牌（令牌在内存里，或靠 refresh cookie 换发） */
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
    // 20261112-chenweihua：不回填 roles/perms —— sso_user 的 roles 源自 URL 交接参数
    // （攻击者可控），回填等于权限注入；唯一权威来源是后端 getUserInfo（initUserInfo）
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
 * 20261120-chenweihua：IM 深链归一化（主回调圈复杂度超 ESLint 上限，抽出降复杂度）。
 * 返回 true 表示已调用 next，调用方须立即 return；未命中返回 false 交回主回调。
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
  // 20261113-chenweihua：一次性票据交接路径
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
 * 20261120-chenweihua：未登录冷启动解析「全自定义」登录入口（从主回调抽出降复杂度）。
 * 调用点必须早于静默续期与 initRoute，顺序反了会把自定义登录页首帧误判成受保护页。
 */
async function resolveCustomLoginEntryIfCold(to: RouteLocationNormalized): Promise<void> {
  // 20261013-chenweihua：未登录时解析「全自定义」登录入口。
  // 必须早于 initRoute（否则新设备 / 清缓存用户被判「不在白名单」，先闪默认登录页再跳走），
  // 也必须早于静默续期（顺序反了会在自定义登录页打一次必然失败的 refresh 并糊住页面）。
  // 已经站在登录页上时不回源：/login/fallback 这条逃生通道不能依赖任何配置与后端。
  if (!getToken() && !isUnauthedLandingPath(to)) {
    // 本地缓存命中时不发请求；未命中（换浏览器 / 新设备 / 清过缓存）回源一次未鉴权接口并写回本地。
    // 必须动态 import：守卫不能静态连到 API 链（本仓已记录的 ESM 环，见 router/routes/builtin.ts）；
    // 失败一律吞掉，按「未启用 custom」回退内置登录页，不会因这次附加读取把用户卡在导航上。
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

    // 刷新后内存 token 已丢失，先用 refresh cookie 静默换一个。
    // 20261008/20261009-chenweihua：登录页不静默续期（会拿到「登录状态已失效」错误日志噪音），
    // 且判据用 path 而非 to.name（首帧动态路由未注册时 name 为 undefined）。
    // 20261014-chenweihua：判据统一收敛到 isUnauthedLandingPath，同时覆盖 /login/<module> 与自定义登录入口。
    await bootstrapSessionIfMissing(to);
    restoreSSOUserInfo();

    // 20261014-chenweihua：登录落地页（显式样式登录页 / 自定义登录入口）直接渲染，
    // 不进 initRoute：它只看 getToken()，令牌陈旧（后端重启 / 换发失败）时会拉菜单拿 401
    // 并清掉登录态，把用户要看的登录页糊住；/login/fallback 逃生通道尤须如此。
    // 必须早于 initRoute，根因见 proceedLoginLandingPage 注释。
    if (await proceedLoginLandingPage(to, router, next)) {
      return;
    }

    let location: RouteLocationRaw | null = null;
    try {
      location = await initRoute(router, to);
    } catch (e) {
      // 20261009-chenweihua：initRoute 抛错只说明路由初始化没完成，不代表凭据失效
      // （网络抖动 / 后端重启同样会冒到这里）。因此只跳登录页、不清登录态，
      // 令牌仍在，用户刷新或重新导航时可自行恢复。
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
      // 20261013/20261014-chenweihua：整块抽成函数，避免守卫主函数圈复杂度继续上升。
      // 20261129：resolve 返回 undefined 表示「无需重定向」，此时要走 next() 空参重载
      const loginPageTarget = resolveLoggedInOnLoginPageLocation(to);
      if (loginPageTarget) next(loginPageTarget);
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
 * 20261119-chenweihua：没有会话时先补会话（开发免登录 → 静默续期）。
 * 顺序不可颠倒：没登录过的人没有 refresh cookie，直接换发必然 401 并弹「登录状态已失效」。
 * dev 免登录只调真实 /auth/login，生产构建因 import.meta.env.DEV 编译期为假整段移除；
 * 用动态 import 而非静态是为了避开本仓已记录的 ESM 环（见 customLoginEntry 注释）。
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
 * 20261014-chenweihua：本页是否「登录落地页」—— 显式样式登录页或自定义登录入口。
 * 与 isUnauthedLandingPath 的区别：后者还含 `/login` 本身，它在已登录时要走「回首页」老逻辑。
 */
function isLoginLandingPage(to: RouteLocationNormalized): boolean {
  return isExplicitLoginStylePath(to.path) || isCustomLoginPathnameMatch(readCustomLoginEntryFromStorage(), to.path);
}

/**
 * 20261014-chenweihua：登录落地页放行 + 未登录直达自定义登录入口的统一 async 出口。
 * 1) 登录落地页原地渲染、不进 initRoute（令牌陈旧时 initRoute 会拉菜单拿 401 并清登录态）。
 * 2) 未登录且配了「全自定义」时直达该路由：必须早于 initRoute，并先补 constant 路由（幂等），
 *    否则 initAuthRoute 抛错后 router.resolve 校验失败，用户会先看到一次内置 /login。
 * 返回 true 表示已调用过 next()，调用方必须立即 return（避免二次 next）。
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
    // 未登录时顺带通知 route store 切到「未登录」态（与 initRoute 里
    // isPublicFreeAccessPath → onRouteSwitchWhenNotLoggedIn 的行为一致）；
    // 有令牌时不碰 store：用户只是来看一眼登录页，不该因一次导航清掉菜单 / 页签状态。
    if (!getToken()) {
      routeStore.onRouteSwitchWhenNotLoggedIn();
    }
    next();
    return true;
  }

  if (getToken()) return false;

  // 403 / 404 / 500 / SSO 回调页保持原样放行；只把「内置登录页本身」也纳入直达范围
  // —— 用户明确要求访问 /login、/ 时按配置走，不再渲染一次内置登录页。
  // SSO 回调页尤其不能被弹走，否则登录回不来。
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
 * 已登录状态下访问 /login（或其模块子路由）时的去向：带 ?redirect= 就回该地址，否则回首页。
 * 20261012：必须拆成 path/query/hash 三个字段传，vue-router 的对象位置参数会丢弃 path
 * 里内嵌的查询串，否则 /login?redirect=/wecom/workbench?_nav=1 登录后落到裸路径（全屏无菜单）。
 * 20261014-chenweihua：显式样式登录页返回 undefined 表示原地渲染（兜底，正常路径主函数已提前放行）。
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

  // 20261016 安全修复：redirect 必须是站内相对路径（CWE-601 开放重定向）。
  // 白名单收敛到「/ 开头且非 //」，避免 ?redirect=https://evil.com 或协议相对地址 //evil.com 跳出站点。
  // 不依赖 vue-router 对外链 path 的解析行为。
  if (!finalRedirect.startsWith('/') || finalRedirect.startsWith('//')) {
    return { name: rootRoute };
  }

  const { path, query, hash } = splitRedirectLocation(finalRedirect);
  return { path, query, hash, replace: true };
}

/**
 * 20261013-chenweihua：构造「未登录时的落地位置」。
 * 管理员配了「全自定义」且路由可解析时直接返回该路由，避免先渲染内置 /login 再跳走；
 * 未配置 / 非法 / 解析不到则回退内置 /login。custom → 自身的死循环防护由两处保证：
 * isPublicFreeAccessPath 把入口加入免登录白名单，pickCustomLoginEntry 用 router.resolve 校验。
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
 * 20261013-chenweihua：深链恢复（initAuthRoute）失败后的落地位置（抽出以不给 initRoute 加分支）。
 * 未登录时走 buildUnauthedRedirectLocation，从而尊重「全自定义」登录入口 ——
 * 这是首次访问站点首页的必经路径（首页是 auth route，未登录解析成 not-found）。
 * 已登录时跳内置登录页、保留登录态。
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
 * 20261029-chenweihua：已登录但 initAuthRoute 抛错后的落地位置，返回 null 表示放行。
 * 无条件返回 {name:'login'} 不会终止导航：vue-router 会带新 query 再走一遍守卫，于是每轮都
 * 重试必然失败的 initAuthRoute（authRouteInitPromise 在 finally 里清空），跳一次 /login、
 * redirect 逐轮叠加，登录页永远渲染不出来。
 * 因此目标本身是登录落地页（内置 /login 族或自定义登录入口）时放行，其余保持跳登录页。
 */
function loginFallbackLocation(to: RouteLocationNormalized): RouteLocationRaw | null {
  if (isUnauthedLandingPath(to)) return null;
  return { name: 'login' as RouteKey, replace: true, query: { redirect: to.fullPath } };
}

/**
 * 20261114-chenweihua：已登录但权限为空时的兜底补拉（10s 节流，避免零权限账号频繁请求）。
 * initAuthRoute 全生命周期只执行一次，启动时后端重启 / 网络抖动导致 initUserInfo 返回
 * unavailable（不清登录态）后，roles/permissions 会一直是空数组，所有增删改按钮被权限门控隐藏。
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
 * 20261120-chenweihua：not-found 深链重匹配（从 initRoute 抽出，其圈复杂度超 ESLint 上限）。
 * ensureAuthRouteInit 的 await 时序、resolve 判定与回退位置保持不变。
 */
async function rematchNotFoundRoute(
  router: Router,
  to: RouteLocationNormalized,
  routeStore: ReturnType<typeof useRouteStore>
): Promise<RouteLocationRaw | null> {
  const notFoundRoute: RouteKey = 'not-found';
  // 20261126-chenweihua：未登录时不进后台路由初始化。not-found 在未登录场景多来自根路由
  // redirect 指向的 auth 路由尚未注册，此时 ensureAuthRouteInit 会因 sso_user 里残留的 userId
  // 直接拉菜单，而内存没有 token ⇒ 必然 401（登录页控制台噪音）。
  // 未登录本就没有动态路由可重匹配，交给未登录分支处理即可；登录后 initAuthRoute 仍会收敛菜单。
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

  // 20261010-chenweihua：不以「path 像设计页」判放行，一律 rematch —— initAuthRoute →
  // resetVueRoutes 会短暂拆掉 constant 路由，当前 URL 被打成 not-found，表现为应用内点击
  // 偶发 404 而刷新正常（刷新走上面 isInitConstantRoute 分支重新解析）。
  // 按前缀枚举永远枚举不全（新增模块又会复发）。
  // 20261120-chenweihua：重匹配整块抽成 rematchNotFoundRoute（initRoute 降复杂度）。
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
      if (isStudioPreviewPath(to.path)) {
        // 20261214：只读预览深链只要「有没有会话」，不要菜单与动态路由。
        // 原来这里后台跑完整 initAuthRoute（getUserInfo + getRoutes + 默认菜单 + 动态路由注册），
        // 实测预览页因此白发 3 个请求并把整套路由表注册了一遍 —— 预览页一个菜单都用不到。
        // 只补用户信息：保住 authStore.isLogin（token 定时续期依赖它），
        // 之后若在本标签内跳到普通页面，守卫会因 isInitAuthRoute 仍为 false 正常补做完整初始化。
        if (!authStore.userInfo.user?.userId) {
          authStore.initUserInfo().catch(e => {
            console.error('[initUserInfo] 预览深链后台初始化失败:', e);
          });
        }
      } else {
        // 20261120-chenweihua：已有 .catch 兜底 rejection，去掉 void 前缀即满足 no-void；刻意不 await，保持后台初始化与放行并行的原时序
        ensureAuthRouteInit(routeStore).catch(e => {
          console.error('[initAuthRoute] 后台初始化失败:', e);
        });
      }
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
