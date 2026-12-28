<script setup lang="ts">
/**
 * Patch 预览高亮层（STUDIO-FE-05）。
 * 只对当前页面存在的受影响节点 id 绘制描边高亮，忽略已不存在的 id；
 * 未设置高亮时不渲染任何节点，清空后无残留，不拦截画布指针事件。
 * 20261228-chenweihua STUDIO-FE-05
 */
import { computed } from 'vue';
import { patchHighlight } from '../../core/ai/selectionEditBridge';
import { type PatchHighlightRect, computePatchHighlightRects } from '../../core/ai/selectionEditTypes';
import { useDocumentStore, useViewportStore } from '../../stores';

defineOptions({ name: 'StudioPatchHighlightOverlay' });

const document = useDocumentStore();
const viewport = useViewportStore();

const rects = computed<PatchHighlightRect[]>(() => {
  const highlight = patchHighlight.value;
  if (!highlight || highlight.nodeIds.length === 0) return [];
  return computePatchHighlightRects(document.orderedComponents, highlight.nodeIds, viewport.view);
});

function rectStyle(rect: PatchHighlightRect): Record<string, string> {
  return {
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`
  };
}
</script>

<template>
  <div v-if="rects.length > 0" class="studio-patch-highlight" data-role="patch-highlight-overlay" aria-hidden="true">
    <div
      v-for="rect in rects"
      :key="rect.id"
      class="studio-patch-highlight__item"
      :data-node-id="rect.id"
      :style="rectStyle(rect)"
    />
  </div>
</template>

<style scoped>
.studio-patch-highlight {
  position: absolute;
  inset: 0;
  z-index: 3;
  overflow: hidden;
  pointer-events: none;
}
.studio-patch-highlight__item {
  position: absolute;
  box-sizing: border-box;
  border: 2px solid var(--st-accent);
  border-radius: var(--studio-radius-sm, 4px);
  background: var(--st-accent-weak);
  box-shadow: 0 0 0 2px var(--st-accent-weak);
  pointer-events: none;
}
</style>
