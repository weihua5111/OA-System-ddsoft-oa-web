<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { RouteLocationRaw } from 'vue-router';
import { NButton, NEmpty, NSpin } from 'naive-ui';
import { SimpleScrollbar } from '@sa/materials';
import { GLOBAL_SIDER_MENU_ID } from '@/constants/app';
import { isDualModePath } from '@/constants/dual-mode-routes';
import { DEFAULT_MENU_CHANGED_EVENT, fetchGetDefaultMenu } from '@/service/api/system/menu-admin';
import type { MenuItem } from '@/service/api/system/menu-admin';
import { useAppStore } from '@/store/modules/app';
import { useThemeStore } from '@/store/modules/theme';
import { useRouteStore } from '@/store/modules/route';
import { useAuthStore } from '@/store/modules/auth';
import { useTabStore } from '@/store/modules/tab';
import { useRouterPush } from '@/hooks/common/router';
import { safeOpenUrl } from '@/utils/safeUrl';
import {
  type AppMenuOption,
  convertMenuNodesToTree,
  findOptionByKey,
  getNodeClickUrl,
  isInternalMenuNode
} from '@/views/_common/menu-admin/defaultMenu';
import { useMenu } from '../context';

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

// 20260903-陈伟华-通用菜单设置（文字色 / 选中色 / 高度 / 字号 / 图标大小 / 背景）
// 统一由 #__GLOBAL_SIDER_MENU__ 容器下发（见 global-sider 与 global.css 的同名段落），
// 本组件只负责渲染菜单本身，不再各自挂变量与守卫类，避免不同布局之间出现漏挂。

const expandedKeys = ref<string[]>([]);

// ============================================================================
// 动态菜单加载（替代默认路由菜单）：拉取菜单管理页的“默认菜单类型 + 节点列表”
// ============================================================================
const dynamicMenus = ref<AppMenuOption[]>([]);
const loading = ref(false);
const loaded = ref(false);
const loadError = ref(false);

/**
 * 拉取失败后的自动退避重试间隔（毫秒）。
 *
 * 20261015-chenweihua：默认菜单拉取失败绝大多数是**瞬时**故障 —— 冷启动令牌换发「暂时不可用」
 * 导致的 401、后端正在重启、网络抖动、请求超时。旧实现失败后一次都不再尝试，侧栏就此在整个页面
 * 会话里停在错误菜单上，只有整页刷新才恢复（即用户反馈的「概率不高但偶尔会有」）。加了退避重试后，
 * 后端一恢复侧栏就自动回到默认菜单；重试用尽仍失败才落到「加载失败 + 手动重试」的空状态。
 */
const LOAD_RETRY_DELAYS = [1000, 3000, 8000];
/** 已消耗的自动重试次数（拉取成功后归零） */
let retryAttempt = 0;
/** 待触发的重试定时器（组件卸载、新一轮加载进入时都要清掉，避免定时器泄漏与重复请求） */
let retryTimer: ReturnType<typeof setTimeout> | null = null;

/** 加载菜单管理配置的默认菜单 */
async function loadDefaultMenuFromAdmin() {
  // 先撤掉待触发的重试：本次请求（首拉 / 事件重拉 / 手动重试）已覆盖它，不能再重复打后端
  if (retryTimer !== null) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }

  // 未登录时不请求，避免触发后端鉴权失败弹窗
  if (!authStore.isLogin) {
    loaded.value = true;
    return;
  }
  loading.value = true;
  try {
    const result = await fetchGetDefaultMenu();
    // 只有真正拿到结果才清除失败标记：若在发起时就清除，重试期间会短暂变成
    // 「无失败标记 + 无数据」，menuOptions 随即回退成权限路由菜单，错菜单反而在每次重试时闪一下
    loadError.value = false;
    retryAttempt = 0;
    if (!result) {
      // 后端明确答复「未配置默认菜单类型」（配置态、非故障）：交由下方空状态/回退逻辑处理
      dynamicMenus.value = [];
    } else {
      // 转换：MenuItem 树 -> AppMenuOption 树
      const nodes = (result.menuNodes || []) as MenuItem[];
      dynamicMenus.value = convertMenuNodesToTree(nodes);
    }
  } catch (error) {
    console.error('[VerticalMenu] load default menu failed', error);
    // 失败时**不清空**已有菜单：后台重拉失败继续展示上一份正确的默认菜单，
    // 只有本来就没有数据时才走空状态（见 isShowEmptyState 的 dynamicMenus 判据）
    // 会话被 401 确认失效时不报「加载失败」—— isLogin 翻转会被下面的 watch 捕获，重新登录后自动再拉
    if (authStore.isLogin) {
      loadError.value = true;
      if (retryAttempt < LOAD_RETRY_DELAYS.length) {
        retryTimer = setTimeout(() => {
          loadDefaultMenuFromAdmin();
        }, LOAD_RETRY_DELAYS[retryAttempt]);
        retryAttempt += 1;
      }
    }
  } finally {
    loading.value = false;
    loaded.value = true;
  }
}

