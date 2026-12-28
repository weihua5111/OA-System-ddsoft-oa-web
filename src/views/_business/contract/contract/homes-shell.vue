<script setup lang="ts">
/**
 * 20261116-chenweihua：合同工作台独立访问外壳（/oa/contract/homes）。
 *
 * 背景：合同工作台（/oa/contract/home）挂在 layout.base 下，地址栏直接访问/新窗口打开时
 * 系统框架整体隐藏，页面左侧没有任何导航；本文件按 /okr/dashboards 与 /exam 外壳同款做法，
 * 自带左侧菜单 + 右侧子路由内容区，菜单切换的页面直接在外壳内渲染。
 *
 * 依赖：vue-router。被依赖：routes/index.ts 的 oa-contract-homes 父路由（3 个子路由）。
 * 约束：菜单路径必须与路由表里的 /oa/contract/homes/* 一一对应；只做跳转，不改业务页逻辑。
 */
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import SidebarCollapseToggle from '@/components/common/sidebar-collapse-toggle.vue';

interface NavItem {
  /** 外壳内的子路由路径（/oa/contract/homes/*） */
  path: string;
  /** 菜单文案 */
  label: string;
  /** 图标键，对应下方 icons 表 */
  icon: string;
}

const route = useRoute();
const router = useRouter();

/** 20261228-chenweihua：左侧栏整体收起/展开（默认展开，仅当前页内存态） */
const sideCollapsed = ref(false);

/**
 * 菜单只放合同模块的独立页面：
 * 详情（detail/:id）、合同计划（plan/:id）依赖必填参数，属于二级入口，不放入菜单。
 */
const navItems: NavItem[] = [
  { path: '/oa/contract/homes/home', label: '合同工作台', icon: 'grid' },
  { path: '/oa/contract/homes/list', label: '合同列表', icon: 'list' },
  { path: '/oa/contract/homes/add', label: '新建合同', icon: 'plus' }
];

/** 当前子路由高亮：访问外壳根地址时视为「合同工作台」激活（路由表会重定向到子路由） */
function isActive(path: string): boolean {
  if (path === '/oa/contract/homes/home') {
    return route.path === '/oa/contract/homes' || route.path === '/oa/contract/homes/home';
  }
  return route.path === path;
}

function go(path: string): void {
  router.push(path);
}

/** 20261228-chenweihua：顶栏面包屑当前页标题（跟随高亮菜单项，找不到时回退模块名） */
const currentTitle = computed(() => navItems.find(it => isActive(it.path))?.label ?? '合同工作台');

/** 图标路径（feather 风格线性图标，统一 stroke 绘制，避免为几个图标引图标库） */
const icons: Record<string, string> = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  plus: 'M12 5v14M5 12h14'
};
</script>

<template>
  <div class="ct-standalone" :class="{ 'ct-standalone--side-collapsed': sideCollapsed }">
    <aside class="ct-side" :class="{ 'is-collapsed': sideCollapsed }">
      <div class="brand">
        <div class="brand-mark">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8" />
          </svg>
        </div>
        <div class="brand-text">
          <strong>合同工作台</strong>
          <span>Contract Workbench</span>
        </div>
      </div>

      <nav class="nav">
        <div class="nav-title">合同管理</div>
        <button
          v-for="it in navItems"
          :key="it.path"
          class="nav-item"
          :class="{ active: isActive(it.path) }"
          @click="go(it.path)"
        >
          <svg
            class="nav-ico"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path :d="icons[it.icon]" />
          </svg>
          <span class="nav-label">{{ it.label }}</span>
        </button>
      </nav>

      <div class="side-foot">独立访问模式 · 菜单内容在右侧切换</div>
    </aside>

    <main class="ct-main">
      <!-- 20261228-chenweihua：参考 /audit/workspace，收起/展开按钮内联置于顶栏面包屑左侧；收起后侧栏不占列 -->
      <header class="ct-top">
        <SidebarCollapseToggle
          inline
          :collapsed="sideCollapsed"
          label="合同工作台导航"
          @toggle="sideCollapsed = !sideCollapsed"
        />
        <div class="crumb">
          <span class="crumb-root">合同工作台</span>
          <span class="crumb-sep" aria-hidden="true">/</span>
          <span class="crumb-cur" aria-current="page">{{ currentTitle }}</span>
        </div>
      </header>
      <div class="ct-body">
        <!-- 子路由内容区：菜单切换的合同页面都在这里渲染，不跳出外壳 -->
        <RouterView />
      </div>
    </main>
  </div>
