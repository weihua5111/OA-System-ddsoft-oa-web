<!--
  20261006-chenweihua
  LayoutContainerViewer — 布局容器（Studio 重写版）
  相对 design 侧 1051 行超大文件的改进：
  1. config 合并一次完成，嵌套对象逐层浅合并，不互相覆盖
  2. 菜单树构建复用 studio utils/biz/menuTree（过滤 isShow、parentId 建树、排序）
  3. 多级子菜单纯 div 递归渲染（侧栏内联展开 / 顶栏浮层），不使用 el-menu
  4. 用户信息区独立组件 LayoutNavUser（含退出），零元素依赖
  5. 菜单配色通过 CSS 变量注入，根元素一次绑定，无 v-bind 求值歧义
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * LayoutContainerViewer — 布局容器
 * 配置合并一次完成；菜单树带竞态防护加载；纯事件驱动打开主区，不做路由跳转。
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { request } from '@/service/request';
import { useGuard } from '../../../composables/biz/useFetchGuard';
import { type StudioMenuNode, buildMenuTree, extractMenuList, firstLeaf, pathToId } from '../../../utils/biz/menuTree';
import LayoutMenuTree from './LayoutMenuTree.vue';
import LayoutNavUser from './LayoutNavUser.vue';

interface NavMenuConfig {
  showBrand: boolean;
  brandTitle: string;
  brandLogoUrl?: string;
  brandTitleFontSize?: number;
  itemHeight?: number;
  itemGap?: number;
  fontSize?: number;
  iconSize?: number;
  fontWeight?: number;
  activeBackgroundColor?: string;
  activeTextColor?: string;
  hoverBackgroundColor?: string;
  hoverTextColor?: string;
  borderRadius?: number;
  visibleCount?: number;
  topMenuAlign?: 'left' | 'center';
  defaultActive?: string;
  /** 选中指示条样式：none / bar / line / dot / underline */
  indicatorStyle?: 'none' | 'bar' | 'line' | 'dot' | 'underline';
  indicatorColor?: string;
  /** 顶栏浮层触发方式 */
  menuTrigger?: 'hover' | 'click';
  /** 同层互斥展开 */
  uniqueOpened?: boolean;
  /** 浮层背景色 */
  popupBackgroundColor?: string;
  /** 显示用户信息区 */
  showUserAvatar?: boolean;
}

interface BgConfig {
  type?: string;
  color?: string;
  [key: string]: unknown;
}

