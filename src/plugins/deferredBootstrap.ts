import type { App } from 'vue';

/**
 * 20260822-性能优化-重型插件延迟装载器（Element Plus / FormCreate / Umo Editor）
 *
 * 背景：
 * - 20260808 版本已把 Element Plus、FormCreate 设计器、Umo Editor 改成动态 import，
 *   但 main.ts 在 mount 之前仍然 await 了 Element Plus 的加载完成（约 600KB JS + 400KB CSS），
 *   导致所有页面（包括登录页）的首屏挂载都被它阻塞；
 *   同时 FormCreate / Umo 的 chunk 在启动瞬间就发起下载，与首屏资源抢占带宽。
 * - 实际上全站只有表单设计器、流程表单渲染等少数场景依赖 Element Plus 的“全局组件注册”，
 *   绝大多数页面（基于 naive-ui）完全用不到。
 *
 * 本模块做的事：
 * 1. 把三者的下载 + app.use 统一推迟到 app.mount 之后（由 main.ts 调用 startDeferredBootstrap），
 *    首屏挂载不再等待任何一个字节；
 * 2. 对外暴露 ensureElementPlusReady()，供“确实依赖 Element Plus 全局组件”的运行时场景
 *    （流程表单渲染 FormCreateRenderer、设计器路由守卫 registerDesign）在渲染前显式等待安装完成，
 *    既拿到性能收益，又不产生“组件未注册”的竞态。
 *
 * 注意：
 * - Element Plus 的全量 CSS（dist/index.css）仍在这里一次性引入，
 *   因为 form-create 是通过 h('el-button') 这类运行时字符串渲染组件的，
 *   无法走 unplugin 的按需样式，必须等全量样式就位。
 */

/** Element Plus + FormCreate 安装完成的 Promise（安装顺序：先 EP 再 FC，FC 依赖 EP 的全局组件） */
let elementPlusReady: Promise<void> | null = null;

/** Umo Editor 插件安装完成的 Promise */
let umoReady: Promise<void> | null = null;

/**
 * 启动后台装载（只能调用一次，重复调用直接忽略）。
 * 由 main.ts 在 app.mount 完成后调用——下载与页面渲染并行，互不阻塞。
 */
export function startDeferredBootstrap(app: App): void {
  if (elementPlusReady) return;

  // 第一步：加载 Element Plus 本体 + 全量样式并 app.use（全局注册 el-* 组件）；
  // 第二步：串行加载 FormCreate 设计器（内部渲染依赖 el-* 全局组件，必须在 EP 之后安装）。
  elementPlusReady = Promise.all([import('element-plus'), import('element-plus/dist/index.css')])
    .then(([{ default: ElementPlus }]) => {
      app.use(ElementPlus);
      return import('@/views/FormCreate/form-create-src/index.js');
    })
    .then(({ default: FcDesigner }) => {
      app.use(FcDesigner);
      // Avue 依赖 Element Plus 全局组件，必须在 EP 之后安装
      return Promise.all([import('@smallwei/avue'), import('@smallwei/avue/lib/index.css')]);
    })
    .then(([{ default: Avue }]) => {
      app.use(Avue, { size: 'default', menuType: 'text' });
    })
    .catch(e => {
      // 失败不抛出：首屏与非设计器页面不依赖它们，仅记录告警
      console.warn('[deferredBootstrap] Element Plus / FormCreate / Avue 后台安装失败:', e);
    });

  // Umo Editor：FcUmoEditor 组件在 onMounted 时会 await window.__umoBootstrapPromise，
  // 这里保持原有约定，把 Promise 同步挂到 window 上（组件只会在设计器路由中出现，晚于 mount）。
  umoReady = import('@/views/FormCreate/component/umoEditorBootstrap')
    .then(mod => mod.installUmoPlugin(app))
    .catch(e => {
      console.warn('[deferredBootstrap] Umo Editor bootstrap 加载失败（不影响主流程）:', e);
    });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (window as any).__umoBootstrapPromise = umoReady;
}

/**
 * 等待 Element Plus + FormCreate 安装完成。
 * 依赖方：
 * - FormCreateRenderer（流程详情里运行时渲染 form-create 表单）
 * - router/guard/design.ts registerDesign（进入设计器路由前确保 EP 就位）
 * 若 bootstrap 尚未启动（理论上不会出现），立即放行。
 */
export function ensureElementPlusReady(): Promise<void> {
  return elementPlusReady ?? Promise.resolve();
}

/** 等待 Umo Editor 插件安装完成（供需要显式等待的场景使用） */
export function ensureUmoEditorReady(): Promise<void> {
  return umoReady ?? Promise.resolve();
}
