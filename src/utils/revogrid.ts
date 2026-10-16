/**
 * RevoGrid 异步加载层（目标：性能零浪费）
 *
 * 设计要点：
 * 1. 绝不在首屏/忙时加载——本模块被 import 时只有函数定义，零副作用、零网络请求；
 *    真正的包体下载只发生在显式调用 `ensureRevoGrid()` 之后。
 * 2. 全局只加载一次——用模块级 Promise 做幂等缓存，「登录后闲时预热」与「页面使用时」
 *    共用同一个 Promise，既不会重复下载，也不存在「预热未完、页面又发一次请求」的竞态。
 * 3. 分层懒加载——动态 import 入口包 `@revolist/vue3-datagrid` 只做两件事：
 *      a) 下载入口 chunk（很小）；
 *      b) 在 document 上注册 `<revo-grid>` 等自定义元素（Stencil defineCustomElements）。
 *    Stencil 的渲染分包（revo-grid、revogr-data、revogr-filter-panel 等）是在
 *    `<revo-grid>` 元素真正插入 DOM 并 upgrade 时才按需 import。
 *    所以预热只付出入口 chunk 的成本：用户不进表格页，就永远不会下载渲染分包。
 *
 * 用法约定：
 * - 预热：`src/utils/preload.ts` 的 `scheduleIdleRevoGridWarmup()`（登录后的空闲时段调用）；
 * - 使用：页面 `await ensureRevoGrid()` 拿到模块后再渲染 RevoGrid 表格组件。
 */

/** 动态 import 得到的模块类型（VGrid 组件、VGridVueTemplate 等辅助函数）。 */
export type RevoGridModule = typeof import('@revolist/vue3-datagrid');

/** 进行中的加载 Promise：null 表示尚未发起；非 null 表示全局只此一次。 */
let loadingPromise: Promise<RevoGridModule> | null = null;

/** 已加载完成的模块引用，供同步路径（判断是否就绪）使用。 */
let loadedModule: RevoGridModule | null = null;

/**
 * 确保 RevoGrid 入口已加载（幂等）。
 *
 * 失败时 Promise reject，由调用方决定降级策略（部门表格会回退到原 NDataTable）。
 * 失败不会把失败态永久缓存：见下方 catch 中清空 Promise，下次调用可重试（如网络抖动）。
 */
export function ensureRevoGrid(): Promise<RevoGridModule> {
  if (!loadingPromise) {
    loadingPromise = import('@revolist/vue3-datagrid').then(mod => {
      loadedModule = mod;
      return mod;
    });
    loadingPromise.catch(() => {
      loadingPromise = null;
    });
  }
  return loadingPromise;
}

/**
 * 同步获取已加载的模块。
 *
 * 未加载时返回 null——调用方据此决定是渲染表格，还是先 await `ensureRevoGrid()`。
 */
export function getRevoGridModule(): RevoGridModule | null {
  return loadedModule;
}
