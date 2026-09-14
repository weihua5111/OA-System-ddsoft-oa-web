<script lang="ts" setup>
/**
 * 20260914-chenweihua-布局容器运行时：Element Container + NavMenu
 * 菜单数据与 menu-admin/home 同源；复用 menuAdminTree
 */
import { computed, ref, watch } from 'vue';
import { type MenuItem as AdminMenuItem, fetchGetMenuByMenuType } from '@/service/api/system/menu-admin';
import {
  type LayoutContainerConfig,
  defaultLayoutContainerConfig,
  defaultLayoutNavMenuConfig
} from '@/views/design/types/businessContainer';
import { toLayoutBgStyle } from '@/views/design/utils/layoutBackground';
import { buildAdminMenuTree, extractAdminMenuList } from '@/views/design/utils/menuAdminTree';
import LayoutNavMenuTree, { type LayoutNavNode } from './LayoutNavMenuTree.vue';

const props = withDefaults(
  defineProps<{
    config: LayoutContainerConfig;
    width?: number;
    height?: number;
    /**
     * 20260914-chenweihua-是否挂载主区 iframe
     * 编辑态画布传 false（占位），预览/交互态 true
     */
    interactive?: boolean;
  }>(),
  { interactive: true }
);

const config = computed(() => {
  const src = props.config || ({} as LayoutContainerConfig);
  const d = defaultLayoutContainerConfig;
  return {
    ...d,
    ...src,
    navMenu: { ...defaultLayoutNavMenuConfig, ...(src.navMenu || {}) },
    headerBackground: { ...d.headerBackground, ...(src.headerBackground || {}) },
    asideBackground: { ...d.asideBackground, ...(src.asideBackground || {}) },
    mainBackground: { ...d.mainBackground, ...(src.mainBackground || {}) },
    footerBackground: { ...d.footerBackground, ...(src.footerBackground || {}) }
  };
});

const navMenu = computed(() => config.value.navMenu);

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
  const style = navMenu.value.indicatorStyle || 'none';
  return ['lc-el-menu', style !== 'none' ? `lc-indicator--${style}` : ''];
});

const menuTopClassList = computed(() => [...menuClassList.value, 'lc-el-menu--top']);

/** 弹出层独立 class，配合动态 style 标签（teleport 到 body 后仍能吃到颜色） */
const popupClass = `lc-layout-nav-popup-${Math.random().toString(36).slice(2, 9)}`;

