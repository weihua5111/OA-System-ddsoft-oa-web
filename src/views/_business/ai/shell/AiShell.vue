<script setup lang="ts">
/**
 * AI 智能体独立外壳。20261222-chenweihua：对齐 partner-shell，父路由常驻，
 * 左侧按业务分组展示 AI 导航，右侧承接全部 /ai/* 子页面；跳转只切换内容区。
 * 20261225：左下角原「主题设置」入口替换为「模型配置」，直达模型接入与用量统计页面。
 */
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuth } from '@/hooks/business/auth';
import SidebarCollapseToggle from '@/components/common/sidebar-collapse-toggle.vue';
import { AI_PERMS } from '../perms';

interface NavItem {
  path: string;
  label: string;
  icon: string;
  /** 20261225-chenweihua：治理类页面按既有 AI 运营概览权限收敛，避免无权限用户进入后只见 403 */
  perm?: string;
}
interface NavGroup {
  title: string;
  items: NavItem[];
}

const route = useRoute();
const router = useRouter();

/** 20261228-chenweihua：左侧栏整体收起/展开（默认展开，仅当前页内存态） */
const sideCollapsed = ref(false);
const contentEl = ref<HTMLElement | null>(null);

/** 20261229-chenweihua：菜单分组折叠状态（按分组标题记录），默认全部展开，交互与预约/审计侧栏一致 */
const collapsedGroups = ref<Set<string>>(new Set());

function isGroupCollapsed(title: string): boolean {
  return collapsedGroups.value.has(title);
}

function toggleGroup(title: string): void {
  const next = new Set(collapsedGroups.value);
  if (next.has(title)) next.delete(title);
  else next.add(title);
  collapsedGroups.value = next;
}

const pageTitle = computed(() => (route.meta.title as string) || 'AI 智能体');

const groups: NavGroup[] = [
  { title: '总览', items: [{ path: '/ai/dashboard', label: 'AI 工作台', icon: 'grid' }] },
  {
    title: '智能体与编排',
    items: [
      { path: '/ai/agent', label: '智能体管理', icon: 'robot' },
      { path: '/ai/assistant', label: '智能助手', icon: 'message' },
      { path: '/ai/prompt', label: '提示词库', icon: 'text' },
      { path: '/ai/skill', label: '技能库', icon: 'puzzle' },
      { path: '/ai/workflow', label: '工作流编排', icon: 'graph' },
      { path: '/ai/automation', label: '自动化任务', icon: 'sync' }
    ]
  },
  {
    title: '知识',
    items: [
      { path: '/ai/knowledge', label: '知识库', icon: 'book' },
      { path: '/ai/knowledge-ops', label: '知识 RAG 运营', icon: 'database' }
    ]
  },
  {
    title: '模型与治理(后台设置)',
    items: [
      { path: '/ai/model', label: '模型服务', icon: 'chip' },
      {
        path: '/ai/system-registry',
        label: '系统接入台账',
        icon: 'server',
        perm: AI_PERMS.overviewList.code
      },
      {
        path: '/ai/fde-delivery',
        label: '场景与资产回流',
        icon: 'flow',
        perm: AI_PERMS.overviewList.code
      },
      { path: '/ai/capability', label: '能力与权限', icon: 'shield' },
      { path: '/ai/ui-schema-admin', label: 'UI Schema 管理', icon: 'layout' },
      { path: '/ai/policy-admin', label: '策略内核治理', icon: 'scale' },
      { path: '/ai/approval', label: '写操作审批', icon: 'stamp' },
      { path: '/ai/run', label: '运行与审计', icon: 'history' },
      { path: '/ai/eval', label: '评测与开放', icon: 'flask' }
    ]
  },
  {
    title: '协作',
    items: [{ path: '/ai/team-space', label: '团队空间与模板', icon: 'users' }]
  },
  { title: '个人', items: [{ path: '/ai/personal', label: '我的空间', icon: 'user' }] }
];

