<script setup lang="ts">
/**
 * 台账：已激活筛选条件 chips
 *
 * 依赖：当前筛选状态与移除回调
 * 被依赖：台账编排页
 * 约束：每个 chip 可单独移除；显示结果数；提供"清除全部"；不重复渲染隐含条件。
 */
export interface Chip {
  key: string;
  label: string;
  value: string;
}

defineProps<{ chips: Chip[]; resultCount: number; totalCount: number }>();
const emit = defineEmits<{ remove: [key: string]; clear: [] }>();
</script>

<template>
  <div v-if="chips.length" class="chips-bar">
    <span class="chips-label">已筛选</span>
    <button v-for="chip in chips" :key="chip.key" type="button" class="chip" @click="emit('remove', chip.key)">
      <span class="chip-label">{{ chip.label }}</span>
      <span class="chip-value">{{ chip.value }}</span>
      <span class="chip-x">×</span>
    </button>
    <button type="button" class="clear-all" @click="emit('clear')">清除全部</button>
    <span class="chips-count ch-num">命中 {{ resultCount }} / {{ totalCount }} 份</span>
  </div>
</template>

<style scoped>
.chips-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius);
  background: var(--ch-surface);
}
.chips-label {
  color: var(--ch-muted);
  font-size: 12px;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius-sm);
  background: var(--ch-primary-softer);
  color: var(--ch-text-2);
  font-size: 12px;
  cursor: pointer;
}
.chip:hover {
  border-color: var(--ch-primary);
}
.chip-label {
  color: var(--ch-muted);
}
.chip-value {
  color: var(--ch-text);
  font-weight: 500;
}
.chip-x {
  color: var(--ch-faint);
  font-size: 14px;
  line-height: 1;
}
.clear-all {
  padding: 4px 8px;
  border: 0;
  background: transparent;
  color: var(--ch-primary);
  font-size: 12px;
  cursor: pointer;
}
.chips-count {
  margin-left: auto;
  color: var(--ch-muted);
  font-size: 12px;
}
</style>
