import { useRouter } from 'vue-router';
import type { RouteLocationRaw } from 'vue-router';
import type { RouteKey } from '@elegant-router/types';
import { router as globalRouter } from '@/router';
// 登录后默认首页就是工作台：配置与组件 chunk 一起预热，进首页首帧即为最终卡片布局
import { ensureWorkbenchConfig } from '@/views/wecom/components/workbench-config';

/**
 * 把「路径?查询#hash」形式的跳转字符串拆成 vue-router 对象位置的三个字段。
 *
 * 20261012-新增：vue-router 的对象位置参数只回填 parseURL() 解析出的 path，
 * path 字符串里内嵌的查询串会被静默丢弃（见 vue-router resolve()：
 * `matcherLocation = assign({}, rawLocation, { path: parseURL(...).path })`，
 * 解析出的 query 没有回填）。因此 `routerPush({ path: '/wecom/workbench?_nav=1' })`
 * 会落到裸路径 `/wecom/workbench`，BaseLayout 按双模式规则判全屏，
 * 菜单/侧栏/页签全部消失（用户观感：「登录后菜单空白」）。
 *
 * 用法：routerPush(splitRedirectLocation('/wecom/workbench?_nav=1'))
 *      ⇒ { path: '/wecom/workbench', query: { _nav: '1' } }
 */
export function splitRedirectLocation(redirect: string): {
  path: string;
  query: Record<string, string>;
  hash?: string;
} {
  const hashPos = redirect.indexOf('#');
  const pathWithQuery = hashPos >= 0 ? redirect.slice(0, hashPos) : redirect;
  const hash = hashPos >= 0 ? redirect.slice(hashPos) : undefined;

  const qIdx = pathWithQuery.indexOf('?');
  const path = qIdx >= 0 ? pathWithQuery.slice(0, qIdx) : pathWithQuery;
  const search = qIdx >= 0 ? pathWithQuery.slice(qIdx + 1) : '';

  const query: Record<string, string> = {};
  if (search) {
    new URLSearchParams(search).forEach((value, key) => {
      query[key] = value;
    });
  }

  return { path, query, hash };
}

/**
 * Router push
 *
 * Jump to the specified route, it can replace function router.push
 *
 * @param inSetup Whether is in vue script setup
 */
