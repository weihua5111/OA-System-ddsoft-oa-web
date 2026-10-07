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
  headerBackground?: BgConfig;
  asideBackground?: BgConfig;
  mainBackground?: BgConfig;
  mainPadding?: PaddingConfig;
  mainBorderRadius?: number;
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

/* ---------------- 配置合并（一次完成，嵌套逐层浅合并） ---------------- */
const defaultNavMenu: NavMenuConfig = {
  showBrand: true,
  brandTitle: '统一门户',
  brandTitleFontSize: 16,
  itemHeight: 44,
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

const cfg = computed<LayoutConfig>(() => {
  const src = props.config || ({} as LayoutConfig);
  return {
    ...src,
    menuLayout: src.menuLayout === 'top' ? 'top' : 'left',
    navMenu: { ...defaultNavMenu, ...(src.navMenu || {}) },
    headerBackground: { color: '#ffffff', ...(src.headerBackground || {}) },
    asideBackground: { color: '#f8fafc', ...(src.asideBackground || {}) },
    mainBackground: { color: '#f1f5f9', ...(src.mainBackground || {}) },
    mainPadding: { top: 0, right: 0, bottom: 0, left: 0, ...(src.mainPadding || {}) },
    mainBorderRadius: Number(src.mainBorderRadius) > 0 ? Math.floor(Number(src.mainBorderRadius)) : 0
  };
});

const menuLayout = computed(() => cfg.value.menuLayout as 'left' | 'top');
const navMenuConfig = computed(() => cfg.value.navMenu as NavMenuConfig);
const mainPadding = computed(() => cfg.value.mainPadding as PaddingConfig);
const triggerMode = computed(() => (navMenuConfig.value.menuTrigger === 'click' ? 'click' : 'hover'));
const indicatorStyle = computed(() => navMenuConfig.value.indicatorStyle || 'none');

/* ---------------- 菜单数据 ---------------- */
const menuTree = ref<StudioMenuNode[]>([]);
const activeId = ref('');
const mainUrl = ref('');
const openIds = ref<Set<string>>(new Set());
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
  const [res, ok] = await guard.run(async signal =>
    request<unknown>({
      url: '/menu/getMenuByMenuType',
      method: 'get',
      params: { type: menuId },
      signal
    })
  );
  loading.value = false;
  if (!ok || res === null || res === undefined) return;

  const tree = buildMenuTree(extractMenuList((res as any)?.data ?? res));
  menuTree.value = tree;
  applyDefault(tree);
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
  mainUrl.value = node.url || firstLeaf(node.children || [])?.url || '';
}

watch(() => cfg.value.menuId, loadMenu, { immediate: true });

onBeforeUnmount(() => guard.abort());

/* ---------------- 样式计算 ---------------- */
function px(v: unknown, fallback: number): string {
  const n = Number(v);
  return `${Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback}px`;
}
function fontSizePx(v: unknown, fallback: number): string {
  return px(v, fallback);
}

const rootStyle = computed(() => ({
  width: props.width ? `${props.width}px` : '100%',
  height: props.height ? `${props.height}px` : '100%'
}));

const headerStyle = computed(() => ({
  background: (cfg.value.headerBackground as BgConfig).color || '#ffffff',
  borderBottom: '1px solid #e5e7eb'
}));

const asideStyle = computed(() => ({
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

/** 菜单配色统一走 CSS 变量，根元素一次绑定，避免 v-bind 表达式歧义 */
const navStyle = computed(() => {
  const n = navMenuConfig.value;
  return {
    '--lc-h': px(n.itemHeight, 44),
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
    <!-- 侧栏布局 -->
    <div v-if="menuLayout === 'left'" class="lc__left">
      <aside class="lc__aside" :style="asideStyle">
        <div v-if="navMenuConfig.showBrand" class="lc__brand">
          <img v-if="navMenuConfig.brandLogoUrl" :src="navMenuConfig.brandLogoUrl" alt="" />
          <span :style="{ fontSize: fontSizePx(navMenuConfig.brandTitleFontSize, 16) }">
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
        <LayoutNavUser v-if="navMenuConfig.showUserAvatar" side />
      </aside>
      <main class="lc__main" :style="mainStyle">
        <iframe v-if="mainUrl" :key="activeId" :src="mainUrl" class="lc__frame" />
        <div v-else class="lc__placeholder">
          <span class="lc__placeholder-icon">▦</span>
          <span>选择菜单项查看对应页面</span>
        </div>
      </main>
    </div>

    <!-- 顶栏布局 -->
    <div v-else class="lc__top">
      <header class="lc__header" :style="headerStyle">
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
        <LayoutNavUser v-if="navMenuConfig.showUserAvatar" />
      </header>
      <main class="lc__main" :style="mainStyle">
        <iframe v-if="mainUrl" :key="activeId" :src="mainUrl" class="lc__frame" />
        <div v-else class="lc__placeholder">
          <span class="lc__placeholder-icon">▦</span>
          <span>选择菜单项查看对应页面</span>
        </div>
      </main>
    </div>
  </div>
</template>

<style scoped>
.lc {
  display: flex;
  border-radius: 8px;
  background: #fff;
  font-size: 14px;
  color: #1f2937;
  box-sizing: border-box;
}
.lc__top {
  flex-direction: column;
  height: 100%;
  width: 100%;
}
.lc__left {
  display: flex;
  height: 100%;
  width: 100%;
}
.lc__aside {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  width: 208px;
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
  background: #fff;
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
