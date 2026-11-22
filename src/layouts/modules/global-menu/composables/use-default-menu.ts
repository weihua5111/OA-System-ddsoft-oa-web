/**
 * 默认菜单（菜单管理页配置）—— 六种布局共用的菜单数据源与点击分发
 *
 * 依赖：
 *   - service/api/system/menu-admin：默认菜单接口 +「菜单数据已变更」事件
 *   - views/_common/menu-admin/defaultMenu：MenuItem → 菜单树（AppMenuOption）转换
 *   - store/modules/route/shared：按 key 求菜单 key 路径（展开父级用）
 * 被依赖：
 *   - global-menu/context：混合布局按一/二/三级切分菜单
 *   - global-menu/modules/*.vue：六种布局的菜单渲染
 * 约束：
 *   - 状态是**模块级单例**：一次拉取服务所有布局，切换主题布局既不重新请求、也不换数据源。
 *     改造前只有 vertical 布局消费默认菜单，其余五种渲染 routeStore.menus（权限路由派生），
 *     于是「换个布局就换套菜单」。
 *   - 拉取失败**绝不**回退权限路由菜单：用另一套看起来同样合法的菜单掩盖故障，正是
 *     「左侧菜单偶尔是错的」的直接成因。失败时返回空树，由空状态 + 退避重试兜住。
 *   - 对外统一输出 App.Global.Menu 形状（补齐 routeKey/routePath），使 FirstLevelMenu、
 *     useMixMenu 的层级切分与静态菜单共用同一套消费代码。
 */
import { computed, effectScope, ref, watch } from 'vue';
import { type RouteLocationNormalized, useRouter } from 'vue-router';
import type { RouteKey, RoutePath } from '@elegant-router/types';
import { DEFAULT_MENU_CHANGED_EVENT, fetchGetDefaultMenu } from '@/service/api/system/menu-admin';
import type { MenuItem, MenuType } from '@/service/api/system/menu-admin';
import { useAuthStore } from '@/store/modules/auth';
import { useRouteStore } from '@/store/modules/route';
import { getSelectedMenuKeyPathByKey } from '@/store/modules/route/shared';
import { splitRedirectLocation, useRouterPush } from '@/hooks/common/router';
import { safeOpenUrl } from '@/utils/safeUrl';
import { type AppMenuOption, convertMenuNodesToTree, getNodeClickUrl } from '@/views/_common/menu-admin/defaultMenu';
import { checkRouteMenuVisitPopup, requestMenuVisitPopup, waitMenuVisitPopupClose } from './use-menu-visit-popup';
// 20261118-chenweihua：菜单访问控制门禁（密码 + 手机/用户/部门/角色准入），与访问弹框同一处点击入口
import { requireMenuAccess } from './use-menu-password-verify';

/** 默认菜单项：App.Global.Menu + 点击分发所需的后台节点 */
export type DefaultMenuOption = App.Global.Menu & {
  /** 后台配置的原始菜单节点；权限路由派生的静态菜单没有该字段 */
  _node?: MenuItem;
  /** 节点命中的 vue 路由名（若有），按 name 导航时使用 */
  routeName?: string;
};

// ============================================================================
// 形状适配：AppMenuOption（菜单管理数据）→ App.Global.Menu（布局可直接消费）
// ============================================================================

/**
 * routeKey 用菜单 key 填充：动态菜单的 key 优先取 routeName（见 convertMenuNodesToTree），
 * 与 FirstLevelMenu「按 routeKey 回传选中项」、useMixMenu「按 key 切分层级」的用法天然一致；
 * 纯外链节点没有 routeName，key 退化为菜单 ID，此时点击链仍按 _node 的 URL 打开，不受影响。
 */
// 20261122-chenweihua：导出供 use-app-launcher 复用——类型级「所选菜单」拉回的目标菜单树
// 也要转成同一形状（补齐 routeKey/routePath），点击分发才能与默认菜单走完全相同的链路
export function toGlobalMenus(options: AppMenuOption[]): DefaultMenuOption[] {
  return options.map(option => ({
    key: option.key,
    label: option.label,
    i18nKey: null,
    routeKey: option.key as RouteKey,
    routePath: (option.routePath ?? '') as RoutePath,
    // convertMenuNodesToTree 产出的图标是 h(...) / SvgIconVNode 的渲染函数，返回值即 VNode
    icon: option.icon as DefaultMenuOption['icon'],
    children: option.children ? toGlobalMenus(option.children) : undefined,
    _node: option._node,
    routeName: option.routeName
  }));
}

// ============================================================================
// 模块级单例状态：所有布局共享同一份默认菜单
// ============================================================================

