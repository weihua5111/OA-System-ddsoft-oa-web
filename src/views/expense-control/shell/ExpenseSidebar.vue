<script setup lang="ts">
// 20261229-chenweihua：费控子系统左侧导航（AI 工作台 + 传统页面统一入口）。
// 约束：导航顺序与路由表一致；图标用内联 SVG path（不依赖图标库按需加载）；收起状态与顶栏共享。
import { useRoute, useRouter } from 'vue-router';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';

interface NavItem {
  path: string;
  label: string;
  icon: string;
  hint?: string;
}
interface NavGroup {
  title: string;
  items: NavItem[];
}

const route = useRoute();
const router = useRouter();
const sideCollapsed = useSidebarCollapsed('expense-control');

const icons: Record<string, string> = {
  robot: 'M12 8V4H8M4 8h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2M9 14h.01M15 14h.01M9 18h6',
  chart: 'M3 3v18h18M18 17V9M13 17V5M8 17v-3',
  tree: 'M12 3v6M12 15v6M5 9h14M5 9v6h4M19 9v6h-4M9 21h6',
  calendar: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2',
  edit: 'M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4z',
  tune: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  table: 'M3 5h18v14H3zM3 10h18M9 10v9M15 10v9',
  receipt: 'M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1zM8 7h8M8 11h8M8 15h5',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10M9 12l2 2 4-4',
  report: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 17v-4M12 17v-6M16 17v-2'
};

const groups: NavGroup[] = [
  {
    title: '总览',
    items: [
      { path: '/expense-control/workspace', label: 'AI 智能工作台', icon: 'robot', hint: 'AI 原生主入口' },
      { path: '/expense-control/dashboard', label: '费控驾驶舱', icon: 'chart' }
    ]
  },
  {
    title: '费用预算',
    items: [
      { path: '/expense-control/subject', label: '费用科目', icon: 'tree' },
      { path: '/expense-control/period', label: '预算期间', icon: 'calendar' },
      { path: '/expense-control/budget', label: '预算编制', icon: 'edit' },
      { path: '/expense-control/adjust', label: '预算调整', icon: 'tune' }
    ]
  },
  {
    title: '费用使用',
    items: [
      { path: '/expense-control/ledger', label: '预算执行一览表', icon: 'table' },
      { path: '/expense-control/usage', label: '费用使用台账', icon: 'receipt' }
    ]
  },
  {
    title: '控制与报表',
    items: [
      { path: '/expense-control/rule', label: '控制规则', icon: 'shield' },
      { path: '/expense-control/report', label: '报表中心', icon: 'report' }
    ]
  }
];

function isActive(path: string): boolean {
  if (route.path === path) return true;
  return route.path.startsWith(`${path}/`);
}

function go(path: string): void {
  if (path && route.path !== path) router.push(path).catch(() => undefined);
}
</script>

<template>
  <aside class="ec-side" :class="{ 'is-collapsed': sideCollapsed }" aria-label="费控管理导航">
    <div class="ec-brand">
      <div class="ec-brand-mark">
        <svg viewBox="0 0 32 32" width="24" height="24" aria-hidden="true">
          <rect
            x="4"
            y="8"
            width="24"
            height="17"
            rx="4"
            fill="none"
            stroke="rgb(var(--primary-color))"
            stroke-width="1.8"
          />
          <path d="M4 13h24" stroke="rgb(var(--primary-color))" stroke-width="1.6" opacity="0.55" />
          <circle cx="21" cy="19" r="2.4" fill="rgb(var(--warning-color))" />
        </svg>
      </div>
      <div class="ec-brand-text">
        <strong>费控管理</strong>
        <span>预算 · 使用 · 控制</span>
      </div>
    </div>

    <nav class="ec-nav">
      <div v-for="group in groups" :key="group.title" class="ec-nav-group">
        <div class="ec-nav-title">{{ group.title }}</div>
        <button
          v-for="item in group.items"
          :key="item.path"
          type="button"
          class="ec-nav-item"
          :class="{ active: isActive(item.path) }"
          :aria-current="isActive(item.path) ? 'page' : undefined"
          @click="go(item.path)"
        >
          <svg
            class="ec-nav-ico"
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
            <path :d="icons[item.icon]" />
          </svg>
          <span class="ec-nav-label">{{ item.label }}</span>
          <span v-if="item.hint" class="ec-nav-tag">AI</span>
        </button>
      </div>
    </nav>

    <p class="ec-side-foot">AI 原生为主 · 传统界面兜底</p>
  </aside>
</template>

<style scoped>
.ec-side {
  display: flex;
  flex: 0 0 214px;
  flex-direction: column;
  width: 214px;
  border-right: 1px solid var(--ec-border-soft);
  background: var(--ec-surface);
}
.ec-side.is-collapsed {
  display: none;
}
.ec-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 16px 12px;
}
.ec-brand-mark {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: var(--ec-radius);
  background: var(--ec-primary-soft);
  flex: 0 0 auto;
}
.ec-brand-text strong {
  display: block;
  font-size: 15px;
  font-weight: 600;
  color: var(--ec-text);
}
.ec-brand-text span {
  font-size: 11px;
  color: var(--ec-muted);
}
.ec-nav {
  flex: 1;
  overflow-y: auto;
  padding: 4px 10px 10px;
}
.ec-nav-group {
  margin-bottom: 10px;
}
.ec-nav-title {
  padding: 6px 8px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--ec-faint);
}
.ec-nav-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 36px;
  margin-bottom: 2px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--ec-radius);
  background: transparent;
  color: var(--ec-text-2);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition:
    background 0.15s,
    color 0.15s;
}
.ec-nav-item:hover {
  background: var(--ec-fill);
  color: var(--ec-text);
}
.ec-nav-item:focus-visible {
  outline: 2px solid var(--ec-primary);
  outline-offset: -2px;
}
.ec-nav-item.active {
  background: var(--ec-primary-soft);
  color: var(--ec-primary);
  font-weight: 600;
}
.ec-nav-ico {
  flex: 0 0 auto;
}
.ec-nav-label {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ec-nav-tag {
  flex: 0 0 auto;
  padding: 0 5px;
  border-radius: 3px;
  background: var(--ec-primary);
  color: var(--ec-surface);
  font-size: 10px;
  font-weight: 600;
  line-height: 16px;
}
.ec-side-foot {
  margin: 0;
  padding: 10px 16px 14px;
  border-top: 1px solid var(--ec-border-soft);
  color: var(--ec-faint);
  font-size: 11px;
}
</style>
