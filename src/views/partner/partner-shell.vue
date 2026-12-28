<script setup lang="ts">
// 20261114-chenweihua：伙伴管理演示外壳（决策 D4 临时演示层）。 // 依赖：vue-router、pinia（app store）、主项目
// ThemeDrawer、demo/store、demo/mode、demo/source、侧栏（PvPartnerSidebar）与顶栏（PvPartnerTopbar）子组件。
// 被依赖：routes/index.ts 里 /partner 父路由的组件（view.partnerShell）。
// 20261115-chenweihua：由「各子页自己包一层 Frame」改为父路由常驻布局，子页经嵌套 RouterView 渲染进 main，
// 跳转只换内容区、侧栏与顶栏不重建（原来每跳一页整壳重挂，观感等同整页刷新）。
// 约束：UI 与配色完全继承主项目主题——Naive 组件由 App.vue 根部
// themeStore.naiveTheme 注入； // 自定义表面/文字/主色/圆角一律走 :root 主题变量（下方 --pv-*
// 别名），随主题色与明暗模式联动； // 嵌入主项目真实 ThemeDrawer，主题设置与主系统共用同一 store。后端落地后整层移除。
// 20261114-chenweihua：导航/徽标与顶栏已拆到子组件，外壳只保留布局、主题注入、内容路由出口与全局提示，
// 避免单文件超过 500 行硬约束；子组件只上抛事件，路由跳转与数据源切换仍由外壳统一发起。
// 20261226-chenweihua：挂接伙伴域 AI 原生入口一次，覆盖侧栏全部页面；外壳只维护抽屉显隐与同源导航，不含业务规则。
import { computed, defineAsyncComponent, nextTick, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { type GlobalThemeOverrides, NConfigProvider } from 'naive-ui';
import { useAppStore } from '@/store/modules/app';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import { dismissToast, toasts } from './demo/store';
import { demoMode, setDemoMode } from './demo/mode';
import { ensurePartnerData, reloadPartnerData } from './demo/source';
import PvPartnerSidebar from './components/PvPartnerSidebar.vue';
import PvPartnerTopbar from './components/PvPartnerTopbar.vue';
import PvAiNativeEntry from './ai-native/PvAiNativeEntry.vue';

const ThemeDrawer = defineAsyncComponent(() => import('@/layouts/modules/theme-drawer/index.vue'));

/*
  20261113-chenweihua：伙伴域控件高度统一 30px。
  naive-ui 的按钮 / 输入框 / 下拉 / 分段单选高度都取自主题的 common.heightSmall|heightMedium
  令牌（见 naive-ui _mixins/use-theme：组件 self 由 mergedCommon 计算得出），所以只需叠一层
  abstract 的 NConfigProvider 覆盖这两个令牌，不必逐页传 size、也不写 !important 硬压样式。
  small 与 medium 同压到 30px，是为了让检索条里「搜索 / 新建 / 导出」这类按钮与关键词输入框
  完全同高；表格行内的「查看 / 编辑」走 heightTiny（22px），本处不动，行高密度保持原样。
  abstract 不生成包装 DOM，故只影响 main 内容区里的演示页；外壳顶栏（主题 / 明暗切换）与
  嵌入的 ThemeDrawer 属主系统组件，仍按系统主题 28 / 32 / 38 渲染。
  嵌套 provider 的 overrides 与父级是深合并（lodash merge），圆角、字号、明暗配色照常继承。
*/
const pvThemeOverrides: GlobalThemeOverrides = {
  common: {
    heightSmall: '30px',
    heightMedium: '30px'
  }
};

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();

/** 20261228-chenweihua：与侧栏/顶栏共享收起状态；收起后主内容左右不留白 */
const sideCollapsed = useSidebarCollapsed('partner');

const pageTitle = computed(() => (route.meta.title as string) || '生态伙伴平台');

/*
  20261115-chenweihua：外壳常驻后 .pv-content 这个滚动容器不再随页面销毁重建，
  切页会沿用上一页的滚动位置（从滚到底的列表点进详情，详情一进来就是半截）。
  这里在路径变化后把内容区滚回顶部；nextTick 等新页 DOM 落地再置零，
  否则旧页撑出的 scrollHeight 会把 scrollTop 夹回非 0 值。
*/
const contentEl = ref<HTMLElement | null>(null);
const aiEntryVisible = ref(false);
watch(
  () => route.path,
  () => {
    nextTick(() => {
      if (contentEl.value) contentEl.value.scrollTop = 0;
    });
  }
);
function navigateAi(routePath: string): void {
  router.push(routePath).catch(() => undefined);
}

function doSearch(keyword: string): void {
  router.push({ path: '/partner/list', query: keyword ? { keyword } : {} });
}
function openTheme(): void {
  appStore.themeDrawerVisible = true;
}
function onToggleDemo(on: boolean): void {
  setDemoMode(on);
  reloadPartnerData();
}
/*
  20261115-chenweihua：数据初始化从 onMounted 提到 setup 同步执行。
  外壳变成父组件后挂载顺序反了（子页 mounted 先于外壳 mounted），继续放 onMounted
  会让子页的 mounted 钩子读到还没播种的空数据。ensurePartnerData 在演示态是同步分支
  （reloadPartnerData 的 demoMode 分支里没有 await），放 setup 里即可保证子页 setup/mounted
  两个时机都已有数据；后台态仍是异步回填，行为不变。
*/
ensurePartnerData();
</script>

<template>
  <div class="pv-app page-root" :class="{ 'pv-app--side-collapsed': sideCollapsed }">
    <!--
      20261115-chenweihua：page-root 原来由 GlobalContent 打在页面根上，外壳自己当布局后要自己带上，
      否则用户设了系统背景时（html.has-custom-bg）.pv-app 的实色底会盖住背景（见 styles/css/global.css）。
      注释一律写在根元素内部：App.vue 的 RouterView 会向本页透传 class，保持单根才不会有属性继承告警。
    -->
    <PvPartnerSidebar />

    <div class="pv-main">
      <PvPartnerTopbar
        :title="pageTitle"
        :demo-mode="demoMode"
        @search="doSearch"
        @toggle-demo="onToggleDemo"
        @open-theme="openTheme"
        @open-ai="aiEntryVisible = true"
      />

      <main ref="contentEl" class="pv-content">
        <NConfigProvider abstract :theme-overrides="pvThemeOverrides">
          <!--
            20261115-chenweihua：子路由出口。key 只用 leafRoute.path、不用 fullPath：
            路径变了才重挂（detail/:id 换伙伴必须重载），仅 query 变化（list?keyword=x）不重挂，
            搜索/筛选态不会被自己触发的跳转冲掉；与 GlobalContent 非 multiTab 页的 key 口径一致。
            不套 Transition：部分演示页是多根 fragment，Transition 要求单根会告警。
          -->
          <RouterView v-slot="{ Component, route: leafRoute }">
            <component :is="Component" :key="leafRoute.path" />
          </RouterView>
        </NConfigProvider>
      </main>
    </div>

    <TransitionGroup name="pv-toast" tag="div" class="toast-wrap">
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

    <!-- 20261226-chenweihua：伙伴域全局语义入口，与经典工作台同源双轨，任一页面可打开并回退 -->
    <PvAiNativeEntry
      :show="aiEntryVisible"
      :current-route="route.path"
      @update:show="aiEntryVisible = $event"
      @navigate="navigateAi"
    />
  </div>
</template>

<style>
/* 演示层全局滚动条（继承主题文字色，决策 D4，后端落地后移除） */
.pv-app,
.pv-app * {
  scrollbar-width: thin;
  scrollbar-color: rgb(var(--base-text-color) / 0.25) transparent;
}
.pv-app ::-webkit-scrollbar {
  width: 9px;
  height: 9px;
}
.pv-app ::-webkit-scrollbar-track {
  background: transparent;
}
.pv-app ::-webkit-scrollbar-thumb {
  background: rgb(var(--base-text-color) / 0.22);
  border-radius: 8px;
  border: 2px solid transparent;
  background-clip: content-box;
}
.pv-app ::-webkit-scrollbar-thumb:hover {
  background: rgb(var(--base-text-color) / 0.35);
  background-clip: content-box;
}

/*
  20261116-chenweihua：工作台共用面板外观。
  原来 dashboard.vue 与 PvDashboardLists.vue 各写了一份 .panel/.panel-head，改一处漏一处；
  这里用 pv- 前缀放一份，两个组件直接套类名。仅限外壳内生效，不影响主系统。
*/
.pv-app .pv-panel {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.pv-app .pv-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.pv-app .pv-panel-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--pv-text);
  white-space: nowrap;
}
.pv-app .pv-panel-extra {
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
/* 面板右上角的文字链（「全部 →」这类），键盘聚焦时复用全局 focus-visible 焦点环 */
.pv-app .pv-link {
  flex: 0 0 auto;
  padding: 0;
  border: 0;
  background: none;
  color: var(--pv-primary);
  font-size: 12px;
  cursor: pointer;
}
.pv-app .pv-link:hover {
  opacity: 0.8;
}

/* 系统开启「减少动态效果」时，演示层的脉冲/过渡全部停掉 */
@media (prefers-reduced-motion: reduce) {
  .pv-app *,
  .pv-app *::before,
  .pv-app *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
  }
}
</style>

