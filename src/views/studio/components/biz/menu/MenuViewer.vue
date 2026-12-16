<!--
  20261009-chenweihua
  MenuViewer — 菜单组件（TopMenu / LeftMenu 双形态，对齐 design 版）
  1. 绑定 menuId 时从后端 /fe/sys/menu/getMenuByMenuType 加载多级菜单树（带竞态防护）
  2. 未绑定 menuId 时回退使用静态 items，保证原有用法不回退
  3. 渲染层完整消费配置面板全量字段（对齐 design/editor 菜单配置）：
     - 布局：mode/layout -> left | top
     - Logo：showLogo/logoUrl/logoText(||menuName)/logoTextColor/logoTextSize/logoWidth/logoHeight
     - 全局样式：defaultBackground/defaultTextStyle/selectedBackground/selectedTextStyle/selectedIndicatorColor/menuItemHeight
     - 分级样式：level1Style(一级)/level2Style(二级/下拉)，mode=default 时回落全局
     - 左侧收起态：leftMenuConfig.defaultState === 'collapsed' 时一级仅图标 + hover 悬浮子菜单
     - 顶部：menuAlign 对齐、leftMenuConfig.showApp/appUrl/windowSize/appIconColor + Teleport 应用弹窗
  4. 用户信息区沿用 LayoutNavUser（与布局容器共享，保持原样不擅动）
  5. 本地搜索实时过滤菜单项
-->
<script setup lang="ts">
/**
 * 20261009-chenweihua
 * MenuViewer — 菜单组件双形态
 * 数据源优先级：config.menuId（后端树） > config.items（静态）
 * 渲染对齐 design 版 LeftMenu.vue / TopMenu.vue，分级样式全部生效
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { request } from '@/service/request';
import { safeOpenUrl } from '@/utils/safeUrl';
import { useGuard } from '../../../composables/biz/useFetchGuard';
import { type StudioMenuNode, buildMenuTree, extractMenuList, iconTypeOf } from '../../../utils/biz/menuTree';
import LayoutNavUser from '../layoutContainer/LayoutNavUser.vue';
import type {
  MenuBackgroundStyleConfig,
  MenuConfig,
  MenuItem,
  MenuLevelStyleConfig,
  MenuTextStyleConfig
} from '../../../types/business';
import { DEFAULT_MENU_CONFIG } from '../../../types/business';

interface Props {
  config: MenuConfig;
  width?: number;
  height?: number;
}

const props = withDefaults(defineProps<Props>(), {
  width: 200,
  height: 400
});

/* 布局与开关 */
/** 兼容旧数据 layout 字段与新版 mode 字段 */
const mode = computed<'left' | 'top'>(() =>
  props.config.mode === 'top' || props.config.layout === 'top' ? 'top' : 'left'
);
const showAvatar = computed(() => props.config.showAvatar === true);
const showSearch = computed(() => props.config.showSearch === true);
const showLogo = computed(() => props.config.showLogo === true);
const isCollapsed = computed(() => props.config.leftMenuConfig?.defaultState === 'collapsed');

/* 菜单数据 */
const menuTree = ref<StudioMenuNode[]>([]);
const keyword = ref('');
const loading = ref(false);
const guard = useGuard();

/* 选中/展开状态 */
const activeMenuId = ref('');
const activeSubMenuId = ref('');
const expandedMenus = ref<string[]>([]);

const isMenuExpanded = (menuId: string) => expandedMenus.value.includes(menuId);

/** 静态 items → 统一节点结构（不修改原对象，直接映射） */
function itemsToNodes(items?: MenuItem[]): StudioMenuNode[] {
  return (items || []).map(item => {
    const node: StudioMenuNode = {
      id: String(item.id),
      name: item.name ?? '',
      icon: item.icon || '',
      url: item.url || ''
    };
    if (item.children?.length) node.children = itemsToNodes(item.children);
    return node;
  });
}

/** 初始化默认选中：展开第一个一级菜单，选中第一个一级 + 第一个子级（对齐旧版 initDefaultSelection） */
function initSelection(tree: StudioMenuNode[]) {
  if (!tree.length) {
    activeMenuId.value = '';
    activeSubMenuId.value = '';
    expandedMenus.value = [];
    return;
  }
  const first = tree[0];
  activeMenuId.value = first.id;
  expandedMenus.value = first.children?.length ? [first.id] : [];
  activeSubMenuId.value = first.children?.[0]?.id || '';
}

