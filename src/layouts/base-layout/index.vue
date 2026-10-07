<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NConfigProvider } from 'naive-ui';
import { AdminLayout, LAYOUT_SCROLL_EL_ID } from '@sa/materials';
import type { LayoutMode } from '@sa/materials';
import { DUAL_MODE_ROUTE_NAMES } from '@/constants/dual-mode-routes';
import { FULLSCREEN_NO_PADDING_PREFIXES } from '@/constants/fullscreen-padding';
import { useAppStore } from '@/store/modules/app';
import { useThemeStore } from '@/store/modules/theme';
import { useSystemDesignStore } from '@/store/modules/systemDesign';
import { usePortalScope } from '@/hooks/reservation';
import { initWebSocket } from '@/utils/websocket';
import { initSSE } from '@/utils/sse';
import { scheduleIdleDesignerWarmup } from '@/utils/preload';
import { appNavActivated } from '@/router/guard';
import FloatWidgetRenderer from '@/views/_common/float-widget/modules/float-widget-renderer.vue';
import ContextMenuRenderer from '@/views/_common/context-menu/modules/context-menu-renderer.vue';
import { bootstrapImRuntime } from '@/views/_business/im/im/composables/useImBootstrap';
import { openImChatPage } from '@/views/_business/im/im/composables/useImWebSocket';
import GlobalHeader from '../modules/global-header/index.vue';
import GlobalSider from '../modules/global-sider/index.vue';
import GlobalTab from '../modules/global-tab/index.vue';
import GlobalContent from '../modules/global-content/index.vue';
// 悬浮组件全局渲染器：读取已保存的悬浮配置，在生效页面上实时渲染悬浮球
// 20260818-右键菜单全局渲染器：独立模块（由悬浮组件复制而来），在生效页面上实时渲染右键菜单按钮
import { provideMixMenuContext } from '../modules/global-menu/context';
// 20260817-性能优化（4-D）：GlobalFooter / ThemeDrawer 非首屏必需，改为异步懒挂载，
// 减少首屏组件挂载数量（GlobalMenu 已是异步，见下方 GlobalMenu 定义）
const GlobalFooter = defineAsyncComponent(() => import('../modules/global-footer/index.vue'));
const ThemeDrawer = defineAsyncComponent(() => import('../modules/theme-drawer/index.vue'));

// IM：仅保留悬浮球；完整 IM UI 统一为 /wecom（已下线 ImDialog 浮窗聊天壳）
const ImFloatButton = defineAsyncComponent(() => import('@/views/_business/im/im/components/ImFloatButton.vue'));

defineOptions({
  name: 'BaseLayout',
  inheritAttrs: false
});

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();
const themeStore = useThemeStore();
const { secondLevelMenus, childLevelMenus, isActiveFirstLevelMenuHasChildren } = provideMixMenuContext();

// D-2（20261007）：预约门户作用域。base-layout 是全部 /reservation/** 页面的外壳，
// 在此挂载后，门户配置与品牌主题会自动落到这些页面（含 NaiveUI 组件主色）。
const { naiveThemeOverrides } = usePortalScope();

/** /wecom 已是完整 IM，隐藏悬浮球避免重复入口 */
const showImFloatButton = computed(() => {
  if (appStore.isMobile) return false;
  const path = route.path || '';
  return path !== '/wecom' && !path.startsWith('/wecom/');
});

/**
 * 【自动适配新窗口打开】
 * 仅当当前路由是流程详情页 (workflow-form-detail) 时，才走 popup-window 模式隐藏导航框架。
 * 20260724-修复：原方案是判断 `window.opener !== null`，但 SSO 跨端跳转或菜单里点新窗口链接
 *   都会让 window.opener 残留，导致部分历史页面被误识别为 popup 模式（无导航框架）。
 *   现改为按路由名精确判断：只有流程详情页才隐藏导航，其他页面都正常显示。
 * 20260811-说明：企业微信帮助中心「查看更多」打开的培训库 (/wecom/training)
 *   走 layout.blank 自带空白外壳，不再走 BaseLayout，无需纳入此判断。
 */
const isPopupWindow = computed(() => {
  return route.name === 'workflow-form-detail';
});

/**
 * 【20260816-通用双模式布局】统一全屏判断（四层规则，优先级从高到低）：
 * 1. _full=1   → 强制全屏（菜单"新浏览器窗口"打开，显式标记，刷新后依然全屏）
 * 2. _nav=1    → 强制框架（菜单"当前窗口/tab标签页"打开名单内独立访问页）
 * 3. 独立访问页名单（dual-mode-routes.ts，门户/大厅/表单市场等）→ 无 _nav 一律全屏（含页内跳转）
 * 4. 其余路由   → 直接访问（地址栏输入/外部链接的首次加载）全屏；应用内导航（appNavActivated）显示完整框架
 * 应用内导航标记由 router/guard/index.ts 的 createLayoutModeGuard 维护（Navigation Timing + SPA 导航次数）。
 */
