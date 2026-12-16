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
     - 左侧收起态：一级仅图标 + 点击弹出悬浮子菜单（暂时没有任何入口，见 3.1 末条）
  3.1 左侧形态与「展开下级」（20261216-chenweihua 重写）：
     - 根容器改为填满节点盒（100%），展开态菜单宽度恒等于组件宽度；原先按 props.width 写死 px，
       拖拽改尺寸时节点盒已变而内联尺寸滞后，且和 CSS 的 100% 互相打架
     - 有下级的一级 / 二级默认全部收起，只渲染当前这一层，用户点了哪一支才展开哪一支
       （旧实现要么手风琴只开一个一级、要么一次性把整棵树摊开，都不符合「默认不展开、用户手点」）；
       当前选中项所在的支路也不会自动摊开（只预选中、不预展开），避免出现「没点过却有一支是开的」
     - 收起态 = 收成 64px 窄图标栏（旧实现宽度仍占满组件，等于只藏了文字），
       一级点击弹出悬浮子面板，面板内支持二级→三级内联展开；
       一级为叶子节点时直接选中跳转，不再弹出只有标题的空面板；重复点同一个一级可关闭面板
     - 收起态目前不可达：先是不做设置面板的 leftMenuConfig.defaultState（默认收起/默认展开），
       渲染层不再读取它（存量数据里残留的值也一并忽略，否则会出现「界面上没地方改却永远是窄栏」
       的死状态）；随后菜单底部的「收起菜单」切换条也按要求移除。窄栏与悬浮面板的模板、样式、
       状态全部保留，日后要恢复只需加回一个写 collapsed 的按钮
     - 二级有下级时在其正下方原地展开三级（此前箭头常驻但点了展不开，三级根本渲染不出来，
       level3Style 在设置面板可配而渲染层完全没接）
     - 搜索框满宽（左右贴组件边），与菜单项对齐
     - 顶部：menuAlign 对齐、leftMenuConfig.showApp/appUrl/windowSize/appIconColor + Teleport 应用弹窗
  3.2 样式「生效不全面」全量审计（20261216-chenweihua）：
     配置项 → 内联样式 → DOM 的链路逐条核过，修掉四处「配了却不生效」：
       a) 一级文字字号不生效：内联打在父 .menu-title，子 .menu-name 写死 font-size:14px，
          子元素显式规则优先级高于继承 → 基线改放父级、子级 inherit（左右两种形态同理）
       b) 一级展开箭头不跟选中色：.menu-arrow 写死 #999，svg 用 currentColor → 改 inherit
       c) 顶部一级选中背景只涂文字那一小块：内联原先打在文字 span 上 → 挪到 .menu-item 项框，
          并给项框 height:100% + align-self:center，避免自定义「菜单项高度」后项框贴顶、背景不铺满
       d) 顶部形态完全没有指示条规则（左侧的 .menu-title::before 选不中顶部结构），
          「指示条颜色」在顶部是死配置 → 补 .menu-items .menu-item.active::before（底部横条）
          与 .dropdown-item.active::before（左侧竖条）
     另：getTextStyleStr 的 custom 分支改为按字段有无分别输出，不再拼出 `color: undefined;` 这种
     整条被浏览器丢弃的无效声明。
     已知未处理（属配置语义、需产品决策）：DEFAULT_MENU_CONFIG 出厂把 defaultTextStyle /
     selectedTextStyle / defaultBackground / selectedBackground / menuItemHeight 的 mode 全定为
     'default'（跟随系统），此时渲染层只输出 --indicator-color，面板里预填的色值/字号并不生效，
     必须手动把模式切到「自定义」才会落内联样式。
  3.3 显示容器（contentContainerId，20261216-chenweihua 接通）：
     设置里绑定了页面上的业务容器 → 点菜单把目标地址写进 stores/containerNav.ts，
     由该容器就地渲染；没绑定（或容器已删/不是页面类型/地址嵌不进 iframe）
     → 新浏览器标签页打开，即原本的行为。字段此前只有面板在写、渲染层零消费。
  3.4 图标不显示 / 显示不出来仍占位（20261216-chenweihua）：
     原生侧栏有图标、绑进本组件后一个都不出，四层原因叠加，逐层修：
       a) utils/biz/menuTree.ts 的 resolveIcon 用 `structureValue ?? icon ?? …` 取值，
          后端 SELECT * 的 structure_value 列恒为空串，空值合并被 '' 直接短路，icon 里配了也读不到；
          且 structure=0（文字结构，正是绝大多数带图标的节点）被无条件判成「不显示图标」。
       b) 落库的图标值形态是 iconify://name#color、library://path、裸 iconify 名（mdi:home），
          旧 iconTypeOf 只认图片特征，其余一律归为字体图标 class 渲染 <i class="fa fa-xxx">，
          而全站没有引入 Font Awesome —— 字符出不来，18px 的框和 10px 间距照占，表现成「图标位空白」。
       c) 更常见的形态是 RuoYi 时代的裸名（chart、tree-table、logininfor…，不含集合前缀）：
          Iconify 解析不出来，原生侧栏是靠 custom/svg-icon.vue 查 virtual:svg-icons-names 兜底到
          src/assets/svg-icon/menu 下的同名 SVG 才显示出来的。menuTree 现在建树时查同一张表，
          命中就写进 node.iconLocal，渲染层改渲染 SvgIcon；查不到就当没配图标（不走 no-icon 占位图）。
       d) 渲染改借 SmartIcon（与原生菜单同一套解析），并新增 brokenIconIds：图片 404 时整节不渲染，
          宽度与间距一起撤掉，文字顶到原图标位置。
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
import { resolveSafeIframeUrl, safeOpenUrl } from '@/utils/safeUrl';
import SmartIcon from '@/components/business/smart-icon/SmartIcon.vue';
// 20261216-chenweihua：RuoYi 裸名图标（chart / tree-table …）只能走本地雪碧图，与原生侧栏同一个组件
import SvgIcon from '@/components/custom/svg-icon.vue';
import { useGuard } from '../../../composables/biz/useFetchGuard';
// 20261216-chenweihua：绑定「显示容器」时需要按节点 id 校验容器仍在页上且是页面类型，
// 并把目标地址写进运行态导航通道（不走 setNodeProps，理由见 stores/containerNav.ts）。
import { useContainerNavStore, useDocumentStore } from '../../../stores';
import {
  type StudioMenuNode,
  buildMenuTree,
  extractMenuList,
  hasMenuIcon,
  localIconOf
} from '../../../utils/biz/menuTree';
import LayoutNavUser from '../layoutContainer/LayoutNavUser.vue';
import type {
  MenuBackgroundStyleConfig,
  MenuConfig,
  MenuItem,
  MenuLevelStyleConfig,
  MenuTextStyleConfig
} from '../../../types/business';
import { BUSINESS_CONTAINER_CONTENT_TYPES, DEFAULT_MENU_CONFIG } from '../../../types/business';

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
 * 20261216-chenweihua：收起态（64px 窄图标栏）目前没有任何入口，恒为 false。
 * 先是不做「默认收起」这个配置项（面板控件已删除，存量数据里残留的 'collapsed' 也不再读取，
 * 否则会出现「界面上没地方改、却永远是窄栏」的死状态）；随后底部的「收起菜单」切换条也按要求移除。
 * 之所以留着这个 ref 和下面一整套 collapsed 模板 / 样式，而不是顺手删干净：
 * 用户措辞是「暂时不要了」，留一条成本最低的恢复路径 —— 恢复时把 collapsed 写成可切换的
 * 运行时状态（一个按钮写反它即可），悬浮面板与窄栏样式都在。
 * 注意：它一旦被写为 true，.left-menu 会收成 64px 并依赖 overflow:visible 弹悬浮面板。
 */
