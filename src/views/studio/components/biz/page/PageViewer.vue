<!--
  20261006-chenweihua
  PageViewer — 页面容器（站内路由挂组件 / 第三方 iframe 嵌入）
  替代 design/editor 中散落在 useHandleCreate 和 index.vue 的占位逻辑
  20261217-chenweihua：三根灰条的骨架屏按要求去掉。它本身还有个死状态 ——
  loaded 只由 iframe 的 @load 置真，而没配 URL 时压根不渲染 iframe，骨架就永久留在画布上，
  和下面的「配置页面 URL」占位叠在一起（截图里那三条灰杠）。骨架形状与真实页面无关，
  去掉后未加载期间直接露出容器底色，等 iframe 淡入即可。
  20261217-chenweihua：站内路由不再用 iframe，改为就地挂载目标页组件 ——
  iframe 嵌自己的站点等于把整个前端应用在子 realm 里重启一遍（重新下载入口 chunk、
  重新初始化 Pinia/登录态、重新拉一次 /system/menu/getRouters），点开明显要等一下；
  就地挂载完全绕开这些，且与主应用共用同一份内存 token 和 axios 实例。第三方地址仍走 iframe。
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * PageViewer — 页面容器（站内挂组件 / 第三方 iframe）
 */
import { computed, defineAsyncComponent, ref } from 'vue';
import type { Component } from 'vue';
import { useRouter } from 'vue-router';
import type { Router } from 'vue-router';
import type { PageConfig } from '../../../types/business';

interface Props {
  config: PageConfig;
  width?: number;
  height?: number;
}

const props = withDefaults(defineProps<Props>(), {
  width: 400,
  height: 300
});

/**
 * 20261217-chenweihua：取地址里的站内 path（可能带 query/hash，由 resolveInnerView 再判）；
 * 非站内 / 解析失败返回空串，交给 iframe 分支。
 */
function internalPathOf(url: string): string {
  // 以 / 开头即站内绝对路径；负向前瞻排除 // 与 /\ —— 浏览器会把 \ 规范成 /，
  // "/\evil.com" 实际等价协议相对地址 "//evil.com"，会加载外部站点
  if (/^\/(?![/\\])/.test(url)) return url;
  try {
    const parsed = new URL(url);
    return parsed.origin === window.location.origin ? parsed.pathname + parsed.search + parsed.hash : '';
  } catch {
    // 非绝对地址（如 "abc.html"）按站外处理
    return '';
  }
}

/**
 * 20261217-chenweihua：把站内路由地址解析成可直接挂载的页面组件，解析不出来返回 null（回退 iframe）。
 * 判定口径逐条对齐已上线的 app-launcher.vue（L183-223），两条路径行为保持一致：
 *   1. 只认站内地址：/ 开头的相对路径，或 origin 与当前站点相同的绝对地址
 *      （【菜单】的「显示容器」注入给本组件的就是 resolveSafeIframeUrl 归一化后的绝对 href）；
 *   2. 带 query / hash 的不内联：内联挂载不经过路由跳转，页面里的 useRoute() 读到的是宿主
 *      （设计器 / 预览页）当前路由，参数拿不到，硬挂会渲染出错误内容；
 *   3. 带动态段（如 /info/news/detail/:id）同理不内联；站外配置的地址若命中 catch-all 404 记录，
 *      也会因为 params 非空在这里被排除掉；
 *   4. 命中的若是「仍有子路由的布局节点」（只配了 /system，而页面其实在 /system/user），内联挂载
 *      时它自己的 <RouterView> 没有子路由可渲染，会把整套布局外壳塞进容器，同样回退 iframe
 *      —— 由完整应用去处理它的路由重定向。
 */
function resolveInnerView(router: Router | undefined, raw?: string): Component | null {
  if (!router || !raw) return null;
  const path = internalPathOf(raw.trim());
  if (!path || /[?#]/.test(path)) return null;
  const { matched, params } = router.resolve(path);
  if (Object.keys(params).length) return null;
  const record = matched[matched.length - 1];
  if (!record || record.children.length) return null;
  const target = record.components?.default as Component | (() => Promise<unknown>) | undefined;
  if (!target) return null;
  // 路由表里登记的绝大多数是 () => import('...') 懒加载器（零参函数）；
  // 静态 import 的布局/页面已经是组件对象，直接返回
  if (typeof target === 'function' && target.length === 0) {
    return defineAsyncComponent(target as () => Promise<Component | { default: Component }>);
  }
  return target as Component;
}

const loaded = ref(false);

/** 单测直接挂载时没有 router provider，useRouter() 返回 undefined → 走 iframe，与改动前一致 */
const router = useRouter();

/** 站内页面组件；为空表示当前地址只能走 iframe。computed 只在 url 变化时重算，无额外监听 */
const innerView = computed(() => resolveInnerView(router, props.config.url));
</script>

<template>
  <div class="page-viewer" :style="{ width: width + 'px', height: height + 'px' }">
    <!-- 站内路由：就地挂页面组件，不重启整个应用（key 用 url，换地址才重挂） -->
    <div v-if="innerView" class="page-viewer__inner">
      <component :is="innerView" :key="config.url" />
    </div>
    <iframe
      v-else-if="config.url"
      :src="config.url"
      class="page-viewer__iframe"
      :class="{ 'is-loaded': loaded }"
      frameborder="0"
      @load="loaded = true"
    />
    <div v-else class="page-viewer__placeholder">
      <i class="i-lucide-file-text" />
      <span>配置页面 URL</span>
    </div>
  </div>
</template>

<style scoped>
.page-viewer {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
}
/* 内联挂载的页面：容器尺寸是固定的 px，页面比它高/宽时在这层滚动，
   表现与 iframe 内的滚动条一致；不给它加底色，沿用容器背景 */
.page-viewer__inner {
  width: 100%;
  height: 100%;
  overflow: auto;
}
.page-viewer__iframe {
  width: 100%;
  height: 100%;
  opacity: 0;
  transition: opacity 0.3s ease;
}
.page-viewer__iframe.is-loaded {
  opacity: 1;
}
.page-viewer__placeholder {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: #9ca3af;
}
.page-viewer__placeholder i {
  width: 32px;
  height: 32px;
}
</style>
