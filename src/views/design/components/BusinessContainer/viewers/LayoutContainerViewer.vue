<script lang="ts" setup>
/**
 * 20260914-chenweihua-布局容器运行时：Element Container + NavMenu
 * 菜单数据与 menu-admin/home 同源；复用 menuAdminTree
 */
import { type Component, computed, markRaw, ref, shallowRef, watch } from 'vue';
import { useRouter } from 'vue-router';
import { type MenuItem as AdminMenuItem, fetchGetMenuByMenuType } from '@/service/api/system/menu-admin';
import {
  type LayoutContainerConfig,
  defaultLayoutContainerConfig,
  defaultLayoutMainPadding,
  defaultLayoutNavMenuConfig,
  resolveLayoutIndicatorStyle
} from '@/views/design/types/businessContainer';
import { toLayoutBgCssVars } from '@/views/design/utils/layoutBackground';
import { loadRouteLeafComponent, resolveLayoutMainTarget } from '@/views/design/utils/layoutMainTarget';
import { buildAdminMenuTree, extractAdminMenuList } from '@/views/design/utils/menuAdminTree';
import LayoutNavBrand from './LayoutNavBrand.vue';
import LayoutNavElMenu from './LayoutNavElMenu.vue';
import LayoutNavMorePanel from './LayoutNavMorePanel.vue';
import LayoutNavUser from './LayoutNavUser.vue';
import type { LayoutNavNode } from './LayoutNavMenuTree.vue';

const props = withDefaults(
  defineProps<{
    config: LayoutContainerConfig;
    width?: number;
    height?: number;
    /**
     * 20260914-chenweihua-预览态 true：菜单可点、完整交互；
     * 编辑态画布传 false：仍实时渲染菜单与主区，但 overlay 层 pointer-events:none
     */
    interactive?: boolean;
  }>(),
  { interactive: true }
);

const config = computed(() => {
  const src = props.config || ({} as LayoutContainerConfig);
  const d = defaultLayoutContainerConfig;
  const menuLayout = (src.menuLayout || d.menuLayout) === 'left' ? 'left' : 'top';
  const navMenu = { ...defaultLayoutNavMenuConfig, ...(src.navMenu || {}) };
  navMenu.indicatorStyle = resolveLayoutIndicatorStyle(menuLayout, navMenu.indicatorStyle);
  // 20260914-chenweihua-旧数据无 showIndicator 时按 style=none 推断
  if (typeof (src.navMenu as any)?.showIndicator !== 'boolean') {
    navMenu.showIndicator = String((src.navMenu as any)?.indicatorStyle || '') !== 'none';
  }
  // 20260915-chenweihua-落库/表单可能是字符串，统一成 number，避免 Brand 等 prop 类型告警
  const bfs = Number(navMenu.brandTitleFontSize);
  navMenu.brandTitleFontSize =
    Number.isFinite(bfs) && bfs > 0 ? Math.floor(bfs) : defaultLayoutNavMenuConfig.brandTitleFontSize;
  const nfs = Number(navMenu.fontSize);
  navMenu.fontSize = Number.isFinite(nfs) && nfs > 0 ? Math.floor(nfs) : defaultLayoutNavMenuConfig.fontSize;
  const nis = Number(navMenu.iconSize);
  navMenu.iconSize = Number.isFinite(nis) && nis > 0 ? Math.floor(nis) : defaultLayoutNavMenuConfig.iconSize;
  return {
    ...d,
    ...src,
    menuLayout,
    navMenu,
    headerBackground: { ...d.headerBackground, ...(src.headerBackground || {}) },
    asideBackground: { ...d.asideBackground, ...(src.asideBackground || {}) },
    mainBackground: { ...d.mainBackground, ...(src.mainBackground || {}) },
    footerBackground: { ...d.footerBackground, ...(src.footerBackground || {}) },
    mainPadding: { ...defaultLayoutMainPadding(), ...(src.mainPadding || {}) },
    mainBorderRadius: Number(src.mainBorderRadius) > 0 ? Math.floor(Number(src.mainBorderRadius)) : 0
  };
});

const navMenu = computed(() => config.value.navMenu);

/**
 * 20260914-chenweihua-菜单用自身 backgroundColor（默认透明）
 * 区域背景铺满顶栏/侧栏；菜单条宽度随内容，不再强制透明盖掉「菜单背景」配置
 * 强制 router=false：主区由我们按 target 打开，避免 el-menu 用菜单 id 去 push 路由
 */
const navMenuForEl = computed(() => ({ ...navMenu.value, router: false }));