const icons: Record<string, string> = {
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  robot: 'M12 3v3M7 6h10a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3M9 12h.01M15 12h.01M9 16h6',
  message: 'M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  text: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h6',
  puzzle:
    'M19 13h-2a2 2 0 1 1 0-4V7a2 2 0 0 0-2-2h-2a2 2 0 1 0-4 0H7a2 2 0 0 0-2 2v2a2 2 0 1 0 0 4v2a2 2 0 0 0 2 2h2a2 2 0 1 1 4 0h2a2 2 0 0 0 2-2v-2z',
  graph: 'M5 5h5v5H5zM14 5h5v5h-5zM9.5 14h5v5h-5zM10 7.5h4M12 10v4',
  sync: 'M21 2v6h-6M3 22v-6h6M3.5 9a9 9 0 0 1 14.9-3.4L21 8M20.5 15a9 9 0 0 1-14.9 3.4L3 16',
  book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z',
  chip: 'M9 9h6v6H9zM4 9h3M4 15h3M17 9h3M17 15h3M9 4v3M15 4v3M9 17v3M15 17v3',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10M9 12l2 2 4-4',
  stamp: 'M5 22h14M6 18h12v-2a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2zM9 14V6a3 3 0 0 1 6 0v8',
  history: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2',
  flask: 'M9 3h6M10 3v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3M7.5 15h9',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  database:
    'M12 2C7.58 2 4 3.79 4 6s3.58 4 8 4 8-1.79 8-4-3.58-4-8-4zM4 6v6c0 2.21 3.58 4 8 4s8-1.79 8-4V6M4 12v6c0 2.21 3.58 4 8 4s8-1.79 8-4v-6',
  layout: 'M3 3h18v18H3zM3 9h18M9 21V9',
  scale: 'M12 3v18M7 21h10M5 7h14M7 7l-3 6a3 3 0 0 0 6 0L7 7zM17 7l-3 6a3 3 0 0 0 6 0l-3-6z',
  users:
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  server: 'M4 5h16v6H4zM4 13h16v6H4zM8 8h.01M8 16h.01',
  flow: 'M4 12h16M4 12l4-4M4 12l4 4M20 12l-4-4M20 12l-4 4'
};

const { hasAuth } = useAuth();

/** 20261225-chenweihua：带 perm 的导航项按权限过滤，未声明 perm 的沿用原有全量展示 */
const visibleGroups = computed<NavGroup[]>(() =>
  groups
    .map(group => ({
      title: group.title,
      items: group.items.filter(item => !item.perm || hasAuth(item.perm))
    }))
    .filter(group => group.items.length > 0)
);

function isActive(path: string): boolean {
  return route.path === path || route.path.startsWith(`${path}/`);
}
function go(path: string): void {
  if (path !== route.path) router.push(path);
}
watch(
  () => route.path,
  () => {
    nextTick(() => {
      if (contentEl.value) contentEl.value.scrollTop = 0;
    });
  }
);
</script>

