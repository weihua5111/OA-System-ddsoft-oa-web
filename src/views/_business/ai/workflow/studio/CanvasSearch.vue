<script setup lang="ts">
/**
 * 画布节点搜索：按名称、类型或 ID 快速定位并选中节点。20261230-chenweihua
 */
import { computed, ref } from 'vue';
import { NInput } from 'naive-ui';
import type { EditorNode } from '../types';

const props = defineProps<{ nodes: EditorNode[] }>();
const emit = defineEmits<{ select: [id: string] }>();

const keyword = ref('');

const matches = computed<EditorNode[]>(() => {
  const q = keyword.value.trim().toLowerCase();
  if (!q) return [];
  return props.nodes
    .filter(node => {
      const text = `${node.name} ${node.type} ${node.id}`.toLowerCase();
      return text.includes(q);
    })
    .slice(0, 8);
});

function choose(node: EditorNode): void {
  emit('select', node.id);
  keyword.value = '';
}
</script>

<template>
  <div class="wf-search">
    <NInput
      v-model:value="keyword"
      size="small"
      clearable
      placeholder="搜索节点名称 / 类型 / ID"
      class="wf-search-input"
    />
    <div v-if="keyword.trim()" class="wf-search-list">
      <button
        v-for="node in matches"
        :key="node.id"
        type="button"
        class="wf-search-item"
        @click="choose(node)"
      >
        <strong>{{ node.name || node.type }}</strong>
        <span>{{ node.type }} · {{ node.id }}</span>
      </button>
      <div v-if="!matches.length" class="wf-search-empty">没有匹配的节点</div>
    </div>
  </div>
</template>

<style scoped>
.wf-search {
  position: absolute;
  right: 14px;
  top: 14px;
  z-index: 16;
  width: 230px;
}
.wf-search-input :deep(.n-input) {
  border-radius: 9px;
  background: rgb(var(--container-bg-color) / 94%);
  box-shadow: 0 3px 10px rgb(var(--base-text-color) / 8%);
}
.wf-search-list {
  margin-top: 6px;
  padding: 4px;
  border-radius: 9px;
  border: 1px solid rgb(var(--base-text-color) / 12%);
  background: rgb(var(--container-bg-color));
  box-shadow: 0 8px 22px rgb(var(--base-text-color) / 14%);
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.wf-search-item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1px;
  padding: 6px 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  cursor: pointer;
  text-align: left;
}
.wf-search-item:hover { background: rgb(var(--primary-color) / 10%); }
.wf-search-item strong { font-size: 12px; color: rgb(var(--base-text-color)); }
.wf-search-item span { font-size: 10px; color: rgb(var(--base-text-color) / 48%); }
.wf-search-empty {
  padding: 8px;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 45%);
  text-align: center;
}
</style>