</template>

<style scoped>
/* 主题变量别名：全部映射 :root 令牌，明暗主题联动（与 okr-dashboards / exam-shell 同一手法） */
.ct-standalone {
  --ct-shell-primary: rgb(var(--primary-color));
  --ct-shell-primary-soft: rgb(var(--primary-color) / 0.12);
  --ct-shell-surface: rgb(var(--container-bg-color));
  --ct-shell-text: rgb(var(--base-text-color));
  --ct-shell-text-2: rgb(var(--base-text-color) / 0.72);
  --ct-shell-faint: rgb(var(--base-text-color) / 0.38);
  --ct-shell-border: rgb(var(--base-text-color) / 0.08);
  --ct-shell-fill: rgb(var(--base-text-color) / 0.045);

  display: flex;
  flex-direction: row;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  box-sizing: border-box;
  padding: 12px;
  color: var(--ct-shell-text);
  /* 外壳挂在顶层路由（不经 layout.base / blank），页面底色与系统布局保持一致 */
  background: rgb(var(--layout-bg-color));
}
.ct-side {
  position: relative;
  z-index: 5;
  width: 216px;
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  background: var(--ct-shell-surface);
  border: 1px solid var(--ct-shell-border);
  border-radius: 6px;
  margin-right: 12px;
}
/* 20261228-chenweihua：收起后侧栏完全隐藏、不占列；收起/展开按钮在顶栏面包屑左侧内联显示 */
.ct-side.is-collapsed {
  display: none;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px;
  border-bottom: 1px solid var(--ct-shell-border);
}
.brand-mark {
  width: 36px;
  height: 36px;
  border-radius: 6px;
  background: var(--ct-shell-primary-soft);
  color: var(--ct-shell-primary);
  display: grid;
  place-items: center;
  flex: 0 0 auto;
}
.brand-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.brand-text strong {
  font-size: 14px;
  font-weight: 600;
  color: var(--ct-shell-text);
  white-space: nowrap;
}
.brand-text span {
  font-size: 11px;
  color: var(--ct-shell-faint);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.nav {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
}
.nav-title {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--ct-shell-faint);
  padding: 6px 10px;
}
.nav-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ct-shell-text-2);
  font-size: 13px;
  cursor: pointer;
  transition:
    background 0.15s ease,
    color 0.15s ease;
  text-align: left;
}
.nav-item:hover {
  background: var(--ct-shell-fill);
}
.nav-item.active {
  background: var(--ct-shell-primary-soft);
  color: var(--ct-shell-primary);
  font-weight: 500;
}
.nav-ico {
  width: 16px;
  height: 16px;
  flex: 0 0 auto;
}
.nav-label {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.side-foot {
  padding: 12px 16px;
  border-top: 1px solid var(--ct-shell-border);
  font-size: 11px;
  color: var(--ct-shell-faint);
}
.ct-main {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0;
}
/* 20261228-chenweihua：顶栏（内联收起按钮 + 面包屑），样式对齐其他独立子系统顶栏 */
.ct-top {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 8px 12px;
  background: var(--ct-shell-surface);
  border-bottom: 1px solid var(--ct-shell-border);
}
.crumb {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  color: var(--ct-shell-text-2);
  white-space: nowrap;
}
.crumb-root,
.crumb-sep {
  flex: 0 0 auto;
}
.crumb-cur {
  min-width: 0;
  overflow: hidden;
  color: var(--ct-shell-text);
  font-weight: 600;
  text-overflow: ellipsis;
}
/* 20261228-chenweihua：子路由内容滚动区（原 .ct-main 的四周留白与滚动能力迁到此容器） */
.ct-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px;
}
/* 20261228-chenweihua：侧栏收起后主内容左右贴边、无左右留白；展开态保持原样 */
/* 20261228-chenweihua：侧栏收起后保留外壳默认四周边距，使左右间距与上下间距一致；仅内容区去掉额外左右内边距 */
.ct-standalone--side-collapsed .ct-body {
  margin-left: 0;
  margin-right: 0;
  padding-left: 0;
  padding-right: 0;
}
</style>
