<script setup lang="ts">
/**
 * 20260918-chenweihua
 * 结构导航器 · 图层 Tab（文档 17 N2 / M7）：扁平缩进树、选中联动、显隐锁定、重命名、拖拽、+Frame。
 * 20260922 P1-T26-11：全类型图标 + 轻量缩略图 + F2 重命名 + 多选批量显隐/锁定。
 *
 * 依赖：useLayerActions、vuedraggable、layerIcons/layerThumb
 * 被依赖：StructureNavigator
 * 约束：三拖拽引擎 DOM 隔离——本树只用 vuedraggable，不碰 es-drager / pragmatic。
 *
 * DOM 预算（20261006-chenweihua）：2000 节点页实测本树占 18001 个元素、占编辑器 DOM 的 85%，
 * 载入窗口的样式重算与布局几乎全花在它上面。所以行内元素要按「一个不白给」抠：
 * 眼/锁两个按钮的图标不再各包一层 span，图标类直接上按钮（见 styles 里 .studio-layer-tree__ops
 * 对宽高与 background-size 的钉死，避免图标工具类的 1em 把 28×28 点击区改小）。
 */

import { computed, nextTick, ref, watch } from 'vue';
import Draggable from 'vuedraggable';
import { useLayerActions } from '../../composables/useLayerActions';
import { buildInheritMap, inheritOf } from '../../core/lockHideInherit';
import { layerTypeIcon } from '../../core/layerIcons';
import { materialTypeLabel } from '../../materials';
import { type LayerThumb, layerThumbOf } from '../../core/layerThumb';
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
const treeRoot = ref<HTMLElement | null>(null);

/** 拖拽中的列表副本；结束时写回 store */
const dragList = ref<
  {
    id: string;
    depth: number;
    name: string;
    type: ComponentType;
    hidden: boolean;
    locked: boolean;
    isMask: boolean;
    inheritHidden: boolean;
    inheritLocked: boolean;
    thumb: LayerThumb;
  }[]
>([]);

/** 超过阈值启用浏览器级渲染跳过（content-visibility），见文件头 L6 说明。 */
const listVirtualized = computed(() => dragList.value.length > VIRTUALIZE_THRESHOLD);

function syncDragList() {
  void document.version;
  const inherit = buildInheritMap(document.orderedComponents);
  dragList.value = filteredRows.value.map(row => {
    const st = inheritOf(inherit, row.id);
    return {
      id: row.id,
      depth: row.depth,
      // 无名节点（AI 生成 / 旧数据）回落素材中文名，与右面板组件头同口径；同时作为重命名输入框初值
      name: (row.node.name || '').trim() || materialTypeLabel(row.node.type),
      type: row.node.type,
      hidden: row.node.hidden,
      locked: row.node.locked,
      isMask: Boolean(row.node.isMask),
      inheritHidden: st.effectiveHidden && !row.node.hidden,
      inheritLocked: st.selectBlocked,
      thumb: layerThumbOf(row.node)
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

function onRowClick(id: string, event: MouseEvent) {
  selectRow(id, event.shiftKey || event.metaKey || event.ctrlKey);
}

function startRename(id: string, name: string) {
  editingId.value = id;
  editName.value = name;
  nextTick(() => {
    editInput.value?.focus();
    editInput.value?.select();
  });
}

function commitRename() {
  const id = editingId.value;
  if (!id) return;
  editingId.value = null;
  renameLayer(id, editName.value);
}

/**
 * 重命名选中末项。供 F2 全局快捷键（StructureNavigator 消费 layerRenameIntent）与树焦点键共用。
 * 20260922-chenweihua
 */
function startRenameSelected(): boolean {
  if (editingId.value) return false;
  const ids = [...selectedSet.value];
  const id = ids[ids.length - 1];
  if (!id) return false;
  const row = dragList.value.find(item => item.id === id);
  if (!row) return false;
  startRename(id, row.name);
  return true;
}

/** 树获得焦点时 F2 仍可用（不依赖全局分发是否先命中）。20260922-chenweihua */
function onTreeKeydown(event: KeyboardEvent) {
  if (event.key !== 'F2' || event.ctrlKey || event.metaKey || event.altKey) return;
  if (startRenameSelected()) event.preventDefault();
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

defineExpose({ onCreate, toggleSearch, startRenameSelected });
</script>

<template>
  <div ref="treeRoot" class="studio-nav__sub studio-layer-tree" tabindex="0" @keydown="onTreeKeydown">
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
            'is-inherit-locked': element.inheritLocked,
            'is-mask': element.isMask
          }"
          :style="{ paddingLeft: `${8 + element.depth * 12}px` }"
          @click="onRowClick(element.id, $event)"
          @dblclick.stop="startRename(element.id, element.name)"
        >
          <span
            class="studio-layer-tree__thumb"
            :class="`is-${element.thumb.kind}`"
            :title="element.isMask ? `${element.type} · 蒙版` : element.type"
            aria-hidden="true"
          >
            <img
              v-if="element.thumb.kind === 'image'"
              class="studio-layer-tree__thumb-img"
              :src="element.thumb.url"
              alt=""
              loading="lazy"
              decoding="async"
            />
            <span
              v-else-if="element.thumb.kind === 'fill'"
              class="studio-layer-tree__thumb-swatch"
              :style="{ background: element.thumb.color }"
            />
            <span
              v-else-if="element.thumb.kind === 'text'"
              class="studio-layer-tree__thumb-letter"
              :style="{ color: element.thumb.color }"
            >
              {{ element.thumb.letter }}
            </span>
            <span v-else :class="layerTypeIcon(element.type)" class="studio-layer-tree__thumb-icon" />
          </span>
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
          <span v-else class="studio-nav__row-name">
            {{ element.name }}
            <i v-if="element.isMask" class="studio-layer-tree__mask-badge" title="蒙版">M</i>
          </span>
          <div class="studio-nav__row-ops studio-layer-tree__ops" @click.stop>
            <button
              type="button"
              class="studio-icon-btn"
              :title="element.inheritHidden ? '被父级隐藏' : element.hidden ? '显示' : '隐藏'"
              :class="[
                { 'is-on': element.hidden || element.inheritHidden },
                element.hidden || element.inheritHidden ? 'i-lucide-eye-off' : 'i-lucide-eye'
              ]"
              @click="toggleHidden(element.id)"
            />
            <button
              type="button"
              class="studio-icon-btn"
              :title="element.inheritLocked ? '被父级锁定' : element.locked ? '解锁' : '锁定'"
              :class="[
                { 'is-on': element.locked || element.inheritLocked },
                element.locked || element.inheritLocked ? 'i-lucide-lock' : 'i-lucide-lock-open'
              ]"
              @click="toggleLocked(element.id)"
            />
          </div>
        </div>
      </template>
    </Draggable>
    <p v-if="dragList.length === 0" class="studio-panel__empty">暂无图层</p>
  </div>
</template>
