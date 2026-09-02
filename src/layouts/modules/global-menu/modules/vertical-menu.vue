<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { RouteLocationRaw } from 'vue-router';
import { SimpleScrollbar } from '@sa/materials';
import { NEmpty, NSpin } from 'naive-ui';
import { GLOBAL_SIDER_MENU_ID } from '@/constants/app';
import { isDualModePath } from '@/constants/dual-mode-routes';
import { useAppStore } from '@/store/modules/app';
import { useThemeStore } from '@/store/modules/theme';
import { useRouteStore } from '@/store/modules/route';
import { useAuthStore } from '@/store/modules/auth';
import { useRouterPush } from '@/hooks/common/router';
import { useTabStore } from '@/store/modules/tab';
import { DEFAULT_MENU_CHANGED_EVENT, fetchGetDefaultMenu } from '@/service/api/system/menu-admin';
import type { MenuItem } from '@/service/api/system/menu-admin';
import { useMenu } from '../context';
import {
  convertMenuNodesToTree,
  findOptionByKey,
  getNodeClickUrl,
  isInternalMenuNode,
  type AppMenuOption
} from '@/views/_common/menu-admin/defaultMenu';

defineOptions({
  name: 'VerticalMenu'
});

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();
const themeStore = useThemeStore();
const routeStore = useRouteStore();
const authStore = useAuthStore();
const { routerPushByKeyWithMetaQuery } = useRouterPush();
const tabStore = useTabStore();
const { selectedKey } = useMenu();

const inverted = computed(() => !themeStore.darkMode && themeStore.sider.inverted);

/**
 * 20260902-菜单项选中文字/背景颜色：选中态颜色稳定生效的处理。
 * Naive Menu 的选中态背景画在 .n-menu-item-content--selected::before，
 * 且深浅色(inverted)复用的是同一组 --n-* 变量；这些变量以内联样式写在 .n-menu 根元素上，
 * 仅在容器的 :style 里设置会被它盖掉。因此这里先把“生效值”写成自定义变量挂到菜单外层容器，
 * 再用带守卫类的样式规则以 !important 覆盖到 .n-menu 上（important 声明优先级高于 Naive 的内联普通声明）。
 * - 选中文字：优先 activeTextColor，为空回退 菜单文字颜色 menuTextColor
 * - 选中背景：仅当设置了 activeBgColor 才覆盖，为空保持 Naive 默认选中底色
 */
const siderMenuActiveVars = computed(() => {
  const vars: Record<string, string> = {};
  const activeText = themeStore.activeTextColor || themeStore.menuTextColor || '';
  if (activeText) {
    vars['--sider-menu-active-text'] = activeText;
  }
  if (themeStore.activeBgColor) {
    vars['--sider-menu-active-bg'] = themeStore.activeBgColor;
  }
  return vars;
});

/** 是否显式设置了选中背景色：基于此决定是否加载覆盖 .n-menu 选中底色的 !important 规则 */
const hasActiveBg = computed(() => Boolean(themeStore.activeBgColor));
/** 是否显式设置了选中文字色：基于此决定是否加载覆盖 .n-menu 选中文字的 !important 规则 */
const hasActiveText = computed(() => Boolean(themeStore.activeTextColor || themeStore.menuTextColor));

const expandedKeys = ref<string[]>([]);

// ============================================================================
// 动态菜单加载（替代默认路由菜单）：拉取菜单管理页的“默认菜单类型 + 节点列表”
// ============================================================================
const dynamicMenus = ref<AppMenuOption[]>([]);
const loading = ref(false);
const loaded = ref(false);
const loadError = ref(false);

