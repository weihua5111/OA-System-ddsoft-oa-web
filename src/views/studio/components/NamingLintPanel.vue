<script setup lang="ts">
/**
 * 命名规范检查浮层：统计未命名对象并一键定位（P1-T27-06）。
 *
 * 20260923-chenweihua
 * 依赖：core/namingLint、stores/document|selection|viewport|ui、structureNavIntent
 * 被依赖：editor/index.vue
 */

import { computed, nextTick } from 'vue';
import { NAMING_REASON_LABEL, scanNaming, type NamingIssue } from '../core/namingLint';
import { requestStructureSubTab } from '../core/structureNavIntent';
import { useDocumentStore, useSelectionStore, useUiStore, useViewportStore } from '../stores';

defineOptions({ name: 'StudioNamingLintPanel' });

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const document = useDocumentStore();
const selection = useSelectionStore();
const viewport = useViewportStore();
const ui = useUiStore();

const issues = computed(() => {
  const doc = document.doc;
  if (!doc) return [] as NamingIssue[];
  return scanNaming(
    doc.pages.map(page => ({
      id: page.id,
      name: page.name,
      components: page.components
    }))
  );
});

const summary = computed(() => {
  const list = issues.value;
  const byReason = { empty: 0, default: 0, 'type-slug': 0, 'numbered-default': 0 };
  for (const item of list) byReason[item.reason] += 1;
  return { total: list.length, byReason };
});

function displayName(issue: NamingIssue): string {
  const raw = issue.name.trim();
  return raw || '（空）';
}

function locate(issue: NamingIssue) {
  const doc = document.doc;
  if (!doc) return;
  if (doc.currentPageId !== issue.pageId) document.setCurrentPage(issue.pageId);
  ui.setLeftTab('structure');
  if (ui.leftCollapsed) ui.toggleLeftCollapse();
  requestStructureSubTab('layers');
  selection.set([issue.nodeId]);
  viewport.fitToRect({
    left: issue.left,
    top: issue.top,
    width: Math.max(1, issue.width),
    height: Math.max(1, issue.height)
  });
  nextTick(() => {
    globalThis.document.getElementById(`studio-layer-${issue.nodeId}`)?.scrollIntoView({ block: 'nearest' });
  }).catch(() => undefined);
}
</script>

<template>
  <aside class="studio-naming-lint" role="dialog" aria-label="命名规范检查">
    <header class="studio-naming-lint__head">
      <span class="i-lucide-text-cursor-input studio-naming-lint__icon" aria-hidden="true" />
      <span class="studio-naming-lint__title">命名检查</span>
      <span class="studio-naming-lint__count">{{ summary.total }}</span>
      <button type="button" class="studio-naming-lint__close" title="关闭" @click="emit('close')">
        <span class="i-lucide-x" />
      </button>
    </header>

    <p v-if="summary.total === 0" class="studio-naming-lint__ok">当前文档无默认/空名称对象</p>
    <template v-else>
      <p class="studio-naming-lint__hint">
        默认名 {{ summary.byReason.default }} · 空
        {{ summary.byReason.empty }} · slug {{ summary.byReason['type-slug'] }} · 序号
        {{ summary.byReason['numbered-default'] }}
      </p>
      <ul class="studio-naming-lint__list">
        <li v-for="issue in issues" :key="`${issue.pageId}:${issue.nodeId}`">
          <button type="button" class="studio-naming-lint__item" @click="locate(issue)">
            <span class="studio-naming-lint__name">{{ displayName(issue) }}</span>
            <span class="studio-naming-lint__meta">
              {{ issue.pageName }} · {{ NAMING_REASON_LABEL[issue.reason] }}
            </span>
          </button>
        </li>
      </ul>
    </template>
  </aside>
</template>
