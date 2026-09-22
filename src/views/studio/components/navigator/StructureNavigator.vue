<script setup lang="ts">
/**
 * 20260918-chenweihua
 * 左栏结构导航器（文档 17）：上画布（N1+N3+C9）+ 下页面|图层 Tab（N2）。
 *
 * 依赖：useCanvasActions、useFolderActions、PageNavigator、LayerTree、CanvasRecycleBin
 * 被依赖：PanelLeft（structure 页签）
 * 约束：文件夹一层不嵌套；删夹画布回根；顶栏切页下拉已退役（Q3）。
 * 20260922-chenweihua：画布名旁页数 name(n)；HTML5 拖拽移入/移出文件夹。
 */

import { computed, nextTick, ref, watch } from 'vue';
import { useCanvasActions } from '../../composables/useCanvasActions';
import { useFolderActions } from '../../composables/useFolderActions';
import { structureSubTabIntent, layerRenameIntent } from '../../core/structureNavIntent';
import { useDocumentStore, useUiStore } from '../../stores';
import type { StudioCanvas, StudioFolder } from '../../types';
import CanvasRecycleBin from './CanvasRecycleBin.vue';
import LayerTree from './LayerTree.vue';
import PageNavigator from './PageNavigator.vue';

defineOptions({ name: 'StudioStructureNavigator' });

type SubTab = 'pages' | 'layers';

const documentStore = useDocumentStore();
const ui = useUiStore();

const {
  canvases,
  currentCanvasId,
  creating,
  errorText: canvasError,
  switchCanvas,
  createCanvas,
  renameCanvas,
  reorderCanvases,
  softDeleteCanvases
} = useCanvasActions();

const {
  folders,
  creating: folderCreating,
  errorText: folderError,
  createFolder,
  renameFolder,
  deleteFolder,
  assignCanvasFolder
} = useFolderActions();

const collapsed = ref(false);
const menuOpen = ref(false);
const editingId = ref<string | null>(null);
const editingKind = ref<'canvas' | 'folder'>('canvas');
const editName = ref('');
const editInput = ref<HTMLInputElement | null>(null);
const subTab = ref<SubTab>('pages');
const pageNavRef = ref<{ onCreate: () => void; toggleSearch: () => void; creating: boolean } | null>(null);
const layerTreeRef = ref<{
  onCreate: () => void;
  toggleSearch: () => void;
  startRenameSelected: () => boolean;
} | null>(null);

const canvasSearchOpen = ref(false);
const canvasSearch = ref('');
const multiSelect = ref(false);
const selectedCanvasIds = ref<string[]>([]);
const showTrash = ref(false);
/** 折叠的文件夹 id 集合 */
const collapsedFolders = ref<Set<string>>(new Set());
const moveMenuCanvasId = ref<string | null>(null);

/** HTML5 画布拖入/出文件夹；与图层 vuedraggable / pragmatic 隔离。20260922-chenweihua */
const CANVAS_DND = 'application/x-studio-canvas-id';
const draggingCanvasId = ref<string | null>(null);
/** `folder:<id>` | `root` | null */
const dropTargetKey = ref<string | null>(null);
/** 拖过之后吞掉紧随的 click，避免误切画布 */
let suppressCanvasClick = false;

const errorText = computed(() => canvasError.value || folderError.value);

const filteredCanvases = computed(() => {
  const list = [...canvases.value].sort((a, b) => a.sortOrder - b.sortOrder);
  const q = canvasSearch.value.trim().toLowerCase();
  if (!q) return list;
  return list.filter(c => c.name.toLowerCase().includes(q));
});

const sortedFolders = computed(() => [...folders.value].sort((a, b) => a.sortOrder - b.sortOrder));

const rootCanvases = computed(() => filteredCanvases.value.filter(c => !c.folderId));

function canvasesInFolder(folderId: string): StudioCanvas[] {
  return filteredCanvases.value.filter(c => c.folderId === folderId);
}

/** 画布名称旁页数，格式 name(n)；读 version 以跟上增删页。20260922-chenweihua */
function pageCountOf(canvas: StudioCanvas): number {
  void documentStore.version;
  return canvas.pages?.length ?? 0;
}

function canDragCanvas(canvasId: string): boolean {
  return !multiSelect.value && !(editingId.value === canvasId && editingKind.value === 'canvas');
}

function onCanvasDragStart(event: DragEvent, canvasId: string) {
  if (!canDragCanvas(canvasId)) {
    event.preventDefault();
    return;
  }
  suppressCanvasClick = false;
  draggingCanvasId.value = canvasId;
  const dt = event.dataTransfer;
  if (dt) {
    dt.setData(CANVAS_DND, canvasId);
    dt.setData('text/plain', canvasId);
    dt.effectAllowed = 'move';
  }
}