/** 加载菜单管理配置的默认菜单 */
  async function loadDefaultMenuFromAdmin() {
    // 未登录时不请求，避免触发后端鉴权失败弹窗
    if (!authStore.isLogin) {
      loaded.value = true;
      return;
    }
    loading.value = true;
    loadError.value = false;
    try {
      const result = await fetchGetDefaultMenu();
      if (!result) {
        dynamicMenus.value = [];
      } else {
        // 转换：MenuItem 树 -> AppMenuOption 树
        const nodes = (result.menuNodes || []) as MenuItem[];
        dynamicMenus.value = convertMenuNodesToTree(nodes);
      }
    } catch (error) {
      console.error('[VerticalMenu] load default menu failed', error);
      loadError.value = true;
      dynamicMenus.value = [];
    } finally {
      loading.value = false;
      loaded.value = true;
    }
  }

/** 菜单数据变更回调：重新拉取默认菜单，保证后台数据变更后侧栏实时同步 */
function onDefaultMenuChanged() {
  loadDefaultMenuFromAdmin();
}

onMounted(() => {
  loadDefaultMenuFromAdmin();
  // 20260817-实时同步：菜单增删改成功后（见 invalidateDefaultMenuCache 派发的事件）立即重新拉取，
  // 使后台数据变更在同一会话内即时反映到侧栏，无需刷新页面。
  window.addEventListener(DEFAULT_MENU_CHANGED_EVENT, onDefaultMenuChanged);
});

onUnmounted(() => {
  window.removeEventListener(DEFAULT_MENU_CHANGED_EVENT, onDefaultMenuChanged);
});

// 登录/登出态变化时重新拉取
watch(
  () => authStore.isLogin,
  (val, prev) => {
    if (val !== prev) {
      loadDefaultMenuFromAdmin();
    }
  }
);

/**
 * 计算最终展示给 NMenu 的 options。
 * 动态菜单为空时回退到 routeStore.menus（原静态菜单），避免初次加载闪烁。
 * 图标已由 convertMenuNodesToTree 按 node.icon 渲染，未配置图标的不显示图标（不占位）。
 */
const menuOptions = computed(() => {
  if (dynamicMenus.value.length > 0) {
    return dynamicMenus.value;
  }
  // 动态菜单未就绪/为空时回退到静态菜单（来自路由权限）。返回 App.Global.MenuOption 以兼容 NMenu。
  return routeStore.menus as unknown as AppMenuOption[];
});

// 加载失败 / 完全空数据时是否走空状态视图（依据用户选择：失败提示）
// 20260724-修复：即使动态菜单为空，也先用 routeStore.menus 兜底；只有 routeStore.menus 也为空时才显示空状态。
const isShowEmptyState = computed(
  () => loaded.value && !loading.value && loadError.value
);
const isShowZeroDataState = computed(
  () => loaded.value && !loading.value && !loadError.value && dynamicMenus.value.length === 0 && routeStore.menus.length === 0
);

// ============================================================================
// 点击处理：内部走 vue 路由（按 routeName/name），非内部按 urlOpen 打开
// ============================================================================

/**
 * 根据 openWay（新版）/ urlOpen + openMode（兼容旧版）决定打开方式。
 *
 * 优先级：openWay（新字段，值固定：self/newPage/tab）> urlOpen > openMode
 *
 * openWay 选项（统一入口，addChild.vue【打开方式】下拉配置）：
 *   'self'=当前窗口、'newPage'=新浏览器窗口、'tab'=tab标签页、
 *   'modalWindow'=弹框、'panel'=面板、'container'=容器、'popupBox'=弹窗通知
 *
 * urlOpen 选项（兼容旧版，仅当 openWay 为空时降级）：
 *   '1'=当前窗口、'newPage'=新浏览器窗口、'modalWindow'=弹框、'4'=面板、'5'=容器、'popupBox'=弹窗通知
 *   也可能存 '2'(弹窗)/'3'(新窗口) 等数字
 */
