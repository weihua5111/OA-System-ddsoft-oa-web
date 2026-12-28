<script setup lang="ts">
// 20261119-chenweihua：信息平台常驻外壳，布局对齐 partner-shell / indicator-shell（左导航 + 顶栏 + 右侧内容区）。
// 依赖：vue-router、pinia（app store）、主项目 ThemeDrawer、InfoSidebar、InfoTopbar。
// 被依赖：routes/index.ts 里 /info 父路由的组件（view.infoShell）。
// 约束：UI 与配色完全继承主项目主题——自定义表面/文字/主色/圆角一律走 :root 主题变量
// （下方 --inf-* 别名），随主题色与明暗模式联动；主题设置与主系统共用同一 store。
// 外壳挂父路由这一层才常驻：App.vue 根 RouterView 无 key，跳转只换内容区，侧栏与顶栏不重建。
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useAppStore } from '@/store/modules/app';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import InfoSidebar from './components/InfoSidebar.vue';
import InfoTopbar from './components/InfoTopbar.vue';

const ThemeDrawer = defineAsyncComponent(() => import('@/layouts/modules/theme-drawer/index.vue'));
// 20261227-chenweihua：/info/* 走独立外壳（不经过 base-layout），AI 原生入口需在外壳内挂载；
// 组件内部按路由前缀匹配，只有 /info/portal 会渲染入口，其他 /info 页面不受影响。
const ModuleAiNativeEntry = defineAsyncComponent(
  () => import('@/views/_business/ai-native-shell/ModuleAiNativeEntry.vue')
);

const route = useRoute();
const appStore = useAppStore();

/** 20261228-chenweihua：与侧栏/顶栏共享收起状态；收起后保持外壳默认左右边距（与上下一致） */
const sideCollapsed = useSidebarCollapsed('info');

const pageTitle = computed(() => (route.meta.title as string) || '信息平台');

// 20261123-_full=1 全屏标记：门户页自身也带 _full=1（仅用于隐藏主系统框架），
// 外壳自己的侧栏/顶栏必须保留；只有「文章详情 + _full=1」（新标签页打开场景）
// 才一并隐藏外壳导航，新标签页里只保留业务内容区。
const isFullscreen = computed(
  () => route.query._full === '1' && route.path.startsWith('/info/news/detail/') // eslint-disable-line no-underscore-dangle -- URL 查询参数名，与 base-layout 同口径，不可改名
);

// 20261119-chenweihua：外壳常驻后内容滚动容器不随页面销毁重建，切页会沿用上一页滚动位置；
// 路径变化后 nextTick 等新页 DOM 落地再滚回顶部，否则旧页撑出的 scrollHeight 会把 scrollTop 夹回非 0。
const contentEl = ref<HTMLElement | null>(null);
watch(
  () => route.path,
  () => {
    nextTick(() => {
      if (contentEl.value) contentEl.value.scrollTop = 0;
    });
  }
);

function openTheme(): void {
  appStore.themeDrawerVisible = true;
}
</script>

<template>
  <div class="inf-app page-root" :class="{ 'inf-app--side-collapsed': sideCollapsed }">
    <!--
      page-root：外壳自己当布局后不再经过 GlobalContent，用户设系统背景时由该标记透出背景（见 global.css）。
      注释写在根元素内部：App.vue 的 RouterView 会向本页透传 class，保持单根避免属性继承告警。
    -->
    <!-- 20261123-文章详情全屏模式（_full=1）下隐藏外壳自身导航，只渲染内容区；门户页保留导航 -->
    <InfoSidebar v-if="!isFullscreen" />

    <div class="inf-main">
      <InfoTopbar v-if="!isFullscreen" :title="pageTitle" @open-theme="openTheme" />

      <main ref="contentEl" class="inf-content">
        <!-- key 只用 leafRoute.path：路径变了才重挂（detail/:id 换文章必须重载），仅 query 变化不重挂 -->
        <RouterView v-slot="{ Component, route: leafRoute }">
          <component :is="Component" :key="leafRoute.path" />
        </RouterView>
      </main>
    </div>

    <ThemeDrawer />
    <!-- 20261227-chenweihua：信息门户 AI 原生入口（仅 /info/portal 命中） -->
    <ModuleAiNativeEntry />
  </div>
</template>

<style>
/* 20261119-chenweihua：外壳内统一细滚动条，继承主题文字色，与 partner / indicator 外壳同一观感 */
.inf-app,
.inf-app * {
  scrollbar-width: thin;
  scrollbar-color: rgb(var(--base-text-color) / 0.25) transparent;
}
.inf-app ::-webkit-scrollbar {
  width: 9px;
  height: 9px;
}
.inf-app ::-webkit-scrollbar-track {
  background: transparent;
}
.inf-app ::-webkit-scrollbar-thumb {
  background: rgb(var(--base-text-color) / 0.22);
  border-radius: 8px;
  border: 2px solid transparent;
  background-clip: content-box;
}
.inf-app ::-webkit-scrollbar-thumb:hover {
  background: rgb(var(--base-text-color) / 0.35);
  background-clip: content-box;
}

/* 系统开启「减少动态效果」时，外壳内的脉冲/过渡全部停掉 */
@media (prefers-reduced-motion: reduce) {
  .inf-app *,
  .inf-app *::before,
  .inf-app *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
  }
}
</style>

<style scoped>
/* 主项目主题变量别名：全部映射 :root 主题令牌，随主题色/明暗/圆角联动（口径同 partner 外壳 --pv-*） */
.inf-app {
  --inf-primary: rgb(var(--primary-color));
  --inf-primary-soft: rgb(var(--primary-color) / 0.12);
  --inf-surface: rgb(var(--container-bg-color));
  --inf-layout: rgb(var(--layout-bg-color));
  --inf-text: rgb(var(--base-text-color));
  --inf-text-2: rgb(var(--base-text-color) / 0.72);
  --inf-muted: rgb(var(--base-text-color) / 0.55);
  --inf-faint: rgb(var(--base-text-color) / 0.38);
  --inf-border: rgb(var(--base-text-color) / 0.12);
  --inf-border-soft: rgb(var(--base-text-color) / 0.08);
  --inf-fill: rgb(var(--base-text-color) / 0.045);
  --inf-radius: 6px; /* 与 partner / indicator 外壳同基准圆角 */

  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: stretch;
  height: 100%;
  min-height: 0;
  width: 100%;
  overflow: hidden;
  /* 外壳升为顶层布局后不再经过 GlobalContent 的 page-host，四周 12px 外框留白由外壳自己承担；
     .inf-content 右/下不留白依赖这份四周留白，上/左另有 12px 内间距，两者配套。 */
  box-sizing: border-box;
  padding: 12px;
  color: var(--inf-text);
  background: var(--inf-layout);
  font-family: inherit;
}
.inf-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.inf-content {
  flex: 1;
  overflow-y: auto;
  /* 20261123-chenweihua：内容区上/左留白 12px，右/下保持 0 由外框 .inf-app 的四周 12px 承担 */
  padding: 12px 0 0 12px;
}

/* 20261228-chenweihua：侧栏收起后保持外壳默认四周边距（左右与上下一致）；仅内容区去掉额外左右内边距，展开态保持原样 */
/* 20261228-chenweihua：侧栏收起后保留外壳默认四周边距，使左右间距与上下间距一致；仅内容区去掉额外左右内边距 */
.inf-app--side-collapsed .inf-content {
  margin-left: 0;
  margin-right: 0;
  padding-left: 0;
  padding-right: 0;
}
</style>
