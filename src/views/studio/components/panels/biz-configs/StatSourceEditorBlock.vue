<!--
  2026-10-06 chenweihua
  StatSourceEditorBlock — 数据源勾选（待办数据 / 动态数据共享）
  与 design/StatSourceEditor.vue 行为一致：勾选切换 enabled；「全部」为聚合源，恒勾选不可取消。
  数据源配置仅持久化契约键 statSources，渲染层由 Biz viewer 自包含 mock 兜底。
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
  <div class="bcfg-field">
    <div class="bcfg-check-group">
      <label v-for="s in modelValue" :key="s.id" class="bcfg-check">
        <input
          type="checkbox"
          :checked="s.enabled"
          :disabled="s.id === 'all'"
          @change="toggle(s.id, ($event.target as HTMLInputElement).checked)"
        />
        <span>{{ s.name }}</span>
      </label>
    </div>
    <p class="bcfg-hint">勾选的数据源作为卡片内部分类筛选展示；「全部」为聚合视图，不可取消。</p>
  </div>
</template>