<style scoped>
/* 主项目主题变量别名：全部映射 :root 主题令牌，随主题色/明暗/圆角联动 */
.pv-app {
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
  --pv-radius: 6px; /* Arco Design Pro 基准圆角；权威样板 dashboard.vue 也是 6px，故本模块不跟随 --app-radius 的 8px */
  --pv-radius-sm: 4px; /* 按钮、徽标、小控件 */
  --pv-success: rgb(var(--success-color));
  --pv-warning: rgb(var(--warning-color));
  --pv-error: rgb(var(--error-color));
  --pv-info: rgb(var(--info-color));

  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: stretch;
  height: 100%;
  min-height: 0;
  width: 100%;
  overflow: hidden;
  /* 20261115-chenweihua：外壳升为顶层布局后不再经过 GlobalContent 的 page-host，
     原来由 page-host 提供的四周 12px 外框留白改由外壳自己承担（border-box 保证总高仍是 100%）；
     .pv-content 的 padding-right:0 依赖这份右留白，两者配套，不能只删一处。 */
  box-sizing: border-box;
  padding: 12px;
  color: var(--pv-text);
  background: var(--pv-layout);
  font-family: inherit;
}
.pv-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.pv-content {
  flex: 1;
  overflow-y: auto;
  /* 20261115-chenweihua：内容区留白 20px 收到 12px，与外框 .pv-app 的 12px 对齐 */
  padding: 12px;
  /* 20261115：右侧留白单独归零——外框 .pv-app 已带右间距，内容区再留会双重留白，
     卡片右缘与外框对不齐；只覆盖 right，其余三边保持上面的留白。 */
  padding-right: 0;
}