export function useRouterPush(inSetup = true) {
  const router = inSetup ? useRouter() : globalRouter;
  const route = globalRouter.currentRoute;

  const routerPush = router.push;

  const routerBack = router.back;

  async function routerPushByKey(key: RouteKey, options?: App.Global.RouterPushOptions) {
    const { query, params } = options || {};

    const routeLocation: RouteLocationRaw = {
      name: key
    };

    if (Object.keys(query || {}).length) {
      routeLocation.query = query;
    }

    if (Object.keys(params || {}).length) {
      routeLocation.params = params;
    }

    return routerPush(routeLocation);
  }

  function routerPushByKeyWithMetaQuery(key: RouteKey) {
    const allRoutes = router.getRoutes();
    const meta = allRoutes.find(item => item.name === key)?.meta || null;

    const query: Record<string, string> = {};

    meta?.query?.forEach(item => {
      query[item.key] = item.value;
    });

    return routerPushByKey(key, { query });
  }

  async function toHome() {
    return routerPushByKey('root');
  }

  /**
   * Navigate to login page
   *
   * 20261013-chenweihua：登录页设置支持「全自定义」—— 管理员可指定任意站内路由
   * 作为未登录落地页（如 Studio 搭出来的登录页）。配置生效时这里直接跳该路由，
   * 不经过内置 /login，避免「先闪一下默认登录页再跳走」的过渡。
   * 未配置 / 配置非法 / 路由已失效时回退内置登录页，行为与改动前一致。
   *
   * @param loginModule The login module
   * @param redirectUrl The redirect url, if not specified, it will be the current route fullPath
   */
  async function toLogin(loginModule?: UnionKey.LoginModule, redirectUrl?: string) {
    // 动态 import：把 customLoginEntry 挡在钩子的静态依赖图之外，
    // 它的回源分支又只动态依赖 API 层，避免守卫/钩子与 API 形成新的环。
    const { pickCustomLoginEntry } = await import('@/utils/auth/customLoginEntry');
    const customEntry = pickCustomLoginEntry(router);
    if (customEntry) {
      const { path, query, hash } = splitRedirectLocation(customEntry);
      return routerPush({ path, query, hash, replace: true });
    }

    const module = loginModule || 'pwd-login';

    const options: App.Global.RouterPushOptions = {
      params: {
        module
      }
    };

    const redirect = redirectUrl || route.value.fullPath;

    options.query = {
      redirect
    };

    return routerPushByKey('login', options);
  }

  /**
   * Toggle login module
   *
   * @param module
   */
  async function toggleLoginModule(module: UnionKey.LoginModule) {
    const query = route.value.query as Record<string, string>;

    return routerPushByKey('login', { query, params: { module } });
  }

  /**
   * Redirect from login
   *
   * @param [needRedirect=true] Whether to redirect after login. Default is `true`
   */
  async function redirectFromLogin(needRedirect = true) {
    // 20261113-chenweihua（审计 M1/A）：center 模式优先——本部署充当统一登录中心时，
    // 登录成功后签一次性票据回跳请求方，不再做内部导航
    const { tryCompleteCenterLogin } = await import('@/utils/auth/ssoCenter');
    if (await tryCompleteCenterLogin()) return;

    // 20260609-修复：从 window.location.href 直接解析 redirect 参数（避免 replaceState 后 route.value 不更新的问题）
    const url = new URL(window.location.href);
    const redirect = url.searchParams.get('redirect') || undefined;

    if (needRedirect && redirect) {
      // 处理编码的 hash（%23 -> #）
      let finalRedirect = redirect;
      const hashIndex = finalRedirect.indexOf('%23');
      if (hashIndex !== -1) {
        let decoded: string;
        try {
          decoded = decodeURIComponent(finalRedirect);
        } catch {
          decoded = finalRedirect;
        }
        const parts = decoded.split('#');
        if (parts.length >= 2 && parts[0] === '/home') {
          finalRedirect = `/${parts.slice(1).join('#')}`;
        }
      }

      // 移除前面的 /# 符号（如果有的话）
      if (finalRedirect.startsWith('/#')) {
        finalRedirect = finalRedirect.substring(2);
      }

      // 20261012-修复「登录后落地丢失 ?_nav=1」：vue-router 的对象位置参数只回填
      // parseURL() 解析出的 path，path 字符串里内嵌的查询串会被静默丢弃
      // （见 vue-router resolve()：matcherLocation 仅取 .path，不回填 .query）。
      // 因此 /login?redirect=/wecom/workbench?_nav=1 登录后若直接
      // routerPush({ path: '/wecom/workbench?_nav=1' })，会落到裸路径，
      // BaseLayout 按双模式规则判全屏，菜单/侧栏/页签全部消失（"菜单空白"）。
      // 必须把查询串拆出来单独传给 query 字段（字符串形式跳转亦可保留，这里显式拆分）。
      const { path, query, hash } = splitRedirectLocation(finalRedirect);

      await routerPush({ path, query, hash });
    } else {
      // 登录成功后先预热默认首页的真实内容组件（壳页很薄，重组件在壳内异步挂载），
      // 让代码下载与随后的菜单初始化并行；失败不影响跳转。
      import('@/views/wecom/components/wecom-workbench.vue').catch(() => undefined);
      ensureWorkbenchConfig().catch(() => undefined);
      await toHome();
    }
  }

  return {
    routerPush,
    routerBack,
    routerPushByKey,
    routerPushByKeyWithMetaQuery,
    toLogin,
    toggleLoginModule,
    redirectFromLogin,
    toHome
  };
}