/** 手动重试入口（自动退避用尽后的兜底）：重置计数再拉一次 */
function retryLoadDefaultMenu() {
  retryAttempt = 0;
  loadDefaultMenuFromAdmin();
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
  // 撤掉未触发的自动重试：否则定时器会在组件销毁后继续持有本组件的响应式引用并再打一次后端
  if (retryTimer !== null) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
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
 *
 * 20261015-chenweihua：这条回退正是「左侧菜单偶尔是错的」 symptom 的直接成因 ——
 * 默认菜单**拉取失败**时 dynamicMenus 为空，静默换成权限路由菜单，用户看到的是另一个看起来同样
 * 合法的菜单，既不知道出了错、也无法自行恢复（旧实现连重试都没有）。现在把「失败」单独判定：
 * 失败时返回空数组，交由空状态视图给出「加载失败 + 重试」，绝不用另一套菜单掩盖故障。
 */
const menuOptions = computed(() => {
  if (dynamicMenus.value.length > 0) {
    return dynamicMenus.value;
  }
  // 拉取失败：不回退权限路由菜单（掩盖故障 = 本次症状）
  if (loadError.value) return [];
  // 动态菜单未就绪/确实为空时回退到静态菜单（来自路由权限）。返回 App.Global.MenuOption 以兼容 NMenu。
  return routeStore.menus as unknown as AppMenuOption[];
});

// 加载失败 / 完全空数据时是否走空状态视图（依据用户选择：失败提示）
// 20260724-修复：即使动态菜单为空，也先用 routeStore.menus 兜底；只有 routeStore.menus 也为空时才显示空状态。
// 20261015-chenweihua：加上 dynamicMenus 判据 —— 拉取失败但手上还有上一份正确的默认菜单时，
// 宁可继续展示旧菜单（配合后台退避重试自动刷新），也不让空状态遮挡可用菜单。
const isShowEmptyState = computed(
  () => loaded.value && !loading.value && loadError.value && dynamicMenus.value.length === 0
);
const isShowZeroDataState = computed(
  () =>
    loaded.value &&
    !loading.value &&
    !loadError.value &&
    dynamicMenus.value.length === 0 &&
    routeStore.menus.length === 0
);

/**
 * 是否显示加载中遮罩。
 *
 * 20261015-chenweihua：旧条件是无条件 `loading`，导致每一次后台退避重试都把已渲染的侧栏整块
 * 换成 spinner（闪一下）。收紧为「没有更值得展示的内容时才遮罩」：
 * - 首轮加载（loaded=false）：此时 menuOptions 只能是权限路由菜单的兜底，遮罩比错菜单更诚实；
 * - 已加载过但手上确实没数据（menuOptions 为空）：用遮罩代替一片空白。
 * 反之，只要还有上一份可用的默认菜单，重试期间就让它继续可见。
 */
const loadingMaskVisible = computed(() => loading.value && (!loaded.value || menuOptions.value.length === 0));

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
      case 'self':
        return 'self';
      case 'newPage':
        return 'newtab';
      case 'tab':
        return 'tab'; // app 内 SPA 标签页，由 tabStore 路由导航
      case 'modalWindow':
        return 'popup';
      case 'panel':
        return 'panel';
      case 'container':
        return 'self';
      case 'popupBox':
        return 'notify';
      default:
        return 'self';
    }
  }

  // 降级读 urlOpen（兼容旧版，openWay 为空时再读）：同样兼容 snake_case
  const raw = String(node?.urlOpen ?? node?.url_open ?? node?.openMode ?? '').trim();
  if (!raw) return 'self';
  switch (raw) {
    case '1':
      return 'self';
    case '2':
    case 'modalWindow':
      return 'popup';
    case '3':
    case 'newPage':
      return 'newtab';
    case '4':
      return 'panel';
    case '5':
      return 'self';
    case 'popupBox':
      return 'notify';
    default:
      return 'newtab';
  }
}