function resolveOpenBehavior(node: MenuItem): 'self' | 'popup' | 'newtab' | 'tab' | 'panel' | 'notify' {
  // 优先读 openWay（新字段，统一入口）。字段名兼容：后端可能返回 snake_case（open_way）或 camelCase（openWay）
  const openWay = String(node?.openWay ?? node?.open_way ?? '').trim();
  if (openWay) {
    switch (openWay) {
      case 'self': return 'self';
      case 'newPage': return 'newtab';
      case 'tab': return 'tab'; // app 内 SPA 标签页，由 tabStore 路由导航
      case 'modalWindow': return 'popup';
      case 'panel': return 'panel';
      case 'container': return 'self';
      case 'popupBox': return 'notify';
      default: return 'self';
    }
  }

  // 降级读 urlOpen（兼容旧版，openWay 为空时再读）：同样兼容 snake_case
  const raw = String(node?.urlOpen ?? node?.url_open ?? node?.openMode ?? '').trim();
  if (!raw) return 'self';
  switch (raw) {
    case '1': return 'self';
    case '2':
    case 'modalWindow': return 'popup';
    case '3':
    case 'newPage': return 'newtab';
    case '4': return 'panel';
    case '5': return 'self';
    case 'popupBox': return 'notify';
    default: return 'newtab';
  }
}

/** 通用弹窗尺寸解析 */
function resolvePopupSize(node: MenuItem): { width: number; height: number } {
  const width = Number(node?.popUpWidth) || Number(node?.windowWidth) || 960;
  const height = Number(node?.popUpHeight) || Number(node?.windowHeight) || 640;
  return { width, height };
}

/** 打开 URL，按打开方式分发。返回是否处理成功（true 表示已处理） */
function openByBehavior(node: MenuItem): boolean {
  const url = getNodeClickUrl(node);
  if (!url) return false;
  const behavior = resolveOpenBehavior(node);
  switch (behavior) {
    case 'tab':
      // 应用内标签页仅在 SPA 路由导航时生效（handleMenuSelect 已处理）；
      // 此处为外部链接兜底场景：外部链接无法进应用内标签栏，退化当前窗口整页打开
      window.open(url, '_self');
      return true;
    case 'newtab':
      // 新浏览器窗口：站内路径附加 _full=1 隐藏系统布局（与 handleMenuSelect 一致）
      window.open(buildNewWindowUrl(url), '_blank');
      return true;
    case 'popup': {
      const { width, height } = resolvePopupSize(node);
      const left = Math.max(0, Math.round((window.screen.width - width) / 2));
      const top = Math.max(0, Math.round((window.screen.height - height) / 2));
      window.open(
        url,
        'popup',
        `width=${width},height=${height},left=${left},top=${top},toolbar=no,menubar=no,scrollbars=yes,location=no,status=no`
      );
      return true;
    }
    case 'panel':
    case 'notify':
      // 暂不支持的面板/通知方式，退化成新窗口，避免点击无响应
      window.open(url, '_blank');
      return true;
    case 'self':
    default:
      window.open(url, '_self');
      return true;
  }
}

/**
 * 点击侧栏菜单项入口。
 *
 * 【核心策略】默认行为 = SPA 内路由导航，不刷新浏览器
 * - 只有明确配置"新窗口打开"时才使用 window.open(url, '_blank')
 * - 其他所有情况都使用 router.push() 在当前 SPA 内跳转
 *
 * 【打开方式】复用 resolveOpenBehavior 逻辑（与 openByBehavior 保持一致）：
 *   - openWay === 'newPage' → 新浏览器窗口
 *   - urlOpen === '3' / 'newPage' → 新浏览器窗口
 *   - tab → SPA 内标签页
 *   - 其他 → 当前窗口
 */
/**
 * 双模式路由（20260816-通用化）：这些路由同时支持"带框架"与"全屏"两种展示。
 * - 从菜单点击（当前窗口 / tab标签页）：路由附加 _nav=1 → BaseLayout 完整框架 + 多页签标签栏
 * - 新浏览器窗口打开 / 直接在浏览器输入 URL：无 _nav → BaseLayout 全屏只显示业务内容
 * 名单统一维护在 src/constants/dual-mode-routes.ts（新增页面只需在该文件追加一条记录）。
 */
function withMenuNavFlag(path: string): RouteLocationRaw {
  return isDualModePath(path) ? { path, query: { _nav: '1' } } : { path };
}

