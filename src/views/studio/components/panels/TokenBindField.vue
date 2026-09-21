<script setup lang="ts">
/**
 * 颜色字段绑定变量（文档 07 §4.6）。
 * 多选一次写入全部选中节点。
 * 20260919-chenweihua
 */

import { computed } from 'vue';
import { resolveToken } from '../../core/token/resolve';
import { useDocumentStore, useSelectionStore } from '../../stores';
import type { TokenBinding } from '../../types/token';

const props = defineProps<{
  field: keyof TokenBinding;
}>();

defineOptions({ name: 'StudioTokenBindField' });

const document = useDocumentStore();
const selection = useSelectionStore();

const options = computed(() => {
  const collections = document.tokenCollections();
  const mode = document.tokenMode;
  const out: { id: string; name: string }[] = [];
  for (const collection of collections) {
    for (const token of collection.tokens) {
      if (token.type !== 'color') continue;
      const value = resolveToken(collections, token.id, mode);
      const suffix = typeof value === 'string' ? '' : '（失效）';
      out.push({ id: token.id, name: `${token.name}${suffix}` });
    }
  }
  return out;
});

const currentId = computed(() => {
  const node = document.orderedComponents.find(item => selection.isSelected(item.id));
  return node?.tokenBindings?.[props.field] ?? '';
});

function onChange(event: Event) {
  const ids = document.orderedComponents.filter(item => selection.isSelected(item.id)).map(item => item.id);
  if (ids.length === 0) return;
  const value = (event.target as HTMLSelectElement).value;
  document.setTokenBinding(ids, props.field, value || null);
}
</script>

<template>
  <div class="studio-prop">
    <span class="studio-prop__label">变量</span>
    <div class="studio-prop__body">
      <select class="studio-select" :value="currentId" title="绑定颜色变量" @change="onChange">
        <option value="">无</option>
        <option v-for="token in options" :key="token.id" :value="token.id">{{ token.name }}</option>
      </select>
    </div>
  </div>
</template>
