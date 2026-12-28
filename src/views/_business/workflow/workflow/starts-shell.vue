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
import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { fetchApprovalCounts } from '@/service/api/workflow';
import { useAuthStore } from '@/store/modules/auth';
import SidebarCollapseToggle from '@/components/common/sidebar-collapse-toggle.vue';

// 20261228-chenweihua：/workflow/workflow/starts/* 在 layout.base 之外独立访问，
// 外壳内同样挂载流程模块 AI 原生入口（按 /workflow 前缀命中同一 ModuleAiNativeEntry 组件），
// 与 layout.base 中的挂载行为一致；异步懒挂载，不影响既有左侧菜单与子页面交互。
const ModuleAiNativeEntry = defineAsyncComponent(
  () => import('@/views/_business/ai-native-shell/ModuleAiNativeEntry.vue')
);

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
const authStore = useAuthStore();

/** 20261228-chenweihua：左侧栏整体收起/展开（默认展开，仅当前页内存态） */
const sideCollapsed = ref(false);

/**
 * 20261229-chenweihua：左侧菜单「待办工作」「我的申请」角标数量。
 * 与审批页 tab 角标同源（/workflow/task/counts），待办取 todoCount、我的申请取 myApplyCount。
 */
const navCounts = ref({ todoCount: 0, myApplyCount: 0 });

/** 拉取菜单角标数量；必须带当前 userId，否则后端按 null 过滤返回全 0 */
async function loadNavCounts(): Promise<void> {
  const userId = String(authStore.userInfo?.user?.userId ?? '');
  try {
    const wrapper = await fetchApprovalCounts(userId || undefined);
    if (wrapper?.error) return;
    const data = wrapper?.data;
    if (!data) return;
    navCounts.value = { todoCount: data.todoCount, myApplyCount: data.myApplyCount };
  } catch {
    // 角标属辅助信息，请求失败保持上一次结果，不打断页面
  }
}

/** 20261229-chenweihua：角标文本，超过 99 收敛为 99+（与审批页 badgeText 同规则） */
function badgeText(n: number): string {
  return n > 99 ? '99+' : String(n);
}

/** 菜单路径对应的角标数量，无角标的菜单返回 0 */
function countOf(path: string): number {
  if (path === '/workflow/workflow/starts/approval') return navCounts.value.todoCount;
  if (path === '/workflow/workflow/starts/mine') return navCounts.value.myApplyCount;
  return 0;
}

onMounted(() => {
  loadNavCounts();
});

// 20261229-chenweihua：进入待办/我的申请时重拉一次，办理后返回列表角标可及时刷新
watch(
  () => route.path,
  path => {
    if (path === '/workflow/workflow/starts/approval' || path === '/workflow/workflow/starts/mine') {
      loadNavCounts();
    }
  }
);

