<script setup lang="ts">
/**
 * 选中表格：整表改字、首行表头、增删行列、合并拆分。
 * 20260919-chenweihua / 20260921 合并
 */

import { computed, nextTick, ref, watch } from 'vue';
import { useDocumentStore, useSelectionStore } from '../../stores';
import {
  TABLE_MAX_COLS,
  TABLE_MAX_ROWS,
  cellRole,
  cellSize,
  insertCol,
  insertRow,
  mergeDown,
  mergeRect,
  mergeRight,
  normalizeCells,
  normalizeMerges,
  readTableHeader,
  removeCol,
  removeRow,
  setCell,
  unmergeRect
} from '../../core/table/cells';
import { tableEditTick } from '../../core/table/intent';

defineOptions({ name: 'StudioTablePanel' });

const document = useDocumentStore();
const selection = useSelectionStore();
const firstInput = ref<HTMLInputElement | null>(null);
/** 当前焦点格；Shift 点第二格形成选区。20260921-chenweihua */
const active = ref<{ row: number; col: number }>({ row: 0, col: 0 });
const rangeEnd = ref<{ row: number; col: number } | null>(null);

const node = computed(() => {
  if (selection.selectedIds.length !== 1) return null;
  const current = document.findComponent(selection.selectedIds[0]);
  return current?.type === 'table' ? current : null;
});

const grid = computed(() => {
  // version：cells 换了但节点对象还是同一个，不读版本则连续加行第二次仍用旧矩阵。
  // 20260921-chenweihua
  void document.version;
  return normalizeCells(node.value?.cells);
});
const size = computed(() => cellSize(grid.value));
const header = computed(() => {
  void document.version;
  return readTableHeader(node.value?.props);
});
const merges = computed(() => {
  void document.version;
  return normalizeMerges(node.value?.props?.merges, size.value.rows, size.value.cols);
});

const canMergeRight = computed(() => {
  const { row, col } = active.value;
  const role = cellRole(merges.value, row, col);
  if (role.kind === 'covered') return false;
  const right = role.kind === 'anchor' ? col + role.cs : col + 1;
  return right < size.value.cols;
});

const canMergeDown = computed(() => {
  const { row, col } = active.value;
  const role = cellRole(merges.value, row, col);
  if (role.kind === 'covered') return false;
  const bottom = role.kind === 'anchor' ? row + role.rs : row + 1;
  return bottom < size.value.rows;
});

const canUnmerge = computed(() => {
  const box = selectionBox();
  const next = unmergeRect(merges.value, size.value.rows, size.value.cols, box.r0, box.c0, box.r1, box.c1);
  return next.length < merges.value.length;
});

/** 焦点格到 Shift 终点的矩形；无终点则 null。20260921-chenweihua */
const range = computed(() => {
  const end = rangeEnd.value;
  if (!end) return null;
  return {
    r0: Math.min(active.value.row, end.row),
    c0: Math.min(active.value.col, end.col),
    r1: Math.max(active.value.row, end.row),
    c1: Math.max(active.value.col, end.col)
  };
});

const canMergeRange = computed(() => {
  const box = range.value;
  if (!box) return false;
  return box.r1 > box.r0 || box.c1 > box.c0;
});

function write(next: string[][]) {
  const current = node.value;
  if (!current) return;
  document.setNodeCells([current.id], next);
}

function writeMerges(next: ReturnType<typeof normalizeMerges>) {
  const current = node.value;
  if (!current) return;
  if (JSON.stringify(merges.value) === JSON.stringify(next)) return;
  document.setNodeProps([current.id], { merges: next });
}

function selectionBox() {
  const box = range.value;
  if (box) return box;
  return {
    r0: active.value.row,
    c0: active.value.col,
    r1: active.value.row,
    c1: active.value.col
  };
}

function anchorOf(row: number, col: number): { row: number; col: number } {
  for (const merge of merges.value) {
    if (row < merge.r || col < merge.c) continue;
    if (row >= merge.r + merge.rs || col >= merge.c + merge.cs) continue;
    return { row: merge.r, col: merge.c };
  }
  return { row, col };
}

