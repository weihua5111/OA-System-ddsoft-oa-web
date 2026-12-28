<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 预约服务独立子系统外壳（父路由常驻组件 → 左侧栏 + 顶栏 + 内容路由出口）。
 *
 * 手法同 /audit（audit-shell.vue）与 /asset（asset-shell.vue）：子页只换内容区，跳转不重建整壳；
 * 演示数据 / 真实接口的一键切换与主题抽屉都收在顶栏。视图登记见 store/modules/route/extended-views.ts。
 *
 * 关键点：门户作用域 usePortalScope() 原挂载在 base-layout，迁到独立外壳后必须在外壳内重新调用，
 * 否则 /reservation/** 的门户品牌色与 --rsv-* 变量不会落到 DOM。
 */
import { computed, defineAsyncComponent, nextTick, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { type GlobalThemeOverrides, NConfigProvider } from 'naive-ui';
import { reservationDemoLocked, reservationDemoMode, setReservationDemo } from '@/service/api/reservation/demo/mode';
import { useAppStore } from '@/store/modules/app';
import { usePortalScope } from '@/hooks/reservation';
import RsvSidebar from './shell/RsvSidebar.vue';
import RsvTopbar from './shell/RsvTopbar.vue';
import { RSV_NAV_FLAT } from './shell/nav';
import { rsvSideCollapsed } from './shell/sidebar-bus';

const ThemeDrawer = defineAsyncComponent(() => import('@/layouts/modules/theme-drawer/index.vue'));

const route = useRoute();
const appStore = useAppStore();

/** 门户作用域：加载门户配置 → 写 --rsv-* 变量 + 叠加 NaiveUI 主色（原在 base-layout 挂载） */
const { portalKey, setActivePortalKey, naiveThemeOverrides } = usePortalScope();

const contentEl = ref<HTMLElement | null>(null);
/** 切换演示/真实数据源后自增，RouterView 按 key 重挂当前页重新取数 */
const dataEpoch = ref(0);

const baseThemeOverrides: GlobalThemeOverrides = {
  common: {
    heightSmall: '30px',
    heightMedium: '30px'
  },
  DataTable: {
    fontSizeMedium: '12px',
    thPaddingMedium: '10px 8px',
    tdPaddingMedium: '10px 8px',
    thFontWeight: '600',
    thTextColor: 'rgb(var(--base-text-color) / 0.55)',
    thColor: 'rgb(var(--base-text-color) / 0.045)',
    tdTextColor: 'rgb(var(--base-text-color) / 0.72)'
  }
};

/**
 * 合并主题：外壳紧凑表格口径为底，门户主色/圆角/密度覆盖在上面。
 * 20261228-chenweihua：此前 common 里 base 写在后面，把门户 density 的 34/40px 覆盖回 30px，
 * 导致「紧凑/宽松」切换无效果；改为门户优先，未加载门户时仍回落外壳 30px。
 */
const themeOverrides = computed<GlobalThemeOverrides>(() => {
  const portal = naiveThemeOverrides.value;
  return {
    ...baseThemeOverrides,
    ...portal,
    common: {
      ...baseThemeOverrides.common,
      ...(portal?.common ?? {})
    }
  };
});

const pageTitle = computed(() => {
  const hit = RSV_NAV_FLAT.find(item => item.path === route.path);
  if (hit) return hit.label;
  const metaTitle = route.meta.title;
  return typeof metaTitle === 'string' && metaTitle ? metaTitle : '预约服务';
});

watch(
  () => route.path,
  () => {
    nextTick(() => {
      if (contentEl.value) contentEl.value.scrollTop = 0;
      if (typeof document !== 'undefined') {
        document.title = `${pageTitle.value} - 预约服务`;
      }
    });
  },
  { immediate: true }
);

onMounted(() => {
  // 窄屏默认收起侧栏，避免遮挡内容；桌面端保持展开
  if (typeof window !== 'undefined' && window.innerWidth < 980) {
    rsvSideCollapsed.value = true;
  }
});

function onPortalChange(key: string): void {
  setActivePortalKey(key);
}

function onToggleDemo(on: boolean): void {
  setReservationDemo(on);
  // 切换数据源后重挂当前页，让各页 onMounted 重新拉数（演示库 ↔ 真实接口）
  dataEpoch.value += 1;
}

function openTheme(): void {
  appStore.themeDrawerVisible = true;
}
</script>

<template>
  <!-- 20261228-chenweihua：NConfigProvider 上移到根级，顶栏的门户下拉/开关与主题抽屉也跟随门户主题 -->
  <NConfigProvider abstract :theme-overrides="themeOverrides">
    <div class="rsv-app page-root" :class="{ 'rsv-app--side-collapsed': rsvSideCollapsed }">
      <RsvSidebar />

      <div class="rsv-main">
        <RsvTopbar
          :title="pageTitle"
          :portal-key="portalKey"
          :demo-mode="reservationDemoMode"
          :demo-locked="reservationDemoLocked"
          @update:portal-key="onPortalChange"
          @toggle-demo="onToggleDemo"
          @open-theme="openTheme"
        />

        <main ref="contentEl" class="rsv-content" role="main" tabindex="-1" aria-label="预约服务内容区">
          <RouterView v-slot="{ Component, route: leafRoute }">
            <!-- key 带 fullPath：同页换 query（例如换订单/换服务）时重挂组件重新取数 -->
            <component :is="Component" :key="`${leafRoute.fullPath}:${dataEpoch}`" />
          </RouterView>
        </main>
      </div>

      <ThemeDrawer />
    </div>
  </NConfigProvider>
</template>

<style>
/* 预约子系统内统一滚动条样式（与 audit 同口径） */
.rsv-app,
.rsv-app * {
  scrollbar-width: thin;
  scrollbar-color: rgb(var(--base-text-color) / 0.25) transparent;
}
/* 20261228-chenweihua：子系统通用版式（页面根容器/面板/工具条/徽标/响应式栅格），
   全部引用 --pv-* 语义变量，明暗主题与门户主色自动跟随 */
.rsv-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 100%;
  animation: rsv-fade-in 0.24s ease-out both;
}
.rsv-panel {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: calc(var(--pv-radius) + 4px);
  box-shadow: var(--pv-shadow-sm);
  min-width: 0;
}
.rsv-panel__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.rsv-panel__title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 650;
  color: var(--pv-text);
}
.rsv-panel__body {
  padding: 16px 18px;
}
.rsv-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.rsv-toolbar__grow {
  flex: 1 1 200px;
  min-width: 0;
}
.rsv-muted {
  color: var(--pv-muted);
}
.rsv-faint {
  color: var(--pv-faint);
}
/* 20261228-chenweihua：卡片每行最多 4 个，不足 4 个时自动拉满整行宽度 */
.rsv-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
}
.rsv-grid > * {
  flex: 1 1 calc(25% - 10.5px);
  min-width: 220px;
}
.rsv-grid--stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px;
}
.rsv-grid--2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
.rsv-grid--sidebar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 16px;
  align-items: start;
}
.rsv-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 12px;
  line-height: 19px;
  color: var(--pv-text-2);
  background: var(--pv-fill);
  white-space: nowrap;
}
.rsv-chip--primary {
  color: var(--pv-primary);
  background: var(--pv-primary-soft);
}
.rsv-chip--success {
  color: var(--pv-success);
  background: var(--pv-success-soft);
}
.rsv-chip--warning {
  color: var(--pv-warning);
  background: var(--pv-warning-soft);
}
.rsv-chip--danger {
  color: var(--pv-error);
  background: var(--pv-error-soft);
}
.rsv-chip--info {
  color: var(--pv-info);
  background: var(--pv-info-soft);
}
@keyframes rsv-fade-in {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
@media (max-width: 960px) {
  .rsv-grid--sidebar {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 640px) {
  .rsv-grid--2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
.rsv-app ::-webkit-scrollbar {
  width: 9px;
  height: 9px;
}
.rsv-app ::-webkit-scrollbar-thumb {
  background: rgb(var(--base-text-color) / 0.22);
  border-radius: 8px;
  border: 2px solid transparent;
  background-clip: content-box;
}
.rsv-app .n-data-table-th {
  white-space: nowrap;
}
</style>

<style scoped>
.rsv-app {
  --pv-primary: rgb(var(--primary-color));
  --pv-primary-soft: rgb(var(--primary-color) / 0.12);
  --pv-primary-softer: rgb(var(--primary-color) / 0.07);
  --pv-warning: rgb(var(--warning-color));
  --pv-warning-soft: rgb(var(--warning-color) / 0.13);
  --pv-error: rgb(var(--error-color));
  --pv-error-soft: rgb(var(--error-color) / 0.12);
  --pv-info: rgb(var(--info-color));
  --pv-info-soft: rgb(var(--info-color) / 0.12);
  --pv-success: rgb(var(--success-color));
  --pv-success-soft: rgb(var(--success-color) / 0.12);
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
  /* 20261228-chenweihua：主色底（渐变 Hero/主按钮）上的反白前景，避免各页写死 #fff */
  --pv-on-primary: rgb(255 255 255);
  --pv-on-primary-2: rgb(255 255 255 / 0.82);
  --pv-on-primary-3: rgb(255 255 255 / 0.16);
  --pv-shadow-sm: 0 1px 2px rgb(0 0 0 / 0.04), 0 1px 3px rgb(0 0 0 / 0.05);
  --pv-shadow-md: 0 10px 28px -18px rgb(0 0 0 / 0.45);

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
  color: var(--pv-text);
  background: var(--pv-layout);
  font-family: inherit;
}
.rsv-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: var(--pv-layout);
}
.rsv-content {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 0 16px 12px;
}
.rsv-content:focus {
  outline: none;
}
@media (max-width: 640px) {
  .rsv-app {
    padding: 8px;
  }
  .rsv-content {
    padding: 8px 0 12px 8px;
  }
}

/* 20261228-chenweihua：侧栏收起后主内容左右贴边、无左右留白；展开态保持原样（左侧有留白、右侧无留白） */
/* 20261228-chenweihua：侧栏收起后保留外壳默认四周边距，使左右间距与上下间距一致；仅内容区去掉额外左右内边距 */
.rsv-app--side-collapsed .rsv-content {
  margin-left: 0;
  margin-right: 0;
  padding-left: 0;
  padding-right: 0;
}
</style>
