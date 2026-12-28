<script setup lang="ts">
/**
 * 合同中心独立外壳
 *
 * 依赖：vue-router、vue、naive-ui、@vicons/ionicons5、主系统 UserAvatar
 * 被依赖：customRoutes 的合同中心父路由
 * 约束：父路由常驻，切页只换内容区；左侧导航与顶栏不重建。
 */
import { computed, nextTick, ref, watch } from 'vue';
import type { Component as VueComponent } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { type GlobalThemeOverrides, NConfigProvider } from 'naive-ui';
import {
  BarChartOutline,
  CashOutline,
  CheckmarkCircleOutline,
  DocumentTextOutline,
  FingerPrintOutline,
  GitBranchOutline,
  GridOutline,
  LibraryOutline,
  ListOutline,
  PeopleOutline,
  RefreshOutline,
  SearchOutline,
  SettingsOutline,
  ShieldCheckmarkOutline
} from '@vicons/ionicons5';
import SidebarCollapseToggle from '@/components/common/sidebar-collapse-toggle.vue';
import UserAvatar from '@/layouts/modules/global-header/components/user-avatar.vue';
// 20261221-chenweihua：合同域公共样式（--ch-* 变量 + .ch-panel/.ch-list 等）必须在这里引入。
// 之前抽成独立文件却漏了 import，SVG 的 var(--ch-primary) 取不到值会 fallback 成黑色，
// 列表与卡片的分隔样式也全部失效，表现为整页图表变黑、待办挤成一行。
import '../styles/contract-hub.css';
import { contractRepository } from '../adapters';
import type { ContractSnapshot } from '../adapters';

defineOptions({ name: 'ContractHubShell' });

const route = useRoute();
const router = useRouter();

/** 20261228-chenweihua：左侧栏整体收起/展开（默认展开，仅当前页内存态） */
const sideCollapsed = ref(false);

const themeOverrides: GlobalThemeOverrides = {
  common: {
    heightSmall: '30px',
    heightMedium: '30px'
  }
};

const snapshot = ref<ContractSnapshot | null>(null);
contractRepository.load().then(data => {
  snapshot.value = data;
});

interface NavItem {
  path: string;
  label: string;
  icon: VueComponent;
  badge?: number;
}
interface NavGroup {
  title: string;
  items: NavItem[];
}

const groups = computed<NavGroup[]>(() => {
  const s = snapshot.value?.stats;
  return [
    { title: '总览', items: [{ path: '/contract-hub/workbench', label: '工作台', icon: GridOutline }] },
    {
      title: '合同执行',
      items: [
        { path: '/contract-hub/ledger', label: '合同台账', icon: ListOutline, badge: s?.total },
        {
          path: '/contract-hub/ledger?status=EXECUTING',
          label: '履行中合同',
          icon: DocumentTextOutline,
          badge: s?.executing
        },
        { path: '/contract-hub/obligations', label: '义务中心', icon: CheckmarkCircleOutline },
        { path: '/contract-hub/renewals', label: '续签管道', icon: RefreshOutline }
      ]
    },
    {
      title: '资金与风控',
      items: [
        { path: '/contract-hub/matching', label: '三单匹配', icon: CashOutline },
        { path: '/contract-hub/family', label: '合同族谱', icon: GitBranchOutline },
        { path: '/contract-hub/audit', label: '审计轨迹', icon: ShieldCheckmarkOutline }
      ]
    },
    {
      title: '主数据',
      items: [
        { path: '/contract-hub/parties', label: '相对方与组织', icon: PeopleOutline },
        { path: '/contract-hub/templates', label: '范本与条款', icon: LibraryOutline },
        { path: '/contract-hub/seals', label: '印章台账', icon: FingerPrintOutline }
      ]
    },
    {
      title: '分析与治理',
      items: [
        { path: '/contract-hub/insights', label: '洞察报表', icon: BarChartOutline },
        {
          path: '/contract-hub/governance',
          label: '治理与设置',
          icon: SettingsOutline,
          badge: s?.overdue
        }
      ]
    }
  ];
});