function onCell(row: number, col: number, event: Event) {
  const current = node.value;
  if (!current) return;
  const text = (event.target as HTMLInputElement).value;
  write(setCell(grid.value, row, col, text));
}

/** Tab 换格时跟上焦点。Shift 框选期间不改锚点。20260921-chenweihua */
function onFocusCell(row: number, col: number) {
  if (rangeEnd.value) return;
  active.value = { row, col };
}

/**
 * 单击设锚点（点在被合并格上则落到该区左上角）。
 * Shift+单击把对角拉成矩形，不把焦点抢走。
 * 20260921-chenweihua
 */
function onPickCell(row: number, col: number, event: PointerEvent) {
  if (row < 0 || col < 0 || row >= size.value.rows || col >= size.value.cols) return;
  if (event.shiftKey) {
    event.preventDefault();
    rangeEnd.value = { row, col };
    return;
  }
  active.value = anchorOf(row, col);
  rangeEnd.value = null;
}

function inRange(row: number, col: number): boolean {
  const box = range.value;
  if (!box) return false;
  return row >= box.r0 && row <= box.r1 && col >= box.c0 && col <= box.c1;
}

function addRow() {
  if (size.value.rows >= TABLE_MAX_ROWS) return;
  write(insertRow(grid.value, size.value.rows));
}

function addCol() {
  if (size.value.cols >= TABLE_MAX_COLS) return;
  write(insertCol(grid.value, size.value.cols));
}

function dropRow() {
  if (size.value.rows <= 1) return;
  write(removeRow(grid.value, size.value.rows - 1));
}

function dropCol() {
  if (size.value.cols <= 1) return;
  write(removeCol(grid.value, size.value.cols - 1));
}

function onMergeRight() {
  if (!canMergeRight.value) return;
  const { row, col } = active.value;
  writeMerges(mergeRight(merges.value, size.value.rows, size.value.cols, row, col));
}

function onMergeDown() {
  if (!canMergeDown.value) return;
  const { row, col } = active.value;
  writeMerges(mergeDown(merges.value, size.value.rows, size.value.cols, row, col));
}

function onMergeRange() {
  const box = range.value;
  if (!box || !canMergeRange.value) return;
  writeMerges(mergeRect(merges.value, size.value.rows, size.value.cols, box.r0, box.c0, box.r1, box.c1));
  active.value = { row: box.r0, col: box.c0 };
  rangeEnd.value = null;
}

function onUnmerge() {
  if (!canUnmerge.value) return;
  const box = selectionBox();
  writeMerges(unmergeRect(merges.value, size.value.rows, size.value.cols, box.r0, box.c0, box.r1, box.c1));
  rangeEnd.value = null;
}

function toggleHeader(event: Event) {
  const current = node.value;
  if (!current) return;
  document.setNodeProps([current.id], { header: (event.target as HTMLInputElement).checked });
}

function bindFirst(el: unknown, row: number, col: number) {
  if (row === 0 && col === 0) firstInput.value = el instanceof HTMLInputElement ? el : null;
}

function cellCovered(row: number, col: number): boolean {
  return cellRole(merges.value, row, col).kind === 'covered';
}

function cellMerged(row: number, col: number): boolean {
  return cellRole(merges.value, row, col).kind === 'anchor';
}

watch(tableEditTick, () => {
  if (!node.value) return;
  void nextTick(() => {
    firstInput.value?.focus();
    firstInput.value?.select();
    active.value = { row: 0, col: 0 };
    rangeEnd.value = null;
  });
});

watch(
  () => node.value?.id,
  () => {
    active.value = { row: 0, col: 0 };
    rangeEnd.value = null;
  }
);
</script>