async function loadMenu() {
  const menuId = (props.config.menuId || '').trim();
  if (!menuId) {
    menuTree.value = itemsToNodes(props.config.items);
    initSelection(menuTree.value);
    loading.value = false;
    return;
  }

  loading.value = true;
  try {
    const [res, ok] = await guard.run(
      async signal =>
        request<{ menuList?: unknown[] }>({
          // 20261216-chenweihua：旧路径 /menu/getMenuByMenuType 后端已下线（全仓库仅此处与布局容器在用），
          // 统一切到菜单管理页 / 角色授权 / MenuSelectorModal 同源的 /fe/sys/menu/getMenuByMenuType。
          url: '/fe/sys/menu/getMenuByMenuType',
          method: 'get',
          // 20261216-chenweihua：isShow=1 对齐两个已验证的同源调用方
          // （defaultMenu.ts 侧栏取数、MenuSelectorModal 菜单选择器）——该接口用它过滤停用菜单，
          // 缺省时后端可能返回空列表。语义无损：buildMenuTree 本就剔除 isShow 为假的节点。
          params: { type: menuId, isShow: 1 },
          signal
        }) as unknown as { data?: unknown; error?: unknown }
    );
    // ok=false：本次请求已被更晚的一次取代，结果交给那一次写，这里不覆盖，避免闪烁
    if (!ok) return;
    // 20261216-chenweihua：createFlatRequest 对 HTTP 层失败（401/404/5xx/超时）不抛异常，
    // 只返回 { data: null, error }；原先直接把整个 res 丢给 extractMenuList，
    // 失败与「该菜单套确实没有节点」被合并成同一个空树，画布静默空白且无任何线索。
    // 失败时必须清空上一个菜单残留的树，否则看起来像「换了菜单没生效」。
    if (res?.error || res?.data === null || res?.data === undefined) {
      console.warn('[MenuViewer] 菜单节点加载失败:', res?.error);
      menuTree.value = [];
      initSelection([]);
      return;
    }
    const tree = buildMenuTree(extractMenuList(res.data));
    if (tree.length === 0) {
      // 请求成功但建树为空：多半是该菜单套在后台没配节点，或 menuId 不是 idStr 口径。
      // 留一条线索，避免画布只剩空白无从判断。
      console.warn('[MenuViewer] 菜单套无可用节点, menuId =', menuId, res.data);
    }
    menuTree.value = tree;
    initSelection(tree);
  } catch (err) {
    // 业务码失败（HTTP 200、code 非成功）由 guard.run 抛出，这里同样清空残留
    console.warn('[MenuViewer] 菜单节点加载异常:', err);
    menuTree.value = [];
    initSelection([]);
  } finally {
    loading.value = false;
  }
}

/* 折叠态悬浮面板 */
const showPanel = ref(false);
const hoveredMenu = ref<StudioMenuNode | null>(null);
const hoveredMenuTop = ref(0);

const hoverPanelStyle = computed(() => {
  const bgStyle = buildBackgroundStyle(props.config.defaultBackground, undefined);
  return `top: ${hoveredMenuTop.value}px; ${bgStyle}`;
});

/* 样式计算（对齐旧版 LeftMenu/TopMenu） */
/**
 * 构建背景样式字符串（公共纯函数，消除多处重复）。
 * 支持 hidden / solid / gradient 三种模式，空配置时返回空字符串（继承父级）。
 */
function buildBackgroundStyle(
  bg: MenuBackgroundStyleConfig | undefined,
  fallback: MenuBackgroundStyleConfig | undefined
): string {
  if (!bg) return '';
  if (bg.mode === 'hidden') return 'background: transparent;';
  const effective = bg.mode === 'default' ? fallback : bg;
  if (!effective || effective.mode === 'hidden') return 'background: transparent;';
  if (effective.type === 'gradient') {
    const gradientDir: Record<string, string> = {
      leftToRight: 'to right',
      rightToLeft: 'to left',
      topToBottom: 'to bottom'
    };
    const dir = gradientDir[effective.gradientDirection ?? ''] ?? 'to top';
    return `background: linear-gradient(${dir}, ${effective.gradientStart || DEFAULT_MENU_CONFIG.defaultBackground.color}, ${effective.gradientEnd || DEFAULT_MENU_CONFIG.defaultBackground.color});`;
  }
  return `background: ${effective.color || DEFAULT_MENU_CONFIG.defaultBackground.color};`;
}

/** 容器背景：默认背景配置（hidden->透明 / gradient->渐变 / solid->颜色） */
const menuContainerStyle = computed(() => {
  return buildBackgroundStyle(props.config.defaultBackground, undefined);
});

/** Logo 图片尺寸 */
const logoImgStyle = computed(() => {
  const width = props.config.logoWidth || DEFAULT_MENU_CONFIG.logoWidth;
  const height = props.config.logoHeight || DEFAULT_MENU_CONFIG.logoHeight;
  return `width: ${width}px; height: ${height}px;`;
});

/** Logo 占位符尺寸 */
const logoPlaceholderStyle = computed(() => {
  const width = props.config.logoWidth || DEFAULT_MENU_CONFIG.logoWidth;
  const height = props.config.logoHeight || DEFAULT_MENU_CONFIG.logoHeight;
  return `width: ${width}px; height: ${height}px;`;
});