const pageTitle = computed(() => (route.meta.title as string) || '工作台');
const keyword = ref('');

const contentEl = ref<HTMLElement | null>(null);
watch(
  () => route.path,
  () => {
    nextTick(() => {
      if (contentEl.value) contentEl.value.scrollTop = 0;
    });
  }
);

function isActive(path: string): boolean {
  const [target, query] = path.split('?');
  if (!(route.path === target || route.path.startsWith(`${target}/`))) return false;
  // 带筛选的菜单项只有 query 全部命中才高亮，避免同路径的菜单一起亮。
  if (query) {
    const expected = new URLSearchParams(query);
    return [...expected.entries()].every(([key, value]) => String(route.query[key] ?? '') === value);
  }
  // 不带筛选的菜单项让位给同路径下已命中的带筛选兄弟项，
  // 否则「合同台账」和「履行中合同」路径相同会同时选中。
  const siblings = groups.value.flatMap(group => group.items).filter(item => item.path.startsWith(`${target}?`));
  return !siblings.some(item => isActive(item.path));
}

function go(path: string): void {
  router.push(path);
}

function doSearch(): void {
  const kw = keyword.value.trim();
  router.push({ path: '/contract-hub/ledger', query: kw ? { keyword: kw } : {} });
}
</script>

<template>
  <div class="ch-app page-root" :class="{ 'ch-app--side-collapsed': sideCollapsed }">
    <aside class="ch-side" :class="{ 'is-collapsed': sideCollapsed }">
      <div class="brand">
        <div class="brand-mark"><NIcon :size="18" :component="DocumentTextOutline" /></div>
        <div class="brand-text">
          <strong>合同中心</strong>
          <span>CLM · 全生命周期</span>
        </div>
      </div>

      <nav class="nav">
        <div v-for="g in groups" :key="g.title" class="nav-group">
          <div class="nav-title">{{ g.title }}</div>
          <button
            v-for="item in g.items"
            :key="item.path"
            class="nav-item"
            :class="{ active: isActive(item.path) }"
            type="button"
            @click="go(item.path)"
          >
            <NIcon class="nav-icon" :size="16" :component="item.icon" />
            <span class="nav-label">{{ item.label }}</span>
            <span v-if="item.badge" class="nav-badge ch-num">{{ item.badge }}</span>
          </button>
        </div>
      </nav>
    </aside>

    <div class="ch-main">
      <header class="ch-top">
        <!-- 20261228-chenweihua：侧栏收起/展开按钮移到顶栏内、面包屑左侧内联显示 -->
        <SidebarCollapseToggle
          inline
          :collapsed="sideCollapsed"
          label="合同中心导航"
          @toggle="sideCollapsed = !sideCollapsed"
        />
        <div class="crumb">
          <span class="crumb-root">合同中心</span>
          <span class="crumb-sep">/</span>
          <span class="crumb-cur">{{ pageTitle }}</span>
        </div>
        <div class="top-right">
          <div class="search">
            <NIcon :size="15" :component="SearchOutline" />
            <input
              v-model="keyword"
              aria-label="搜索合同名称、编号、相对方"
              placeholder="搜索合同名称 / 编号 / 相对方…"
              @keyup.enter="doSearch"
            />
          </div>
          <UserAvatar />
        </div>
      </header>

      <main ref="contentEl" class="ch-content">
        <NConfigProvider abstract :theme-overrides="themeOverrides">
          <RouterView v-slot="{ Component, route: leafRoute }">
            <component :is="Component" :key="leafRoute.path" />
          </RouterView>
        </NConfigProvider>
      </main>
    </div>
  </div>
</template>

