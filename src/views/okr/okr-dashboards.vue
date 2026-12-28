<script setup lang="ts">
/**
 * 20261116-chenweihua：OKR 独立访问外壳（/okr/dashboards）。
 *
 * 背景：/okr/dashboard 挂在 layout.base 下，地址栏直接访问/新窗口打开时框架整体隐藏，
 * 页面左侧没有任何导航，看板成了一张「没有出口」的孤立页。
 * 本文件与 /exam 的 exam-shell 同款思路：自带左侧模块菜单 + 右侧子路由内容区，
 * 菜单切换的 OKR 页面直接用外壳内的 RouterView 渲染（不跳出到带系统框架的 /okr/*）。
 *
 * 依赖：vue-router。被依赖：routes/index.ts 的 okr-dashboards 父路由（12 个子路由）。
 * 约束：菜单路径必须与路由表里的 /okr/dashboards/* 一一对应；只做跳转，不改业务页逻辑。
 */
import { computed, defineAsyncComponent, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import SidebarCollapseToggle from '@/components/common/sidebar-collapse-toggle.vue';

// 20261227-chenweihua：/okr/dashboards 是独立外壳（不经过 base-layout），AI 原生入口需在此挂载；
// 组件内部按路由前缀匹配 /okr/dashboards 与 /okr/dashboard，仅 OKR 模块渲染入口。
const ModuleAiNativeEntry = defineAsyncComponent(
  () => import('@/views/_business/ai-native-shell/ModuleAiNativeEntry.vue')
);

interface NavItem {
  /** 外壳内的子路由路径（/okr/dashboards/*） */
  path: string;
  /** 菜单文案 */
  label: string;
  /** 图标键，对应下方 icons 表 */
  icon: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const route = useRoute();
const router = useRouter();

/** 20261228-chenweihua：左侧栏整体收起/展开（默认展开，仅当前页内存态） */
const sideCollapsed = ref(false);

/** 菜单分组与 okr-dashboards 的子路由一一对应（详情/图谱属于二级入口，不放入菜单） */
const groups: NavGroup[] = [
  {
    title: '概览',
    items: [{ path: '/okr/dashboards/dashboard', label: 'OKR 总览看板', icon: 'target' }]
  },
  {
    title: '目标与计划',
    items: [
      { path: '/okr/dashboards/cycle', label: '周期管理', icon: 'calendar' },
      { path: '/okr/dashboards/objective', label: '目标管理', icon: 'goal' },
      { path: '/okr/dashboards/key-result', label: '关键结果', icon: 'list' },
      { path: '/okr/dashboards/gantt', label: '甘特图', icon: 'chart' }
    ]
  },
  {
    title: '执行与跟踪',
    items: [
      { path: '/okr/dashboards/checkin', label: '进度跟踪', icon: 'pen' },
      { path: '/okr/dashboards/checkin/calendar', label: '打卡日历', icon: 'calendar' },
      { path: '/okr/dashboards/risk', label: '风险看板', icon: 'alert' }
    ]
  },
  {
    title: '复盘与评估',
    items: [
      { path: '/okr/dashboards/review', label: '复盘沉淀', icon: 'book' },
      { path: '/okr/dashboards/score', label: '评分结算', icon: 'scale' },
      { path: '/okr/dashboards/stat', label: '统计可视化', icon: 'chart' },
      { path: '/okr/dashboards/change', label: '变更记录', icon: 'history' }
    ]
  }
];

/**
 * 当前子路由高亮：按路径精确匹配；
 * 访问外壳根地址 /okr/dashboards 时视为「OKR 总览看板」激活（路由表会重定向到子路由）。
 */
function isActive(path: string): boolean {
  if (path === '/okr/dashboards/dashboard') {
    return route.path === '/okr/dashboards' || route.path === '/okr/dashboards/dashboard';
  }
  return route.path === path;
}

function go(path: string): void {
  router.push(path);
}

/** 20261228-chenweihua：顶栏面包屑当前页标题（跟随高亮菜单项，找不到时回退默认看板名） */
const currentTitle = computed(() => {
  const items = groups.flatMap(g => g.items);
  return items.find(it => isActive(it.path))?.label ?? 'OKR 总览看板';
});

/** 图标路径（feather 风格线性图标，统一 stroke 绘制，避免为几个图标引图标库） */
const icons: Record<string, string> = {
  target:
    'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  calendar: 'M8 2v4M16 2v4M3 8h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  goal: 'M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
  chart: 'M3 3v18h18M18 17V9M13 17V5M8 17v-3',
  pen: 'M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z',
  alert: 'M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01',
  book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5A2.5 2.5 0 0 0 6.5 22H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15z',
  scale: 'M12 3v18M5 7l7-4 7 4M3 14l4-7 4 7a4 4 0 0 1-8 0zM13 14l4-7 4 7a4 4 0 0 1-8 0z',
  history: 'M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2'
};
</script>

<template>
  <div class="okr-standalone" :class="{ 'okr-standalone--side-collapsed': sideCollapsed }">
    <aside class="okr-side" :class="{ 'is-collapsed': sideCollapsed }">
      <div class="brand">
        <div class="brand-mark">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="9" />
            <circle cx="12" cy="12" r="5" />
            <circle cx="12" cy="12" r="1.5" />
          </svg>
        </div>
        <div class="brand-text">
          <strong>OKR 目标管理</strong>
          <span>Objectives &amp; Key Results</span>
        </div>
      </div>

      <nav class="nav">
        <div v-for="g in groups" :key="g.title" class="nav-group">
          <div class="nav-title">{{ g.title }}</div>
          <button
            v-for="it in g.items"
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
        </div>
      </nav>

      <div class="side-foot">独立访问模式 · 菜单内容在右侧切换</div>
    </aside>

    <main class="okr-main">
      <!-- 20261228-chenweihua：参考 /audit/workspace，收起/展开按钮内联置于顶栏面包屑左侧；收起后侧栏不占列 -->
      <header class="okr-top">
        <SidebarCollapseToggle
          inline
          :collapsed="sideCollapsed"
          label="OKR 导航"
          @toggle="sideCollapsed = !sideCollapsed"
        />
        <div class="crumb">
          <span class="crumb-root">OKR 目标管理</span>
          <span class="crumb-sep" aria-hidden="true">/</span>
          <span class="crumb-cur" aria-current="page">{{ currentTitle }}</span>
        </div>
      </header>
      <div class="okr-body">
        <!-- 子路由内容区：菜单切换的 OKR 页面都在这里渲染，不跳出外壳 -->
        <RouterView />
      </div>
    </main>

    <!-- 20261227-chenweihua：OKR 看板 AI 原生入口 -->
    <ModuleAiNativeEntry />
  </div>
</template>

<style scoped>
/* 主题变量别名：全部映射 :root 令牌，明暗主题联动（与 exam-shell 同一手法） */
.okr-standalone {
  --okr-shell-primary: rgb(var(--primary-color));
  --okr-shell-primary-soft: rgb(var(--primary-color) / 0.12);
  --okr-shell-surface: rgb(var(--container-bg-color));
  --okr-shell-text: rgb(var(--base-text-color));
  --okr-shell-text-2: rgb(var(--base-text-color) / 0.72);
  --okr-shell-faint: rgb(var(--base-text-color) / 0.38);
  --okr-shell-border: rgb(var(--base-text-color) / 0.08);
  --okr-shell-fill: rgb(var(--base-text-color) / 0.045);

  display: flex;
  flex-direction: row;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  box-sizing: border-box;
  padding: 12px;
  color: var(--okr-shell-text);
  /* 外壳挂在顶层路由（不经 layout.base / blank），页面底色与系统布局保持一致 */
  background: rgb(var(--layout-bg-color));
}
.okr-side {
  position: relative;
  z-index: 5;
  width: 216px;
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  background: var(--okr-shell-surface);
  border: 1px solid var(--okr-shell-border);
  border-radius: 6px;
  margin-right: 12px;
}
/* 20261228-chenweihua：收起后侧栏完全隐藏、不占列；收起/展开按钮在顶栏面包屑左侧内联显示 */
.okr-side.is-collapsed {
  display: none;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px;
  border-bottom: 1px solid var(--okr-shell-border);
}
.brand-mark {
  width: 36px;
  height: 36px;
  border-radius: 6px;
  background: var(--okr-shell-primary-soft);
  color: var(--okr-shell-primary);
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
  color: var(--okr-shell-text);
  white-space: nowrap;
}
.brand-text span {
  font-size: 11px;
  color: var(--okr-shell-faint);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.nav {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
}
.nav-group + .nav-group {
  margin-top: 8px;
}
.nav-title {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--okr-shell-faint);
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
  color: var(--okr-shell-text-2);
  font-size: 13px;
  cursor: pointer;
  transition:
    background 0.15s ease,
    color 0.15s ease;
  text-align: left;
}
.nav-item:hover {
  background: var(--okr-shell-fill);
}
.nav-item.active {
  background: var(--okr-shell-primary-soft);
  color: var(--okr-shell-primary);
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
  border-top: 1px solid var(--okr-shell-border);
  font-size: 11px;
  color: var(--okr-shell-faint);
}
.okr-main {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0;
}
/* 20261228-chenweihua：顶栏（内联收起按钮 + 面包屑），样式对齐其他独立子系统顶栏 */
.okr-top {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  padding: 8px 12px;
  background: var(--okr-shell-surface);
  border-bottom: 1px solid var(--okr-shell-border);
}
.crumb {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  color: var(--okr-shell-text-2);
  white-space: nowrap;
}
.crumb-root,
.crumb-sep {
  flex: 0 0 auto;
}
.crumb-cur {
  min-width: 0;
  overflow: hidden;
  color: var(--okr-shell-text);
  font-weight: 600;
  text-overflow: ellipsis;
}
/* 20261228-chenweihua：子路由内容滚动区（原 .okr-main 的四周留白与滚动能力迁到此容器） */
.okr-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px;
}
/* 20261228-chenweihua：侧栏收起后主内容左右贴边、无左右留白；展开态保持原样 */
/* 20261228-chenweihua：侧栏收起后保留外壳默认四周边距，使左右间距与上下间距一致；仅内容区去掉额外左右内边距 */
.okr-standalone--side-collapsed .okr-body {
  margin-left: 0;
  margin-right: 0;
  padding-left: 0;
  padding-right: 0;
}
</style>
