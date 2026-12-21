<script setup lang="ts">
// 20261123-chenweihua：CRM 客户管理独立子系统外壳。
// 结构对齐 /partner 的 partner-shell：父路由常驻组件 → 侧栏 + 顶栏 + 内容路由出口，
// 子页只换内容区，跳转不重建整壳；数据源开关与主题抽屉都收在顶栏。
// 依赖：vue-router、pinia(app store)、主项目 ThemeDrawer、demo/mode、demo/source、CrmSidebar、CrmTopbar。
// 被依赖：routes/index.ts 里 /crm 父路由（view.crmShell）。
// 约束：UI 与配色完全继承主项目主题（:root 主题令牌 → --pv-* 别名），明暗模式/主题色自动联动；
// 演示数据与后台接口的切换只走 toggleCrmDemo 一个入口。
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { type GlobalThemeOverrides, NAlert, NConfigProvider } from 'naive-ui';
import { useAppStore } from '@/store/modules/app';
import { backendReady, demoMode } from './demo/mode';
import { dataEpoch, ensureCrmData, toggleCrmDemo } from './demo/source';
import { wiredSummary } from './demo/catalog';
import CrmSidebar from './components/CrmSidebar.vue';
import CrmTopbar from './components/CrmTopbar.vue';

const ThemeDrawer = defineAsyncComponent(() => import('@/layouts/modules/theme-drawer/index.vue'));

// 与伙伴域同一口径：把 small/medium 控件高度压到 30px，检索条的按钮与输入框同高
const crmThemeOverrides: GlobalThemeOverrides = {
  common: {
    heightSmall: '30px',
    heightMedium: '30px'
  }
};

const route = useRoute();
const appStore = useAppStore();

const pageTitle = computed(() => (route.meta.title as string) || '客户管理');
const wired = computed(() => wiredSummary());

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

async function onToggleDemo(on: boolean): Promise<void> {
  await toggleCrmDemo(on);
}

// 20261123-chenweihua：顶栏「返回 OA」已改为用户头像（UserAvatar 下拉回主系统），backToOa 随之移除

// 演示态是同步播种，必须在 setup 里执行：外壳作为父路由时，子页 mounted 早于外壳 mounted
ensureCrmData();
</script>

<template>
  <div class="crm-app page-root">
    <CrmSidebar />

    <div class="crm-main">
      <CrmTopbar
        :title="pageTitle"
        :demo-mode="demoMode"
        :backend-ready="backendReady"
        @toggle-demo="onToggleDemo"
        @open-theme="openTheme"
      />

      <NAlert v-if="!demoMode" type="warning" :bordered="false" class="backend-banner">
        演示数据已关闭：已接入后台的 {{ wired.wired }}/{{ wired.total }} 个页面走 /crm/** 接口{{
          backendReady ? '。' : '（后台未就绪，当前显示空数据）。'
        }}未接入的页面显示空态，补接口后自动生效。
      </NAlert>

      <main ref="contentEl" class="crm-content">
        <NConfigProvider abstract :theme-overrides="crmThemeOverrides">
          <!-- key 带 dataEpoch：切换数据源后当前页重挂并重新取数；仅 query 变化不重挂 -->
          <RouterView v-slot="{ Component, route: leafRoute }">
            <component :is="Component" :key="`${leafRoute.path}:${dataEpoch}`" />
          </RouterView>
        </NConfigProvider>
      </main>
    </div>

    <ThemeDrawer />
  </div>
</template>

<style>
/* 子系统内滚动条（继承主题文字色） */
.crm-app,
.crm-app * {
  scrollbar-width: thin;
  scrollbar-color: rgb(var(--base-text-color) / 0.25) transparent;
}
.crm-app ::-webkit-scrollbar {
  width: 9px;
  height: 9px;
}
.crm-app ::-webkit-scrollbar-track {
  background: transparent;
}
.crm-app ::-webkit-scrollbar-thumb {
  background: rgb(var(--base-text-color) / 0.22);
  border-radius: 8px;
  border: 2px solid transparent;
  background-clip: content-box;
}
.crm-app ::-webkit-scrollbar-thumb:hover {
  background: rgb(var(--base-text-color) / 0.35);
  background-clip: content-box;
}

/* 20261123：CRM 旧页表格高度兜底。
   全局 global.css 的 E1~E3 规则依赖「卡片高度确定」，而 CRM 旧页的 NCard 多为自适应高度
   （父容器只是 height:100% 的普通块级），此时表体 flex-basis:0 会被压成 0，只剩表头。
   这里只放宽表体基准高度：卡片高度不确定时按内容自然铺开（页面自身滚动），
   卡片高度确定时仍由 flex-grow 撑满剩余空间。仅作用于本子系统，不影响主 OA。 */
.crm-content
  .n-card-content
  > .n-data-table:not(.n-data-table--flex-height)
  > .n-data-table-wrapper
  > .n-data-table-base-table
  > .n-data-table-base-table-body {
  flex-basis: auto;
  flex-shrink: 1;
}

@media (prefers-reduced-motion: reduce) {
  .crm-app *,
  .crm-app *::before,
  .crm-app *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
  }
}
</style>

<style scoped>
/* 主题令牌别名：随主题色 / 明暗 / 圆角联动 */
.crm-app {
  --pv-primary: rgb(var(--primary-color));
  --pv-primary-soft: rgb(var(--primary-color) / 0.12);
  --pv-primary-softer: rgb(var(--primary-color) / 0.07);
  /* 20261221-chenweihua：补齐 KPI 卡片语义色令牌，与 /pm/index 保持一致 */
  --pv-warning: rgb(var(--warning-color));
  --pv-error: rgb(var(--error-color));
  --pv-info: rgb(var(--info-color));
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
  color: var(--pv-text);
  background: var(--pv-layout);
  font-family: inherit;
}

.crm-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: var(--pv-layout);
}

.backend-banner {
  margin: 12px 12px 0;
  border-radius: var(--pv-radius);
}

.crm-content {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
  padding-right: 0;
  /* 20261123-chenweihua：底部内边距归零，去掉内容区底部多余的 12px 留白 */
  padding-bottom: 0;
}
</style>
