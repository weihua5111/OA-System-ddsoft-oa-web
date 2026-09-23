<script setup lang="ts">
/**
 * 字段绑定变量（文档 07 §4.6 / P2-T36-02）。
 * 多选一次写入；按 tokenTypes 过滤。20260919-chenweihua；20260923-chenweihua
 */

import { computed } from 'vue';
import { resolveToken } from '../../core/token/resolve';
import { useDocumentStore, useSelectionStore } from '../../stores';
import type { TokenBinding, TokenType } from '../../types/token';

const props = withDefaults(
  defineProps<{
    field: keyof TokenBinding;
    /** 允许绑定的 Token 类型；默认颜色 */
    tokenTypes?: readonly TokenType[];
    label?: string;
  }>(),
  {
    tokenTypes: () => ['color'] as const,
    label: '变量'
  }
);

defineOptions({ name: 'StudioTokenBindField' });

const document = useDocumentStore();
const selection = useSelectionStore();

const typeSet = computed(() => new Set(props.tokenTypes));

const options = computed(() => {
  const collections = document.tokenCollections();
  const mode = document.tokenMode;
  const out: { id: string; name: string; broken: boolean }[] = [];
  for (const collection of collections) {
    for (const token of collection.tokens) {
      if (!typeSet.value.has(token.type)) continue;
      const value = resolveToken(collections, token.id, mode);
      const broken = value === null;
      out.push({
        id: token.id,
        name: broken ? `${token.name}（失效）` : token.name,
        broken
      });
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
    <span class="studio-prop__label">{{ label }}</span>
    <div class="studio-prop__body">
      <select class="studio-select" :value="currentId" :title="`绑定${label}`" @change="onChange">
        <option value="">无</option>
        <option
          v-for="token in options"
          :key="token.id"
          :value="token.id"
          :class="{ 'is-broken': token.broken }"
        >
          {{ token.name }}
        </option>
      </select>
    </div>
  </div>
</template>
