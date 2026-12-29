<script setup lang="ts">
/**
 * 20261228-AUDIT-FALLBACK：传统视图（兜底）目录 / 缺页说明页。
 * - `/audit/traditional`：展示 333 个可用传统旧页目录；
 * - `/audit/traditional/<无独立旧页路径>`：顶部展示缺页说明 + 同一目录；
 * - 左侧传统菜单壳由 audit-shell 的 TraditionalAuditSidebar 负责，本页只渲染主内容。
 */
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { TRADITIONAL_PAGE_COUNT, getTraditionalPages } from '@/router/routes/audit-traditional-routes';

const route = useRoute();
const router = useRouter();

const keyword = ref('');
const pages = getTraditionalPages();

const isMissing = computed(() => route.name !== 'audit_traditional_index');
const missingRel = computed(() => {
  const raw = Array.isArray(route.params.pathMatch) ? route.params.pathMatch.join('/') : String(route.params.pathMatch ?? '');
  return raw.replace(/^\/+/, '');
});
const missingIsWorkspace = computed(() => missingRel.value === 'workspace');

const filteredPages = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return pages;
  return pages.filter(
    page => page.title.toLowerCase().includes(kw) || page.path.toLowerCase().includes(kw) || page.name.toLowerCase().includes(kw)
  );
});

function openPage(fullPath: string): void {
  if (route.path === fullPath) return;
  router.push(fullPath).catch(() => undefined);
}
</script>

<template>
  <section class="traditional-directory" data-testid="traditional-directory">
    <header class="td-head">
      <div>
        <h1 class="td-title">传统页面目录</h1>
        <p class="td-desc">
          以下为保留的旧审计页面，仅在显式进入传统视图（兜底）时可访问；默认 <code>/audit/**</code> 仍全部进入 AI 原生页面。
        </p>
      </div>
      <div class="td-count" data-testid="traditional-dir-count">共 {{ TRADITIONAL_PAGE_COUNT }} 个传统页面</div>
    </header>

    <div v-if="isMissing" class="td-notice" data-testid="traditional-missing-notice" role="status">
      <template v-if="missingIsWorkspace">
        智能工作台为 AI 原生主入口，无传统旧页。该路径暂无独立传统旧页（可能已迁移为 AI 原生页面或平台能力重定向），以下为可用的传统页面列表。
      </template>
      <template v-else>
        该路径暂无独立传统旧页（可能已迁移为 AI 原生页面或平台能力重定向），以下为可用的传统页面列表。
      </template>
      <code v-if="missingRel" class="td-missing-path">/audit/traditional/{{ missingRel }}</code>
    </div>

    <div class="td-toolbar">
      <input
        v-model="keyword"
        class="td-search"
        type="search"
        placeholder="搜索传统页面名称或路径"
        aria-label="搜索传统页面"
        data-testid="traditional-dir-search"
      />
      <span class="td-filter-count">显示 {{ filteredPages.length }} / {{ pages.length }}</span>
    </div>

    <div class="td-grid">
      <a
        v-for="page in filteredPages"
        :key="page.name"
        class="td-item"
        :href="page.fullPath"
        :title="`${page.title}（${page.fullPath}）`"
        data-testid="traditional-dir-item"
        :data-path="page.path"
        @click.prevent="openPage(page.fullPath)"
      >
        <span class="td-item-title">{{ page.title }}</span>
        <span class="td-item-path">{{ page.path }}</span>
      </a>
    </div>
    <div v-if="filteredPages.length === 0" class="td-empty" data-testid="traditional-dir-empty">无匹配的传统页面</div>
  </section>
</template>

<style scoped>
.traditional-directory {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  padding: 18px 22px 28px;
}
.td-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.td-title {
  margin: 0 0 6px;
  font-size: 18px;
  font-weight: 600;
  color: var(--pv-text, #1f2937);
}
.td-desc {
  margin: 0;
  max-width: 780px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--pv-muted, #6b7280);
}
.td-desc code {
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--pv-fill, rgba(0, 0, 0, 0.04));
}
.td-count {
  flex: 0 0 auto;
  padding: 5px 12px;
  border: 1px solid var(--pv-border-soft, #e5e7eb);
  border-radius: 999px;
  background: var(--pv-surface, #fff);
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-primary, #2563eb);
}
.td-notice {
  padding: 10px 14px;
  border: 1px solid var(--pv-border-soft, #e5e7eb);
  border-left: 3px solid var(--pv-primary, #2563eb);
  border-radius: 6px;
  background: var(--pv-surface, #fff);
  font-size: 13px;
  line-height: 1.7;
  color: var(--pv-text-2, #4b5563);
}
.td-missing-path {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--pv-fill, rgba(0, 0, 0, 0.04));
  font-size: 12px;
}
.td-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
}
.td-search {
  width: 280px;
  max-width: 100%;
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--pv-border-soft, #e5e7eb);
  border-radius: 6px;
  background: var(--pv-surface, #fff);
  font-size: 13px;
  color: var(--pv-text, #1f2937);
}
.td-filter-count {
  font-size: 12px;
  color: var(--pv-muted, #6b7280);
}
.td-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 8px;
}
.td-item {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  padding: 9px 11px;
  border: 1px solid var(--pv-border-soft, #e5e7eb);
  border-radius: 6px;
  background: var(--pv-surface, #fff);
  color: inherit;
  text-decoration: none;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease;
}
.td-item:hover {
  border-color: var(--pv-primary, #2563eb);
  box-shadow: 0 2px 8px rgb(0 0 0 / 0.06);
}
.td-item-title {
  overflow: hidden;
  font-size: 13px;
  font-weight: 500;
  color: var(--pv-text, #1f2937);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.td-item-path {
  overflow: hidden;
  font-size: 11px;
  color: var(--pv-muted, #6b7280);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.td-empty {
  padding: 24px;
  text-align: center;
  font-size: 13px;
  color: var(--pv-muted, #6b7280);
}
</style>