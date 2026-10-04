<script setup lang="ts">
/**
 * 约束面板（文档 19 / M8 二期硬化）：Figma 式销钉九宫格 + 5×5 语义。
 * 父有 autoLayout 时销钉禁用（文档 07 §2.5 互斥）。
 *
 * 依赖：stores/document、selection、core/constraints/pins、types/layout
 * 被依赖：PanelRight.vue
 * 20260918-chenweihua
 */

import { computed } from 'vue';
import {
  type HPin,
  type VPin,
  hPinState,
  toggleHorizontalPin,
  toggleVerticalPin,
  vPinState
} from '../../core/constraints/pins';
import { useDocumentStore, useSelectionStore } from '../../stores';
import { type Constraints, defaultConstraints } from '../../types/layout';

defineOptions({ name: 'StudioConstraintPanel' });

const document = useDocumentStore();
const selection = useSelectionStore();

const H_LABEL: Record<Constraints['horizontal'], string> = {
  left: '左',
  right: '右',
  leftRight: '左右',
  center: '水平居中',
  scale: '水平缩放'
};

const V_LABEL: Record<Constraints['vertical'], string> = {
  top: '上',
  bottom: '下',
  topBottom: '上下',
  center: '垂直居中',
  scale: '垂直缩放'
};

const view = computed(() => {
  const selected = document.orderedComponents.filter(node => selection.isSelected(node.id));
  const first = selected[0];
  const c = first?.constraints ?? defaultConstraints();
  // 文档 10 §6.4：无父或父为 group 时整组隐藏（非禁用）。20260923-chenweihua（T31-03）
  let hasParent = selected.length > 0;
  let parentHasLayout = false;
  for (const node of selected) {
    if (!node.parentId) {
      hasParent = false;
      break;
    }
    const parent = document.orderedComponents.find(n => n.id === node.parentId);
    if (!parent || parent.type === 'group') {
      hasParent = false;
      break;
    }
    if (parent.autoLayout && parent.autoLayout.mode !== 'none') parentHasLayout = true;
  }
  let mixedH = false;
  let mixedV = false;
  if (selected.length > 1) {
    for (const node of selected) {
      const item = node.constraints ?? defaultConstraints();
      if (item.horizontal !== c.horizontal) mixedH = true;
      if (item.vertical !== c.vertical) mixedV = true;
      if (mixedH && mixedV) break;
    }
  }
  return {
    ids: selected.map(n => n.id),
    horizontal: c.horizontal,
    vertical: c.vertical,
    mixedH,
    mixedV,
    hPins: hPinState(c.horizontal),
    vPins: vPinState(c.vertical),
    parentHasLayout,
    empty: selected.length === 0 || !hasParent,
    disabled: parentHasLayout
  };
});

function setH(value: Constraints['horizontal']) {
  if (view.value.ids.length === 0 || view.value.disabled) return;
  document.setLayoutFields(view.value.ids, { constraints: { horizontal: value } });
}

function setV(value: Constraints['vertical']) {
  if (view.value.ids.length === 0 || view.value.disabled) return;
  document.setLayoutFields(view.value.ids, { constraints: { vertical: value } });
}

function onHPin(pin: HPin) {
  if (view.value.disabled) return;
  setH(toggleHorizontalPin(view.value.horizontal, pin));
}

function onVPin(pin: VPin) {
  if (view.value.disabled) return;
  setV(toggleVerticalPin(view.value.vertical, pin));
}
</script>