function onCanvasDrag() {
  if (draggingCanvasId.value) suppressCanvasClick = true;
}

function onCanvasDragEnd() {
  draggingCanvasId.value = null;
  dropTargetKey.value = null;
}

function readDragCanvasId(event: DragEvent): string | null {
  const fromDt = event.dataTransfer?.getData(CANVAS_DND) || event.dataTransfer?.getData('text/plain');
  return (fromDt && fromDt.trim()) || draggingCanvasId.value;
}

function onFolderDragOver(event: DragEvent, folderId: string) {
  if (!draggingCanvasId.value) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  dropTargetKey.value = `folder:${folderId}`;
  if (collapsedFolders.value.has(folderId)) {
    const next = new Set(collapsedFolders.value);
    next.delete(folderId);
    collapsedFolders.value = next;
  }
}

function onRootDragOver(event: DragEvent) {
  if (!draggingCanvasId.value) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  dropTargetKey.value = 'root';
}

function onDragLeaveTarget(event: DragEvent, key: string) {
  const related = event.relatedTarget as Node | null;
  const current = event.currentTarget as Node | null;
  if (related && current?.contains(related)) return;
  if (dropTargetKey.value === key) dropTargetKey.value = null;
}

function onDropCanvas(event: DragEvent, folderId: string | null) {
  event.preventDefault();
  event.stopPropagation();
  const canvasId = readDragCanvasId(event);
  dropTargetKey.value = null;
  draggingCanvasId.value = null;
  if (!canvasId) return;
  const canvas = canvases.value.find(c => c.id === canvasId);
  if (!canvas) return;
  if ((canvas.folderId ?? null) === folderId) return;
  onMoveToFolder(canvasId, folderId);
}

function onCreateCanvas() {
  if (creating.value) return;
  createCanvas().catch(() => undefined);
  menuOpen.value = false;
}

function onCreateFolder() {
  if (folderCreating.value) return;
  createFolder().catch(() => undefined);
  menuOpen.value = false;
}

function startRename(kind: 'canvas' | 'folder', id: string, name: string) {
  editingKind.value = kind;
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
  if (editingKind.value === 'folder') {
    renameFolder(id, editName.value).catch(() => undefined);
  } else {
    renameCanvas(id, editName.value).catch(() => undefined);
  }
}

function move(id: string, delta: -1 | 1) {
  const ids = canvases.value
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(c => c.id);
  const index = ids.indexOf(id);
  const next = index + delta;
  if (index < 0 || next < 0 || next >= ids.length) return;
  const copy = [...ids];
  const [item] = copy.splice(index, 1);
  copy.splice(next, 0, item);
  reorderCanvases(copy).catch(() => undefined);
}

function onCanvasClick(id: string, event: MouseEvent) {
  if (suppressCanvasClick) {
    suppressCanvasClick = false;
    return;
  }
  if (multiSelect.value) {
    toggleSelect(id);
    return;
  }
  if (event.shiftKey || event.metaKey || event.ctrlKey) {
    multiSelect.value = true;
    toggleSelect(id);
    return;
  }
  switchCanvas(id);
}

function toggleSelect(id: string) {
  const set = new Set(selectedCanvasIds.value);
  if (set.has(id)) set.delete(id);
  else set.add(id);
  selectedCanvasIds.value = [...set];
}

function onSoftDelete(ids: string[]) {
  softDeleteCanvases(ids)
    .then(ok => {
      if (ok) selectedCanvasIds.value = selectedCanvasIds.value.filter(id => !ids.includes(id));
    })
    .catch(() => undefined);
}

function toggleFolderCollapse(folderId: string) {
  const next = new Set(collapsedFolders.value);
  if (next.has(folderId)) next.delete(folderId);
  else next.add(folderId);
  collapsedFolders.value = next;
}

function onMoveToFolder(canvasId: string, folderId: string | null) {
  assignCanvasFolder(canvasId, folderId).catch(() => undefined);
  moveMenuCanvasId.value = null;
}

function onDeleteFolder(folder: StudioFolder) {
  deleteFolder(folder.id).catch(() => undefined);
}

function onSubCreate() {
  if (subTab.value === 'pages') pageNavRef.value?.onCreate();
  else layerTreeRef.value?.onCreate();
}

function onSubSearch() {
  if (subTab.value === 'pages') pageNavRef.value?.toggleSearch();
  else layerTreeRef.value?.toggleSearch();
}