<template>
  <div class="ai-shell" :class="{ 'ai-shell--side-collapsed': sideCollapsed }">
    <aside class="ai-side" :class="{ 'is-collapsed': sideCollapsed }">
      <div class="brand">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
            <path d="M11 3.2 12.7 8l4.8 1.7-4.8 1.7L11 16.2 9.3 11.4 4.5 9.7 9.3 8 11 3.2Z" />
            <path d="m18.2 14.2.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9.9-2.3Z" opacity=".72" />
          </svg>
        </span>
        <div class="brand-text">
          <strong>AI 智能体</strong>
          <span>WORKAI · 企业智能体平台</span>
        </div>
      </div>

      <nav class="nav">
        <div v-for="g in visibleGroups" :key="g.title" class="nav-group">
          <!-- 20261229-chenweihua：分组标题可折叠，子菜单展开/收起 -->
          <button
            type="button"
            class="nav-title"
            :aria-expanded="!isGroupCollapsed(g.title)"
            @click="toggleGroup(g.title)"
          >
            <span class="nav-title__text">{{ g.title }}</span>
            <svg
              class="nav-caret"
              :class="{ open: !isGroupCollapsed(g.title) }"
              viewBox="0 0 24 24"
              width="12"
              height="12"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          <div v-show="!isGroupCollapsed(g.title)" class="nav-items">
          <button
            v-for="it in g.items"
            :key="it.path"
            type="button"
            class="nav-item"
            :class="{ active: isActive(it.path) }"
            @click="go(it.path)"
          >
            <svg
              class="nav-ico"
              viewBox="0 0 24 24"
              width="17"
              height="17"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path :d="icons[it.icon]" />
            </svg>
            <span class="nav-label">{{ it.label }}</span>
          </button>
          </div>
        </div>
      </nav>

      <div class="side-foot">
        <button
          type="button"
          class="foot-btn"
          :class="{ active: isActive('/ai/model-config') }"
          @click="go('/ai/model-config')"
        >
          <svg
            viewBox="0 0 24 24"
            width="15"
            height="15"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <rect x="7" y="7" width="10" height="10" rx="2" />
            <path d="M9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4" />
          </svg>
          模型配置
        </button>
      </div>
    </aside>

    <div class="ai-main">
      <header class="ai-topbar">
        <!-- 20261228-chenweihua：侧栏收起/展开按钮移到顶栏内、标题左侧内联显示 -->
        <SidebarCollapseToggle
          inline
          :collapsed="sideCollapsed"
          label="AI 智能体导航"
          @toggle="sideCollapsed = !sideCollapsed"
        />
        <div class="topbar-title">{{ pageTitle }}</div>
        <span class="topbar-pill">AI 智能体平台</span>
      </header>
      <main ref="contentEl" class="ai-content">
        <RouterView v-slot="{ Component, route: leafRoute }">
          <component :is="Component" :key="leafRoute.path" />
        </RouterView>
      </main>
    </div>
  </div>
</template>

