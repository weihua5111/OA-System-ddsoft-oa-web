/**
 * 20261117-chenweihua：顶栏应用按钮（九点图标）配置解析
 *
 * 20261118-chenweihua：触发开关统一用既有的「更多设置=是」(more='1')，不再另设「应用」选项——
 * 后台字段和旧版表单都按 是/否 存，另起一个值会导致配了「是」也出不来按钮、折叠按钮也不让位。
 *
 * 两级配置来源（节点级优先于类型级）：
 * 1. 类型级（主入口）：/menu-admin/home 编辑菜单弹框（addStair.vue）「更多设置=是」，
 *    字段存 sys_menu_type：more='1'、pushType(2菜单/1URL/0剩余)、moreCss(样式1-6)、
 *    iconLocal(0左/1右)、pointUrl、windowWidth/windowHeight，
 *    经 useDefaultMenu 的 defaultMenuType 透出（/fe/sys/menu/type/default）。
 * 2. 节点级（覆盖）：菜单节点（addChild.vue）「更多设置=是」，字段存 sys_menu_extend.ext_data
 *    （pushType/moreCss/appPos + pointUrl/windowWidth/windowHeight）。
 *    一套默认菜单只允许一个应用节点，按菜单顺序取第一个命中的节点。
 *
 * 数据源复用 useDefaultMenu 的生效菜单树：已含可见性级联过滤（隐藏节点不生效），
 * 点击分发复用 handleMenuSelect（打开方式/访问弹框等全部遵循菜单自身配置）。
 */
/* eslint-disable no-underscore-dangle -- _node 是默认菜单树携带后台节点的既有约定（见 use-default-menu），非本次新引入命名 */
import { computed, effectScope, ref, watch } from 'vue';
import type { Ref } from 'vue';
import { type MenuItem, type MenuType, fetchGetMenuByMenuType } from '@/service/api/system/menu-admin';
import { convertMenuNodesToTree } from '@/views/_common/menu-admin/defaultMenu';
import {
  type DefaultMenuOption,
  toGlobalMenus,
  useDefaultMenu
} from '@/layouts/modules/global-menu/composables/use-default-menu';

/** 应用按钮运行时配置 */
export interface AppLauncherConfig {
  /** 配置了 more=1 的后台菜单节点（仅节点级配置有；类型级配置没有对应节点） */
  node?: MenuItem;
  /** 生效菜单树中的菜单项（带 key/children，供点击分发与网格渲染） */
  option: DefaultMenuOption;
  /** 弹框内容类型：menu=子菜单应用网格；url=iframe 加载指定URL；rest=剩余菜单（占位未实现） */
  type: 'menu' | 'url' | 'rest';
  /** 应用网格样式 1-6（对应UI参考图） */
  style: string;
  /** 按钮位置：left=现折叠按钮位置；right=用户头像右边 */
  pos: 'left' | 'right';
  /** type=url 时的 iframe 地址（复用「指定URL」pointUrl 字段） */
  url: string;
  /** type=url 时的 iframe 宽高（复用「弹窗尺寸」，未配置时 960x640） */
  width: number;
  height: number;
}

/** 推送类型 → 弹框内容类型：'1'指定URL / '0'剩余菜单（占位未实现）/ 其余按菜单（'2'，默认） */
function typeFromPush(pushType: unknown): AppLauncherConfig['type'] {
  const value = String(pushType ?? '');
  if (value === '1') return 'url';
  if (value === '0') return 'rest';
  return 'menu';
}

/** 按菜单顺序深度优先取第一个 more=1（更多设置=是）的节点（节点级覆盖配置） */
function findAppOption(list: DefaultMenuOption[]): DefaultMenuOption | undefined {
  for (const item of list) {
    if (String(item._node?.more ?? '') === '1') return item;
    if (item.children?.length) {
      const found = findAppOption(item.children);
      if (found) return found;
    }
  }
  return undefined;
}

/** 节点级配置 → 运行时配置（类型/样式/位置带默认值兜底：历史数据可能只写了 more=1 没写子字段） */
function buildNodeConfig(option: DefaultMenuOption, node: MenuItem): AppLauncherConfig {
  return {
    node,
    option,
    type: typeFromPush(node.pushType),
    style: String(node.moreCss || '1'),
    pos: node.appPos === 'right' ? 'right' : 'left',
    url: String(node.pointUrl ?? '').trim(),
    width: Number(node.windowWidth) || 960,
    height: Number(node.windowHeight) || 640
  };
}

// ============================================================================
// 20261122-chenweihua：类型级「所选菜单」的目标菜单树
// 表单「更多设置=是 + 类型=菜单」时 pointUrl 存的是所选菜单的类型ID（addStair.vue 下拉 value），
// 弹框网格内容应为该菜单的菜单树（与 div 菜单页一致），而不是恒用整套默认菜单树。
// ============================================================================