interface PaddingConfig {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

interface LayoutConfig {
  menuLayout?: 'left' | 'top';
  menuId?: string;
  navMenu?: NavMenuConfig;
  /** 顶栏高度（如 '60px' 或 60） */
  headerHeight?: string | number;
  /** 侧栏宽度（如 '200px' 或 200） */
  asideWidth?: string | number;
  /** 底栏高度（如 '60px' 或 60） */
  footerHeight?: string | number;
  /** 区域排列方向 */
  direction?: 'vertical' | 'horizontal';
  /** 主内容打开方式 */
  mainOpenMode?: 'auto' | 'iframe' | 'designPage';
  /** 各区域显隐 */
  showHeader?: boolean;
  showAside?: boolean;
  showFooter?: boolean;
  /** 区域背景 */
  headerBackground?: BgConfig;
  asideBackground?: BgConfig;
  mainBackground?: BgConfig;
  footerBackground?: BgConfig;
  /** 主区内边距 */
  mainPadding?: PaddingConfig;
  /** 主区圆角 */
  mainBorderRadius?: number;
  /** 底栏文本与链接 */
  footerText?: string;
  footerUrl?: string;
  [key: string]: unknown;
}

const props = withDefaults(
  defineProps<{
    config: LayoutConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 800, height: 600 }
);

/* 配置合并（一次完成，嵌套逐层浅合并） */
const defaultNavMenu: NavMenuConfig = {
  showBrand: true,
  brandTitle: '统一门户',
  brandTitleFontSize: 16,
  /** 20261216-chenweihua：44 → 32，与【菜单】组件的默认行高统一（设置面板仍可自定义 28~80） */
  itemHeight: 32,
  itemGap: 4,
  fontSize: 14,
  iconSize: 16,
  fontWeight: 400,
  activeBackgroundColor: '#eff6ff',
  activeTextColor: '#2563eb',
  hoverBackgroundColor: '#f3f4f6',
  hoverTextColor: '#374151',
  borderRadius: 6,
  topMenuAlign: 'left',
  indicatorStyle: 'none',
  indicatorColor: '#2563eb',
  menuTrigger: 'hover',
  uniqueOpened: false,
  popupBackgroundColor: '#ffffff',
  showUserAvatar: false
};

/**
 * 解析尺寸字段：支持数字、数字字符串或带 px 的字符串。
 * 20261009-chenweihua
 */
function resolveSize(v: unknown, fallback: number): number {
  if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? Math.floor(v) : fallback;
  if (typeof v === 'string') {
    const n = Number.parseInt(v.replace(/px/gi, '').trim(), 10);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  }
  return fallback;
}

const cfg = computed<LayoutConfig>(() => {
  const src = props.config || ({} as LayoutConfig);
  return {
    ...src,
    menuLayout: src.menuLayout === 'top' ? 'top' : 'left',
    navMenu: { ...defaultNavMenu, ...(src.navMenu || {}) },
    headerHeight: resolveSize(src.headerHeight, 60),
    asideWidth: resolveSize(src.asideWidth, 200),
    footerHeight: resolveSize(src.footerHeight, 60),
    direction: src.direction === 'horizontal' ? 'horizontal' : 'vertical',
    mainOpenMode: src.mainOpenMode || 'auto',
    showHeader: src.showHeader !== false,
    showAside: src.showAside !== false,
    showFooter: src.showFooter !== false,
    headerBackground: { color: '#ffffff', ...(src.headerBackground || {}) },
    asideBackground: { color: '#f8fafc', ...(src.asideBackground || {}) },
    mainBackground: { color: '#f1f5f9', ...(src.mainBackground || {}) },
    footerBackground: { color: '#f8fafc', ...(src.footerBackground || {}) },
    mainPadding: { top: 0, right: 0, bottom: 0, left: 0, ...(src.mainPadding || {}) },
    mainBorderRadius: Number(src.mainBorderRadius) > 0 ? Math.floor(Number(src.mainBorderRadius)) : 0,
    footerText: String(src.footerText ?? ''),
    footerUrl: String(src.footerUrl ?? '')
  };
});

const menuLayout = computed(() => cfg.value.menuLayout as 'left' | 'top');
const navMenuConfig = computed(() => cfg.value.navMenu as NavMenuConfig);
const mainPadding = computed(() => cfg.value.mainPadding as PaddingConfig);
const triggerMode = computed(() => (navMenuConfig.value.menuTrigger === 'click' ? 'click' : 'hover'));
const indicatorStyle = computed(() => navMenuConfig.value.indicatorStyle || 'none');

/* 菜单数据 */
const menuTree = ref<StudioMenuNode[]>([]);
const activeId = ref('');
const mainUrl = ref('');
const mainKind = ref<'iframe' | 'embed' | 'empty'>('empty');
const openIds = ref<Set<string>>(new Set());

/** 20261009-chenweihua：根据 mainOpenMode 解析主区打开方式 */
function resolveMainUrl(raw: string, mode: string): { url: string; kind: 'iframe' | 'embed' | 'empty' } {
  const t0 = (raw || '').trim();
  if (!t0) return { url: '', kind: 'empty' };

  // 外链 → iframe
  if (/^https?:\/\//i.test(t0) || t0.startsWith('//')) {
    return { url: t0.startsWith('//') ? `${window.location.protocol}${t0}` : t0, kind: 'iframe' };
  }

  // designPage 模式：纯数字或设计页 id
  if (mode === 'designPage') {
    const id = t0.replace(/\D/g, '');
    return id ? { url: `${window.location.origin}/design/preview/${id}`, kind: 'iframe' } : { url: '', kind: 'empty' };
  }

  // iframe 模式：一律 iframe
  if (mode === 'iframe') {
    const path = t0.startsWith('/') ? t0 : `/${t0}`;
    return { url: `${window.location.origin}${path}`, kind: 'iframe' };
  }

  // auto：站内路径优先尝试同域嵌入（简化版），其余 iframe
  const path = t0.startsWith('/') ? t0 : `/${t0}`;
  return { url: `${window.location.origin}${path}`, kind: 'iframe' };
}
const loading = ref(false);
const guard = useGuard();

/** 是否有可渲染菜单数据 */
const menuReady = computed(() => menuTree.value.length > 0);

/** 菜单 N<=0 全显；否则只显前 N 个一级菜单 */
const visibleMenu = computed(() => {
  const n = Number(navMenuConfig.value.visibleCount);
  const roots = menuTree.value;
  if (!Number.isFinite(n) || n <= 0 || n >= roots.length) return roots;
  return roots.slice(0, Math.floor(n));
});

async function loadMenu() {
  const menuId = (cfg.value.menuId || '').trim();
  if (!menuId) {
    menuTree.value = [];
    mainUrl.value = '';
    activeId.value = '';
    loading.value = false;
    return;
  }
  loading.value = true;
  try {
    const [res, ok] = await guard.run(
      async signal =>
        request<{ menuList?: unknown[] }>({
          // 20261216-chenweihua：与 MenuViewer 同步切到 /fe/sys/menu/getMenuByMenuType（全仓库同源路径）
          url: '/fe/sys/menu/getMenuByMenuType',
          method: 'get',
          // 20261216-chenweihua：与 MenuViewer 同步补 isShow=1（对齐侧栏取数与 MenuSelectorModal）
          params: { type: menuId, isShow: 1 },
          signal
        }) as unknown as { data?: unknown; error?: unknown }
    );
    if (!ok) return;
    // 20261216-chenweihua：同 MenuViewer —— flat-request 的 HTTP 失败不抛异常，
    // 必须显式判 error，并在失败时清空上一个菜单套残留的树，否则切菜单看不到变化。
    if (res?.error || res?.data === null || res?.data === undefined) {
      console.warn('[LayoutContainerViewer] 菜单节点加载失败:', res?.error);
      menuTree.value = [];
      applyDefault([]);
      return;
    }
    const tree = buildMenuTree(extractMenuList(res.data));
    if (tree.length === 0) {
      console.warn('[LayoutContainerViewer] 菜单套无可用节点, menuId =', menuId, res.data);
    }
    menuTree.value = tree;
    applyDefault(tree);
  } catch (err) {
    console.warn('[LayoutContainerViewer] 菜单节点加载异常:', err);
    menuTree.value = [];
    applyDefault([]);
  } finally {
    loading.value = false;
  }
}

/** 默认选中：优先配置的 defaultActive，否则第一叶子；并展开其祖先链 */
function applyDefault(tree: StudioMenuNode[]) {
  const preferred = (navMenuConfig.value.defaultActive || '').trim();
  const target = preferred && pathToId(tree, preferred).length ? preferred : firstLeaf(tree)?.id || '';
  activeId.value = target;

  const path = pathToId(tree, target);
  openIds.value = new Set(path.slice(0, -1));
  mainUrl.value = findUrlById(tree, target);
}

/** 节点自身 url，为空则向下取第一叶子 url */
function findUrlById(nodes: StudioMenuNode[], id: string): string {
  for (const n of nodes) {
    if (n.id === id) {
      if (n.url) return n.url;
      const leaf = firstLeaf(n.children || []);
      return leaf?.url || '';
    }
    if (n.children?.length) {
      const hit = findUrlById(n.children, id);
      if (hit !== undefined) return hit;
    }
  }
  return '';
}

/** 收集 id 及其全部后代 id（用于 hover 离开时整支收起） */
function collectDescendants(nodes: StudioMenuNode[], id: string): string[] {
  for (const n of nodes) {
    if (n.id === id) return [id, ...childrenIds(n.children || [])];
    if (n.children?.length) {
      const hit = collectDescendants(n.children, id);
      if (hit.length) return hit;
    }
  }
  return [];
}

function childrenIds(nodes: StudioMenuNode[]): string[] {
  const ids: string[] = [];
  nodes.forEach(n => {
    ids.push(n.id);
    if (n.children?.length) ids.push(...childrenIds(n.children));
  });
  return ids;
}

/** 展开/收起（vertical 内联 + horizontal click 触发）；uniqueOpened 时同层互斥 */
function toggleNode(id: string) {
  const ids = new Set(openIds.value);
  if (ids.has(id)) {
    ids.delete(id);
    openIds.value = ids;
    return;
  }
  if (navMenuConfig.value.uniqueOpened) {
    const path = pathToId(menuTree.value, id);
    openIds.value = new Set(path);
    return;
  }
  ids.add(id);
  openIds.value = ids;
}

/** hover 浮层：进入展开（互斥时可整体切换），离开收起整支 */
function hoverNode(id: string, entering: boolean) {
  if (!entering) {
    const ids = new Set(openIds.value);
    collectDescendants(menuTree.value, id).forEach(did => ids.delete(did));
    openIds.value = ids;
    return;
  }
  const ids = new Set(openIds.value);
  if (navMenuConfig.value.uniqueOpened) {
    const path = pathToId(menuTree.value, id);
    openIds.value = new Set(path);
    return;
  }
  ids.add(id);
  openIds.value = ids;
}

function selectNode(node: StudioMenuNode) {
  activeId.value = node.id;
  const resolved = resolveMainUrl(
    node.url || firstLeaf(node.children || [])?.url || '',
    cfg.value.mainOpenMode || 'auto'
  );
  mainUrl.value = resolved.url;
  mainKind.value = resolved.kind;
}

watch(() => cfg.value.menuId, loadMenu, { immediate: true });

onBeforeUnmount(() => guard.abort());

/* 样式计算 */
function px(v: unknown, fallback: number): string {
  const n = Number(v);
  return `${Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback}px`;
}

const rootStyle = computed(() => ({
  width: props.width ? `${props.width}px` : '100%',
  height: props.height ? `${props.height}px` : '100%'
}));

/** 20261009-chenweihua：根容器排列方向 */
const rootDirection = computed(() => (cfg.value.direction === 'horizontal' ? 'horizontal' : 'vertical'));

const headerStyle = computed(() => ({
  height: `${cfg.value.headerHeight}px`,
  background: (cfg.value.headerBackground as BgConfig).color || '#ffffff',
  borderBottom: '1px solid #e5e7eb'
}));

const asideStyle = computed(() => ({
  width: `${cfg.value.asideWidth}px`,
  background: (cfg.value.asideBackground as BgConfig).color || '#f8fafc',
  borderRight: '1px solid #e5e7eb'
}));

const mainStyle = computed(() => {
  const p = mainPadding.value;
  const pad = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.floor(Number(v)) : 0);
  return {
    background: (cfg.value.mainBackground as BgConfig).color || '#f1f5f9',
    padding: `${pad(p.top)}px ${pad(p.right)}px ${pad(p.bottom)}px ${pad(p.left)}px`,
    borderRadius: `${cfg.value.mainBorderRadius}px`
  };
});

