<!--
  20261009-chenweihua
  MenuViewer — 菜单组件（TopMenu / LeftMenu 双形态，对齐 design 版）
  1. 绑定 menuId 时从后端 /fe/sys/menu/getMenuByMenuType 加载多级菜单树（带竞态防护）
  2. 未绑定 menuId 时回退使用静态 items，保证原有用法不回退
  3. 渲染层完整消费配置面板全量字段（对齐 design/editor 菜单配置）：
     - 布局：mode/layout -> left | top
     - Logo：showLogo/logoUrl/logoText(||menuName)/logoTextColor/logoTextSize/logoWidth/logoHeight
     - 全局样式：defaultBackground/defaultTextStyle/selectedBackground/selectedTextStyle/selectedIndicatorColor/menuItemHeight
     - 分级样式：level1Style(一级)/level2Style(二级)/level3Style(三级)，mode=default 时回落全局
     - 左侧收起态：leftMenuConfig.defaultState === 'collapsed' 时一级仅图标 + 点击弹出悬浮子菜单
  3.1 左侧形态与「展开下级」（20261216-chenweihua 重写）：
     - 根容器改为填满节点盒（100%），展开态菜单宽度恒等于组件宽度；原先按 props.width 写死 px，
       拖拽改尺寸时节点盒已变而内联尺寸滞后，且和 CSS 的 100% 互相打架
     - 「默认展开」= 整棵树全摊开（一级摊开二级、二级摊开三级），点某一支可单独收起；
       旧实现是手风琴（只开一个一级），与「默认展开」的字面语义不符
     - 「默认收起」= 收成 64px 窄图标栏（旧实现宽度仍占满组件，等于只藏了文字），
       一级点击弹出悬浮子面板，面板内支持二级→三级内联展开；
       一级为叶子节点时直接选中跳转，不再弹出只有标题的空面板；重复点同一个一级可关闭面板
     - 两种形态由菜单底部的切换条在运行时来回切，配置项只决定初始态（旧版是配置派生的只读态，
       预览页点了就再也切不回来）
     - 二级有下级时在其正下方原地展开三级（此前箭头常驻但点了展不开，三级根本渲染不出来，
       level3Style 在设置面板可配而渲染层完全没接）
     - 搜索框满宽（左右贴组件边），与菜单项对齐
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
  /**
   * 20261216-chenweihua：仅作 viewer 统一入参占位，渲染层不再用它定尺寸。
   * DomNode / BusinessContainerViewer 对所有业务组件统一透传 width/height，
   * 菜单是「填满组件盒」的布局，用 props 的快照值定死 px 会导致菜单宽度 ≠ 组件宽度。
   */
  // eslint-disable-next-line vue/no-unused-properties -- 仅作 props 声明，避免透传成根元素 attr
  width?: number;
  // eslint-disable-next-line vue/no-unused-properties -- 仅作 props 声明，避免透传成根元素 attr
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
/**
 * 20261216-chenweihua：收起/展开由「配置的派生只读态」改为「配置定初始态 + 运行时可切换」。
 * 设置面板里 leftMenuConfig.defaultState 的字面语义是「默认」，此前写成 computed 直接派生，
 * 等于把它当成永久状态 —— 预览页用户根本切不回来，只能回编辑器改配置。
 * 真正的初始值由下方 filteredTree 之后的 immediate watch 写入（这里不在 setup 根作用域读 props，
 * 既避免丢响应式，也避开 filteredTree / showPanel 尚未声明的时序问题）。
 */
const collapsed = ref(false);
/** 模板内沿用原命名，避免大范围改动既有条件 */
const isCollapsed = computed(() => collapsed.value);

/* 菜单数据 */
const menuTree = ref<StudioMenuNode[]>([]);
const keyword = ref('');
const loading = ref(false);
const guard = useGuard();

/* 选中/展开状态 */
const activeMenuId = ref('');
const activeSubMenuId = ref('');
/**
 * 搜索态强制摊开命中分支：filteredTree 会保留命中节点的祖先链，但父级仍是收起状态，
 * 搜到的二级/三级藏在收起的一级下面，表现成「输入关键词后列表反而空了」。
 * 20261216-chenweihua：isMenuExpanded 之后的渲染判断依赖它，须先声明。
 */
