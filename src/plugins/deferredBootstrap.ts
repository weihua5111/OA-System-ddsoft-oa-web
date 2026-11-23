import type { App } from 'vue';

/**
 * 20260822-性能优化-重型插件延迟装载器（Element Plus / FormCreate / Umo Editor）
 * 20260913-chenweihua-
 * - 深链可提前 start；ensure* 在未启动时自动拉起
 * - 拆出 EP 核心就绪：设计器首屏只等 Element Plus，FC/Avue 继续后台装，不挡画布
 */

/** 仅 Element Plus（含全量 CSS）已 app.use */
let elementPlusCoreReady: Promise<void> | null = null;

/** Element Plus + FormCreate + Avue 全部安装完成 */
let elementPlusReady: Promise<void> | null = null;

/** Umo Editor 插件安装完成 */
let umoReady: Promise<void> | null = null;

let bootstrapApp: App | null = null;

/** 20260913-chenweihua-尽早绑定 app，mount 前 ensure* 可自动拉起装载 */
export function bindDeferredBootstrapApp(app: App): void {
  bootstrapApp = app;
}

/**
 * 启动后台装载（只能真正执行一次）。
 * EP 核心先完成并兑现 coreReady；FC/Avue 挂在其后，不阻塞 ensureElementPlusCoreReady。
 */
export function startDeferredBootstrap(app: App): void {
  bootstrapApp = app;
  if (elementPlusCoreReady) return;

  // 样式是纯视觉增强，任一 CSS chunk 加载失败（网络抖动 / HMR 中间态）都只降级为警告，
  // 绝不能阻断控件注册。此前三个 import 同处一个 Promise.all，暗色表或任一 CSS 失败会让
  // 整个 all reject、被下方 catch 吞掉后 app.use 从未执行，但 promise 已 fulfilled ——
  // 调用方以为就绪，form-create 运行时 resolveComponent('ElInput') 等却全部落空。
  const styleReady = Promise.all([
    import('element-plus/dist/index.css'),
    import('element-plus/theme-chalk/dark/css-vars.css')
  ]).catch(e => {
    console.warn('[deferredBootstrap] Element Plus 样式加载失败（不影响控件注册）:', e);
  });

  // 控件注册只依赖 JS 本体（本地打包依赖）。app.use 成功后全局名即可被 form-create 解析。
  elementPlusCoreReady = import('element-plus')
    .then(async ({ default: ElementPlus }) => {
      app.use(ElementPlus);
      // 覆盖色拾取器属于可选增强，失败不应拖垮 EP 核心注册。
      try {
        const { default: LiveElColorPicker } = await import('@/views/design/components/LiveElColorPicker.vue');
        app._context.components.ElColorPicker = LiveElColorPicker;
      } catch (e) {
        console.warn('[deferredBootstrap] LiveElColorPicker 覆盖失败:', e);
      }
      await styleReady;
    })
    .catch(e => {
      console.error('[deferredBootstrap] Element Plus 安装失败，流程表单控件将无法渲染:', e);
    });

  elementPlusReady = elementPlusCoreReady
    .then(() => import('@/views/FormCreate/form-create-src/index.js'))
    .then(({ default: FcDesigner }) => {
      app.use(FcDesigner as never);
      return import('@form-create/element-ui');
    })
    // 20261108-chenweihua-补装 form-create 运行时库：
    // 此前只装了设计器（FcDesigner），运行时内置控件（FcInput / FcSelect / FcUpload …）
    // 没有注册到 app，流程详情页渲染业务表单时会缺控件。
    // 与生成页模板（form-create-src/utils/template.js 的 `app.use(ElementPlus).use(formCreate)`）同口径。
    .then(({ default: formCreate }) => {
      app.use(formCreate as never);
      return Promise.all([import('@smallwei/avue'), import('@smallwei/avue/lib/index.css')]);
    })
    .then(([{ default: Avue }]) => {
      app.use(Avue, { size: 'default', menuType: 'text' });
    })
    .catch(e => {
      console.warn('[deferredBootstrap] FormCreate / Avue 后台安装失败:', e);
    });

  umoReady = import('@/views/FormCreate/component/umoEditorBootstrap')
    .then(mod => mod.installUmoPlugin(app))
    .catch(e => {
      console.warn('[deferredBootstrap] Umo Editor bootstrap 加载失败（不影响主流程）:', e);
    });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (window as any).__umoBootstrapPromise = umoReady;
}

function ensureStarted(): void {
  if (!elementPlusCoreReady && bootstrapApp) {
    startDeferredBootstrap(bootstrapApp);
  }
}

/**
 * 校验 Element Plus 全局控件确实注册完成；若安装链失败被吞导致「假成功」，主动补装。
 *
 * form-create(@form-create/element-ui) 按全局名解析控件
 * （resolveComponent('ElInput') / 'ElCheckboxGroup' / 'el-select' 等），
 * 因此仅等 promise 兑现不够 —— 必须确认组件真的挂到了 app 上，否则表单页满屏
 * Failed to resolve component。
 */
async function assertElementPlusInstalled(): Promise<void> {
  const app = bootstrapApp as (App & { _context?: { components?: Record<string, unknown> } }) | null;
  if (!app || app._context?.components?.ElInput) return;
  console.warn('[deferredBootstrap] 检测到 EP 控件未注册，补装后重试');
  const { default: ElementPlus } = await import('element-plus');
  app.use(ElementPlus);
}

/**
 * 20260913-chenweihua-仅等 Element Plus 核心（设计器画布 / ElConfigProvider 够用）
 */
export async function ensureElementPlusCoreReady(): Promise<void> {
  ensureStarted();
  await (elementPlusCoreReady ?? Promise.resolve());
  await assertElementPlusInstalled();
}

/**
 * 等待 Element Plus + FormCreate + Avue（流程表单 / Avue 页）
 */
export async function ensureElementPlusReady(): Promise<void> {
  ensureStarted();
  await (elementPlusReady ?? Promise.resolve());
  await assertElementPlusInstalled();
}

export function ensureUmoEditorReady(): Promise<void> {
  return umoReady ?? Promise.resolve();
}
