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
import { useRouter } from 'vue-router';
import type { RouteKey, RoutePath } from '@elegant-router/types';
import { isDualModePath } from '@/constants/dual-mode-routes';
import { DEFAULT_MENU_CHANGED_EVENT, fetchGetDefaultMenu } from '@/service/api/system/menu-admin';
import type { MenuItem } from '@/service/api/system/menu-admin';
import { useAuthStore } from '@/store/modules/auth';
import { useRouteStore } from '@/store/modules/route';
import { getSelectedMenuKeyPathByKey } from '@/store/modules/route/shared';
import { useRouterPush } from '@/hooks/common/router';
import { safeOpenUrl } from '@/utils/safeUrl';
import { type AppMenuOption, convertMenuNodesToTree, getNodeClickUrl } from '@/views/_common/menu-admin/defaultMenu';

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
function toGlobalMenus(options: AppMenuOption[]): DefaultMenuOption[] {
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
    } else {
      // 转换：MenuItem 树 -> AppMenuOption 树
      const nodes = (result.menuNodes || []) as MenuItem[];
      dynamicMenus.value = convertMenuNodesToTree(nodes);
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
  loadError.value = false;
  loaded.value = false;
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
 * 双模式路由（20260816-通用化）：这些路由同时支持"带框架"与"全屏"两种展示。
 * - 从菜单点击（当前窗口 / tab标签页）：路由附加 _nav=1 → BaseLayout 完整框架 + 多页签标签栏
 * - 新浏览器窗口打开 / 直接在浏览器输入 URL：无 _nav → BaseLayout 全屏只显示业务内容
 * 名单统一维护在 src/constants/dual-mode-routes.ts（新增页面只需在该文件追加一条记录）。
 */
function withMenuNavFlag(path: string) {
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

// ============================================================================
// 对外：菜单数据 + 统一点击分发 + 展开路径
// ============================================================================

export function useDefaultMenu() {
  ensureStarted();

  const router = useRouter();
  const routeStore = useRouteStore();
  const { routerPushByKeyWithMetaQuery } = useRouterPush();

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
   * 统一的菜单点击入口（六种布局共用）。
   *
   * 【核心策略】默认行为 = SPA 内路由导航，不刷新浏览器
   * - 静态（权限路由派生）菜单：没有后台节点，按路由名跳转，与各布局改造前行为完全一致
   * - 默认菜单：只有明确配置"新窗口打开"时才 window.open，其余走 router.push
   *
   * 【打开方式】一律走 resolveOpenBehavior：openWay（新字段，addChild.vue【打开方式】下拉）优先，
   * 为空时降级读旧版 urlOpen/openMode，因此侧栏/横向/混合各布局遵循同一份配置。
   */
  function handleMenuSelect(key: string | number, item?: unknown) {
    // naive-ui 的 NMenu `@update:value` 契约是 (key: string | number, item: MenuOption)：
    // MenuOption 上没有本模块的自定义字段（_node/routeName/routePath），强类型签名会让
    // 六种布局的模板绑定全部报 TS2322，因此这里按 naive-ui 的签名放宽，内部再收窄回 DefaultMenuOption。
    const menuKey = String(key);
    const passed = item as DefaultMenuOption | undefined;
    // NMenu 不一定把自定义字段（_node/routeName）回传，缺失时按 key 在生效菜单树里回查补齐；
    // FirstLevelMenu 这类自定义菜单列只回传 key，同样走回查。
    const option = passed?._node ? passed : (findMenuByKey(menuKey) ?? passed);
    const node = option?._node;

    if (!node) {
      routerPushByKeyWithMetaQuery(menuKey as RouteKey);
      return;
    }

    const behavior = resolveOpenBehavior(node);

    // 解析可跳转的地址：优先 href/url，其次内部路由路径（vue 路由）
    const clickUrl = getNodeClickUrl(node);
    const internalPath =
      option?.routePath ||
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
        // 弹框/面板/通知已在此处理，必须终止：继续往下会再触发一次 SPA 导航（新窗口/弹框之外还跳页）
        openByBehavior(node);
        return;
      }
    }

    // 【tab / self 当前窗口】SPA 内路由导航，不刷新浏览器。
    // 说明：BaseLayout 路由导航时框架会自动在顶部多页签标签栏（div）中添加标签页，
    //      因此"tab标签页"与"当前窗口"共用同一条 SPA 导航链，tab 一定在标签栏中打开；
    //      双模式路由（/wecom/workbench、/service-hall 等，见 DUAL_MODE_NAV_PATHS）从菜单访问时
    //      自动带 _nav=1 标记 → 完整框架 + 多页签标签栏；其余路由按各自布局正常显示。
    if (option?.routeName && router.hasRoute(option.routeName)) {
      // 1. 优先使用路由名（带 meta.query）
      routerPushByKeyWithMetaQuery(option.routeName as RouteKey);
      return;
    }
    if (option?.routePath) {
      // 2. 使用内部路由路径（工作台等"双模式"路由从菜单访问时带 _nav 标记，直接输入URL才全屏）
      const raw = option.routePath.startsWith('/') ? option.routePath : `/${option.routePath}`;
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
    if (menuKey && router.hasRoute(menuKey as RouteKey)) {
      routerPushByKeyWithMetaQuery(menuKey as RouteKey);
      return;
    }

    // 【外部链接 / 整页兜底】如果所有内部路由都找不到，按打开方式分发；
    // self=当前窗口整页跳转、tab=外部链接无法进应用内标签栏退化当前窗口、其他走 openByBehavior。
    const url = getNodeClickUrl(node) || internalPath;
    if (url) {
      // 当前窗口整页跳转（无对应 vue 路由的站内路径也按当前窗口打开）
      if (behavior === 'self' || behavior === 'tab') {
        safeOpenUrl(url.startsWith('/') ? window.location.origin + url : url, '_self');
        return;
      }
      openByBehavior(node);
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
