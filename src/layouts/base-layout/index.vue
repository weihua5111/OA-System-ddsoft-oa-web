<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, watch } from 'vue';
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
import { appNavActivated } from '@/router/guard';
import FloatWidgetRenderer from '@/views/_common/float-widget/modules/float-widget-renderer.vue';
import ContextMenuRenderer from '@/views/_common/context-menu/modules/context-menu-renderer.vue';
import GlobalHeader from '../modules/global-header/index.vue';
import GlobalSider from '../modules/global-sider/index.vue';
import GlobalTab from '../modules/global-tab/index.vue';
import GlobalContent from '../modules/global-content/index.vue';
import GlobalFooter from '../modules/global-footer/index.vue';
// 悬浮组件全局渲染器：读取已保存的悬浮配置，在生效页面上实时渲染悬浮球
// 20260818-右键菜单全局渲染器：独立模块（由悬浮组件复制而来），在生效页面上实时渲染右键菜单按钮
import { provideMixMenuContext } from '../modules/global-menu/context';
// 20260817-性能优化（4-D）：ThemeDrawer 非首屏必需，改为异步懒挂载，
// 减少首屏组件挂载数量（GlobalMenu 已是异步，见下方 GlobalMenu 定义）
// 20261201-页脚默认关闭：全局页脚原本只放一个「技术支持」，对日常使用是打扰，
// 许可要求的标识改由登录页页脚与右上角头像下拉菜单承载（LICENSE 第 2.2 条）。
// 组件与设置项都保留，只把 theme/settings.ts 的 footer.visible 默认值改为 false，
// 需要的人在主题抽屉里打开即可（不再像之前那样把挂载写死）。
const ThemeDrawer = defineAsyncComponent(() => import('../modules/theme-drawer/index.vue'));
// 20261226-chenweihua：六个业务模块的 AI 原生入口（按路由前缀匹配），异步懒挂载避免首屏包体膨胀
const ModuleAiNativeEntry = defineAsyncComponent(
  () => import('@/views/_business/ai-native-shell/ModuleAiNativeEntry.vue')
);

defineOptions({
  name: 'BaseLayout',
  inheritAttrs: false
});

const route = useRoute();
const appStore = useAppStore();
const themeStore = useThemeStore();
const { secondLevelMenus, childLevelMenus, isActiveFirstLevelMenuHasChildren } = provideMixMenuContext();

// 20261120-chenweihua：顶页整页浮空间隙由主题设置【通用】homeFloat 驱动（默认不开启）：
// 仅开启且工作台路由（根路径 / 的重定向落地页）时按设置值给根容器注入内边距，
// 复刻 HR 工作台在标签页里打开时整体浮在布局背景上、四周留间隙的观感；关闭或其它路由零影响。
// NInputNumber 清空可能给 null，Number||0 兜底并夹取 0~64，与设置面板 min/max 同口径
const homeFloatStyle = computed(() => {
  if (route.name !== 'wecom-workbench' || !themeStore.homeFloat.visible) return undefined;
  const size = Math.min(64, Math.max(0, Number(themeStore.homeFloat.size) || 0));
  return { padding: `${size}px` };
});

// D-2（20261007）：预约门户作用域。base-layout 是全部 /reservation/** 页面的外壳，
// 在此挂载后，门户配置与品牌主题会自动落到这些页面（含 NaiveUI 组件主色）。
const { naiveThemeOverrides } = usePortalScope();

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

// 20261229-chenweihua：/wecom 页面自带右侧「AI助理」面板，不再重复挂载全局模块 AI 侧栏
const isWecomPage = computed(() => route.path === '/wecom');

/**
 * 【20260816-通用双模式布局】统一全屏判断（四层规则，优先级从高到低）：
 * 1. _full=1（仅整页首次 load 时） → 强制全屏（菜单「新浏览器窗口」打开时自动附加，同窗口 SPA popstate 后退属 history 残留，忽略）
 * 2. _nav=1（仅 SPA 导航时）      → 强制框架（菜单「当前窗口 / tab标签页」打开独立访问页时补的标记，直接访问无意义）
 * 3. meta.standalone             → 无 _nav 一律全屏（门户/大厅/企业微信外壳等独立访问页）
 * 4. 其余路由（普通业务页）       → 不带 _nav=1 的「打开」全屏无导航；应用内 SPA 导航显示框架
 *
 * 20261202-chenweihua（第二次调整，语义以本次为准）：
 * - 「打开」与「应用内点击」是两种使用方式：window.open 新窗口 / 地址栏直输 / 外部链接
 *   都属于「打开」——打开方没带 _nav=1 就是要全屏内容，不叠加系统导航；
 *   菜单点击 / 标签切换 / 页内跳转属于「应用内导航」，永远保留框架。
 * - F5 刷新不走本规则，由 restoreAppNavOnLoad 按 sessionStorage 恢复进入前状态
 *   （框架内刷新仍是框架，全屏窗口刷新仍是全屏），不受本次调整影响。
 * - 早前 f7c257d56 曾把第 4 层改成 return false（普通页永远框架），
 *   那样 window.open 打开业务页会凭空带出整套导航；按「打开」语义改回 !appNavActivated。
 * - 冷启动经 / 重定向首页时 createRootRedirect 补 _nav=1，且 router/guard 首次导航
 *   检测到 _nav 会补激活 appNavActivated，所以首页照常有框架，不受第 4 层影响。
 * - 第 1/2 层的 appNavActivated 生效条件保留：_full 只在首次整页 load 生效，
 *   SPA popstate 后退到带 _full 的 URL 属 history 残留，忽略。
 */