/** Logo 文字样式 */
const logoTextStyle = computed(() => {
  const color = props.config.logoTextColor || DEFAULT_MENU_CONFIG.logoTextColor;
  const size = props.config.logoTextSize || DEFAULT_MENU_CONFIG.logoTextSize;
  return `color: ${color}; font-size: ${size}px;`;
});

/** Logo 显示文字：优先 logoText，空则回退 menuName */
const logoDisplayText = computed(() => props.config.logoText || props.config.menuName || '');

/** 背景样式字符串：分级优先，mode=default/未配置时回落全局；仅 custom 模式返回实际样式 */
const getBackgroundStyleStr = (
  levelBg: MenuBackgroundStyleConfig | undefined,
  globalBg: MenuBackgroundStyleConfig | undefined
): string => {
  const bgConfig = levelBg?.mode === 'default' || !levelBg ? globalBg : levelBg;
  if (!bgConfig || bgConfig.mode !== 'custom') return '';
  return buildBackgroundStyle(bgConfig, undefined);
};

/** 文字样式字符串：分级优先，mode=default/未配置时回落全局 */
const getTextStyleStr = (
  levelText: MenuTextStyleConfig | undefined,
  globalText: MenuTextStyleConfig | undefined
): string => {
  const textConfig = levelText?.mode === 'default' || !levelText ? globalText : levelText;
  if (!textConfig) return '';
  if (textConfig.mode === 'hidden') {
    return 'color: transparent;';
  } else if (textConfig.mode === 'custom') {
    return `color: ${textConfig.color}; font-size: ${textConfig.fontSize}px;`;
  }
  return '';
};

/**
 * 构建菜单项样式字符串（统一 getMenuItemStyle / getSubMenuItemStyle 的重复逻辑）。
 * 20261009-chenweihua
 */
function buildMenuItemStyle(
  levelStyle: MenuLevelStyleConfig | undefined,
  config: MenuConfig,
  state: { useSelected: boolean; showIndicator: boolean }
): string {
  const { useSelected, showIndicator } = state;
  const bgStyle = useSelected
    ? getBackgroundStyleStr(levelStyle?.selectedBackground, config.selectedBackground)
    : getBackgroundStyleStr(levelStyle?.defaultBackground, config.defaultBackground);

  const textStyle = useSelected
    ? getTextStyleStr(levelStyle?.selectedTextStyle, config.selectedTextStyle)
    : getTextStyleStr(levelStyle?.defaultTextStyle, config.defaultTextStyle);

  const heightStyle =
    config.menuItemHeight?.mode === 'custom' && config.menuItemHeight.value
      ? `height: ${config.menuItemHeight.value}px;`
      : '';

  const indicatorStyle = showIndicator
    ? `--indicator-color: ${levelStyle?.indicatorColor || config.selectedIndicatorColor || DEFAULT_MENU_CONFIG.selectedIndicatorColor};`
    : '';

  return bgStyle + textStyle + heightStyle + indicatorStyle;
}

/** 一级菜单样式：选中（无子级）或展开（有子级）时用选中样式，否则默认样式；含菜单高度与指示条 */
const getMenuItemStyle = (menu: StudioMenuNode): string => {
  const config = props.config;
  const isActive = activeMenuId.value === menu.id;
  const hasChildren = Boolean(menu.children?.length);
  const isExpanded = isMenuExpanded(menu.id);
  const useSelected = (isActive && !hasChildren) || (hasChildren && isExpanded);
  return buildMenuItemStyle(config.level1Style, config, {
    useSelected,
    showIndicator: isActive && !hasChildren
  });
};

/** 二级（子级/下拉）菜单样式：选中用选中样式，否则默认样式；含菜单高度与指示条 */
const getSubMenuItemStyle = (menu: StudioMenuNode): string => {
  const isActive = activeSubMenuId.value === menu.id;
  return buildMenuItemStyle(props.config.level2Style, props.config, {
    useSelected: isActive,
    showIndicator: isActive
  });
};

/** 折叠态悬浮面板标题样式（一级菜单选中样式，分级优先） */
const getHoverTitleStyle = (): string => {
  const levelStyle = props.config.level1Style;
  const levelText = levelStyle?.selectedTextStyle;
  const globalText = props.config.selectedTextStyle;
  const textConfig = levelText?.mode === 'default' || !levelText ? globalText : levelText;
  if (textConfig?.mode === 'hidden') {
    return 'color: transparent;';
  }
  return `color: ${textConfig?.color || DEFAULT_MENU_CONFIG.selectedTextStyle.color}; font-size: ${textConfig?.fontSize || DEFAULT_MENU_CONFIG.selectedTextStyle.fontSize}px;`;
};