/** 20261009-chenweihua：底栏样式 */
const footerStyle = computed(() => ({
  height: `${cfg.value.footerHeight}px`,
  background: (cfg.value.footerBackground as BgConfig).color || '#f8fafc',
  borderTop: '1px solid #e5e7eb'
}));

/**
 * 生效的菜单项高度（px）。
 * 20261216-chenweihua：默认 44 → 32（与【菜单】组件的默认档统一），同时抽成一个 computed，
 * 让 CSS 变量 --lc-h 和底部用户区（LayoutNavUser 的「退出系统」下拉项）共用同一个数，
 * 避免出现「菜单行 32、下拉行还是另一套」的两个口径。
 */
const navItemHeightPx = computed(() => {
  const h = Math.round(Number(navMenuConfig.value.itemHeight));
  return Number.isFinite(h) && h > 0 ? h : 32;
});

/** 菜单配色统一走 CSS 变量，根元素一次绑定，避免 v-bind 表达式歧义 */
const navStyle = computed(() => {
  const n = navMenuConfig.value;
  return {
    '--lc-h': px(n.itemHeight, 32),
    '--lc-fs': px(n.fontSize, 14),
    '--lc-is': px(n.iconSize, 16),
    '--lc-fw': String(n.fontWeight ?? 400),
    '--lc-r': px(n.borderRadius, 6),
    '--lc-gap': px(n.itemGap, 4),
    '--lc-active-bg': n.activeBackgroundColor || '#eff6ff',
    '--lc-active-color': n.activeTextColor || '#2563eb',
    '--lc-hover-bg': n.hoverBackgroundColor || '#f3f4f6',
    '--lc-hover-color': n.hoverTextColor || '#374151',
    '--lc-popup-bg': n.popupBackgroundColor || '#ffffff'
  } as Record<string, string>;
});

