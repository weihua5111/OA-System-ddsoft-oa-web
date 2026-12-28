<script setup lang="ts">
// 20261119-chenweihua：指标在线动态监测常驻外壳，布局对齐 partner-shell（左导航 + 顶栏 + 右侧内容区）。
// 依赖：vue-router、pinia（app store）、主项目 ThemeDrawer、ImSidebar、ImTopbar。
// 被依赖：routes/index.ts 里 /indicator 父路由的组件（view.indicatorShell）。
// 约束：UI 与配色完全继承主项目主题——自定义表面/文字/主色/圆角一律走 :root 主题变量
// （下方 --im-* 别名），随主题色与明暗模式联动；主题设置与主系统共用同一 store。
// 外壳挂父路由这一层才常驻：App.vue 根 RouterView 无 key，跳转只换内容区，侧栏与顶栏不重建。
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useAppStore } from '@/store/modules/app';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import ImSidebar from './components/ImSidebar.vue';
import ImTopbar from './components/ImTopbar.vue';

const ThemeDrawer = defineAsyncComponent(() => import('@/layouts/modules/theme-drawer/index.vue'));

const route = useRoute();
const appStore = useAppStore();

/** 20261228-chenweihua：与侧栏/顶栏共享收起状态；收起后主内容左右不留白 */
const sideCollapsed = useSidebarCollapsed('indicator');

const pageTitle = computed(() => (route.meta.title as string) || '指标在线动态监测');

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
  <div class="im-app page-root" :class="{ 'im-app--side-collapsed': sideCollapsed }">
    <!--
      page-root：外壳自己当布局后不再经过 GlobalContent，用户设系统背景时由该标记透出背景（见 global.css）。
      注释写在根元素内部：App.vue 的 RouterView 会向本页透传 class，保持单根避免属性继承告警。
    -->
    <ImSidebar />

    <div class="im-main">
      <ImTopbar :title="pageTitle" @open-theme="openTheme" />

      <main ref="contentEl" class="im-content">
        <!-- key 只用 leafRoute.path：路径变了才重挂（detail/:id 换指标必须重载），仅 query 变化不重挂 -->
        <RouterView v-slot="{ Component, route: leafRoute }">
          <component :is="Component" :key="leafRoute.path" />
        </RouterView>
      </main>
    </div>

    <ThemeDrawer />
  </div>
</template>

<style>
/* 20261119-chenweihua：外壳内统一细滚动条，继承主题文字色，与 partner 外壳同一观感 */
.im-app,
.im-app * {
  scrollbar-width: thin;
  scrollbar-color: rgb(var(--base-text-color) / 0.25) transparent;
}
.im-app ::-webkit-scrollbar {
  width: 9px;
  height: 9px;
}
.im-app ::-webkit-scrollbar-track {
  background: transparent;
}
.im-app ::-webkit-scrollbar-thumb {
  background: rgb(var(--base-text-color) / 0.22);
  border-radius: 8px;
  border: 2px solid transparent;
  background-clip: content-box;
}
.im-app ::-webkit-scrollbar-thumb:hover {
  background: rgb(var(--base-text-color) / 0.35);
  background-clip: content-box;
}

/* 系统开启「减少动态效果」时，外壳内的脉冲/过渡全部停掉 */
@media (prefers-reduced-motion: reduce) {
  .im-app *,
  .im-app *::before,
  .im-app *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
  }
}
</style>

<style scoped>
/* 主项目主题变量别名：全部映射 :root 主题令牌，随主题色/明暗/圆角联动（口径同 partner 外壳 --pv-*） */
.im-app {
  --im-primary: rgb(var(--primary-color));
  --im-primary-soft: rgb(var(--primary-color) / 0.12);
  --im-surface: rgb(var(--container-bg-color));
  --im-layout: rgb(var(--layout-bg-color));
  --im-text: rgb(var(--base-text-color));
  --im-text-2: rgb(var(--base-text-color) / 0.72);
  --im-muted: rgb(var(--base-text-color) / 0.55);
  --im-faint: rgb(var(--base-text-color) / 0.38);
  --im-border: rgb(var(--base-text-color) / 0.12);
  --im-border-soft: rgb(var(--base-text-color) / 0.08);
  --im-fill: rgb(var(--base-text-color) / 0.045);
  --im-radius: 6px; /* 与 partner 外壳同基准圆角 */
  --im-warning: rgb(var(--warning-color));

  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: stretch;
  height: 100%;
  min-height: 0;
  width: 100%;
  overflow: hidden;
  /* 外壳升为顶层布局后不再经过 GlobalContent 的 page-host，四周 12px 外框留白由外壳自己承担；
     .im-content 的 padding-right:0 依赖这份右留白，两者配套。 */
  box-sizing: border-box;
  padding: 12px;
  color: var(--im-text);
  background: var(--im-layout);
  font-family: inherit;
}
.im-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.im-content {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
  /* 右侧留白单独归零：外框 .im-app 已带右间距，内容区再留会双重留白 */
  padding-right: 0;
}

/* 20261228-chenweihua：侧栏收起后主内容左右贴边、无左右留白；展开态保持原样（左侧有留白、右侧无留白） */
/* 20261228-chenweihua：侧栏收起后保留外壳默认四周边距，使左右间距与上下间距一致；仅内容区去掉额外左右内边距 */
.im-app--side-collapsed .im-content {
  margin-left: 0;
  margin-right: 0;
  padding-left: 0;
  padding-right: 0;
}
</style>
