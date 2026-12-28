<script setup lang="ts">
/**
 * 20261123-chenweihua：/crms 独立子系统左侧导航。
 *
 * 结构与 /partner、/crm 的侧栏一致：品牌区 + 分组导航 + 页脚。
 * 导航数据只读 nav.ts（由 crmRoutes 派生），组件里不另写菜单，改路由即改菜单。
 *
 * 交互口径：
 *   - 分组默认收起，只展开「当前页所在的分组」；点标题可展开/收起
 *   - 单页板块（工作台）不出分组标题，直接一条导航项
 *   - 二级分组（统计报表下的 60 张报表）随父分组一起出现，同样可折叠
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useSidebarCollapsed } from '@/composables/use-sidebar-collapsed';
import SvgIcon from '@/components/custom/svg-icon.vue';
import { CRMS_NAV, CRMS_PAGE_COUNT, type CrmsNavGroup } from './nav';

const route = useRoute();
const router = useRouter();

/** 20261228-chenweihua：左侧栏整体收起/展开（与 CrmsTopbar 共享状态，按钮已移至顶栏面包屑左侧） */
const sideCollapsed = useSidebarCollapsed('crms');

const opened = ref<Set<string>>(new Set());

function keyOf(group: CrmsNavGroup): string {
  return group.path || group.title;
}

/** 当前路径落在哪些分组里（含父分组），用于默认展开与高亮 */
function groupsOfPath(groups: CrmsNavGroup[], path: string, trail: string[] = []): string[] {
  const result: string[] = [];
  groups.forEach(group => {
    const inOwnLeaf = group.leaves.some(leaf => path === leaf.path || path.startsWith(`${leaf.path}/`));
    const inOwnPath = Boolean(group.path) && (path === group.path || path.startsWith(`${group.path}/`));
    if (!inOwnLeaf && !inOwnPath && !group.groups.length) return;
    const sub = groupsOfPath(group.groups, path, trail);
    if (inOwnLeaf || inOwnPath || sub.length) {
      result.push(...trail, keyOf(group));
      if (sub.length) result.push(...sub);
    }
  });
  return Array.from(new Set(result));
}

function syncOpened(): void {
  const keys = groupsOfPath(CRMS_NAV, route.path);
  if (keys.length) {
    const next = new Set(opened.value);
    keys.forEach(key => next.add(key));
    opened.value = next;
  }
}

syncOpened();
watch(() => route.path, syncOpened);

function isOpen(group: CrmsNavGroup): boolean {
  return opened.value.has(keyOf(group));
}

function toggle(group: CrmsNavGroup): void {
  const next = new Set(opened.value);
  if (next.has(keyOf(group))) next.delete(keyOf(group));
  else next.add(keyOf(group));
  opened.value = next;
}

function isActive(path: string): boolean {
  return route.path === path || route.path.startsWith(`${path}/`);
}

function go(path: string): void {
  if (route.path === path) return;
  router.push(path);
}

const pageCount = computed(() => CRMS_PAGE_COUNT);
const sectionCount = computed(() => CRMS_NAV.filter(group => group.title).length);
</script>

<template>
  <aside class="crms-side" :class="{ 'is-collapsed': sideCollapsed }">
    <div class="brand">
      <div class="brand-mark">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" opacity="0.55" />
        </svg>
      </div>
      <div class="brand-text">
        <strong>客户中台</strong>
        <span>CRM · 客户关系管理中台</span>
      </div>
    </div>

    <nav class="nav">
      <template v-for="group in CRMS_NAV" :key="keyOf(group)">
        <!-- 单页板块（工作台）：不显示分组标题 -->
        <div v-if="!group.title" class="nav-flat">
          <button
            v-for="leaf in group.leaves"
            :key="leaf.path"
            class="nav-item"
            :class="{ active: isActive(leaf.path) }"
            @click="go(leaf.path)"
          >
            <SvgIcon v-if="group.icon" :icon="group.icon" class="ico" />
            <span class="label">{{ leaf.title }}</span>
          </button>
        </div>

        <div v-else class="nav-group">
          <button class="nav-head" :class="{ open: isOpen(group) }" @click="toggle(group)">
            <SvgIcon v-if="group.icon" :icon="group.icon" class="ico" />
            <span class="label">{{ group.title }}</span>
            <span class="count">{{ group.leaves.length + group.groups.reduce((n, g) => n + g.leaves.length, 0) }}</span>
            <svg
              class="chev"
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>

          <div v-show="isOpen(group)" class="nav-body">
            <button
              v-for="leaf in group.leaves"
              :key="leaf.path"
              class="nav-item"
              :class="{ active: isActive(leaf.path) }"
              @click="go(leaf.path)"
            >
              <span class="dot" />
              <span class="label">{{ leaf.title }}</span>
            </button>

            <!-- 二级分组：统计报表里的 60 张报表 -->
            <div v-for="sub in group.groups" :key="keyOf(sub)" class="nav-sub">
              <button class="nav-sub-head" @click="toggle(sub)">
                <span class="label">{{ sub.title }}</span>
                <svg
                  class="chev"
                  viewBox="0 0 24 24"
                  width="13"
                  height="13"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              <div v-show="isOpen(sub)" class="nav-sub-body">
                <button
                  v-for="leaf in sub.leaves"
                  :key="leaf.path"
                  class="nav-item sub-item"
                  :class="{ active: isActive(leaf.path) }"
                  @click="go(leaf.path)"
                >
                  <span class="dot" />
                  <span class="label">{{ leaf.title }}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </template>
    </nav>

    <div class="side-foot">
      <div class="meta">{{ sectionCount }} 个板块 · {{ pageCount }} 个页面</div>
      <div class="hint">数据来自 /crm/** 接口 · 独立子系统</div>
    </div>
  </aside>
</template>

<style scoped>
.crms-side {
  position: relative;
  z-index: 5;
  width: 224px;
  flex: 0 0 224px;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--crm-surface);
  border-right: 0.5px solid var(--crm-hairline);
}
/* 20261228-chenweihua：收起后侧栏完全隐藏、不占列；收起/展开按钮在顶栏面包屑左侧内联显示 */
.crms-side.is-collapsed {
  display: none;
}

