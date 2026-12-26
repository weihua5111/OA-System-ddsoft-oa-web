<script setup lang="ts">
// 20261225-chenweihua：风险条（轨道 + 填充 + 数值，对齐 §5.6：60–79 警告色、≥80 危险色，禁悬空细线）。
import { computed } from 'vue';

const props = defineProps<{ value: number; max?: number; tip?: string }>();

const ratio = computed(() => {
  const max = props.max && props.max > 0 ? props.max : 100;
  return Math.max(0, Math.min(100, Math.round((props.value / max) * 100)));
});
const tone = computed(() => {
  if (ratio.value >= 80) return 'danger';
  if (ratio.value >= 60) return 'warn';
  return 'ok';
});
</script>

<template>
  <span class="rb" :title="tip || `得分 ${value}`">
    <span class="rb-track">
      <span class="rb-fill" :class="`rb-${tone}`" :style="{ width: `${ratio}%` }" />
    </span>
    <span class="rb-value">{{ value }}</span>
  </span>
</template>

<style scoped>
.rb {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  width: 100%;
}
.rb-track {
  position: relative;
  flex: 1 1 auto;
  min-width: 40px;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.rb-fill {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  transition: width 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}
.rb-ok {
  background: rgb(var(--success-color));
}
.rb-warn {
  background: rgb(var(--warning-color));
}
.rb-danger {
  background: rgb(var(--error-color));
}
.rb-value {
  flex: 0 0 auto;
  min-width: 26px;
  font-size: 12px;
  font-weight: 600;
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
}
</style>
