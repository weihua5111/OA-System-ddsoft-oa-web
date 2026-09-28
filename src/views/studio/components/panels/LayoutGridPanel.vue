<script setup lang="ts">
/**
 * 布局网格 + 基线网格面板（文档 10 §6.6 / 11 §4.6 / P2-T31-01）。
 * 仅容器可编辑；可叠列/行/格；stretch=跨列跨行均分。
 * 20260923-chenweihua；审计修：颜色入口 + 标题栏添加，去掉行内噪音快捷条。
 */

import { computed } from 'vue';
import { capabilitiesOf } from '../../core/capabilities';
import { nextId } from '../../core/id';
import { useDocumentStore, useSelectionStore } from '../../stores';
import {
  type BaselineGrid,
  type LayoutGrid,
  type LayoutGridAlign,
  type LayoutGridPattern,
  defaultBaselineGrid,
  defaultLayoutGrid
} from '../../types/layout';
import ColorPicker from '../commons/ColorPicker.vue';

defineOptions({ name: 'StudioLayoutGridPanel' });

const document = useDocumentStore();
const selection = useSelectionStore();

const PATTERN_OPTIONS: { value: LayoutGridPattern; label: string }[] = [
  { value: 'columns', label: '列' },
  { value: 'rows', label: '行' },
  { value: 'grid', label: '网格' }
];

const ALIGN_OPTIONS: { value: LayoutGridAlign; label: string }[] = [
  { value: 'stretch', label: '拉伸' },
  { value: 'min', label: '起点' },
  { value: 'center', label: '居中' },
  { value: 'max', label: '终点' }
];

const view = computed(() => {
  const selected = document.orderedComponents.filter(node => selection.isSelected(node.id));
  const first = selected[0];
  // capabilitiesOf 返回 ReadonlySet：判定成员资格只能用 has。
  // 20260929-chenweihua 修：原来写成 includes，选中容器时该面板一挂载就抛
  // 「capabilitiesOf(...).includes is not a function」，整壳被错误边界降级。
  const canEdit = selected.length > 0 && selected.every(n => capabilitiesOf(n.type).has('container'));
  const grids = first?.layoutGrids ? first.layoutGrids.map(g => ({ ...g })) : [];
  const baseline = first?.baselineGrid ? { ...first.baselineGrid } : defaultBaselineGrid();
  return {
    ids: selected.map(n => n.id),
    canEdit,
    empty: selected.length === 0,
    grids,
    baseline,
    multi: selected.length > 1
  };
});

function commitGrids(next: LayoutGrid[]) {
  if (!view.value.canEdit || view.value.ids.length === 0) return;
  document.setLayoutGrids(view.value.ids, next.length ? next : null);
}

function commitBaseline(next: BaselineGrid | null) {
  if (!view.value.canEdit || view.value.ids.length === 0) return;
  document.setBaselineGrid(view.value.ids, next);
}

function addGrid(pattern: LayoutGridPattern = 'columns') {
  const item = { ...defaultLayoutGrid(pattern), id: nextId('lg') };
  commitGrids([...view.value.grids, item]);
}

function removeGrid(id: string) {
  commitGrids(view.value.grids.filter(g => g.id !== id));
}

function patchGrid(id: string, patch: Partial<LayoutGrid>) {
  commitGrids(view.value.grids.map(g => (g.id === id ? { ...g, ...patch } : g)));
}

function onNum(id: string, key: keyof LayoutGrid, event: Event) {
  const raw = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(raw) || raw < 0) return;
  patchGrid(id, { [key]: raw } as Partial<LayoutGrid>);
}

function toggleBaseline(on: boolean) {
  commitBaseline({ ...view.value.baseline, enabled: on });
}

function onBaselineNum(key: 'spacing' | 'offset', event: Event) {
  const raw = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(raw)) return;
  if (key === 'spacing' && raw <= 0) return;
  commitBaseline({ ...view.value.baseline, enabled: true, [key]: raw });
}
</script>