/* 表格统一卡片化：与 dashboard.vue 的 .panel 同一套外观（表面色 + 1px 细边 + 6px 圆角） */
:deep(.pv-body .n-data-table) {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  overflow: hidden;
}
:deep(.pv-body .n-data-table .n-data-table__pagination) {
  padding: 12px 16px;
  border-top: 1px solid var(--pv-border-soft);
  /* 20261226-chenweihua：分页条不参与压缩，始终贴卡片底 */
  flex: 0 0 auto;
}

/*
  20261226-chenweihua：页内主表格沉到底部——不管有没有数据，卡片底边都与 main 内容区底边对齐。
  链路：.pv-page 至少撑满 main → .pv-body 吃满页头之外的高度 → 主表格卡片（连同包它的面板 / 页签 / PvCrud）
  flex-grow 吃掉剩余高度 → 表体改内部滚动（去掉 :max-height 的封顶），分页条贴卡片底。
  主表格的挂法：直接放 .pv-body；包一层面板/区块；PvEntity/PvCrud；页签里直接放；页签 .tab-body 里；页签面板组件里。
  内容自然高度超过一屏时不压缩，由 main 正常滚动。
*/
:deep(.pv-body > .n-data-table),
:deep(.pv-body > :has(> .n-data-table)),
:deep(.pv-body > :has(> .n-data-table) > .n-data-table),
:deep(.pv-body > :has(> .crud)),
:deep(.pv-body > :has(> .crud) > .crud),
:deep(.pv-body > :has(> .crud) > .crud > .n-data-table),
:deep(.pv-body > .n-tabs),
:deep(.pv-body > .n-tabs > .n-tabs-pane-wrapper),
:deep(.pv-body > .n-tabs .n-tab-pane),
:deep(.pv-body > .n-tabs .n-tab-pane > .n-data-table),
:deep(.pv-body > .n-tabs .n-tab-pane > .tab-body),
:deep(.pv-body > .n-tabs .n-tab-pane > .tab-body > .n-data-table),
:deep(.pv-body > .n-tabs .n-tab-pane > :has(> .n-data-table)),
:deep(.pv-body > .n-tabs .n-tab-pane > :has(> .n-data-table) > .n-data-table) {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
}
/* 被拉伸的表格：wrapper / base-table 逐层放开 min-height，表体（滚动区）吃满剩余高度并去掉 max-height 封顶 */
:deep(.pv-body > .n-data-table > .n-data-table-wrapper),
:deep(.pv-body > :has(> .n-data-table) > .n-data-table > .n-data-table-wrapper),
:deep(.pv-body > :has(> .crud) > .crud > .n-data-table > .n-data-table-wrapper),
:deep(.pv-body > .n-tabs .n-tab-pane > .n-data-table > .n-data-table-wrapper),
:deep(.pv-body > .n-tabs .n-tab-pane > .tab-body > .n-data-table > .n-data-table-wrapper),
:deep(.pv-body > .n-tabs .n-tab-pane > :has(> .n-data-table) > .n-data-table > .n-data-table-wrapper) {
  min-height: 0;
}
:deep(.pv-body > .n-data-table > .n-data-table-wrapper > .n-data-table-base-table),
:deep(.pv-body > :has(> .n-data-table) > .n-data-table > .n-data-table-wrapper > .n-data-table-base-table),
:deep(.pv-body > :has(> .crud) > .crud > .n-data-table > .n-data-table-wrapper > .n-data-table-base-table),
:deep(.pv-body > .n-tabs .n-tab-pane > .n-data-table > .n-data-table-wrapper > .n-data-table-base-table),
:deep(.pv-body > .n-tabs .n-tab-pane > .tab-body > .n-data-table > .n-data-table-wrapper > .n-data-table-base-table),
:deep(
  .pv-body
    > .n-tabs
    .n-tab-pane
    > :has(> .n-data-table)
    > .n-data-table
    > .n-data-table-wrapper
    > .n-data-table-base-table
) {
  display: flex;
  flex-direction: column;
  flex-grow: 1;
  min-height: 0;
}
:deep(.pv-body > .n-data-table .n-data-table-base-table-body),
:deep(.pv-body > :has(> .n-data-table) > .n-data-table .n-data-table-base-table-body),
:deep(.pv-body > :has(> .crud) > .crud > .n-data-table .n-data-table-base-table-body),
:deep(.pv-body > .n-tabs .n-tab-pane > .n-data-table .n-data-table-base-table-body),
:deep(.pv-body > .n-tabs .n-tab-pane > .tab-body > .n-data-table .n-data-table-base-table-body),
:deep(.pv-body > .n-tabs .n-tab-pane > :has(> .n-data-table) > .n-data-table .n-data-table-base-table-body) {
  flex: 1 1 auto;
  min-height: 0;
  max-height: none !important;
}