const navItems: NavItem[] = [
  // 20261229-chenweihua：流程 AI 原生工作台改走外壳子路由，点击后与下方菜单一致在右侧内容区打开，不再跳出外壳
  { path: '/workflow/workflow/starts/workspace', label: '流程AI工作台', icon: 'spark' },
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

/** 20261228-chenweihua：顶栏面包屑当前页标题（跟随高亮菜单项，找不到时回退模块名） */
const currentTitle = computed(() => navItems.find(it => isActive(it.path))?.label ?? '业务管理');

/** 图标路径（feather 风格线性图标，统一 stroke 绘制，避免为几个图标引图标库） */
const icons: Record<string, string> = {
  spark:
    'M12 3l1.9 4.8L19 9.7l-5.1 1.9L12 16.4l-1.9-4.8L5 9.7l5.1-1.9L12 3zM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z',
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
  <div class="wf-standalone" :class="{ 'wf-standalone--side-collapsed': sideCollapsed }">
    <aside class="wf-side" :class="{ 'is-collapsed': sideCollapsed }">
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
          <!-- 20261229-chenweihua：待办工作 / 我的申请的红底白字角标，与审批页 tab 角标同款 -->
          <span v-if="countOf(it.path) > 0" class="nav-badge" :class="{ 'is-many': countOf(it.path) > 99 }">
            {{ badgeText(countOf(it.path)) }}
          </span>
        </button>
      </nav>

      <div class="side-foot">独立访问模式 · 菜单内容在右侧切换</div>
    </aside>

    <main class="wf-main">
      <!-- 20261228-chenweihua：参考 /audit/workspace，收起/展开按钮内联置于顶栏面包屑左侧；收起后侧栏不占列 -->
      <header class="wf-top">
        <SidebarCollapseToggle
          inline
          :collapsed="sideCollapsed"
          label="业务管理导航"
          @toggle="sideCollapsed = !sideCollapsed"
        />
        <div class="crumb">
          <span class="crumb-root">业务管理</span>
          <span class="crumb-sep" aria-hidden="true">/</span>
          <span class="crumb-cur" aria-current="page">{{ currentTitle }}</span>
        </div>
      </header>
      <div class="wf-body">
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
      </div>
    </main>

    <!-- 20261228-chenweihua：流程模块 AI 原生入口（独立外壳内挂载，路由 /workflow/workflow/starts/* 同样命中 /workflow） -->
    <ModuleAiNativeEntry />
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
  position: relative;
  z-index: 5;
  width: 216px;
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  background: var(--wf-shell-surface);
  border: 1px solid var(--wf-shell-border);
  border-radius: 6px;
  margin-right: 12px;
}
/* 20261228-chenweihua：收起后侧栏完全隐藏、不占列；收起/展开按钮在顶栏面包屑左侧内联显示 */
.wf-side.is-collapsed {
  display: none;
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
/* 20261229-chenweihua：菜单角标，与审批页 .tab-badge 同款红底白字胶囊，靠右显示 */
.nav-badge {
  margin-left: auto;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #ef4444;
  color: #ffffff;
  font-size: 10px;
  font-weight: 600;
  border-radius: 8px;
  line-height: 16px;
  flex-shrink: 0;
  box-sizing: border-box;
}
/* 数量 > 99（显示为 99+）时压小一档，规则与审批页 .tab-badge.is-many 一致 */
.nav-badge.is-many {
  padding: 0 3px;
  font-size: 9px;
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
  display: flex;
  flex-direction: column;
  overflow: hidden;
  /* 20261117-chenweihua：按需求去掉内容区四周 12px 留白，子页面直接铺满右侧 */
  padding: 0;
}
/* 20261228-chenweihua：顶栏（内联收起按钮 + 面包屑），样式对齐其他独立子系统顶栏 */
.wf-top {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  /* 20261229-chenweihua：顶栏增加上下左右留白，避免收起按钮与面包屑贴边 */
  padding: 12px 16px;
  /* 20261229-chenweihua：顶栏圆角与下方内容卡片保持一致（取系统主题圆角 --app-radius） */
  border-radius: var(--app-radius, 8px);
  background: var(--wf-shell-surface);
  border-bottom: 1px solid var(--wf-shell-border);
}
.crumb {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  color: var(--wf-shell-text-2);
  white-space: nowrap;
}
.crumb-root,
.crumb-sep {
  flex: 0 0 auto;
}
.crumb-cur {
  min-width: 0;
  overflow: hidden;
  color: var(--wf-shell-text);
  font-weight: 600;
  text-overflow: ellipsis;
}
/* 20261228-chenweihua：子路由内容滚动区（原 .wf-main 的滚动与铺满能力迁到此容器） */
.wf-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  /* 20261229-chenweihua：仅顶部保留 16px 留白，左右与底部仍贴边不动 */
  padding: 16px 0 0;
  box-sizing: border-box;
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
/* 20261229-chenweihua：侧栏收起后同样保留内容区四周 16px 留白，与展开态一致 */
</style>