/** 悬浮子项文字样式字符串：hidden→透明，custom→自定义色，否则空（带默认回退） */
const getHoverTextStyleStr = (
  levelText: MenuTextStyleConfig | undefined,
  globalText: MenuTextStyleConfig | undefined
): string => {
  const textConfig = levelText?.mode === 'default' || !levelText ? globalText : levelText;
  if (textConfig?.mode === 'hidden') {
    return 'color: transparent;';
  }
  if (textConfig?.mode === 'custom') {
    return `color: ${textConfig.color || DEFAULT_MENU_CONFIG.defaultTextStyle.color}; font-size: ${textConfig.fontSize || DEFAULT_MENU_CONFIG.defaultTextStyle.fontSize}px;`;
  }
  return '';
};

/** 折叠态悬浮子菜单项样式（二级菜单样式，分级优先） */
const getHoverSubItemStyle = (child: StudioMenuNode): string => {
  const isActive = activeSubMenuId.value === child.id;
  const config = props.config;
  const levelStyle = config.level2Style;

  const levelText = isActive ? levelStyle?.selectedTextStyle : levelStyle?.defaultTextStyle;
  const globalText = isActive ? config.selectedTextStyle : config.defaultTextStyle;

  const levelBg = isActive ? levelStyle?.selectedBackground : levelStyle?.defaultBackground;
  const globalBg = isActive ? config.selectedBackground : config.defaultBackground;

  let style = getHoverTextStyleStr(levelText, globalText);
  style += buildBackgroundStyle(levelBg, globalBg);

  if (isActive) {
    const indicatorColor =
      levelStyle?.indicatorColor || config.selectedIndicatorColor || DEFAULT_MENU_CONFIG.selectedIndicatorColor;
    style += `--indicator-color: ${indicatorColor};`;
  }

  return style;
};

/* 应用宫格（顶部） */
const appModalVisible = ref(false);

const appIconStyle = computed(() => {
  const color = props.config.leftMenuConfig?.appIconColor || DEFAULT_MENU_CONFIG.leftMenuConfig.appIconColor;
  return `color: ${color};`;
});

const appUrl = computed(() => props.config.leftMenuConfig?.appUrl || '');

const appModalStyle = computed(() => {
  const windowSize = props.config.leftMenuConfig?.windowSize;
  if (windowSize?.mode === 'custom') {
    const width = windowSize.width || 800;
    const height = windowSize.height || 600;
    const widthUnit = windowSize.widthUnit || 'px';
    const heightUnit = windowSize.heightUnit || 'px';
    return `width: ${width}${widthUnit}; height: ${height}${heightUnit};`;
  }
  return 'width: 80vw; height: 80vh;';
});

const openAppModal = () => {
  appModalVisible.value = true;
};
const closeAppModal = () => {
  appModalVisible.value = false;
};

/* 交互 */
/** 左侧：点击一级菜单（折叠态打开悬浮面板；展开态切换展开/收起） */
function handleMenuClick(menu: StudioMenuNode, event?: MouseEvent) {
  if (isCollapsed.value) {
    hoveredMenu.value = menu;
    showPanel.value = true;
    if (event) {
      const target = event.currentTarget as HTMLElement;
      const rect = target.getBoundingClientRect();
      const parentRect = target.closest('.left-menu')?.getBoundingClientRect();
      if (parentRect) {
        hoveredMenuTop.value = rect.top - parentRect.top;
      }
    }
    return;
  }

  activeMenuId.value = menu.id;

  if (menu.children?.length) {
    const idx = expandedMenus.value.indexOf(menu.id);
    if (idx > -1) {
      expandedMenus.value = [];
    } else {
      expandedMenus.value = [menu.id];
    }
  } else if (menu.url) {
    openUrl(menu.url);
  }
}

/** 左侧/悬浮面板：点击子菜单 */
function handleSubMenuClick(menu: StudioMenuNode) {
  activeSubMenuId.value = menu.id;
  showPanel.value = false;
  if (menu.url) {
    openUrl(menu.url);
  }
}

/** 顶部：点击一级菜单（有子级仅选中，无子级跳转） */
function handleTopMenuClick(menu: StudioMenuNode) {
  activeMenuId.value = menu.id;
  if (!menu.children?.length && menu.url) {
    openUrl(menu.url);
  }
}

/** 安全打开菜单链接：空或非法 URL 时忽略，不弹空白页 */
function openUrl(url: string) {
  const s = url.trim();
  if (!s || s === '#') return;
  // 20261112-chenweihua：menu.url 是页面配置数据，javascript: 打开即同源执行（审计 C2）；
  // 原注释称「安全校验已通过」但实际无任何校验，这里补上协议白名单
  safeOpenUrl(s);
}

const hoveredMenuId = ref<string | null>(null);