<style scoped>
.ai-shell {
  --ai-primary: rgb(var(--primary-color, 47 124 246));
  --ai-primary-soft: rgb(var(--primary-color, 47 124 246) / 0.12);
  --ai-surface: rgb(var(--container-bg-color, 255 255 255));
  --ai-layout: rgb(var(--layout-bg-color, 245 247 250));
  --ai-text: rgb(var(--base-text-color, 31 41 55));
  --ai-text-2: rgb(var(--base-text-color, 31 41 55) / 0.72);
  --ai-muted: rgb(var(--base-text-color, 31 41 55) / 0.55);
  --ai-faint: rgb(var(--base-text-color, 31 41 55) / 0.38);
  --ai-border: rgb(var(--base-text-color, 31 41 55) / 0.12);
  --ai-border-soft: rgb(var(--base-text-color, 31 41 55) / 0.08);
  --ai-fill: rgb(var(--base-text-color, 31 41 55) / 0.045);
  --ai-radius: 6px;

  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: stretch;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  color: var(--ai-text);
  background: var(--ai-layout);
  box-sizing: border-box;
  padding: 12px;
}
.ai-side {
  position: relative;
  z-index: 5;
  display: flex;
  flex: 0 0 220px;
  flex-direction: column;
  width: 220px;
  background: var(--ai-surface);
  border-right: 1px solid var(--ai-border-soft);
  border-radius: var(--ai-radius) 0 0 var(--ai-radius);
}
/* 20261228-chenweihua：收起后侧栏完全隐藏、不占列；收起/展开按钮在顶栏标题左侧内联显示 */
.ai-side.is-collapsed {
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
  flex: 0 0 auto;
  place-items: center;
  width: 38px;
  height: 38px;
  color: var(--ai-primary);
  background: var(--ai-primary-soft);
  border-radius: var(--ai-radius);
}
.brand-text {
  min-width: 0;
}
.brand-text strong {
  display: block;
  overflow: hidden;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--ai-text);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.brand-text span {
  display: block;
  overflow: hidden;
  font-size: 10px;
  letter-spacing: 0.02em;
  color: var(--ai-muted);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.nav {
  flex: 1;
  padding: 6px 12px 12px;
  overflow-y: auto;
}
.nav-group {
  margin-bottom: 12px;
}
/* 20261229-chenweihua：分组标题改为可折叠按钮，样式与预约/审计侧栏分组一致 */
.nav-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  width: 100%;
  padding: 6px 10px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--ai-faint);
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: var(--ai-radius);
  transition:
    background 0.15s,
    color 0.15s;
}
.nav-title:hover {
  color: var(--ai-text-2);
  background: var(--ai-fill);
}
.nav-title__text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.nav-caret {
  flex: 0 0 auto;
  color: var(--ai-muted);
  transition: transform 0.18s ease;
}
.nav-caret.open {
  transform: rotate(180deg);
}
.nav-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 12px;
  margin-bottom: 2px;
  font-size: 13px;
  font-weight: 500;
  color: var(--ai-text-2);
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: var(--ai-radius);
  transition:
    background 0.15s,
    color 0.15s;
}
.nav-item:hover {
  color: var(--ai-text);
  background: var(--ai-fill);
}
.nav-item.active {
  font-weight: 600;
  color: var(--ai-primary);
  background: var(--ai-primary-soft);
}
.nav-item.active::before {
  position: absolute;
  top: 8px;
  bottom: 8px;
  left: -12px;
  width: 3px;
  content: '';
  background: var(--ai-primary);
  border-radius: 2px;
}
.nav-ico {
  flex: 0 0 auto;
}
.nav-label {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.side-foot {
  padding: 10px 12px 12px;
  border-top: 1px solid var(--ai-border-soft);
}
.foot-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 10px;
  margin-top: 4px;
  font-size: 12px;
  color: var(--ai-text-2);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: var(--ai-radius);
  transition:
    background 0.15s,
    color 0.15s;
}
.foot-btn:hover {
  color: var(--ai-primary);
  background: var(--ai-primary-soft);
}
.foot-btn.active {
  color: var(--ai-primary);
  background: var(--ai-primary-soft);
}
.ai-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  background: var(--ai-surface);
  border-radius: 0 var(--ai-radius) var(--ai-radius) 0;
}
.ai-topbar {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 10px;
  height: 50px;
  padding: 0 18px;
  background: var(--ai-surface);
  border-bottom: 1px solid var(--ai-border-soft);
}
.topbar-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--ai-text);
}
.topbar-pill {
  padding: 2px 8px;
  font-size: 11px;
  color: var(--ai-primary);
  background: var(--ai-primary-soft);
  border-radius: 999px;
}
.ai-content {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  background: var(--ai-layout);
}
@media (max-width: 900px) {
  .ai-side {
    flex: 0 0 64px;
    width: 64px;
  }
  .brand {
    justify-content: center;
    padding: 14px 0;
  }
  .brand-text,
  .nav-title,
  .nav-label,
  .foot-btn {
    display: none;
  }
  .nav-item {
    justify-content: center;
    padding: 9px 0;
  }
  .nav-item.active::before {
    left: -12px;
  }
  .side-foot {
    padding: 8px;
  }
}
/* 20261228-chenweihua：侧栏收起后主内容左右贴边、无左右留白；展开态保持原样 */
/* 20261228-chenweihua：侧栏收起后保留外壳默认四周边距，使左右间距与上下间距一致；仅内容区去掉额外左右内边距 */
.ai-shell--side-collapsed .ai-content {
  margin-left: 0;
  margin-right: 0;
  padding-left: 0;
  padding-right: 0;
}
</style>