const dynamicMenus = ref<AppMenuOption[]>([]);
/**
 * 20261117-chenweihua：默认菜单类型（含类型级「更多设置」配置：more/pushType/moreCss/iconLocal/pointUrl/宽高）。
 * 原先 fetchGetDefaultMenu 返回的 menuType 被丢弃，这里存下来透出给 use-app-launcher 解析顶栏应用按钮。
 */
const defaultMenuType = ref<MenuType | null>(null);
/** 默认菜单的 App.Global.Menu 视图：转换只做一次，六种布局复用同一棵树 */
const defaultMenuTree = computed<DefaultMenuOption[]>(() => toGlobalMenus(dynamicMenus.value));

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
/** 待触发的重试定时器（新一轮加载进入、登出、页面卸载都要清掉，避免定时器泄漏与重复请求） */
let retryTimer: ReturnType<typeof setTimeout> | null = null;

/** ensureStarted 时缓存：store 必须在组件 setup 内取，不能放模块顶层（那时 Pinia 尚未安装） */
let authStore: ReturnType<typeof useAuthStore> | null = null;
/** 单例启动标记：首次 useDefaultMenu() 时拉取 + 注册全局监听 */
let started = false;

/** 撤掉待触发的自动重试 */
function cancelRetry() {
  if (retryTimer !== null) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
}

/**
 * 加载菜单管理配置的默认菜单。
 *
 * @param isRetry 由自动退避定时器调用时为 true：沿用本轮已消耗的重试次数；
 *                外部触发（首拉、登录态翻转、菜单变更事件、手动重试）是全新的一轮，计数重新起算。
 */
async function loadDefaultMenuFromAdmin(isRetry = false) {
  // 先撤掉待触发的重试：本次请求已覆盖它，不能再重复打后端
  cancelRetry();
  // 退避用尽后（retryAttempt=3）若收到菜单变更事件就不再自动重试，因此每轮外部加载都要归零计数
  if (!isRetry) retryAttempt = 0;

  // 未登录时不请求，避免触发后端鉴权失败弹窗
  if (!authStore?.isLogin) {
    loaded.value = true;
    return;
  }
  loading.value = true;
  try {
    const result = await fetchGetDefaultMenu();
    // 只有真正拿到结果才清除失败标记：若在发起时就清除，重试期间会短暂变成
    // 「无失败标记 + 无数据」，菜单随即回退成权限路由菜单，错菜单反而在每次重试时闪一下
    loadError.value = false;
    retryAttempt = 0;
    if (!result) {
      // 后端明确答复「未配置默认菜单类型」（配置态、非故障）：交由空状态/静态兜底逻辑处理
      dynamicMenus.value = [];
      defaultMenuType.value = null;
    } else {
      // 转换：MenuItem 树 -> AppMenuOption 树
      const nodes = (result.menuNodes || []) as MenuItem[];
      dynamicMenus.value = convertMenuNodesToTree(nodes);
      // 20261117-chenweihua：同步保存菜单类型，供顶栏应用按钮读取类型级配置
      defaultMenuType.value = result.menuType ?? null;
    }
  } catch (error) {
    console.error('[useDefaultMenu] load default menu failed', error);
    // 失败时**不清空**已有菜单：后台重拉失败继续展示上一份正确的默认菜单，
    // 只有本来就没有数据时才走空状态（见 isShowEmptyState 的 dynamicMenus 判据）
    // 会话被 401 确认失效时不报「加载失败」—— isLogin 翻转会被 ensureStarted 里的 watch 捕获，
    // 重新登录后自动再拉
    if (authStore?.isLogin) {
      loadError.value = true;
      if (retryAttempt < LOAD_RETRY_DELAYS.length) {
        const delay = LOAD_RETRY_DELAYS[retryAttempt];
        retryAttempt += 1;
        retryTimer = setTimeout(() => loadDefaultMenuFromAdmin(true), delay);
      } else {
        // 自动退避用尽：vertical 布局有空状态 + 重试按钮，其余五种布局只会被动显示空菜单，
        // 因此这里统一提示一次（本轮内 retryAttempt 已用尽，不会重复弹）
        window.$message?.error?.('默认菜单加载失败，请重试或刷新页面');
      }
    }
  } finally {
    loading.value = false;
    loaded.value = true;
  }
}

/** 登出：丢弃上一个账号的默认菜单，避免重新登录后短暂渲染陈旧数据（单例状态跨组件存活） */
function resetMenuState() {
  cancelRetry();
  retryAttempt = 0;
  dynamicMenus.value = [];
  defaultMenuType.value = null;
  loadError.value = false;
  loaded.value = false;
}

