<script setup lang="ts">
/**
 * 20260918-chenweihua
 * 结构导航器 · 图层 Tab（文档 17 N2 / M7）：扁平缩进树、选中联动、显隐锁定、重命名、拖拽、+Frame。
 *
 * 依赖：useLayerActions、vuedraggable（Sortable；项目已统一，文档原写 vue-draggable-plus）
 * 被依赖：StructureNavigator
 * 约束：三拖拽引擎 DOM 隔离——本树只用 vuedraggable，不碰 es-drager / pragmatic。
 */

import { computed, nextTick, ref, watch } from 'vue';
import Draggable from 'vuedraggable';
import { useLayerActions } from '../../composables/useLayerActions';
import { buildInheritMap, inheritOf } from '../../core/lockHideInherit';
import { useDocumentStore } from '../../stores';
import type { ComponentType } from '../../types';

defineOptions({ name: 'StudioLayerTree' });

/**
 * L6 虚拟化阈值（文档 09 §5.5：图层树 300 节点以上启用虚拟滚动）。
 * 实现为浏览器级渲染跳过（content-visibility），而非窗口切片：
 * 本树使用 vuedraggable(4.x/SortableJS) 承担排序/嵌套拖拽（文档 17 三拖拽引擎
 * 隔离红线），拖拽过程中 Sortable 依赖整表 DOM 与行几何做 ghost 插入判定，
 * 窗口切片会在拖起时增删 DOM，使 oldIndex/newIndex 与落点判定失效。因此保持
 * DOM 完整，改用 content-visibility 让浏览器只对可视行做 layout/paint ——
 * 滚动帧率与拖拽语义两者兼得。20260922-chenweihua
 */
const VIRTUALIZE_THRESHOLD = 300;

const {
  filteredRows,
  selectedSet,
  search,
  selectRow,
  toggleHidden,
  toggleLocked,
  renameLayer,
  createFrame,
  applyDragOrder,
  scrollRowIntoView
} = useLayerActions();

const document = useDocumentStore();

const editingId = ref<string | null>(null);
const editName = ref('');
const editInput = ref<HTMLInputElement | null>(null);
const searchOpen = ref(false);
/** 拖拽中的列表副本；结束时写回 store */
const dragList = ref<
  {
    id: string;
    depth: number;
    name: string;
    type: ComponentType;
    hidden: boolean;
    locked: boolean;
    inheritHidden: boolean;
    inheritLocked: boolean;
  }[]
>([]);

/** 超过阈值启用浏览器级渲染跳过（content-visibility），见文件头 L6 说明。 */
const listVirtualized = computed(() => dragList.value.length > VIRTUALIZE_THRESHOLD);

const TYPE_ICON: Partial<Record<ComponentType, string>> = {
  frame: 'i-lucide-frame',
  group: 'i-lucide-group',
  scroll: 'i-lucide-box',
  text: 'i-lucide-type',
  rect: 'i-lucide-square',
  image: 'i-lucide-image',
  sticky: 'i-lucide-sticky-note'
};

function syncDragList() {
  void document.version;
  const inherit = buildInheritMap(document.orderedComponents);
  dragList.value = filteredRows.value.map(row => {
    const st = inheritOf(inherit, row.id);
    return {
      id: row.id,
      depth: row.depth,
      name: row.node.name || row.node.type,
      type: row.node.type,
      hidden: row.node.hidden,
      locked: row.node.locked,
      inheritHidden: st.effectiveHidden && !row.node.hidden,
      inheritLocked: st.selectBlocked
    };
  });
}

watch(filteredRows, syncDragList, { immediate: true });

// 画布选中变化 → 滚到对应行
watch(
  () => [...selectedSet.value],
  ids => {
    const last = ids[ids.length - 1];
    if (last) nextTick(() => scrollRowIntoView(last)).catch(() => undefined);
  }
);

function iconFor(type: ComponentType): string {
  return TYPE_ICON[type] ?? 'i-lucide-box';
}

function onRowClick(id: string, event: MouseEvent) {
  selectRow(id, event.shiftKey || event.metaKey || event.ctrlKey);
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
  renameLayer(id, editName.value);
}

function onDragEnd(event: { oldIndex: number | null; newIndex: number | null; originalEvent?: DragEvent }) {
  const oldIndex = event.oldIndex;
  const newIndex = event.newIndex;
  if (oldIndex === null || newIndex === null || oldIndex === newIndex) {
    syncDragList();
    return;
  }
  const movedId = dragList.value[newIndex]?.id;
  if (!movedId) {
    syncDragList();
    return;
  }
  const orderedIds = dragList.value.map(item => item.id);
  const nestIntoPrev = Boolean(event.originalEvent?.altKey);
  applyDragOrder(orderedIds, movedId, nestIntoPrev);
  syncDragList();
}

function onCreate() {
  createFrame();
}

function toggleSearch() {
  searchOpen.value = !searchOpen.value;
  if (!searchOpen.value) search.value = '';
}

defineExpose({ onCreate, toggleSearch });
</script>

<template>
  <div class="studio-nav__sub studio-layer-tree">
    <div v-if="searchOpen" class="studio-nav__search">
      <input
        v-model="search"
        type="search"
        class="studio-nav__search-input"
        placeholder="搜索图层"
        aria-label="搜索图层"
      />
    </div>
    <Draggable
      v-model="dragList"
      item-key="id"
      class="studio-nav__list studio-layer-tree__list"
      :class="{ 'is-virtualized': listVirtualized }"
      ghost-class="studio-layer-tree__ghost"
      :animation="150"
      :disabled="Boolean(search.trim())"
      @end="onDragEnd"
    >
      <template #item="{ element }">
        <div
          :id="`studio-layer-${element.id}`"
          class="studio-nav__row studio-layer-tree__row"
          :class="{
            'is-active': selectedSet.has(element.id),
            'is-inherit-hidden': element.inheritHidden,
            'is-inherit-locked': element.inheritLocked
          }"
          :style="{ paddingLeft: `${8 + element.depth * 12}px` }"
          @click="onRowClick(element.id, $event)"
          @dblclick.stop="startRename(element.id, element.name)"
        >
          <span :class="iconFor(element.type)" class="studio-nav__row-icon" />
          <input
            v-if="editingId === element.id"
            ref="editInput"
            v-model="editName"
            class="studio-nav__rename"
            @click.stop
            @keydown.enter.prevent="commitRename"
            @keydown.esc.prevent="editingId = null"
            @blur="commitRename"
          />
          <span v-else class="studio-nav__row-name">{{ element.name }}</span>
          <div class="studio-nav__row-ops studio-layer-tree__ops" @click.stop>
            <button
              type="button"
              class="studio-icon-btn"
              :title="element.inheritHidden ? '被父级隐藏' : element.hidden ? '显示' : '隐藏'"
              :class="{ 'is-on': element.hidden || element.inheritHidden }"
              @click="toggleHidden(element.id)"
            >
              <span :class="element.hidden || element.inheritHidden ? 'i-lucide-eye-off' : 'i-lucide-eye'" />
            </button>
            <button
              type="button"
              class="studio-icon-btn"
              :title="element.inheritLocked ? '被父级锁定' : element.locked ? '解锁' : '锁定'"
              :class="{ 'is-on': element.locked || element.inheritLocked }"
              @click="toggleLocked(element.id)"
            >
              <span :class="element.locked || element.inheritLocked ? 'i-lucide-lock' : 'i-lucide-unlock'" />
            </button>
          </div>
        </div>
      </template>
    </Draggable>
    <p v-if="dragList.length === 0" class="studio-panel__empty">暂无图层</p>
  </div>
</template>