const menuPlaceholder = computed(() => {
  if (!cfg.value.menuId) return '请在设置中绑定菜单来源';
  if (loading.value) return '菜单加载中…';
  return '菜单无可用项';
});
</script>

<template>
  <div class="lc" :style="rootStyle">
    <!-- 侧栏布局：侧栏 + 主容器（header / main / footer） -->
    <div
      v-if="menuLayout === 'left'"
      class="lc__left"
      :class="{ 'lc__left--horizontal': rootDirection === 'horizontal' }"
    >
      <aside v-if="cfg.showAside" class="lc__aside" :style="asideStyle">
        <div v-if="navMenuConfig.showBrand" class="lc__brand">
          <img v-if="navMenuConfig.brandLogoUrl" :src="navMenuConfig.brandLogoUrl" alt="" />
          <span :style="{ fontSize: px(navMenuConfig.brandTitleFontSize, 16) }">
            {{ navMenuConfig.brandTitle }}
          </span>
        </div>
        <div v-if="menuReady" class="lc__nav" :style="navStyle">
          <LayoutMenuTree
            :items="visibleMenu"
            :active-id="activeId"
            :open-ids="openIds"
            mode="vertical"
            :indicator-style="indicatorStyle"
            :indicator-color="navMenuConfig.indicatorColor"
            @toggle="toggleNode"
            @select="selectNode"
          />
        </div>
        <div v-else class="lc__nav-empty">{{ menuPlaceholder }}</div>
        <LayoutNavUser v-if="navMenuConfig.showUserAvatar" side :item-height="navItemHeightPx" />
      </aside>
      <div class="lc__body">
        <header v-if="cfg.showHeader" class="lc__header" :style="headerStyle" />
        <main class="lc__main" :style="mainStyle">
          <iframe
            v-if="mainKind === 'iframe' && mainUrl"
            :key="`iframe:${activeId}:${mainUrl}`"
            :src="mainUrl"
            class="lc__frame"
          />
          <div v-else class="lc__placeholder">
            <span class="lc__placeholder-icon">▦</span>
            <span>选择菜单项查看对应页面</span>
          </div>
        </main>
        <footer v-if="cfg.showFooter" class="lc__footer" :style="footerStyle">
          <a v-if="cfg.footerUrl" :href="cfg.footerUrl" target="_blank" rel="noopener noreferrer">
            {{ cfg.footerText || cfg.footerUrl }}
          </a>
          <span v-else>{{ cfg.footerText }}</span>
        </footer>
      </div>
    </div>

    <!-- 顶栏布局：header + 主容器（aside / main / footer） -->
    <div v-else class="lc__top">
      <header v-if="cfg.showHeader" class="lc__header" :style="headerStyle">
        <div v-if="navMenuConfig.showBrand" class="lc__brand lc__brand--top">
          <img v-if="navMenuConfig.brandLogoUrl" :src="navMenuConfig.brandLogoUrl" alt="" />
          <span>{{ navMenuConfig.brandTitle }}</span>
        </div>
        <div
          v-if="menuReady"
          class="lc__nav lc__nav--top"
          :class="navMenuConfig.topMenuAlign === 'center' ? 'lc__nav--top-center' : 'lc__nav--top-left'"
          :style="navStyle"
        >
          <LayoutMenuTree
            :items="visibleMenu"
            :active-id="activeId"
            :open-ids="openIds"
            mode="horizontal"
            :trigger="triggerMode"
            :indicator-style="indicatorStyle"
            :indicator-color="navMenuConfig.indicatorColor"
            @toggle="toggleNode"
            @select="selectNode"
            @hover="hoverNode"
          />
        </div>
        <div v-else class="lc__nav-empty lc__nav-empty--row">{{ menuPlaceholder }}</div>
        <LayoutNavUser v-if="navMenuConfig.showUserAvatar" :item-height="navItemHeightPx" />
      </header>
      <div class="lc__body" :class="{ 'lc__body--horizontal': rootDirection === 'horizontal' }">
        <aside v-if="cfg.showAside" class="lc__aside" :style="asideStyle" />
        <main class="lc__main" :style="mainStyle">
          <iframe
            v-if="mainKind === 'iframe' && mainUrl"
            :key="`iframe:${activeId}:${mainUrl}`"
            :src="mainUrl"
            class="lc__frame"
          />
          <div v-else class="lc__placeholder">
            <span class="lc__placeholder-icon">▦</span>
            <span>选择菜单项查看对应页面</span>
          </div>
        </main>
        <footer v-if="cfg.showFooter" class="lc__footer" :style="footerStyle">
          <a v-if="cfg.footerUrl" :href="cfg.footerUrl" target="_blank" rel="noopener noreferrer">
            {{ cfg.footerText || cfg.footerUrl }}
          </a>
          <span v-else>{{ cfg.footerText }}</span>
        </footer>
      </div>
    </div>
  </div>
