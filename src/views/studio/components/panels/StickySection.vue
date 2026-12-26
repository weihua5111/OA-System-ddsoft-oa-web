<script setup lang="ts">
/**
 * 白板便签专属属性（文档 10 §9.1 / stickyOwned）。
 * 8 色预设 + 自选、阴影三档、作者只读；多选混合态。
 * 20260923-chenweihua
 */

import { computed } from 'vue';
import ColorPicker from '../commons/ColorPicker.vue';
import { useDocumentStore, useSelectionStore } from '../../stores';
import { readAuthor } from '../../core/specific/read';
import { STICKY_COLOR_PRESETS, STICKY_SHADOW_PRESETS, matchStickyShadow } from '../../core/whiteboard/attrs';
import type { ComponentSchema } from '../../types/schema';

defineOptions({ name: 'StudioStickySection' });

const document = useDocumentStore();
const selection = useSelectionStore();

const selected = computed(() => {
  const map = document.componentById;
  const out: ComponentSchema[] = [];
  for (const id of selection.selectedIds) {
    const n = map.get(id);
    if (n?.type === 'sticky') out.push(n);
  }
  return out;
});
const first = computed(() => selected.value[0] ?? null);
const ids = computed(() => selected.value.map(n => n.id));

function fillOf(n: ComponentSchema | null | undefined) {
  const fill = n?.style?.fill;
  return fill?.type === 'solid' ? fill.color : '';
}

const fillColor = computed(() => fillOf(first.value) || STICKY_COLOR_PRESETS[0]);
const fillMixed = computed(() => {
  const list = selected.value;
  if (list.length <= 1) return false;
  const a = fillOf(list[0]).toLowerCase();
  for (let i = 1; i < list.length; i += 1) {
    if (fillOf(list[i]).toLowerCase() !== a) return true;
  }
  return false;
});

const author = computed(() => readAuthor(first.value?.props?.author));
const authorMixed = computed(() => {
  const list = selected.value;
  if (list.length <= 1) return false;
  const a = readAuthor(list[0]?.props?.author);
  for (let i = 1; i < list.length; i += 1) {
    if (readAuthor(list[i]?.props?.author) !== a) return true;
  }
  return false;
});

const shadowKey = computed(() => matchStickyShadow(first.value?.style?.shadow));
const shadowMixed = computed(() => {
  const list = selected.value;
  if (list.length <= 1) return false;
  const a = matchStickyShadow(list[0]?.style?.shadow);
  for (let i = 1; i < list.length; i += 1) {
    if (matchStickyShadow(list[i]?.style?.shadow) !== a) return true;
  }
  return false;
});

function setColor(color: string) {
  if (!ids.value.length) return;
  document.setNodeStyle(ids.value, { fill: { type: 'solid', color, opacity: 1 } });
}

function setShadow(key: 'none' | keyof typeof STICKY_SHADOW_PRESETS) {
  if (!ids.value.length) return;
  if (key === 'none') {
    document.setNodeStyle(ids.value, { shadow: [] });
    return;
  }
  document.setNodeStyle(ids.value, { shadow: [{ ...STICKY_SHADOW_PRESETS[key] }] });
}
</script>

<template>
  <section v-if="first" class="studio-group">
    <h4 class="studio-group__title">便签</h4>

    <div class="studio-prop">
      <span class="studio-prop__label">颜色</span>
      <div class="studio-prop__body studio-sticky-swatches">
        <button
          v-for="color in STICKY_COLOR_PRESETS"
          :key="color"
          type="button"
          class="studio-sticky-swatch"
          :class="{ 'is-active': !fillMixed && fillColor.toLowerCase() === color.toLowerCase() }"
          :aria-pressed="!fillMixed && fillColor.toLowerCase() === color.toLowerCase()"
          :style="{ background: color }"
          :title="color"
          @click="setColor(color)"
        />
        <span v-if="fillMixed" class="studio-panel__hint">混合</span>
      </div>
    </div>

    <div class="studio-prop">
      <span class="studio-prop__label">自选</span>
      <div class="studio-prop__body">
        <ColorPicker
          label=""
          :model-value="fillMixed ? STICKY_COLOR_PRESETS[0] : fillColor"
          @update:model-value="setColor"
        />
      </div>
    </div>

    <div class="studio-prop">
      <span class="studio-prop__label">阴影</span>
      <div class="studio-prop__body">
        <button
          type="button"
          class="studio-chip"
          :class="{ 'is-active': !shadowMixed && shadowKey === 'none' }"
          :aria-pressed="!shadowMixed && shadowKey === 'none'"
          @click="setShadow('none')"
        >
          无
        </button>
        <button
          type="button"
          class="studio-chip"
          :class="{ 'is-active': !shadowMixed && shadowKey === 'xs' }"
          :aria-pressed="!shadowMixed && shadowKey === 'xs'"
          @click="setShadow('xs')"
        >
          XS
        </button>
        <button
          type="button"
          class="studio-chip"
          :class="{ 'is-active': !shadowMixed && shadowKey === 's' }"
          :aria-pressed="!shadowMixed && shadowKey === 's'"
          @click="setShadow('s')"
        >
          S
        </button>
        <button
          type="button"
          class="studio-chip"
          :class="{ 'is-active': !shadowMixed && shadowKey === 'm' }"
          :aria-pressed="!shadowMixed && shadowKey === 'm'"
          @click="setShadow('m')"
        >
          M
        </button>
        <span v-if="shadowMixed" class="studio-panel__hint">混合</span>
        <span v-else-if="shadowKey === null" class="studio-panel__hint">自定</span>
      </div>
    </div>

    <div v-if="author || authorMixed" class="studio-prop">
      <span class="studio-prop__label">作者</span>
      <div class="studio-prop__body">
        <span class="studio-panel__hint">{{ authorMixed ? '混合' : author }}</span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.studio-sticky-swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
.studio-sticky-swatch {
  width: 20px;
  height: 20px;
  border: 1px solid var(--st-border, #d9d9d9);
  border-radius: 4px;
  cursor: pointer;
  padding: 0;
}
.studio-sticky-swatch.is-active {
  outline: 2px solid var(--st-accent, #0d99ff);
  outline-offset: 1px;
}
</style>
