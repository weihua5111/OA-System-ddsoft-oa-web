<script setup lang="ts">
/**
 * 20261123-chenweihua：/crms 独立子系统外壳（与 /partner/dashboard、/crm 同一手法）。
 *
 * 结构：品牌侧栏（CrmsSidebar）+ 顶栏（CrmsTopbar）+ 内容区 RouterView。
 * 外壳挂在 /crms 父路由上（component: 'view.crmsShell'），子页只换内容区，
 * 跳页不重建侧栏/顶栏 —— 这是「看起来像一个独立子系统」的关键：
 * 若仍走 layout.base，外壳会落进 GlobalContent 的 <component :key="path">，每跳一页整壳重挂。
 *
 * 主题：完全继承主项目令牌（--crm-* 那套来自 views/crms/styles/crm-theme.css，暗色有单独映射），
 * 不引入第二套配色；侧栏/顶栏的底色、描边与页内面板同源。
 *
 * 依赖：CrmsSidebar、CrmsTopbar、shell/nav（面包屑）、app store（主题抽屉）、naive-ui。
 * 被依赖：store/modules/route/extended-views.ts 的 crmsShell。
 */
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { type GlobalThemeOverrides, NConfigProvider } from 'naive-ui';
import { useAppStore } from '@/store/modules/app';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import { findCrmsTrail } from './nav';
import CrmsSidebar from './CrmsSidebar.vue';
import CrmsTopbar from './CrmsTopbar.vue';
import { useAutoCollapsibleFilters } from './useAutoCollapsibleFilters';

const ThemeDrawer = defineAsyncComponent(() => import('@/layouts/modules/theme-drawer/index.vue'));

// 与 /crm、/partner 同一口径：small/medium 控件高度压到 30px，筛选条与按钮同高
const crmsThemeOverrides: GlobalThemeOverrides = {
  common: {
    heightSmall: '30px',
    heightMedium: '30px'
  }
};

const route = useRoute();
const appStore = useAppStore();

/** 20261228-chenweihua：与侧栏/顶栏共享收起状态；收起后主内容左右不留白 */
const sideCollapsed = useSidebarCollapsed('crms');

const pageTitle = computed(() => (route.meta.title as string) || 'CRM');
const trail = computed(() => findCrmsTrail(route.path));

const contentEl = ref<HTMLElement | null>(null);
// 所有列表页筛选条默认收起（docs/20261108-可折叠搜索筛选条实现指南.md）
useAutoCollapsibleFilters(contentEl);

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
  <div class="crms-app" :class="{ 'crms-app--side-collapsed': sideCollapsed }">
    <CrmsSidebar />

    <div class="crms-main">
      <CrmsTopbar :trail="trail" :page-title="pageTitle" @open-theme="openTheme" />

      <main ref="contentEl" class="crms-content">
        <NConfigProvider abstract :theme-overrides="crmsThemeOverrides">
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
/* 子系统内滚动条：细窄、跟随主题文字色（与 /crm 外壳一致） */
.crms-app,
.crms-app * {
  scrollbar-width: thin;
  scrollbar-color: rgb(var(--base-text-color) / 0.25) transparent;
}
.crms-app ::-webkit-scrollbar {
  width: 9px;
  height: 9px;
}
.crms-app ::-webkit-scrollbar-track {
  background: transparent;
}
.crms-app ::-webkit-scrollbar-thumb {
  background: rgb(var(--base-text-color) / 0.22);
  border-radius: 8px;
  border: 2px solid transparent;
  background-clip: content-box;
}
.crms-app ::-webkit-scrollbar-thumb:hover {
  background: rgb(var(--base-text-color) / 0.35);
  background-clip: content-box;
}

/**
 * 表格高度兜底（与 /crm 外壳同一条，原因见那份注释）：
 * 全局 global.css 的 E1~E3 规则依赖「卡片高度确定」，CRM 页面的面板卡是自适应高度，
 * 表体会被 flex-basis:0 压成 0，只剩表头一行。这里只放宽表体基准高度：
 * 卡片高度不确定时按内容铺开（页面自身滚动），卡片高度确定时仍由 flex-grow 撑满。
 */
.crms-content
  .n-card-content
  > .n-data-table:not(.n-data-table--flex-height)
  > .n-data-table-wrapper
  > .n-data-table-base-table
  > .n-data-table-base-table-body {
  flex-basis: auto;
  flex-shrink: 1;
}

@media (prefers-reduced-motion: reduce) {
  .crms-app *,
  .crms-app *::before,
  .crms-app *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
  }
}
</style>

<style scoped>
.crms-app {
  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: stretch;
  height: 100%;
  min-height: 0;
  width: 100%;
  overflow: hidden;
  box-sizing: border-box;
  padding: 12px;
  color: var(--crm-text);
  background: rgb(var(--layout-bg-color));
  font-family: inherit;
}

.crms-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.crms-content {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  /* 与 /partner、/crm 外壳同口径：外框 12px 留白，内容区只补上/左，右/下留白由外框承担 */
  padding: 12px;
  padding-right: 0;
  /* 20261123-chenweihua：按需求去掉内容区底部 12px 留白（仅本元素，不影响全局） */
  padding-bottom: 0;
  background: rgb(var(--layout-bg-color));
}

/* 20261228-chenweihua：侧栏收起后主内容左右贴边、无左右留白；展开态保持原样（左侧有留白、右侧无留白） */
/* 20261228-chenweihua：侧栏收起后保留外壳默认四周边距，使左右间距与上下间距一致；仅内容区去掉额外左右内边距 */
.crms-app--side-collapsed .crms-content {
  margin-left: 0;
  margin-right: 0;
  padding-left: 0;
  padding-right: 0;
}
</style>
