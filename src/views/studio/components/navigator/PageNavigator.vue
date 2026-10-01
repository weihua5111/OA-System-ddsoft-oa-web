<script setup lang="ts">
/**
 * 20260918-chenweihua
 * 结构导航器 · 页面 Tab（文档 17 N2 P1/P2/P4/P5）。
 *
 * 依赖：usePageActions
 * 被依赖：StructureNavigator
 */

import { computed, nextTick, ref } from 'vue';
import { usePageActions } from '../../composables/usePageActions';
import { confirmStudioDanger } from '../../core/confirmDanger';

defineOptions({ name: 'StudioPageNavigator' });

const {
  pages,
  currentPageId,
  creating,
  errorText,
  switchPage,
  createAndSwitchPage,
  renamePage,
  reorderPages,
  deletePage
} = usePageActions();

const editingId = ref<string | null>(null);
const editName = ref('');
const editInput = ref<HTMLInputElement | null>(null);
const search = ref('');
const searchOpen = ref(false);

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase();
  if (!q) return pages.value;
  return pages.value.filter(p => p.name.toLowerCase().includes(q));
});

function onCreate() {
  if (creating.value) return;
  createAndSwitchPage().catch(() => undefined);
}

function startRename(id: string, name: string) {
  editingId.value = id;
  editName.value = name;
  nextTick(() => {
    editInput.value?.focus();
  });
}

function commitRename() {
  const id = editingId.value;
  if (!id) return;
  editingId.value = null;
  renamePage(id, editName.value).catch(() => undefined);
}

function move(id: string, delta: -1 | 1) {
  const ids = pages.value.map(p => p.id);
  const index = ids.indexOf(id);
  const next = index + delta;
  if (index < 0 || next < 0 || next >= ids.length) return;
  const copy = [...ids];
  const [item] = copy.splice(index, 1);
  copy.splice(next, 0, item);
  reorderPages(copy).catch(() => undefined);
}

function onDelete(id: string) {
  if (pages.value.length <= 1) return;
  const page = pages.value.find(p => p.id === id);
  const name = page?.name ?? '页面';
  confirmStudioDanger({
    title: '删除页面',
    content: `确定将「${name}」移入回收站？可在回收站恢复。`
  }).then(ok => {
    if (!ok) return;
    deletePage(id).catch(() => undefined);
  });
}

function toggleSearch() {
  searchOpen.value = !searchOpen.value;
  if (!searchOpen.value) search.value = '';
}

defineExpose({ onCreate, toggleSearch, creating });
</script>

<template>
  <div class="studio-nav__sub">
    <div v-if="searchOpen" class="studio-nav__search">
      <input
        v-model="search"
        type="search"
        class="studio-nav__search-input"
        placeholder="搜索页面"
        aria-label="搜索页面"
      />
    </div>
    <ul class="studio-nav__list" role="list">
      <li
        v-for="(page, index) in filtered"
        :key="page.id"
        class="studio-nav__row"
        :class="{ 'is-active': page.id === currentPageId }"
        @click="switchPage(page.id)"
        @dblclick.stop="startRename(page.id, page.name)"
      >
        <span class="studio-nav__row-index">{{ index + 1 }}</span>
        <input
          v-if="editingId === page.id"
          ref="editInput"
          v-model="editName"
          class="studio-nav__rename"
          @click.stop
          @keydown.enter.prevent="commitRename"
          @keydown.esc.prevent="editingId = null"
          @blur="commitRename"
        />
        <span v-else class="studio-nav__row-name">{{ page.name }}</span>
        <span v-if="page.id === currentPageId" class="studio-nav__dot" />
        <div class="studio-nav__row-ops" @click.stop>
          <button type="button" class="studio-icon-btn" title="上移" @click="move(page.id, -1)">
            <span class="i-lucide-chevron-up" />
          </button>
          <button type="button" class="studio-icon-btn" title="下移" @click="move(page.id, 1)">
            <span class="i-lucide-chevron-down" />
          </button>
          <button
            type="button"
            class="studio-icon-btn"
            title="删除页面"
            :disabled="pages.length <= 1"
            @click="onDelete(page.id)"
          >
            <span class="i-lucide-trash-2" />
          </button>
        </div>
      </li>
      <li v-if="filtered.length === 0" class="studio-panel__empty">暂无页面</li>
    </ul>
    <p v-if="errorText" class="studio-panel__empty" role="alert">{{ errorText }}</p>
  </div>
</template>
