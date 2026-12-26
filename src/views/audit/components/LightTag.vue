<script setup lang="ts">
// 20261225-chenweihua：状态徽章（4px 圆角、12px/500、12% 底 + 18% 边，无小圆点、无四重编码）。
// tone 只表达分类：red=超红线/重大，yellow=临界，green=正常，info=提示，neutral=未核实/草稿。
defineProps<{ tone: 'red' | 'yellow' | 'green' | 'info' | 'neutral'; text: string }>();
</script>

<template>
  <span class="lt" :class="`lt-${tone}`">{{ text }}</span>
</template>

<style scoped>
.lt {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: var(--pv-radius-sm);
  border: 1px solid transparent;
  font-size: 12px;
  font-weight: 500;
  line-height: 18px;
  white-space: nowrap;
}
.lt-red {
  color: rgb(var(--error-color));
  background: rgb(var(--error-color) / 0.12);
  border-color: rgb(var(--error-color) / 0.18);
}
.lt-yellow {
  color: rgb(var(--warning-color));
  background: rgb(var(--warning-color) / 0.12);
  border-color: rgb(var(--warning-color) / 0.18);
}
.lt-green {
  color: rgb(var(--success-color));
  background: rgb(var(--success-color) / 0.12);
  border-color: rgb(var(--success-color) / 0.18);
}
.lt-info {
  color: rgb(var(--info-color));
  background: rgb(var(--info-color) / 0.12);
  border-color: rgb(var(--info-color) / 0.18);
}
.lt-neutral {
  color: var(--pv-muted);
  background: var(--pv-fill);
  border-color: var(--pv-border-soft);
}
</style>