/** 20260914-chenweihua-菜单扩展样式（Element Menu 无对应属性，用 CSS 变量） */
const menuExtraStyle = computed(() => {
  const n = navMenu.value;
  const h = Number(n.itemHeight) > 0 ? Number(n.itemHeight) : 56;
  const gap = Number(n.itemGap) >= 0 ? Number(n.itemGap) : 0;
  const fontSize = Number(n.fontSize) > 0 ? Number(n.fontSize) : 14;
  const iconSize = Number(n.iconSize) > 0 ? Number(n.iconSize) : 16;
  const radius = Number(n.borderRadius) >= 0 ? Number(n.borderRadius) : 0;
  return {
    '--el-menu-item-height': `${h}px`,
    '--el-menu-sub-item-height': `${h}px`,
    '--lc-menu-item-gap': `${gap}px`,
    '--lc-menu-active-bg': n.activeBackgroundColor || '#ecf5ff',
    '--lc-menu-hover-bg': n.hoverBackgroundColor || '#f5f7fa',
    '--lc-menu-hover-color': n.hoverTextColor || '#409EFF',
    '--lc-menu-font-size': `${fontSize}px`,
    '--lc-menu-font-weight': String(n.fontWeight ?? 400),
    '--lc-menu-icon-size': `${iconSize}px`,
    '--lc-menu-radius': `${radius}px`,
    '--lc-menu-indicator': n.indicatorColor || '#409EFF',
    '--lc-menu-popup-bg': n.popupBackgroundColor || '#ffffff'
  } as Record<string, string>;
});

const menuClassList = computed(() => {
  const n = navMenu.value;
  const on = Boolean(n.showIndicator) && n.indicatorStyle && n.indicatorStyle !== 'none';
  const style = n.indicatorStyle || 'none';
  return ['lc-el-menu', on ? `lc-indicator--${style}` : '', on ? 'lc-indicator-on' : 'lc-indicator-off'];
});

const menuTopClassList = computed(() => [...menuClassList.value, 'lc-el-menu--top']);

/** 20260914-chenweihua-弹出层独立 class（实例递增 id，避免 Math.random） */
let popupClassSeq = 0;
const popupClass = `lc-layout-nav-popup-${++popupClassSeq}-${Date.now().toString(36)}`;

const popupStyleText = computed(() => {
  const n = navMenu.value;
  // 20260915-chenweihua-子菜单：左对齐、随内容；min 140（0 过窄、180 过宽）
  const popupItemH = Math.min(Math.max(Number(n.itemHeight) || 36, 32), 40);
  const padX = 16;
  return `
.${popupClass} {
  background-color: ${n.popupBackgroundColor || '#ffffff'} !important;
  padding: 0 !important;
  min-width: 140px !important;
  width: max-content !important;
  max-width: 280px;
}
.${popupClass} .el-menu--popup,
.${popupClass} .el-menu {
  min-width: 140px !important;
  width: max-content !important;
  max-width: 280px;
  padding: 4px 0 !important;
  border: none !important;
  text-align: left !important;
  box-sizing: border-box;
}
.${popupClass} .el-menu-item,
.${popupClass} .el-sub-menu__title {
  height: ${popupItemH}px !important;
  line-height: ${popupItemH}px !important;
  padding: 0 ${padX}px !important;
  margin: 0 !important;
  font-size: ${Number(n.fontSize) || 14}px;
  font-weight: ${n.fontWeight ?? 400};
  border-radius: ${Number(n.borderRadius) || 0}px;
  justify-content: flex-start !important;
  text-align: left !important;
  white-space: nowrap;
}
.${popupClass} .el-menu-item:hover,
.${popupClass} .el-sub-menu__title:hover {
  background-color: ${n.hoverBackgroundColor || '#f5f7fa'} !important;
  color: ${n.hoverTextColor || '#409EFF'} !important;
}
.${popupClass} .el-menu-item.is-active {
  background-color: ${n.activeBackgroundColor || '#ecf5ff'} !important;
  color: ${n.activeTextColor || '#409EFF'} !important;
}
.${popupClass} .el-icon,
.${popupClass} i {
  font-size: ${Number(n.iconSize) || 16}px !important;
  width: ${Number(n.iconSize) || 16}px;
  height: ${Number(n.iconSize) || 16}px;
}
.${popupClass} .lc-nav-node-icon {
  margin-right: 8px;
  flex-shrink: 0;
  color: inherit;
}
.${popupClass} .lc-nav-node-icon .iconify-wrap,
.${popupClass} .lc-nav-node-icon i,
.${popupClass} .lc-nav-node-icon svg {
  color: inherit !important;
  fill: currentColor;
}
`;
});

/**
 * 20260914-chenweihua-侧栏布局外层必须 horizontal，否则 aside 会叠在 main 上方
 * 顶栏布局沿用用户配置的 direction
 */
const rootDirection = computed<'horizontal' | 'vertical'>(() => {
  if (config.value.menuLayout === 'left') return 'horizontal';
  return config.value.direction === 'horizontal' ? 'horizontal' : 'vertical';
});

const headerBgStyle = computed(() => toLayoutBgCssVars(config.value.headerBackground));
const asideBgStyle = computed(() => toLayoutBgCssVars(config.value.asideBackground));
const mainBgStyle = computed(() => toLayoutBgCssVars(config.value.mainBackground));
const footerBgStyle = computed(() => toLayoutBgCssVars(config.value.footerBackground));

