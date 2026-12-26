// 非安全上下文（http://IP）下 crypto.randomUUID 不存在，必须早于所有业务模块补齐
import '@/utils/uuid';
import { createApp } from 'vue';
import './plugins/assets';
import { bindDeferredBootstrapApp, startDeferredBootstrap } from '@/plugins/deferredBootstrap';
import { appState } from '@/store/appState';
import { resolveWsScheme } from '@/utils/wsScheme';
import { lockDocumentTitle, readTitleFromUrl } from '@/utils/document-title';
import { registerServiceWorker } from '@/utils/serviceWorker';
import { isPreloadDisabledByUrl, isPreloadForcedByUrl } from '@/utils/preload-policy';
import CarbonIcon from '@/components/icon/CarbonIcon.vue';
// 20261214：只读预览深链的轻装判定（按 pathname，冷启动路由尚未注册时也能判）
import { isStudioPreviewPathname } from '@/views/studio/route';
import {
  ensureIconifyCandidates,
  removeLoading,
  setupAppVersionNotification,
  setupDayjs,
  setupIconifyOffline,
  setupLoading,
  setupNProgress
} from './plugins';
import { setupStore, useRouteStore, useTabStore } from './store';
import { setupRouter } from './router';
import { setupI18n } from './locales';
import { setupDirectives } from './directives';
import App from './App.vue';

// 【2026-08-19 站点设置】启动早期不再把站点设置写到 DOM：
//   20261002 站点设置改为只从后端读取后，getSiteSettings() 恒为默认值，
//   启动时写浏览器标题只会让用户先看到默认标题再跳到真实配置（标题闪一下），
//   Loading 屏文字由 index.html 的默认文案直接渲染，真实配置在登录后由 App.vue 应用。
// 20261109-chenweihua：应用宫格打开的新窗口带 _title=应用名（index.html 内联脚本已先行写入首帧），
//   这里再锁定一次，保证站点标题、路由 meta 标题都不会覆盖应用名，窗口标题不再跳动。
lockDocumentTitle(readTitleFromUrl());

// 20261114（审计 M8 / H8）：启动时统一检查一次长连接协议。
// 生产环境若被以明文 HTTP 提供，这里会打醒目错误，提醒部署方挂 TLS；
// 各业务模块沿用自身基于 location.protocol 的 wss/ws 自适应，行为不变。
resolveWsScheme();

// 【2026-08-08 性能优化】Element Plus 与 FormCreate 表单设计器改为动态 import。
// 【2026-08-22 性能优化（二次治理）】进一步把 Element Plus / FormCreate / Umo Editor 的
//   下载与安装统一推迟到 app.mount 之后（见 startDeferredBootstrap）：
//   1) 20260808 版本虽然用了动态 import，但 mount 前仍 await 了 Element Plus（~600KB JS + ~400KB CSS），
//      所有页面首屏都被阻塞；现在 mount 只等 i18n，EP 在后台并行加载；
//   2) 真正依赖 EP 全局组件的场景（流程表单渲染、设计器路由）通过
//      ensureElementPlusReady() 在渲染前显式等待，不会出现组件未注册的竞态；
//   3) 20261112 起骨架层独立于 #app，app.mount 之后异步渐隐（见 removeLoading），两者并行。

