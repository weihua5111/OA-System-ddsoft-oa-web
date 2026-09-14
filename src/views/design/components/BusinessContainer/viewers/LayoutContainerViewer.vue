<script lang="ts" setup>
/**
 * 20260914-chenweihua-布局容器运行时：Element Container + NavMenu
 * 菜单数据与 menu-admin/home 同源（fetchGetMenuByMenuType）
 */
import { computed, ref, watch } from 'vue';
import { type MenuItem as AdminMenuItem, fetchGetMenuByMenuType } from '@/service/api/system/menu-admin';
import {
  type LayoutContainerConfig,
  defaultLayoutContainerConfig,
  defaultLayoutNavMenuConfig
} from '@/views/design/types/businessContainer';
import { toLayoutBgStyle } from '@/views/design/utils/layoutBackground';
import LayoutNavMenuTree, { type LayoutNavNode } from './LayoutNavMenuTree.vue';

const props = defineProps<{
  config: LayoutContainerConfig;
  width?: number;
  height?: number;
}>();

const config = computed(() => {
  const src = props.config || ({} as LayoutContainerConfig);
  const d = defaultLayoutContainerConfig;
  return {
    ...d,
    ...src,
    navMenu: {
      ...defaultLayoutNavMenuConfig,
      ...(src.navMenu || {})
    },
    headerBackground: { ...d.headerBackground, ...(src.headerBackground || {}) },
    asideBackground: { ...d.asideBackground, ...(src.asideBackground || {}) },
    mainBackground: { ...d.mainBackground, ...(src.mainBackground || {}) },
    footerBackground: { ...d.footerBackground, ...(src.footerBackground || {}) }
  };
});

const navMenu = computed(() => config.value.navMenu);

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

function resolveNodeTarget(node: AdminMenuItem): string {
  const href = String(node.href || '').trim();
  const url = String((node as any).url || '').trim();
  const corresponding = String(node.urlCorresponding || '').trim();
  return href || url || corresponding || '';
}

function idOf(node: AdminMenuItem): string {
  return String((node as any).idStr || node.id || (node as any).menuId || '');
}

function parentOf(node: AdminMenuItem): string {
  const raw = (node as any).parentId ?? (node as any).parent?.id ?? null;
  return raw == null || raw === '' ? '0' : String(raw);
}

function isVisible(node: AdminMenuItem): boolean {
  const v = node.isShow as any;
  if (v === undefined || v === null || v === '') return true;
  return String(v) === '1' || Number(v) === 1;
}