const popupStyleText = computed(() => {
  const n = navMenu.value;
  return `
.${popupClass} {
  background-color: ${n.popupBackgroundColor || '#ffffff'} !important;
}
.${popupClass} .el-menu-item,
.${popupClass} .el-sub-menu__title {
  font-size: ${Number(n.fontSize) || 14}px;
  font-weight: ${n.fontWeight ?? 400};
  border-radius: ${Number(n.borderRadius) || 0}px;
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

const headerBgStyle = computed(() => toLayoutBgStyle(config.value.headerBackground));
const asideBgStyle = computed(() => toLayoutBgStyle(config.value.asideBackground));
const mainBgStyle = computed(() => toLayoutBgStyle(config.value.mainBackground));
const footerBgStyle = computed(() => toLayoutBgStyle(config.value.footerBackground));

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
        children
      };
    })
    .filter(n => n.id);
}

function collectTargets(nodes: LayoutNavNode[], map: Record<string, string>) {
  nodes.forEach(n => {
    map[n.id] = n.target;
    if (n.children?.length) collectTargets(n.children, map);
  });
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
 * 20260914-chenweihua：remountMenu 才 bump key；避免无关调用反复拆挂 el-menu。
 */
function applyDefaultActive(preferConfigured = true, remountMenu = false) {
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
  activeTarget.value = (index && map[index]) || first?.target || first?.id || '';
  // el-menu 的 default-active 只在挂载时生效，树重载或配置改默认项时才强制重挂
  if (remountMenu || prev !== index) {
    menuRenderKey.value += 1;
  }
}

/** 20260914-chenweihua：快切 menuId 时丢弃过期响应，避免旧树盖新树 */
let menuLoadSeq = 0;

async function loadMenuTree() {
  const menuId = config.value.menuId;
  const seq = ++menuLoadSeq;
  menuTree.value = [];
  targetById.value = {};
  activeIndex.value = '';
  activeTarget.value = '';
  if (!menuId) return;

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
  activeTarget.value = targetById.value[index] || index;
}

watch(
  () => config.value.menuId,
  () => {
    loadMenuTree();
  },
  { immediate: true }
);

// 20260914-chenweihua-defaultActive 变更时重算高亮并重挂（不重新拉菜单）
watch(
  () => config.value.navMenu.defaultActive,
  () => {
    if (!menuTree.value.length) return;
    applyDefaultActive(true, true);
  }
);

function resolveMainSrc(raw: string, mode: LayoutContainerConfig['mainOpenMode']): string {
  const t = (raw || '').trim();
  if (!t) return '';
  const toDesignPreview = (id: string) => `${window.location.origin}/design/preview?id=${encodeURIComponent(id)}`;
  /** 抽设计页 id：纯数字/无路径片段；非法则空，避免整 URL 塞进 id= */
  const asDesignId = (s: string) => {
    const id = s
      .replace(/^.*[?&]id=/, '')
      .split('&')[0]
      .trim();
    if (!id || id.includes('/') || id.includes('://')) return '';
    return id;
  };

  if (mode === 'iframe') {
    if (/^https?:\/\//i.test(t) || t.startsWith('//')) return t;
    if (t.startsWith('/')) return t;
    if (/^\d+$/.test(t) || (!t.includes('/') && !t.includes('.'))) {
      return toDesignPreview(t);
    }
    return `https://${t}`;
  }
  if (mode === 'designPage') {
    const id = asDesignId(t);
    return id ? toDesignPreview(id) : '';
  }
  if (/^https?:\/\//i.test(t) || t.startsWith('//')) return t;
  if (t.startsWith('/') && !t.startsWith('/design')) return t;
  const id = asDesignId(t);
  return id ? toDesignPreview(id) : '';
}

const mainSrc = computed(() => resolveMainSrc(activeTarget.value, config.value.mainOpenMode));

/** 编辑态不挂 iframe，仅展示占位 */
const showMainIframe = computed(() => props.interactive && Boolean(mainSrc.value));

const menuPlaceholder = computed(() => {
  if (!config.value.menuId) return '请在设置中绑定菜单来源';
  if (menuLoading.value) return '菜单加载中…';
  return '菜单无可用项';
});

const mainPlaceholder = computed(() => {
  if (!props.interactive) {
    return mainSrc.value ? '主区内容（预览中可交互）' : '请绑定菜单来源';
  }
  if (!config.value.menuId) return '请绑定菜单来源';
  if (!activeTarget.value) return '菜单无可用 URL / 页面';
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
        <ElMenu
          v-if="menuReady && menuTree.length"
          :key="`aside-${menuRenderKey}`"
          :class="menuClassList"
          :style="menuExtraStyle"
          :mode="navMenu.mode"
          :collapse="navMenu.collapse"
          :background-color="navMenu.backgroundColor"
          :text-color="navMenu.textColor"
          :active-text-color="navMenu.activeTextColor"
          :default-active="activeIndex"
          :unique-opened="navMenu.uniqueOpened"
          :menu-trigger="navMenu.menuTrigger"
          :collapse-transition="navMenu.collapseTransition"
          :router="navMenu.router"
          @select="onMenuSelect"
        >
          <LayoutNavMenuTree :items="menuTree" :popper-class="popupClass" />
        </ElMenu>
        <div v-else class="lc-empty">{{ menuPlaceholder }}</div>
      </ElAside>
      <ElContainer direction="vertical" class="lc-inner">
        <ElMain class="lc-main" :style="mainBgStyle">
          <iframe v-if="showMainIframe" class="lc-iframe" :src="mainSrc" frameborder="0" title="layout-main" />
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
        <ElMenu
          v-if="menuReady && menuTree.length"
          :key="`header-${menuRenderKey}`"
          :class="menuTopClassList"
          :style="menuExtraStyle"
          :mode="navMenu.mode"
          :collapse="navMenu.collapse"
          :background-color="navMenu.backgroundColor"
          :text-color="navMenu.textColor"
          :active-text-color="navMenu.activeTextColor"
          :default-active="activeIndex"
          :unique-opened="navMenu.uniqueOpened"
          :menu-trigger="navMenu.menuTrigger"
          :collapse-transition="navMenu.collapseTransition"
          :router="navMenu.router"
          @select="onMenuSelect"
        >
          <LayoutNavMenuTree :items="menuTree" :popper-class="popupClass" />
        </ElMenu>
        <div v-else class="lc-empty">{{ menuPlaceholder }}</div>
      </ElHeader>
      <ElMain class="lc-main" :style="mainBgStyle">
        <iframe v-if="showMainIframe" class="lc-iframe" :src="mainSrc" frameborder="0" title="layout-main" />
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
  /* 20260914-chenweihua-去掉硬编码 #fff，type=none 时真正无背景 */
  background: transparent;
  border-color: #ebeef5;
}

.lc-aside {
  border-right: 1px solid #ebeef5;
}

.lc-header {
  border-bottom: 1px solid #ebeef5;
}

.lc-el-menu {
  border-right: none;
  height: 100%;
  width: 100%;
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
  background-color: var(--lc-menu-hover-bg, #f5f7fa) !important;
  color: var(--lc-menu-hover-color, #409eff) !important;
}

.lc-el-menu :deep(.el-menu-item.is-active),
.lc-el-menu :deep(.el-sub-menu.is-active > .el-sub-menu__title) {
  background-color: var(--lc-menu-active-bg, #ecf5ff);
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
  border-top: 1px solid #ebeef5;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: #909399;
}

.lc-footer-link {
  color: #409eff;
  text-decoration: none;
}

.lc-footer-link:hover {
  text-decoration: underline;
}

.lc-main {
  padding: 0 !important;
  position: relative;
  background: transparent;
}

.lc-iframe {
  width: 100%;
  height: 100%;
  border: 0;
  display: block;
  background: #fff;
}

.lc-empty {
  width: 100%;
  height: 100%;
  min-height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #909399;
  font-size: 13px;
  padding: 8px;
  box-sizing: border-box;
}
</style>