function toggleCanvasSearch() {
  canvasSearchOpen.value = !canvasSearchOpen.value;
  if (!canvasSearchOpen.value) canvasSearch.value = '';
}

watch(
  structureSubTabIntent,
  intent => {
    if (!intent) return;
    subTab.value = intent;
    structureSubTabIntent.value = null;
  },
  { immediate: true }
);

/**
 * F2 全局意图：切图层 Tab 并内联重命名选中末项。
 * 可能先于左栏切到 structure 发出，故同时盯 leftTab；挂载后双 nextTick 等 ref。
 * 20260922-chenweihua
 */
watch(
  [layerRenameIntent, () => ui.leftTab],
  async ([active, tab]) => {
    if (!active || tab !== 'structure') return;
    subTab.value = 'layers';
    layerRenameIntent.value = false;
    await nextTick();
    await nextTick();
    layerTreeRef.value?.startRenameSelected?.();
  },
  { immediate: true }
);
</script>

<template>
  <div class="studio-nav">
    <CanvasRecycleBin v-if="showTrash" @close="showTrash = false" />

    <template v-else>
      <div class="studio-nav__section-head">
        <span class="studio-nav__section-title">画布</span>
        <div class="studio-nav__section-actions">
          <button type="button" class="studio-icon-btn" title="新建画布" :disabled="creating" @click="onCreateCanvas">
            <span class="i-lucide-plus" />
          </button>
          <button
            type="button"
            class="studio-icon-btn"
            title="新建文件夹"
            :disabled="folderCreating"
            @click="onCreateFolder"
          >
            <span class="i-lucide-folder-plus" />
          </button>
          <button
            type="button"
            class="studio-icon-btn"
            :class="{ 'is-on': canvasSearchOpen }"
            title="搜索画布"
            @click="toggleCanvasSearch"
          >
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
              <button
                type="button"
                class="studio-nav__menu-item"
                @click="
                  multiSelect = !multiSelect;
                  selectedCanvasIds = [];
                  menuOpen = false;
                "
              >
                {{ multiSelect ? '退出多选' : '多选画布' }}
              </button>
              <div class="studio-nav__menu-sep" />
              <button
                type="button"
                class="studio-nav__menu-item"
                @click="
                  showTrash = true;
                  menuOpen = false;
                "
              >
                画布回收站
              </button>
            </div>
          </div>
        </div>
      </div>

      <div v-if="canvasSearchOpen" class="studio-nav__search">
        <input
          v-model="canvasSearch"
          type="search"
          class="studio-nav__search-input"
          placeholder="搜索画布"
          aria-label="搜索画布"
        />
      </div>

      <div v-if="multiSelect && selectedCanvasIds.length > 0" class="studio-nav__batch">
        <span>已选 {{ selectedCanvasIds.length }}</span>
        <button
          type="button"
          class="studio-nav__menu-item"
          :disabled="canvases.length - selectedCanvasIds.length < 1"
          @click="onSoftDelete(selectedCanvasIds)"
        >
          移入回收站
        </button>
      </div>

      <div v-show="!collapsed" class="studio-nav__list" role="list">
        <!-- 文件夹分组 -->
        <div v-for="folder in sortedFolders" :key="folder.id" class="studio-nav__folder">
          <div
            class="studio-nav__row studio-nav__row--folder"
            :class="{ 'is-drop-over': dropTargetKey === `folder:${folder.id}` }"
            @dblclick.stop="!multiSelect && startRename('folder', folder.id, folder.name)"
            @dragover="onFolderDragOver($event, folder.id)"
            @dragleave="onDragLeaveTarget($event, `folder:${folder.id}`)"
            @drop="onDropCanvas($event, folder.id)"
          >
            <button
              type="button"
              class="studio-icon-btn studio-nav__folder-toggle"
              :title="collapsedFolders.has(folder.id) ? '展开' : '折叠'"
              @click.stop="toggleFolderCollapse(folder.id)"
            >
              <span :class="collapsedFolders.has(folder.id) ? 'i-lucide-chevron-right' : 'i-lucide-chevron-down'" />
            </button>
            <span class="studio-nav__row-icon i-lucide-folder" />
            <input
              v-if="editingId === folder.id && editingKind === 'folder'"
              ref="editInput"
              v-model="editName"
              class="studio-nav__rename"
              @click.stop
              @keydown.enter.prevent="commitRename"
              @keydown.esc.prevent="editingId = null"
              @blur="commitRename"
            />
            <span v-else class="studio-nav__row-name">{{ folder.name }}</span>
            <div v-if="!multiSelect" class="studio-nav__row-ops" @click.stop>
              <button
                type="button"
                class="studio-icon-btn"
                title="删除文件夹（画布回根）"
                @click="onDeleteFolder(folder)"
              >
                <span class="i-lucide-trash-2" />
              </button>
            </div>
          </div>
          <ul
            v-show="!collapsedFolders.has(folder.id)"
            class="studio-nav__folder-kids"
            :class="{ 'is-drop-over': dropTargetKey === `folder:${folder.id}` }"
            role="list"
            @dragover="onFolderDragOver($event, folder.id)"
            @dragleave="onDragLeaveTarget($event, `folder:${folder.id}`)"
            @drop="onDropCanvas($event, folder.id)"
          >
            <li
              v-for="canvas in canvasesInFolder(folder.id)"
              :key="canvas.id"
              class="studio-nav__row"
              :class="{
                'is-active': !multiSelect && canvas.id === currentCanvasId,
                'is-selected': multiSelect && selectedCanvasIds.includes(canvas.id),
                'is-dragging': draggingCanvasId === canvas.id
              }"
              :draggable="canDragCanvas(canvas.id)"
              @click="onCanvasClick(canvas.id, $event)"
              @dblclick.stop="!multiSelect && startRename('canvas', canvas.id, canvas.name)"
              @dragstart="onCanvasDragStart($event, canvas.id)"
              @drag="onCanvasDrag"
              @dragend="onCanvasDragEnd"
              @dragover="onFolderDragOver($event, folder.id)"
              @drop="onDropCanvas($event, folder.id)"
            >
              <span
                v-if="multiSelect"
                class="studio-nav__check"
                :class="{ 'is-on': selectedCanvasIds.includes(canvas.id) }"
              />
              <span v-else class="studio-nav__row-icon i-lucide-panel-left" />
              <input
                v-if="editingId === canvas.id && editingKind === 'canvas'"
                ref="editInput"
                v-model="editName"
                class="studio-nav__rename"
                @click.stop
                @keydown.enter.prevent="commitRename"
                @keydown.esc.prevent="editingId = null"
                @blur="commitRename"
              />
              <template v-else>
                <span class="studio-nav__row-name">{{ canvas.name }}</span>
                <span class="studio-nav__row-count">({{ pageCountOf(canvas) }})</span>
              </template>
              <span v-if="!multiSelect && canvas.id === currentCanvasId" class="studio-nav__dot" />
              <div v-if="!multiSelect" class="studio-nav__row-ops" @click.stop>
                <div class="studio-nav__menu-wrap">
                  <button
                    type="button"
                    class="studio-icon-btn"
                    title="移动到…"
                    @click="moveMenuCanvasId = moveMenuCanvasId === canvas.id ? null : canvas.id"
                  >
                    <span class="i-lucide-folder-input" />
                  </button>
                  <div v-if="moveMenuCanvasId === canvas.id" class="studio-nav__menu studio-nav__menu--move">
                    <button type="button" class="studio-nav__menu-item" @click="onMoveToFolder(canvas.id, null)">
                      根级
                    </button>
                    <button
                      v-for="f in sortedFolders"
                      :key="f.id"
                      type="button"
                      class="studio-nav__menu-item"
                      :disabled="f.id === folder.id"
                      @click="onMoveToFolder(canvas.id, f.id)"
                    >
                      {{ f.name }}
                    </button>
                  </div>
                </div>
                <button type="button" class="studio-icon-btn" title="上移" @click="move(canvas.id, -1)">
                  <span class="i-lucide-chevron-up" />
                </button>
                <button type="button" class="studio-icon-btn" title="下移" @click="move(canvas.id, 1)">
                  <span class="i-lucide-chevron-down" />
                </button>
                <button
                  type="button"
                  class="studio-icon-btn"
                  title="移入回收站"
                  :disabled="canvases.length <= 1"
                  @click="onSoftDelete([canvas.id])"
                >
                  <span class="i-lucide-trash-2" />
                </button>
              </div>
            </li>
            <li v-if="canvasesInFolder(folder.id).length === 0" class="studio-nav__folder-empty">空文件夹</li>
          </ul>
        </div>

        <!-- 根级画布：拖放到此处移出文件夹。20260922-chenweihua -->
        <ul
          class="studio-nav__root"
          :class="{ 'is-drop-over': dropTargetKey === 'root' }"
          role="list"
          @dragover="onRootDragOver"
          @dragleave="onDragLeaveTarget($event, 'root')"
          @drop="onDropCanvas($event, null)"
        >
          <li
            v-for="canvas in rootCanvases"
            :key="canvas.id"
            class="studio-nav__row"
            :class="{
              'is-active': !multiSelect && canvas.id === currentCanvasId,
              'is-selected': multiSelect && selectedCanvasIds.includes(canvas.id),
              'is-dragging': draggingCanvasId === canvas.id
            }"
            :draggable="canDragCanvas(canvas.id)"
            @click="onCanvasClick(canvas.id, $event)"
            @dblclick.stop="!multiSelect && startRename('canvas', canvas.id, canvas.name)"
            @dragstart="onCanvasDragStart($event, canvas.id)"
            @drag="onCanvasDrag"
            @dragend="onCanvasDragEnd"
            @dragover="onRootDragOver"
            @drop="onDropCanvas($event, null)"
          >
            <span
              v-if="multiSelect"
              class="studio-nav__check"
              :class="{ 'is-on': selectedCanvasIds.includes(canvas.id) }"
            />
            <span v-else class="studio-nav__row-icon i-lucide-panel-left" />
            <input
              v-if="editingId === canvas.id && editingKind === 'canvas'"
              ref="editInput"
              v-model="editName"
              class="studio-nav__rename"
              @click.stop
              @keydown.enter.prevent="commitRename"
              @keydown.esc.prevent="editingId = null"
              @blur="commitRename"
            />
            <template v-else>
              <span class="studio-nav__row-name">{{ canvas.name }}</span>
              <span class="studio-nav__row-count">({{ pageCountOf(canvas) }})</span>
            </template>
            <span v-if="!multiSelect && canvas.id === currentCanvasId" class="studio-nav__dot" />
            <div v-if="!multiSelect" class="studio-nav__row-ops" @click.stop>
              <div v-if="sortedFolders.length > 0" class="studio-nav__menu-wrap">
                <button
                  type="button"
                  class="studio-icon-btn"
                  title="移入文件夹"
                  @click="moveMenuCanvasId = moveMenuCanvasId === canvas.id ? null : canvas.id"
                >
                  <span class="i-lucide-folder-input" />
                </button>
                <div v-if="moveMenuCanvasId === canvas.id" class="studio-nav__menu studio-nav__menu--move">
                  <button
                    v-for="f in sortedFolders"
                    :key="f.id"
                    type="button"
                    class="studio-nav__menu-item"
                    @click="onMoveToFolder(canvas.id, f.id)"
                  >
                    {{ f.name }}
                  </button>
                </div>
              </div>
              <button type="button" class="studio-icon-btn" title="上移" @click="move(canvas.id, -1)">
                <span class="i-lucide-chevron-up" />
              </button>
              <button type="button" class="studio-icon-btn" title="下移" @click="move(canvas.id, 1)">
                <span class="i-lucide-chevron-down" />
              </button>
              <button
                type="button"
                class="studio-icon-btn"
                title="移入回收站"
                :disabled="canvases.length <= 1"
                @click="onSoftDelete([canvas.id])"
              >
                <span class="i-lucide-trash-2" />
              </button>
            </div>
          </li>
          <li v-if="filteredCanvases.length === 0 && sortedFolders.length === 0" class="studio-panel__empty">
            暂无画布
          </li>
          <li
            v-else-if="draggingCanvasId && canvases.find(c => c.id === draggingCanvasId)?.folderId"
            class="studio-nav__root-hint"
          >
            拖放到此处移出文件夹
          </li>
        </ul>
      </div>
      <p v-if="errorText" class="studio-panel__empty" role="alert">{{ errorText }}</p>

      <div class="studio-nav__tabs" role="tablist">
        <button
          type="button"
          class="studio-nav__tab"
          :class="{ 'is-active': subTab === 'pages' }"
          role="tab"
          :aria-selected="subTab === 'pages'"
          @click="subTab = 'pages'"
        >
          页面
        </button>
        <button
          type="button"
          class="studio-nav__tab"
          :class="{ 'is-active': subTab === 'layers' }"
          role="tab"
          :aria-selected="subTab === 'layers'"
          @click="subTab = 'layers'"
        >
          图层
        </button>
        <div class="studio-nav__tabs-spacer" />
        <button
          type="button"
          class="studio-icon-btn"
          :title="subTab === 'pages' ? '新建页面' : '新建画框'"
          :disabled="subTab === 'pages' && pageNavRef?.creating"
          @click="onSubCreate"
        >
          <span class="i-lucide-plus" />
        </button>
        <button type="button" class="studio-icon-btn" title="搜索" @click="onSubSearch">
          <span class="i-lucide-search" />
        </button>
      </div>

      <PageNavigator v-show="subTab === 'pages'" ref="pageNavRef" />
      <LayerTree v-show="subTab === 'layers'" ref="layerTreeRef" />
    </template>
  </div>
</template>