/** 目标菜单树；null=未配置所选菜单/尚未拉回/拉取失败（此时回落整套默认菜单树，保持旧行为） */
const pushedMenus = ref<DefaultMenuOption[] | null>(null);
/** 当前 pushedMenus 对应的推送目标ID，兼作请求竞态守卫（配置再次变更时丢弃过期响应） */
let pushedId = '';
/** 应用按钮左右各一个实例，watch 只注册一次；脱离组件生命周期（同 use-default-menu 的单例约定） */
let pushWatchStarted = false;

/** 监听类型级配置里的「所选菜单」，变化时拉取对应菜单类型的菜单树 */
function ensurePushWatch(defaultMenuType: Ref<MenuType | null>) {
  if (pushWatchStarted) return;
  pushWatchStarted = true;
  const scope = effectScope(true);
  scope.run(() => {
    watch(
      () => {
        const mt = defaultMenuType.value;
        // 仅「更多设置=是 + 类型=菜单」需要目标菜单树，其余形态返回空串（回落默认菜单树）
        if (!mt || String(mt.more ?? '') !== '1' || typeFromPush(mt.pushType) !== 'menu') return '';
        const id = String(mt.pointUrl ?? '').trim();
        // 所选菜单就是默认菜单自身：直接复用已拉好的菜单树，不发重复请求
        return id === String(mt.idStr ?? mt.id ?? '') ? '' : id;
      },
      id => {
        if (id === pushedId) return;
        pushedId = id;
        pushedMenus.value = null;
        if (!id) return;
        // 与默认菜单加载同一接口同一口径（见 fetchGetDefaultMenu）：
        // menuList 为平铺节点，convertMenuNodesToTree 负责构树 + 隐藏节点级联过滤
        fetchGetMenuByMenuType(id)
          .then(res => {
            // 请求期间配置又变了：丢弃过期结果，以最新一次为准
            if (pushedId !== id) return;
            // 业务失败保持 null：回落整套默认菜单树，按钮仍可用
            if (res.error) return;
            pushedMenus.value = toGlobalMenus(convertMenuNodesToTree(res.data?.menuList ?? []));
          })
          .catch(() => {
            // 传输层失败同样保持 null 回落，不打断顶栏渲染
          });
      },
      { immediate: true }
    );
  });
}

/** 类型级配置（sys_menu_type.more='1'）→ 运行时配置 */
function buildTypeConfig(mt: MenuType, menuOptions: DefaultMenuOption[]): AppLauncherConfig {
  const type = typeFromPush(mt.pushType);
  // 20261122-chenweihua：type=menu 且配置了「所选菜单」时网格内容=该菜单的菜单树；
  // 未配置/尚未拉回/拉取失败回落整套默认菜单树。此前恒用默认菜单树、无视 pointUrl，
  // 导致改绑「所选菜单」后 div 菜单页变了而按钮弹框不变。
  const children = type === 'menu' && pushedMenus.value ? pushedMenus.value : menuOptions;
  // 合成根菜单项（点击分发仍走各节点自身配置）
  const root: DefaultMenuOption = {
    key: 'app-launcher-type-root',
    label: String(mt.name ?? '应用'),
    i18nKey: null,
    routeKey: 'app-launcher-type-root' as DefaultMenuOption['routeKey'],
    routePath: '' as DefaultMenuOption['routePath'],
    children
  };
  return {
    option: root,
    type,
    style: String(mt.moreCss || '1'),
    // iconLocal：'0'左侧（现折叠按钮位置）/ '1'右侧（用户头像右边）
    pos: mt.iconLocal === '1' ? 'right' : 'left',
    url: String(mt.pointUrl ?? '').trim(),
    width: Number(mt.windowWidth) || 960,
    height: Number(mt.windowHeight) || 640
  };
}

export function useAppLauncher() {
  const { menuOptions, defaultMenuType, handleMenuSelect } = useDefaultMenu();
  // 20261122-chenweihua：按类型级「所选菜单」加载目标菜单树（模块级单例，左右两实例共享一份）
  ensurePushWatch(defaultMenuType);

  /** 未配置任何应用（节点级/类型级都没有）返回 null，顶栏保持原折叠按钮 */
  const appConfig = computed<AppLauncherConfig | null>(() => {
    // 节点级覆盖优先
    const option = findAppOption(menuOptions.value);
    const node = option?._node;
    if (option && node) return buildNodeConfig(option, node);

    // 类型级：菜单类型「更多设置=是」
    const mt = defaultMenuType.value;
    if (!mt || String(mt.more ?? '') !== '1') return null;
    return buildTypeConfig(mt, menuOptions.value);
  });

  return { appConfig, handleMenuSelect };
}