<template>
  <section v-if="!view.empty" class="studio-group studio-layout-grid">
    <header class="studio-layout-grid__head">
      <h4 class="studio-group__title">布局网格</h4>
      <div v-if="view.canEdit" class="studio-layout-grid__add">
        <button type="button" class="studio-chip" title="添加列" @click="addGrid('columns')">+ 列</button>
        <button type="button" class="studio-chip" title="添加行" @click="addGrid('rows')">+ 行</button>
        <button type="button" class="studio-chip" title="添加双向网格" @click="addGrid('grid')">+ 网格</button>
      </div>
    </header>

    <p v-if="!view.canEdit" class="studio-panel__hint">仅容器可配置布局网格。</p>
    <p v-else-if="view.multi" class="studio-panel__hint">多选时写入将覆盖各容器网格列表。</p>

    <template v-if="view.canEdit">
      <p v-if="view.grids.length === 0" class="studio-panel__hint">无网格。用上方按钮添加。</p>

      <div v-for="grid in view.grids" :key="grid.id" class="studio-layout-grid__row">
        <div class="studio-layout-grid__row-head">
          <select
            class="studio-select"
            :value="grid.pattern"
            @change="patchGrid(grid.id, { pattern: ($event.target as HTMLSelectElement).value as LayoutGridPattern })"
          >
            <option v-for="opt in PATTERN_OPTIONS" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
          </select>
          <button
            type="button"
            class="studio-icon-btn"
            :title="grid.visible ? '隐藏' : '显示'"
            @click="patchGrid(grid.id, { visible: !grid.visible })"
          >
            <span :class="grid.visible ? 'i-lucide-eye' : 'i-lucide-eye-off'" />
          </button>
          <button type="button" class="studio-icon-btn" title="删除" @click="removeGrid(grid.id)">
            <span class="i-lucide-minus" />
          </button>
        </div>

        <div v-if="grid.pattern !== 'grid'" class="studio-layout-grid__fields">
          <label>
            数量
            <input
              class="studio-input"
              type="number"
              min="1"
              max="64"
              :value="grid.count"
              @change="onNum(grid.id, 'count', $event)"
            />
          </label>
          <label>
            槽宽
            <input
              class="studio-input"
              type="number"
              min="0"
              :value="grid.gutter"
              @change="onNum(grid.id, 'gutter', $event)"
            />
          </label>
          <label>
            边距
            <input
              class="studio-input"
              type="number"
              min="0"
              :value="grid.margin"
              @change="onNum(grid.id, 'margin', $event)"
            />
          </label>
          <label>
            对齐
            <select
              class="studio-select"
              :value="grid.alignment"
              @change="patchGrid(grid.id, { alignment: ($event.target as HTMLSelectElement).value as LayoutGridAlign })"
            >
              <option v-for="opt in ALIGN_OPTIONS" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>
          </label>
          <label v-if="grid.alignment !== 'stretch'">
            段宽
            <input
              class="studio-input"
              type="number"
              min="1"
              :value="grid.size"
              @change="onNum(grid.id, 'size', $event)"
            />
          </label>
        </div>

        <div v-else class="studio-layout-grid__fields">
          <label>
            尺寸
            <input
              class="studio-input"
              type="number"
              min="1"
              :value="grid.size"
              @change="onNum(grid.id, 'size', $event)"
            />
          </label>
          <label>
            边距
            <input
              class="studio-input"
              type="number"
              min="0"
              :value="grid.margin"
              @change="onNum(grid.id, 'margin', $event)"
            />
          </label>
        </div>

        <ColorPicker
          label="颜色"
          :model-value="grid.color"
          @update:model-value="patchGrid(grid.id, { color: $event })"
        />
      </div>

      <header class="studio-layout-grid__head studio-layout-grid__head--sub">
        <h4 class="studio-group__title">基线网格</h4>
        <button
          type="button"
          class="studio-chip"
          :class="{ 'is-active': view.baseline.enabled }"
          @click="toggleBaseline(!view.baseline.enabled)"
        >
          {{ view.baseline.enabled ? '开' : '关' }}
        </button>
      </header>
      <div v-if="view.baseline.enabled" class="studio-layout-grid__fields">
        <label>
          间距
          <input
            class="studio-input"
            type="number"
            min="1"
            :value="view.baseline.spacing"
            @change="onBaselineNum('spacing', $event)"
          />
        </label>
        <label>
          偏移
          <input
            class="studio-input"
            type="number"
            :value="view.baseline.offset"
            @change="onBaselineNum('offset', $event)"
          />
        </label>
      </div>
      <ColorPicker
        v-if="view.baseline.enabled"
        label="基线色"
        :model-value="view.baseline.color"
        @update:model-value="commitBaseline({ ...view.baseline, enabled: true, color: $event })"
      />
    </template>
  </section>
</template>

<style scoped>
.studio-layout-grid__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.studio-layout-grid__head--sub {
  margin-top: 12px;
}
.studio-layout-grid__add {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.studio-layout-grid__row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 0;
  border-bottom: 1px solid var(--studio-border, rgba(0, 0, 0, 0.08));
}
.studio-layout-grid__row-head {
  display: flex;
  align-items: center;
  gap: 4px;
}
.studio-layout-grid__fields {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px 8px;
}
.studio-layout-grid__fields label {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 11px;
  color: var(--studio-muted, #888);
}
</style>
