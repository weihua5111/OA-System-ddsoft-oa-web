<script setup lang="ts">
// 20261219-chenweihua：资产模块外壳左侧导航（品牌区 + 分组导航 + 待办徽标）。
// 依赖：demo/nav（navGroups）。被依赖：asset-shell.vue。
// 约束：徽标口径来自 demo/nav；颜色一律走全局语义变量（UI 规范 §3）。
import { useRoute, useRouter } from 'vue-router';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import { navGroups } from '../demo/nav';

const route = useRoute();
const router = useRouter();

/** 20261228-chenweihua：左侧栏整体收起/展开（与 AsTopbar 共享状态，按钮已移至顶栏面包屑左侧） */
const sideCollapsed = useSidebarCollapsed('asset');

function isActive(path: string): boolean {
  return route.path === path || route.path.startsWith(`${path}/`);
}

function go(path: string): void {
  router.push(path);
}
</script>

<template>
  <aside class="as-side" :class="{ 'is-collapsed': sideCollapsed }">
    <div class="brand">
      <div class="brand-mark">
        <SvgIcon icon="mdi:warehouse" />
      </div>
      <div class="brand-text">
        <strong>设备资产管理</strong>
        <span>EAM · 全生命周期</span>
      </div>
    </div>

    <nav class="nav">
      <div v-for="g in navGroups" :key="g.title" class="nav-group">
        <div class="nav-title">{{ g.title }}</div>
        <button
          v-for="it in g.items"
          :key="it.path"
          class="nav-item"
          :class="{ active: isActive(it.path) }"
          @click="go(it.path)"
        >
          <SvgIcon class="nav-ico" :icon="it.icon" />
          <span class="nav-label">{{ it.label }}</span>
          <span v-if="it.badge" class="nav-badge">{{ it.badge }}</span>
        </button>
      </div>
    </nav>
  </aside>
</template>

<style scoped>
.as-side {
  position: relative;
  display: flex;
  flex: 0 0 220px;
  flex-direction: column;
  width: 220px;
  background: var(--surface-bg-color);
  border-right: 1px solid var(--line-color);
}
/* 20261228-chenweihua：收起后侧栏完全隐藏、不占列；收起/展开按钮在顶栏面包屑左侧内联显示 */
.as-side.is-collapsed {
  display: none;
}

.brand {
  display: flex;
  gap: 11px;
  align-items: center;
  padding: 18px 18px 14px;
}

.brand-mark {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  font-size: 20px;
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.12);
  border-radius: 6px;
}

.brand-text strong {
  display: block;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}

.brand-text span {
  font-size: 11px;
  color: var(--text-3);
}

.nav {
  flex: 1;
  padding: 6px 12px 12px;
  overflow-y: auto;
}

.nav-group {
  margin-bottom: 12px;
}

.nav-title {
  padding: 6px 10px;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-4);
}

.nav-item {
  position: relative;
  display: flex;
  gap: 10px;
  align-items: center;
  width: 100%;
  padding: 8px 12px;
  margin-bottom: 2px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-2);
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 6px;
  transition:
    background 0.15s,
    color 0.15s;
}

.nav-item:hover {
  color: var(--text-1);
  background: var(--hover-bg-color);
}

.nav-item.active {
  font-weight: 600;
  color: rgb(var(--primary-color));
  background: rgb(var(--primary-color) / 0.12);
}

.nav-item.active::before {
  position: absolute;
  top: 8px;
  bottom: 8px;
  left: -12px;
  width: 3px;
  content: '';
  background: rgb(var(--primary-color));
  border-radius: 2px;
}

.nav-ico {
  flex: 0 0 auto;
  font-size: 17px;
}

.nav-label {
  flex: 1;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.nav-badge {
  padding: 1px 6px;
  font-size: 11px;
  font-weight: 600;
  color: #fff;
  background: rgb(var(--primary-color));
  border-radius: 4px;
}

@media (max-width: 900px) {
  .as-side {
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
</style>
