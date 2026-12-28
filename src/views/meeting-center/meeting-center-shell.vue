<script setup lang="ts">
// 会议中心外壳（自包含左导航 + 顶栏 + 内容出口 + 演示/后台切换），手法与 partner-shell 一致。
// 依赖：vue-router、theme store、McSidebar、McTopbar、demo/store、demo/mode、demo/source。被依赖：/meeting-center 父路由。
// 约束：外壳挂在父路由才常驻，跳子页只换内容区；配色全部继承 :root 主题变量；数据源切换不在页面内各自处理。
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { type GlobalThemeOverrides, NConfigProvider } from 'naive-ui';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import { dismissToast, toasts } from './demo/store';
import { demoMode, setDemoMode } from './demo/mode';
import { ensureMeetingData, reloadMeetingData } from './demo/source';
import McSidebar from './components/McSidebar.vue';
import McTopbar from './components/McTopbar.vue';

defineOptions({ name: 'MeetingCenterShell' });

const ThemeDrawer = defineAsyncComponent(() => import('@/layouts/modules/theme-drawer/index.vue'));

const pvThemeOverrides: GlobalThemeOverrides = {
  common: {
    heightSmall: '30px',
    heightMedium: '30px'
  }
};

const route = useRoute();
const router = useRouter();

/** 20261228-chenweihua：与侧栏/顶栏共享收起状态；收起后主内容左右不留白 */
const sideCollapsed = useSidebarCollapsed('meeting-center');

const pageTitle = computed(() => (route.meta.title as string) || '工作台');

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
  router.push({ path: '/meeting-center/meeting', query: keyword ? { keyword } : {} });
}

function onToggleDemo(on: boolean): void {
  setDemoMode(on);
  reloadMeetingData();
}

// 外壳常驻后子页 setup/mounted 早于外壳 mounted，初始化必须在 setup 同步发起
ensureMeetingData();
</script>

<template>
  <div class="mc-app page-root" :class="{ 'mc-app--side-collapsed': sideCollapsed }">
    <McSidebar />
    <div class="mc-main">
      <McTopbar :title="pageTitle" :demo-mode="demoMode" @search="doSearch" @toggle-demo="onToggleDemo" />
      <main ref="contentEl" class="mc-content">
        <NConfigProvider abstract :theme-overrides="pvThemeOverrides">
          <RouterView v-slot="{ Component, route: leafRoute }">
            <component :is="Component" :key="leafRoute.path" />
          </RouterView>
        </NConfigProvider>
      </main>
    </div>

    <TransitionGroup name="mc-toast" tag="div" class="toast-wrap">
      <div v-for="t in toasts" :key="t.id" class="toast" :class="t.type">
        <span class="toast-ico" />
        <span class="toast-text">{{ t.text }}</span>
        <button
          v-if="t.undo"
          class="toast-undo"
          @click="
            t.undo();
            dismissToast(t.id);
          "
        >
          撤销
        </button>
        <button class="toast-close" @click="dismissToast(t.id)">×</button>
      </div>
    </TransitionGroup>

    <ThemeDrawer />
  </div>
</template>

