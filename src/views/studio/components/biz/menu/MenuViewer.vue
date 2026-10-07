<!--
  20261006-chenweihua
  MenuViewer — 菜单组件（TopMenu / LeftMenu 双形态，对齐 design 版）
  1. 绑定 menuId 时从后端 /menu/getMenuByMenuType 加载多级菜单树（带竞态防护）
  2. 未绑定 menuId 时回退使用静态 items，保证原有用法不回退
  3. 多级菜单纯 div 递归渲染：left 内联展开 / top 浮层展开（复用 LayoutMenuTree）
  4. 用户信息区（头像/姓名/退出）沿用 LayoutNavUser，顶层直接复用
  5. 本地搜索实时过滤菜单项
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * MenuViewer — 菜单组件双形态
 * 数据源优先级：config.menuId（后端树） > config.items（静态）
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { request } from '@/service/request';
import { useGuard } from '../../../composables/biz/useFetchGuard';
import { type StudioMenuNode, buildMenuTree, extractMenuList, pathToId } from '../../../utils/biz/menuTree';
import LayoutMenuTree from '../layoutContainer/LayoutMenuTree.vue';
import LayoutNavUser from '../layoutContainer/LayoutNavUser.vue';
import type { MenuConfig, MenuItem } from '../../../types/business';

interface Props {
  config: MenuConfig;
  width?: number;
  height?: number;
}

const props = withDefaults(defineProps<Props>(), {
  width: 200,
  height: 400
});

const mode = computed(() => (props.config.mode === 'top' ? 'top' : 'left'));
const showAvatar = computed(() => props.config.showAvatar === true);
const showSearch = computed(() => props.config.showSearch === true);

/* ---------------- 菜单数据 ---------------- */
const menuTree = ref<StudioMenuNode[]>([]);
const activeId = ref('');
const openIds = ref<Set<string>>(new Set());
const keyword = ref('');
const loading = ref(false);
const guard = useGuard();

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

async function loadMenu() {
  const menuId = (props.config.menuId || '').trim();
  if (!menuId) {
    menuTree.value = itemsToNodes(props.config.items);
    if (!menuTree.value.length) {
      activeId.value = '';
      openIds.value = new Set();
    } else {
      const first = menuTree.value[0];
      activeId.value = first.id;
      openIds.value = new Set(first.children?.length ? [first.id] : []);
    }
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
  const first = tree[0];
  if (first) {
    const path = pathToId(tree, first.id);
    activeId.value = first.id;
    openIds.value = new Set(path.slice(0, -1));
  } else {
    activeId.value = '';
    openIds.value = new Set();
  }
}

/* ---------------- 交互 ---------------- */
function toggleNode(id: string) {
  const ids = new Set(openIds.value);
  if (ids.has(id)) ids.delete(id);
  else ids.add(id);
  openIds.value = ids;
}

/** top 模式 hover 展开/收起（与 LayoutContainerViewer 一致） */
function hoverNode(id: string, entering: boolean) {
  const ids = new Set(openIds.value);
  if (entering) ids.add(id);
  else ids.delete(id);
  openIds.value = ids;
}

function selectNode(node: StudioMenuNode) {
  activeId.value = node.id;
  if (node.url) {
    window.open(node.url, '_blank');
  }
}

/** 本地搜索：按名称匹配并保留祖先链 */
const filteredTree = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return menuTree.value;
  const match = (nodes: StudioMenuNode[]): StudioMenuNode[] => {
    const out: StudioMenuNode[] = [];
    for (const n of nodes) {
      const hit = n.name.toLowerCase().includes(kw);
      const children = n.children?.length ? match(n.children) : [];
      if (hit || children.length) {
        out.push({ ...n, children: children.length ? children : undefined });
      }
    }
    return out;
  };
  return match(menuTree.value);
});

watch(() => [props.config.menuId, props.config.items] as const, loadMenu, { immediate: true });
onBeforeUnmount(() => guard.abort());
</script>

