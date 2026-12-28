<script setup lang="ts">
// 20261127-chenweihua：问答独立子系统外壳（与 /partner 的 partner-shell、/pm 的 pm-shell 同一手法）。
// 结构：父路由常驻组件 → 左侧栏 + 顶栏 + 内容路由出口；跳转只换内容区，整壳不重建。
// 主菜单只保留「问答」一个入口，子页全部 hideInMenu，进来即独立小系统。
// 依赖：vue-router、pinia(app store)、主项目 ThemeDrawer、AnswerSidebar、AnswerTopbar、demo/mode、demo/source。
// 约束：配色完全继承主系统 :root 主题令牌（下方 --pv-* 别名），明暗/主题色自动联动；数据源开关只切 demo 层。
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NConfigProvider } from 'naive-ui';
import type { GlobalThemeOverrides } from 'naive-ui';
import { useAppStore } from '@/store/modules/app';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import { demoMode } from './demo/mode';
import { setDemo } from './demo/source';
import AnswerSidebar from './components/AnswerSidebar.vue';
import AnswerTopbar from './components/AnswerTopbar.vue';

const ThemeDrawer = defineAsyncComponent(() => import('@/layouts/modules/theme-drawer/index.vue'));

// 与伙伴/PM 同口径：small/medium 控件高度压到 30px，顶栏搜索与按钮同高
const answerThemeOverrides: GlobalThemeOverrides = {
  common: {
    heightSmall: '30px',
    heightMedium: '30px'
  }
};

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();

/** 20261228-chenweihua：与侧栏/顶栏共享收起状态；收起后主内容左右不留白 */
const sideCollapsed = useSidebarCollapsed('answer');

const pageTitle = computed(() => (route.meta.title as string) || '问答广场');

/*
  外壳常驻后 .answer-content 不再随页面销毁重建，切页会沿用上一页滚动位置
  （从滚到底的广场点进详情，详情一进来就是半截）。路径变化后滚回顶部；
  nextTick 等新页 DOM 落地再置零，否则旧页的 scrollHeight 会把 scrollTop 夹回非 0。
*/
const contentEl = ref<HTMLElement | null>(null);
watch(
  () => route.path,
  () => {
    nextTick(() => {
      if (contentEl.value) contentEl.value.scrollTop = 0;
    });
  }
);

function onSearch(keyword: string): void {
  router.push({ path: '/answer', query: keyword ? { keyword } : {} });
}

function onToggleDemo(on: boolean): void {
  setDemo(on);
}

function openTheme(): void {
  appStore.themeDrawerVisible = true;
}
</script>

<template>
  <div class="answer-app page-root" :class="{ 'answer-app--side-collapsed': sideCollapsed }">
    <!-- page-root 由外壳自己承担：用户设了系统背景时 .answer-app 的实色底不能盖住背景（同 partner/pm） -->
    <AnswerSidebar />

    <div class="answer-main">
      <AnswerTopbar
        :title="pageTitle"
        :demo-mode="demoMode"
        @search="onSearch"
        @toggle-demo="onToggleDemo"
        @open-theme="openTheme"
      />

      <main ref="contentEl" class="answer-content">
        <NConfigProvider abstract :theme-overrides="answerThemeOverrides">
          <!--
            key 只用 leafRoute.path、不用 fullPath：路径变了才重挂（detail/:id 换题必须重载），
            仅 query 变化（广场 ?keyword=x、提问 ?id=x）不重挂，避免输入/滚动状态被自己触发的跳转冲掉。
          -->
          <RouterView v-slot="{ Component, route: leafRoute }">
            <component :is="Component" :key="leafRoute.path" />
          </RouterView>
        </NConfigProvider>
      </main>
    </div>

    <ThemeDrawer />
  </div>
</template>

<style>
/* 子系统内滚动条（继承主题文字色，与 partner/pm 一致） */
.answer-app,
.answer-app * {
  scrollbar-width: thin;
  scrollbar-color: rgb(var(--base-text-color) / 0.25) transparent;
}
.answer-app ::-webkit-scrollbar {
  width: 9px;
  height: 9px;
}
.answer-app ::-webkit-scrollbar-track {
  background: transparent;
}
.answer-app ::-webkit-scrollbar-thumb {
  background: rgb(var(--base-text-color) / 0.22);
  border-radius: 8px;
  border: 2px solid transparent;
  background-clip: content-box;
}
.answer-app ::-webkit-scrollbar-thumb:hover {
  background: rgb(var(--base-text-color) / 0.35);
  background-clip: content-box;
}

@media (prefers-reduced-motion: reduce) {
  .answer-app *,
  .answer-app *::before,
  .answer-app *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
  }
}
</style>

<style scoped>
/* 主题令牌别名：全部映射 :root 主题变量，随主题色/明暗/圆角联动 */
.answer-app {
  --pv-primary: rgb(var(--primary-color));
  --pv-primary-soft: rgb(var(--primary-color) / 0.12);
  --pv-primary-softer: rgb(var(--primary-color) / 0.07);
  --pv-surface: rgb(var(--container-bg-color));
  --pv-layout: rgb(var(--layout-bg-color));
  --pv-text: rgb(var(--base-text-color));
  --pv-text-2: rgb(var(--base-text-color) / 0.72);
  --pv-muted: rgb(var(--base-text-color) / 0.55);
  --pv-faint: rgb(var(--base-text-color) / 0.38);
  --pv-border: rgb(var(--base-text-color) / 0.12);
  --pv-border-soft: rgb(var(--base-text-color) / 0.08);
  --pv-fill: rgb(var(--base-text-color) / 0.045);
  --pv-radius: 6px;
  --pv-radius-sm: 4px;
  --pv-success: rgb(var(--success-color));
  --pv-warning: rgb(var(--warning-color));
  --pv-error: rgb(var(--error-color));
  --pv-info: rgb(var(--info-color));

  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: stretch;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  /* 不再经过 GlobalContent 的 page-host，四周 12px 外框留白由外壳自己承担（同 partner/pm） */
  box-sizing: border-box;
  padding: 12px;
  color: var(--pv-text);
  background: var(--pv-layout);
  font-family: inherit;
}

.answer-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.answer-content {
  flex: 1;
  overflow-y: auto;
  /* 页面根自带 16px 内边距（广场/提问/详情/我的/管理），这里不再叠加，避免双重留白 */
  padding: 0;
}

/* 窄屏：侧栏变顶部导航条，整体改纵向布局 */
@media (max-width: 860px) {
  .answer-app {
    flex-direction: column;
    padding: 8px;
  }

  .answer-main {
    min-height: 0;
  }
}

/* 20261228-chenweihua：侧栏收起后主内容左右贴边、无左右留白；展开态保持原样（左侧有留白、右侧无留白） */
/* 20261228-chenweihua：侧栏收起后保留外壳默认四周边距，使左右间距与上下间距一致；仅内容区去掉额外左右内边距 */
.answer-app--side-collapsed .answer-content {
  margin-left: 0;
  margin-right: 0;
  padding-left: 0;
  padding-right: 0;
}
</style>
