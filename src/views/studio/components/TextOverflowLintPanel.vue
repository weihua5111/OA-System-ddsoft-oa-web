<script setup lang="ts">
/**
 * 文字溢出/截断检查浮层（P1-T27-07）。
 *
 * 20260923-chenweihua
 * 依赖：core/textOverflowLint、stores、structureNavIntent
 * 被依赖：editor/index.vue
 */

import { computed, nextTick } from 'vue';
import {
  TEXT_OVERFLOW_REASON_LABEL,
  scanTextOverflow,
  type TextOverflowIssue
} from '../core/textOverflowLint';
import { requestStructureSubTab } from '../core/structureNavIntent';
import { useDocumentStore, useSelectionStore, useUiStore, useViewportStore } from '../stores';

defineOptions({ name: 'StudioTextOverflowLintPanel' });

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const document = useDocumentStore();
const selection = useSelectionStore();
const viewport = useViewportStore();
const ui = useUiStore();

const issues = computed(() => {
  const doc = document.doc;
  if (!doc) return [] as TextOverflowIssue[];
  return scanTextOverflow(
    doc.pages.map(page => ({
      id: page.id,
      name: page.name,
      components: page.components
    }))
  );
});

const summary = computed(() => {
  const by = { 'truncate-x': 0, 'clip-y': 0, 'overflow-visible': 0 };
  for (const item of issues.value) by[item.reason] += 1;
  return { total: issues.value.length, by };
});

function locate(issue: TextOverflowIssue) {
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
  <aside class="studio-text-overflow-lint" role="dialog" aria-label="文字溢出检查">
    <header class="studio-text-overflow-lint__head">
      <span class="i-lucide-wrap-text studio-text-overflow-lint__icon" aria-hidden="true" />
      <span class="studio-text-overflow-lint__title">文字溢出</span>
      <span class="studio-text-overflow-lint__count">{{ summary.total }}</span>
      <button type="button" class="studio-text-overflow-lint__close" title="关闭" @click="emit('close')">
        <span class="i-lucide-x" />
      </button>
    </header>

    <p v-if="summary.total === 0" class="studio-text-overflow-lint__ok">当前文档无溢出/截断文本</p>
    <template v-else>
      <p class="studio-text-overflow-lint__hint">
        截断 {{ summary.by['truncate-x'] }} · 裁切 {{ summary.by['clip-y'] }} · 可见溢出
        {{ summary.by['overflow-visible'] }}
      </p>
      <ul class="studio-text-overflow-lint__list">
        <li v-for="issue in issues" :key="`${issue.pageId}:${issue.nodeId}`">
          <button type="button" class="studio-text-overflow-lint__item" @click="locate(issue)">
            <span class="studio-text-overflow-lint__name">{{ issue.name || issue.type }}</span>
            <span class="studio-text-overflow-lint__meta">
              {{ issue.pageName }} · {{ TEXT_OVERFLOW_REASON_LABEL[issue.reason] }} ·
              {{ Math.round(issue.contentWidth) }}×{{ Math.round(issue.contentHeight) }} /
              {{ Math.round(issue.boxWidth) }}×{{ Math.round(issue.boxHeight) }}
            </span>
          </button>
        </li>
      </ul>
    </template>
  </aside>
</template>