const isFullscreenContent = computed(() => {
  if (route.query._full === '1') return true; // eslint-disable-line no-underscore-dangle -- URL 查询参数名，不可改名
  if (route.query._nav) return false; // eslint-disable-line no-underscore-dangle -- URL 查询参数名，不可改名
  if (DUAL_MODE_ROUTE_NAMES.has(String(route.name))) return true;
  return !appNavActivated.value;
});

/**
 * 【20260902-全局统一边距】全屏模式下是否注入 16px 内容边距：
 * 不再区分双模式独立访问页（门户/大厅等），所有页面统一注入边距，
 * 仅全屏设计页（外壳/设计器/登录/错误页）自身铺满全屏不加边距。
 */
const fullscreenShowPadding = computed(() => {
  return !FULLSCREEN_NO_PADDING_PREFIXES.some(prefix => {
    // 20260902-/wecom 主页是全屏外壳不加边距，/wecom/xxx 业务子页按常规页面加边距
    if (prefix === '/wecom') return route.path === '/wecom';
    return route.path.startsWith(prefix);
  });
});

const GlobalMenu = defineAsyncComponent(() => import('../modules/global-menu/index.vue'));

const layoutMode = computed(() => {
  const vertical: LayoutMode = 'vertical';
  const horizontal: LayoutMode = 'horizontal';
  return themeStore.layout.mode.includes(vertical) ? vertical : horizontal;
});

const headerProps = computed(() => {
  const { mode } = themeStore.layout;

  const headerPropsConfig: Record<UnionKey.ThemeLayoutMode, App.Global.HeaderProps> = {
    vertical: {
      showLogo: false,
      showMenu: false,
      showMenuToggler: true
    },
    'vertical-mix': {
      showLogo: false,
      showMenu: false,
      showMenuToggler: false
    },
    'vertical-hybrid-header-first': {
      showLogo: !isActiveFirstLevelMenuHasChildren.value,
      showMenu: true,
      showMenuToggler: false
    },
    horizontal: {
      showLogo: true,
      showMenu: true,
      showMenuToggler: false
    },
    'top-hybrid-sidebar-first': {
      showLogo: true,
      showMenu: true,
      showMenuToggler: false
    },
    'top-hybrid-header-first': {
      showLogo: true,
      showMenu: true,
      showMenuToggler: isActiveFirstLevelMenuHasChildren.value
    }
  };

  return headerPropsConfig[mode];
});

const siderVisible = computed(() => themeStore.layout.mode !== 'horizontal');

const isVerticalMix = computed(() => themeStore.layout.mode === 'vertical-mix');

const isVerticalHybridHeaderFirst = computed(() => themeStore.layout.mode === 'vertical-hybrid-header-first');

const isTopHybridSidebarFirst = computed(() => themeStore.layout.mode === 'top-hybrid-sidebar-first');

const isTopHybridHeaderFirst = computed(() => themeStore.layout.mode === 'top-hybrid-header-first');

const siderWidth = computed(() => getSiderAndCollapsedWidth(false));

const siderCollapsedWidth = computed(() => getSiderAndCollapsedWidth(true));

function getSiderAndCollapsedWidth(isCollapsed: boolean) {
  const {
    mixChildMenuWidth,
    collapsedWidth,
    width: themeWidth,
    mixCollapsedWidth,
    mixWidth: themeMixWidth
  } = themeStore.sider;

  const width = isCollapsed ? collapsedWidth : themeWidth;
  const mixWidth = isCollapsed ? mixCollapsedWidth : themeMixWidth;

  if (isTopHybridHeaderFirst.value) {
    return isActiveFirstLevelMenuHasChildren.value ? width : 0;
  }

  if (isVerticalHybridHeaderFirst.value && !isActiveFirstLevelMenuHasChildren.value) {
    return 0;
  }

  const isMixMode = isVerticalMix.value || isTopHybridSidebarFirst.value || isVerticalHybridHeaderFirst.value;
  let finalWidth = isMixMode ? mixWidth : width;

  if (isVerticalMix.value && appStore.mixSiderFixed && secondLevelMenus.value.length) {
    finalWidth += mixChildMenuWidth;
  }

  if (isVerticalHybridHeaderFirst.value && appStore.mixSiderFixed && childLevelMenus.value.length) {
    finalWidth += mixChildMenuWidth;
  }

  return finalWidth;
}

/** 打开统一 IM（/wecom）；有未读时直达对应会话 */
function openUnifiedIm() {
  const store = useSystemDesignStore();
  const unread = (store.messageList || []).find((s: any) => (s.badge || s.unRead || 0) > 0);
  if (unread) {
    const sessionId = String(
      unread.sessionId || unread.msgSessionId || unread.toUserId || unread.groupId || unread.id || ''
    );
    const type = String(unread.type || unread.sessionType || (unread.groupId ? 'group' : 'friend'));
    if (sessionId) {
      openImChatPage(sessionId, type);
      return;
    }
  }
  router.push({ path: '/wecom' });
}