const isFullscreenContent = computed(() => {
  // _full=1 只在「整页首次 load」时生效（appNavActivated 由 restoreAppNavOnLoad 在 navigate 场景下返回 false）
  // SPA 导航（popstate 后退 / router.push）时 appNavActivated 已经是 true，忽略 _full——那是 history 残留
  if (route.query._full === '1' && !appNavActivated.value) return true; // eslint-disable-line no-underscore-dangle
  // _nav=1 只在 SPA 导航时生效（菜单点击独立页时补的），直接访问带 _nav 没意义（独立页直接访问由第 3 层兜）
  if (route.query._nav && appNavActivated.value) return false; // eslint-disable-line no-underscore-dangle
  if (isStandalonePage.value) return true;
  // 第 4 层：普通业务页——「打开」未带 _nav=1 → 全屏无导航；应用内导航已激活 → 框架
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
 * 初始化业务实时服务（WebSocket / SSE）。
 *
 * 20261113-chenweihua：IM 轻量引导 bootstrapImRuntime() 已从本布局移除，
 * 改由全局宿主 ImFloatGlobal（挂在 App.vue）在登录态下统一启动 ——
 * 悬浮球现在要出现在包括 layout.blank 独立页在内的所有页面，球上的未读角标
 * 全靠那条 IM 通道实时刷新，放在只有 base 布局才跑的本函数里覆盖不到空白布局页。
 * 这里仅保留业务 WS / SSE：仍只在完整框架下建，全屏独立访问页历来就没有这两条通道。
 */
function initRealtimeServices() {
  if (realtimeInited || isFullscreenContent.value) return;
  realtimeInited = true;
  const protocol = window.location.protocol === 'https:' ? 'wss://' : 'ws://';
  initWebSocket(`${protocol + window.location.host + import.meta.env.VITE_APP_BASE_API}/resource/websocket`);
  // initSSE 内部要先换连接票据，是异步的；这里不需要等它，失败会自行换票重连
  void initSSE(`${import.meta.env.VITE_APP_BASE_API}/api/sse`); // eslint-disable-line no-void
}

onMounted(() => {
  // 业务 WS / SSE 实时服务（IM 引导与悬浮开关已移到全局宿主 ImFloatGlobal）
  initRealtimeServices();
  // 20261117-chenweihua：设计器等闲时暖机已收口到全局「真闲」预加载调度器（App.vue 登录后启动），此处不再各自预热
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
    <!--
 20261120-chenweihua：顶页整页浮空间隙外层——设置开启且工作台路由时按 homeFloatStyle 注入内边距；
         AdminLayout 内部绝对定位均相对其自身根节点，外层内边距可整体内缩而不破坏吸顶/侧栏布局
-->
    <div v-bind="$attrs" :style="homeFloatStyle">
      <!-- 流程详情页（workflow-form-detail）：隐藏所有导航框架，仅渲染页面内容 -->
      <div v-if="isPopupWindow" class="h-full min-h-0 flex-1 overflow-y-auto">
        <GlobalContent :show-padding="true" />
        <!-- 20261229-chenweihua：弹窗模式无布局列，模块 AI 侧栏以浮层贴右展示 -->
        <ModuleAiNativeEntry v-if="!isWecomPage" floating />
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
        <!-- 20261229-chenweihua：独立全屏页无布局列，模块 AI 侧栏以浮层贴右展示 -->
        <ModuleAiNativeEntry v-if="!isWecomPage" floating />
      </div>

      <!--
        20261229-chenweihua：正常 Tab 内导航改为「框架 + 模块 AI 侧栏」横向并排，
        模块 AI 侧栏作为页面常驻右侧 aside 参与布局，不遮挡页面主体（未命中模块路由时不渲染任何节点）。
      -->
      <div v-else class="flex h-full min-h-0">
        <AdminLayout
          class="flex-1 min-w-0"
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
          @update:sider-collapse="(v: boolean) => (appStore.siderCollapse = v)"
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
          <template #footer>
            <GlobalFooter />
          </template>
          <ThemeDrawer />
        </AdminLayout>
        <!-- 20261229-chenweihua：业务模块 AI 原生侧栏，按当前路由展示对应模块的 AI 面板；/wecom 自带右侧 AI 助理面板，跳过避免重复 -->
        <ModuleAiNativeEntry v-if="!isWecomPage" />
      </div>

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