// ============================================================================
// 站内直达的访问弹框判定
// ============================================================================

/** 待判定的导航路径：首屏（刷新/直接输地址）会在菜单拉回之前就完成导航，先记下、菜单到位再判 */
let pendingRoutePopupPath: string | null = null;
/** afterEach 只注册一次（useDefaultMenu 被六种布局反复调用） */
let routePopupRegistered = false;
/** 注册后是否已经收到过导航：用于判断首屏导航是不是发生在本钩子注册之前 */
let routePopupNavigationSeen = false;

/**
 * 20261116-chenweihua：菜单加载完成后再补做首屏判定。
 *
 * 刷新页面时 afterEach 早于默认菜单返回，那时拿不到任何节点配置；
 * 直接丢弃会让「刷新页面」这一最常见的直达方式永远不弹。
 */
function flushRoutePopupCheck() {
  if (!pendingRoutePopupPath || !loaded.value) return;
  const targetPath = pendingRoutePopupPath;
  pendingRoutePopupPath = null;
  checkRouteMenuVisitPopup(dynamicMenus.value, targetPath).catch(error => {
    // 弹框判定失败不影响页面本身；保留日志便于定位接口/网络问题
    console.warn('[menu-popup] 站内访问弹框判定失败', error);
  });
}

/** 注册站内导航的弹框判定：点击菜单的 SPA 跳转与直接输地址/刷新都经过 afterEach */
function registerRoutePopupCheck(router: ReturnType<typeof useRouter>) {
  if (routePopupRegistered) return;
  routePopupRegistered = true;
  router.afterEach((to: RouteLocationNormalized) => {
    routePopupNavigationSeen = true;
    pendingRoutePopupPath = to.path;
    flushRoutePopupCheck();
  });

  // 注册时机可能晚于首屏导航（App 挂载发生在首次导航进行中/之后），此时 afterEach 拿不到这一次访问。
  // 等首屏导航落定后补记当前路由，保证「刷新 / 直接输地址」这一访问也会被判定。
  router.isReady().then(() => {
    if (routePopupNavigationSeen) return;
    const currentPath = router.currentRoute.value.path;
    if (!currentPath) return;
    pendingRoutePopupPath = currentPath;
    flushRoutePopupCheck();
  });
}

/**
 * 访问弹框的站内直达判定引导：在 App.vue 启动时调用一次（模块内幂等）。
 *
 * 20261117-修复「菜单已勾选访问弹框，访问菜单地址却不弹」：
 * afterEach 原先只在 useDefaultMenu 里注册，而 useDefaultMenu 仅由完整框架的 GlobalMenu 调用；
 * BaseLayout 的全屏分支（首屏直连、刷新、独立访问页 meta.standalone、_full=1 新窗口）不渲染
 * GlobalMenu，这些访问方式根本没有注册判定钩子，弹框判定一次都不会发起。
 * 改为应用启动即注册后，六种布局与全屏页面共用同一条判定链。
 */
export function ensureMenuPopupCheck(router: ReturnType<typeof useRouter>) {
  registerRoutePopupCheck(router);
  // 等首次导航（含鉴权守卫）完成后再拉菜单：App 挂载早于首屏守卫结束，
  // 此时 token 可能尚未校验，直接请求会白白打出一条 401。
  router.isReady().then(() => ensureStarted());
}

/** 首次调用时启动：拉取 + 注册全局监听（菜单变更事件、登录态翻转） */
function ensureStarted() {
  if (started) return;
  started = true;

  const store = useAuthStore();
  authStore = store;

  // effectScope(true)：脱离调用组件的生命周期。默认菜单是全局单例数据，若把 watch 挂在某个
  // 布局组件的 effect scope 上，切换布局（该组件卸载）就会停掉 watch，导致重新登录后不再刷新菜单。
  const scope = effectScope(true);
  scope.run(() => {
    watch(
      () => store.isLogin,
      (val, prev) => {
        if (val === prev) return;
        if (val) {
          loadDefaultMenuFromAdmin();
        } else {
          resetMenuState();
        }
      }
    );
    // 菜单到位后补判首屏导航（刷新/直接输地址时 afterEach 早于菜单返回）
    watch([loaded, dynamicMenus], () => flushRoutePopupCheck());
  });

  // 20260817-实时同步：菜单增删改成功后（见 invalidateDefaultMenuCache 派发的事件）立即重新拉取，
  // 使后台数据变更在同一会话内即时反映到菜单，无需刷新页面。
  // 必须包一层：直接把 loadDefaultMenuFromAdmin 当监听器会把 Event 对象传进 isRetry，
  // 被当成「重试轮次」从而不重置计数。
  window.addEventListener(DEFAULT_MENU_CHANGED_EVENT, () => loadDefaultMenuFromAdmin());

  loadDefaultMenuFromAdmin();
}

