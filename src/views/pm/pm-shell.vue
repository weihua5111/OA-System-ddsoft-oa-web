<script setup lang="ts">
// 20261127-chenweihua：项目管理独立子系统外壳（与 /partner 的 partner-shell、/crm 的 crm-shell 同一手法）。
// 结构：父路由常驻组件 → 左侧栏 + 顶栏 + 内容路由出口；跳转只换内容区，整壳不重建。
// 主菜单只保留「项目管理」一个入口，子页全部 hideInMenu，进来即独立小系统。
// 依赖：vue-router、pinia(app store)、主项目 ThemeDrawer、PmSidebar、PmTopbar。
// 约束：配色完全继承主系统 :root 主题令牌（下方 --pv-* 别名），明暗/主题色自动联动。
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { type GlobalThemeOverrides, NConfigProvider } from 'naive-ui';
import { useAppStore } from '@/store/modules/app';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import PmSidebar from './components/PmSidebar.vue';
import PmTopbar from './components/PmTopbar.vue';

const ThemeDrawer = defineAsyncComponent(() => import('@/layouts/modules/theme-drawer/index.vue'));

// 与伙伴/CRM 同口径：把 small/medium 控件高度压到 30px，检索条的按钮与输入框同高
const pmThemeOverrides: GlobalThemeOverrides = {
  common: {
    heightSmall: '30px',
    heightMedium: '30px'
  }
};

const route = useRoute();
const appStore = useAppStore();

/** 20261228-chenweihua：与侧栏/顶栏共享收起状态；收起后主内容左右不留白 */
const sideCollapsed = useSidebarCollapsed('pm');

const pageTitle = computed(() => (route.meta.title as string) || '项目管理');

/*
  20261127-chenweihua：外壳常驻后 .pm-content 不再随页面销毁重建，
  切页会沿用上一页滚动位置（从滚到底的列表点进详情，详情一进来就是半截）。
  路径变化后滚回顶部；nextTick 等新页 DOM 落地再置零，否则旧页的 scrollHeight 会把 scrollTop 夹回非 0。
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

function openTheme(): void {
  appStore.themeDrawerVisible = true;
}
</script>

<template>
  <div class="pm-app page-root" :class="{ 'pm-app--side-collapsed': sideCollapsed }">
    <!-- page-root 由外壳自己承担：用户设了系统背景时 .pm-app 的实色底不能盖住背景（同 partner/crm） -->
    <PmSidebar />

    <div class="pm-main">
      <PmTopbar :title="pageTitle" @open-theme="openTheme" />

      <main ref="contentEl" class="pm-content">
        <NConfigProvider abstract :theme-overrides="pmThemeOverrides">
          <!--
            key 只用 leafRoute.path、不用 fullPath：路径变了才重挂（detail/:id 换项目必须重载），
            仅 query 变化（详情页 ?tab=tasks 切 tab、列表 ?keyword=x）不重挂，
            否则详情页每次切 tab 整页重载、列表搜索态被自己触发的跳转冲掉。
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
/* 子系统内滚动条（继承主题文字色，与 partner/crm 一致） */
.pm-app,
.pm-app * {
  scrollbar-width: thin;
  scrollbar-color: rgb(var(--base-text-color) / 0.25) transparent;
}
.pm-app ::-webkit-scrollbar {
  width: 9px;
  height: 9px;
}
.pm-app ::-webkit-scrollbar-track {
  background: transparent;
}
.pm-app ::-webkit-scrollbar-thumb {
  background: rgb(var(--base-text-color) / 0.22);
  border-radius: 8px;
  border: 2px solid transparent;
  background-clip: content-box;
}
.pm-app ::-webkit-scrollbar-thumb:hover {
  background: rgb(var(--base-text-color) / 0.35);
  background-clip: content-box;
}

/* 20261127-chenweihua：面板基础外观提到外壳层。
   详情 17 个 tab、组合、报表等页大量用 .pv-panel，但这套类此前只在 partner-shell 的
   .pv-app 作用域内定义，PM 页要么各自兜底、要么（OverviewTab 等）压根没兜底，卡片是透明的。
   这里补一份基础外观，并用 :where() 把权重压到 (0,1,0)——页面自己的 scoped 定制
   （padding/高度/圆角，权重至少 0,2,0）永远覆盖它，不会被外壳反压。 */
.pm-app :where(.pv-panel) {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.pm-app :where(.pv-panel-head) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.pm-app :where(.pv-panel-title) {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--pv-text);
  white-space: nowrap;
}
.pm-app :where(.pv-panel-extra) {
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.pm-app :where(.pv-link) {
  flex: 0 0 auto;
  padding: 0;
  border: 0;
  background: none;
  color: var(--pv-primary);
  font-size: 12px;
  cursor: pointer;
}
.pm-app :where(.pv-link):hover {
  opacity: 0.8;
}

/*
  20261127-chenweihua：页面纵向到底。
  为什么在外壳做：.pm-content 是定高的滚动容器，但页面壳一直是内容高度，
  列表/树只有半屏时底部空一大块，卡片看着像被截断。
  做法：页面壳最少占满内容区，主体区域可伸展；单面板页（类型/回收站/通知/详情）
  由面板吃掉剩余高度，多面板页再用各自 scoped 规则指定谁伸展（如项目列表的筛选条不伸展）。
  全部用 :where() 压权重，页面 scoped 定制随时可覆盖。
*/
.pm-app :where(.pv-page) {
  min-height: 100%;
}
.pm-app :where(.pv-body) {
  flex: 1 1 auto;
  min-height: 0;
}
.pm-app :where(.pv-body) > :where(.pv-panel) {
  flex: 1 1 auto;
  min-height: 0;
}

@media (prefers-reduced-motion: reduce) {
  .pm-app *,
  .pm-app *::before,
  .pm-app *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
  }
}
</style>

<style scoped>
/* 主题令牌别名：全部映射 :root 主题变量，随主题色/明暗/圆角联动 */
.pm-app {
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
  /* 不再经过 GlobalContent 的 page-host，四周 12px 外框留白由外壳自己承担（同 partner/crm） */
  box-sizing: border-box;
  padding: 12px;
  color: var(--pv-text);
  background: var(--pv-layout);
  font-family: inherit;
}

.pm-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.pm-content {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
  /* 右侧留白归零：外框 .pm-app 已带右间距，内容区再留会双重留白、卡片右缘对不齐 */
  padding-right: 0;
  /* 20261127-chenweihua：底部留白归零，内容区由页面自身撑到底边（原 12px 会在贴底时多出一截空白） */
  padding-bottom: 0;
}

/* 20261228-chenweihua：侧栏收起后主内容左右贴边、无左右留白；展开态保持原样（左侧有留白、右侧无留白） */
/* 20261228-chenweihua：侧栏收起后保留外壳默认四周边距，使左右间距与上下间距一致；仅内容区去掉额外左右内边距 */
.pm-app--side-collapsed .pm-content {
  margin-left: 0;
  margin-right: 0;
  padding-left: 0;
  padding-right: 0;
}
</style>
