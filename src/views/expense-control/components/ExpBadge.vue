<script setup lang="ts">
// 20261229-chenweihua：费控语义徽章（状态/预算属性/控制模式等），颜色全部取主题变量。
import type { BadgeTone } from './labels';

withDefaults(defineProps<{ text: string; tone?: BadgeTone }>(), { tone: 'default' });
</script>

<template>
  <span class="ec-badge" :class="`ec-badge--${tone}`">{{ text }}</span>
</template>

<style scoped>
.ec-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border: 1px solid var(--ec-badge-color);
  border-radius: 4px;
  background: color-mix(in srgb, var(--ec-badge-color) 10%, transparent);
  color: var(--ec-badge-color);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.7;
  white-space: nowrap;
}
.ec-badge--default {
  --ec-badge-color: var(--ec-muted);
}
.ec-badge--primary {
  --ec-badge-color: var(--ec-primary);
}
.ec-badge--success {
  --ec-badge-color: var(--ec-success);
}
.ec-badge--warning {
  --ec-badge-color: var(--ec-warning);
}
.ec-badge--error {
  --ec-badge-color: var(--ec-error);
}
.ec-badge--info {
  --ec-badge-color: var(--ec-info);
}
</style>
