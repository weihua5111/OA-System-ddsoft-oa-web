<script setup lang="ts">
// 20261225-chenweihua：内控审计子系统左侧导航（品牌区 + 分组导航），结构对齐 CrmSidebar。
// 20261226-chenweihua：按业务类型做两级折叠（大类 → 分组 → 页面）+ 搜索，解决 40 个分组扁平堆叠。
// 分组与顺序只读 nav.ts 的 AUDIT_CATEGORIES / AUDIT_NAV，不在组件内另写菜单。
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { AUDIT_CATEGORIES, AUDIT_ICONS, AUDIT_NAV, type AuditNavItem } from '../nav';

const route = useRoute();
const router = useRouter();

const keyword = ref('');
const openKey = ref('');

function isActive(path: string): boolean {
  const full = `/audit/${path}`;
  if (route.path === full || route.path.startsWith(`${full}/`)) return true;
  // RCM 详情 /audit/rcm/:id 命中镜像列表菜单
  if (path === 'rcm/list' && route.path.startsWith('/audit/rcm/')) return true;
  return false;
}

/** 当前路由所属大类（无匹配时回退第一个大类） */
const activeCategoryKey = computed(() => {
  const active = AUDIT_NAV.find(item => isActive(item.path));
  const category = active ? AUDIT_CATEGORIES.find(c => c.groups.includes(active.group)) : null;
  return category?.key || AUDIT_CATEGORIES[0]?.key || '';
});

watch(
  activeCategoryKey,
  key => {
    if (key && !keyword.value) openKey.value = key;
  },
  { immediate: true }
);

function toggleCategory(key: string): void {
  if (keyword.value.trim()) return;
  openKey.value = openKey.value === key ? '' : key;
}

const categories = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  const match = (item: AuditNavItem, categoryTitle: string): boolean => {
    if (!kw) return true;
    return [item.title, item.path, item.group, categoryTitle].some(text => text.toLowerCase().includes(kw));
  };
  return AUDIT_CATEGORIES.map(category => {
    const total = AUDIT_NAV.filter(item => category.groups.includes(item.group)).length;
    const groups = category.groups
      .map(title => ({
        title,
        items: AUDIT_NAV.filter(item => item.group === title && match(item, category.title))
      }))
      .filter(group => group.items.length > 0);
    return { ...category, total, groups };
  }).filter(category => category.groups.length > 0);
});

function isOpen(key: string): boolean {
  return keyword.value.trim().length > 0 || openKey.value === key;
}

const totalCount = AUDIT_NAV.length;

function go(item: AuditNavItem): void {
  const category = AUDIT_CATEGORIES.find(c => c.groups.includes(item.group));
  if (category) openKey.value = category.key;
  if (keyword.value) keyword.value = '';
  if (route.path === `/audit/${item.path}`) return;
  router.push(`/audit/${item.path}`);
}
</script>

<template>
  <aside class="audit-side">
    <div class="brand">
      <div class="brand-mark">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      </div>
      <div class="brand-text">
        <strong>内控审计</strong>
        <span>GRC · 风险内控一体化 · {{ totalCount }} 项</span>
      </div>
    </div>

    <div class="nav-search-wrap">
      <input v-model="keyword" class="nav-search" type="search" placeholder="搜索菜单 / 路由" aria-label="搜索菜单" />
    </div>

    <nav class="nav">
      <div v-for="cat in categories" :key="cat.key" class="nav-cat">
        <button
          type="button"
          class="cat-head"
          :class="{ open: isOpen(cat.key) }"
          :aria-expanded="isOpen(cat.key)"
          :title="cat.title"
          @click="toggleCategory(cat.key)"
        >
          <svg
            class="cat-ico"
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path :d="AUDIT_ICONS[cat.icon] || AUDIT_ICONS.dashboard" />
          </svg>
          <span class="cat-title">{{ cat.title }}</span>
          <span class="cat-count">{{ cat.total }}</span>
          <svg
            class="cat-chevron"
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>

        <div v-show="isOpen(cat.key)" class="cat-body">
          <div v-for="g in cat.groups" :key="g.title" class="nav-group">
            <div class="nav-title">{{ g.title }}</div>
            <button
              v-for="it in g.items"
              :key="it.path"
              type="button"
              class="nav-item"
              :class="{ active: isActive(it.path) }"
              :title="it.title"
              @click="go(it)"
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
                <path :d="AUDIT_ICONS[it.icon] || AUDIT_ICONS.dashboard" />
              </svg>
              <span class="nav-label">{{ it.title }}</span>
            </button>
          </div>
        </div>
      </div>
      <div v-if="categories.length === 0" class="nav-empty">无匹配菜单</div>
    </nav>
  </aside>
</template>

<style scoped>
.audit-side {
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
  gap: 12px;
  padding: 16px;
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
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.4;
  white-space: nowrap;
}
.brand-text span {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  letter-spacing: 0.02em;
  white-space: nowrap;
}
.nav-search-wrap {
  padding: 0 10px 8px;
}
.nav-search {
  width: 100%;
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-bg);
  color: var(--pv-text);
  font-size: 12px;
  outline: none;
}
.nav-search::placeholder {
  color: var(--pv-muted);
}
.nav-search:focus {
  border-color: var(--pv-primary);
}
.nav {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 8px 16px;
}
.nav-cat + .nav-cat {
  margin-top: 4px;
}
.cat-head {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 36px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}
.cat-head:hover {
  background: var(--pv-fill);
}
.cat-ico {
  flex: 0 0 auto;
  color: var(--pv-primary);
  opacity: 0.9;
}
.cat-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.cat-count {
  flex: 0 0 auto;
  padding: 0 6px;
  height: 16px;
  line-height: 16px;
  border-radius: 8px;
  background: var(--pv-fill);
  color: var(--pv-muted);
  font-size: 11px;
  font-weight: 500;
}
.cat-chevron {
  flex: 0 0 auto;
  color: var(--pv-muted);
  transition: transform 0.15s ease;
}
.cat-head.open .cat-chevron {
  transform: rotate(180deg);
}
.cat-body {
  padding: 2px 0 6px;
}
.nav-group + .nav-group {
  margin-top: 8px;
}
/* 20261227-chenweihua：分组标题直接使用系统主题色，和下方灰调菜单项（.nav-label）明确区分层级 */
.nav-title {
  padding: 4px 12px;
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-primary);
  letter-spacing: 0.06em;
  white-space: nowrap;
}
.nav-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 34px;
  padding: 0 12px;
  border: 0;
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 13px;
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
.nav-ico {
  flex: 0 0 auto;
  opacity: 0.85;
}
.nav-label {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.nav-empty {
  padding: 16px 12px;
  color: var(--pv-muted);
  font-size: 12px;
  text-align: center;
}
/* 规范 §2.4：≤900px 侧栏收成 64px 图标列（title 提示保留） */
@media (max-width: 900px) {
  .audit-side {
    width: 64px;
    flex: 0 0 64px;
  }
  .brand {
    justify-content: center;
    padding: 16px 0;
  }
  .brand-text,
  .nav-search-wrap,
  .cat-title,
  .cat-count,
  .cat-chevron,
  .nav-title,
  .nav-label {
    display: none;
  }
  .nav {
    padding: 0 8px 16px;
  }
  .cat-head {
    justify-content: center;
    padding: 0;
  }
  .nav-item {
    justify-content: center;
    padding: 0;
  }
  .nav-group + .nav-group {
    margin-top: 8px;
    padding-top: 8px;
    border-top: 1px solid var(--pv-border-soft);
  }
}
</style>