/** 实时服务（WebSocket/SSE/IM）是否已初始化（幂等标志，避免重复连接） */
let realtimeInited = false;

/** 初始化 WebSocket/SSE/IM（仅在显示完整框架时需要，全屏独立访问场景跳过） */
function initRealtimeServices() {
  if (realtimeInited) return;
  realtimeInited = true;
  const protocol = window.location.protocol === 'https:' ? 'wss://' : 'ws://';
  initWebSocket(`${protocol + window.location.host + import.meta.env.VITE_APP_BASE_API}/resource/websocket`);
  // initSSE 内部要先换连接票据，是异步的；这里不需要等它，失败会自行换票重连
  void initSSE(`${import.meta.env.VITE_APP_BASE_API}/api/sse`); // eslint-disable-line no-void

  // 20260911：ImDialog 下线后，由布局轻量引导会话列表+IM 实时通道，保证悬浮球未读可用
  void bootstrapImRuntime(); // eslint-disable-line no-void
}

onMounted(() => {
  if (!isFullscreenContent.value) {
    initRealtimeServices();
  }

  // 2026-09-16 chenweihua：勿 setTimeout(2s) 硬拉设计器；登录后延时+闲时分批暖机，不抢菜单/工作台
  scheduleIdleDesignerWarmup();
});

// 全屏 → 框架切换（如直接访问全屏后点击页内链接进入应用内导航）时补初始化实时服务
watch(isFullscreenContent, fullscreen => {
  if (!fullscreen) {
    initRealtimeServices();
  }
});
</script>

<template>
  <!--
    D-2（20261007）：abstract 的 NConfigProvider 不渲染包装 DOM（见 naive-ui 源码，
    abstract=true 时 render() 直接返回默认插槽），故可整体套在内容外而不破坏布局；
    嵌套时 theme 缺省即继承 App.vue 的系统主题，这里只叠加门户主色（naiveThemeOverrides）。
  -->
  <NConfigProvider :theme-overrides="naiveThemeOverrides" abstract>
    <div v-bind="$attrs">
      <!-- 流程详情页（workflow-form-detail）：隐藏所有导航框架，仅渲染页面内容 -->
      <div v-if="isPopupWindow" class="h-full min-h-0 flex-1 overflow-y-auto">
        <GlobalContent :show-padding="true" />
      </div>

      <!--
 全屏模式（_full=1 新浏览器窗口 / 独立访问页无 _nav / 任意路由直接访问）：隐藏系统布局，仅渲染页面内容；
         全屏设计页不加边距，其余业务页面统一注入 16px 边距（见 fullscreenShowPadding） 
-->
      <div
        v-else-if="isFullscreenContent"
        class="h-full min-h-0 flex-1 overflow-y-auto"
        :class="{ 'bg-layout': !themeStore.hasCustomBackground }"
      >
        <GlobalContent :show-padding="fullscreenShowPadding" />
      </div>

      <!-- 正常 Tab 内导航：完整导航框架 -->
      <AdminLayout
        v-else
        :sider-collapse="appStore.siderCollapse"
        :mode="layoutMode"
        :scroll-el-id="LAYOUT_SCROLL_EL_ID"
        :scroll-mode="themeStore.layout.scrollMode"
        :is-mobile="appStore.isMobile"
        :full-content="appStore.fullContent"
        :fixed-top="themeStore.fixedHeaderAndTab"
        :header-height="themeStore.header.height"
        :tab-visible="themeStore.tab.visible"
        :tab-height="themeStore.tab.height"
        :content-class="appStore.contentXScrollable ? 'overflow-x-hidden' : ''"
        :sider-visible="siderVisible"
        :sider-width="siderWidth"
        :sider-collapsed-width="siderCollapsedWidth"
        :footer-visible="themeStore.footer.visible"
        :footer-height="themeStore.footer.height"
        :fixed-footer="themeStore.footer.fixed"
        :right-footer="themeStore.footer.right"
        @update:siderCollapse="(v: boolean) => (appStore.siderCollapse = v)"
      >
        <template #header>
          <GlobalHeader v-bind="headerProps" />
        </template>
        <template #tab>
          <GlobalTab />
        </template>
        <template #sider>
          <GlobalSider />
        </template>
        <GlobalMenu />
        <GlobalContent />
        <ThemeDrawer />

        <!-- IM 悬浮球：进入统一 IM（/wecom） -->
        <ImFloatButton v-if="showImFloatButton" @click="openUnifiedIm" />

        <template #footer>
          <GlobalFooter />
        </template>
      </AdminLayout>

      <!-- 悬浮组件全局渲染器：按已保存配置在所有生效页面上实时渲染悬浮球（含全屏/弹窗模式） -->
      <FloatWidgetRenderer />
      <!-- 20260818-右键菜单全局渲染器：按已保存配置在所有生效页面上实时渲染右键菜单按钮 -->
      <ContextMenuRenderer />
    </div>
  </NConfigProvider>
</template>

<style lang="scss">
#__SCROLL_EL_ID__ {
  @include scrollbar();
}
</style>
