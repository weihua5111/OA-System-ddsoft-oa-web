<script setup lang="ts">
// 20261229-chenweihua：费控模块独立子系统外壳（自包含布局，参考 partner-shell / indicator-shell）。
// 职责：侧栏 + 顶栏常驻、主题注入、全局提示、演示数据开关转发；不承载业务规则。
// 子页经嵌套 RouterView 渲染进 main（key=leafRoute.path），跳转只换内容区，侧栏与顶栏不重建。
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { type GlobalThemeOverrides, NConfigProvider } from 'naive-ui';
import { useAppStore } from '@/store/modules/app';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import { dismissToast, ecToasts } from '../demo/store';
import { demoMode, setDemoMode } from '../demo/mode';
import { EXPENSE_ROUTES } from '../ai-native/semantic';
import ExpenseSidebar from './ExpenseSidebar.vue';
import ExpenseTopbar from './ExpenseTopbar.vue';

const ThemeDrawer = defineAsyncComponent(() => import('@/layouts/modules/theme-drawer/index.vue'));
// 20261230-chenweihua：费控走独立外壳（不经过 base-layout），AI 侧栏入口需在外壳内常驻挂载，
// 否则 /expense-control/workspace 等页面没有收起态悬浮按钮与 AI 侧栏。
const ModuleAiNativeEntry = defineAsyncComponent(
  () => import('@/views/_business/ai-native-shell/ModuleAiNativeEntry.vue')
);

const ecThemeOverrides: GlobalThemeOverrides = {
  common: {
    heightSmall: '30px',
    heightMedium: '30px'
  }
};

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();
const sideCollapsed = useSidebarCollapsed('expense-control');
const pageTitle = computed(() => (route.meta.title as string) || '费控管理');
const contentEl = ref<HTMLElement | null>(null);

watch(
  () => route.path,
  () => {
    nextTick(() => {
      if (contentEl.value) contentEl.value.scrollTop = 0;
    });
  }
);

function doSearch(keyword: string): void {
  router.push({ path: EXPENSE_ROUTES.usage, query: keyword ? { keyword } : {} }).catch(() => undefined);
}
function openTheme(): void {
  appStore.themeDrawerVisible = true;
}
function onToggleDemo(on: boolean): void {
  setDemoMode(on);
}
function openAi(): void {
  router.push(EXPENSE_ROUTES.workspace).catch(() => undefined);
}
</script>

<template>
  <div class="ec-app page-root" :class="{ 'ec-app--side-collapsed': sideCollapsed }">
    <ExpenseSidebar />
    <div class="ec-main">
      <ExpenseTopbar
        :title="pageTitle"
        :demo-mode="demoMode"
        @search="doSearch"
        @toggle-demo="onToggleDemo"
        @open-theme="openTheme"
        @open-ai="openAi"
      />
      <main ref="contentEl" class="ec-content">
        <NConfigProvider abstract :theme-overrides="ecThemeOverrides">
          <RouterView v-slot="{ Component, route: leafRoute }">
            <component :is="Component" :key="leafRoute.path" />
          </RouterView>
        </NConfigProvider>
      </main>
    </div>

    <TransitionGroup name="ec-toast" tag="div" class="ec-toast-wrap no-print">
      <div v-for="t in ecToasts" :key="t.id" class="ec-toast" :class="t.type" role="status">
        <span class="ec-toast-ico" />
        <span class="ec-toast-text">{{ t.text }}</span>
        <button type="button" class="ec-toast-close" aria-label="关闭提示" @click="dismissToast(t.id)">×</button>
      </div>
    </TransitionGroup>

    <ModuleAiNativeEntry />
    <ThemeDrawer />
  </div>
</template>

<style>
.ec-app,
.ec-app * {
  scrollbar-width: thin;
  scrollbar-color: rgb(var(--base-text-color) / 0.25) transparent;
}
.ec-app ::-webkit-scrollbar {
  width: 9px;
  height: 9px;
}
.ec-app ::-webkit-scrollbar-track {
  background: transparent;
}
.ec-app ::-webkit-scrollbar-thumb {
  background: rgb(var(--base-text-color) / 0.22);
  border-radius: 8px;
  border: 2px solid transparent;
  background-clip: content-box;
}
.ec-app ::-webkit-scrollbar-thumb:hover {
  background: rgb(var(--base-text-color) / 0.35);
  background-clip: content-box;
}