<template>
  <div class="menu-viewer" :class="`menu-viewer--${mode}`" :style="{ width: width + 'px', height: height + 'px' }">
    <!-- 左侧布局 -->
    <div v-if="mode === 'left'" class="menu-viewer__aside">
      <div v-if="showSearch" class="menu-viewer__search">
        <input v-model="keyword" type="text" class="menu-viewer__search-input" placeholder="搜索菜单" />
        <span class="menu-viewer__search-icon" aria-hidden="true">⌕</span>
      </div>
      <div class="menu-viewer__tree">
        <div v-if="loading" class="menu-viewer__empty">菜单加载中…</div>
        <div v-else-if="!filteredTree.length" class="menu-viewer__empty">暂无菜单数据</div>
        <LayoutMenuTree
          v-else
          :items="filteredTree"
          :active-id="activeId"
          :open-ids="openIds"
          mode="vertical"
          @toggle="toggleNode"
          @select="selectNode"
        />
      </div>
      <LayoutNavUser v-if="showAvatar" side class="menu-viewer__user" />
    </div>

    <!-- 顶部布局 -->
    <div v-else class="menu-viewer__top">
      <div v-if="showSearch" class="menu-viewer__search menu-viewer__search--top">
        <input v-model="keyword" type="text" class="menu-viewer__search-input" placeholder="搜索菜单" />
        <span class="menu-viewer__search-icon" aria-hidden="true">⌕</span>
      </div>
      <nav class="menu-viewer__nav">
        <div v-if="loading" class="menu-viewer__empty menu-viewer__empty--row">菜单加载中…</div>
        <div v-else-if="!filteredTree.length" class="menu-viewer__empty menu-viewer__empty--row">暂无菜单数据</div>
        <LayoutMenuTree
          v-else
          :items="filteredTree"
          :active-id="activeId"
          :open-ids="openIds"
          mode="horizontal"
          @toggle="toggleNode"
          @hover="hoverNode"
          @select="selectNode"
        />
      </nav>
      <LayoutNavUser v-if="showAvatar" class="menu-viewer__user" />
    </div>
  </div>
</template>

<style scoped>
.menu-viewer {
  width: 100%;
  height: 100%;
  background: #ffffff;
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

/* ---------- 顶部布局 ---------- */
.menu-viewer__top {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 48px;
  padding: 0 16px;
  border-bottom: 1px solid #e5e7eb;
  box-sizing: border-box;
  flex-shrink: 0;
}
.menu-viewer__nav {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
}

/* ---------- 左侧布局 ---------- */
.menu-viewer__aside {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-width: 0;
}
.menu-viewer__tree {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 8px;
  box-sizing: border-box;
}

/* ---------- 搜索 ---------- */
.menu-viewer__search {
  position: relative;
  flex-shrink: 0;
  padding: 10px;
  border-bottom: 1px solid #f1f5f9;
}
.menu-viewer__search--top {
  padding: 0;
  border-bottom: 0;
  width: 200px;
}
.menu-viewer__search-input {
  width: 100%;
  height: 32px;
  padding: 0 10px 0 30px;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  font-size: 13px;
  color: #374151;
  background: #f8fafc;
  box-sizing: border-box;
  outline: none;
  transition: border-color 0.15s;
}
.menu-viewer__search-input:focus {
  border-color: #2563eb;
  background: #fff;
}
.menu-viewer__search-icon {
  position: absolute;
  left: 20px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 14px;
  color: #9ca3af;
  pointer-events: none;
}
.menu-viewer__search--top .menu-viewer__search-icon {
  left: 10px;
}

/* ---------- 用户区 ---------- */
.menu-viewer__user {
  flex-shrink: 0;
}

/* ---------- 空态 ---------- */
.menu-viewer__empty {
  padding: 24px 8px;
  font-size: 13px;
  color: #9ca3af;
  text-align: center;
}
.menu-viewer__empty--row {
  padding: 0;
}
</style>