/** 顶部：hover 展开下拉 */
function handleMenuEnter(menu: StudioMenuNode) {
  if (menu.children?.length) {
    hoveredMenuId.value = menu.id;
  }
}
function handleMenuLeave() {
  hoveredMenuId.value = null;
}

/* 本地搜索：按名称匹配并保留祖先链（引用复用优化） */
const filteredTree = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return menuTree.value;
  const match = (nodes: StudioMenuNode[]): StudioMenuNode[] => {
    const out: StudioMenuNode[] = [];
    for (const n of nodes) {
      const hit = n.name.toLowerCase().includes(kw);
      const children = n.children?.length ? match(n.children) : [];
      if (hit || children.length) {
        // 引用复用：命中且无子节点变更时直接复用原对象，避免不必要的浅拷贝
        out.push(children.length ? { ...n, children } : n);
      }
    }
    return out;
  };
  return match(menuTree.value);
});

/* 图标 */
function isUrlIcon(icon?: string): boolean {
  return iconTypeOf(icon) === 'img';
}

/** Font Awesome 图标类名（兼容旧版 getIconClass） */
function iconClass(icon?: string): string {
  if (!icon) return '';
  const trimmed = icon.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('fa-') ||
    trimmed.startsWith('fa ') ||
    trimmed.startsWith('fas ') ||
    trimmed.startsWith('far ') ||
    trimmed.startsWith('fab ')
  ) {
    return trimmed;
  }
  return `fa fa-${trimmed}`;
}

watch(() => [props.config.menuId, props.config.items] as const, loadMenu, { immediate: true });
onBeforeUnmount(() => guard.abort());
</script>

