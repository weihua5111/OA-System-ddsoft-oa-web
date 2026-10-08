<!--
  2026-10-08 chenweihua
  StatSourceEditorBlock — 数据源勾选编辑器
  对齐 design/StatSourceEditor.vue：勾选切换 enabled，改用 Naive UI NCheckbox
-->
<script setup lang="ts">
import type { StatSourceLike } from './workbenchOptions';

export type { StatSourceLike };

const props = defineProps<{ modelValue: StatSourceLike[] }>();
const emit = defineEmits<{ (e: 'update:modelValue', value: StatSourceLike[]): void }>();

function toggle(id: string, checked: boolean) {
  const next = props.modelValue.map(s => (s.id === id ? { ...s, enabled: checked } : s));
  emit('update:modelValue', next);
}
</script>

<template>
  <div class="stat-source-editor">
    <div class="checkbox-wrap">
      <NCheckbox
        v-for="s in modelValue"
        :key="s.id"
        :checked="s.enabled"
        :disabled="s.id === 'all'"
        @update:checked="toggle(s.id, $event)"
      >
        {{ s.name }}
      </NCheckbox>
    </div>
    <p class="editor-tip">勾选的工作台数据源将作为卡片内部分类筛选展示；「全部」为聚合视图，不可取消。</p>
  </div>
</template>

<style scoped>
.stat-source-editor {
  padding: 4px 0;
}
.checkbox-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
}
.editor-tip {
  font-size: 12px;
  color: #999;
  margin: 8px 0 0;
}
</style>
