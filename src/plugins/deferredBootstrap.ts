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

  elementPlusCoreReady = Promise.all([
    import('element-plus'),
    import('element-plus/dist/index.css'),
    /*
     * 20261112-chenweihua：补加载 Element Plus 官方「暗色变量表」。
     * 流程详情/表单设计器里的业务表单是 form-create(@form-create/element-ui) 渲染的，
     * 控件全是 el-input / el-select / el-checkbox / el-rate / el-date-picker / el-button，
     * 它们的颜色一律取自 --el-* 变量；而这里原先只引了 dist/index.css（里面只有 :root 亮色表），
     * 暗色表从未加载 → 整页切到深色后，naive-ui 的壳子是黑的，动态表单区仍是白底黑字。
     * 官方暗色表的选择器就是 html.dark，与本仓主题 store 挂到 <html> 上的 dark 类完全一致
     * （store/modules/theme/shared.ts 的 toggleHtmlClass(DARK_CLASS)），因此一行引入即整体生效，
     * 连 teleport 到 body 的下拉面板、日期/时间面板也一起跟上；
     * 亮色主题下这些规则不命中，对浅色零视觉回归。
     */
    import('element-plus/theme-chalk/dark/css-vars.css')
  ])
    .then(async ([{ default: ElementPlus }]) => {
      app.use(ElementPlus);
      // 2026-09-16 chenweihua：静默覆盖 EP 已注册的 ElColorPicker（app.component 会告警且设计器勿再注册一次）
      const { default: LiveElColorPicker } = await import('@/views/design/components/LiveElColorPicker.vue');
      app._context.components.ElColorPicker = LiveElColorPicker;
    })
    .catch(e => {
      console.warn('[deferredBootstrap] Element Plus 安装失败:', e);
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
 * 20260913-chenweihua-仅等 Element Plus 核心（设计器画布 / ElConfigProvider 够用）
 */
export function ensureElementPlusCoreReady(): Promise<void> {
  ensureStarted();
  return elementPlusCoreReady ?? Promise.resolve();
}

/**
 * 等待 Element Plus + FormCreate + Avue（流程表单 / Avue 页）
 */
export function ensureElementPlusReady(): Promise<void> {
  ensureStarted();
  return elementPlusReady ?? Promise.resolve();
}

export function ensureUmoEditorReady(): Promise<void> {
  return umoReady ?? Promise.resolve();
}