<template>
  <div class="menu-viewer" :class="`menu-viewer--${mode}`" :style="{ width: width + 'px', height: height + 'px' }">
    <!-- 左侧布局（对齐 design LeftMenu.vue） -->
    <div v-if="mode === 'left'" class="left-menu" :class="{ collapsed: isCollapsed }" :style="menuContainerStyle">
      <!-- Logo 区域 -->
      <div v-if="showLogo" class="menu-header">
        <div class="logo">
          <img v-if="config.logoUrl" :src="config.logoUrl" alt="logo" class="logo-img" :style="logoImgStyle" />
          <div v-else class="logo-placeholder" :style="logoPlaceholderStyle">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
              <path
                d="M12 2C13.1 2 14 2.9 14 4C14 4.74 13.6 5.39 13 5.73V7H14C15.1 7 16 7.9 16 9V10H20V14H16V15C16 16.1 15.1 17 14 17H13V18.27C13.6 18.61 14 19.26 14 20C14 21.1 13.1 22 12 22C10.9 22 10 21.1 10 20C10 19.26 10.4 18.61 11 18.27V17H10C8.9 17 8 16.1 8 15V14H4V10H8V9C8 7.9 8.9 7 10 7H11V5.73C10.4 5.39 10 4.74 10 4C10 2.9 10.9 2 12 2Z"
              />
            </svg>
          </div>
          <span v-if="!isCollapsed && logoDisplayText" class="logo-text" :style="logoTextStyle">
            {{ logoDisplayText }}
          </span>
        </div>
      </div>

      <!-- 用户区 -->
      <LayoutNavUser v-if="showAvatar && !isCollapsed" side class="menu-viewer__user" />

      <!-- 搜索框 -->
      <div v-if="showSearch && !isCollapsed" class="search-section">
        <div class="search-input">
          <input v-model="keyword" type="text" placeholder="搜索" />
        </div>
      </div>

      <!-- 菜单列表 -->
      <div class="menu-list">
        <div v-if="loading" class="mv-empty">菜单加载中…</div>
        <div v-else-if="!filteredTree.length" class="mv-empty">暂无菜单数据</div>
        <div
          v-for="menu in filteredTree"
          :key="menu.id"
          class="menu-item"
          :class="{ active: activeMenuId === menu.id, expanded: isMenuExpanded(menu.id) }"
        >
          <div
            class="menu-title"
            :style="getMenuItemStyle(menu)"
            role="button"
            tabindex="0"
            @click="handleMenuClick(menu, $event)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <template v-if="menu.icon && menu.icon.trim()">
              <img v-if="isUrlIcon(menu.icon)" :src="menu.icon" class="menu-icon-img" alt="" />
              <i v-else :class="iconClass(menu.icon)" class="menu-icon-fa"></i>
            </template>
            <span v-if="!isCollapsed" class="menu-name">{{ menu.name }}</span>
            <span v-if="!isCollapsed && menu.children?.length" class="menu-arrow">
              <svg v-if="isMenuExpanded(menu.id)" width="12" height="12" viewBox="0 0 12 12">
                <path
                  d="M2 8L6 4L10 8"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  fill="none"
                />
              </svg>
              <svg v-else width="12" height="12" viewBox="0 0 12 12">
                <path
                  d="M2 4L6 8L10 4"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  fill="none"
                />
              </svg>
            </span>
          </div>

          <!-- 子菜单 -->
          <div v-if="!isCollapsed && menu.children?.length && isMenuExpanded(menu.id)" class="submenu">
            <div
              v-for="child in menu.children"
              :key="child.id"
              class="submenu-item"
              :class="{ active: activeSubMenuId === child.id }"
              :style="getSubMenuItemStyle(child)"
              role="button"
              tabindex="0"
              @click="handleSubMenuClick(child)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <span class="submenu-name">{{ child.name }}</span>
              <span v-if="activeSubMenuId === child.id && child.children?.length" class="submenu-arrow">
                <svg width="8" height="12" viewBox="0 0 8 12">
                  <path
                    d="M2 2L6 6L2 10"
                    stroke="currentColor"
                    stroke-width="1.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    fill="none"
                  />
                </svg>
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- 折叠态悬浮子菜单（跟随菜单项位置） -->
      <div
        v-if="isCollapsed && showPanel && hoveredMenu"
        class="hover-submenu"
        :style="hoverPanelStyle"
        @mouseenter="showPanel = true"
        @mouseleave="showPanel = false"
      >
        <div class="hover-menu-title" :style="getHoverTitleStyle()">{{ hoveredMenu.name }}</div>
        <div
          v-for="child in hoveredMenu.children || []"
          :key="child.id"
          class="hover-submenu-item"
          :class="{ active: activeSubMenuId === child.id }"
          :style="getHoverSubItemStyle(child)"
          role="button"
          tabindex="0"
          @click="handleSubMenuClick(child)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          {{ child.name }}
        </div>
      </div>
    </div>

    <!-- 顶部布局（对齐 design TopMenu.vue） -->
    <div v-else class="top-menu" :style="menuContainerStyle">
      <!-- 应用图标（九宫格） -->
      <div
        v-if="config.leftMenuConfig?.showApp"
        class="app-grid-icon"
        :style="appIconStyle"
        title="应用"
        role="button"
        tabindex="0"
        @click="openAppModal"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
          <circle cx="4" cy="4" r="1.5" />
          <circle cx="10" cy="4" r="1.5" />
          <circle cx="16" cy="4" r="1.5" />
          <circle cx="4" cy="10" r="1.5" />
          <circle cx="10" cy="10" r="1.5" />
          <circle cx="16" cy="10" r="1.5" />
          <circle cx="4" cy="16" r="1.5" />
          <circle cx="10" cy="16" r="1.5" />
          <circle cx="16" cy="16" r="1.5" />
        </svg>
      </div>

      <!-- Logo 区域 -->
      <div v-if="showLogo" class="logo-area">
        <img v-if="config.logoUrl" :src="config.logoUrl" alt="logo" class="logo-img" :style="logoImgStyle" />
        <div v-else class="logo-placeholder" :style="logoPlaceholderStyle">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
            <path
              d="M12 2C13.1 2 14 2.9 14 4C14 4.74 13.6 5.39 13 5.73V7H14C15.1 7 16 7.9 16 9V10H20V14H16V15C16 16.1 15.1 17 14 17H13V18.27C13.6 18.61 14 19.26 14 20C14 21.1 13.1 22 12 22C10.9 22 10 21.1 10 20C10 19.26 10.4 18.61 11 18.27V17H10C8.9 17 8 16.1 8 15V14H4V10H8V9C8 7.9 8.9 7 10 7H11V5.73C10.4 5.39 10 4.74 10 4C10 2.9 10.9 2 12 2Z"
            />
          </svg>
        </div>
        <span v-if="logoDisplayText" class="logo-text" :style="logoTextStyle">{{ logoDisplayText }}</span>
      </div>

      <!-- 菜单栏 -->
      <div class="menu-items" :class="{ 'center-align': config.menuAlign === 'center' }">
        <div v-if="loading" class="mv-empty mv-empty--row">菜单加载中…</div>
        <div v-else-if="!filteredTree.length" class="mv-empty mv-empty--row">暂无菜单数据</div>
        <div
          v-for="menu in filteredTree"
          :key="menu.id"
          class="menu-item"
          :class="{ active: activeMenuId === menu.id }"
          role="button"
          tabindex="0"
          @click="handleTopMenuClick(menu)"
          @mouseenter="handleMenuEnter(menu)"
          @mouseleave="handleMenuLeave"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <span class="menu-name" :style="getMenuItemStyle(menu)">{{ menu.name }}</span>
          <span v-if="menu.children?.length" class="menu-arrow">
            <svg v-if="hoveredMenuId === menu.id" width="10" height="10" viewBox="0 0 10 10">
              <path
                d="M2 7L5 3L8 7"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
                fill="none"
              />
            </svg>
            <svg v-else width="10" height="10" viewBox="0 0 10 10">
              <path
                d="M2 3L5 7L8 3"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
                fill="none"
              />
            </svg>
          </span>

          <!-- 下拉子菜单 -->
          <div v-if="menu.children?.length && hoveredMenuId === menu.id" class="dropdown-menu">
            <div
              v-for="child in menu.children"
              :key="child.id"
              class="dropdown-item"
              :class="{ active: activeSubMenuId === child.id }"
              :style="getSubMenuItemStyle(child)"
              role="button"
              tabindex="0"
              @click.stop="handleSubMenuClick(child)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              {{ child.name }}
            </div>
          </div>
        </div>
      </div>

      <!-- 搜索框 -->
      <div v-if="showSearch" class="search-box">
        <input v-model="keyword" type="text" placeholder="搜索" class="search-input" />
        <span class="search-icon">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <circle cx="6" cy="6" r="4.5" stroke="currentColor" stroke-width="1.5" />
            <path d="M10 10L13 13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
          </svg>
        </span>
      </div>

      <!-- 用户头像 -->
      <LayoutNavUser v-if="showAvatar" class="menu-viewer__user--top" />

      <!-- 应用窗口 -->
      <Teleport to="body">
        <div
          v-show="appModalVisible"
          class="app-modal-overlay"
          role="button"
          tabindex="0"
          @click="closeAppModal"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="app-modal-content" :style="appModalStyle" @click.stop>
            <div class="app-modal-header">
              <span class="app-modal-title">应用</span>
              <span
                class="app-modal-close"
                role="button"
                tabindex="0"
                @click="closeAppModal"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                ×
              </span>
            </div>
            <iframe v-show="appUrl" :src="appModalVisible ? appUrl : 'about:blank'" class="app-modal-iframe"></iframe>
            <div v-show="!appUrl" class="app-modal-empty">请配置应用URL</div>
          </div>
        </div>
      </Teleport>
    </div>
  </div>
