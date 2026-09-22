<script setup lang="ts">
/**
 * 左栏模板库：组件预设 + 页面模板（P1-T26-13）+ 白板模板（M12）。
 * 插入当前页视口附近，可撤销。20260922-chenweihua
 */

import { useDocumentStore, useSelectionStore, useViewportStore } from '../../stores';
import { BOARD_TEMPLATES, type BoardTemplate } from '../../templates/catalog';
import { PAGE_TEMPLATES, type PageTemplate } from '../../templates/pageTemplates';
import {
  groupUiComponentPresets,
  type UiComponentPreset
} from '../../templates/uiPresets';
import { layoutTemplateConnectors, nodesBounds, templateOrigin } from '../../templates/apply';
import type { ComponentSchema } from '../../types/schema';

defineOptions({ name: 'StudioTemplatePanel' });

const document = useDocumentStore();
const selection = useSelectionStore();
const viewport = useViewportStore();

/** 分组一次算完；预设表静态，无需响应式深追踪。20260922-chenweihua */
const uiGroups = groupUiComponentPresets();

function insertNodes(nodes: ComponentSchema[], label: string) {
  if (!document.currentPage || nodes.length === 0) return;
  layoutTemplateConnectors(nodes);
  document.addComponents(nodes, label);
  selection.set(nodes.map(n => n.id));
  const box = nodesBounds(nodes);
  if (box) viewport.fitToRect(box);
}

function insertBoard(template: BoardTemplate) {
  const origin = templateOrigin(viewport.view, viewport.size);
  insertNodes(template.build(origin.left, origin.top), '插入模板');
}

function insertPage(template: PageTemplate) {
  const origin = templateOrigin(viewport.view, viewport.size);
  insertNodes(template.build(origin.left, origin.top), '插入页面模板');
}

function insertUiPreset(preset: UiComponentPreset) {
  const origin = templateOrigin(viewport.view, viewport.size);
  insertNodes(preset.build(origin.left, origin.top), '插入组件预设');
}
</script>

<template>
  <div class="studio-templates">
    <p class="studio-panel__hint">插入到当前页视口附近，可撤销。</p>

    <h4 class="studio-templates__section">组件预设</h4>
    <section v-for="group in uiGroups" :key="group.group" class="studio-templates__group">
      <div class="studio-templates__group-title">{{ group.label }}</div>
      <div class="studio-templates__chips">
        <button
          v-for="item in group.items"
          :key="item.id"
          type="button"
          class="studio-chip studio-templates__chip"
          :title="item.desc"
          @click="insertUiPreset(item)"
        >
          <span :class="item.icon" class="studio-templates__chip-icon" />
          {{ item.label }}
        </button>
      </div>
    </section>

    <h4 class="studio-templates__section">页面模板</h4>
    <article v-for="item in PAGE_TEMPLATES" :key="item.id" class="studio-template-card">
      <div class="studio-template-card__body">
        <h4 class="studio-template-card__title">{{ item.name }}</h4>
        <p class="studio-template-card__desc">{{ item.desc }}</p>
      </div>
      <button type="button" class="studio-chip" @click="insertPage(item)">插入</button>
    </article>

    <h4 class="studio-templates__section">白板模板</h4>
    <article v-for="item in BOARD_TEMPLATES" :key="item.id" class="studio-template-card">
      <div class="studio-template-card__body">
        <h4 class="studio-template-card__title">{{ item.name }}</h4>
        <p class="studio-template-card__desc">{{ item.desc }}</p>
      </div>
      <button type="button" class="studio-chip" @click="insertBoard(item)">插入</button>
    </article>
  </div>
</template>

<style scoped>
.studio-templates {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.studio-templates__section {
  margin: 8px 0 0;
  font-size: var(--st-font-size-xs);
  font-weight: 600;
  color: var(--st-text-2);
  letter-spacing: 0.02em;
}

.studio-templates__section:first-of-type {
  margin-top: 0;
}

.studio-templates__group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.studio-templates__group-title {
  font-size: var(--st-font-size-xs);
  color: var(--st-text-3);
}

.studio-templates__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.studio-templates__chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.studio-templates__chip-icon {
  font-size: 12px;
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
