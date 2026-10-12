import type {
  LocationQueryRaw,
  NavigationGuardNext,
  RouteLocationNormalized,
  RouteLocationRaw,
  Router
} from 'vue-router';
import type { RouteKey, RoutePath } from '@elegant-router/types';
import { useAuthStore } from '@/store/modules/auth';
import { useRouteStore } from '@/store/modules/route';
import { getToken, setToken } from '@/store/modules/auth/shared';
import { splitRedirectLocation } from '@/hooks/common/router';
import { ensureSessionToken } from '@/utils/auth/tokenStore';
import { safeOpenUrl } from '@/utils/safeUrl';
import { getRouteName } from '@/router/elegant/transform';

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
 */
function isPublicFreeAccessPath(to: RouteLocationNormalized): boolean {
  const publicFreeAccessNames: RouteKey[] = ['login', '403', '404', '500', 'social-callback'];
  return publicFreeAccessNames.includes(to.name as RouteKey);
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
 * 为什么能命中同一份代码：这里写的别名路径与 router/elegant/imports.ts 里
 * studio_editor / studio_preview 指向的是同一个模块 id。dev 下同一个 URL 请求复用一次转译结果，
 * prod 下 Rollup 解析到同一个 chunk，不会额外多打一份包。
 */
function prefetchStudioViewChunk(path: unknown): void {
  if (typeof path !== 'string') return;

  if (isStudioEditorPath(path)) {
    import('@/views/studio/editor/index.vue').catch(() => undefined);
    return;
  }
  if (isStudioPreviewPath(path)) {
    import('@/views/studio/preview/index.vue').catch(() => undefined);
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
function restoreSSOLoginFromUrl(to: RouteLocationNormalized): boolean {
  // 20261008-fix：必须从 to.query 读取，不能用 window.location.search——
  // vue-router 是在导航确认成功后才更新地址栏，守卫执行期间 location 还是上一页的 URL，
  // 导致 SPA push（含整页冷启动的第二轮导航）永远读不到 token，SSO 登录态恢复被静默跳过。
  const q = to.query;
  const token = typeof q.token === 'string' ? q.token : '';
  const userStr = typeof q.user === 'string' ? q.user : '';
  const backend = (typeof q.backend === 'string' ? q.backend : null) as 'srjeeping' | 'ruoyi' | null;
  const loginAppId = typeof q.loginAppId === 'string' ? q.loginAppId : '';

  if (!token || !userStr) return false;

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
    authStore.userInfo.roles = Array.isArray(user.roles) ? user.roles : [];
    authStore.userInfo.permissions = Array.isArray(user.perms) ? user.perms : [];

    console.log(`[SSO] 从 URL 参数恢复登录成功，backend: ${backend}, user: ${user.username}`);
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
    ['token', 'user', 'backend', 'loginAppId'].forEach(key => url.searchParams.delete(key));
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
  const ssoKeys = ['token', 'user', 'backend', 'loginAppId'];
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
    if (!authStore.userInfo.roles?.length) {
      authStore.userInfo.roles = Array.isArray(ssoUser.roles) ? ssoUser.roles : [];
    }
    if (!authStore.userInfo.permissions?.length) {
      authStore.userInfo.permissions = Array.isArray(ssoUser.perms) ? ssoUser.perms : [];
    }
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

export function createRouteGuard(router: Router) {
  router.beforeEach(async (to, from, next) => {
    // IM 深链归一化：自定义协议 / ?im= / 非 wecom 路径上的 sessionId → /wecom
    try {
      const { parseImDeepLink, parseImDeepLinkFromLocation } =
        await import('@/views/_business/im/im/utils/im-deeplink');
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
          return;
        }
      }
    } catch {
      /* ignore deeplink errors */
    }

    {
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
        return;
      }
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
      return;
    }

    // 20261008-fix：SSO 交接参数必须从 to.query 读取（守卫执行阶段地址栏尚未更新，
    // window.location.search 仍是上一页 URL，在 SPA push / 冷启动第二轮导航下永远读不到 token）
    const q = to.query;
    const hasTokenParam = typeof q.token === 'string' && q.token.length > 0;
    const hasUserParam = typeof q.user === 'string' && q.user.length > 0;

    if (hasTokenParam && hasUserParam) {
      const routeStore = useRouteStore();
      if (!routeStore.isInitConstantRoute) {
        await routeStore.initConstantRoute();
      }
      // 无论是否冷启动，都先恢复 SSO 登录态：令牌入内存 + 写入 sso_user 等非凭据信息
      restoreSSOLoginFromUrl(to);
      if (to.name === 'login') {
        next();
        return;
      }
      // 剥离交接参数后再进入下一轮守卫（干净 URL），避免凭据残留在地址栏 / 浏览历史
      next({
        path: to.path,
        query: stripSSOQuery(to.query),
        hash: to.hash,
        replace: true
      });
      return;
    }

    // 刷新页面后内存里的 token 已丢失，先用 refresh cookie 静默换一个
    // 20261008-chenweihua：导航到登录页时不静默续期，避免登出后被路由守卫拉回工作台
    // 20261009-chenweihua：判据补 path。登录页的语义就是「此刻没有会话」，
    // 在那里换发必然拿到 code=500「登录状态已失效」，打出来的错误日志纯属噪音。
    // 光看 name 不够稳：初次导航时动态路由可能尚未注册，to.name 会解析成 undefined，
    // `undefined !== 'login'` 为真 ⇒ 登录页照样触发换发。path 不依赖路由是否注册。
    if (to.path !== '/login' && to.name !== 'login' && !getToken()) {
      await ensureSessionToken();
    }
    restoreSSOUserInfo();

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
      next({
        name: 'login' as RouteKey,
        query: { redirect: to.fullPath },
        replace: true
      });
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

    const rootRoute: RouteKey = 'root';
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
      const redirect = to.query?.redirect as string;
      if (redirect) {
        let finalRedirect: string;
        try {
          finalRedirect = decodeURIComponent(redirect);
        } catch {
          finalRedirect = redirect;
        }
        finalRedirect = finalRedirect.startsWith('/#') ? finalRedirect.substring(2) : finalRedirect;
        // 20261012-修复「登录后落地丢失 ?_nav=1」：vue-router 的对象位置参数会丢弃
        // path 字符串里内嵌的查询串（resolve() 只回填 parseURL().path），
        // 必须拆成 path/query/hash 三个字段再传，否则从
        // /login?redirect=/wecom/workbench?_nav=1 登录后会落到裸路径（全屏无菜单）。
        const { path, query, hash } = splitRedirectLocation(finalRedirect);
        next({ path, query, hash, replace: true });
      } else {
        next({ name: rootRoute });
      }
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
      next({ name: loginRoute, query: { redirect: to.fullPath } });
      return;
    }

    if (!hasAuth || !hasPerm) {
      next({ name: noAuthorizationRoute });
      return;
    }

    handleRouteSwitch(to, from, next);
  });
}

