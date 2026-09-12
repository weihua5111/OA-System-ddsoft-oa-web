import type { RouteMeta } from 'vue-router';
import ElegantVueRouter from '@elegant-router/vue/vite';
import type { RouteKey } from '@elegant-router/types';
// 20260903-陈伟华-@elegant-router/core ValidateGlob 输出 'contains uppercase letters' info 未被 log 包裹，patch stdout 屏蔽该子串。
{
  const origWrite = process.stdout.write.bind(process.stdout);
  process.stdout.write = function p(c: any, e?: any, cb?: any) {
    const s = typeof c === 'string' ? c : Buffer.isBuffer(c) ? c.toString('utf8') : '';
    if (s && s.includes('contains uppercase letters')) {
      if (typeof e === 'function') e();
      else if (typeof cb === 'function') cb();
      return true;
    }
    return origWrite(c, e, cb);
  } as typeof process.stdout.write;
}

export function setupElegantRouter() {
  return ElegantVueRouter({
    layouts: {
      base: 'src/layouts/base-layout/index.vue',
      blank: 'src/layouts/blank-layout/index.vue'
    },
    // 20260327-陈伟华-排除 design/views 目录，设计器使用独立的 customRoutes 机制
    pageExcludePatterns: ['**/components/**', '**/design/**', '**/design-entry/**'],
    log: false,
    customRoutes: {
      names: ['exception_403', 'exception_404', 'exception_500']
    },
    routePathTransformer(routeName, routePath) {
      const key = routeName as RouteKey;

      if (key === 'login') {
        const modules: UnionKey.LoginModule[] = ['pwd-login', 'code-login', 'register', 'reset-pwd', 'bind-wechat'];

        const moduleReg = modules.join('|');

        return `/login/:module(${moduleReg})?`;
      }

      // 20240710-把流程表单详情路由改成 /workflow/form/:instanceId/:definitionId（兼容发起后的路径参数跳转）
      if (key === 'workflow_workflow_form') {
        return '/workflow/form/:instanceId/:definitionId';
      }

      return routePath;
    },
    onRouteMetaGen(routeName) {
      const key = routeName as RouteKey;

      const constantRoutes: RouteKey[] = ['login', '403', '404', '500'];

      const meta: any = {
        title: key,
        i18nKey: `route.${key}` as App.I18n.I18nKey
      };

      if (constantRoutes.includes(key as RouteKey)) {
        meta.constant = true;
      }

      return meta;
    }
  });
}
