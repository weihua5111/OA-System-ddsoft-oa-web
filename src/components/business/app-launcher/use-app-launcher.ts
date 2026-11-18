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
import { computed } from 'vue';
import type { MenuItem, MenuType } from '@/service/api/system/menu-admin';
import { type DefaultMenuOption, useDefaultMenu } from '@/layouts/modules/global-menu/composables/use-default-menu';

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

/** 类型级配置（sys_menu_type.more='1'）→ 运行时配置 */
function buildTypeConfig(mt: MenuType, menuOptions: DefaultMenuOption[]): AppLauncherConfig {
  const type = typeFromPush(mt.pushType);
  // 合成根菜单项：type=menu 时网格内容即整套默认菜单树（点击分发仍走各节点自身配置）
  const root: DefaultMenuOption = {
    key: 'app-launcher-type-root',
    label: String(mt.name ?? '应用'),
    i18nKey: null,
    routeKey: 'app-launcher-type-root' as DefaultMenuOption['routeKey'],
    routePath: '' as DefaultMenuOption['routePath'],
    children: menuOptions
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
