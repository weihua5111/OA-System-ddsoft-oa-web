<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { NConfigProvider } from 'naive-ui';
import { AdminLayout, LAYOUT_SCROLL_EL_ID } from '@sa/materials';
import type { LayoutMode } from '@sa/materials';
import { FULLSCREEN_NO_PADDING_PREFIXES } from '@/constants/fullscreen-padding';
import { useAppStore } from '@/store/modules/app';
import { useThemeStore } from '@/store/modules/theme';
import { usePortalScope } from '@/hooks/reservation';
import { initWebSocket } from '@/utils/websocket';
import { initSSE } from '@/utils/sse';
import { scheduleIdleDesignerWarmup } from '@/utils/preload';
import { appNavActivated } from '@/router/guard';
import FloatWidgetRenderer from '@/views/_common/float-widget/modules/float-widget-renderer.vue';
import ContextMenuRenderer from '@/views/_common/context-menu/modules/context-menu-renderer.vue';
import { bootstrapImRuntime } from '@/views/_business/im/im/composables/useImBootstrap';
// 20261112-悬浮球显隐开关（后端 user-config：IM 设置 → 启动悬浮IM）
import { loadImFloatSetting, useImFloatSetting } from '@/views/_business/im/im/composables/useImFloatSetting';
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
// 20261112-chenweihua：点悬浮球后弹出的全屏消息面板（内嵌 /wecom/chat 的聊天组件，不走路由跳转）
const ImFloatChatModal = defineAsyncComponent(
  () => import('@/views/_business/im/im/components/ImFloatChatModal.vue')
);

defineOptions({
  name: 'BaseLayout',
  inheritAttrs: false
});

const route = useRoute();
const appStore = useAppStore();
const themeStore = useThemeStore();
const { secondLevelMenus, childLevelMenus, isActiveFirstLevelMenuHasChildren } = provideMixMenuContext();

// D-2（20261007）：预约门户作用域。base-layout 是全部 /reservation/** 页面的外壳，
// 在此挂载后，门户配置与品牌主题会自动落到这些页面（含 NaiveUI 组件主色）。
const { naiveThemeOverrides } = usePortalScope();

/** 「启动悬浮IM」开关（与 /svc/basic 的 IM 设置页共享同一个模块级 ref，保存即生效） */
const { enabled: imFloatEnabled } = useImFloatSetting();

/** 点悬浮球打开的全屏消息面板显隐 */
const imModalVisible = ref(false);

/**
 * 消息面板是否已挂载过（首次点击才置 true）。
 * 配套上面 ImFloatChatModal 的 defineAsyncComponent 使用：
 * 不这么做的话，模板里只要渲染该组件就会立刻去拉它的异步 chunk
 * （wecom-chat + MessageArea + SendBox 一整套），每个页面都得白下载一份。
 * 现在只有真的点过悬浮球，才会加载并使用这份消息面板代码。
 */
const imModalMounted = ref(false);

/** 点悬浮球 → 就地弹出全屏消息面板（不跳路由，故无 URL 进度条、无切页白屏） */
function openImModal() {
  imModalMounted.value = true;
  imModalVisible.value = true;
}

/**
 * 悬浮球显隐。
 * 20261112-chenweihua：加第一条判据 —— 设置页「启动悬浮IM」关掉则任何页面都不显示。
 * 判据按「路径 + 开关 + 移动端」算，不再依赖挂在哪个布局分支，
 * 所以独立访问页（meta.standalone：/svc/basic、/wecom/chat 等）也会有悬浮球。
 * /wecom 与 /wecom/* 仍然隐藏：完整 IM 就在眼前，不叠加第二个入口。
 */