/** 20260914-chenweihua-主区边距用 CSS 变量，才能压过 el-main 的 padding:!important */
const mainPadStyle = computed(() => {
  const p = config.value.mainPadding || defaultLayoutMainPadding();
  const n = (v: number) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.floor(Number(v)) : 0);
  const radius = Number(config.value.mainBorderRadius);
  const r = Number.isFinite(radius) && radius > 0 ? Math.floor(radius) : 0;
  return {
    '--lc-main-pad-t': `${n(p.top)}px`,
    '--lc-main-pad-r': `${n(p.right)}px`,
    '--lc-main-pad-b': `${n(p.bottom)}px`,
    '--lc-main-pad-l': `${n(p.left)}px`,
    '--lc-main-radius': `${r}px`
  } as Record<string, string>;
});

const mainAreaStyle = computed(() => ({
  ...mainBgStyle.value,
  ...mainPadStyle.value
}));

const topMenuAlign = computed(() => (navMenu.value.topMenuAlign === 'center' ? 'center' : 'left'));

const rootStyle = computed(() => ({
  width: props.width ? `${props.width}px` : '100%',
  height: props.height ? `${props.height}px` : '100%',
  minHeight: '100%'
}));

const menuReady = computed(() => Boolean(config.value.menuId));
const menuLoading = ref(false);
const menuTree = ref<LayoutNavNode[]>([]);
const targetById = ref<Record<string, string>>({});
const activeIndex = ref('');
const activeTarget = ref('');
/** 强制 el-menu 在 defaultActive 变化时重挂，default-active 仅初始化生效 */
const menuRenderKey = ref(0);

/** 20260914-chenweihua-N≤0 全部显示；否则主区前 N 个一级，其余进更多 */
const visibleCountSafe = computed(() => {
  const n = Number(navMenu.value.visibleCount);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.floor(n);
});

const visibleMenuTree = computed(() => {
  const roots = menuTree.value;
  const n = visibleCountSafe.value;
  if (!n || n >= roots.length) return roots;
  return roots.slice(0, n);
});

const overflowMenuTree = computed(() => {
  const roots = menuTree.value;
  const n = visibleCountSafe.value;
  if (!n || n >= roots.length) return [] as LayoutNavNode[];
  return roots.slice(n);
});

const showMore = computed(() => overflowMenuTree.value.length > 0);

const showBrand = computed(
  () => Boolean(navMenu.value.showBrand) && Boolean(navMenu.value.brandLogoUrl || navMenu.value.brandTitle)
);

/** 20260914-chenweihua-有菜单或开了用户头像时渲染导航壳 */
const showNavShell = computed(
  () => (menuReady.value && menuTree.value.length > 0) || Boolean(navMenu.value.showUserAvatar)
);

const showNavMenu = computed(() => menuReady.value && menuTree.value.length > 0);

function resolveNodeIntro(node: AdminMenuItem): string {
  // 20260914-chenweihua-简述：副名称1→2→3（后端字段 subNameTre）
  return String(
    (node as any).subNameOne ||
      (node as any).subNameTwo ||
      (node as any).subNameTre ||
      (node as any).subNameThree ||
      (node as any).remark ||
      (node as any).description ||
      ''
  ).trim();
}

function resolveNodeIcon(node: AdminMenuItem): string {
  // 20260915-chenweihua-与 menu-admin 一致：structure=0 不显示；仅有效图标才返回，避免 #/空值走 img 破图
  const structure = (node as any).structure;
  if (structure === 0 || structure === '0') return '';

  const sv = String((node as any).structureValue || '').trim();
  if (isDisplayableNavIcon(sv)) return sv;

  const raw = String(node.icon || (node as any).iconPath || (node as any).appIcon || '').trim();
  if (isDisplayableNavIcon(raw)) return raw;
  return '';
}

/**
 * 20260915-chenweihua-可展示的菜单图标：上传图/iconify/FA；拒绝 #、Element 图标名等否则会变成破图
 */