</template>

<style scoped>
.menu-viewer {
  width: 100%;
  height: 100%;
  display: flex;
  box-sizing: border-box;
  overflow: hidden;
}
.menu-viewer--left {
  flex-direction: column;
}
.menu-viewer--top {
  flex-direction: column;
}

/* 用户区（复用 LayoutNavUser，侧边模式） */
.menu-viewer__user {
  flex-shrink: 0;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.menu-viewer__user--top {
  margin-left: 16px;
  flex-shrink: 0;
}

/* 空态 */
.mv-empty {
  padding: 24px 8px;
  font-size: 13px;
  color: #9ca3af;
  text-align: center;
}
.mv-empty--row {
  padding: 0 12px;
}

/* 左侧布局 */
.left-menu {
  width: 100%;
  height: 100%;
  min-height: 100%;
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
}
.left-menu.collapsed {
  width: 100%;
  overflow: visible;
}

.menu-header {
  height: 56px;
  padding: 0 14px;
  display: flex;
  align-items: center;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  flex-shrink: 0;
}

.logo {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.logo-img {
  object-fit: contain;
  flex-shrink: 0;
}
.logo-placeholder {
  background: #007aff;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.logo-text {
  font-weight: bold;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 搜索框 */
.search-section {
  padding: 12px 14px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  flex-shrink: 0;
}
.search-input input {
  width: 100%;
  height: 36px;
  padding: 0 12px;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  font-size: 14px;
  outline: none;
  background: rgb(var(--container-bg-color, 255 255 255));
  box-sizing: border-box;
}
.search-input input::placeholder {
  color: #bbb;
}
.search-input input:focus {
  border-color: #007aff;
}

/* 菜单列表 */
.menu-list {
  padding: 8px 0;
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}
.menu-item.active > .menu-title {
  position: relative;
}
.menu-item.active > .menu-title::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  width: 3px;
  height: 100%;
  background: var(--indicator-color, #007aff);
}
.menu-title {
  display: flex;
  align-items: center;
  height: 44px;
  padding: 0 16px;
  cursor: pointer;
  transition: background 0.2s;
  position: relative;
}
.menu-title:hover::after {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.03);
  pointer-events: none;
}
.menu-icon-img {
  width: 18px;
  height: 18px;
  margin-right: 10px;
  flex-shrink: 0;
  object-fit: contain;
  border-radius: 3px;
}
.menu-icon-fa {
  width: 18px;
  height: 18px;
  margin-right: 10px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  color: #666;
}
.menu-name {
  flex: 1;
  font-size: 14px;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.menu-arrow {
  display: flex;
  align-items: center;
  color: #999;
  flex-shrink: 0;
}
.menu-arrow svg {
  display: block;
}

.submenu {
  background: rgb(var(--container-bg-color, 255 255 255));
}
.submenu-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 36px;
  padding: 0 16px 0 52px;
  cursor: pointer;
  font-size: 13px;
  color: #666;
  transition: all 0.2s;
  position: relative;
}
.submenu-item:hover::after {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.03);
  pointer-events: none;
}
.submenu-item.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  width: 3px;
  height: 100%;
  background: var(--indicator-color, #007aff);
}
.submenu-name {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.submenu-arrow {
  display: flex;
  align-items: center;
  color: inherit;
  flex-shrink: 0;
}
.submenu-arrow svg {
  display: block;
}

/* 折叠态悬浮子菜单 */
.hover-submenu {
  position: absolute;
  left: 100%;
  width: 180px;
  background: rgb(var(--container-bg-color, 255 255 255));
  box-shadow: 2px 2px 12px rgba(0, 0, 0, 0.15);
  border-radius: 4px;
  padding: 8px 0;
  z-index: 1000;
}
.hover-menu-title {
  padding: 10px 16px;
  font-weight: bold;
  color: #007aff;
  border-bottom: 1px solid #e5e5e5;
  white-space: nowrap;
}
.hover-submenu-item {
  padding: 8px 16px;
  cursor: pointer;
  font-size: 13px;
  color: #666;
  white-space: nowrap;
  position: relative;
}
.hover-submenu-item:hover::after {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.03);
  pointer-events: none;
}
.hover-submenu-item.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  width: 3px;
  height: 100%;
  background: var(--indicator-color, #007aff);
}

.collapsed .menu-title {
  justify-content: center;
  padding: 0 12px;
}
.collapsed .menu-icon {
  margin-right: 0;
}

/* 顶部布局 */
.top-menu {
  display: flex;
  align-items: center;
  height: 100%;
  background: rgb(var(--container-bg-color, 255 255 255));
  padding: 0 16px;
  box-sizing: border-box;
  overflow: hidden;
  flex-shrink: 0;
}

.app-grid-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin-right: 12px;
  cursor: pointer;
  color: #666;
  border-radius: 4px;
  transition: all 0.2s;
  flex-shrink: 0;
}
.app-grid-icon:hover {
  background: var(--fill-3, rgb(240, 241, 245));
  color: var(--text-1, rgb(26, 26, 26));
}
.app-grid-icon svg {
  display: block;
}