<template>
  <div v-if="!view.empty" class="studio-constraint-panel">
    <h4 class="studio-group__title">约束</h4>
    <p v-if="view.parentHasLayout" class="studio-panel__hint">父级已开自动布局，约束不生效。</p>
    <p v-else-if="view.mixedH || view.mixedV" class="studio-panel__hint">多选约束不一致时，点销钉将统一写入。</p>

    <div class="studio-constraint-pin" :class="{ 'is-disabled': view.disabled }" aria-label="约束销钉">
      <!-- 外框 = 父；内框 = 子；四边 + 双轴中心 + 缩放 -->
      <div class="studio-constraint-pin__frame">
        <button
          type="button"
          class="studio-constraint-pin__dot studio-constraint-pin__dot--top"
          :class="{ 'is-on': !view.mixedV && view.vPins.top }"
          :disabled="view.disabled"
          title="上"
          @click="onVPin('top')"
        />
        <button
          type="button"
          class="studio-constraint-pin__dot studio-constraint-pin__dot--bottom"
          :class="{ 'is-on': !view.mixedV && view.vPins.bottom }"
          :disabled="view.disabled"
          title="下"
          @click="onVPin('bottom')"
        />
        <button
          type="button"
          class="studio-constraint-pin__dot studio-constraint-pin__dot--left"
          :class="{ 'is-on': !view.mixedH && view.hPins.left }"
          :disabled="view.disabled"
          title="左"
          @click="onHPin('left')"
        />
        <button
          type="button"
          class="studio-constraint-pin__dot studio-constraint-pin__dot--right"
          :class="{ 'is-on': !view.mixedH && view.hPins.right }"
          :disabled="view.disabled"
          title="右"
          @click="onHPin('right')"
        />
        <div class="studio-constraint-pin__child">
          <button
            type="button"
            class="studio-constraint-pin__cross studio-constraint-pin__cross--h"
            :class="{ 'is-on': !view.mixedH && view.hPins.center }"
            :disabled="view.disabled"
            title="水平居中"
            @click="onHPin('center')"
          />
          <button
            type="button"
            class="studio-constraint-pin__cross studio-constraint-pin__cross--v"
            :class="{ 'is-on': !view.mixedV && view.vPins.center }"
            :disabled="view.disabled"
            title="垂直居中"
            @click="onVPin('center')"
          />
        </div>
      </div>
      <div class="studio-constraint-pin__scale">
        <button
          type="button"
          class="studio-chip"
          :class="{ 'is-active': !view.mixedH && view.hPins.scale }"
          :aria-pressed="!view.mixedH && view.hPins.scale"
          :disabled="view.disabled"
          title="水平缩放"
          @click="onHPin('scale')"
        >
          H 缩放
        </button>
        <button
          type="button"
          class="studio-chip"
          :class="{ 'is-active': !view.mixedV && view.vPins.scale }"
          :aria-pressed="!view.mixedV && view.vPins.scale"
          :disabled="view.disabled"
          title="垂直缩放"
          @click="onVPin('scale')"
        >
          V 缩放
        </button>
      </div>
    </div>

    <p class="studio-panel__hint">
      {{ view.mixedH ? '水平：混合' : `水平：${H_LABEL[view.horizontal]}` }}
      ·
      {{ view.mixedV ? '垂直：混合' : `垂直：${V_LABEL[view.vertical]}` }}
    </p>
  </div>
</template>

<style scoped>
.studio-constraint-pin {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 8px 0 4px;
}

.studio-constraint-pin.is-disabled {
  opacity: 0.45;
  pointer-events: none;
}

.studio-constraint-pin__frame {
  position: relative;
  width: 72px;
  height: 72px;
  border: 1px solid var(--studio-border, #d0d5dd);
  border-radius: 4px;
  background: var(--studio-surface-2, #f5f6f8);
  flex-shrink: 0;
}

.studio-constraint-pin__child {
  position: absolute;
  inset: 18px;
  border: 1px solid var(--studio-border-strong, #98a2b3);
  border-radius: 2px;
  background: var(--studio-surface, #fff);
}

.studio-constraint-pin__dot {
  position: absolute;
  width: 10px;
  height: 10px;
  padding: 0;
  border: 1.5px solid var(--studio-border-strong, #98a2b3);
  border-radius: 50%;
  background: var(--studio-surface, #fff);
  cursor: pointer;
  transform: translate(-50%, -50%);
  z-index: 2;
}

.studio-constraint-pin__dot:hover:not(:disabled) {
  border-color: var(--studio-accent, #0d99ff);
}

.studio-constraint-pin__dot.is-on {
  background: var(--studio-accent, #0d99ff);
  border-color: var(--studio-accent, #0d99ff);
}

.studio-constraint-pin__dot--top {
  left: 50%;
  top: 0;
}

.studio-constraint-pin__dot--bottom {
  left: 50%;
  top: 100%;
}

.studio-constraint-pin__dot--left {
  left: 0;
  top: 50%;
}

.studio-constraint-pin__dot--right {
  left: 100%;
  top: 50%;
}

.studio-constraint-pin__cross {
  position: absolute;
  padding: 0;
  border: none;
  background: var(--studio-border-strong, #98a2b3);
  cursor: pointer;
  z-index: 1;
}

.studio-constraint-pin__cross.is-on {
  background: var(--studio-accent, #0d99ff);
}

.studio-constraint-pin__cross--h {
  left: 4px;
  right: 4px;
  top: 50%;
  height: 2px;
  transform: translateY(-50%);
}

.studio-constraint-pin__cross--v {
  top: 4px;
  bottom: 4px;
  left: 50%;
  width: 2px;
  transform: translateX(-50%);
}

.studio-constraint-pin__scale {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
</style>