.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 18px 16px 14px;
  flex: 0 0 auto;
}

.brand-mark {
  width: 38px;
  height: 38px;
  border-radius: var(--crm-radius-panel);
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  background: rgb(var(--primary-color) / 0.12);
  color: rgb(var(--primary-color));
}

.brand-text strong {
  display: block;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.3;
  color: var(--crm-text);
}

.brand-text span {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: var(--crm-text-tertiary);
  letter-spacing: 0.02em;
}

.nav {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 2px 8px 12px;
}

.nav-flat {
  padding: 4px 0 8px;
}

.nav-group + .nav-group {
  margin-top: 2px;
}

.nav-head,
.nav-item,
.nav-sub-head,
.nav-sub-body .nav-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  border: 0;
  background: transparent;
  color: var(--crm-text-secondary);
  cursor: pointer;
  text-align: left;
  border-radius: var(--crm-radius-control);
  transition:
    background-color 0.16s ease,
    color 0.16s ease;
}

.nav-head {
  height: 34px;
  padding: 0 8px 0 10px;
  font-size: 13px;
  font-weight: 600;
  color: var(--crm-text);
}

.nav-head:hover {
  background: var(--crm-surface-hover);
}

.nav-head.open .chev {
  transform: rotate(180deg);
}

.ico {
  font-size: 16px;
  flex: 0 0 auto;
  opacity: 0.72;
}

.nav-head.open .ico {
  opacity: 1;
  color: rgb(var(--primary-color));
}

.label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.count {
  flex: 0 0 auto;
  font-size: 11px;
  font-weight: 500;
  color: var(--crm-text-tertiary);
  background: var(--crm-surface-muted);
  border-radius: 999px;
  padding: 1px 6px;
}

.chev {
  flex: 0 0 auto;
  color: var(--crm-text-tertiary);
  transition: transform 0.18s ease;
}

.nav-body {
  padding: 2px 0 6px 8px;
}

.nav-item {
  height: 32px;
  padding: 0 10px;
  font-size: 13px;
}

.nav-item:hover {
  background: var(--crm-surface-hover);
  color: var(--crm-text);
}

.nav-item.active {
  background: rgb(var(--primary-color) / 0.1);
  color: rgb(var(--primary-color));
  font-weight: 600;
}

.dot {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0.35;
  flex: 0 0 auto;
}

.nav-item.active .dot {
  opacity: 1;
  width: 5px;
  height: 5px;
}

.nav-sub {
  margin: 2px 0 0;
}

.nav-sub-head {
  height: 30px;
  padding: 0 10px;
  font-size: 12px;
  font-weight: 600;
  color: var(--crm-text-secondary);
}

.nav-sub-head:hover {
  background: var(--crm-surface-hover);
}

.nav-sub-body {
  padding-left: 10px;
}

.nav-item.sub-item {
  height: 30px;
  font-size: 12.5px;
}

.side-foot {
  flex: 0 0 auto;
  padding: 10px 16px 14px;
  border-top: 0.5px solid var(--crm-hairline);
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.meta {
  font-size: 11px;
  color: var(--crm-text-secondary);
}

.hint {
  font-size: 11px;
  color: var(--crm-text-tertiary);
}
</style>
