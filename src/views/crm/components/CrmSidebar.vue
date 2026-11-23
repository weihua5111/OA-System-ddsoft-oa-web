<script setup lang="ts">
// 20261123-chenweihua：CRM 子系统左侧导航（品牌区 + 分组导航 + 演示页脚）。
// 依赖：demo/catalog（单一导航来源）、demo/mode、demo/source（重置演示数据）、vue-router。
// 被依赖：crm-shell.vue。
// 约束：分组与顺序只读 CRM_NAV，不在组件内另写一份菜单；徽标/角标不另建统计口径。
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { CRM_GROUPS, CRM_NAV, type CrmNavItem } from '../demo/catalog';
import { demoMode } from '../demo/mode';
import { resetCrmData } from '../demo/source';

const route = useRoute();
const router = useRouter();

/** 侧栏图标：线性风格，尺寸由 CSS 控制 */
const ICONS: Record<string, string> = {
  dashboard: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  chart: 'M3 3v18h18M18 17V9M13 17V5M8 17v-3',
  users:
    'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  pool: 'M12 2C7 2 3 3.8 3 6v12c0 2.2 4 4 9 4s9-1.8 9-4V6c0-2.2-4-4-9-4M3 6c0 2.2 4 4 9 4s9-1.8 9-4M3 12c0 2.2 4 4 9 4s9-1.8 9-4',
  contact: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  lead: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M19 8v6M22 11h-6',
  chat: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2',
  quote: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5',
  cart: 'M9 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2M19 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6',
  contract: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 15l2 2 4-4',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM8 13h8',
  check: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
  box: 'M21 8l-9-5-9 5 9 5 9-5M3 8v8l9 5 9-5V8M12 13v8',
  headset:
    'M3 18v-6a9 9 0 0 1 18 0v6M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z',
  ticket:
    'M3 9a2 2 0 0 0 2-2 2 2 0 0 1 2-2h10a2 2 0 0 1 2 2 2 2 0 0 0 2 2v2a2 2 0 0 0-2 2 2 2 0 0 1-2 2H7a2 2 0 0 1-2-2 2 2 0 0 0-2-2zM13 5v2M13 17v2M13 11v2',
  inbox:
    'M22 12h-6l-2 3h-4l-2-3H2M5.5 5.5 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.5A2 2 0 0 0 16.7 4H7.3a2 2 0 0 0-1.8 1.5z',
  card: 'M2 5h20v14H2zM2 10h20M6 15h4',
  invoice: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 13h6M9 17h6',
  megaphone: 'M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1M17 8a5 5 0 0 1 0 8M19.5 5a9 9 0 0 1 0 14',
  truck:
    'M1 3h15v13H1zM16 8h4l3 3v5h-7V8M5.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M18.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5',
  sparkle:
    'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9z'
};

const groups = computed(() =>
  CRM_GROUPS.map(title => ({
    title,
    items: CRM_NAV.filter((item: CrmNavItem) => item.group === title)
  })).filter(g => g.items.length > 0)
);

function isActive(path: string): boolean {
  return route.path === `/crm/${path}` || route.path.startsWith(`/crm/${path}/`);
}

function go(path: string): void {
  if (route.path === `/crm/${path}`) return;
  router.push(`/crm/${path}`);
}

function onReset(): void {
  resetCrmData();
}
</script>

<template>
  <aside class="crm-side">
    <div class="brand">
      <div class="brand-mark">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" opacity="0.55" />
        </svg>
      </div>
      <div class="brand-text">
        <strong>客户管理</strong>
        <span>CRM · 客户关系运营</span>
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
            width="17"
            height="17"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path :d="ICONS[it.icon] || ICONS.dashboard" />
          </svg>
          <span class="nav-label">{{ it.title }}</span>
        </button>
      </div>
    </nav>

    <div v-if="demoMode" class="side-foot">
      <div class="demo-pill">
        <span class="pulse" />
        静态演示数据
      </div>
      <button class="reset-btn" @click="onReset">重置演示数据</button>
    </div>
  </aside>
</template>

<style scoped>
.crm-side {
  width: 216px;
  flex: 0 0 216px;
  display: flex;
  flex-direction: column;
  background: var(--pv-surface);
  border-right: 1px solid var(--pv-border-soft);
  min-height: 0;
}

.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 18px 16px 14px;
}

.brand-mark {
  width: 38px;
  height: 38px;
  border-radius: var(--pv-radius);
  display: grid;
  place-items: center;
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  flex: 0 0 auto;
}

.brand-text strong {
  display: block;
  font-size: 15px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.3;
}

.brand-text span {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  letter-spacing: 0.02em;
}

.nav {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 4px 8px 12px;
}

.nav-group + .nav-group {
  margin-top: 10px;
}

.nav-title {
  padding: 6px 10px 4px;
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-faint);
  letter-spacing: 0.06em;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  height: 34px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    color 0.16s ease;
}

.nav-item:hover {
  background: var(--pv-fill);
  color: var(--pv-text);
}

.nav-item.active {
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-weight: 600;
}

.nav-ico {
  flex: 0 0 auto;
  opacity: 0.85;
}

.nav-label {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.side-foot {
  padding: 12px 14px 14px;
  border-top: 1px solid var(--pv-border-soft);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.demo-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--pv-primary-softer);
  color: var(--pv-primary);
  font-size: 11px;
}

.pulse {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  animation: crm-pulse 1.6s ease-in-out infinite;
}

@keyframes crm-pulse {
  0%,
  100% {
    opacity: 0.35;
  }
  50% {
    opacity: 1;
  }
}

.reset-btn {
  border: 1px solid var(--pv-border-soft);
  background: transparent;
  color: var(--pv-muted);
  border-radius: var(--pv-radius-sm);
  height: 28px;
  font-size: 12px;
  cursor: pointer;
}

.reset-btn:hover {
  color: var(--pv-text);
  border-color: var(--pv-border);
}

@media (prefers-reduced-motion: reduce) {
  .pulse {
    animation: none;
  }
}
</style>
