<script setup lang="ts">
/**
 * 左栏组件库：搜索 + 缩略图 + 定位/造实例 + 双击重命名（P2-T32-02/03）。
 * 20260919-chenweihua / 20260923 缩略图与搜索 / 命名联动
 */

import { computed, nextTick, ref, watch } from 'vue';
import { componentThumbnailDataUrl, findMainNode } from '../../core/component/thumbnail';
import { useDocumentStore, useSelectionStore, useViewportStore } from '../../stores';
import type { ComponentDef } from '../../types/component';

const props = withDefaults(
  defineProps<{
    /** 外部搜索词（资产面板传入时隐藏本地搜索框） */
    keyword?: string;
    /** 隐藏本地搜索（由父级统一搜） */
    hideSearch?: boolean;
    /** 搜索框是否展开（左栏标题栏的搜索按钮控制）；默认展开，便于单独使用 */
    searchOpen?: boolean;
  }>(),
  { keyword: undefined, hideSearch: false, searchOpen: true }
);

defineOptions({ name: 'StudioComponentLibraryPanel' });

const document = useDocumentStore();
const selection = useSelectionStore();
const viewport = useViewportStore();

const localKeyword = ref('');

const effectiveKeyword = computed(() => {
  const external = props.keyword;
  const raw = external !== undefined ? external : localKeyword.value;
  return raw.trim().toLowerCase();
});

watch(
  () => props.keyword,
  value => {
    if (value !== undefined) localKeyword.value = value;
  }
);

/**
 * 20260930-chenweihua：左栏标题栏的搜索按钮收起搜索框时清空关键词，
 * 避免「看不到搜索框，列表却还在过滤」。
 * 外部关键词模式下搜索词归父级（资产面板）持有，这里不动。
 */
watch(
  () => props.searchOpen,
  open => {
    if (!open && props.keyword === undefined) localKeyword.value = '';
  }
);

const groups = computed(() => {
  const defs = document.doc?.componentDefs ?? [];
  const sets = document.doc?.componentSets ?? [];
  const kw = effectiveKeyword.value;
  const match = (def: ComponentDef) => !kw || def.name.toLowerCase().includes(kw);
  const used = new Set<string>();
  const grouped = sets
    .map(set => {
      const members = defs.filter(def => def.setId === set.id && match(def));
      for (const def of members) used.add(def.id);
      const axes = Object.keys(set.variantAxes);
      return { id: set.id, name: set.name, axes, members };
    })
    .filter(group => group.members.length > 0);
  const loose = defs.filter(def => !used.has(def.id) && match(def));
  return {
    grouped,
    loose,
    empty: defs.length === 0,
    noMatch: defs.length > 0 && grouped.length === 0 && loose.length === 0
  };
});

/** 缩略图：按 def 缓存到 computed 依赖的 map，结构版本变自动失效。20260923-chenweihua */
const thumbByDefId = computed(() => {
  const value = document.doc;
  const map = new Map<string, string>();
  if (!value) return map;
  const pages = value.pages;
  for (const def of value.componentDefs ?? []) {
    const main = findMainNode(pages, def.mainNodeId);
    map.set(def.id, componentThumbnailDataUrl(main, def.structureVersion));
  }
  return map;
});

function thumbOf(def: ComponentDef): string {
  return thumbByDefId.value.get(def.id) ?? '';
}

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
  const id = document.createInstance([def.mainNodeId]);
  if (id) selection.set([id]);
}

/** 双击名称行内重命名。20260923-chenweihua */
const editingDefId = ref<string | null>(null);
const editingName = ref('');
const renameInputRef = ref<HTMLInputElement | null>(null);

function beginRename(def: ComponentDef, event: Event) {
  event.preventDefault();
  event.stopPropagation();
  editingDefId.value = def.id;
  editingName.value = def.name;
  nextTick(() => {
    renameInputRef.value?.focus();
    renameInputRef.value?.select();
  });
}

/** blur 与 enter 可能连打两次，防重复提交。20260923-chenweihua */
let renameCommitting = false;
function commitRename() {
  if (renameCommitting) return;
  const id = editingDefId.value;
  if (!id) return;
  renameCommitting = true;
  const name = editingName.value.trim();
  editingDefId.value = null;
  if (name) document.renameComponentDef(id, name);
  renameCommitting = false;
}