/** 通用弹窗尺寸解析 */
function resolvePopupSize(node: MenuItem): { width: number; height: number } {
  const width = Number(node?.popUpWidth) || Number(node?.windowWidth) || 960;
  const height = Number(node?.popUpHeight) || Number(node?.windowHeight) || 640;
  return { width, height };
}

/**
 * 打开 URL，按打开方式分发。返回是否处理成功（true 表示已处理）。
 *
 * 菜单地址由后台配置，一律走 safeOpenUrl 做协议白名单，
 * 否则配一条 `javascript:` 就能让点击者执行任意脚本。
 */
function openByBehavior(node: MenuItem): boolean {
  const url = getNodeClickUrl(node);
  if (!url) return false;
  const behavior = resolveOpenBehavior(node);
  switch (behavior) {
    case 'tab':
      // 应用内标签页仅在 SPA 路由导航时生效（handleMenuSelect 已处理）；
      // 此处为外部链接兜底场景：外部链接无法进应用内标签栏，退化当前窗口整页打开
      safeOpenUrl(url, '_self');
      return true;
    case 'newtab':
      // 新浏览器窗口：站内路径附加 _full=1 隐藏系统布局（与 handleMenuSelect 一致）
      safeOpenUrl(buildNewWindowUrl(url), '_blank');
      return true;
    case 'popup': {
      const { width, height } = resolvePopupSize(node);
      const left = Math.max(0, Math.round((window.screen.width - width) / 2));
      const top = Math.max(0, Math.round((window.screen.height - height) / 2));
      safeOpenUrl(
        url,
        'popup',
        `width=${width},height=${height},left=${left},top=${top},toolbar=no,menubar=no,scrollbars=yes,location=no,status=no`
      );
      return true;
    }
    case 'panel':
    case 'notify':
      // 暂不支持的面板/通知方式，退化成新窗口，避免点击无响应
      safeOpenUrl(url, '_blank');
      return true;
    case 'self':
    default:
      safeOpenUrl(url, '_self');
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
  return `${window.location.origin + path}?${params.toString()}`;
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
  const internalPath =
    item?.routePath ||
    (node?.urlCorresponding && String(node.urlCorresponding).trim().startsWith('/')
      ? String(node.urlCorresponding).trim()
      : undefined);

  // 【新窗口/弹框/面板/通知】直接打开对应 URL（内部路径或外部链接皆可）
  if (behavior === 'newtab') {
    const url = clickUrl || internalPath;
    if (url) {
      // 新浏览器窗口：站内路径统一附加 _full=1，BaseLayout 据此隐藏系统布局只显示业务内容；
      // 双模式路由（工作台等）不带 _nav，新窗口内同样全屏。
      safeOpenUrl(buildNewWindowUrl(url), '_blank');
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
        safeOpenUrl(url.startsWith('/') ? window.location.origin + url : url, '_self');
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
  expandedKeys.value =
    dynamicMenus.value.length > 0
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
    <div class="relative h-full">
      <!-- 加载中遮罩：仅在「没有更值得展示的内容」时出现（见 loadingMaskVisible） -->
      <div v-if="loadingMaskVisible" class="vertical-menu-loading">
        <NSpin size="small" />
      </div>

      <!-- 用户要求：加载失败时显示空状态；默认菜单不存在也显示空状态而非回退 -->
      <div v-else-if="isShowEmptyState || isShowZeroDataState" class="vertical-menu-empty">
        <NEmpty
          size="small"
          :description="
            loadError ? '默认菜单加载失败' : routeStore.menus.length > 0 ? '正在加载动态菜单...' : '暂未配置默认菜单'
          "
        />
        <!-- 自动退避重试用尽后的手动兜底入口 -->
        <NButton v-if="loadError" size="tiny" class="vertical-menu-retry" @click="retryLoadDefaultMenu">重试</NButton>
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
/* === 动态菜单加载 / 空状态样式 === */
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

/* 空状态纵向排布：说明文案 + 「重试」按钮（20261015-chenweihua） */
#__GLOBAL_SIDER_MENU__ .vertical-menu-empty {
  flex-direction: column;
  gap: 8px;
}

/* 容器为不遮挡菜单交互设了 pointer-events: none，按钮必须单独重新开启命中，否则点不动 */
#__GLOBAL_SIDER_MENU__ .vertical-menu-retry {
  pointer-events: auto;
}

/* 20260903-陈伟华-通用菜单设置的样式覆盖已统一收敛到
   src/styles/css/global.css 的"系统菜单通用设置统一下发"段落（选择器覆盖六种布局），
   此处只保留本组件自有的加载态 / 空状态样式，避免同名规则分散在多处难以维护。 */
</style>
