<script setup lang="ts">
/**
 * 选区 AI 修改浮层入口（STUDIO-FE-05）。
 * 选区非空且画布可编辑时在选区附近显示「用 AI 修改」按钮，并展示激活反馈；
 * 容器不拦截画布指针事件，按钮为原生可聚焦控件，样式复用 Studio 主题变量。
 * 20261228-chenweihua STUDIO-FE-05
 */
import { computed } from 'vue';
import { type SelectionEntryPosition, computeSelectionEntryPosition } from '../../core/ai/selectionEditTypes';
import { selectionBounds } from '../../core/zoomFit';
import { useDocumentStore, useSelectionStore, useViewportStore } from '../../stores';

const props = defineProps<{
  readonly?: boolean;
  feedback?: string;
}>();

const emit = defineEmits<{
  (e: 'request'): void;
  (e: 'dismissFeedback'): void;
}>();

defineOptions({ name: 'StudioSelectionAiEntry' });

const document = useDocumentStore();
const selection = useSelectionStore();
const viewport = useViewportStore();

const selectedCount = computed(() => selection.selectedIds.length);
const position = computed<SelectionEntryPosition | null>(() => {
  if (props.readonly || selectedCount.value === 0) return null;
  const bounds = selectionBounds(document.orderedComponents, selection.selectedIds);
  if (!bounds) return null;
  return computeSelectionEntryPosition(bounds, viewport.view, viewport.size);
});
const visible = computed(() => position.value !== null);
const buttonStyle = computed<Record<string, string>>(() => {
  const style: Record<string, string> = {};
  const pos = position.value;
  if (pos) {
    style.left = `${pos.left}px`;
    style.top = `${pos.top}px`;
  }
  return style;
});
const ariaLabel = computed(() => {
  const count = selectedCount.value;
  return count > 1 ? `用 AI 修改选中的 ${count} 个节点` : '用 AI 修改选中节点';
});

function onRequest(): void {
  if (props.readonly) return;
  emit('request');
}
</script>

<template>
  <div class="selection-ai" data-role="selection-ai-layer">
    <button
      v-if="visible"
      type="button"
      class="selection-ai__entry"
      data-role="selection-ai-entry"
      :style="buttonStyle"
      :aria-label="ariaLabel"
      title="用 AI 修改选中内容"
      @click.stop="onRequest"
    >
      <span class="selection-ai__icon i-lucide-sparkles" aria-hidden="true" />
      <span class="selection-ai__label">用 AI 修改</span>
    </button>
    <div v-if="props.feedback" class="selection-ai__feedback" role="status" data-role="selection-ai-feedback">
      <span class="selection-ai__feedback-text">{{ props.feedback }}</span>
      <button
        type="button"
        class="selection-ai__dismiss"
        aria-label="关闭选区编辑提示"
        @click.stop="emit('dismissFeedback')"
      >
        <span class="i-lucide-x" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.selection-ai {
  position: absolute;
  inset: 0;
  z-index: 4;
  pointer-events: none;
}
.selection-ai__entry {
  position: absolute;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 112px;
  height: 28px;
  padding: 0 8px;
  border: 1px solid var(--st-accent);
  border-radius: var(--studio-radius-md, 6px);
  background: var(--st-accent-solid, var(--st-accent));
  color: var(--st-accent-on, #ffffff);
  box-shadow: var(--st-shadow-pop);
  font-size: var(--st-font-size-sm, 12px);
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  pointer-events: auto;
}
.selection-ai__entry:hover {
  background: var(--st-accent);
}
.selection-ai__entry:focus-visible {
  outline: 2px solid var(--st-accent);
  outline-offset: 2px;
}
.selection-ai__icon {
  font-size: 14px;
}
.selection-ai__feedback {
  position: absolute;
  top: 8px;
  left: 50%;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: calc(100% - 24px);
  padding: 4px 8px;
  border: 1px solid var(--st-border);
  border-radius: var(--studio-radius-md, 6px);
  background: var(--st-surface, #ffffff);
  color: var(--st-text);
  box-shadow: var(--st-shadow-pop);
  font-size: var(--st-font-size-sm, 12px);
  transform: translateX(-50%);
  pointer-events: auto;
}
.selection-ai__feedback-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.selection-ai__dismiss {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 18px;
  height: 18px;
  padding: 0;
  border: 0;
  border-radius: var(--studio-radius-sm, 4px);
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.selection-ai__dismiss:hover {
  background: var(--st-bg-hover);
}
.selection-ai__dismiss:focus-visible {
  outline: 2px solid var(--st-accent);
  outline-offset: 1px;
}
</style>
