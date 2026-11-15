<script setup lang="ts">
// 20261115-chenweihua：指标组（一块面板 + 竖分隔线 + 24px 中性数字，UI 规范 §5.3；可点击筛选）。
interface StatItem {
  key: string;
  label: string;
  value: number | string;
}
defineProps<{ items: StatItem[]; active?: string }>();
defineEmits<{ select: [key: string] }>();
</script>

<template>
  <div class="ex-stat-row">
    <button
      v-for="it in items"
      :key="it.key"
      class="stat"
      :class="{ active: active === it.key }"
      @click="$emit('select', it.key)"
    >
      <span class="s-num">{{ it.value }}</span>
      <span class="s-lab">{{ it.label }}</span>
    </button>
  </div>
</template>

<style scoped>
.ex-stat-row {
  display: flex;
  background: var(--ex-surface);
  border: 1px solid var(--ex-border);
  border-radius: 6px;
  overflow: hidden;
}
.stat {
  flex: 1;
  min-width: 0;
  padding: 14px 18px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  background: transparent;
  border: 0;
  cursor: pointer;
  text-align: left;
  transition: background 0.15s ease;
}
.stat + .stat {
  border-left: 1px solid var(--ex-border-soft);
}
.stat:hover {
  background: var(--ex-fill);
}
.stat.active {
  background: var(--ex-primary-softer);
}
.stat.active .s-num {
  color: var(--ex-primary);
}
.s-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--ex-text);
  font-variant-numeric: tabular-nums;
  line-height: 1.3;
}
.s-lab {
  font-size: 12px;
  color: var(--ex-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