async function setupApp() {
  // 【2026-08-08 性能优化】setupLoading/setupNProgress 极快（同步），但 setupDayjs 要
  //   import dayjs/plugin/localeData，与 setupIconifyOffline（动态 provider 注册）并发进行。
  // 注意：setupIconifyOffline 实际只是 addAPIProvider() 同步调用，不发起网络；
  //       setupDayjs 是 dayjs plugin 同步注册；都不阻塞。
  setupLoading();
  setupNProgress();
  setupIconifyOffline();
  setupDayjs();

  const app = createApp(App);

  // 20260809-方案 B：全局注册 CarbonIcon 组件，脱离 UnoCSS preset-icons，
  // 所有 carbon 图标类写法（UnoCSS 的 i 前缀原子类）后续逐步替换为 <CarbonIcon name="xxx" />
  // 注意：注释里不要写出「i 前缀 + carbon 集合 + 非法图标名」的整词，
  // UnoCSS 会把注释当源码扫描，拼不出图标时会打印 failed to load icon 告警。
  // 这里先注册，后续再按需替换以保证即使 UnoCSS 没生成 CSS 也能显示图标
  app.component('CarbonIcon', CarbonIcon);

  // 20260602-修复：防止组件卸载后更新导致 Vue 报错
  app.config.errorHandler = (err, instance, info) => {
    // 忽略组件卸载后的更新错误
    if (appState.isUnmounted) {
      console.warn('[Vue Error] 忽略应用卸载后的错误:', err);
      return;
    }
    console.error('[Vue Error]', err, info);
  };

  setupStore(app);

  // 【2026-08-22 性能优化】Element Plus / FormCreate 设计器 / Umo Editor 的下载与安装
  // 已整体迁移到 startDeferredBootstrap()（app.mount 之后才触发，见下方）。
  // 迁移原因：
  //   - 旧实现（20260808）虽然是动态 import，但 elementPlusPromise 在 mount 前被 await，
  //     首屏实际仍要等 ~600KB JS + ~400KB CSS；
  //   - FcDesigner / Umo 的 chunk 在启动瞬间就发起下载，与首屏关键资源（路由视图、样式）抢带宽，
  //     而它们只有设计器、流程表单等低频页面才会用到。
  // 现在：登录页/首页完全不会下载这三者；依赖方通过 ensureElementPlusReady() 显式等待。

  // 20260913-chenweihua-先绑定 app，流程表单在 mount 前 ensureElementPlusReady 时可自动拉起装载
  bindDeferredBootstrapApp(app);

  // 20261015-按钮权限：注册 v-auth 指令（见 docs/20261015-按钮权限开发规范.md）。
  // 依赖 useAuthStore，因此必须在 setupStore(app) 之后调用。
  setupDirectives(app);

  setupRouter(app);

  // 20260913-chenweihua-深链进编辑器：与 i18n/mount 并行启动 EP，缩短等待
  {
    const path = window.location.pathname;
    if (path === '/design/editor' || path.startsWith('/design/editor/')) {
      startDeferredBootstrap(app);
    }
  }

  // 20260421-性能优化：移除了设计器模块的同步加载
  // 这些重量级模块（DesignDirective/Component/Icons/store）改为路由守卫触发时懒加载
  // 登录页、首页不会加载任何设计器代码
  // 20260424-性能优化：i18n 改为按需动态加载，减少首屏体积约 300KB
  // 【2026-08-22 性能优化】mount 前只等 i18n（首屏文案必需）。
  // 原先这里还 await 了 elementPlusPromise —— Element Plus 只有表单设计器等低频页面使用，
  // 让它阻塞所有页面的挂载并不划算，已改为 mount 后后台加载（见 startDeferredBootstrap）。
  // 【2026-09-01 修复】setupStore 内部 pinia store 已注册，appStore 的
  //   watch(locale, ..., {immediate:true}) 会立即触发一次回调，
  //   此时 await setupI18n 还没执行，$t 取到的是原 key 并被写入 menu.label/tab.label。
  //   setupI18n 完成（messages 装好）后，locale 并未改变，原 watch 不会再次触发刷新。
  //   这里主动再触发一次刷新，确保菜单与标签页的 label 在挂载前已是翻译后的字符串，
  //   修复中文下面包屑/标签页仍显示 route.xxx 的问题。
  await setupI18n(app);
  try {
    useRouteStore().updateGlobalMenusByLocale();
    useTabStore().updateTabsByLocale();
  } catch (err) {
    console.warn('[i18n] post-setup refresh failed:', err);
  }

  // 20260428-陈伟华：注册设计器 store（Pinia 需先 use 再注册模块）已移至路由守卫懒加载

  setupAppVersionNotification();

  // 20261112-chenweihua：骨架层在 #app 之外，挂载与渐隐并行。原先必须 await 渐隐结束
  // 才 mount（app.mount 会清空 #app 子节点），每个页面首屏都白等 300ms；
  // 这段等待与真实布局渲染之间没有依赖，移到挂载后即可消除。
  app.mount('#app');
  removeLoading();

  // 20260602-修复：标记应用已挂载
  appState.isUnmounted = false;

  // 20260913-性能优化：注册 Service Worker 实现资源离线缓存
  if (import.meta.env.PROD) {
    registerServiceWorker();
  } else if ('serviceWorker' in navigator) {
    // 20261006-chenweihua：开发环境主动注销历史遗留的 Service Worker。
    // 本机若曾在同源跑过生产构建，旧 SW 会残留在浏览器里继续拦截 dev 请求：它的
    // cacheFirst 会把源码模块当静态资源缓存、networkFirstPage 会缓存 /studio/* 数据，
    // 于是出现「改了代码刷新仍见旧内容」「同一项目在自己浏览器是旧数据、换个浏览器却是新的」。
    // dev 不需要 SW，注销掉可彻底避免这类缓存串味。
    navigator.serviceWorker
      .getRegistrations()
      .then(registrations => registrations.forEach(registration => registration.unregister()))
      .catch(() => {
        // 注销失败静默（隐私模式 / 非 HTTPS）
      });
  }

  // 【2026-08-22 性能优化】mount 完成后才开始后台下载并安装
  // Element Plus + FormCreate 设计器 + Umo Editor（详见 src/plugins/deferredBootstrap.ts）。
  // - 依赖它们的场景会在渲染前 await：流程表单用 ensureFormRuntimeReady()（只等 EP + form-create 运行时），
  //   设计器 / Avue 页用 ensureElementPlusReady()（连设计器一起等），均保证全局组件已注册，无竞态。
  // 20261112-chenweihua：dev 下「全程零开销」并不成立 —— FormCreate 链有 150+ 个源文件
  // 需逐个现转译，实测 mount 后立即启动会在首屏窗口内追加 355 个请求 / 数十 MB，
  // 与关键资源抢带宽和主线程。仅 dev 推迟到空闲窗口；深链设计器在上方已提前启动，
  // 其余依赖方仍由 ensure*() 即时拉起，生产构建保持原有行为。
  // 20261214：只读预览深链**永不启动** —— 预览页用不到 EP/FormCreate/Umo，
  // 实测它会在预览首屏后持续追加数百个请求（dev 12s 后、prod mount 后立即），与预览内容抢主线程。
  // 真有业务 viewer 需要 EP 时，由它自己的 ensureElementPlusReady() 即时拉起，语义不变。
  const isStudioPreviewEntry = isStudioPreviewPathname(window.location.pathname || '');
  if (isStudioPreviewEntry) {
    // 预览深链：不做任何延迟装载
  } else if (import.meta.env.DEV) {
    // 20261214：dev **默认不再自动启动**。
    // 原来 dev 是「mount 后 12s 的空闲窗口自动装载 EP + FormCreate 设计器 + Umo」，
    // 实测那条链有 150+ 个源文件要逐个现转译，会在首屏窗口之后持续追加数百个请求 / 数十 MB，
    // 与真实操作抢主线程和连接 —— 在 dev 里它对「改代码看效果」没有任何好处。
    // 现在只有显式 ?preload=on 才恢复旧行为（用于对比验证）；
    // 依赖 EP / FormCreate / Umo 的页面仍由 ensureElementPlusReady() / ensureFormRuntimeReady() /
    // ensureUmoEditorReady() 即时拉起，语义与生产完全一致，不会出现组件未注册的竞态。
    // （已核实：src 下直接写 <el-*> 的只有 views/FormCreate 下的 5 个文件，全部在设计器链内、由 ensure* 门控。）
    if (isPreloadForcedByUrl()) {
      window.setTimeout(() => {
        const win = window as Window & {
          requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void;
        };
        if (typeof win.requestIdleCallback === 'function') {
          win.requestIdleCallback(() => startDeferredBootstrap(app), { timeout: 30_000 });
        } else {
          startDeferredBootstrap(app);
        }
      }, 12_000);
    }
  } else if (!isPreloadDisabledByUrl()) {
    // 生产：保持原有行为（mount 后立即后台装载），?preload=off 可临时关闭
    startDeferredBootstrap(app);
  }

  // 20261214：候选图标包异步注册（仅主应用）。
  // 菜单图标可能是用户在图标选择器里挑的、名字只存在于候选清单里，所以主应用仍然需要这份数据；
  // 但它不再进首屏静态图：这里放到挂载后的空闲窗口，注册完成后由 bumpIconifyBundleVersion()
  // 触发 SvgIcon 整体重渲染补齐，已渲染的图标不会永久空白。
  // 只读预览深链不注册 —— 它既没有菜单也没有图标选择器。
  if (!isStudioPreviewEntry) {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      win.requestIdleCallback(
        () => {
          ensureIconifyCandidates();
        },
        { timeout: 10_000 }
      );
    } else {
      window.setTimeout(() => {
        ensureIconifyCandidates();
      }, 3000);
    }
  }

  if (import.meta.env.DEV) {
    window.__IM_DEBUG__ = {
      getStore() {
        // __pinia__ / __VUE_DEVTOOLS_GLOBAL_HOOK__ 由 Vue DevTools 注入，类型上为可选。
        // 这两个历史全局名以下划线开头，dot-notation 与 no-underscore-dangle 规则冲突，
        // 用 Reflect.get 读取（与 window[key] 的 [[Get]] 语义一致），并在调用前可选链兜底。
        const pinia = Reflect.get(window, '__pinia__') as Window['__pinia__'];
        const devtoolsHook = Reflect.get(
          window,
          '__VUE_DEVTOOLS_GLOBAL_HOOK__'
        ) as Window['__VUE_DEVTOOLS_GLOBAL_HOOK__'];
        const store = pinia?.(devtoolsHook?.apps?.[0]);
        return store?.systemDesignStore;
      },
      getStorage() {
        try {
          const data = localStorage.getItem('flowengine_im_state');
          return data ? JSON.parse(data) : null;
        } catch (e) {
          return null;
        }
      },
      clearStorage() {
        localStorage.removeItem('flowengine_im_state');
      },
      getConfig() {
        const store = this.getStore();
        return store?.getPersistConfig();
      },
      setConfig(config: unknown) {
        const store = this.getStore();
        if (store) {
          store.updatePersistConfig(config);
        }
      },
      saveNow() {
        const store = this.getStore();
        if (store) {
          store.saveStateToStorage();
        }
      }
    };
  }
}

setupApp();