function isDisplayableNavIcon(raw: string): boolean {
  const s = (raw || '').trim();
  if (!s) return false;
  const compact = s.replace(/\s+/g, '').toLowerCase();
  if (['null', 'undefined', 'none', 'empty', '#', '-', '0'].includes(compact)) return false;
  if (/^(https?:|data:|blob:)/i.test(s)) return true;
  if (/^iconify:\/\//i.test(s)) return s.length > 'iconify://'.length;
  if (/^library:\/\//i.test(s)) return s.length > 'library://'.length;
  if (/\/(upload|userfiles)\//i.test(s) || /^\/api\/(upload|userfiles)\//i.test(s)) return true;
  if (/\.(png|jpe?g|gif|svg|webp|ico)(\?|#|$)/i.test(s)) return true;
  if (/\bfa[srb]?\b/i.test(s) || /^fa-/i.test(s)) return true;
  return false;
}

function resolveNodeTarget(node: AdminMenuItem): string {
  const href = String(node.href || '').trim();
  const url = String((node as any).url || '').trim();
  const corresponding = String(node.urlCorresponding || '').trim();
  return href || url || corresponding || '';
}

function idOf(node: AdminMenuItem): string {
  return String((node as any).idStr || node.id || (node as any).menuId || '');
}

/** AdminMenuItem 树 → LayoutNavNode */
function toNavNodes(nodes: AdminMenuItem[]): LayoutNavNode[] {
  return nodes
    .map(n => {
      const children = n.children?.length ? toNavNodes(n.children) : undefined;
      return {
        id: idOf(n),
        name: String(n.name || ''),
        target: resolveNodeTarget(n),
        icon: resolveNodeIcon(n),
        intro: resolveNodeIntro(n),
        children
      };
    })
    .filter(n => n.id);
}

function collectTargets(nodes: LayoutNavNode[], map: Record<string, string>) {
  nodes.forEach(n => {
    map[n.id] = n.target || '';
    if (n.children?.length) collectTargets(n.children, map);
  });
}

function findNavNode(nodes: LayoutNavNode[], id: string): LayoutNavNode | null {
  for (const n of nodes) {
    if (n.id === id) return n;
    if (n.children?.length) {
      const hit = findNavNode(n.children, id);
      if (hit) return hit;
    }
  }
  return null;
}

/**
 * 20260914-chenweihua-选中项打开地址：用节点 target；空则取第一有 URL 的叶子；禁止回退成菜单 id
 */
function resolveSelectTarget(index: string): string {
  if (!index) return '';
  if (Object.hasOwn(targetById.value, index)) {
    const direct = (targetById.value[index] || '').trim();
    if (direct) return direct;
  }
  const node = findNavNode(menuTree.value, index);
  if (!node) return '';
  if ((node.target || '').trim()) return node.target.trim();
  const leaf = findFirstLeaf(node.children?.length ? node.children : []);
  return (leaf?.target || '').trim();
}

function findFirstLeaf(nodes: LayoutNavNode[]): LayoutNavNode | null {
  for (const n of nodes) {
    if (n.children?.length) {
      const nested = findFirstLeaf(n.children);
      if (nested) return nested;
    }
    if (n.target || n.id) return n;
  }
  return nodes[0] || null;
}

/**
 * 按 defaultActive / 第一叶节点设置当前项。
 * 20260914-chenweihua：仅 index 变化或树重载(forceRemount)时 bump key，避免样式改动拆挂菜单。
 */
function applyDefaultActive(preferConfigured = true, forceRemount = false) {
  const map = targetById.value;
  const tree = menuTree.value;
  if (!tree.length) {
    activeIndex.value = '';
    activeTarget.value = '';
    return;
  }
  const preferred = (config.value.navMenu.defaultActive || '').trim();
  const first = findFirstLeaf(tree);
  let index = '';
  if (preferConfigured && preferred && map[preferred] !== undefined) {
    index = preferred;
  } else if (activeIndex.value && map[activeIndex.value] !== undefined) {
    index = activeIndex.value;
  } else {
    index = first?.id || '';
  }
  const prev = activeIndex.value;
  activeIndex.value = index;
  // 20260915-chenweihua-用 resolveSelectTarget，禁止空 URL 回退成菜单 id
  activeTarget.value = resolveSelectTarget(index);
  // el-menu 的 default-active 只在挂载时读；树重载或高亮 index 变了才重挂
  if (forceRemount || prev !== index) {
    menuRenderKey.value += 1;
  }
}

/** 20260914-chenweihua：快切 menuId 时丢弃过期响应，避免旧树盖新树 */
let menuLoadSeq = 0;

async function loadMenuTree() {
  const seq = ++menuLoadSeq;
  menuTree.value = [];
  targetById.value = {};
  activeIndex.value = '';
  activeTarget.value = '';
  menuLoading.value = false;

  const menuId = config.value.menuId;
  if (!menuId) return;

  // 20260914-chenweihua-编辑态也拉菜单树，设置绑定后画布即时显示；点击仍受 overlay pointer-events 限制
  menuLoading.value = true;
  try {
    const res = await fetchGetMenuByMenuType(String(menuId));
    if (seq !== menuLoadSeq || config.value.menuId !== menuId) return;
    const list = extractAdminMenuList((res as any)?.data ?? res);
    const tree = toNavNodes(buildAdminMenuTree(list));
    menuTree.value = tree;
    const map: Record<string, string> = {};
    collectTargets(tree, map);
    targetById.value = map;
    applyDefaultActive(true, true);
  } catch (err) {
    if (seq !== menuLoadSeq) return;
    console.error('[LayoutContainer] 加载菜单失败', err);
    menuTree.value = [];
  } finally {
    if (seq === menuLoadSeq) menuLoading.value = false;
  }
}

function onMenuSelect(index: string) {
  activeIndex.value = index;
  // 20260915-chenweihua-主区跟菜单 URL，禁止 || index 把空 target 当成地址
  activeTarget.value = resolveSelectTarget(index);
}

watch(
  () => config.value.menuId,
  () => {
    loadMenuTree();
  },
  { immediate: true }
);

// 20260914-chenweihua-defaultActive 变更时重算高亮；index 未变则不重挂
watch(
  () => config.value.navMenu.defaultActive,
  () => {
    if (!menuTree.value.length) return;
    applyDefaultActive(true, false);
  }
);

// 20260914-chenweihua-mode/collapse/指示条等改完重挂 el-menu，保证立刻看见效果
watch(
  () =>
    [
      config.value.navMenu.mode,
      config.value.navMenu.collapse,
      config.value.navMenu.showIndicator,
      config.value.navMenu.indicatorStyle,
      config.value.navMenu.menuTrigger,
      config.value.navMenu.uniqueOpened
    ] as const,
  () => {
    menuRenderKey.value += 1;
  }
);

const router = useRouter();

/** 20260914-chenweihua-主区：站内路由嵌入 / 外链与设计页 iframe */
const mainResolved = computed(() => resolveLayoutMainTarget(activeTarget.value, config.value.mainOpenMode, router));

const embedComp = shallowRef<Component | null>(null);
const embedLoading = ref(false);
let embedLoadSeq = 0;

watch(
  () => [mainResolved.value.kind, mainResolved.value.appPath, activeIndex.value] as const,
  async ([kind, appPath]) => {
    const seq = ++embedLoadSeq;
    // 20260915-chenweihua-切菜单先卸旧页，避免异步加载期间仍显示上一个 URL
    embedComp.value = null;
    if (kind !== 'appEmbed' || !appPath) {
      embedLoading.value = false;
      return;
    }
    embedLoading.value = true;
    try {
      const comp = await loadRouteLeafComponent(router, appPath);
      if (seq !== embedLoadSeq) return;
      embedComp.value = comp ? markRaw(comp) : null;
    } finally {
      if (seq === embedLoadSeq) embedLoading.value = false;
    }
  },
  { immediate: true }
);

const showMainIframe = computed(() => mainResolved.value.kind === 'iframe' && Boolean(mainResolved.value.iframeSrc));
const showMainEmbed = computed(() => mainResolved.value.kind === 'appEmbed' && Boolean(embedComp.value));
const mainIframeSrc = computed(() => mainResolved.value.iframeSrc || '');
/** 20260915-chenweihua-强制按菜单项重挂主区，避免同组件残留上一页 */
const mainEmbedKey = computed(() => `embed:${activeIndex.value}:${mainResolved.value.appPath || ''}`);
const mainIframeKey = computed(() => `iframe:${activeIndex.value}:${mainIframeSrc.value}`);

const menuPlaceholder = computed(() => {
  if (!config.value.menuId) return '请在设置中绑定菜单来源';
  if (menuLoading.value) return '菜单加载中…';
  return '菜单无可用项';
});

const mainPlaceholder = computed(() => {
  if (!config.value.menuId) return '请绑定菜单来源';
  if (menuLoading.value || embedLoading.value) return '内容加载中…';
  if (!activeTarget.value) return '菜单无可用 URL / 页面';
  if (mainResolved.value.kind === 'appEmbed' && !embedComp.value) {
    return '站内页面加载失败，请检查路由是否已注册';
  }
  if (mainResolved.value.kind === 'empty') return '无法解析打开地址';
  return '内容加载中…';
});

const resolvedFooterUrl = computed(() => {
  const u = (config.value.footerUrl || '').trim();
  if (!u) return '';
  if (/^https?:\/\//i.test(u) || u.startsWith('//') || u.startsWith('/')) return u;
  return `https://${u}`;
});
</script>

<template>
  <div class="layout-container-viewer" :style="rootStyle">
    <!-- 20260914-chenweihua-弹出层 teleport 到 body，用动态 style 注入背景等 -->
    <component is="style">{{ popupStyleText }}</component>
    <ElContainer v-if="config.menuLayout === 'left'" class="lc-root" :direction="rootDirection">
      <ElAside v-if="config.showAside" :width="config.asideWidth" class="lc-aside" :style="asideBgStyle">
        <div v-if="showNavShell" class="lc-nav-shell lc-nav-shell--side">
          <template v-if="showNavMenu">
            <LayoutNavBrand
              v-if="showBrand"
              side
              :logo-url="navMenu.brandLogoUrl"
              :title="navMenu.brandTitle"
              :title-color="navMenu.brandTitleColor"
              :title-font-size="navMenu.brandTitleFontSize"
            />
            <!-- 20260914-chenweihua-更多紧跟第 N 项，不随 flex 顶到底 -->
            <div class="lc-nav-menu-cluster lc-nav-menu-cluster--side">
              <LayoutNavElMenu
                key-prefix="aside"
                :nav-menu="navMenuForEl"
                :menu-tree="visibleMenuTree"
                :active-index="activeIndex"
                :menu-render-key="menuRenderKey"
                :menu-class="menuClassList"
                :menu-style="menuExtraStyle"
                :popup-class="popupClass"
                @select="onMenuSelect"
              />
              <LayoutNavMorePanel
                v-if="showMore"
                :items="overflowMenuTree"
                :more-style="navMenu.moreStyle"
                :more-icon-url="navMenu.moreIconUrl"
                :active-index="activeIndex"
                placement="right-start"
                side
                @select="onMenuSelect"
              />
            </div>
          </template>
          <div v-else class="lc-empty lc-empty--grow">{{ menuPlaceholder }}</div>
          <LayoutNavUser v-if="navMenu.showUserAvatar" side />
        </div>
        <div v-else class="lc-empty">{{ menuPlaceholder }}</div>
      </ElAside>
      <ElContainer direction="vertical" class="lc-inner">
        <ElMain class="lc-main" :style="mainAreaStyle">
          <div v-if="showMainEmbed" class="lc-embed">
            <component :is="embedComp" :key="mainEmbedKey" />
          </div>
          <iframe
            v-else-if="showMainIframe"
            :key="mainIframeKey"
            class="lc-iframe"
            :src="mainIframeSrc"
            frameborder="0"
            title="layout-main"
          />
          <div v-else class="lc-empty">{{ mainPlaceholder }}</div>
        </ElMain>
        <ElFooter v-if="config.showFooter" :height="config.footerHeight" class="lc-footer" :style="footerBgStyle">
          <a
            v-if="config.footerUrl"
            :href="resolvedFooterUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="lc-footer-link"
            @click.stop
          >
            {{ config.footerText || config.footerUrl }}
          </a>
          <span v-else>{{ config.footerText }}</span>
        </ElFooter>
      </ElContainer>
    </ElContainer>

    <ElContainer v-else class="lc-root" :direction="rootDirection">
      <ElHeader v-if="config.showHeader" :height="config.headerHeight" class="lc-header" :style="headerBgStyle">
        <div
          v-if="showNavShell"
          class="lc-nav-shell lc-nav-shell--top"
          :class="topMenuAlign === 'center' ? 'lc-nav-shell--top-center' : 'lc-nav-shell--top-left'"
        >
          <template v-if="showNavMenu">
            <LayoutNavBrand
              v-if="showBrand"
              :logo-url="navMenu.brandLogoUrl"
              :title="navMenu.brandTitle"
              :title-color="navMenu.brandTitleColor"
              :title-font-size="navMenu.brandTitleFontSize"
            />
            <!-- 20260914-chenweihua-更多紧跟第 N 项；顶栏可居左/居中 -->
            <div
              class="lc-nav-menu-cluster lc-nav-menu-cluster--top"
              :class="topMenuAlign === 'center' ? 'is-center' : 'is-left'"
            >
              <LayoutNavElMenu
                key-prefix="header"
                :nav-menu="navMenuForEl"
                :menu-tree="visibleMenuTree"
                :active-index="activeIndex"
                :menu-render-key="menuRenderKey"
                :menu-class="menuTopClassList"
                :menu-style="menuExtraStyle"
                :popup-class="popupClass"
                @select="onMenuSelect"
              />
              <LayoutNavMorePanel
                v-if="showMore"
                :items="overflowMenuTree"
                :more-style="navMenu.moreStyle"
                :more-icon-url="navMenu.moreIconUrl"
                :active-index="activeIndex"
                @select="onMenuSelect"
              />
            </div>
          </template>
          <div v-else class="lc-empty lc-empty--grow">{{ menuPlaceholder }}</div>
          <LayoutNavUser v-if="navMenu.showUserAvatar" />
        </div>
        <div v-else class="lc-empty">{{ menuPlaceholder }}</div>
      </ElHeader>
      <ElMain class="lc-main" :style="mainAreaStyle">
        <div v-if="showMainEmbed" class="lc-embed">
          <component :is="embedComp" :key="mainEmbedKey" />
        </div>
        <iframe
          v-else-if="showMainIframe"
          :key="mainIframeKey"
          class="lc-iframe"
          :src="mainIframeSrc"
          frameborder="0"
          title="layout-main"
        />
        <div v-else class="lc-empty">{{ mainPlaceholder }}</div>
      </ElMain>
      <ElFooter v-if="config.showFooter" :height="config.footerHeight" class="lc-footer" :style="footerBgStyle">
        <a
          v-if="config.footerUrl"
          :href="resolvedFooterUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="lc-footer-link"
          @click.stop
        >
          {{ config.footerText || config.footerUrl }}
        </a>
        <span v-else>{{ config.footerText }}</span>
      </ElFooter>
    </ElContainer>
  </div>
</template>

<style scoped>
.layout-container-viewer {
  width: 100%;
  min-height: 100%;
  height: 100%;
  /* 无硬编码区域底色：由各区 toLayoutBgStyle / 透明透出 */
  background: transparent;
  overflow: hidden;
  box-sizing: border-box;
  /* 20260914-chenweihua-预览画布 line-height:0 时打断继承，避免主区嵌入叠字 */
  line-height: normal;
}

.lc-root,
.lc-inner {
  width: 100%;
  height: 100%;
}

.lc-header,
.lc-aside,
.lc-footer {
  padding: 0;
  overflow: auto;
  /* 20260914-chenweihua-区域背景走变量 + !important，改设置即时可见 */
  background: var(--lc-region-bg, transparent) !important;
  border-color: var(--line-color, rgba(0, 0, 0, 0.08));
}

.lc-aside {
  border-right: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

.lc-header {
  border-bottom: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}

/* 20260914-chenweihua-品牌 + 菜单集群(含更多) + 用户 横/纵排布 */
.lc-nav-shell {
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 0;
  box-sizing: border-box;
}

.lc-nav-shell--top {
  flex-direction: row;
  align-items: center;
}

.lc-nav-shell--side {
  flex-direction: column;
  align-items: stretch;
}

/* 菜单+更多成组，宽度随内容，更多紧贴第 N 项 */
.lc-nav-menu-cluster {
  display: flex;
  align-items: center;
  min-width: 0;
  min-height: 0;
}

.lc-nav-menu-cluster--top {
  flex: 1;
  overflow: hidden;
}

.lc-nav-menu-cluster--top.is-left {
  justify-content: flex-start;
}

.lc-nav-menu-cluster--top.is-center {
  justify-content: center;
}

.lc-nav-menu-cluster--side {
  flex: 1;
  flex-direction: column;
  align-items: stretch;
  overflow: auto;
}

.lc-nav-menu-cluster--side :deep(.lc-more-pop--side),
.lc-nav-menu-cluster--side :deep(.el-tooltip__trigger) {
  width: 100%;
  display: flex;
  justify-content: center;
}

.lc-nav-menu-cluster :deep(.lc-el-menu) {
  flex: 0 1 auto;
  width: auto !important;
  min-width: 0;
  border-right: none;
}

.lc-nav-menu-cluster--top :deep(.el-menu--horizontal) {
  display: inline-flex;
  width: auto !important;
  border-bottom: none;
}

.lc-nav-menu-cluster--side :deep(.lc-el-menu) {
  width: 100% !important;
  height: auto;
}

.lc-empty--grow {
  flex: 1;
  min-width: 0;
  min-height: 0;
}

.lc-el-menu {
  border-right: none;
  height: 100%;
  /* 宽度由 menu-cluster 控制：顶栏 auto、侧栏 100%；背景由 el-menu background-color 属性 */
}

.lc-el-menu :deep(.el-menu-item),
.lc-el-menu :deep(.el-sub-menu__title) {
  height: var(--el-menu-item-height, 56px);
  line-height: var(--el-menu-item-height, 56px);
  margin: 0;
  font-size: var(--lc-menu-font-size, 14px);
  font-weight: var(--lc-menu-font-weight, 400);
  border-radius: var(--lc-menu-radius, 0px);
  position: relative;
}

.lc-el-menu :deep(.el-menu-item .el-icon),
.lc-el-menu :deep(.el-sub-menu__title .el-icon),
.lc-el-menu :deep(.el-menu-item i),
.lc-el-menu :deep(.el-sub-menu__title i) {
  font-size: var(--lc-menu-icon-size, 16px);
  width: var(--lc-menu-icon-size, 16px);
  height: var(--lc-menu-icon-size, 16px);
  color: inherit;
}

/* 20260915-chenweihua-SVG/iconify/FA 图标色跟随菜单文字（含选中/悬停）；png 等 img 不动 */
.lc-el-menu :deep(.lc-nav-node-icon) {
  color: inherit;
}
.lc-el-menu :deep(.lc-nav-node-icon .iconify-wrap),
.lc-el-menu :deep(.lc-nav-node-icon > i),
.lc-el-menu :deep(.lc-nav-node-icon svg) {
  color: inherit !important;
  fill: currentColor;
}

.lc-el-menu :deep(.el-menu-item + .el-menu-item),
.lc-el-menu :deep(.el-menu-item + .el-sub-menu),
.lc-el-menu :deep(.el-sub-menu + .el-menu-item),
.lc-el-menu :deep(.el-sub-menu + .el-sub-menu) {
  margin-top: var(--lc-menu-item-gap, 0px);
}

.lc-el-menu--top :deep(.el-menu-item + .el-menu-item),
.lc-el-menu--top :deep(.el-menu-item + .el-sub-menu),
.lc-el-menu--top :deep(.el-sub-menu + .el-menu-item),
.lc-el-menu--top :deep(.el-sub-menu + .el-sub-menu) {
  margin-top: 0;
  margin-left: var(--lc-menu-item-gap, 0px);
}

.lc-el-menu :deep(.el-menu-item:hover),
.lc-el-menu :deep(.el-sub-menu__title:hover) {
  background-color: var(--lc-menu-hover-bg, var(--fill-2, rgb(247, 248, 250))) !important;
  color: var(--lc-menu-hover-color, #409eff) !important;
}

.lc-el-menu :deep(.el-menu-item.is-active),
.lc-el-menu :deep(.el-sub-menu.is-active > .el-sub-menu__title) {
  background-color: var(--lc-menu-active-bg, #ecf5ff);
}

/*
 * 20260914-chenweihua-指示条开：关掉 Element 水平菜单默认选中底边，避免与自定义指示条重叠
 * 指示条关：显式恢复默认底边
 */
.lc-el-menu.lc-indicator-on.lc-el-menu--top :deep(.el-menu-item.is-active),
.lc-el-menu.lc-indicator-on.lc-el-menu--top :deep(.el-sub-menu.is-active .el-sub-menu__title),
.lc-el-menu.lc-indicator-on.lc-el-menu--top :deep(.el-sub-menu.is-active > .el-sub-menu__title) {
  border-bottom: none !important;
}

.lc-el-menu.lc-indicator-off.lc-el-menu--top :deep(.el-menu-item.is-active),
.lc-el-menu.lc-indicator-off.lc-el-menu--top :deep(.el-sub-menu.is-active > .el-sub-menu__title) {
  border-bottom: 2px solid var(--el-menu-active-color, var(--lc-menu-indicator, #409eff)) !important;
}

/* 指示条：粗条 */
.lc-indicator--bar :deep(.el-menu-item.is-active)::before,
.lc-indicator--bar :deep(.el-sub-menu.is-active > .el-sub-menu__title)::before {
  content: '';
  position: absolute;
  left: 0;
  top: 20%;
  bottom: 20%;
  width: 4px;
  border-radius: 0 2px 2px 0;
  background: var(--lc-menu-indicator, #409eff);
}

/* 指示条：细线 */
.lc-indicator--line :deep(.el-menu-item.is-active)::before,
.lc-indicator--line :deep(.el-sub-menu.is-active > .el-sub-menu__title)::before {
  content: '';
  position: absolute;
  left: 0;
  top: 15%;
  bottom: 15%;
  width: 2px;
  background: var(--lc-menu-indicator, #409eff);
}

/* 指示条：圆点 */
.lc-indicator--dot :deep(.el-menu-item.is-active)::before,
.lc-indicator--dot :deep(.el-sub-menu.is-active > .el-sub-menu__title)::before {
  content: '';
  position: absolute;
  left: 8px;
  top: 50%;
  width: 6px;
  height: 6px;
  margin-top: -3px;
  border-radius: 50%;
  background: var(--lc-menu-indicator, #409eff);
}

.lc-indicator--dot :deep(.el-menu-item.is-active),
.lc-indicator--dot :deep(.el-sub-menu.is-active > .el-sub-menu__title) {
  padding-left: 28px;
}

/* 指示条：圆角条 */
.lc-indicator--pill :deep(.el-menu-item.is-active)::before,
.lc-indicator--pill :deep(.el-sub-menu.is-active > .el-sub-menu__title)::before {
  content: '';
  position: absolute;
  left: 6px;
  top: 22%;
  bottom: 22%;
  width: 4px;
  border-radius: 4px;
  background: var(--lc-menu-indicator, #409eff);
}

.lc-indicator--pill :deep(.el-menu-item.is-active),
.lc-indicator--pill :deep(.el-sub-menu.is-active > .el-sub-menu__title) {
  padding-left: 22px;
}

/* 指示条：底边线（水平菜单更合适） */
.lc-indicator--underline :deep(.el-menu-item.is-active)::after,
.lc-indicator--underline :deep(.el-sub-menu.is-active > .el-sub-menu__title)::after {
  content: '';
  position: absolute;
  left: 12%;
  right: 12%;
  bottom: 0;
  height: 3px;
  border-radius: 2px 2px 0 0;
  background: var(--lc-menu-indicator, #409eff);
}

.lc-el-menu--top {
  border-bottom: none;
}

.lc-footer {
  border-top: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
}

.lc-footer-link {
  color: #409eff;
  text-decoration: none;
}

.lc-footer-link:hover {
  text-decoration: underline;
}

.lc-main {
  /* 20260914-chenweihua-边距/背景均用变量 + !important，设置即时生效 */
  padding: var(--lc-main-pad-t, 0px) var(--lc-main-pad-r, 0px) var(--lc-main-pad-b, 0px) var(--lc-main-pad-l, 0px) !important;
  position: relative;
  background: var(--lc-region-bg, transparent) !important;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  box-sizing: border-box;
}

.lc-iframe {
  width: 100%;
  /* 禁止 height:100% 盖住父级 padding */
  flex: 1;
  min-height: 0;
  height: auto;
  border: 0;
  display: block;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: var(--lc-main-radius, 0px);
  overflow: hidden;
}

/* 20260915-chenweihua-站内路由嵌入：按菜单项 key 重挂，切菜单不残留上一页 */
.lc-embed {
  width: 100%;
  flex: 1;
  min-height: 0;
  height: auto;
  overflow: auto;
  background: rgb(var(--container-bg-color, 255 255 255));
  box-sizing: border-box;
  border-radius: var(--lc-main-radius, 0px);
  line-height: normal;
}

.lc-main > .lc-empty {
  border-radius: var(--lc-main-radius, 0px);
}

.lc-empty {
  width: 100%;
  height: 100%;
  min-height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-3, rgb(136, 136, 136));
  font-size: 13px;
  padding: 8px;
  box-sizing: border-box;
}
</style>
