import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useContext } from '@sa/hooks';
import type { RouteKey } from '@elegant-router/types';
import { useThemeStore } from '@/store/modules/theme';
import { getSelectedMenuKeyPathByKey } from '@/store/modules/route/shared';
import { useDefaultMenu } from '../composables/use-default-menu';
import type { DefaultMenuOption } from '../composables/use-default-menu';

export const [provideMixMenuContext, useMixMenuContext] = useContext('MixMenu', useMixMenu);

function useMixMenu() {
  const route = useRoute();
  const themeStore = useThemeStore();
  const { selectedKey } = useMenu();
  /**
   * 20261016-chenweihua：混合布局的一/二级切分、点击跳转全部改为基于「生效菜单树」。
   * 改造前这里读 routeStore.menus（权限路由派生），而 vertical 布局读默认菜单，
   * 于是主题面板一切换布局就换一套菜单。现在六种布局共用 useDefaultMenu 的同一份数据。
   */
  const { menuOptions, handleMenuSelect } = useDefaultMenu();

  const allMenus = computed<App.Global.Menu[]>(() => menuOptions.value);

  const firstLevelMenus = computed<App.Global.Menu[]>(() =>
    allMenus.value.map(menu => {
      const { children: _, ...rest } = menu;

      return rest;
    })
  );

  const activeFirstLevelMenuKey = ref('');

  function setActiveFirstLevelMenuKey(key: string) {
    activeFirstLevelMenuKey.value = key;
  }

  function getActiveFirstLevelMenuKey() {
    const currentKey = selectedKey.value;

    if (!currentKey) {
      return;
    }

    const firstLevelMenu = allMenus.value.find(menu => {
      if (menu.key === currentKey) {
        return true;
      }

      if (menu.children && menu.children.length > 0) {
        return findMenuByKey(menu.children, currentKey);
      }

      return false;
    });

    if (firstLevelMenu) {
      setActiveFirstLevelMenuKey(firstLevelMenu.key);
    } else {
      const [firstLevelRouteName] = currentKey.split('_');
      setActiveFirstLevelMenuKey(firstLevelRouteName);
    }
  }

  function findMenuByKey(menus: App.Global.Menu[], key: string): boolean {
    return menus.some(menu => {
      if (menu.key === key) {
        return true;
      }

      if (menu.children && menu.children.length > 0) {
        return findMenuByKey(menu.children, key);
      }

      return false;
    });
  }

  const isActiveFirstLevelMenuHasChildren = computed(() => {
    if (!activeFirstLevelMenuKey.value) {
      return false;
    }

    const findItem = allMenus.value.find(item => item.key === activeFirstLevelMenuKey.value);

    return Boolean(findItem?.children?.length);
  });

  function handleSelectFirstLevelMenu(key: RouteKey) {
    setActiveFirstLevelMenuKey(key);

    if (!isActiveFirstLevelMenuHasChildren.value) {
      // 统一点击分发：默认菜单项按后台「打开方式」跳转/新窗口，静态菜单仍按路由名导航
      handleMenuSelect(key);
    }
  }

  const secondLevelMenus = computed<App.Global.Menu[]>(
    () => allMenus.value.find(menu => menu.key === activeFirstLevelMenuKey.value)?.children || []
  );

  const activeSecondLevelMenuKey = ref('');

  function setActiveSecondLevelMenuKey(key: string) {
    activeSecondLevelMenuKey.value = key;
  }

  function getActiveSecondLevelMenuKey() {
    if (!selectedKey.value) {
      setActiveSecondLevelMenuKey('');
      return;
    }

    // 优先在生效菜单树上求 key 路径取第二级：默认菜单的 key 由后台配置（routeName/菜单ID），
    // 不满足下面 elegant-router 的 `a_b_c` 命名约定，只有 split 兜底才会命中静态路由菜单
    const [, secondLevelKey] = getSelectedMenuKeyPathByKey(selectedKey.value, allMenus.value);
    if (secondLevelKey) {
      setActiveSecondLevelMenuKey(secondLevelKey);
      return;
    }

    const keys = selectedKey.value.split('_');

    if (keys.length < 2) {
      setActiveSecondLevelMenuKey('');
      return;
    }

    const [firstLevelRouteName, level2SuffixName] = keys;

    const secondLevelRouteName = `${firstLevelRouteName}_${level2SuffixName}`;

    setActiveSecondLevelMenuKey(secondLevelRouteName);
  }

  const isActiveSecondLevelMenuHasChildren = computed(() => {
    if (!activeSecondLevelMenuKey.value) {
      return false;
    }

    const findItem = secondLevelMenus.value.find(item => item.key === activeSecondLevelMenuKey.value);

    return Boolean(findItem?.children?.length);
  });

  function handleSelectSecondLevelMenu(key: RouteKey) {
    setActiveSecondLevelMenuKey(key);

    if (!isActiveSecondLevelMenuHasChildren.value) {
      handleMenuSelect(key);
    }
  }

  const childLevelMenus = computed<App.Global.Menu[]>(
    () => secondLevelMenus.value.find(menu => menu.key === activeSecondLevelMenuKey.value)?.children || []
  );

  const hasChildLevelMenus = computed(() => childLevelMenus.value.length > 0);

  function getDeepestLevelMenuKey(): RouteKey | null {
    if (!secondLevelMenus.value.length || !themeStore.sider.autoSelectFirstMenu) {
      return null;
    }

    const secondLevelFirstMenu = secondLevelMenus.value[0];

    if (!secondLevelFirstMenu) {
      return null;
    }

    function findDeepest(menu: App.Global.Menu): RouteKey {
      if (!menu.children?.length) {
        return menu.routeKey;
      }

      return findDeepest(menu.children[0]);
    }

    return findDeepest(secondLevelFirstMenu);
  }

  function activeDeepestLevelMenuKey() {
    const deepestLevelMenuKey = getDeepestLevelMenuKey();
    if (!deepestLevelMenuKey) return;

    // select the deepest second level menu
    handleSelectSecondLevelMenu(deepestLevelMenuKey);
  }

  watch(
    () => route.name,
    () => {
      getActiveFirstLevelMenuKey();
      // if there are child level menus, get the active second level menu key
      if (hasChildLevelMenus.value) {
        getActiveSecondLevelMenuKey();
      }
    },
    { immediate: true }
  );

  return {
    firstLevelMenus,
    activeFirstLevelMenuKey,
    setActiveFirstLevelMenuKey,
    isActiveFirstLevelMenuHasChildren,
    handleSelectFirstLevelMenu,
    getActiveFirstLevelMenuKey,
    secondLevelMenus,
    activeSecondLevelMenuKey,
    setActiveSecondLevelMenuKey,
    isActiveSecondLevelMenuHasChildren,
    handleSelectSecondLevelMenu,
    getActiveSecondLevelMenuKey,
    childLevelMenus,
    hasChildLevelMenus,
    getDeepestLevelMenuKey,
    activeDeepestLevelMenuKey
  };
}