/**
 * 新浏览器窗口打开时的 URL 加工：站内路径附加 _full=1 全屏标记。
 * BaseLayout 检测到 _full=1 时隐藏系统布局（任意路由通用），保证新窗口只显示业务内容；
 * BlankLayout 路由本身全屏，附加该参数无副作用。
 */
function buildNewWindowUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  const raw = url.startsWith('/') ? url : `/${url}`;
  const [path, search] = raw.split('?');
  const params = new URLSearchParams(search ?? '');
  params.set('_full', '1');
  return window.location.origin + path + '?' + params.toString();
}

function handleMenuSelect(key: string, item: AppMenuOption) {
  // 优先从 item 直接取 _node（NMenu 传入的原始选项，可能含 _node）
  // 兜底：findOptionByKey 查找（兼容 NMenu 过滤掉非标准属性的情况）
  const option = findOptionByKey(dynamicMenus.value, key);
  const node = item?._node ?? option?._node;

  // 【统一入口】打开方式不再在 handleMenuSelect 里拼逻辑，一律走 resolveOpenBehavior：
  //   openWay（新字段，addChild.vue【打开方式】下拉）优先，为空时降级读旧版 urlOpen/openMode。
  //   这样侧栏/横向/混合菜单以及以后新增菜单都遵循同一个"打开方式"配置。
  const behavior = resolveOpenBehavior(node);

  // 解析可跳转的地址：优先 href/url，其次内部路由路径（vue 路由）
  const clickUrl = getNodeClickUrl(node);
  const internalPath = item?.routePath
    || (node?.urlCorresponding && String(node.urlCorresponding).trim().startsWith('/')
      ? String(node.urlCorresponding).trim()
      : undefined);

  // 【新窗口/弹框/面板/通知】直接打开对应 URL（内部路径或外部链接皆可）
  if (behavior === 'newtab') {
    const url = clickUrl || internalPath;
    if (url) {
      // 新浏览器窗口：站内路径统一附加 _full=1，BaseLayout 据此隐藏系统布局只显示业务内容；
      // 双模式路由（工作台等）不带 _nav，新窗口内同样全屏。
      window.open(buildNewWindowUrl(url), '_blank');
      return;
    }
  }
  if (behavior === 'popup' || behavior === 'panel' || behavior === 'notify') {
    if (clickUrl || internalPath || node?.urlCorresponding) {
      return openByBehavior(node);
    }
  }

  // 【tab / self 当前窗口】SPA 内路由导航，不刷新浏览器。
  // 说明：BaseLayout 路由导航时框架会自动在顶部多页签标签栏（div）中添加标签页，
  //      因此"tab标签页"与"当前窗口"共用同一条 SPA 导航链，tab 一定在标签栏中打开；
  //      双模式路由（/wecom/workbench、/service-hall 等，见 DUAL_MODE_NAV_PATHS）从菜单访问时
  //      自动带 _nav=1 标记 → 完整框架 + 多页签标签栏；其余路由按各自布局正常显示。
  if (item?.routeName && router.hasRoute(item.routeName)) {
    // 1. 优先使用路由名（带 meta.query）
    routerPushByKeyWithMetaQuery(item.routeName);
    return;
  }
  if (item?.routePath) {
    // 2. 使用内部路由路径（工作台等"双模式"路由从菜单访问时带 _nav 标记，直接输入URL才全屏）
    const raw = item.routePath.startsWith('/') ? item.routePath : `/${item.routePath}`;
    router.push(withMenuNavFlag(raw)).catch(() => undefined);
    return;
  }
  if (node?.urlCorresponding) {
    // 3. 使用菜单对应的路由/链接（工作台菜单访问带 _nav 标记）
    const path = String(node.urlCorresponding).trim();
    if (path) {
      const raw = path.startsWith('/') ? path : `/${path}`;
      router.push(withMenuNavFlag(raw)).catch(() => undefined);
      return;
    }
  }
  // 4. 兜底：尝试用菜单 key 作为路由名
  if (key && router.hasRoute(key)) {
    routerPushByKeyWithMetaQuery(key);
    return;
  }

  // 【外部链接 / 整页兜底】如果所有内部路由都找不到，按打开方式分发；
  // self=当前窗口整页跳转、tab=外部链接无法进应用内标签栏退化当前窗口、其他走 openByBehavior。
  if (node) {
    const url = getNodeClickUrl(node) || internalPath;
    if (url) {
      // 当前窗口整页跳转（无对应 vue 路由的站内路径也按当前窗口打开）
      if (behavior === 'self' || behavior === 'tab') {
        window.open(url.startsWith('/') ? window.location.origin + url : url, '_self');
        return;
      }
      return openByBehavior(node);
    }
  }

  // 【兜底提示】无可用路由也无外部链接
  window.$message?.warning?.('该菜单暂无对应页面');
}