const collapsed = ref(false);
/** 模板内沿用原命名，避免大范围改动既有条件 */
const isCollapsed = computed(() => collapsed.value);

/* 菜单数据 */
const menuTree = ref<StudioMenuNode[]>([]);
const keyword = ref('');
const loading = ref(false);
const guard = useGuard();
/**
 * 图标加载失败（图片 404 / 路径失效）的节点 id。
 * 20261216-chenweihua：命中即整节不渲染，图标连同 18px 宽和 10px 右间距一起消失，
 * 文字顶到原来图标的位置 —— 对应需求「图标因为一些原因显示不出来时，彻底不显示也不占位」。
 * 每次建树重置（见 initSelection），避免换图标后仍被上一次的失败结论压住。
 */
const brokenIconIds = ref<Record<string, true>>({});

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
 * 恒从空数组起步 —— 有下级的一级 / 二级默认都是收起的，只渲染当前这一层，
 * 用户点了哪一支才把那一支的 id 放进来（见 handleMenuClick / handleSubMenuClick）。
 * 旧实现是初始就把整棵树摊开，多级菜单一进来就刷出满屏节点，反而找不到自己在哪。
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
    const icon = item.icon || '';
    const node: StudioMenuNode = {
      id: String(item.id),
      name: item.name ?? '',
      icon,
      url: item.url || ''
    };
    // 20261216-chenweihua：静态配置里也可能填本地雪碧图名，解析口径与后端树一致
    const local = localIconOf(icon);
    if (local) node.iconLocal = local;
    if (item.children?.length) node.children = itemsToNodes(item.children);
    return node;
  });
}

