<script setup lang="ts">
/**
 * 画板预设尺寸选择（文档 11 P1-T26-12）。
 * 选中 Frame / frameBoard 时挂在样式面板「尺寸」区。
 * P2-T34-01：生成断点画板；P2-T34-02：横竖屏切换。
 * 20260922 / 20260923-chenweihua
 */

import { computed } from 'vue';
import {
  FRAME_SIZE_PRESETS,
  clampFrameSide,
  groupFramePresetsByCategory,
  isFramePresetTarget,
  matchFramePresetOriented,
  resolveFramePresetSelectValue,
  shouldRenameFrameForPreset,
  swapFrameOrientation,
  type FrameSizePreset
} from '../../core/framePresets';
import { useDocumentStore, usePrefsStore, useSelectionStore } from '../../stores';

defineOptions({ name: 'StudioFramePresetPicker' });

const document = useDocumentStore();
const selection = useSelectionStore();
const prefs = usePrefsStore();

const groups = groupFramePresetsByCategory();

/** 仅全体选中均为画板时显示；混选不打扰其它类型。 */
const targets = computed(() => {
  const nodes = document.orderedComponents.filter(node => selection.isSelected(node.id));
  if (nodes.length === 0) return [];
  if (!nodes.every(node => isFramePresetTarget(node.type))) return [];
  return nodes;
});

const visible = computed(() => targets.value.length > 0);

/** 单选顶层画板时可生成多断点副本 */
const canSpawnBreakpoints = computed(() => {
  if (targets.value.length !== 1) return false;
  const node = targets.value[0];
  return !node.parentId;
});

/** 命中设备预设（含横屏）时可切横竖屏 */
const orientationHit = computed(() => {
  if (targets.value.length !== 1) return null;
  const node = targets.value[0];
  return matchFramePresetOriented(node.width, node.height);
});

const canToggleOrientation = computed(() => orientationHit.value !== null);

const isLandscape = computed(() => orientationHit.value?.landscape === true);

/** 下拉回显：见 resolveFramePresetSelectValue */
const selectValue = computed(() => resolveFramePresetSelectValue(targets.value));

function applyPreset(preset: FrameSizePreset) {
  const nodes = targets.value;
  if (nodes.length === 0) return;
  const width = clampFrameSide(preset.width);
  const height = clampFrameSide(preset.height);
  const ids = nodes.map(node => node.id);
  const renameIds = nodes
    .filter(node => shouldRenameFrameForPreset(node.name, node.type))
    .map(node => node.id);

  // 全员可跟设备名 → 一次写入（单条撤销）；否则先尺寸，再按需改名。20260922-chenweihua
  if (renameIds.length === ids.length) {
    document.setNodeField(ids, { width, height, name: preset.label });
    return;
  }
  document.setNodeField(ids, { width, height });
  if (renameIds.length > 0) {
    document.setNodeField(renameIds, { name: preset.label });
  }
}

function onSelect(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  if (!value || value === 'custom') return;
  const preset = FRAME_SIZE_PRESETS.find(item => item.id === value);
  if (!preset) return;
  applyPreset(preset);
}

/** 按页断点表生成缺档画板并排。20260923-chenweihua */
function spawnBreakpointArtboards() {
  if (!canSpawnBreakpoints.value) return;
  const id = targets.value[0]?.id;
  if (!id) return;
  const created = document.createResponsiveArtboards(id);
  if (created.length === 0) return;
  selection.select(created[0]);
  for (let i = 1; i < created.length; i += 1) {
    selection.select(created[i], true);
  }
}

/** 横竖屏：交换宽高（约束子项随 setNodeField 自适应）。20260923-chenweihua */
function toggleOrientation() {
  const node = targets.value[0];
  if (!node || !canToggleOrientation.value) return;
  const next = swapFrameOrientation(node.width, node.height);
  document.setNodeField([node.id], { width: next.width, height: next.height });
}

function toggleSafeAreaGuides() {
  prefs.updatePrefs({ safeAreaGuidesVisible: !prefs.prefs.safeAreaGuidesVisible });
}
</script>

<template>
  <div v-if="visible" class="studio-prop studio-frame-preset">
    <span class="studio-prop__label">预设</span>
    <div class="studio-prop__body">
      <select
        class="studio-select studio-frame-preset__select"
        :value="selectValue"
        aria-label="画板预设尺寸"
        @change="onSelect"
      >
        <option value="custom">自定义</option>
        <optgroup v-for="group in groups" :key="group.category" :label="group.label">
          <option v-for="preset in group.items" :key="preset.id" :value="preset.id">
            {{ preset.label }} · {{ preset.width }}×{{ preset.height }}
          </option>
        </optgroup>
      </select>
    </div>
  </div>
  <div v-if="canToggleOrientation" class="studio-prop">
    <span class="studio-prop__label">方向</span>
    <div class="studio-prop__body">
      <button
        type="button"
        class="studio-chip"
        :class="{ 'is-active': !isLandscape }"
        title="竖屏"
        @click="isLandscape && toggleOrientation()"
      >
        竖屏
      </button>
      <button
        type="button"
        class="studio-chip"
        :class="{ 'is-active': isLandscape }"
        title="横屏"
        @click="!isLandscape && toggleOrientation()"
      >
        横屏
      </button>
      <button
        type="button"
        class="studio-chip"
        :class="{ 'is-active': prefs.prefs.safeAreaGuidesVisible }"
        title="显示设备安全区参考线"
        @click="toggleSafeAreaGuides"
      >
        安全区
      </button>
    </div>
  </div>
  <div v-if="canSpawnBreakpoints" class="studio-prop">
    <span class="studio-prop__label">断点</span>
    <div class="studio-prop__body">
      <button type="button" class="studio-chip" title="按页断点生成缺档画板" @click="spawnBreakpointArtboards">
        生成断点画板
      </button>
    </div>
  </div>
</template>