/* 费控页面共用面板（与 partner 的 pv-panel 同一手法，仅外壳内生效） */
.ec-app .ec-panel {
  min-width: 0;
  padding: 16px 20px;
  border: 1px solid var(--ec-border-soft);
  border-radius: var(--ec-radius);
  background: var(--ec-surface);
}
.ec-app .ec-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--ec-border-soft);
}
.ec-app .ec-panel-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--ec-text);
  white-space: nowrap;
}
.ec-app .ec-panel-extra {
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  color: var(--ec-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ec-app .ec-link {
  padding: 0;
  border: 0;
  background: none;
  color: var(--ec-primary);
  font-size: 12px;
  cursor: pointer;
}
.ec-app .ec-link:hover {
  opacity: 0.8;
}
.ec-app .ec-muted {
  color: var(--ec-muted);
  font-size: 12px;
}
.ec-app .ec-num {
  font-variant-numeric: tabular-nums;
}
.ec-app .ec-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.ec-app .ec-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}
.ec-app .ec-form-grid .span-2 {
  grid-column: 1 / -1;
}
.ec-app .ec-summary-row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  padding: 10px 14px;
  border: 1px solid var(--ec-border-soft);
  border-radius: var(--ec-radius);
  background: var(--ec-fill);
  font-size: 12px;
  color: var(--ec-text-2);
}
.ec-app .ec-summary-row b {
  color: var(--ec-text);
  font-variant-numeric: tabular-nums;
}

@media (prefers-reduced-motion: reduce) {
  .ec-app *,
  .ec-app *::before,
  .ec-app *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
  }
}

@media print {
  .ec-app .no-print,
  .ec-side,
  .ec-top {
    display: none !important;
  }
  .ec-app {
    display: block !important;
    height: auto !important;
    padding: 0 !important;
    overflow: visible !important;
  }
  .ec-content {
    padding: 0 !important;
    overflow: visible !important;
  }
}
</style>

<style scoped>
.ec-app {
  --ec-primary: rgb(var(--primary-color));
  --ec-primary-soft: rgb(var(--primary-color) / 0.12);
  --ec-primary-softer: rgb(var(--primary-color) / 0.07);
  --ec-surface: rgb(var(--container-bg-color));
  --ec-layout: rgb(var(--layout-bg-color));
  --ec-text: rgb(var(--base-text-color));
  --ec-text-2: rgb(var(--base-text-color) / 0.72);
  --ec-muted: rgb(var(--base-text-color) / 0.55);
  --ec-faint: rgb(var(--base-text-color) / 0.38);
  --ec-border: rgb(var(--base-text-color) / 0.12);
  --ec-border-soft: rgb(var(--base-text-color) / 0.08);
  --ec-fill: rgb(var(--base-text-color) / 0.045);
  --ec-radius: 6px;
  --ec-radius-sm: 4px;
  --ec-success: rgb(var(--success-color));
  --ec-warning: rgb(var(--warning-color));
  --ec-error: rgb(var(--error-color));
  --ec-info: rgb(var(--info-color));
  --ec-chart-1: rgb(var(--primary-color));
  --ec-chart-2: rgb(var(--success-color));
  --ec-chart-3: rgb(var(--warning-color));
  --ec-chart-4: rgb(var(--error-color));
  --ec-chart-5: rgb(var(--info-color));
  --ec-chart-6: color-mix(in srgb, rgb(var(--primary-color)) 45%, rgb(var(--warning-color)));

  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: stretch;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  box-sizing: border-box;
  padding: 12px;
  color: var(--ec-text);
  background: var(--ec-layout);
  font-family: inherit;
}
.ec-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}
.ec-content {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
  padding-right: 0;
}
:deep(.ec-body .n-data-table),
:deep(.n-data-table) {
  background: var(--ec-surface);
  border: 1px solid var(--ec-border);
  border-radius: var(--ec-radius);
  overflow: hidden;
}
:deep(.n-data-table .n-data-table__pagination) {
  padding: 12px 16px;
  border-top: 1px solid var(--ec-border-soft);
  flex: 0 0 auto;
}
.ec-toast-wrap {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 100;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ec-toast {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 260px;
  max-width: 400px;
  padding: 12px 16px;
  border: 1px solid var(--ec-border-soft);
  border-left: 3px solid var(--ec-primary);
  border-radius: var(--ec-radius);
  background: var(--ec-surface);
  box-shadow: 0 4px 16px rgb(0 0 0 / 0.12);
}
.ec-toast.success {
  border-left-color: var(--ec-success);
}
.ec-toast.warning {
  border-left-color: var(--ec-warning);
}
.ec-toast.error {
  border-left-color: var(--ec-error);
}
.ec-toast.info {
  border-left-color: var(--ec-info);
}
.ec-toast-ico {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
}
.ec-toast.success .ec-toast-ico {
  color: var(--ec-success);
}
.ec-toast.warning .ec-toast-ico {
  color: var(--ec-warning);
}
.ec-toast.error .ec-toast-ico {
  color: var(--ec-error);
}
.ec-toast.info .ec-toast-ico {
  color: var(--ec-info);
}
.ec-toast-text {
  flex: 1;
  font-size: 13px;
  color: var(--ec-text);
}
.ec-toast-close {
  border: 0;
  background: transparent;
  color: var(--ec-faint);
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}
.ec-toast-enter-active,
.ec-toast-leave-active {
  transition: all 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}
.ec-toast-enter-from,
.ec-toast-leave-to {
  opacity: 0;
  transform: translateX(40px);
}
</style>