function cancelRename() {
  editingDefId.value = null;
}
</script>

<template>
  <div class="studio-lib-panel">
    <p v-if="document.componentNotice" class="studio-panel__hint" role="status">{{ document.componentNotice }}</p>
    <label v-if="!hideSearch && searchOpen" class="studio-search">
      <span class="studio-search__icon i-lucide-search" />
      <input
        v-model="localKeyword"
        class="studio-search__input"
        type="search"
        placeholder="搜索组件"
        data-component-lib-search
      />
    </label>

    <p v-if="groups.empty" class="studio-panel__empty">还没有组件。选中对象后用 Ctrl+Alt+K 创建。</p>
    <p v-else-if="groups.noMatch" class="studio-panel__empty">没有匹配的组件</p>
    <template v-else>
      <section v-for="group in groups.grouped" :key="group.id" class="studio-lib">
        <h4 class="studio-group__title">{{ group.name }}</h4>
        <p v-if="group.axes.length" class="studio-panel__hint">{{ group.axes.join(' · ') }}</p>
        <div class="studio-lib__grid">
          <div v-for="def in group.members" :key="def.id" class="studio-lib__card">
            <button type="button" class="studio-lib__thumb" :title="def.name" @click="focusMain(def)">
              <img :src="thumbOf(def)" alt="" width="48" height="48" draggable="false" />
            </button>
            <input
              v-if="editingDefId === def.id"
              ref="renameInputRef"
              v-model="editingName"
              class="studio-input studio-lib__rename"
              type="text"
              aria-label="重命名组件"
              @keydown.enter.prevent="commitRename"
              @keydown.escape.prevent="cancelRename"
              @blur="commitRename"
            />
            <button
              v-else
              type="button"
              class="studio-lib__name"
              :title="`${def.name}（双击重命名）`"
              @click="focusMain(def)"
              @dblclick="beginRename(def, $event)"
            >
              {{ def.name }}
            </button>
            <button type="button" class="studio-chip" title="在当前页创建实例" @click="onInstance(def)">实例</button>
          </div>
        </div>
      </section>
      <section v-if="groups.loose.length" class="studio-lib">
        <h4 class="studio-group__title">组件</h4>
        <div class="studio-lib__grid">
          <div v-for="def in groups.loose" :key="def.id" class="studio-lib__card">
            <button type="button" class="studio-lib__thumb" :title="def.name" @click="focusMain(def)">
              <img :src="thumbOf(def)" alt="" width="48" height="48" draggable="false" />
            </button>
            <input
              v-if="editingDefId === def.id"
              ref="renameInputRef"
              v-model="editingName"
              class="studio-input studio-lib__rename"
              type="text"
              aria-label="重命名组件"
              @keydown.enter.prevent="commitRename"
              @keydown.escape.prevent="cancelRename"
              @blur="commitRename"
            />
            <button
              v-else
              type="button"
              class="studio-lib__name"
              :title="`${def.name}（双击重命名）`"
              @click="focusMain(def)"
              @dblclick="beginRename(def, $event)"
            >
              {{ def.name }}
            </button>
            <button type="button" class="studio-chip" title="在当前页创建实例" @click="onInstance(def)">实例</button>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.studio-lib__grid {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.studio-lib__card {
  display: flex;
  gap: 8px;
  align-items: center;
  min-height: 40px;
}

.studio-lib__thumb {
  flex: 0 0 auto;
  width: 48px;
  height: 48px;
  padding: 0;
  overflow: hidden;
  cursor: pointer;
  background: var(--st-bg-muted, #f3f4f6);
  border: 1px solid var(--st-border, rgba(0, 0, 0, 0.08));
  border-radius: 6px;
}

.studio-lib__thumb img {
  display: block;
  width: 48px;
  height: 48px;
  object-fit: contain;
  pointer-events: none;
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

.studio-lib__rename {
  flex: 1 1 auto;
  min-width: 0;
  height: 28px;
}
</style>
