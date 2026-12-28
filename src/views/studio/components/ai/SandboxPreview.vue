<script setup lang="ts">
/**
 * 沙箱预览（只读 · 未保存）：按 previewModel 绝对定位渲染纯文本节点 + 差异高亮 + 删除幽灵 + 区块勾选。
 * 不绑定模型提供的 style/href/src，不渲染 HTML（不使用 HTML 注入指令），不落库不写真实数据。
 * 20261228-chenweihua STUDIO-FE-04
 */
import { computed } from 'vue';
import type { PreviewNode, SandboxPreviewModel, SandboxPreviewPage } from '../../core/ai/previewModel';

const props = defineProps<{
  model: SandboxPreviewModel;
  activePageKey: string;
  selectedBlockIds: string[];
}>();

defineEmits<{
  (e: 'update:activePageKey', key: string): void;
  (e: 'toggleBlock', id: string): void;
}>();

const activePage = computed<SandboxPreviewPage | null>(
  () => props.model.pages.find(page => page.key === props.activePageKey) ?? props.model.pages[0] ?? null
);

const sourceLabel = computed(() => {
  if (props.model.source === 'draft') return '草稿预览';
  if (props.model.source === 'section') return '流式预览（草稿尚未就绪）';
  return '等待预览';
});

function nodeStyle(node: PreviewNode, page: SandboxPreviewPage): Record<string, string> {
  const width = page.width > 0 ? page.width : 1440;
  const height = page.height > 0 ? page.height : 900;
  const pct = (value: number, total: number) => `${Math.max(0, Math.min(100, (value / total) * 100))}%`;
  return {
    left: pct(node.left, width),
    top: pct(node.top, height),
    width: pct(node.width, width),
    height: pct(node.height, height)
  };
}
</script>

<template>
  <section class="wb-sandbox" data-role="sandbox-preview">
    <header class="wb-sandbox__head">
      <strong>沙箱预览（只读 · 未保存）</strong>
      <span class="wb-sandbox__meta">{{ sourceLabel }}</span>
    </header>

    <p v-if="!props.model.hasContent || !activePage" class="wb-sandbox__empty">
      尚无预览内容：收到 section / draft 事件后将在此实时渲染（只读，不落库，不写入真实数据）。
    </p>

    <template v-else>
      <div v-if="props.model.pages.length > 1" class="wb-sandbox__tabs">
        <button
          v-for="page in props.model.pages"
          :key="page.key"
          type="button"
          class="wb-sandbox__tab"
          :class="{ 'is-active': page.key === activePage.key }"
          @click="$emit('update:activePageKey', page.key)"
        >
          {{ page.name }}（{{ page.nodes.length }}）
        </button>
      </div>

      <div class="wb-sandbox__legend">
        <span class="wb-legend is-added">新增</span>
        <span class="wb-legend is-updated">更新</span>
        <span class="wb-legend is-removed">删除</span>
        <span class="wb-legend is-unchanged">未变</span>
        <span class="wb-sandbox__meta">{{ activePage.width }}×{{ activePage.height }}</span>
      </div>

      <div class="wb-sandbox__canvas" :style="{ aspectRatio: `${activePage.width} / ${activePage.height}` }">
        <div
          v-for="node in activePage.nodes"
          :key="node.id"
          class="wb-node"
          :class="[`is-${node.diffState}`, { 'is-selected': props.selectedBlockIds.includes(node.id) }]"
          :style="nodeStyle(node, activePage)"
          :title="`${node.type} · ${node.name}`"
        >
          <span class="wb-node__text">{{ node.text }}</span>
        </div>
        <div
          v-for="ghost in activePage.removed"
          :key="`removed-${ghost.id}`"
          class="wb-node is-removed is-ghost"
          :style="nodeStyle(ghost, activePage)"
          :title="`将被删除 · ${ghost.type} · ${ghost.name}`"
        >
          <span class="wb-node__text">{{ ghost.text }}</span>
        </div>
      </div>

      <div v-if="props.model.blocks.length" class="wb-sandbox__blocks">
        <span class="wb-sandbox__meta">
          可逐块应用区块（{{ props.selectedBlockIds.length }}/{{ props.model.blocks.length }}）
        </span>
        <label v-for="block in props.model.blocks" :key="block.id" class="wb-block">
          <input
            type="checkbox"
            :checked="props.selectedBlockIds.includes(block.id)"
            :data-block-id="block.id"
            @change="$emit('toggleBlock', block.id)"
          />
          <span>{{ block.type }} · {{ block.name }}</span>
        </label>
      </div>
    </template>
  </section>
</template>

<style scoped>
.wb-sandbox {
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 8px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
}
.wb-sandbox__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.wb-sandbox__meta {
  color: var(--studio-fg-muted, #64748b);
  font-size: 11px;
}
.wb-sandbox__empty {
  margin: 0;
  color: var(--studio-fg-muted, #64748b);
}
.wb-sandbox__tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.wb-sandbox__tab {
  border: 1px solid var(--studio-border, #e2e8f0);
  background: var(--studio-surface, #fff);
  color: inherit;
  border-radius: 4px;
  padding: 2px 8px;
  font-size: 11px;
  cursor: pointer;
}
.wb-sandbox__tab.is-active {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
}
.wb-sandbox__legend {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.wb-legend {
  border-radius: 4px;
  padding: 1px 6px;
  font-size: 11px;
}
.wb-legend.is-added,
.wb-node.is-added {
  border: 1px dashed #16a34a;
  background: #dcfce7;
}
.wb-legend.is-updated,
.wb-node.is-updated {
  border: 1px dashed #2563eb;
  background: #dbeafe;
}
.wb-legend.is-removed,
.wb-node.is-removed {
  border: 1px dashed #dc2626;
  background: #fee2e2;
  text-decoration: line-through;
}
.wb-legend.is-unchanged,
.wb-node.is-unchanged {
  border: 1px solid var(--studio-border, #cbd5e1);
  background: var(--studio-surface, #fff);
}
.wb-sandbox__canvas {
  position: relative;
  width: 100%;
  min-height: 180px;
  background: var(--studio-muted, #f8fafc);
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 6px;
  overflow: hidden;
}
.wb-node {
  position: absolute;
  box-sizing: border-box;
  overflow: hidden;
  border-radius: 2px;
  color: var(--studio-fg, #0f172a);
  font-size: 9px;
  line-height: 1.2;
  padding: 1px 2px;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.wb-node.is-ghost {
  opacity: 0.55;
}
.wb-node.is-selected {
  outline: 2px solid rgb(var(--primary-color));
  outline-offset: -2px;
}
.wb-node__text {
  pointer-events: none;
}
.wb-sandbox__blocks {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 140px;
  overflow: auto;
}
.wb-block {
  display: flex;
  align-items: center;
  gap: 6px;
}
</style>