const forceExpandMatches = computed(() => keyword.value.trim().length > 0);
/**
 * 处于展开态的「父节点」id 集合。
 * 20261216-chenweihua：一级与二级共用同一份（三级按叶子处理，配置只到三级样式）。
 * 展开态初始就把「所有」一级、二级都放进来（整棵树摊开），用户可以单独把某一支收起；
 * 收起态则保持为空，下级只在点一级后弹出的悬浮面板里按需展开。
 */
const expandedMenus = ref<string[]>([]);

const isMenuExpanded = (menuId: string) => expandedMenus.value.includes(menuId);

/**
 * 渲染层「是否已展开」：真实展开态，或搜索态下命中分支一律摊开。
 * 20261216-chenweihua：filteredTree 会保留命中节点的祖先链，但一级仍是收起状态，
 * 搜到的二级/三级藏在收起的父级下面，表现成「输入关键词后列表空了」。
 * 只用于渲染判断，样式与点击切换仍走 isMenuExpanded，避免搜索时满屏都算「选中/展开」。
 */
const isShownExpanded = (menuId: string) => isMenuExpanded(menuId) || forceExpandMatches.value;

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

/**
 * 收集所有「有下级」节点的 id（一级 + 二级；三级按叶子处理）。
 * 20261216-chenweihua：展开态需要一次性把整棵树摊开。
 */
function collectParentIds(tree: StudioMenuNode[]): string[] {
  const ids: string[] = [];
  for (const menu of tree) {
    if (!menu.children?.length) continue;
    ids.push(menu.id);
    for (const child of menu.children) {
      if (child.children?.length) ids.push(child.id);
    }
  }
  return ids;
}

/**
 * 展开态初始要摊开的父节点集合。
 * 20261216-chenweihua：
 *  - 左侧 + 展开：整棵树全摊开（旧实现只展开第一个一级，和「默认展开」的字面语义不符，
 *    看起来像其它菜单的下级丢了）；
 *  - 左侧 + 收起：清空，下级交给悬浮面板按需展开，避免残留记录让面板一次弹出很多支；
 *  - 顶部：也清空。顶部是hover/click 出下拉，一次性把三级也铺满会让下拉又长又难读，
 *    「默认展开」这个配置项本身只在左侧布局下出现在设置面板里，不该波及顶部形态。
 */
function initialExpandedIds(tree: StudioMenuNode[]): string[] {
  return collapsed.value || mode.value === 'top' ? [] : collectParentIds(tree);
}

/** 按当前形态重置展开集合 */
function resetExpandedByMode() {
  expandedMenus.value = initialExpandedIds(filteredTree.value);
}

