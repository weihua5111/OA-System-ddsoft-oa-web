/**
 * 预览轻量构建专用的 @/router 替身（20261028-chenweihua）。
 *
 * 【为什么替换】
 * 真 '@/router' 静态引守卫链（./guard → route.ts）→ useRouteStore →
 * router/elegant/imports（483 条视图动态 import + 156KB 路由表）。
 * 业务 viewer 里的登录组件等经 useRouterPush 摸到 '@/router' 单例，
 * 一条 @/router 就把整站模块图拖进构建 —— 轻量产物直接退化为主 SPA 体量。
 *
 * 【语义】
 * 替身保持与真模块相同的导出面（router / getVueRouter），
 * 真路由实例由 main-preview.ts 创建后经 registerPreviewRouter 注入；
 * 注入前 getVueRouter() 返回 null，useRouterPush 自带「回退组件级 useRouter」的
 * 兜底路径，行为与主应用一致（主应用同样是 setupRouter 前为 null）。
 */
import type { Router } from 'vue-router';

let instance: Router | null = null;

/** 由 main-preview.ts 在 createRouter 后调用 */
export function registerPreviewRouter(router: Router) {
  instance = router;
}

export function getVueRouter(): Router | null {
  return instance;
}

/**
 * 与真模块的 `export const router` 对应。
 * 用 Proxy 延迟解引用：import 时刻 instance 还未注入，直接展开会拿到 null；
 * 属性访问都发生在运行期（导航/resolve），届时已注入完毕。
 */
export const router = new Proxy({} as Router, {
  get(_target, prop) {
    if (!instance) {
      // 注入前的访问属异常时序（业务 viewer 在 app.use(router) 前跑导航）；
      // 返回 undefined 而非抛错，让调用方走自己的可选链兜底
      return undefined;
    }
    return Reflect.get(instance as object, prop);
  },
  set(_target, prop, value) {
    if (instance) Reflect.set(instance as object, prop, value);
    return true;
  }
});