/**
 * 初始化默认选中：选中第一个一级 + 它的第一个子级，但不展开任何一支。
 * 20261216-chenweihua：有子菜单的节点默认收起，用户手点才展开（展开集合恒从空开始）。
 * 子级的选中态照旧预置，这样用户点开当前这一支时立刻能看到「默认停在第几项」，
 * 没点开的其它支因为不渲染也不会有任何视觉干扰。
 */
function initSelection(tree: StudioMenuNode[]) {
  activeMenuId.value = '';
  activeSubMenuId.value = '';
  expandedMenus.value = [];
  // 20261216-chenweihua：树一变就清空图标失败记录，否则换了图标或换了菜单套，
  // 同一个 id 还会被上一次「加载失败」的结论永久压住不再显示。
  brokenIconIds.value = {};
  if (!tree.length) return;
  const first = tree[0];
  activeMenuId.value = first.id;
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
    /*
     * 20261216-chenweihua：只输出真正有值的那条声明。
     * 原先无条件拼 `color: ${color}; font-size: ${fontSize}px`，色值被清空或字号没落库时
     * 会写出 `color: undefined;` / `font-size: undefinedpx;` 这种无效声明（浏览器整条丢弃），
     * 表现成「自定义文字忽然又不生效了」且无从排查。
     */
    const parts: string[] = [];
    if (textConfig.color) parts.push(`color: ${textConfig.color};`);
    if (textConfig.fontSize) parts.push(`font-size: ${textConfig.fontSize}px;`);
    return parts.join(' ');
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
 * 生效的菜单项行高（px）。
 * 20261216-chenweihua：给底部用户区（LayoutNavUser）用 —— 它的「退出系统」下拉项要求
 * 跟随菜单项高度，而不是自己写死一个数。判定条件与 buildMenuItemStyle 里 heightStyle 完全一致：
 * 只有「自定义」档且填了值才覆盖，否则取 CSS 的默认行高 32px（两处默认值必须同步）。
 */
const menuItemHeightPx = computed(() => {
  const h = props.config.menuItemHeight;
  const v = h?.mode === 'custom' ? Number(h.value) : 0;
  return Number.isFinite(v) && v > 0 ? v : 32;
});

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
const documentStore = useDocumentStore();
const containerNav = useContainerNavStore();

/**
 * 「显示容器」是否真的能承载页面（20261216-chenweihua）。
 * 三个条件缺一不可，否则点菜单会「什么都没发生」，必须回落到新标签页：
 *   1. 节点还在当前页上（容器被删掉/换页后 config 里会留着失效的旧 id）；
 *   2. 类型是业务容器（存量的错误绑定）；
 *   3. 内容类型回落为 page —— 只有 page 桶有 url 语义，
 *      判定口径与 BusinessContainerViewer / 设置面板完全一致（缺失或非法值按 page 算）。
 */
function canShowInContainer(id: string): boolean {
  const node = documentStore.componentById.get(id);
  if (!node || node.type !== 'biz-businessContainer') return false;
  const raw = (node.props?.config as { contentType?: string } | undefined)?.contentType;
  const contentType = BUSINESS_CONTAINER_CONTENT_TYPES.some(item => item.value === raw) ? raw : 'page';
  return contentType === 'page';
}

/**
 * 切换某个父节点的下级展开态（二级内联展开、悬浮面板内展开共用）。
 * 20261216-chenweihua：整体替换数组而非原地 push/splice，保证下游 computed 一定重新求值。
 */
function toggleExpanded(id: string) {
  const list = expandedMenus.value;
  expandedMenus.value = list.includes(id) ? list.filter(x => x !== id) : [...list, id];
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
    // 只切换「这一支」的开合，不动别的分支 —— 有下级的一级默认全收起，用户点哪支开哪支。
    // 20261216-chenweihua：旧实现是手风琴（把整个集合换成 [menu.id] 或清空），
    // 那样点 A 支会把 B 支一并合上，和「各支独立、由用户手点」的语义相反。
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

/**
 * 打开菜单链接。
 * 20261216-chenweihua：按设置里的「显示容器」分流 ——
 *   绑定了可用的业务容器 → 把地址写进运行态导航通道，由该容器就地渲染，不弹新标签页；
 *   没绑定 / 容器已不可用 / 地址不能嵌进 iframe → 维持原来的新浏览器标签页行为。
 * 注入前先过 iframe 专用白名单（只允许 http/https）：PageViewer 是把 url 直接绑到
 * <iframe :src> 的，菜单地址又来自后端配置，`javascript:` 一旦透过去就是同源执行（同 20261112 的审计结论）。
 * 新标签页仍走 safeOpenUrl（额外允许 mailto/tel），两条路径各自用各自的白名单，互不放宽。
 */
function openUrl(url: string) {
  const s = url.trim();
  if (!s || s === '#') return;
  const containerId = String(props.config.contentContainerId ?? '');
  if (containerId) {
    const frameUrl = resolveSafeIframeUrl(s);
    if (frameUrl && canShowInContainer(containerId)) {
      containerNav.setUrl(containerId, frameUrl);
      return;
    }
  }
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
/**
 * 该节点是否有可渲染的图标（图片 404 时整节移除，连宽度与间距一起不留）。
 * 20261216-chenweihua：原模板直接 `v-if="menu.icon && menu.icon.trim()"` 再二选一渲染 <img>/<i>，
 * 结果两类脏值都要占 18px + 10px 空槽：图片地址失效时是破图，其余形态（含历史 FontAwesome class）
 * 渲染成 <i class="fa fa-xxx"> —— 全站没有 Font Awesome，字符出不来但框还在。
 * 现在统一由 hasMenuIcon 判定（本地雪碧图 / 图片 / iconify 三种来源），判定不出来的一律整节不渲染。
 */
function showMenuIcon(menu: StudioMenuNode): boolean {
  return hasMenuIcon(menu) && !brokenIconIds.value[menu.id];
}

/** SmartIcon 图片加载失败回调：记下该节点，下次渲染直接跳过整节 */
function onMenuIconError(menu: StudioMenuNode) {
  brokenIconIds.value = { ...brokenIconIds.value, [menu.id]: true };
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
      <LayoutNavUser v-if="showAvatar && !isCollapsed" side :item-height="menuItemHeightPx" class="menu-viewer__user" />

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
            <span v-if="showMenuIcon(menu)" class="menu-icon">
              <!-- 本地雪碧图：icon 那种裸名 Iconify 解析不出来，只有 menu/iconLocal 命中才画得出来 -->
              <SvgIcon v-if="menu.iconLocal" :local-icon="menu.iconLocal" />
              <SmartIcon v-else :icon="menu.icon" inherit-color @error="onMenuIconError(menu)" />
            </span>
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
        20261216-chenweihua：菜单底部的「收起菜单」切换条已按要求移除。
        至此收起态（64px 窄图标栏 + 悬浮子面板）在界面上没有任何入口可进入，代码与样式保留但不可达，
        便于日后恢复；恢复方式是在这里补回一个写 collapsed 的按钮即可（见 script 里的 collapsed 注释）。
      -->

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
          :style="getMenuItemStyle(menu)"
          @click="handleTopMenuClick(menu)"
          @mouseenter="handleMenuEnter(menu)"
          @mouseleave="handleMenuLeave"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <!--
            20261216-chenweihua：内联样式从这里的 span 挪到了外层 .menu-item 上。
            原先打在文字 span 上，背景只涂到文字那一小块（选中时是一条贴着字的高亮块，
            不是整项高亮），menuItemHeight 的高度配置也落不到 40px 的项框上。
          -->
          <span class="menu-name">{{ menu.name }}</span>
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
      <LayoutNavUser v-if="showAvatar" :item-height="menuItemHeightPx" class="menu-viewer__user--top" />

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
 * 20261216-chenweihua：左右留 8px，输入框不贴面板边缘。
 * 这里不能用 padding 之外的写法（比如给 input 加 margin）：.search-section 的下分隔线
 * 是画在这个盒子上的，内缩会让分隔线跟着缩短、和菜单列表的分割线断开。
 * 8px 是「看得出脱离了边缘、又不至于让框体和菜单项文字错开太多」的折中值。
 * 上下收到 6px（原 12px）：input 本身就有 30px 高，再叠 12px 会让这一段占掉 54px，
 * 菜单列表被压得太短；6px 仍能露出下分隔线与菜单项之间的呼吸。
 */
.search-section {
  padding: 6px 8px;
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  flex-shrink: 0;
}
.search-input input {
  width: 100%;
  /*
   * 20261216-chenweihua：36px → 30px。加上 .search-section 上下各 6px 共 42px，
   * 与一条 .menu-title 的行高基本齐平，搜索区不会比菜单项还占地方。
   */
  height: 30px;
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
  /*
   * 20261216-chenweihua：44px → 32px，与二级 .submenu-item、顶部下拉 .dropdown-item 统一。
   * 这是「菜单项高度」选「默认」档时的取值（自定义档由 buildMenuItemStyle 内联覆盖），
   * 门户页面里菜单条数多、组件高度有限，44px 一屏放不下几条。
   */
  height: 32px;
  padding: 0 16px;
  cursor: pointer;
  transition: background 0.2s;
  position: relative;
  /*
   * 20261216-chenweihua：字号基线从 .menu-name 挪到这里。
   * 文字配置（getMenuItemStyle）是内联打在 .menu-title 上的，而原先 .menu-name 自己写了
   * font-size:14px —— 子元素的显式规则优先级高于「从父级继承」，于是「默认/选中菜单文字」的
   * 字号对一级永远不生效，只有颜色（.menu-name 没写 color，能继承）生效，
   * 表现成用户说的「生效得不全面，有一部分没生效」。基线放父级、子级改 inherit 才让得开。
   */
  font-size: 14px;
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
/*
 * 20261216-chenweihua：原来的 .menu-icon-img / .menu-icon-fa 两条合并成这一个包裹盒。
 * 图标本体交给 SmartIcon（图片 / iconify）或 SvgIcon（本地雪碧图）渲染，SmartIcon 在不传 size 时
 * 对内部 <img> 与 <Icon> 都输出 width/height:100%，所以最终尺寸完全由本类这个 18x18 方盒决定
 * （iconify 分支外层是个自适应 div，必须显式撑满，否则百分比尺寸在自适应容器里会塌成 0）。
 * font-size 是给 SvgIcon 的：它输出的是 width/height="1em" 的 <svg>，不写死就会跟菜单文字字号走，
 * 自定义字号一调图标就跟着变大变小，与旁边的 SmartIcon 图标对不齐。
 * color: inherit 保留原 .menu-icon-fa 的结论：选中那条菜单的文字已经是选中色，图标不能还是灰色；
 * 字体图标那套（fa-xxx）已随图标口径统一一起去掉，全站没有 Font Awesome。
 */
.menu-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  margin-right: 10px;
  flex-shrink: 0;
  font-size: 18px;
  color: inherit;
}
.menu-icon :deep(.iconify-wrap) {
  width: 100%;
  height: 100%;
}
.menu-icon :deep(img) {
  border-radius: 3px;
}
.menu-name {
  flex: 1;
  /* 20261216-chenweihua：字号交给 .menu-title 的基线 / 内联配置继承，写死在这里会盖掉配置 */
  font-size: inherit;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.menu-arrow {
  display: flex;
  align-items: center;
  /*
   * 20261216-chenweihua：改 inherit。展开箭头原先写死 #999，它是 .menu-title 的子元素，
   * 而「默认/选中菜单文字」的内联样式打在 .menu-title 上 —— 子元素的显式规则优先级高于继承，
   * 于是选中项的文字换了色，箭头却永远是灰的（同一处配置「生效得不全面」的第二个漏点）。
   * 图标本身是 stroke="currentColor"，inherit 后就能跟着选中色走。
   */
  color: inherit;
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
  /* 20261216-chenweihua：36px → 32px，与一级 .menu-title 统一为「默认」档行高（三级复用本类） */
  height: 32px;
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
 * 现在模板重新统一回一个 .menu-icon 包裹盒，这条选择器也就再次命中。
 */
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
  /* 20261216-chenweihua：字号基线放项框上，.menu-name 改 inherit，内联的文字配置才传得下去 */
  font-size: 14px;
  /*
   * 20261216-chenweihua：配合下面 align-self:center 用的显式高度。
   * 「菜单项高度」的内联 height 现在打在 .menu-item 上（原先打在文字 span 上根本压不住这条 40px 项框），
   * 一旦内联生效，height 就盖掉了 .menu-items 的 align-items:stretch，项框会缩到配置高度并贴顶，
   * 顶栏下半截空出来、选中背景也不再铺满。给它 100% 兜底 + align-self:center：
   * 未配置自定义高度时等价于原来的铺满（居中无效果），配置了则在顶栏内垂直居中。
   */
  height: 100%;
  align-self: center;
}
/*
 * 20261216-chenweihua：顶部形态的「选中指示条」。
 * 审计发现顶部完全没有任何指示条规则 —— 左侧形态画在 .menu-item.active > .menu-title::before，
 * 而顶部结构里没有 .menu-title，选择器直接落空，导致「指示条颜色」这项配置在顶部形态下是死的
 * （buildMenuItemStyle 已经把 --indicator-color 内联到了 .menu-item / .dropdown-item 上，只是没人消费）。
 * 顶栏按横向菜单惯例画底部横条，下拉面板里的二级/三级仍是左侧竖条。
 */
.menu-items .menu-item.active::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 3px;
  background: var(--indicator-color, #007aff);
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
  font-size: inherit;
  white-space: nowrap;
}
.menu-items .menu-item .menu-arrow {
  margin-left: 4px;
  /* 20261216-chenweihua：同左侧形态，写死 #999 会盖掉打在项框上的文字配置（箭头用 currentColor） */
  color: inherit;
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
  /* 20261216-chenweihua：36px → 32px，顶部形态的下拉项（二级/三级）与左侧行高保持一致 */
  height: 32px;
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
/* 下拉面板内二级/三级的选中指示条：与左侧形态一致走左竖条（见上方顶部一级横条的说明） */
.dropdown-item.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  width: 3px;
  height: 100%;
  background: var(--indicator-color, #007aff);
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

/*
 * 20261216-chenweihua：顶部搜索胶囊整体收紧。
 * 反馈「顶部搜索框还有点间距」，但没有指定是哪一段，这里按「留白偏大」统一收敛三处，
 * 不改结构（胶囊 + 输入 + 放大镜的形态保持原样），后续要微调直接改这三个值即可：
 *   margin-left 20 → 12（与菜单项区之间的空档）
 *   padding 0 12px → 0 8px（文字到胶囊边的内缩）
 *   输入宽度 180 → 150（未输入时文字与放大镜之间的死白）
 */
.search-box {
  display: flex;
  align-items: center;
  margin-left: 12px;
  border: 1px solid #ddd;
  border-radius: 16px;
  padding: 0 8px;
  height: 28px;
  flex-shrink: 0;
}
/*
 * 20261216-chenweihua：必须限定在 .search-box 内 —— 这套是顶部形态的搜索框样式，
 * 它的 <input> 直接带 class="search-input"。而左侧形态是 <div class="search-section>
 * <div class="search-input"><input/></div>，同名撞车后这条 width:180px 会打中左侧那个
 * 「包裹用的 div」，把外层容器钉死成 180px，里层 input 的 width:100% 只是 180px 的 100%，
 * 于是左侧搜索框永远比组件窄一截（就是反馈的「搜索框还有点间距」）。
 */
.search-box .search-input {
  border: none;
  outline: none;
  width: 150px;
  font-size: 13px;
}
.search-box .search-input::placeholder {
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
