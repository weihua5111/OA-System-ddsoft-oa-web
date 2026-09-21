<script setup lang="ts">
/**
 * 左栏模板库：6 套内置白板模板，插入当前页。
 * 20260919-chenweihua
 */

import { useDocumentStore, useSelectionStore, useViewportStore } from '../../stores';
import { BOARD_TEMPLATES, type BoardTemplate } from '../../templates/catalog';
import { layoutTemplateConnectors, nodesBounds, templateOrigin } from '../../templates/apply';

defineOptions({ name: 'StudioTemplatePanel' });

const document = useDocumentStore();
const selection = useSelectionStore();
const viewport = useViewportStore();

function insert(template: BoardTemplate) {
  if (!document.currentPage) return;
  const origin = templateOrigin(viewport.view, viewport.size);
  const nodes = template.build(origin.left, origin.top);
  layoutTemplateConnectors(nodes);
  document.addComponents(nodes, '插入模板');
  selection.set(nodes.map(n => n.id));
  const box = nodesBounds(nodes);
  if (box) viewport.fitToRect(box);
}
</script>

<template>
  <div class="studio-templates">
    <p class="studio-panel__hint">插入到当前页视口附近，可撤销。</p>
    <article v-for="item in BOARD_TEMPLATES" :key="item.id" class="studio-template-card">
      <div class="studio-template-card__body">
        <h4 class="studio-template-card__title">{{ item.name }}</h4>
        <p class="studio-template-card__desc">{{ item.desc }}</p>
      </div>
      <button type="button" class="studio-chip" @click="insert(item)">插入</button>
    </article>
  </div>
</template>

<style scoped>
.studio-templates {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.studio-template-card {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 10px 12px;
  background: var(--st-bg);
  border: 1px solid var(--st-border);
  border-radius: 8px;
}

.studio-template-card__body {
  flex: 1 1 auto;
  min-width: 0;
}

.studio-template-card__title {
  margin: 0 0 4px;
  font-size: var(--st-font-size-sm);
  font-weight: 600;
  color: var(--st-text);
}

.studio-template-card__desc {
  margin: 0;
  font-size: var(--st-font-size-xs);
  line-height: 1.5;
  color: var(--st-text-3);
}
</style>