<template>
  <section v-if="node" class="studio-group">
    <h4 class="studio-group__title">表格</h4>
    <p class="studio-panel__hint">
      {{ size.rows }} 行 · {{ size.cols }} 列 · 最多 {{ TABLE_MAX_ROWS }}×{{ TABLE_MAX_COLS }}
    </p>
    <label class="studio-table-header">
      <input type="checkbox" :checked="header" @change="toggleHeader" />
      首行为表头
    </label>
    <div class="studio-table-grid">
      <table>
        <tbody>
          <tr v-for="(row, ri) in grid" :key="ri" :class="{ 'is-header': header && ri === 0 }">
            <td
              v-for="(cell, ci) in row"
              :key="ci"
              :class="{
                'is-active': active.row === ri && active.col === ci,
                'is-range': inRange(ri, ci),
                'is-covered': cellCovered(ri, ci),
                'is-merged': cellMerged(ri, ci)
              }"
              @pointerdown="onPickCell(ri, ci, $event)"
            >
              <input
                v-if="!cellCovered(ri, ci)"
                :ref="el => bindFirst(el, ri, ci)"
                class="studio-table-grid__input"
                :value="cell"
                spellcheck="false"
                @focus="onFocusCell(ri, ci)"
                @change="onCell(ri, ci, $event)"
              />
              <span v-else class="studio-table-grid__covered">合并</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="studio-panel__hint">单击选格，Shift+单击拉矩形后点「合并选区」。画布拖列缝改列宽。Delete 删整表。</p>
    <div class="studio-table-actions">
      <button type="button" class="studio-chip" :disabled="size.rows >= TABLE_MAX_ROWS" @click="addRow">加行</button>
      <button type="button" class="studio-chip" :disabled="size.cols >= TABLE_MAX_COLS" @click="addCol">加列</button>
      <button type="button" class="studio-chip" :disabled="size.rows <= 1" @click="dropRow">删末行</button>
      <button type="button" class="studio-chip" :disabled="size.cols <= 1" @click="dropCol">删末列</button>
      <button type="button" class="studio-chip" :disabled="!canMergeRange" @click="onMergeRange">合并选区</button>
      <button type="button" class="studio-chip" :disabled="!canMergeRight" @click="onMergeRight">向右合并</button>
      <button type="button" class="studio-chip" :disabled="!canMergeDown" @click="onMergeDown">向下合并</button>
      <button type="button" class="studio-chip" :disabled="!canUnmerge" @click="onUnmerge">拆分</button>
    </div>
  </section>
</template>

<style scoped>
.studio-table-header {
  display: flex;
  gap: 6px;
  align-items: center;
  margin: 0 0 8px;
  font-size: var(--st-font-size-xs);
  color: var(--st-text);
}

.studio-table-grid {
  max-height: 240px;
  margin-bottom: 8px;
  overflow: auto;
  border: 1px solid var(--st-border);
}

.studio-table-grid table {
  width: 100%;
  border-collapse: collapse;
}

.studio-table-grid td {
  min-width: 72px;
  padding: 0;
  border: 1px solid var(--st-border);
}

.studio-table-grid td.is-range {
  background: color-mix(in srgb, var(--st-accent) 16%, transparent);
}

.studio-table-grid td.is-active {
  outline: 2px solid var(--st-accent);
  outline-offset: -2px;
}

.studio-table-grid td.is-merged {
  background: color-mix(in srgb, var(--st-accent) 8%, transparent);
}

.studio-table-grid td.is-covered {
  background: color-mix(in srgb, var(--st-border) 40%, transparent);
}

.studio-table-grid tr.is-header .studio-table-grid__input {
  font-weight: 600;
  background: color-mix(in srgb, var(--st-accent) 12%, transparent);
}

.studio-table-grid__input {
  box-sizing: border-box;
  width: 100%;
  padding: 4px 6px;
  font: inherit;
  font-size: var(--st-font-size-xs);
  color: var(--st-text);
  background: transparent;
  border: 0;
  outline: none;
}

.studio-table-grid__covered {
  display: block;
  padding: 4px 6px;
  font-size: 10px;
  color: var(--st-text-muted, #94a3b8);
}

.studio-table-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
</style>