/** 平铺 / 嵌套兼容，组装 LayoutNavNode 树 */
function buildNavTree(nodes: AdminMenuItem[]): LayoutNavNode[] {
  const raw = (Array.isArray(nodes) ? nodes : []).filter(Boolean).filter(isVisible);
  if (!raw.length) return [];

  const hasNested = raw.some(n => Array.isArray(n.children) && (n.children?.length || 0) > 0);
  const sortOf = (n: AdminMenuItem) => Number((n as any).sort ?? (n as any).sortOrder ?? 0);

  const toNode = (n: AdminMenuItem, children?: LayoutNavNode[]): LayoutNavNode => ({
    id: idOf(n),
    name: String(n.name || ''),
    target: resolveNodeTarget(n),
    children: children?.length ? children : undefined
  });

  if (hasNested) {
    const walk = (list: AdminMenuItem[]): LayoutNavNode[] =>
      list
        .filter(isVisible)
        .sort((a, b) => sortOf(a) - sortOf(b))
        .map(n => {
          const kids = n.children?.length ? walk(n.children) : undefined;
          return toNode(n, kids);
        })
        .filter(n => n.id);
    return walk(raw);
  }

  const byId = new Map<string, AdminMenuItem>();
  const childrenMap = new Map<string, AdminMenuItem[]>();
  raw.forEach(n => {
    const id = idOf(n);
    if (!id) return;
    byId.set(id, n);
    const pid = parentOf(n);
    const bucket = childrenMap.get(pid) || [];
    bucket.push(n);
    childrenMap.set(pid, bucket);
  });

  const visited = new Set<string>();
  const buildByParent = (pid: string): LayoutNavNode[] => {
    const bucket = (childrenMap.get(pid) || []).slice().sort((a, b) => sortOf(a) - sortOf(b));
    return bucket
      .map(n => {
        const id = idOf(n);
        visited.add(id);
        const children = buildByParent(id);
        return toNode(n, children);
      })
      .filter(n => n.id);
  };

  const roots = raw
    .filter(n => {
      const p = parentOf(n);
      if (p === '0' || p === '1') return true;
      return !byId.has(p);
    })
    .sort((a, b) => sortOf(a) - sortOf(b))
    .map(n => {
      const id = idOf(n);
      visited.add(id);
      return toNode(n, buildByParent(id));
    })
    .filter(n => n.id);

  const orphans = raw
    .filter(n => !visited.has(idOf(n)))
    .sort((a, b) => sortOf(a) - sortOf(b))
    .map(n => toNode(n))
    .filter(n => n.id);

  return [...roots, ...orphans];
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

async function loadMenuTree() {
  const menuId = config.value.menuId;
  menuTree.value = [];
  targetById.value = {};
  activeIndex.value = '';
  activeTarget.value = '';
  if (!menuId) return;

  menuLoading.value = true;
  try {
    const res = await fetchGetMenuByMenuType(String(menuId));
    const payload = (res as any)?.data;
    const list: AdminMenuItem[] = Array.isArray(payload?.menuList)
      ? payload.menuList
      : Array.isArray(payload)
        ? payload
        : [];
    const tree = buildNavTree(list);
    menuTree.value = tree;
    const map: Record<string, string> = {};
    collectTargets(tree, map);
    targetById.value = map;

    const preferred = (config.value.navMenu.defaultActive || '').trim();
    const first = findFirstLeaf(tree);
    const index = preferred && map[preferred] !== undefined ? preferred : first?.id || '';
    activeIndex.value = index;
    activeTarget.value = (index && map[index]) || first?.target || first?.id || '';
  } catch (err) {
    console.error('[LayoutContainer] 加载菜单失败', err);
    menuTree.value = [];
  } finally {
    menuLoading.value = false;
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

function resolveMainSrc(raw: string, mode: LayoutContainerConfig['mainOpenMode']): string {
  const t = (raw || '').trim();
  if (!t) return '';
  const toDesignPreview = (id: string) => `${window.location.origin}/design/preview?id=${encodeURIComponent(id)}`;

  if (mode === 'iframe') {
    if (/^https?:\/\//i.test(t) || t.startsWith('//')) return t;
    if (t.startsWith('/')) return t;
    // 纯数字 / 无协议无路径：按设计页 id 仍走 iframe（避免相对路径 404）
    if (/^\d+$/.test(t) || (!t.includes('/') && !t.includes('.'))) {
      return toDesignPreview(t);
    }
    return `https://${t}`;
  }
  if (mode === 'designPage') {
    const id = t.replace(/^.*[?&]id=/, '').split('&')[0] || t;
    return toDesignPreview(id);
  }
  // auto
  if (/^https?:\/\//i.test(t) || t.startsWith('//')) return t;
  if (t.startsWith('/') && !t.startsWith('/design')) return t;
  const id = t.replace(/^.*[?&]id=/, '').split('&')[0] || t;
  return toDesignPreview(id);
}

const mainSrc = computed(() => resolveMainSrc(activeTarget.value, config.value.mainOpenMode));

const menuPlaceholder = computed(() => {
  if (!config.value.menuId) return '请在设置中绑定菜单来源';
  if (menuLoading.value) return '菜单加载中…';
  return '菜单无可用项';
});

const mainPlaceholder = computed(() => {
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
    <ElContainer
      v-if="config.menuLayout === 'left'"
      class="lc-root"
      :direction="config.direction === 'vertical' ? 'vertical' : 'horizontal'"
    >
      <ElAside v-if="config.showAside" :width="config.asideWidth" class="lc-aside" :style="asideBgStyle">
        <ElMenu
          v-if="menuReady && menuTree.length"
          class="lc-el-menu"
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
          <LayoutNavMenuTree :items="menuTree" />
        </ElMenu>
        <div v-else class="lc-empty">{{ menuPlaceholder }}</div>
      </ElAside>
      <ElContainer direction="vertical" class="lc-inner">
        <ElMain class="lc-main" :style="mainBgStyle">
          <iframe v-if="mainSrc" class="lc-iframe" :src="mainSrc" frameborder="0" title="layout-main" />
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

    <ElContainer v-else class="lc-root" :direction="config.direction === 'horizontal' ? 'horizontal' : 'vertical'">
      <ElHeader v-if="config.showHeader" :height="config.headerHeight" class="lc-header" :style="headerBgStyle">
        <ElMenu
          v-if="menuReady && menuTree.length"
          class="lc-el-menu lc-el-menu--top"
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
          <LayoutNavMenuTree :items="menuTree" />
        </ElMenu>
        <div v-else class="lc-empty">{{ menuPlaceholder }}</div>
      </ElHeader>
      <ElMain class="lc-main" :style="mainBgStyle">
        <iframe v-if="mainSrc" class="lc-iframe" :src="mainSrc" frameborder="0" title="layout-main" />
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
  background: #fff;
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
  background: #fff;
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
  background: #f5f7fa;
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