</template>

<style scoped>
.lc {
  display: flex;
  font-size: 14px;
  color: #1f2937;
  box-sizing: border-box;
}
.lc__top {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
}
.lc__left {
  display: flex;
  flex-direction: row;
  height: 100%;
  width: 100%;
}
/** 20261009-chenweihua：direction=horizontal 时侧栏与主容器并排 */
.lc__left--horizontal {
  flex-direction: row;
}
.lc__body {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  height: 100%;
}
/** 20261009-chenweihua：direction=horizontal 时主容器内部也横向 */
.lc__body--horizontal {
  flex-direction: row;
}
.lc__aside {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.lc__brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 18px 20px;
  font-weight: 600;
  color: #111827;
  white-space: nowrap;
}
.lc__brand img {
  width: 30px;
  height: 30px;
  object-fit: contain;
}
.lc__brand--top {
  padding: 0;
  font-size: 16px;
}
.lc__nav {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: var(--lc-gap, 4px);
  padding: 8px 12px;
  overflow-y: auto;
}
.lc__nav--top {
  flex: 1;
  flex-direction: row;
  align-items: center;
  gap: var(--lc-gap, 4px);
  padding: 0;
  margin-left: 28px;
  overflow: visible;
}
.lc__nav--top-center {
  justify-content: center;
  margin-left: 0;
}
.lc__nav--top-left {
  justify-content: flex-start;
}
.lc__nav-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #9ca3af;
  font-size: 13px;
  padding: 8px 12px;
  box-sizing: border-box;
  text-align: center;
}
.lc__nav-empty--row {
  flex-direction: row;
  justify-content: flex-start;
  padding: 0 20px;
}
.lc__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.lc__frame {
  flex: 1;
  width: 100%;
  border: none;
  background: rgb(var(--container-bg-color, 255 255 255));
}
.lc__placeholder {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: #9ca3af;
  background: #f8fafc;
  border-radius: 8px;
}
.lc__placeholder-icon {
  font-size: 40px;
  line-height: 1;
}
</style>