async function initRoute(router: Router, to: RouteLocationNormalized): Promise<RouteLocationRaw | null> {
  const routeStore = useRouteStore();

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
  if (isNotFoundRoute) {
    if (!routeStore.isInitAuthRoute) {
      try {
        await ensureAuthRouteInit(routeStore);
      } catch (e) {
        console.error('[initAuthRoute] 深链恢复失败:', e);
        return {
          name: 'login' as RouteKey,
          replace: true,
          query: { redirect: to.fullPath }
        };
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

  const isLogin = Boolean(getToken());

  if (!isLogin) {
    // 20261002-收紧访问控制：未登录仅放行白名单（登录页/错误页/SSO 回调），
    // 其余页面（包括仍标记 constant: true 的内部业务页、对外门户、设计器/预览等）一律跳登录页。
    if (isPublicFreeAccessPath(to) && !isNotFoundRoute) {
      routeStore.onRouteSwitchWhenNotLoggedIn();
      return null;
    }

    const loginRoute: RouteKey = 'login';
    const query = getRouteQueryOfLoginRoute(to, routeStore.routeHome);
    return { name: loginRoute, query };
  }

  if (!routeStore.isInitAuthRoute) {
    // 2026-09-14/15 chenweihua：仅「真正命中」设计深链时后台初始化；排除 not-found 误判
    const isDesignDeepLinkHit = designDeepLinkPath && !isNotFoundRoute && Boolean(to.meta.constant);

    if (isDesignDeepLinkHit) {
      void ensureAuthRouteInit(routeStore).catch(e => {
        console.error('[initAuthRoute] 后台初始化失败:', e);
      });
      routeStore.onRouteSwitchWhenLoggedIn();
      return null;
    }

    // 走到这里说明必须阻塞等 initAuthRoute。趁这段等待把目标视图 chunk 并行下载掉，
    // 避免「先等一轮 HTTP 回来、再开始取代码」的串行浪费。这里刻意不 await，让它与下面的等待重叠。
    prefetchStudioViewChunk(to.path);

    try {
      await ensureAuthRouteInit(routeStore);
    } catch (e) {
      console.error('[initAuthRoute] initAuthRoute 抛错，跳登录页（保留登录态）:', e);
      return {
        name: 'login' as RouteKey,
        replace: true,
        query: { redirect: to.fullPath }
      };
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
