<script setup lang="ts">
/**
 * 20260918-chenweihua
 * 左栏结构导航器 · 画布区（文档 17 N1）：列表 / 新建 / 重命名 / 上下移 / 收起。
 *
 * 依赖：useCanvasActions
 * 被依赖：PanelLeft（structure 页签）
 * 约束：N1 不做文件夹/多选/回收站（二期 N3）；页面|图层 Tab 留给 N2。
 */

import { computed, nextTick, ref } from 'vue';
import { useCanvasActions } from '../../composables/useCanvasActions';

defineOptions({ name: 'StudioStructureNavigator' });

const { canvases, currentCanvasId, switchCanvas, createCanvas, renameCanvas, reorderCanvases } = useCanvasActions();

const collapsed = ref(false);
const menuOpen = ref(false);
const editingId = ref<string | null>(null);
const editName = ref('');
const editInput = ref<HTMLInputElement | null>(null);

const sorted = computed(() => [...canvases.value].sort((a, b) => a.sortOrder - b.sortOrder));

function onCreate() {
  createCanvas();
  menuOpen.value = false;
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
  renameCanvas(id, editName.value);
  editingId.value = null;
}

function move(id: string, delta: -1 | 1) {
  const ids = sorted.value.map(c => c.id);
  const index = ids.indexOf(id);
  const next = index + delta;
  if (index < 0 || next < 0 || next >= ids.length) return;
  const copy = [...ids];
  const [item] = copy.splice(index, 1);
  copy.splice(next, 0, item);
  reorderCanvases(copy);
}
</script>

<template>
  <div class="studio-nav">
    <div class="studio-nav__section-head">
      <span class="studio-nav__section-title">画布</span>
      <div class="studio-nav__section-actions">
        <button type="button" class="studio-icon-btn" title="新建画布" @click="onCreate">
          <span class="i-lucide-plus" />
        </button>
        <button type="button" class="studio-icon-btn" title="搜索画布（二期）" disabled>
          <span class="i-lucide-search" />
        </button>
        <div class="studio-nav__menu-wrap">
          <button type="button" class="studio-icon-btn" title="更多" @click="menuOpen = !menuOpen">
            <span class="i-lucide-ellipsis-vertical" />
          </button>
          <div v-if="menuOpen" class="studio-nav__menu" @mousedown.stop>
            <button
              type="button"
              class="studio-nav__menu-item"
              @click="
                collapsed = !collapsed;
                menuOpen = false;
              "
            >
              {{ collapsed ? '展开画布' : '收起画布' }}
            </button>
            <button type="button" class="studio-nav__menu-item is-disabled" disabled>多选画布</button>
            <div class="studio-nav__menu-sep" />
            <button type="button" class="studio-nav__menu-item is-disabled" disabled>画布回收站</button>
          </div>
        </div>
      </div>
    </div>

    <ul v-show="!collapsed" class="studio-nav__list" role="list">
      <li
        v-for="canvas in sorted"
        :key="canvas.id"
        class="studio-nav__row"
        :class="{ 'is-active': canvas.id === currentCanvasId }"
        @click="switchCanvas(canvas.id)"
        @dblclick.stop="startRename(canvas.id, canvas.name)"
      >
        <span class="studio-nav__row-icon i-lucide-panel-left" />
        <input
          v-if="editingId === canvas.id"
          ref="editInput"
          v-model="editName"
          class="studio-nav__rename"
          @click.stop
          @keydown.enter.prevent="commitRename"
          @keydown.esc.prevent="editingId = null"
          @blur="commitRename"
        />
        <span v-else class="studio-nav__row-name">{{ canvas.name }}</span>
        <span v-if="canvas.id === currentCanvasId" class="studio-nav__dot" />
        <div class="studio-nav__row-ops" @click.stop>
          <button type="button" class="studio-icon-btn" title="上移" @click="move(canvas.id, -1)">
            <span class="i-lucide-chevron-up" />
          </button>
          <button type="button" class="studio-icon-btn" title="下移" @click="move(canvas.id, 1)">
            <span class="i-lucide-chevron-down" />
          </button>
        </div>
      </li>
      <li v-if="sorted.length === 0" class="studio-panel__empty">暂无画布</li>
    </ul>

    <div class="studio-nav__tabs">
      <span class="studio-nav__tab is-active">页面</span>
      <span class="studio-nav__tab">图层</span>
      <div class="studio-nav__tabs-spacer" />
      <button type="button" class="studio-icon-btn" title="N2 接入" disabled>
        <span class="i-lucide-plus" />
      </button>
      <button type="button" class="studio-icon-btn" title="N2 接入" disabled>
        <span class="i-lucide-search" />
      </button>
    </div>
    <p class="studio-panel__empty studio-nav__placeholder">页面与图层树在 N2 接入；切页暂用顶栏。</p>
  </div>
</template>
