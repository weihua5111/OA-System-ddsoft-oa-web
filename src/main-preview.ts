/**
 * Studio 预览页的独立轻量入口（20261028-chenweihua）。
 *
 * 【定位】
 * 服务于「把 /studio/preview/:projectId/:pageId 单独发给外部用户」的分享场景。
 * 由 vite.config.preview.mts 以 preview.html 为独立入口构建，产出 dist-preview/，
 * 部署时 nginx 把 /studio/preview/* 指到这里、其余路径仍回落主应用 index.html。
 * dev 不启用本入口（日常开发保持主 SPA 行为不变，HMR 等零影响）。
 *
 * 【与主入口 main.ts 的差异 = 本文件刻意不加载的东西】
 * - 整站路由表（router/elegant + routes/index 156KB、483 条视图 import）与守卫链：
 *   这里只注册 studio_preview 一条最小路由；
 * - Element Plus / FormCreate / Umo 延迟装载（deferredBootstrap）；
 * - naive-ui 基座、全局组件注册（CarbonIcon）、uno.css 与其它业务模块的主题令牌；
 * - i18n：Studio 全树零 $t 使用（20261028 全量 grep 核验），语言包整条不进首屏；
 *   个别动态链上的登录组件若调 $t，取到的是 key 原文 —— 边缘降级，不影响渲染；
 * - Service Worker 注册（本入口的数据新鲜度由 preview-fingerprint 协商保证，
 *   SW 的页面缓存反而会干扰它）。
 * theme/auth store 在本构建里被 alias 成轻量替身（build/preview-stubs/），
 * 理由与语义边界见替身文件头注释。
 *
 * 【保留的按需语义】
 * 业务组件 viewer（轮播/菜单/待办面板等）仍是运行期动态 import ——
 * 页面里用到哪个才下载哪个 chunk，这是「按需加载」而非「不加载」。
 * 数据侧由 preview-fingerprint 协商 IndexedDB 缓存：内容没变秒开、变过必拉新。
 */
import { createApp, h } from 'vue';
import { RouterView, createRouter, createWebHistory } from 'vue-router';
import { createPinia } from 'pinia';
import { registerPreviewRouter } from '../build/preview-stubs/router';
import StudioPreview from './views/studio/preview/index.vue';
// 本构建下 '@/router' 被 alias 到 build/preview-stubs/router.ts。这里用相对路径引
// 同一文件：Vite 按解析后的绝对路径去重，与 alias 命中的是同一个模块实例，
// registerPreviewRouter 注入后，studio 内部经 '@/router' 取到的就是下面这条最小路由。
import './preview-entry.css';

/** 未识别路径的兜底文案（render 函数实现：本构建是 runtime-only Vue，没有模板编译器） */
function renderNotFound() {
  return h('div', { style: 'padding:48px;text-align:center;font:14px sans-serif;color:#666' }, '此链接不属于预览入口');
}

/**
 * 最小路由表。
 * path 与主应用 customRoutes 的 studio_preview 逐字一致，同一 URL 在两个入口下语义相同；
 * 通配兜底只在轻量产物被误挂到其它路径时给出可读提示，正常流量到不了这里。
 */
const router = createRouter({
  history: createWebHistory(import.meta.env.VITE_BASE_URL || '/'),
  routes: [
    {
      name: 'studio_preview',
      path: '/studio/preview/:projectId/:pageId?',
      component: StudioPreview,
      meta: { title: '预览' }
    },
    { name: 'not_found', path: '/:pathMatch(.*)*', component: { render: renderNotFound } }
  ]
});

// 注入替身模块：业务 viewer 里经 '@/router' 取单例的调用点都指向这条最小路由
registerPreviewRouter(router);

/** 内联 Loading 淡出后再挂载，与主应用一致的平滑过渡 */
function dismissLoading(): Promise<void> {
  return new Promise(resolve => {
    const el = document.getElementById('app-loading');
    if (!el) {
      resolve();
      return;
    }
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    window.setTimeout(() => {
      el.remove();
      resolve();
    }, 260);
  });
}

async function setupPreviewApp() {
  const app = createApp({ render: () => h(RouterView) });
  app.config.errorHandler = (err, _instance, info) => {
    console.error('[StudioPreview] 渲染错误:', err, info);
  };

  app.use(createPinia());
  app.use(router);

  // 首屏路由解析完成（预览组件的 setup 已注册数据会话）再揭幕，避免 loading 消失后空闪
  await router.isReady();
  await dismissLoading();

  app.mount('#app');
}

setupPreviewApp();
