<script setup lang="ts">
/**
 * 20261228-AUDIT-FALLBACK：显式传统视图（兜底）专用左侧菜单壳。
 *
 * 仅在 /audit/traditional/** 路径下由 audit-shell 挂载；传统路径不渲染 AI 六主入口 AuditSidebar
 * （side-primary / side-all-tools 不出现）。数据源只读复用 nav.ts 的 AUDIT_CATEGORIES / AUDIT_NAV_ALL
 * 旧审计分组导航；所有菜单项点击均跳转显式兜底路径 /audit/traditional/<原 path>，绝不跳回 /audit/<path> AI 路由。
 *
 * 注意：本组件刻意放在 shell/ 目录，不修改 A 负责的 src/views/audit/traditional/** 目录。
 */
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { AUDIT_CATEGORIES, AUDIT_ICONS, AUDIT_NAV_ALL, type AuditNavItem } from '../nav';
import { useAuditI18n } from '../locales';
import { TRADITIONAL_DIRECTORY_PATH, traditionalPathForAiPath } from '../traditional/fallback';

const route = useRoute();
const router = useRouter();
const { messages, tNav, tGroup, tCategory } = useAuditI18n();

const keyword = ref('');
/** 大类折叠状态；搜索时强制展开以呈现过滤结果 */
const collapsedCats = ref<Set<string>>(new Set());
/** 20261229-chenweihua：子级分组折叠状态（键为「大类 key/分组名」），默认展开；搜索时同样强制展开 */
const collapsedGroups = ref<Set<string>>(new Set());

interface TraditionalGroup {
  group: string;
  items: AuditNavItem[];
}
interface TraditionalCategory {
  key: string;
  title: string;
  groups: TraditionalGroup[];
}

const filteredItems = computed<AuditNavItem[]>(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return AUDIT_NAV_ALL;
  return AUDIT_NAV_ALL.filter(item => {
    const title = (tNav(item) || item.title || '').toLowerCase();
    const path = (item.path || '').toLowerCase();
    const group = (item.group || '').toLowerCase();
    return title.includes(kw) || path.includes(kw) || group.includes(kw);
  });
});

/** 按 7 大类 → 24 分组组织；未归入大类的低频项落到末尾「更多低频」兜底分组（与 AllToolsDrawer 同口径）。 */
const categories = computed<TraditionalCategory[]>(() => {
  const result: TraditionalCategory[] = [];
  const used = new Set<string>();
  const visible = filteredItems.value;

  for (const cat of AUDIT_CATEGORIES) {
    const groups: TraditionalGroup[] = [];
    for (const groupName of cat.groups) {
      const items = visible.filter(item => item.group === groupName);
      if (items.length) {
        groups.push({ group: groupName, items });
        items.forEach(item => used.add(`${item.group}/${item.path}`));
      }
    }
    if (groups.length) result.push({ key: cat.key, title: cat.title, groups });
  }

  const leftover = visible.filter(item => !used.has(`${item.group}/${item.path}`));
  if (leftover.length) {
    const map = new Map<string, AuditNavItem[]>();
    for (const item of leftover) {
      const list = map.get(item.group) ?? [];
      list.push(item);
      map.set(item.group, list);
    }
    result.push({
      key: '__traditional_more__',
      title: messages.value.sidebar.allToolsMore,
      groups: [...map.entries()].map(([group, items]) => ({ group, items }))
    });
  }

  return result;
});

function isCatCollapsed(key: string): boolean {
  if (keyword.value.trim()) return false;
  return collapsedCats.value.has(key);
}

function toggleCat(key: string): void {
  const next = new Set(collapsedCats.value);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  collapsedCats.value = next;
}

/** 20261229-chenweihua：子级分组是否折叠 */
function isGroupCollapsed(key: string): boolean {
  if (keyword.value.trim()) return false;
  return collapsedGroups.value.has(key);
}

/** 20261229-chenweihua：切换子级分组折叠/展开 */
function toggleGroup(key: string): void {
  const next = new Set(collapsedGroups.value);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  collapsedGroups.value = next;
}

