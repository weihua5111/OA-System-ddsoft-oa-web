<script setup lang="ts">
// 20261127-chenweihua：PM 子系统左侧导航（品牌区 + 分组导航 + 服务状态页脚）。
// 依赖：nav.ts（唯一菜单来源）、vue-router。
// 被依赖：pm-shell.vue。
// 约束：分组与顺序只读 PM_NAV，不在组件内另写一份；高亮口径统一走 isActive。
import { useRoute, useRouter } from 'vue-router';
import { NIcon } from 'naive-ui';
import { BriefcaseOutline } from '@vicons/ionicons5';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import { PM_NAV } from '../nav';

const route = useRoute();
const router = useRouter();

/** 20261228-chenweihua：左侧栏整体收起/展开（与 PmTopbar 共享状态，收/展按钮已移至顶栏面包屑左侧） */
const sideCollapsed = useSidebarCollapsed('pm');

/**
 * 20261127-chenweihua：只在子段边界上前缀匹配，避免将来出现 /pm/projects-archive
 * 这类同前缀路由时与「项目列表」抢高亮（CRM 用 startsWith(`${path}/`) 已经是这个口径）。
 */
function isActive(path: string): boolean {
  const base = `/pm/${path}`;
  return route.path === base || route.path.startsWith(`${base}/`);
}

function go(path: string): void {
  if (route.path === `/pm/${path}`) return;
  router.push(`/pm/${path}`);
}
</script>

<template>
  <aside class="pm-side" :class="{ 'is-collapsed': sideCollapsed }">
    <div class="brand">
      <div class="brand-mark">
        <NIcon :size="20"><BriefcaseOutline /></NIcon>
      </div>
      <div class="brand-text">
        <strong>项目管理</strong>
        <span>PM · 项目全生命周期</span>
      </div>
    </div>

    <nav class="nav">
      <div v-for="g in PM_NAV" :key="g.title" class="nav-group">
        <div class="nav-title">{{ g.title }}</div>
        <button
          v-for="it in g.items"
          :key="it.path"
          class="nav-item"
          :class="{ active: isActive(it.path) }"
          @click="go(it.path)"
        >
          <NIcon class="nav-ico" :size="17"><component :is="it.icon" /></NIcon>
          <span class="nav-label">{{ it.title }}</span>
        </button>
      </div>
    </nav>

    <div class="side-foot">
      <span class="foot-dot" />
      数据来自 PM 服务 · 实时
    </div>
  </aside>
</template>

<style scoped>
.pm-side {
  position: relative;
  width: 216px;
  flex: 0 0 216px;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--pv-surface);
  border-right: 1px solid var(--pv-border-soft);
}
/* 20261228-chenweihua：收起后侧栏完全隐藏、不占列；收起/展开按钮在 PmTopbar 面包屑左侧内联显示 */
.pm-side.is-collapsed {
  display: none;
}

.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 18px 16px 14px;
}

.brand-mark {
  flex: 0 0 auto;
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border-radius: var(--pv-radius);
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
}

.brand-text strong {
  display: block;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--pv-text);
}

.brand-text span {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  letter-spacing: 0.02em;
  color: var(--pv-muted);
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
  letter-spacing: 0.06em;
  color: var(--pv-faint);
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
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 12px 16px 14px;
  border-top: 1px solid var(--pv-border-soft);
  font-size: 11px;
  color: var(--pv-faint);
}

.foot-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--pv-success);
}
</style>