// ============================================================================
// 打开方式解析（后台菜单节点 → 新窗口 / 弹框 / 面板 / 通知 / 当前窗口）
// ============================================================================

/**
 * 根据 openWay（新版）/ urlOpen + openMode（兼容旧版）决定打开方式。
 *
 * 优先级：openWay（新字段，addChild.vue 下拉的 7 个取值）> urlOpen > openMode
 *
 * openWay 选项（统一入口，addChild.vue【打开方式】下拉配置）：
 *   'self'=当前窗口、'newPage'=新浏览器窗口、'tab'=tab标签页、
 *   'modalWindow'=弹框、'panel'=面板、'container'=容器、'popupBox'=弹窗通知
 *   （panel/container/popupBox 当前版本无应用内实现，统一按文档以新窗口兜底）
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
      case 'container':
        // 20261101-面板/容器：当前版本无应用内实现，按文档「以新窗口兜底」统一走 panel 分支
        // （原 container 映射成 self 会整页 SPA 导航，与"容器"的定义不符）
        return 'panel';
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
      // 20261101-旧版 5 = 容器（nodeTable 的标签写作"新窗口"），与 container 保持一致
      return 'panel';
    case 'tab':
      // 20261101-旧版可能把 openWay='tab' 同步写成 urlOpen='tab'（见 addChild.vue 的
      // openWayToLegacyUrlOpen）。原实现落到 default → newtab，会把 tab 打开成新浏览器窗口。
      return 'tab';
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
 *
 * @param node 菜单节点（读取 openWay / 弹窗尺寸）
 * @param urlOverride 调用方已解析好的目标地址（如"仅配置了路由名"时反查出的路径）。
 *                    不传时回退取节点的 href/url。
 */
function openByBehavior(node: MenuItem, urlOverride?: string): boolean {
  const url = urlOverride || getNodeClickUrl(node);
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
      // 暂不支持的面板/通知方式，退化成新窗口，避免点击无响应；
      // 站内路径同样补 _full=1，保证新窗口里只显示业务内容
      safeOpenUrl(buildNewWindowUrl(url), '_blank');
      return true;
    case 'self':
    default:
      safeOpenUrl(url, '_self');
      return true;
  }
}

/**
 * 把任意地址归一化成"站内路径"；不是本站地址时返回 undefined。
 *
 * 20261101-新增，原因：后台菜单地址常被配成同源绝对地址（`http://localhost:9527/wecom/workbench`），
 * 旧实现一律当外链处理 → 既无法进应用内标签栏（tab 失效），也加不上 `_full=1`（新窗口仍带框架）。
 *
 * 返回值为 `路径?查询#hash`（不含 origin），便于直接交给 vue-router；
 * 外链、`mailto:`/`tel:` 等非 http(s) 协议一律返回 undefined，由调用方按外链打开。
 */
function toSitePath(url: string): string | undefined {
  const text = String(url ?? '').trim();
  // `#`（纯锚点）与空串不是可导航的站内路径：否则会被拆成 path='/' 而误跳到首页
  if (!text || text.startsWith('#')) return undefined;

  // 绝对地址（含 `//host/path` 这种协议相对地址）：只有与当前站点同源才算站内
  if (/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(text)) {
    try {
      const parsed = new URL(text, window.location.href);
      if (parsed.origin !== window.location.origin) return undefined;
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
      return undefined;
    }
  }

  // 其它带协议的串（mailto:/tel:/javascript: …）不属于站内路径
  if (/^[a-z][a-z0-9+.-]*:/i.test(text)) return undefined;

  return text.startsWith('/') ? text : `/${text}`;
}

/**
 * 新浏览器窗口打开时的 URL 加工：站内地址附加 _full=1 全屏标记。
 * BaseLayout 检测到 _full=1 时隐藏系统布局（任意路由通用），保证新窗口只显示业务内容；
 * BlankLayout 路由本身全屏，附加该参数无副作用。真外链原样返回。
 */
function buildNewWindowUrl(url: string): string {
  // 20261101-同源绝对地址先转成站内路径，否则下面的外链分支会让 _full=1 永远加不上
  const sitePath = toSitePath(url);
  if (!sitePath) return url;

  const { path, query, hash } = splitRedirectLocation(sitePath);
  const search = new URLSearchParams({ ...query, _full: '1' }).toString();
  return `${window.location.origin}${path}${search ? `?${search}` : ''}${hash ?? ''}`;
}