/**
 * 20261028-chenweihua：菜单路径归一化（用于和当前路由 path 比对）。
 * 后台菜单里可能存了带查询串/锚点的站内地址，统一只保留 path 部分；
 * 站外地址（http/https）不做匹配，避免和 SPA 路由误命中。
 */
function normalizeMenuRoutePath(path: string | undefined): string {
  if (!path) return '';
  const raw = path.trim().split(/[?#]/)[0];
  if (!raw.startsWith('/')) return '';
  return raw.length > 1 ? raw.replace(/\/+$/, '') : raw;
}

/**
 * 20261028-chenweihua：按当前路由在生效菜单树中反查真实的菜单 key。
 *
 * 背景：默认菜单的 key 规则是「route_name → 菜单主键 → 菜单名」（见 defaultMenu.ts）。
 * 后台只配了 href/urlCorresponding、没配 route_name 的菜单（例如默认菜单里的「工作台」，
 * 只配了 href=/wecom/workbench），key 会退化成雪花菜单 ID，与当前路由 name 永远不相等，
 * 侧栏因此没有选中态（点击菜单、切换标签页都一样）。
 *
 * 这里按「路由名 / 路由路径」两类线索反查 key，命中后 NMenu 的 value 才能对上：
 *   - 路由名：routeKey/key/routeName 任一等于当前 route.name 即命中（静态菜单走这一支）
 *   - 路由路径：菜单的 routePath 与当前 route.path 完全一致（默认菜单未配 route_name 时走这一支）
 * 子级优先遍历：父级路径通常是子级路径的前缀，先命中最深的菜单项，选中的才是真正打开的那个。
 *
 * @param menus 生效菜单树（默认菜单或权限路由菜单）
 * @param routeName 当前路由 name
 * @param routePath 归一化后的当前路由 path
 * @returns 命中的菜单 key；未命中返回 undefined
 */
function findMenuKeyByRoute(menus: DefaultMenuOption[], routeName: string, routePath: string): string | undefined {
  for (const menu of menus) {
    if (menu.children?.length) {
      const childKey = findMenuKeyByRoute(menu.children, routeName, routePath);
      if (childKey) return childKey;
    }

    const nameMatched =
      Boolean(routeName) && (menu.key === routeName || menu.routeKey === routeName || menu.routeName === routeName);
    if (nameMatched) return menu.key;

    if (routePath && normalizeMenuRoutePath(menu.routePath) === routePath) return menu.key;
  }

  return undefined;
}

export function useMenu() {
  const route = useRoute();
  const { menuOptions } = useDefaultMenu();

  /**
   * 当前选中菜单的 key。
   *
   * 20261028-chenweihua：选中项的语义是「当前标签页打开的是哪个菜单就高亮哪个」，
   * 而标签页与当前路由一一对应，因此统一由当前路由反查菜单 key。
   * 改造前直接返回 route.name，只在「菜单 key === 路由名」时才对得上，
   * 后台未配置 route_name 的菜单（key 是菜单主键）永远没有选中态。
   */
  const selectedKey = computed(() => {
    const { hideInMenu, activeMenu } = route.meta;
    const name = route.name as string;

    const routeName = (hideInMenu ? activeMenu : name) || name;

    // 详情页等隐藏路由通过 activeMenu 显式指定高亮菜单，保持原有语义，不做反查
    if (hideInMenu && activeMenu) {
      return routeName;
    }

    const matchedKey = findMenuKeyByRoute(menuOptions.value, name, normalizeMenuRoutePath(route.path));

    return matchedKey || routeName;
  });

  return {
    selectedKey
  };
}