.logo-area {
  display: flex;
  align-items: center;
  margin-right: 24px;
  flex-shrink: 0;
}
.logo-area .logo-img {
  margin-right: 8px;
}
.logo-area .logo-placeholder {
  margin-right: 8px;
}

.menu-items {
  display: flex;
  align-items: stretch;
  flex: 1;
  height: 100%;
  min-width: 0;
  overflow: hidden;
}
.menu-items.center-align {
  justify-content: center;
}
.menu-item {
  position: relative;
  display: flex;
  align-items: center;
  padding: 0 12px;
  cursor: pointer;
  flex-shrink: 0;
}
.menu-item:hover::after {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.03);
  pointer-events: none;
}
.menu-item .menu-name {
  flex: none;
  font-size: 14px;
  white-space: nowrap;
}
.menu-item .menu-arrow {
  margin-left: 4px;
  color: #999;
}

.dropdown-menu {
  position: absolute;
  top: 100%;
  left: 0;
  min-width: 140px;
  background: rgb(var(--container-bg-color, 255 255 255));
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
  border-radius: 4px;
  padding: 8px 0;
  z-index: 99999;
}
.dropdown-item {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 16px;
  height: 36px;
  font-size: 13px;
  cursor: pointer;
  text-align: center;
  color: #666;
  white-space: nowrap;
  position: relative;
}
.dropdown-item:hover::after {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.03);
  pointer-events: none;
}

.search-box {
  display: flex;
  align-items: center;
  margin-left: 20px;
  border: 1px solid #ddd;
  border-radius: 16px;
  padding: 0 12px;
  height: 28px;
  flex-shrink: 0;
}
.search-input {
  border: none;
  outline: none;
  width: 180px;
  font-size: 13px;
}
.search-input::placeholder {
  color: #999;
}
.search-icon {
  display: flex;
  align-items: center;
  color: #999;
  cursor: pointer;
}
.search-icon svg {
  display: block;
}
</style>

<!-- 应用窗口样式（非 scoped，因为 Teleport 到 body） -->
<style>
.app-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 99999;
}

.app-modal-content {
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  max-width: 95vw;
  max-height: 95vh;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
}

.app-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: #f5f5f5;
  border-bottom: 1px solid #e0e0e0;
}

.app-modal-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
}

.app-modal-close {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 18px;
  color: #666;
  border-radius: 4px;
}
.app-modal-close:hover {
  background: #e0e0e0;
  color: var(--text-1, rgb(26, 26, 26));
}

.app-modal-iframe {
  flex: 1;
  width: 100%;
  border: none;
}

.app-modal-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #999;
  font-size: 14px;
}
</style>