const showImFloatButton = computed(() => {
  if (!imFloatEnabled.value) return false;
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
 *   原先走 layout.blank 自带空白外壳；20261112 起改为 layout.base + meta.standalone
 *   （默认仍是全屏，只是多了菜单【tab标签页】能力），由下面的 isFullscreenContent 统一处理，
 *   不需要纳入 popup-window 判断。
 */
const isPopupWindow = computed(() => {
  return route.name === 'workflow-form-detail';
});

/**
 * 当前路由是否声明为「独立访问页」（meta.standalone，默认全屏）。
 *
 * 20261112-chenweihua：这个 computed 同时供三处使用 —— 全屏判定、全屏容器样式、
 * 框架模式下的 standalone-in-frame 钩子类，所以单独抽出来；判定只看路由表里的声明，
 * 不再查任何外部名单，新增页面只需在路由 meta 上写一个字段，菜单【tab标签页】就能直接生效。
 */
const isStandalonePage = computed(() => route.meta.standalone === true);

/**
 * 【20260816-通用双模式布局】统一全屏判断（四层规则，优先级从高到低）：
 * 1. _full=1   → 强制全屏（菜单"新浏览器窗口"打开，显式标记，刷新后依然全屏）
 * 2. _nav=1    → 强制框架（菜单"当前窗口/tab标签页"打开独立访问页时自动补上）
 * 3. meta.standalone → 无 _nav 一律全屏（含页内跳转），门户/大厅/外壳页等"面向外部用户"的页面用
 * 4. 其余路由   → 直接访问（地址栏输入/外部链接的首次加载）全屏；应用内导航（appNavActivated）显示完整框架
 * 应用内导航标记由 router/guard/index.ts 的 createLayoutModeGuard 维护（Navigation Timing + SPA 导航次数）。
 */
const isFullscreenContent = computed(() => {
  if (route.query._full === '1') return true; // eslint-disable-line no-underscore-dangle -- URL 查询参数名，不可改名
  if (route.query._nav) return false; // eslint-disable-line no-underscore-dangle -- URL 查询参数名，不可改名
  if (isStandalonePage.value) return true;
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

/**
 * 全屏分支的容器样式（20261112-chenweihua 拆成两个 computed，模板里只留一次求值）。
 *
 * 独立访问页（meta.standalone）这一支完全复刻 BlankLayout 的容器：
 * `flex flex-col overflow-hidden` 且外层不滚动 —— 这些页面多是 100vh 自绘外壳
 * （企业微信、日历、门户、大厅），滚动由外壳内部自己管；若套上普通业务页的
 * `overflow-y-auto`，凭空多一条可滚动轨道，正是"迁到 base 后观感变了"的来源。
 * 其余业务页直接访问时维持原样（overflow-y-auto + bg-layout 底色），行为零变化。
 */
const fullscreenClass = computed(() =>
  isStandalonePage.value ? 'h-full min-h-0 flex flex-col overflow-hidden' : 'h-full min-h-0 flex-1 overflow-y-auto'
);

/** bg-layout 底色仅非独立访问页注入（与改造前的 base 全屏分支一致） */
const fullscreenBgClass = computed(() =>
  !isStandalonePage.value && !themeStore.hasCustomBackground ? 'bg-layout' : ''
);

/**
 * 全屏分支里 GlobalContent 自身的类（20261112-chenweihua）。
 * 独立访问页照抄 BlankLayout 的写法 `min-h-0 flex-1 overflow-hidden`（GlobalContent 是
 * inheritAttrs:false + v-bind="$attrs"，类最终落在 .page-host 上），
 * 这样「blank → base + standalone」是真正的等价迁移；非独立访问页维持原样（不传类）。
 */
const fullscreenContentClass = computed(() => (isStandalonePage.value ? 'min-h-0 flex-1 overflow-hidden' : ''));

const GlobalMenu = defineAsyncComponent(() => import('../modules/global-menu/index.vue'));

/**
 * 框架模式内容区的附加类（20261112-chenweihua）。
 *
 * standalone-in-frame：独立访问页被菜单按【tab标签页】/【当前窗口】打开（带 _nav=1）时挂上。
 * 这类页面原本是全屏设计，根容器常写死 height:100vh，放进框架就会比内容区高出一个
 * 头部 + 标签栏（底部被顶出视口、整页多一条滚动条）。
 * 高度归一的统一规则在 src/styles/css/global.css（.standalone-in-frame .page-host > *），
 * 页面自身不需要再各写一份；确有特殊布局的页面可以自己再加更细的 .standalone-in-frame 选择器。
 *
 * 只在这个钩子上做文章：普通业务页没有 meta.standalone，不会命中，属于无关改动。
 */
const frameContentClass = computed(() => {
  const classes: string[] = [];
  if (appStore.contentXScrollable) classes.push('overflow-x-hidden');
  if (isStandalonePage.value) classes.push('standalone-in-frame');
  return classes.join(' ');
});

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

/** 实时服务（业务 WebSocket/SSE）是否已初始化（幂等标志，避免重复连接） */
let realtimeInited = false;

/**
 * 初始化实时服务。
 *
 * 20261112-chenweihua：拆成两层。
 *  1) IM 轻量引导 bootstrapImRuntime()（会话列表 + IM 实时通道）—— 所有页面都建。
 *     悬浮球现在要出现在包括独立访问页（meta.standalone）在内的全部页面，
 *     球上的未读角标全靠这条通道实时刷新；原来只在完整框架分支里引导，
 *     独立访问页既没有悬浮球、也没有这份数据。函数自身幂等，重复调用不会重复建连。
 *  2) 业务 WebSocket / SSE —— 维持原样，仍只在完整框架下建。
 *     全屏独立访问页历来就没有这两条通道，与本次需求无关，不动。
 */
function initRealtimeServices() {
  void bootstrapImRuntime(); // eslint-disable-line no-void

  if (realtimeInited || isFullscreenContent.value) return;
  realtimeInited = true;
  const protocol = window.location.protocol === 'https:' ? 'wss://' : 'ws://';
  initWebSocket(`${protocol + window.location.host + import.meta.env.VITE_APP_BASE_API}/resource/websocket`);
  // initSSE 内部要先换连接票据，是异步的；这里不需要等它，失败会自行换票重连
  void initSSE(`${import.meta.env.VITE_APP_BASE_API}/api/sse`); // eslint-disable-line no-void
}

onMounted(() => {
  // 悬浮球在所有页面都要显示未读，故 IM 引导不再区分全屏 / 完整框架（业务 WS/SSE 仍按原判据）
  initRealtimeServices();

  // 20261112-读取「启动悬浮IM」开关：fetchUserConfig 内部已兜底，失败/未存过一律按开启处理
  void loadImFloatSetting(); // eslint-disable-line no-void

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
        全屏模式（_full=1 新浏览器窗口 / 独立访问页无 _nav / 任意路由直接访问）：隐藏系统布局，仅渲染页面内容。
        容器样式与底色见 fullscreenClass / fullscreenBgClass —— 独立访问页那一支与 BlankLayout 完全一致，
        所以「layout.blank 迁成 layout.base + meta.standalone」不会改变任何观感。
        边距仍由 fullscreenShowPadding 统一决定（免边距名单见 constants/fullscreen-padding.ts）。
      -->
      <div v-else-if="isFullscreenContent" :class="[fullscreenClass, fullscreenBgClass]">
        <GlobalContent :show-padding="fullscreenShowPadding" :class="fullscreenContentClass" />
        <!-- 主题抽屉：原本由 BlankLayout 自带，独立访问页迁到本布局后要保住同样的能力（见 fullscreenClass） -->
        <ThemeDrawer v-if="isStandalonePage" />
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
        :content-class="frameContentClass"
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

        <template #footer>
          <GlobalFooter />
        </template>
      </AdminLayout>

      <!--
        20261112-chenweihua：IM 悬浮球 + 全屏消息面板移到三个分支之外。
        与下面两个全局渲染器同级 —— 只要 BaseLayout 生效就挂载，因此
        独立访问页（meta.standalone，如 /svc/basic、/wecom/chat 走 isFullscreenContent 分支的页面）
        也能看到悬浮球；此前它写在 AdminLayout 分支内部，那些页面根本没有。
        显隐判据见 showImFloatButton（含设置页「启动悬浮IM」开关）。
        点击不再跳 /wecom，而是就地弹出全屏消息面板：没有路由跳转，
        也就不会出现顶部 URL 访问进度条与切页白屏。
      -->
      <ImFloatButton v-if="showImFloatButton" @click="openImModal" />
      <ImFloatChatModal v-if="showImFloatButton && imModalMounted" v-model:show="imModalVisible" />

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