function updateExpandedKeys() {
  if (appStore.siderCollapse || !selectedKey.value) {
    expandedKeys.value = [];
    return;
  }
  // 动态菜单的 key 不一定是 vue 路由名，因此直接匹配当前路由路径/菜单结构
  expandedKeys.value = dynamicMenus.value.length > 0
    ? routeStore.getSelectedMenuKeyPath(selectedKey.value)
    : routeStore.getSelectedMenuKeyPath(selectedKey.value);
}

watch(
  () => route.name,
  () => {
    updateExpandedKeys();
  },
  { immediate: true }
);
</script>

<template>
  <Teleport :to="`#${GLOBAL_SIDER_MENU_ID}`">
    <div
      class="relative h-full"
      :class="{ 'has-active-bg': hasActiveBg, 'has-active-text': hasActiveText }"
      :style="siderMenuActiveVars"
    >
      <!-- 加载中遮罩（不阻塞菜单，避免首屏布局抖动） -->
      <div v-if="loading" class="vertical-menu-loading">
        <NSpin size="small" />
      </div>

      <!-- 用户要求：加载失败时显示空状态；默认菜单不存在也显示空状态而非回退 -->
      <div v-else-if="isShowEmptyState || isShowZeroDataState" class="vertical-menu-empty">
        <NEmpty
          size="small"
          :description="loadError ? '默认菜单加载失败' : (routeStore.menus.length > 0 ? '正在加载动态菜单...' : '暂未配置默认菜单')"
        />
      </div>

      <!-- 正常态：动态默认菜单 -->
      <SimpleScrollbar v-else>
        <NMenu
          v-model:expanded-keys="expandedKeys"
          mode="vertical"
          :value="selectedKey"
          :collapsed="appStore.siderCollapse"
          :collapsed-width="themeStore.sider.collapsedWidth"
          :collapsed-icon-size="22"
          :options="menuOptions as unknown as App.Global.MenuOption[]"
          :inverted="inverted"
          :indent="18"
          @update:value="handleMenuSelect"
        />
      </SimpleScrollbar>
    </div>
  </Teleport>
</template>

<style>
/* === 新增：动态菜单加载/空状态样式 === */
#__GLOBAL_SIDER_MENU__ .vertical-menu-loading,
#__GLOBAL_SIDER_MENU__ .vertical-menu-empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

#__GLOBAL_SIDER_MENU__ .vertical-menu-loading {
  color: #888;
}

/* 20260902-陈伟华-SVG 图标颜色跟随菜单文字颜色
   菜单里的 SVG 图标（iconify:// 在线图标走 SmartIcon 的 .iconify-wrap）默认带着上传时烘焙的
   #color（缺省 #333333），不会随主题"菜单文字颜色"变化。这里强制其随菜单项文字色(currentColor)：
   - 只作用于侧边栏菜单区域，不影响页面里 SmartIcon 的其它用途
   - .iconify-wrap svg * { fill: currentColor !important } 已由 SmartIcon 全局样式保证，
     这里把 wrap 的 color 改为继承菜单项文字颜色即可让图标与文字同色
   - <img> 类非 SVG 图标不受影响（命中不到 svg/iconify-wrap），符合"非 SVG 不管"的要求 */