// ============================================================================
// 对外：菜单数据 + 统一点击分发 + 展开路径
// ============================================================================

export function useDefaultMenu() {
  ensureStarted();

  const router = useRouter();
  // 20261116-chenweihua：站内导航（点击菜单的 SPA 跳转、刷新、直接输地址）统一在 afterEach 判定弹框，
  // 与 handleMenuSelect 里的非 SPA 分支互补，避免同一次访问被判两次而多记一次次数
  registerRoutePopupCheck(router);
  const routeStore = useRouteStore();
  const { routerPushByKey } = useRouterPush();

  /**
   * 独立访问页（meta.standalone）的双模式导航：这些路由同时支持"带框架"与"全屏"两种展示。
   * - 从菜单点击（当前窗口 / tab标签页）：附加 _nav=1 → BaseLayout 完整框架 + 多页签标签栏
   * - 新浏览器窗口打开 / 直接在浏览器输入 URL / 页内跳转：无 _nav → 全屏只显示业务内容
   *
   * 20261112-chenweihua：判据从「手工名单 constants/dual-mode-routes.ts」改成「直读路由 meta.standalone」：
   * ① 新页面只需在路由 meta 上写 `standalone: true`，菜单【tab标签页】立即生效 —— 不可能再出现
   *    「忘了去名单登记，于是打开方式设了没反应」（/svc/basic 与改造前的 /wecom/chat 就踩在这上面）；
   * ② 动态段路由（/wecom/hall/:id 这类）自动被覆盖：router.resolve 出来的就是最终匹配到的那条记录，
   *    不再需要按路径精确匹配（旧实现里"菜单配的完整路径匹配不到名单、只能靠 name 兜"的情况从此消失）；
   * ③ 名单文件随之删除，路由声明成为唯一事实来源。
   */
  function withMenuNavFlag(pathOrUrl: string) {
    // 先拆分内嵌查询串：vue-router 的对象位置只回填 path 字段，
    // path 里内嵌的 `?search` 会被静默丢弃（见 hooks/common/router.ts 的 splitRedirectLocation 说明）。
    // 新增参数用展开合并（对象字面量的键不受 no-underscore-dangle / dot-notation 约束）。
    const { path, query, hash } = splitRedirectLocation(pathOrUrl);
    // resolve 未注册的路径会命中 not-found（meta 里没有 standalone），因此无需额外判空
    const standalone = path ? router.resolve(path).meta.standalone === true : false;
    return { path, query: standalone ? { ...query, _nav: '1' } : query, hash };
  }

  /**
   * 按路由名反查站点路径（不含查询串）；名字不存在或路径含动态段时返回 undefined。
   *
   * 20261101-新增：菜单节点可能只配置了"页面"（route_name），没配 href/路径。
   * 此时「新浏览器窗口/弹框/面板/通知」拿不到任何地址，旧实现会退化成 SPA 导航（打开方式形同失效）。
   */
  function getRoutePathByRouteName(name: string): string | undefined {
    // router 在本仓的类型解析里退化成 any（vue-router 命名空间当类型用会报 TS2709），
    // 回调参数必须显式标注，否则 noImplicitAny 会新增一条 TS7006。
    const record = router.getRoutes().find((item: { name?: string }) => item.name === name);
    if (!record) return undefined;
    // 动态段（:id / :pageId 等）无法凭空补参数，返回 undefined 交由其它兜底
    if (record.path.includes(':')) return undefined;
    return record.path;
  }

  /**
   * 路径是否命中已注册的 vue 路由。
   * 落到 not-found 视为未命中，避免把不存在的前端路径渲染成 404 页（这类路径应按整页跳转处理）。
   */
  function isRegisteredRoute(pathOrUrl: string): boolean {
    const { path } = splitRedirectLocation(pathOrUrl);
    if (!path) return false;
    try {
      const resolved = router.resolve(path);
      return resolved.matched.length > 0 && resolved.name !== 'not-found';
    } catch {
      return false;
    }
  }

  /**
   * 按路由名做 SPA 导航（合并路由 meta.query），并对双模式路由补 `_nav=1`。
   *
   * 20261101-这就是「同一个【tab标签页】选项，有些菜单生效、有些不生效」的根因修复：
   * 旧实现按路由名导航时只调 routerPushByKeyWithMetaQuery，**不带 _nav=1**。
   * 菜单若只配置了"页面"（无 href/路径），且目标是双模式路由（工作台/门户/服务大厅等），
   * BaseLayout 会把它判成"独立访问页"→ 整页全屏，顶部多页签标签栏整块不渲染；
   * 同一份配置里配了 href 的菜单走 withMenuNavFlag（补 _nav=1）→ 正常出现在标签栏。
   *
   * @returns 是否已发起导航（false 表示路由名不可用，调用方继续走路径兜底）
   */
  function pushMenuRouteByName(name: string): boolean {
    if (!name || !router.hasRoute(name as RouteKey)) return false;

    // 路由自带的固定查询参数（meta.query）：历史上按 name 跳转都会带上，这里保持一致
    const query: Record<string, string> = {};
    // 同一次遍历顺带取 standalone，避免为了判独立访问页再查一遍路由表
    const record = router.getRoutes().find((item: { name?: string }) => item.name === name);
    record?.meta?.query?.forEach((item: { key: string; value: string }) => {
      query[item.key] = item.value;
    });

    // 独立访问页（meta.standalone）补 _nav=1，展开合并（避免 `_` 开头键触发 lint 规则）；
    // 20261112-chenweihua：判据与 withMenuNavFlag 统一为读 meta，不再查手工名单
    const targetQuery = record?.meta?.standalone === true ? { ...query, _nav: '1' } : query;

    try {
      routerPushByKey(name as RouteKey, Object.keys(targetQuery).length ? { query: targetQuery } : undefined).catch(
        () => undefined
      );
      return true;
    } catch {
      // 动态路由缺参数等定位异常：交给路径兜底，避免点击无响应
      return false;
    }
  }

  /**
   * 「tab标签页 / 当前窗口」的 SPA 导航，返回是否已发起导航。
   *
   * 顺序：
   *   1. 路由名（唯一能稳定进顶部多页签标签栏的入口，双模式路由会自动补 _nav=1）；
   *   2. 站内路径：只有命中已注册的 vue 路由才走 SPA，否则返回 false 交给整页兜底
   *      （避免把不存在的前端路径渲染成 404 页）。含同源绝对地址——不转成路径就会被当外链整页跳转；
   *   3. 兜底：菜单 key 恰好是路由名（convertMenuNodesToTree 的 key 优先取 routeName）。
   *
   * @param clickSitePath 后台配置地址归一化后的站内路径（外链为 undefined）
   */
  function navigateSpa(option: DefaultMenuOption | undefined, menuKey: string, clickSitePath?: string): boolean {
    if (option?.routeName && pushMenuRouteByName(option.routeName)) return true;

    const candidates = [clickSitePath, option?.routePath];
    const spaPath = candidates.find(candidate => Boolean(candidate) && isRegisteredRoute(candidate as string));
    if (spaPath) {
      router.push(withMenuNavFlag(spaPath)).catch(() => undefined);
      return true;
    }

    return pushMenuRouteByName(menuKey);
  }

  /**
   * 六种布局唯一的数据源。
   *
   * 三态：有默认菜单 → 默认菜单；拉取失败 → 空数组（交由空状态提示重试，不用权限路由菜单掩盖故障）；
   *       其余（确实未配置默认菜单 / 尚未加载完）→ 回退权限路由菜单，避免首屏空白。
   * 图标已由 convertMenuNodesToTree 按 node.icon 渲染，未配置图标的不显示图标（不占位）。
   */
  const menuOptions = computed<DefaultMenuOption[]>(() => {
    if (defaultMenuTree.value.length > 0) return defaultMenuTree.value;
    if (loadError.value) return [];
    return routeStore.menus;
  });

  /** 按 key 在生效菜单树中取项（自定义菜单列只回传 key，点击时需要项上的 routeName/routePath/_node） */
  function findMenuByKey(key: string): DefaultMenuOption | undefined {
    if (!key) return undefined;
    const search = (menus: DefaultMenuOption[]): DefaultMenuOption | undefined => {
      for (const menu of menus) {
        if (menu.key === key) return menu;
        if (menu.children?.length) {
          const found = search(menu.children);
          if (found) return found;
        }
      }
      return undefined;
    };
    return search(menuOptions.value);
  }

  /**
   * 整页跳转前的弹框处理。
   *
   * 当前窗口整页跳转会销毁本页，弹框来不及被看到，因此命中弹框时要等用户关闭再跳；
   * 未开启/判定不弹时立即返回，不拖慢正常访问。
   */
  async function waitPopupClosedBeforeNavigate(node: MenuItem) {
    if (await requestMenuVisitPopup(node)) {
      await waitMenuVisitPopupClose();
    }
  }

  /**
   * 统一的菜单点击入口（六种布局共用）。
   *
   * 【核心策略】默认行为 = SPA 内路由导航，不刷新浏览器
   * - 静态（权限路由派生）菜单：没有后台节点，按路由名跳转，与各布局改造前行为完全一致
   * - 默认菜单：只有明确配置"新窗口打开"时才 window.open，其余走 router.push
   *
   * 【打开方式】一律走 resolveOpenBehavior：openWay（新字段，addChild.vue【打开方式】下拉）优先，
   * 为空时降级读旧版 urlOpen/openMode，因此侧栏/横向/混合各布局遵循同一份配置。
   */
  async function handleMenuSelect(key: string | number, item?: unknown) {
    // naive-ui 的 NMenu `@update:value` 契约是 (key: string | number, item: MenuOption)：
    // MenuOption 上没有本模块的自定义字段（_node/routeName/routePath），强类型签名会让
    // 六种布局的模板绑定全部报 TS2322，因此这里按 naive-ui 的签名放宽，内部再收窄回 DefaultMenuOption。
    const menuKey = String(key);
    const passed = item as DefaultMenuOption | undefined;
    // NMenu 不一定把自定义字段（_node/routeName）回传，缺失时按 key 在生效菜单树里回查补齐；
    // FirstLevelMenu 这类自定义菜单列只回传 key，同样走回查。
    const option = passed?._node ? passed : (findMenuByKey(menuKey) ?? passed);
    const node = option?._node;

    // 【静态菜单（权限路由派生）】没有后台节点，key 即路由名：
    // 同样走 pushMenuRouteByName，双模式路由才会补 _nav=1（否则顶部标签栏不出现）
    if (!node) {
      pushMenuRouteByName(menuKey);
      return;
    }

    const behavior = resolveOpenBehavior(node);

    // 后台配置的可点击地址（href/url 优先，其次 urlCorresponding 的站内路径或外链）
    const clickUrl = getNodeClickUrl(node);
    /** 同源绝对地址归一化后的站内路径；外链为 undefined */
    const clickSitePath = clickUrl ? toSitePath(clickUrl) : undefined;
    /**
     * 本次点击的目标地址（新窗口/弹框/面板/通知 与整页兜底统一用它）：
     *   1. 后台配置的 href/url/urlCorresponding；
     *   2. 节点对应的站内路径（urlCorresponding 以 / 开头 > node.path > node.href）；
     *   3. 由路由名反查出的路径 —— 菜单只配了"页面"、没配 URL 时唯一可用的地址。
     */
    const targetUrl =
      clickUrl || option?.routePath || (option?.routeName ? getRoutePathByRouteName(option.routeName) : undefined);
    /**
     * 目标地址归一后的站内路径（外链为 undefined）。
     * 20261117-访问弹框：站内地址不论用哪种方式打开，都由目标页面自己判定弹框
     * （App 启动即注册判定，地址栏、刷新、_nav/_full/自定义参数一律只看 path），
     * 打开方不再重复请求，否则同一次访问会弹两次；外链页面承载不了本系统弹框，才由打开方兜底。
     */
    const targetSitePath = targetUrl ? toSitePath(targetUrl) : undefined;

    // 【访问控制】配置了 verifyType 的菜单先过门禁（密码 / 手机 / 用户 / 部门 / 角色）再决定打开方式。
    // 未配置验证时 requireMenuAccess 直接返回 true（不 await 任何请求），
    // 因此下方 window.open 仍处于用户手势的同步链里，不会被当成弹窗拦截；
    // 真需要验证的菜单天然是交互式操作，校验通过再打开属预期行为。
    if (!(await requireMenuAccess(node))) {
      return;
    }

    // 【新浏览器窗口】window.open 新窗口；站内地址补 _full=1，新窗口内一律只显示业务内容
    if (behavior === 'newtab') {
      if (targetUrl) {
        safeOpenUrl(buildNewWindowUrl(targetUrl), '_blank');
        // 20261116-chenweihua：先打开再判定。window.open 放在 await 之后会丢失用户手势，
        // 被浏览器当弹窗拦截；本页不会因新窗口而销毁，判定结果回来后再展示弹框即可。
        // 20261117：站内地址由新窗口自行判定（下方 targetSitePath 注释），这里只给外链兜底
        if (!targetSitePath) requestMenuVisitPopup(node);
        return;
      }
    }

    // 【弹框/面板/通知】交给 openByBehavior 统一分发；必须终止，否则会再触发一次 SPA 导航（弹窗之外还跳页）
    if (behavior === 'popup' || behavior === 'panel' || behavior === 'notify') {
      if (targetUrl) {
        openByBehavior(node, targetUrl);
        // 同上：openByBehavior 内部也是 window.open，必须保持在用户手势的同步链里
        if (!targetSitePath) requestMenuVisitPopup(node);
        return;
      }
    }

    // 【tab标签页 / 当前窗口】SPA 内路由导航，不刷新浏览器。
    // 说明：导航成功后框架自动在顶部多页签标签栏（div）新增标签页，
    //      因此"tab标签页"与"当前窗口"共用同一条 SPA 导航链，tab 一定在标签栏中打开；
    //      独立访问页（路由 meta.standalone，如 /wecom/workbench、/service-hall）从菜单访问时
    //      自动带 _nav=1 → 完整框架 + 多页签标签栏；其余路由按各自布局正常显示。
    // 20261116-chenweihua：该分支的访问弹框由路由 afterEach 判定（与直达共用同一入口），此处不再请求
    if (navigateSpa(option, menuKey, clickSitePath)) return;

    // 【整页兜底】没有可导航的前端路由：self/tab 当前窗口整页打开
    // （tab 指向外部链接或非 SPA 页面时无法进应用内标签栏，按文档退化为当前窗口）
    if (targetUrl) {
      if (behavior === 'self' || behavior === 'tab') {
        // 20261116-chenweihua：整页跳转会销毁本页，必须等用户关闭弹框后再跳，否则弹框来不及被看到。
        // 20261117：站内地址不再在本页拦截 —— 目标页重新加载后会自己判定（支持任意查询参数），
        // 在这之前弹一次会让同一次访问弹两遍；外链才需要本页弹完再跳。
        if (!targetSitePath) await waitPopupClosedBeforeNavigate(node);
        safeOpenUrl(targetUrl.startsWith('/') ? window.location.origin + targetUrl : targetUrl, '_self');
        return;
      }
      if (!targetSitePath) await requestMenuVisitPopup(node);
      openByBehavior(node, targetUrl);
      return;
    }

    // 【兜底提示】无可用路由也无外部链接
    window.$message?.warning?.('该菜单暂无对应页面');
  }

  /**
   * 选中菜单的 key 路径（用于展开父级菜单）。
   * 在生效菜单树上求解：动态菜单的 key 不一定是 vue 路由名，不能用 routeStore 的静态菜单树。
   */
  function getSelectedMenuKeyPath(selectedKey: string) {
    return getSelectedMenuKeyPathByKey(selectedKey, menuOptions.value);
  }

  // 加载失败 / 完全空数据时是否走空状态视图（依据用户选择：失败提示）
  // 20260724-修复：即使动态菜单为空，也先用 routeStore.menus 兜底；只有两者都为空时才显示空状态。
  // 20261015-chenweihua：加上 dynamicMenus 判据 —— 拉取失败但手上还有上一份正确的默认菜单时，
  // 宁可继续展示旧菜单（配合后台退避重试自动刷新），也不让空状态遮挡可用菜单。
  const isShowEmptyState = computed(
    () => loaded.value && !loading.value && loadError.value && dynamicMenus.value.length === 0
  );
  const isShowZeroDataState = computed(
    () => loaded.value && !loading.value && !loadError.value && menuOptions.value.length === 0
  );

  /**
   * 是否显示加载中遮罩。
   *
   * 20261015-chenweihua：旧条件是无条件 `loading`，导致每一次后台退避重试都把已渲染的侧栏整块
   * 换成 spinner（闪一下）。收紧为「没有更值得展示的内容时才遮罩」：
   * - 首轮加载（loaded=false）：此时菜单只能是权限路由菜单的兜底，遮罩比错菜单更诚实；
   * - 已加载过但手上确实没数据（menuOptions 为空）：用遮罩代替一片空白。
   * 反之，只要还有上一份可用的默认菜单，重试期间就让它继续可见。
   */
  const loadingMaskVisible = computed(() => loading.value && (!loaded.value || menuOptions.value.length === 0));

  /** 手动重试入口（自动退避用尽后的兜底）：走非重试轮次，计数在 loadDefaultMenuFromAdmin 内归零 */
  function retryLoadDefaultMenu() {
    loadDefaultMenuFromAdmin();
  }

  return {
    menuOptions,
    // 20261117-chenweihua：透出默认菜单类型（类型级应用按钮配置来源）
    defaultMenuType,
    loadError,
    loadingMaskVisible,
    isShowEmptyState,
    isShowZeroDataState,
    retryLoadDefaultMenu,
    handleMenuSelect,
    getSelectedMenuKeyPath,
    findMenuByKey
  };
}