/** 初始化默认选中：选中第一个一级 + 它的第一个子级，展开集合按当前形态铺好 */
function initSelection(tree: StudioMenuNode[]) {
  if (!tree.length) {
    activeMenuId.value = '';
    activeSubMenuId.value = '';
    expandedMenus.value = [];
    return;
  }
  const first = tree[0];
  activeMenuId.value = first.id;
  activeSubMenuId.value = first.children?.[0]?.id || '';
  expandedMenus.value = initialExpandedIds(tree);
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
  // 20261216-chenweihua：mode='default'（跟随系统）原先回落到 fallback，而 fallback 缺省时
  // 被下一行判成「无有效配置 → transparent」，等于把「跟随系统」渲染成了「背景透明」：
  // 收起态悬浮子菜单整块透明，二级项直接叠在画布上。
  // 现在没有可用配置就返回空串，交还 CSS / 主题容器底色，只有显式 hidden 才透明。
  const effective = bg.mode === 'custom' ? bg : fallback;
  if (!effective) return '';
  if (effective.mode === 'hidden') return 'background: transparent;';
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
 * 20261216-chenweihua：去掉 showIndicator 开关，指示条颜色变量恒定输出。
 * 旧实现只在「选中且无子级」时才写 --indicator-color，而 CSS 的 .menu-item.active::before
 * 是无条件画的 —— 一级菜单带下级时（手风琴展开态也是 active）指示条照样出现，
 * 却拿不到配置色，只能用 CSS 兜底的 #007AFF，表现为「选了指示条颜色没生效」。
 * 变量本身只在 .active 选择器里被消费，非选中项写上去也无副作用。
 */
function buildMenuItemStyle(
  levelStyle: MenuLevelStyleConfig | undefined,
  config: MenuConfig,
  useSelected: boolean
): string {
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

  const indicatorStyle = `--indicator-color: ${
    levelStyle?.indicatorColor || config.selectedIndicatorColor || DEFAULT_MENU_CONFIG.selectedIndicatorColor
  };`;

  return bgStyle + textStyle + heightStyle + indicatorStyle;
}

/**
 * 一级菜单样式：只认「当前选中」那一条，含菜单高度与指示条。
 * 20261216-chenweihua：旧判定是「选中且无下级」或「有下级且已展开」，那是给手风琴用的
 * （同一时刻只有一个一级展开，展开≈选中）。展开态改成整棵树摊开后，所有一级都会命中
 * 「有下级且已展开」，整条菜单会全染成选中背景/选中文字，看不出当前在哪一支；
 * 现统一按 activeMenuId 判定，和 CSS 里 .menu-item.active 画的指示条保持同一个口径。
 */
const getMenuItemStyle = (menu: StudioMenuNode): string =>
  buildMenuItemStyle(props.config.level1Style, props.config, activeMenuId.value === menu.id);

/** 二级菜单样式：选中用选中样式，否则默认样式；含菜单高度与指示条 */
const getSubMenuItemStyle = (menu: StudioMenuNode): string =>
  buildMenuItemStyle(props.config.level2Style, props.config, activeSubMenuId.value === menu.id);

/** 三级菜单样式：与二级同构，只换分级配置（level3Style 此前可配不可用，这里接进渲染层） */
const getThirdMenuItemStyle = (menu: StudioMenuNode): string =>
  buildMenuItemStyle(props.config.level3Style, props.config, activeSubMenuId.value === menu.id);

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

/**
 * 折叠态悬浮子菜单项样式（分级优先，背景恒定铺满以保证悬浮层可读）。
 * 20261216-chenweihua：抽出 levelStyle 入参，二级/三级共用同一套逻辑，不再各写一份。
 */
function buildHoverItemStyle(node: StudioMenuNode, levelStyle: MenuLevelStyleConfig | undefined): string {
  const isActive = activeSubMenuId.value === node.id;
  const config = props.config;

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
}

/** 悬浮面板二级项 */
const getHoverSubItemStyle = (child: StudioMenuNode): string => buildHoverItemStyle(child, props.config.level2Style);

/** 悬浮面板三级项 */
const getHoverThirdItemStyle = (node: StudioMenuNode): string => buildHoverItemStyle(node, props.config.level3Style);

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
/**
 * 切换某个父节点的下级展开态（二级内联展开、悬浮面板内展开共用）。
 * 20261216-chenweihua：整体替换数组而非原地 push/splice，保证下游 computed 一定重新求值。
 */
function toggleExpanded(id: string) {
  const list = expandedMenus.value;
  expandedMenus.value = list.includes(id) ? list.filter(x => x !== id) : [...list, id];
}

/**
 * 20261216-chenweihua：预览页运行时切换「窄图标栏 ⇄ 完整菜单」。
 * 一并关掉悬浮面板并按新形态重算展开集合，否则切到收起态时面板会滞留在
 * 原坐标、切回展开态时又拿旧的单支记录当全摊开。
 * 还要清掉搜索词：搜索框只在展开态渲染，带着关键词切到收起态后，
 * 窄栏只剩命中的几条且没有任何入口能取消过滤（表现成「菜单少了且恢复不了」）。
 * 清空须放在重算展开集合之前，否则摊开的是过滤后的树。
 */
function toggleCollapse() {
  collapsed.value = !collapsed.value;
  showPanel.value = false;
  hoveredMenu.value = null;
  keyword.value = '';
  resetExpandedByMode();
}

/** 左侧：点击一级菜单（收起态弹悬浮面板；展开态单独收起/展开该支） */
function handleMenuClick(menu: StudioMenuNode, event?: MouseEvent) {
  if (isCollapsed.value) {
    // 20261216-chenweihua：一级本身没有下级时，悬浮面板里只有个标题，等于点了没反应，
    // 这里直接选中并跳转。
    if (!menu.children?.length) {
      showPanel.value = false;
      activeMenuId.value = menu.id;
      activeSubMenuId.value = '';
      if (menu.url) openUrl(menu.url);
      return;
    }
    // 重复点击同一个一级：收起面板（此前只会把面板再打开一次，关不掉）
    if (showPanel.value && hoveredMenu.value?.id === menu.id) {
      showPanel.value = false;
      return;
    }
    activeMenuId.value = menu.id;
    // 换一级时清掉上一棵树的二级展开态，否则悬浮面板会带着别的一级里展开过的三级
    expandedMenus.value = [];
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
    // 展开态默认整棵树都是摊开的，这里只切换「这一支」的收起/展开，不动别的分支。
    // 20261216-chenweihua：旧实现是手风琴（把整个集合换成 [menu.id] 或清空），
    // 在默认全摊开的前提下，点任何一个一级都会把其它支一并合上，和配置语义相反。
    toggleExpanded(menu.id);
  } else if (menu.url) {
    openUrl(menu.url);
  }
}

/** 左侧内联 / 收起态悬浮面板：点击二级菜单 */
function handleSubMenuClick(menu: StudioMenuNode) {
  activeSubMenuId.value = menu.id;
  // 20261216-chenweihua：二级有下级时必须原地展开三级。
  // 旧实现只改了 activeSubMenuId，箭头画出来了却永远展不开（三级在设置里能配样式，渲染层根本没渲染）。
  // 这里也不能顺手关悬浮面板，否则收起态下三级无处显示。
  if (menu.children?.length) {
    toggleExpanded(menu.id);
    return;
  }
  showPanel.value = false;
  if (menu.url) {
    openUrl(menu.url);
  }
}

/**
 * 点击三级菜单：选中并跳转。
 * 分级样式配置只到三级（level1/2/3），更深的数据按叶子处理，避免出现点了无响应的死项。
 */
function handleThirdMenuClick(menu: StudioMenuNode) {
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

/**
 * 20261216-chenweihua：把配置里的「默认收起 / 默认展开」回灌成当前形态。
 * immediate 让它兼任初始化；配置提交会整体替换 config 对象，但只要 defaultState 这个值本身没变，
 * watch 就不会触发，因此不会覆盖用户在预览页用底部切换条手动切出来的形态。
 * 形态一变就顺手关掉悬浮面板、清掉搜索词并按新形态重算展开集合
 * （面板坐标是按窄栏算的，留着会错位；搜索框只在展开态渲染，留着关键词会让窄栏莫名缺一截）。
 */
watch(
  () => props.config.leftMenuConfig?.defaultState,
  val => {
    collapsed.value = val === 'collapsed';
    showPanel.value = false;
    hoveredMenu.value = null;
    keyword.value = '';
    resetExpandedByMode();
  },
  { immediate: true }
);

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
  <div class="menu-viewer" :class="`menu-viewer--${mode}`">
    <!--
      20261216-chenweihua：根容器不再按 props.width/height 写死 px。
      组件盒尺寸由画布 ESDrager（node.width/height）决定，这里靠 .menu-viewer 的 100%/100% 跟随，
      菜单宽度才恒等于组件宽度；原来内联 px 拖拽改尺寸时会滞后于节点盒，也和样式里的 100% 互相覆盖。
    -->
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
          :class="{ active: activeMenuId === menu.id, expanded: isShownExpanded(menu.id) }"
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
              <svg v-if="isShownExpanded(menu.id)" width="12" height="12" viewBox="0 0 12 12">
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

          <!-- 二级列表；二级自身有下级时在其正下方内联展开三级 -->
          <div v-if="!isCollapsed && menu.children?.length && isShownExpanded(menu.id)" class="submenu">
            <template v-for="child in menu.children" :key="child.id">
              <div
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
                <!--
                  20261216-chenweihua：可展开提示只在「选中」时画一个固定朝右的箭头，
                  看着像展开入口但点了没反应；改为有下级就常显，并用旋转区分展开/收起。
                -->
                <span
                  v-if="child.children?.length"
                  class="submenu-arrow"
                  :class="{ 'is-open': isShownExpanded(child.id) }"
                >
                  <svg width="12" height="12" viewBox="0 0 12 12">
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
              <!-- 三级列表（level3Style 生效处） -->
              <div v-if="child.children?.length && isShownExpanded(child.id)" class="submenu-third">
                <div
                  v-for="third in child.children"
                  :key="third.id"
                  class="submenu-item submenu-item--third"
                  :class="{ active: activeSubMenuId === third.id }"
                  :style="getThirdMenuItemStyle(third)"
                  role="button"
                  tabindex="0"
                  @click="handleThirdMenuClick(third)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <span class="submenu-name">{{ third.name }}</span>
                </div>
              </div>
            </template>
          </div>
        </div>
      </div>

      <!--
        收起/展开切换条（20261216-chenweihua）
        设置面板的「默认收起 / 默认展开」只决定初始形态，运行时要给一个来回切换的入口，
        否则选了「默认收起」就再也展不开。挂在 .menu-list 之后，不跟随列表滚动。
      -->
      <div
        class="collapse-toggle"
        :class="{ 'is-collapsed': isCollapsed }"
        role="button"
        tabindex="0"
        :title="isCollapsed ? '展开菜单' : '收起菜单'"
        @click="toggleCollapse"
        @keydown.enter.prevent="toggleCollapse()"
        @keydown.space.prevent="toggleCollapse()"
      >
        <svg class="collapse-toggle__icon" width="16" height="16" viewBox="0 0 24 24" fill="none">
          <path
            d="M15 5l-7 7 7 7"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        <span v-if="!isCollapsed" class="collapse-toggle__text">收起菜单</span>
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
        <!-- 收起态悬浮面板同样支持二级 → 三级内联展开（与内联列表共用 expandedMenus） -->
        <template v-for="child in hoveredMenu.children || []" :key="child.id">
          <div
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
          <div v-if="child.children?.length && isShownExpanded(child.id)" class="hover-submenu-third">
            <div
              v-for="third in child.children"
              :key="third.id"
              class="hover-submenu-item is-third"
              :class="{ active: activeSubMenuId === third.id }"
              :style="getHoverThirdItemStyle(third)"
              role="button"
              tabindex="0"
              @click="handleThirdMenuClick(third)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              {{ third.name }}
            </div>
          </div>
        </template>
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

          <!-- 下拉子菜单：二级列出，二级有下级时在其下方内联展开三级（与左侧共用展开态） -->
          <div v-if="menu.children?.length && hoveredMenuId === menu.id" class="dropdown-menu">
            <template v-for="child in menu.children" :key="child.id">
              <div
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
                <span
                  v-if="child.children?.length"
                  class="submenu-arrow dropdown-arrow"
                  :class="{ 'is-open': isShownExpanded(child.id) }"
                >
                  <svg width="12" height="12" viewBox="0 0 12 12">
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
              <div v-if="child.children?.length && isShownExpanded(child.id)" class="dropdown-third">
                <div
                  v-for="third in child.children"
                  :key="third.id"
                  class="dropdown-item is-third"
                  :class="{ active: activeSubMenuId === third.id }"
                  :style="getThirdMenuItemStyle(third)"
                  role="button"
                  tabindex="0"
                  @click.stop="handleThirdMenuClick(third)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  {{ third.name }}
                </div>
              </div>
            </template>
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
/*
 * 折叠态（20261216-chenweihua）：收成 64px 窄图标栏。
 * 原先写的是 width:100%，等于「默认收起」只是把文字藏了、栏仍占满组件宽度，
 * 视觉上就是一条大空白，完全看不出「收起」的效果 —— 用户反馈的「默认收起不对」正在这里。
 * 展开态依旧 width:100% 填满组件盒（菜单宽度 = 组件宽度）。
 * overflow:visible 是给悬浮子菜单面板留溢出通道（面板用 left:100% 贴在这条窄栏右侧）。
 */
.left-menu.collapsed {
  width: 64px;
  overflow: visible;
}
/* 收起态下切换条只留一个居中的箭头 */
.left-menu.collapsed .collapse-toggle {
  justify-content: center;
  padding: 0;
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

/*
 * 搜索框
 * 20261216-chenweihua：去掉左右内缩（原 12px 14px），让输入框宽度 === 组件宽度。
 * 菜单项本身是贴边排的，搜索框比组件窄 28px 会让两条边对不齐。
 */
.search-section {
  padding: 12px 0;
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

/*
 * 收起/展开切换条（20261216-chenweihua）
 * 固定在菜单底部：展开态显示「图标 + 收起菜单」，收起态只剩一个居中的图标并反向，
 * 提示还能再展开。用 flex-shrink:0 挂在 .left-menu 尾部，不跟随 .menu-list 滚动。
 */
.collapse-toggle {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  height: 40px;
  padding: 0 14px;
  gap: 6px;
  cursor: pointer;
  color: #666;
  font-size: 13px;
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  user-select: none;
}
.collapse-toggle:hover {
  background: rgba(0, 0, 0, 0.03);
}
.collapse-toggle__icon {
  display: block;
  flex-shrink: 0;
  transition: transform 0.2s;
}
/* 收起态箭头反向（→ 表示可以展开回来） */
.collapse-toggle.is-collapsed .collapse-toggle__icon {
  transform: rotate(180deg);
}
.collapse-toggle__text {
  white-space: nowrap;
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
  transition: transform 0.2s;
}
/* 收起态箭头朝右（›），展开态旋转回朝下（⌄）——箭头本身就是「可展开下级」的提示 */
.submenu-arrow:not(.is-open) svg {
  transform: rotate(-90deg);
}

/* 三级内联列表：不再单独铺背景，跟随所属二级列表；仅靠左缩进体现层级 */
.submenu-third {
  background: transparent;
}
.submenu-item--third {
  padding-left: 72px;
}

/* 折叠态悬浮子菜单 */
.hover-submenu {
  position: absolute;
  left: 100%;
  /* 20261216-chenweihua：面板内多了三级缩进层，定宽 180px 会把名字挤没；
     改成随内容自适应（配合下面的 ellipsis 兜底超长名） */
  min-width: 180px;
  max-width: 260px;
  overflow: hidden;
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
  overflow: hidden;
  text-overflow: ellipsis;
  position: relative;
}
/* 悬浮面板内的三级项：靠左缩进体现层级 */
.hover-submenu-item.is-third {
  padding-left: 28px;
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
/*
 * 20261216-chenweihua：原来这里选的是 .menu-icon，而模板渲染的是 .menu-icon-img / .menu-icon-fa，
 * 选择器落空 → 收起态窄栏里图标仍带着 10px 右外边距，在 justify-content:center 下会偏左 5px。
 */
.collapsed .menu-icon-img,
.collapsed .menu-icon-fa {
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
/* 20261216-chenweihua：以下四条只作用于顶部横向菜单。
   左侧竖向菜单的 .menu-item 里是 .menu-title + .submenu 两个子节点，
   一旦被 display:flex/align-items:center 命中，二级列表会被挤到父项右侧、
   父项文字垂直居中，展开态就成了横排flyout而不是手风琴内联展开；
   .menu-name 的 flex:none 也会让箭头贴着文字而不是靠右。故统一加 .menu-items 作用域。 */
.menu-items .menu-item {
  position: relative;
  display: flex;
  align-items: center;
  padding: 0 12px;
  cursor: pointer;
  flex-shrink: 0;
}
.menu-items .menu-item:hover::after {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.03);
  pointer-events: none;
}
.menu-items .menu-item .menu-name {
  flex: none;
  font-size: 14px;
  white-space: nowrap;
}
.menu-items .menu-item .menu-arrow {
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
/* 下拉项的展开箭头贴右，避免挤歪居中的文字 */
.dropdown-arrow {
  position: absolute;
  right: 10px;
}
/* 下拉内的三级：不再铺背景，靠左对齐 + 缩进体现层级 */
.dropdown-third {
  background: transparent;
}
.dropdown-item.is-third {
  justify-content: flex-start;
  text-align: left;
  padding-left: 28px;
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