<style>
/*
20261218-chenweihua：配色一律继承 :root 系统主题变量（与 partner-shell 同口径）。
主色/表面/文字/边框/圆角都从系统令牌派生，切换主题色或明暗时全模块跟随；
不写死任何语义色。圆角用系统 --app-radius（Arco 基准），与项目其余页面一致。
*/
.mc-app {
  --mc-primary: rgb(var(--primary-color));
  --mc-primary-soft: rgb(var(--primary-color) / 0.12);
  --mc-primary-softer: rgb(var(--primary-color) / 0.07);
  --mc-surface: rgb(var(--container-bg-color));
  --mc-layout: rgb(var(--layout-bg-color));
  --mc-text: rgb(var(--base-text-color));
  --mc-muted: rgb(var(--base-text-color) / 0.72);
  --mc-faint: rgb(var(--base-text-color) / 0.38);
  --mc-border: rgb(var(--base-text-color) / 0.12);
  --mc-border-soft: rgb(var(--base-text-color) / 0.08);
  --mc-hover: rgb(var(--base-text-color) / 0.045);
  --mc-success: rgb(var(--success-color));
  --mc-warning: rgb(var(--warning-color));
  --mc-error: rgb(var(--error-color));
  --mc-info: rgb(var(--info-color));
  --mc-chart-1: rgb(var(--primary-color));
  --mc-chart-2: rgb(var(--info-color));
  --mc-chart-3: rgb(var(--success-color));
  --mc-chart-4: rgb(var(--warning-color));
  --mc-chart-5: rgb(var(--error-color));
  --mc-radius: var(--app-radius, 10px);

  display: flex;
  gap: 12px;
  height: 100vh;
  padding: 12px;
  box-sizing: border-box;
  background: var(--mc-layout);
  color: var(--mc-text);
  font-family: inherit;
}
.mc-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.mc-content {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0;
  background: var(--mc-layout);
  border-radius: var(--mc-radius);
}
.mc-app .mc-panel {
  background: var(--mc-surface);
  border: 1px solid var(--mc-border-soft);
  border-radius: var(--mc-radius);
}
.mc-app .mc-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px 0;
}
.mc-app .mc-panel-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--mc-text);
}
.mc-app .mc-panel-extra {
  font-size: 12px;
  color: var(--mc-faint);
}
.mc-app .mc-kpi {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 16px;
  border: 1px solid var(--mc-border-soft);
  border-radius: var(--mc-radius);
  background: var(--mc-surface);
}
.mc-app .mc-kpi-label {
  font-size: 12px;
  color: var(--mc-muted);
}
.mc-app .mc-kpi-value {
  font-size: 26px;
  font-weight: 600;
  line-height: 1.1;
  color: var(--mc-text);
}
.mc-app .mc-kpi-sub {
  font-size: 11px;
  color: var(--mc-faint);
}
.mc-app .mc-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.mc-app .mc-table th {
  padding: 10px 12px;
  border-bottom: 1px solid var(--mc-border-soft);
  color: var(--mc-muted);
  font-weight: 500;
  text-align: left;
  white-space: nowrap;
  background: var(--mc-surface);
}
.mc-app .mc-table td {
  padding: 12px;
  border-bottom: 1px solid var(--mc-border-soft);
  color: var(--mc-text);
  vertical-align: middle;
}
.mc-app .mc-table tbody tr:hover {
  background: var(--mc-hover);
}
.mc-app .mc-table tbody tr:last-child td {
  border-bottom: 0;
}
.mc-app .mc-link {
  color: var(--mc-primary);
  cursor: pointer;
}
.mc-app .mc-link:hover {
  text-decoration: underline;
}
.mc-app .mc-muted {
  color: var(--mc-muted);
}
.mc-app .mc-faint {
  color: var(--mc-faint);
}
.mc-app .mc-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
}
.toast-wrap {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.toast {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 240px;
  max-width: 420px;
  padding: 10px 12px;
  border: 1px solid var(--mc-border);
  border-radius: 8px;
  background: var(--mc-surface);
  box-shadow: 0 6px 24px rgb(var(--base-text-color) / 0.12);
  font-size: 13px;
}
.toast-ico {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex: 0 0 auto;
  background: var(--mc-primary);
}
.toast.error .toast-ico {
  background: var(--mc-error);
}
.toast.warning .toast-ico {
  background: var(--mc-warning);
}
.toast-text {
  flex: 1;
}
.toast-undo,
.toast-close {
  border: 0;
  background: transparent;
  color: var(--mc-primary);
  cursor: pointer;
  font-size: 12px;
}
.toast-close {
  color: var(--mc-faint);
  font-size: 16px;
}
.mc-toast-enter-active,
.mc-toast-leave-active {
  transition:
    opacity 0.2s,
    transform 0.2s;
}
.mc-toast-enter-from,
.mc-toast-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

/* 20261228-chenweihua：侧栏收起后主内容左右贴边、无左右留白；展开态保持原样（左侧有留白、右侧无留白） */
/* 20261228-chenweihua：侧栏收起后保留外壳默认四周边距，使左右间距与上下间距一致；仅内容区去掉额外左右内边距 */
.mc-app--side-collapsed .mc-content {
  margin-left: 0;
  margin-right: 0;
  padding-left: 0;
  padding-right: 0;
}
</style>