/** 原 AI 相对 path（如 risk/list）→ 显式传统兜底路径 /audit/traditional/risk/list */
function targetFor(item: AuditNavItem): string {
  return traditionalPathForAiPath(`/audit/${item.path}`);
}

function isActive(item: AuditNavItem): boolean {
  return route.path === targetFor(item);
}

function goItem(item: AuditNavItem): void {
  const target = targetFor(item);
  if (route.path === target) return;
  router.push(target).catch(() => undefined);
}

function goDirectory(): void {
  if (route.path === TRADITIONAL_DIRECTORY_PATH) return;
  router.push(TRADITIONAL_DIRECTORY_PATH).catch(() => undefined);
}
</script>

<template>
  <aside class="traditional-sidebar" data-testid="traditional-sidebar">
    <div class="ts-head">
      <div class="ts-title">
        <svg
          class="ts-title__ico"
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
          <path :d="AUDIT_ICONS.tree" />
        </svg>
        <strong>GRC · 风险内控审计(传统)</strong>
      </div>
      <div class="ts-search">
        <svg
          class="ts-search__ico"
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
          <circle cx="11" cy="11" r="7" />
          <path d="M21 21l-4.3-4.3" />
        </svg>
        <input
          v-model="keyword"
          type="search"
          class="ts-search__input"
          data-testid="traditional-sidebar-search"
          :placeholder="messages.sidebar.traditionalSearch"
          :aria-label="messages.sidebar.traditionalSearch"
        />
      </div>
    </div>

    <nav class="ts-nav" :aria-label="messages.sidebar.traditionalFallback">
      <div class="ts-list">
        <section
          v-for="cat in categories"
          :key="cat.key"
          class="nav-cat"
          data-testid="traditional-menu-category"
          :data-category="cat.key"
        >
          <button type="button" class="cat-head" :aria-expanded="!isCatCollapsed(cat.key)" @click="toggleCat(cat.key)">
            <span class="cat-head__title">{{ tCategory(cat.title) }}</span>
            <svg
              class="cat-head__caret"
              :class="{ open: !isCatCollapsed(cat.key) }"
              viewBox="0 0 24 24"
              width="13"
              height="13"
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

          <div v-show="!isCatCollapsed(cat.key)" class="cat-body">
            <div
              v-for="group in cat.groups"
              :key="group.group"
              class="nav-group"
              data-testid="traditional-menu-group"
              :data-group="group.group"
            >
              <!-- 20261229-chenweihua：子级分组标题可折叠，交互与预约子系统侧栏分组一致 -->
              <button
                v-if="group.group !== cat.title"
                type="button"
                class="group-title"
                :aria-expanded="!isGroupCollapsed(`${cat.key}/${group.group}`)"
                @click="toggleGroup(`${cat.key}/${group.group}`)"
              >
                <span class="group-title__text">{{ tGroup(group.group) }}</span>
                <svg
                  class="group-title__caret"
                  :class="{ open: !isGroupCollapsed(`${cat.key}/${group.group}`) }"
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
              <ul
                v-show="group.group === cat.title || !isGroupCollapsed(`${cat.key}/${group.group}`)"
                class="nav-items"
              >
                <li v-for="item in group.items" :key="`${item.group}/${item.path}`">
                  <a
                    :href="targetFor(item)"
                    class="nav-item ts-item"
                    :class="{ active: isActive(item) }"
                    data-testid="traditional-menu-item"
                    :data-path="item.path"
                    :title="tNav(item) || item.title"
                    :aria-current="isActive(item) ? 'page' : undefined"
                    @click.prevent="goItem(item)"
                  >
                    <svg
                      class="nav-ico"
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
                      <path :d="AUDIT_ICONS[item.icon] || AUDIT_ICONS.dashboard" />
                    </svg>
                    <span class="nav-label">{{ tNav(item) || item.title || item.path }}</span>
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </section>

        <p v-if="categories.length === 0" class="ts-empty">{{ messages.sidebar.allToolsEmpty }}</p>
      </div>
    </nav>

    <div class="ts-foot">
      <a
        :href="TRADITIONAL_DIRECTORY_PATH"
        class="ts-directory"
        data-testid="traditional-sidebar-directory"
        :title="messages.workspace.traditional.directoryLink"
        :aria-label="messages.workspace.traditional.directoryLink"
        @click.prevent="goDirectory"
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
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
        <span class="nav-label">{{ messages.workspace.traditional.directoryLink }}</span>
      </a>
    </div>
  </aside>