#__GLOBAL_SIDER_MENU__ .n-menu .iconify-wrap {
  color: inherit !important;
}

/* 20260902-选中文字/背景颜色强制生效：Naive 把选中态 --n-* 变量以内联样式写在 .n-menu 根上，
   这里用带守卫类的 !important 规则覆盖回显设置的选中色（important 优先于内联普通声明）。
   守卫类仅当对应颜色被显式设置时才挂在容器上，未设置时规则不生效，保持 Naive 默认选中样式。
   注意：侧边菜单可能以 inverted 模式渲染（深底浅字），此时实际生效的是带 -inverted 后缀的变量，
   因此普通与 inverted 两套变量都要一并覆盖，否则 inverted 模式下设置的选中色会被 Naive 默认值盖掉。 */
#__GLOBAL_SIDER_MENU__ .has-active-bg .n-menu {
  --n-item-color-active: var(--sider-menu-active-bg) !important;
  --n-item-color-active-hover: var(--sider-menu-active-bg) !important;
  --n-item-color-active-collapsed: var(--sider-menu-active-bg) !important;
  --n-item-color-active-inverted: var(--sider-menu-active-bg) !important;
  --n-item-color-active-hover-inverted: var(--sider-menu-active-bg) !important;
  --n-item-color-active-collapsed-inverted: var(--sider-menu-active-bg) !important;
  /* 悬停(未选中)背景也跟随选中背景色，保证划过菜单即可预览选中样式 */
  --n-item-color-hover: var(--sider-menu-active-bg) !important;
  --n-item-color-hover-inverted: var(--sider-menu-active-bg) !important;
}

#__GLOBAL_SIDER_MENU__ .has-active-text .n-menu {
  --n-item-text-color-active: var(--sider-menu-active-text) !important;
  --n-item-text-color-active-hover: var(--sider-menu-active-text) !important;
  --n-item-text-color-child-active: var(--sider-menu-active-text) !important;
  --n-item-text-color-child-active-hover: var(--sider-menu-active-text) !important;
  --n-item-text-color-active-inverted: var(--sider-menu-active-text) !important;
  --n-item-text-color-active-hover-inverted: var(--sider-menu-active-text) !important;
  --n-item-text-color-child-active-inverted: var(--sider-menu-active-text) !important;
  --n-item-text-color-child-active-hover-inverted: var(--sider-menu-active-text) !important;
  --n-item-icon-color-active: var(--sider-menu-active-text) !important;
  --n-item-icon-color-active-hover: var(--sider-menu-active-text) !important;
  --n-item-icon-color-child-active: var(--sider-menu-active-text) !important;
  --n-item-icon-color-child-active-hover: var(--sider-menu-active-text) !important;
  --n-item-icon-color-active-inverted: var(--sider-menu-active-text) !important;
  --n-item-icon-color-active-hover-inverted: var(--sider-menu-active-text) !important;
  --n-item-icon-color-child-active-inverted: var(--sider-menu-active-text) !important;
  --n-item-icon-color-child-active-hover-inverted: var(--sider-menu-active-text) !important;
  --n-arrow-color-active: var(--sider-menu-active-text) !important;
  --n-arrow-color-active-hover: var(--sider-menu-active-text) !important;
  --n-arrow-color-active-inverted: var(--sider-menu-active-text) !important;
  --n-arrow-color-active-hover-inverted: var(--sider-menu-active-text) !important;
  /* 悬停(未选中)文字/图标也跟随选中文字色 */
  --n-item-text-color-hover: var(--sider-menu-active-text) !important;
  --n-item-text-color-hover-inverted: var(--sider-menu-active-text) !important;
  --n-item-icon-color-hover: var(--sider-menu-active-text) !important;
  --n-item-icon-color-hover-inverted: var(--sider-menu-active-text) !important;
  --n-arrow-color-hover: var(--sider-menu-active-text) !important;
  --n-arrow-color-hover-inverted: var(--sider-menu-active-text) !important;
}
</style>