.toast-wrap {
  position: fixed;
  right: 24px;
  bottom: 24px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  z-index: 100;
}
.toast {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--pv-surface);
  border-radius: var(--pv-radius);
  padding: 12px 16px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  border: 1px solid var(--pv-border-soft);
  border-left: 3px solid var(--pv-primary);
  min-width: 260px;
  max-width: 380px;
}
.toast.success {
  border-left-color: var(--pv-success);
}
.toast.warning {
  border-left-color: var(--pv-warning);
}
.toast.error {
  border-left-color: var(--pv-error);
}
.toast.info {
  border-left-color: var(--pv-info);
}
.toast-ico {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
}
.toast.success .toast-ico {
  color: var(--pv-success);
}
.toast.warning .toast-ico {
  color: var(--pv-warning);
}
.toast.error .toast-ico {
  color: var(--pv-error);
}
.toast.info .toast-ico {
  color: var(--pv-info);
}
.toast-text {
  flex: 1;
  font-size: 13px;
  color: var(--pv-text);
}
.toast-undo {
  background: var(--pv-primary);
  color: #fff;
  border: 0;
  padding: 4px 12px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.toast-close {
  background: transparent;
  border: 0;
  color: var(--pv-faint);
  font-size: 18px;
  cursor: pointer;
  line-height: 1;
}
.pv-toast-enter-active,
.pv-toast-leave-active {
  transition: all 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}
.pv-toast-enter-from {
  opacity: 0;
  transform: translateX(40px);
}
.pv-toast-leave-to {
  opacity: 0;
  transform: translateX(40px) scale(0.95);
}

/* 20261228-chenweihua：侧栏收起后主内容左右贴边、无左右留白；展开态保持原样（左侧有留白、右侧无留白） */
/* 20261228-chenweihua：侧栏收起后保留外壳默认四周边距，使左右间距与上下间距一致；仅内容区去掉额外左右内边距 */
.pv-app--side-collapsed .pv-content {
  margin-left: 0;
  margin-right: 0;
  padding-left: 0;
  padding-right: 0;
}
</style>