<style scoped>
.ch-app {
  display: flex;
  align-items: stretch;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  padding: 12px;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius);
  background: var(--ch-layout);
  color: var(--ch-text);
}
.ch-side {
  position: relative;
  z-index: 5;
  display: flex;
  flex: 0 0 220px;
  flex-direction: column;
  width: 220px;
  border-right: 1px solid var(--ch-border-soft);
  background: var(--ch-surface);
}
/* 20261228-chenweihua：收起后侧栏完全隐藏、不占列；收起/展开按钮在顶栏面包屑左侧内联显示 */
.ch-side.is-collapsed {
  display: none;
}
.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 18px 18px 14px;
}
.brand-mark {
  display: grid;
  width: 38px;
  height: 38px;
  place-items: center;
  border-radius: var(--ch-radius);
  background: var(--ch-primary-soft);
  color: var(--ch-primary);
}
.brand-text strong {
  display: block;
  color: var(--ch-text);
  font-size: 15px;
  font-weight: 600;
}
.brand-text span {
  color: var(--ch-muted);
  font-size: 11px;
  letter-spacing: 0.03em;
}
.nav {
  flex: 1;
  overflow-y: auto;
  padding: 6px 12px 12px;
}
.nav-group {
  margin-bottom: 12px;
}
.nav-title {
  padding: 6px 10px;
  color: var(--ch-faint);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
}
.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  margin-bottom: 2px;
  padding: 8px 12px;
  border: 0;
  border-radius: var(--ch-radius);
  background: transparent;
  color: var(--ch-text-2);
  font-size: 13px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
}
.nav-item:hover {
  background: var(--ch-fill);
  color: var(--ch-text);
}
.nav-item.active {
  background: var(--ch-primary-soft);
  color: var(--ch-primary);
  font-weight: 600;
}
.nav-item.active::before {
  position: absolute;
  top: 8px;
  bottom: 8px;
  left: -12px;
  width: 3px;
  border-radius: 2px;
  background: var(--ch-primary);
  content: '';
}
.nav-item {
  position: relative;
}
.nav-icon {
  flex: 0 0 auto;
}
.nav-label {
  flex: 1;
}
.nav-badge {
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--ch-primary);
  color: var(--ch-on-primary);
  font-size: 11px;
  font-weight: 600;
}
.ch-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}
.ch-top {
  display: flex;
  flex: 0 0 52px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  height: 52px;
  padding: 0 16px 0 20px;
  border-bottom: 1px solid var(--ch-border-soft);
  background: var(--ch-surface);
}
.crumb {
  display: flex;
  align-items: center;
  /* 20261228-chenweihua：顶栏左侧新增收起按钮后，面包屑用 auto 间距把右侧搜索与头像推到最右 */
  margin-right: auto;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
  color: var(--ch-muted);
  font-size: 13px;
  white-space: nowrap;
}
.crumb-cur {
  min-width: 0;
  overflow: hidden;
  color: var(--ch-text);
  font-weight: 600;
  text-overflow: ellipsis;
}
.top-right {
  display: flex;
  flex: 0 1 auto;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  min-width: 0;
}
.search {
  display: flex;
  flex: 0 1 240px;
  align-items: center;
  gap: 6px;
  min-width: 140px;
  padding: 6px 12px;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius);
  background: var(--ch-fill);
  color: var(--ch-muted);
}
.search:focus-within {
  border-color: var(--ch-primary);
  box-shadow: 0 0 0 3px var(--ch-primary-soft);
}
.search input {
  width: 100%;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--ch-text);
  font-size: 13px;
}
.ch-content {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 12px 12px 12px 12px;
}
@media (max-width: 900px) {
  .ch-side {
    flex-basis: 64px;
    width: 64px;
  }
  .brand-text,
  .nav-title,
  .nav-label,
  .nav-badge {
    display: none;
  }
  .nav-item {
    justify-content: center;
  }
}
/* 20261228-chenweihua：侧栏收起后主内容左右贴边、无左右留白；展开态保持原样 */
/* 20261228-chenweihua：侧栏收起后保留外壳默认四周边距，使左右间距与上下间距一致；仅内容区去掉额外左右内边距 */
.ch-app--side-collapsed .ch-content {
  margin-left: 0;
  margin-right: 0;
  padding-left: 0;
  padding-right: 0;
}
</style>
