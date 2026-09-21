<script setup lang="ts">
/**
 * 左栏组件库：按组件集列出主组件，定位到画布或再造实例。
 * 20260919-chenweihua
 */

import { computed } from 'vue';
import { useDocumentStore, useSelectionStore, useViewportStore } from '../../stores';
import type { ComponentDef } from '../../types/component';

defineOptions({ name: 'StudioComponentLibraryPanel' });

const document = useDocumentStore();
const selection = useSelectionStore();
const viewport = useViewportStore();

const groups = computed(() => {
  const defs = document.doc?.componentDefs ?? [];
  const sets = document.doc?.componentSets ?? [];
  const used = new Set<string>();
  const grouped = sets
    .map(set => {
      const members = defs.filter(def => def.setId === set.id);
      for (const def of members) used.add(def.id);
      const axes = Object.keys(set.variantAxes);
      return { id: set.id, name: set.name, axes, members };
    })
    .filter(group => group.members.length > 0);
  return {
    grouped,
    loose: defs.filter(def => !used.has(def.id)),
    empty: defs.length === 0
  };
});

/** 切到主组件所在页并框进视口。主节点已删则什么都不做。 */
function focusMain(def: ComponentDef) {
  const value = document.doc;
  if (!value) return;
  for (const page of value.pages) {
    const node = page.components.find(item => item.id === def.mainNodeId);
    if (!node) continue;
    if (value.currentPageId !== page.id) document.setCurrentPage(page.id);
    selection.set([def.mainNodeId]);
    viewport.fitToRect({ left: node.left, top: node.top, width: node.width, height: node.height });
    return;
  }
}

function onInstance(def: ComponentDef) {
  focusMain(def);
  const id = document.createInstance([def.mainNodeId]);
  if (id) selection.set([id]);
}
</script>

<template>
  <p v-if="groups.empty" class="studio-panel__empty">还没有组件。选中对象后用 Ctrl+Alt+K 创建。</p>
  <template v-else>
    <section v-for="group in groups.grouped" :key="group.id" class="studio-lib">
      <h4 class="studio-group__title">{{ group.name }}</h4>
      <p v-if="group.axes.length" class="studio-panel__hint">{{ group.axes.join(' · ') }}</p>
      <div v-for="def in group.members" :key="def.id" class="studio-lib__row">
        <button type="button" class="studio-lib__name" :title="def.name" @click="focusMain(def)">
          {{ def.name }}
        </button>
        <button type="button" class="studio-chip" title="在当前页创建实例" @click="onInstance(def)">实例</button>
      </div>
    </section>
    <section v-if="groups.loose.length" class="studio-lib">
      <h4 class="studio-group__title">组件</h4>
      <div v-for="def in groups.loose" :key="def.id" class="studio-lib__row">
        <button type="button" class="studio-lib__name" :title="def.name" @click="focusMain(def)">
          {{ def.name }}
        </button>
        <button type="button" class="studio-chip" title="在当前页创建实例" @click="onInstance(def)">实例</button>
      </div>
    </section>
  </template>
</template>

<style scoped>
.studio-lib__row {
  display: flex;
  gap: 6px;
  align-items: center;
  min-height: 28px;
  margin-bottom: 4px;
}

.studio-lib__name {
  flex: 1 1 auto;
  min-width: 0;
  padding: 0;
  overflow: hidden;
  font: inherit;
  font-size: var(--st-font-size-xs);
  color: var(--st-text);
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
  background: transparent;
  border: 0;
}

.studio-lib__name:hover {
  color: var(--st-accent);
}
</style>
