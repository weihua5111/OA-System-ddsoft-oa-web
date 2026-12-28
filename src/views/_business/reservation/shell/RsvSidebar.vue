<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 预约子系统左侧栏：品牌区 + 三组导航（预约大厅 / 履约执行 / 运营配置）。
 *
 * 依赖：shell/nav.ts（唯一导航清单）、shell/sidebar-bus.ts（收起态）、门户 store（站点名）
 * 约束：激活项按 path 精确匹配；分组可折叠；收起态由外壳顶栏统一控制。
 */
import { computed, reactive } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usePortalStore } from '@/store/modules/reservation';
import { RSV_ICONS, RSV_NAV_GROUPS } from './nav';
import { rsvSideCollapsed } from './sidebar-bus';

const route = useRoute();
const router = useRouter();
const portalStore = usePortalStore();

/** 三组默认展开；点击分组标题折叠/展开 */
const groupOpen = reactive<Record<string, boolean>>({ hall: true, delivery: true, admin: true });

const siteName = computed(() => portalStore.siteName || '预约服务');

function plainPath(path: string): string {
  return path.split('?')[0];
}

function isActive(path: string): boolean {
  const target = plainPath(path);
  if (target === '/reservation') return route.path === '/reservation' || route.path === '/reservation/';
  return route.path === target || route.path.startsWith(`${target}/`);
}

function go(path: string): void {
  const target = plainPath(path);
  if (route.path === target && !path.includes('?')) return;
  router.push(path).catch(() => undefined);
}
</script>

<template>
  <aside class="rsv-side" :class="{ 'is-collapsed': rsvSideCollapsed }" data-testid="rsv-side">
    <div class="brand">
      <div class="brand-mark" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <rect x="3" y="5" width="18" height="16" rx="2.5" />
          <path d="M8 3v4M16 3v4M3 10h18M8 14h3M8 17h6" />
        </svg>
      </div>
      <div class="brand-text">
        <strong>{{ siteName }}</strong>
        <span>预约服务子系统</span>
      </div>
    </div>

    <nav class="nav" aria-label="预约服务导航">
      <div v-for="group in RSV_NAV_GROUPS" :key="group.key" class="nav-group">
        <button
          type="button"
          class="nav-group__title"
          :aria-expanded="groupOpen[group.key]"
          @click="groupOpen[group.key] = !groupOpen[group.key]"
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
            <path :d="RSV_ICONS[group.icon] || RSV_ICONS.grid" />
          </svg>
          <span>{{ group.title }}</span>
          <svg
            class="nav-caret"
            :class="{ open: groupOpen[group.key] }"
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
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>

        <div v-show="groupOpen[group.key]" class="nav-group__items">
          <button
            v-for="item in group.items"
            :key="item.path"
            type="button"
            class="nav-item"
            :class="{ active: isActive(item.path) }"
            :title="item.desc"
            :aria-current="isActive(item.path) ? 'page' : undefined"
            :data-path="item.path"
            @click="go(item.path)"
          >
            <svg
              class="nav-ico"
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path :d="RSV_ICONS[item.icon] || RSV_ICONS.grid" />
            </svg>
            <span class="nav-label">{{ item.label }}</span>
          </button>
        </div>
      </div>
    </nav>
  </aside>
</template>

<style scoped>
.rsv-side {
  position: relative;
  width: 222px;
  flex: 0 0 222px;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--pv-surface);
  border-right: 1px solid var(--pv-border-soft);
}
.rsv-side.is-collapsed {
  display: none;
}
.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 16px 12px;
  flex: 0 0 auto;
}
.brand-mark {
  width: 36px;
  height: 36px;
  border-radius: var(--pv-radius);
  display: grid;
  place-items: center;
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  flex: 0 0 auto;
}
.brand-text {
  min-width: 0;
}
.brand-text strong {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.brand-text span {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.nav {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 4px 10px 16px;
}
.nav-group + .nav-group {
  margin-top: 6px;
}
.nav-group__title {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  /* 20261228-chenweihua：一级菜单对齐审计侧栏 .nav-list 主入口（高 36、13px、左右 12px、图标 17） */
  height: 36px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-muted);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.02em;
  cursor: pointer;
}
.nav-group__title:hover {
  background: var(--pv-fill);
  color: var(--pv-text-2);
}
.nav-group__title span {
  flex: 1 1 auto;
  text-align: left;
}
.nav-caret {
  transition: transform 0.15s ease;
  flex: 0 0 auto;
}
.nav-caret.open {
  transform: rotate(180deg);
}
/* 20261228-chenweihua：二级菜单对齐审计侧栏 .ws-nav-sub（左缩进 + 细竖线引导） */
.nav-group__items {
  display: flex;
  flex-direction: column;
  gap: 1px;
  margin: 1px 0 3px 20px;
  padding: 0 0 0 8px;
  border-left: 1px solid var(--pv-border-soft);
}
.nav-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  /* 20261228-chenweihua：二级菜单对齐审计侧栏 .ws-nav-sub-item（高 30、12.5px、左右 10px、图标 14） */
  height: 30px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12.5px;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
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
html.dark .rsv-side .nav-item.active {
  color: var(--pv-text);
}
.nav-ico {
  flex: 0 0 auto;
  /* 20261228-chenweihua：对齐审计侧栏图标透明度 */
  opacity: 0.85;
}
.nav-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
</style>
