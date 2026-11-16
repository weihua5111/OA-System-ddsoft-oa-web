<script setup lang="ts">
/**
 * 20261117-chenweihua：流程管理独立访问外壳（/workflow/workflow/starts）。
 *
 * 背景：/workflow/workflow/start 挂在 layout.base 下，地址栏直接访问/新窗口打开时
 * 系统框架整体隐藏，页面左侧没有任何导航；本文件按 /okr/dashboards、
 * /oa/contract/homes、/exam 外壳同款做法，自带左侧流程菜单 + 右侧子路由内容区，
 * 菜单切换的页面直接在外壳内渲染，不跳出到带系统框架的 /workflow/workflow/*。
 *
 * 依赖：vue-router。被依赖：routes/index.ts 的 workflow-starts 父路由（5 个子路由）。
 * 约束：菜单路径必须与路由表里的 /workflow/workflow/starts/* 一一对应；
 *      只放全局菜单里可见的 5 个页面，台账/编辑器等带参数或隐藏页不放。
 */
import { useRoute, useRouter } from 'vue-router';

interface NavItem {
  /** 外壳内的子路由路径（/workflow/workflow/starts/*） */
  path: string;
  /** 菜单文案（与路由 i18n 中文文案保持一致） */
  label: string;
  /** 图标键，对应下方 icons 表 */
  icon: string;
}

const route = useRoute();
const router = useRouter();

const navItems: NavItem[] = [
  // 20261117-chenweihua：按需求固定菜单顺序（待办工作 → 新建业务 → 外部申请 → 我的申请 →
  // 办事中心 → 表单设计 → 业务分类 → 业务监控 → 业务报表 → 业务定义）
  { path: '/workflow/workflow/starts/approval', label: '待办工作', icon: 'check' },
  { path: '/workflow/workflow/starts/start', label: '新建业务', icon: 'send' },
  { path: '/workflow/workflow/starts/external', label: '外部申请', icon: 'external' },
  { path: '/workflow/workflow/starts/mine', label: '我的申请', icon: 'file' },
  { path: '/workflow/workflow/starts/affair-progress', label: '办事中心', icon: 'briefcase' },
  { path: '/workflow/workflow/starts/formdesign', label: '表单设计', icon: 'edit' },
  { path: '/workflow/workflow/starts/category', label: '业务分类', icon: 'folder' },
  { path: '/workflow/workflow/starts/monitor', label: '业务监控', icon: 'pulse' },
  { path: '/workflow/workflow/starts/report', label: '业务报表', icon: 'chart' },
  { path: '/workflow/workflow/starts/definition', label: '业务定义', icon: 'sliders' }
];

/** 当前子路由高亮：访问外壳根地址时视为「新建业务」激活（路由表会重定向到子路由） */
function isActive(path: string): boolean {
  if (path === '/workflow/workflow/starts/start') {
    return route.path === '/workflow/workflow/starts' || route.path === '/workflow/workflow/starts/start';
  }
  return route.path === path;
}

function go(path: string): void {
  router.push(path);
}

/** 图标路径（feather 风格线性图标，统一 stroke 绘制，避免为几个图标引图标库） */
const icons: Record<string, string> = {
  send: 'M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z',
  check: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
  sliders: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  folder: 'M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z',
  pulse: 'M22 12h-4l-3 9L9 3l-3 9H2',
  chart: 'M18 20V10M12 20V4M6 20v-6',
  file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6',
  briefcase:
    'M20 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2zM16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16',
  external: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3',
  edit: 'M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z'
};
</script>

<template>
  <div class="wf-standalone">
    <aside class="wf-side">
      <div class="brand">
        <div class="brand-mark">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M6 3v18M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9a9 9 0 0 1-9 9" />
          </svg>
        </div>
        <div class="brand-text">
          <strong>业务管理</strong>
          <span>Workflow Center</span>
        </div>
      </div>

      <nav class="nav">
        <div class="nav-title">业务管理</div>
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

    <main class="wf-main">
      <!--
        子路由内容区：菜单切换的流程页面都在这里渲染，不跳出外壳。
        20261117-chenweihua：页面根必须补上 bg-layout（与 GlobalContent 的 componentClass 一致）。
        TableSiderLayout 的 NLayout 自带白底，主框架里靠页面根上的 bg-layout 覆盖成系统底色，
        外壳里若只给外壳自身设底色，NLayout 白底会把「左卡片-右卡片」之间的中缝也刷白，
        表现为 /workflow/workflow/starts/* 全部没有中缝灰底。
      -->
      <RouterView v-slot="{ Component }">
        <component :is="Component" v-if="Component" class="bg-layout" />
      </RouterView>
    </main>
  </div>
</template>

<style scoped>
/* 主题变量别名：全部映射 :root 令牌，明暗主题联动（与 okr-dashboards / homes-shell / exam-shell 同一手法） */
.wf-standalone {
  --wf-shell-primary: rgb(var(--primary-color));
  --wf-shell-primary-soft: rgb(var(--primary-color) / 0.12);
  --wf-shell-surface: rgb(var(--container-bg-color));
  --wf-shell-text: rgb(var(--base-text-color));
  --wf-shell-text-2: rgb(var(--base-text-color) / 0.72);
  --wf-shell-faint: rgb(var(--base-text-color) / 0.38);
  --wf-shell-border: rgb(var(--base-text-color) / 0.08);
  --wf-shell-fill: rgb(var(--base-text-color) / 0.045);

  display: flex;
  flex-direction: row;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  box-sizing: border-box;
  padding: 12px;
  color: var(--wf-shell-text);
  /* 外壳挂在顶层路由（不经 layout.base / blank），页面底色与系统布局保持一致 */
  background: rgb(var(--layout-bg-color));
}
.wf-side {
  width: 216px;
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  background: var(--wf-shell-surface);
  border: 1px solid var(--wf-shell-border);
  border-radius: 6px;
  margin-right: 12px;
  overflow: hidden;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px;
  border-bottom: 1px solid var(--wf-shell-border);
}
.brand-mark {
  width: 36px;
  height: 36px;
  border-radius: 6px;
  background: var(--wf-shell-primary-soft);
  color: var(--wf-shell-primary);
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
  color: var(--wf-shell-text);
  white-space: nowrap;
}
.brand-text span {
  font-size: 11px;
  color: var(--wf-shell-faint);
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
  color: var(--wf-shell-faint);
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
  color: var(--wf-shell-text-2);
  font-size: 13px;
  cursor: pointer;
  transition:
    background 0.15s ease,
    color 0.15s ease;
  text-align: left;
}
.nav-item:hover {
  background: var(--wf-shell-fill);
}
.nav-item.active {
  background: var(--wf-shell-primary-soft);
  color: var(--wf-shell-primary);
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
  border-top: 1px solid var(--wf-shell-border);
  font-size: 11px;
  color: var(--wf-shell-faint);
}
.wf-main {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  /* 20261117-chenweihua：按需求去掉内容区四周 12px 留白，子页面直接铺满右侧 */
  padding: 0;
}
/*
  20261117-chenweihua：外部申请页（external/index.vue）自带 12px 内边距和
  height: calc(100vh - 96px)（按系统全局 header 扣高度）。在外壳里这两项会变成
  多出的一圈留白 + 底部露底。这里只覆盖外壳内的实例，原 /workflow/workflow/external
  页面保持原样。
*/
.wf-main :deep(.external-page) {
  padding: 0;
  height: 100%;
  min-height: 100%;
}
</style>