</template>

<style scoped>
/* 视觉对齐旧 AuditSidebar 的 .audit-side/.nav/.nav-cat/.cat-head/.nav-item，
   但根节点使用独立 .traditional-sidebar 与 data-testid，避免 E2E 误判 AI 侧栏仍在。 */
.traditional-sidebar {
  flex: 0 0 220px;
  width: 220px;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: var(--pv-surface);
  border-right: 1px solid var(--pv-border-soft);
}
.ts-head {
  flex: 0 0 auto;
  padding: 12px 12px 8px;
}
.ts-title {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 9px;
  color: var(--pv-text-2);
  font-size: 12.5px;
  font-weight: 600;
}
.ts-title__ico {
  flex: 0 0 auto;
  color: var(--pv-muted);
}
.ts-search {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 9px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.ts-search__ico {
  flex: 0 0 auto;
  color: var(--pv-muted);
}
.ts-search__input {
  flex: 1 1 auto;
  min-width: 0;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  line-height: 1;
}
.ts-search__input::placeholder {
  color: var(--pv-muted);
}
.ts-nav {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.ts-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 2px 8px 10px;
}
.nav-cat {
  margin-bottom: 2px;
}
.cat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  width: 100%;
  height: 30px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12.5px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}
.cat-head:hover {
  background: var(--pv-fill);
  color: var(--pv-text);
}
.cat-head__title {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.cat-head__caret {
  flex: 0 0 auto;
  color: var(--pv-muted);
  transition: transform 0.18s ease;
}
.cat-head__caret.open {
  transform: rotate(180deg);
}
.cat-body {
  padding-bottom: 2px;
}
.nav-group {
  margin-top: 2px;
}
/* 20261229-chenweihua：子级分组标题改为可折叠按钮，样式与预约侧栏分组一致 */
.group-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  width: 100%;
  margin: 4px 0 2px;
  padding: 4px 10px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-muted);
  letter-spacing: 0.02em;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}
.group-title:hover {
  background: var(--pv-fill);
  color: var(--pv-text-2);
}
.group-title__text {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.group-title__caret {
  flex: 0 0 auto;
  color: var(--pv-muted);
  transition: transform 0.18s ease;
}
.group-title__caret.open {
  transform: rotate(180deg);
}
.nav-items {
  margin: 0;
  padding: 0;
  list-style: none;
}
.ts-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 30px;
  padding: 5px 10px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12.5px;
  line-height: 1.35;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}
.ts-item:hover {
  background: var(--pv-fill);
  color: var(--pv-text);
}
.ts-item .nav-ico {
  flex: 0 0 auto;
  opacity: 0.85;
}
.ts-item .nav-label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
/* 传统菜单自身的当前项激活态（旧菜单 primary 软底，仅作用于传统侧栏） */
.ts-item.active {
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-weight: 600;
}
.ts-item.active .nav-ico {
  opacity: 1;
}
.ts-empty {
  margin: 18px 10px;
  font-size: 12px;
  color: var(--pv-muted);
  text-align: center;
}
.ts-foot {
  flex: 0 0 auto;
  padding: 8px;
  border-top: 1px dashed var(--pv-border-soft);
}
.ts-directory {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 30px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-muted);
  font-size: 12px;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}
.ts-directory:hover {
  background: var(--pv-fill);
  color: var(--pv-text-2);
}
@media (max-width: 1100px) {
  .traditional-sidebar {
    flex-basis: 196px;
    width: 196px;
  }
}
@media (max-width: 900px) {
  .traditional-sidebar {
    flex-basis: 176px;
    width: 176px;
  }
  .ts-item {
    font-size: 12px;
  }
}
</style>
